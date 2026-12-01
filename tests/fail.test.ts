import { describe, it, expect } from 'vitest';
import { generateLevel } from '../src/core/level';
import { checkBeam, nextLevelSeed, levelSeed, FAIL_MESSAGES } from '../src/core/fail';

describe('checkBeam', () => {
  it('returns playing for a mid-level position', () => {
    const lvl = generateLevel(1);
    const r = checkBeam({ x: lvl.width / 2, y: lvl.height / 2 }, lvl);
    expect(r.status).toBe('playing');
    expect(r.reason).toBeNull();
  });

  it('detects goal win', () => {
    const lvl = generateLevel(1);
    const r = checkBeam({ x: lvl.goal.x, y: lvl.goal.y }, lvl);
    expect(r.status).toBe('won');
    expect(r.reason).toBe('goal');
  });

  it('detects wall hit', () => {
    const lvl = generateLevel(1);
    const w = lvl.walls[0];
    const r = checkBeam({ x: w.x, y: w.y }, lvl);
    expect(r.status).toBe('lost');
    expect(r.reason).toBe('wall');
  });

  it('detects escape outside bounds', () => {
    const lvl = generateLevel(1);
    expect(checkBeam({ x: -5, y: 100 }, lvl).reason).toBe('escape');
    expect(checkBeam({ x: 100, y: lvl.height + 5 }, lvl).reason).toBe('escape');
  });

  it('detects dead-end past the goal line', () => {
    const lvl = generateLevel(1);
    const r = checkBeam({ x: lvl.goal.x + lvl.goal.w, y: 10 }, lvl);
    expect(r.status).toBe('lost');
    expect(r.reason).toBe('dead-end');
  });

  it('has a message for every reason', () => {
    for (const k of ['wall', 'escape', 'dead-end', 'goal'] as const) {
      expect(FAIL_MESSAGES[k]).toBeTruthy();
    }
  });
});

describe('level progression', () => {
  it('levelSeed(0) returns the base seed', () => {
    expect(levelSeed(123, 0)).toBe(123);
  });

  it('levelSeed advances deterministically', () => {
    const a = levelSeed(123, 2);
    const b = levelSeed(123, 2);
    expect(a).toBe(b);
    expect(a).not.toBe(123);
    expect(levelSeed(123, 1)).not.toBe(levelSeed(123, 2));
  });

  it('nextLevelSeed is deterministic and varies by index', () => {
    expect(nextLevelSeed(7, 0)).toBe(nextLevelSeed(7, 0));
    expect(nextLevelSeed(7, 0)).not.toBe(nextLevelSeed(7, 1));
  });
});
