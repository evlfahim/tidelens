import { describe, it, expect } from 'vitest';
import {
  makeBeam, normalize, rotate, angleOf, inPrism, entryFace,
  refractDir, reflectDir, lensDir, splitDirs, applyPrism, stepBeam,
  type Prism, type Beam,
} from '../src/core/ray';

const refractPrism: Prism = { id: 'r1', kind: 'refract', x: 100, y: 0, w: 20, h: 20, refractAngle: 0.5 };
const reflectPrism: Prism = { id: 'f1', kind: 'reflect', x: 100, y: 0, w: 20, h: 20 };
const lensPrism: Prism = { id: 'l1', kind: 'lens', x: 100, y: 0, w: 20, h: 20, focus: { x: 200, y: 50 } };
const splitPrism: Prism = { id: 's1', kind: 'splitter', x: 100, y: 0, w: 20, h: 20, splitAngle: 0.6 };

describe('ray basics', () => {
  it('normalize returns unit vector', () => {
    const v = normalize({ x: 3, y: 4 });
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1);
  });
  it('normalize handles zero vector', () => {
    expect(normalize({ x: 0, y: 0 })).toEqual({ x: 1, y: 0 });
  });
  it('rotate by 90deg', () => {
    const v = rotate({ x: 1, y: 0 }, Math.PI / 2);
    expect(v.x).toBeCloseTo(0);
    expect(v.y).toBeCloseTo(1);
  });
  it('makeBeam normalizes dir and starts with trail', () => {
    const b = makeBeam(1, { x: 0, y: 0 }, { x: 0, y: 5 });
    expect(b.dir.y).toBeCloseTo(1);
    expect(b.trail).toHaveLength(1);
    expect(b.alive).toBe(true);
  });
});

describe('prism geometry', () => {
  it('inPrism detects containment', () => {
    expect(inPrism({ x: 100, y: 0 }, refractPrism)).toBe(true);
    expect(inPrism({ x: 200, y: 0 }, refractPrism)).toBe(false);
  });
  it('entryFace detects left entry', () => {
    expect(entryFace({ x: 80, y: 0 }, reflectPrism)).toBe('left');
    expect(entryFace({ x: 120, y: 0 }, reflectPrism)).toBe('right');
    expect(entryFace({ x: 100, y: -20 }, reflectPrism)).toBe('top');
  });
});

describe('bend rules', () => {
  it('refract bends toward prism center', () => {
    const dir = { x: 1, y: 0 };
    const pos = { x: 80, y: 0 };
    const out = refractDir(dir, pos, refractPrism);
    // center is to the right and slightly above? center (100,0), pos (80,0): straight ahead, no bend
    expect(angleOf(out)).toBeCloseTo(0, 1);
    const out2 = refractDir(dir, { x: 80, y: 30 }, refractPrism);
    expect(angleOf(out2)).toBeLessThan(0); // bends up toward center
  });
  it('reflect bounces off left face', () => {
    const out = reflectDir({ x: 1, y: 0 }, 'left');
    expect(out.x).toBeCloseTo(-1);
    expect(out.y).toBeCloseTo(0);
  });
  it('lens pulls toward focus', () => {
    const out = lensDir({ x: 1, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 50 });
    expect(out.y).toBeGreaterThan(0);
  });
  it('splitter returns two beams at ±angle', () => {
    const [d1, d2] = splitDirs({ x: 1, y: 0 }, 0.6);
    expect(angleOf(d1)).toBeCloseTo(-0.6);
    expect(angleOf(d2)).toBeCloseTo(0.6);
  });
});

describe('applyPrism', () => {
  it('refract returns one beam with updated dir and prismsHit', () => {
    const b = makeBeam(1, { x: 90, y: 0 }, { x: 1, y: 0 });
    const ev = applyPrism(b, refractPrism, { x: 80, y: 0 });
    expect(ev.beams).toHaveLength(1);
    expect(ev.beams[0].prismsHit).toContain('r1');
    expect(ev.event).toBe('refract');
  });
  it('reflect returns one beam with reflected dir', () => {
    const b = makeBeam(1, { x: 90, y: 0 }, { x: 1, y: 0 });
    const ev = applyPrism(b, reflectPrism, { x: 80, y: 0 });
    expect(ev.beams[0].dir.x).toBeCloseTo(-1);
  });
  it('splitter returns two beams with distinct ids', () => {
    const b = makeBeam(1, { x: 90, y: 0 }, { x: 1, y: 0 });
    const ev = applyPrism(b, splitPrism, { x: 80, y: 0 });
    expect(ev.beams).toHaveLength(2);
    expect(ev.beams[0].id).not.toBe(ev.beams[1].id);
  });
});

describe('stepBeam', () => {
  it('advances beam and appends trail', () => {
    const b = makeBeam(1, { x: 0, y: 0 }, { x: 1, y: 0 }, 100);
    const { beams, event } = stepBeam(b, 0.5, []);
    expect(beams[0].pos.x).toBeCloseTo(50);
    expect(beams[0].trail).toHaveLength(2);
    expect(event).toBeNull();
  });
  it('triggers prism event on entry', () => {
    const b = makeBeam(1, { x: 80, y: 0 }, { x: 1, y: 0 }, 100);
    const { beams, event } = stepBeam(b, 0.1, [refractPrism]);
    expect(event).not.toBeNull();
    expect(beams[0].prismsHit).toContain('r1');
  });
  it('does not re-trigger same prism', () => {
    const b = makeBeam(1, { x: 90, y: 0 }, { x: 1, y: 0 }, 100);
    b.prismsHit = ['r1'];
    const { event } = stepBeam(b, 0.5, [refractPrism]);
    expect(event).toBeNull();
  });
});

describe('current-zone physics', () => {
  it('currentAt detects containment', async () => {
    const { currentAt } = await import('../src/core/ray');
    const zone = { id: 'c1', x: 100, y: 0, w: 40, h: 40, dx: 50, dy: 0 };
    expect(currentAt({ x: 100, y: 0 }, [zone])?.id).toBe('c1');
    expect(currentAt({ x: 200, y: 0 }, [zone])).toBeNull();
  });
  it('applyCurrent pushes position', async () => {
    const { applyCurrent } = await import('../src/core/ray');
    const zone = { id: 'c1', x: 0, y: 0, w: 10, h: 10, dx: 100, dy: -50 };
    const p = applyCurrent({ x: 0, y: 0 }, zone, 0.5);
    expect(p.x).toBeCloseTo(50);
    expect(p.y).toBeCloseTo(-25);
  });
  it('stepBeam applies current and reports zone', async () => {
    const { stepBeam, makeBeam } = await import('../src/core/ray');
    const zone = { id: 'c1', x: 100, y: 0, w: 60, h: 60, dx: 100, dy: 0 };
    const b = makeBeam(1, { x: 90, y: 0 }, { x: 1, y: 0 }, 100);
    const r = stepBeam(b, 0.1, [], [zone]);
    // dir move: 10px, current push: 10px => x=110
    expect(r.beams[0].pos.x).toBeCloseTo(110);
    expect(r.current?.id).toBe('c1');
  });
  it('stepBeam without currents behaves as before', async () => {
    const { stepBeam, makeBeam } = await import('../src/core/ray');
    const b = makeBeam(1, { x: 0, y: 0 }, { x: 1, y: 0 }, 100);
    const r = stepBeam(b, 0.1, []);
    expect(r.beams[0].pos.x).toBeCloseTo(10);
    expect(r.current).toBeNull();
  });
});
