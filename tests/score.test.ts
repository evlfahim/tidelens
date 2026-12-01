import { describe, it, expect } from 'vitest';
import {
  createScore, addDistance, addPrism, resetStreak, addCurrentTime,
  currentBonus, totalScore, PRISM_BASE_POINTS, PRISM_STREAK_STEP,
} from '../src/core/score';

describe('score', () => {
  it('starts at zero', () => {
    const s = createScore();
    expect(s.distance).toBe(0);
    expect(s.prisms).toBe(0);
    expect(totalScore(s)).toBe(0);
  });

  it('accumulates distance, ignoring non-positive', () => {
    const s = createScore();
    addDistance(s, 10); addDistance(s, -5); addDistance(s, 2.5);
    expect(s.distance).toBe(12.5);
  });

  it('scales prism points with streak', () => {
    const s = createScore();
    addPrism(s);
    expect(s.prismPoints).toBe(PRISM_BASE_POINTS);
    addPrism(s);
    expect(s.prismPoints).toBe(PRISM_BASE_POINTS + PRISM_BASE_POINTS + PRISM_STREAK_STEP);
    expect(s.bestStreak).toBe(2);
  });

  it('resetStreak resets streak but keeps best and points', () => {
    const s = createScore();
    addPrism(s); addPrism(s);
    resetStreak(s);
    expect(s.streak).toBe(0);
    expect(s.bestStreak).toBe(2);
    expect(s.prisms).toBe(2);
  });

  it('current bonus grows with current time', () => {
    const s = createScore();
    addCurrentTime(s, 1.5);
    expect(currentBonus(s)).toBe(30);
    addCurrentTime(s, -1);
    expect(s.currentTime).toBe(1.5);
  });

  it('total = distance + prism points + current bonus', () => {
    const s = createScore();
    addDistance(s, 100.9);
    addPrism(s);
    addCurrentTime(s, 2);
    expect(totalScore(s)).toBe(100 + PRISM_BASE_POINTS + 40);
  });
});
