import { describe, it, expect } from 'vitest';
import { generateLevel } from '../src/core/level';
import { makeBeam, stepBeam, type Beam } from '../src/core/ray';
import { checkBeam } from '../src/core/fail';
import { createScore, addDistance, addPrism, addCurrentTime, totalScore } from '../src/core/score';

const SEEDS = [1, 42, 12345, 20261202, 999983];

function runLevel(seed: number, maxSteps = 4000) {
  const level = generateLevel(seed);
  let beams: Beam[] = [makeBeam(1, level.spawn, { x: 1, y: 0 }, level.speed)];
  const score = createScore();
  let status: 'playing' | 'won' | 'lost' = 'playing';
  let reason: string | null = null;
  let steps = 0;
  const dt = 1 / 60;
  while (status === 'playing' && steps < maxSteps) {
    steps++;
    const next: Beam[] = [];
    let anyCurrent = false;
    let primaryCounted = false;
    for (const b of beams) {
      const { beams: nb, event, current } = stepBeam(b, dt, level.prisms, level.currents);
      if (current) anyCurrent = true;
      if (event) addPrism(score);
      if (!primaryCounted) {
        const dx = nb[0].pos.x - b.pos.x;
        const dy = nb[0].pos.y - b.pos.y;
        addDistance(score, Math.hypot(dx, dy));
        primaryCounted = true;
      }
      for (const nb2 of nb) {
        const chk = checkBeam(nb2.pos, level);
        if (chk.status !== 'playing') {
          status = chk.status;
          reason = chk.reason;
          nb2.alive = false;
        }
        if (nb2.alive) next.push(nb2);
      }
    }
    if (anyCurrent) addCurrentTime(score, dt);
    beams = next;
    if (beams.length === 0 && status === 'playing') { status = 'lost'; reason = 'dead-end'; }
  }
  return { level, score, status, reason, steps, total: totalScore(score) };
}

describe('end-to-end core loop', () => {
  for (const seed of SEEDS) {
    it(`runs a full level for seed ${seed}`, () => {
      const r = runLevel(seed);
      expect(r.steps).toBeGreaterThan(0);
      expect(r.status === 'won' || r.status === 'lost').toBe(true);
      expect(r.score.distance).toBeGreaterThan(0);
      expect(r.total).toBeGreaterThan(0);
      // score is finite and non-negative
      expect(Number.isFinite(r.total)).toBe(true);
      expect(r.total).toBeGreaterThanOrEqual(0);
    });
  }

  it('is deterministic across runs for the same seed', () => {
    const a = runLevel(42);
    const b = runLevel(42);
    expect(a.status).toBe(b.status);
    expect(a.reason).toBe(b.reason);
    expect(a.steps).toBe(b.steps);
    expect(a.total).toBe(b.total);
  });

  it('level generation is deterministic per seed', () => {
    const l1 = generateLevel(12345);
    const l2 = generateLevel(12345);
    expect(l1).toEqual(l2);
  });
});
