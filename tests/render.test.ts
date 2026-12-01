// Headless canvas smoke test: verify the renderer actually paints.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCanvas } from 'canvas';
import { Renderer } from '../src/render/renderer';
import { generateLevel } from '../src/core/level';
import { makeBeam, stepBeam } from '../src/core/ray';
import { createScore } from '../src/core/score';

const W = 960, H = 540;

function makeState(seed = 42) {
  const level = generateLevel(seed);
  const beam = makeBeam(1, level.spawn, { x: 1, y: 0 }, level.speed);
  for (let i = 0; i < 30; i++) stepBeam(beam, 1 / 60, level.prisms, level.currents);
  const score = createScore();
  return { level, beams: [beam], score, time: 1.2, cameraX: 0, status: 'playing' as const };
}

describe('renderer smoke (headless canvas)', () => {
  const origWindow = (globalThis as any).window;
  beforeAll(() => {
    (globalThis as any).window = { devicePixelRatio: 1, innerWidth: W, innerHeight: H };
  });
  afterAll(() => { (globalThis as any).window = origWindow; });

  it('paints a non-empty frame (background, HUD, beam)', () => {
    const canvas = createCanvas(W, H);
    const r = new Renderer(canvas as any);
    r.resize();
    const state = makeState();
    expect(() => r.draw(state)).not.toThrow();

    const ctx = canvas.getContext('2d');
    const px = (x: number, y: number) => Array.from(ctx.getImageData(x, y, 1, 1).data);

    // background gradient (top-left corner) is not pure black
    const bg = px(5, 5);
    expect(bg[0] + bg[1] + bg[2]).toBeGreaterThan(20);

    // HUD panel area has been painted (not transparent/black)
    const hud = px(20, 20);
    expect(hud[0] + hud[1] + hud[2]).toBeGreaterThan(10);

    // beam head pixel is bright (near-white/yellow)
    const b = state.beams[0];
    const head = px(Math.round(b.pos.x - state.cameraX), Math.round(b.pos.y));
    expect(head[0] + head[1] + head[2]).toBeGreaterThan(300);

    // count distinct-ish colors across the frame: must be rich, not flat
    const img = ctx.getImageData(0, 0, W, H).data;
    const colors = new Set<string>();
    for (let i = 0; i < img.length; i += 4 * 997) {
      colors.add(`${img[i]},${img[i + 1]},${img[i + 2]}`);
    }
    expect(colors.size).toBeGreaterThan(10);
  });

  it('draws overlays for paused/won/lost without throwing', () => {
    const canvas = createCanvas(W, H);
    const r = new Renderer(canvas as any);
    r.resize();
    for (const status of ['paused', 'won', 'lost'] as const) {
      const state = { ...makeState(7), status, message: 'test' };
      expect(() => r.draw(state)).not.toThrow();
    }
  });
});
