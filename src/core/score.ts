// TideLens scoring: distance + prisms + streak + current bonus (DOM-free).

export interface ScoreState {
  distance: number;      // px travelled
  prisms: number;        // prisms cleared
  streak: number;        // consecutive prisms without reset
  bestStreak: number;
  prismPoints: number;   // accumulated prism points (streak-scaled)
  currentTime: number;   // seconds spent riding currents
}

export const PRISM_BASE_POINTS = 100;
export const PRISM_STREAK_STEP = 25;
export const CURRENT_BONUS_PER_SEC = 20;

export function createScore(): ScoreState {
  return { distance: 0, prisms: 0, streak: 0, bestStreak: 0, prismPoints: 0, currentTime: 0 };
}

export function addDistance(s: ScoreState, d: number): ScoreState {
  if (d > 0) s.distance += d;
  return s;
}

/** Record a prism cleared; streak-scaled points. */
export function addPrism(s: ScoreState): ScoreState {
  s.streak += 1;
  s.prisms += 1;
  s.bestStreak = Math.max(s.bestStreak, s.streak);
  s.prismPoints += PRISM_BASE_POINTS + PRISM_STREAK_STEP * (s.streak - 1);
  return s;
}

export function resetStreak(s: ScoreState): ScoreState {
  s.streak = 0;
  return s;
}

export function addCurrentTime(s: ScoreState, dt: number): ScoreState {
  if (dt > 0) s.currentTime += dt;
  return s;
}

export function currentBonus(s: ScoreState): number {
  return Math.floor(s.currentTime * CURRENT_BONUS_PER_SEC);
}

export function totalScore(s: ScoreState): number {
  return Math.floor(s.distance) + s.prismPoints + currentBonus(s);
}
