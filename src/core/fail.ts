// TideLens fail-state and progression helpers (DOM-free).

import { inGoal, inWall, type Level } from './level';
import { hashString } from './seed';
import type { Vec2 } from './ray';

export type FailReason = 'wall' | 'escape' | 'dead-end' | 'goal';

export interface BeamCheck {
  status: 'won' | 'lost' | 'playing';
  reason: FailReason | null;
}

/**
 * Classify a beam position against the level.
 * - goal: inside the goal zone (win)
 * - wall: inside a wall (lost)
 * - escape: outside the level bounds (lost)
 * - dead-end: passed the goal line without entering it (lost)
 * - playing: otherwise
 */
export function checkBeam(pos: Vec2, level: Level): BeamCheck {
  if (inGoal(pos, level.goal)) return { status: 'won', reason: 'goal' };
  for (const w of level.walls) {
    if (inWall(pos, w)) return { status: 'lost', reason: 'wall' };
  }
  if (pos.x < 0 || pos.x > level.width || pos.y < 0 || pos.y > level.height) {
    return { status: 'lost', reason: 'escape' };
  }
  if (pos.x > level.goal.x + level.goal.w / 2) {
    return { status: 'lost', reason: 'dead-end' };
  }
  return { status: 'playing', reason: null };
}

export const FAIL_MESSAGES: Record<FailReason, string> = {
  wall: 'Beam hit a wall',
  escape: 'Beam escaped the current bounds',
  'dead-end': 'Beam reached a dead-end',
  goal: 'Goal reached!',
};

/** Deterministic next-level seed for progression. */
export function nextLevelSeed(seed: number, levelIndex: number): number {
  return hashString(`tidelens:next:${seed >>> 0}:${levelIndex}`);
}

/** Level index 0 is the base level; each win advances the index. */
export function levelSeed(seed: number, levelIndex: number): number {
  if (levelIndex <= 0) return seed >>> 0;
  let s = seed >>> 0;
  for (let i = 0; i < levelIndex; i++) s = nextLevelSeed(s, i);
  return s;
}
