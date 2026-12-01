import { describe, it, expect } from 'vitest';
import { generateLevel, inCurrent, inWall, inGoal } from '../src/core/level';

describe('generateLevel', () => {
  it('is deterministic for the same seed', () => {
    const a = generateLevel(12345);
    const b = generateLevel(12345);
    expect(a).toEqual(b);
  });

  it('differs across seeds', () => {
    const a = generateLevel(1);
    const b = generateLevel(2);
    expect(a.prisms.map(p => [p.x, p.y, p.kind])).not.toEqual(b.prisms.map(p => [p.x, p.y, p.kind]));
  });

  it('places spawn at left edge and goal at right edge', () => {
    const lvl = generateLevel(42);
    expect(lvl.spawn.x).toBeLessThan(100);
    expect(lvl.goal.x).toBeGreaterThan(lvl.width - 200);
    expect(lvl.spawn.y).toBeCloseTo(lvl.height / 2);
    expect(lvl.goal.y).toBeCloseTo(lvl.height / 2);
  });

  it('keeps prisms inside bounds', () => {
    const lvl = generateLevel(7);
    for (const p of lvl.prisms) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(lvl.width);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(lvl.height);
    }
  });

  it('assigns kind-specific params', () => {
    const lvl = generateLevel(99, { prismCount: 40 });
    for (const p of lvl.prisms) {
      if (p.kind === 'refract') expect(p.refractAngle).toBeGreaterThan(0);
      if (p.kind === 'lens') expect(p.focus).toBeDefined();
      if (p.kind === 'splitter') expect(p.splitAngle).toBeGreaterThan(0);
    }
  });

  it('respects option counts', () => {
    const lvl = generateLevel(5, { prismCount: 3, currentCount: 2, wallCount: 1 });
    expect(lvl.prisms).toHaveLength(3);
    expect(lvl.currents).toHaveLength(2);
    expect(lvl.walls).toHaveLength(1);
  });
});

describe('zone/wall/goal checks', () => {
  it('inCurrent / inWall / inGoal', () => {
    const lvl = generateLevel(11);
    const c = lvl.currents[0];
    expect(inCurrent({ x: c.x, y: c.y }, c)).toBe(true);
    expect(inCurrent({ x: c.x + c.w, y: c.y }, c)).toBe(false);
    const w = lvl.walls[0];
    expect(inWall({ x: w.x, y: w.y }, w)).toBe(true);
    expect(inWall({ x: w.x + w.w, y: w.y }, w)).toBe(false);
    expect(inGoal({ x: lvl.goal.x, y: lvl.goal.y }, lvl.goal)).toBe(true);
    expect(inGoal({ x: 0, y: 0 }, lvl.goal)).toBe(false);
  });
});
