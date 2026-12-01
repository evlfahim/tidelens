import { describe, it, expect } from 'vitest';
import { dailySeed, dailyHash, runFromHash, parseHash, formatHash } from '../src/core/seed';
import { generateLevel } from '../src/core/level';

describe('shareable daily run', () => {
  it('dailyHash round-trips through parseHash', () => {
    const h = dailyHash(new Date(2026, 11, 2));
    expect(h).toBe('#seed=2026-12-02');
    const parsed = parseHash(h);
    expect(parsed?.date).toBe('2026-12-02');
    expect(parsed?.seed).toBe(dailySeed('2026-12-02').seed);
  });

  it('runFromHash falls back to today for empty/invalid hash', () => {
    const r = runFromHash('');
    expect(r.seed).toBeGreaterThanOrEqual(0);
    expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const r2 = runFromHash('#seed=bogus');
    expect(r2.seed).toBeGreaterThanOrEqual(0);
  });

  it('a shared hash produces an identical level (deterministic run)', () => {
    const h = '#seed=2026-12-02';
    const a = runFromHash(h);
    const b = runFromHash(h);
    expect(a).toEqual(b);
    const la = generateLevel(a.seed);
    const lb = generateLevel(b.seed);
    expect(la.prisms.length).toBe(lb.prisms.length);
    expect(la.prisms.map(p => p.id)).toEqual(lb.prisms.map(p => p.id));
    expect(la.currents.length).toBe(lb.currents.length);
    expect(la.walls.length).toBe(lb.walls.length);
    expect(la.goal).toEqual(lb.goal);
  });

  it('formatHash -> parseHash -> formatHash is stable', () => {
    const h = formatHash(dailySeed('2026-12-02').seed, '2026-12-02');
    const parsed = parseHash(h)!;
    expect(formatHash(parsed.seed, parsed.date)).toBe(h);
  });
});
