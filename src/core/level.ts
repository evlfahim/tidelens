// TideLens level generation: seeded, deterministic, DOM-free.

import { mulberry32 } from './seed';
import type { Prism, Vec2 } from './ray';

export interface CurrentZone {
  id: string;
  x: number; // center
  y: number;
  w: number;
  h: number;
  dx: number; // push x (px/s)
  dy: number; // push y (px/s)
}

export interface Wall {
  id: string;
  x: number; // center
  y: number;
  w: number;
  h: number;
}

export interface Goal {
  x: number; // center
  y: number;
  w: number;
  h: number;
}

export interface Level {
  seed: number;
  width: number;
  height: number;
  spawn: Vec2;
  goal: Goal;
  prisms: Prism[];
  currents: CurrentZone[];
  walls: Wall[];
  speed: number; // base beam speed px/s
}

export interface LevelOptions {
  width?: number;
  height?: number;
  prismCount?: number;
  currentCount?: number;
  wallCount?: number;
  speed?: number;
}

const PRISM_KINDS: Array<Prism['kind']> = ['refract', 'reflect', 'lens', 'splitter'];

/** Generate a deterministic level from a seed. */
export function generateLevel(seed: number, opts: LevelOptions = {}): Level {
  const width = opts.width ?? 2400;
  const height = opts.height ?? 720;
  const prismCount = opts.prismCount ?? 10;
  const currentCount = opts.currentCount ?? 4;
  const wallCount = opts.wallCount ?? 5;
  const speed = opts.speed ?? 260;

  const rng = mulberry32(seed >>> 0);
  const margin = 80;
  const spawn: Vec2 = { x: 60, y: height / 2 };
  const goal: Goal = { x: width - 90, y: height / 2, w: 60, h: 160 };

  const prisms: Prism[] = [];
  for (let i = 0; i < prismCount; i++) {
    const t = (i + 1) / (prismCount + 1);
    const x = 260 + t * (width - 520) + (rng() - 0.5) * 120;
    const y = margin + rng() * (height - margin * 2);
    const kind = PRISM_KINDS[Math.floor(rng() * PRISM_KINDS.length)];
    const w = 46 + rng() * 30;
    const h = 46 + rng() * 30;
    const prism: Prism = { id: `prism-${i}`, kind, x, y, w, h };
    if (kind === 'refract') prism.refractAngle = 0.35 + rng() * 0.4;
    if (kind === 'lens') prism.focus = { x: x + (rng() - 0.5) * 400, y: y + (rng() - 0.5) * 400 };
    if (kind === 'splitter') prism.splitAngle = 0.4 + rng() * 0.4;
    prisms.push(prism);
  }

  const currents: CurrentZone[] = [];
  for (let i = 0; i < currentCount; i++) {
    const t = (i + 1) / (currentCount + 1);
    const x = 320 + t * (width - 640) + (rng() - 0.5) * 160;
    const y = margin + rng() * (height - margin * 2);
    const w = 140 + rng() * 120;
    const h = 90 + rng() * 90;
    const angle = rng() * Math.PI * 2;
    const mag = 60 + rng() * 120;
    currents.push({
      id: `current-${i}`,
      x, y, w, h,
      dx: Math.cos(angle) * mag,
      dy: Math.sin(angle) * mag,
    });
  }

  const walls: Wall[] = [];
  for (let i = 0; i < wallCount; i++) {
    const t = (i + 1) / (wallCount + 1);
    const x = 300 + t * (width - 600) + (rng() - 0.5) * 100;
    const vertical = rng() > 0.5;
    const w = vertical ? 18 : 90 + rng() * 80;
    const h = vertical ? 90 + rng() * 110 : 18;
    const y = margin + rng() * (height - margin * 2);
    walls.push({ id: `wall-${i}`, x, y, w, h });
  }

  return { seed: seed >>> 0, width, height, spawn, goal, prisms, currents, walls, speed };
}

/** Check whether a point is inside a current zone. */
export function inCurrent(p: Vec2, c: CurrentZone): boolean {
  return Math.abs(p.x - c.x) <= c.w / 2 && Math.abs(p.y - c.y) <= c.h / 2;
}

/** Check whether a point is inside a wall. */
export function inWall(p: Vec2, w: Wall): boolean {
  return Math.abs(p.x - w.x) <= w.w / 2 && Math.abs(p.y - w.y) <= w.h / 2;
}

/** Check whether a point is inside the goal. */
export function inGoal(p: Vec2, g: Goal): boolean {
  return Math.abs(p.x - g.x) <= g.w / 2 && Math.abs(p.y - g.y) <= g.h / 2;
}
