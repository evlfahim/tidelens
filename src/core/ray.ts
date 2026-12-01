// TideLens ray core: beam state and prism bend rules (DOM-free).

export interface Vec2 { x: number; y: number }

export type PrismKind = 'refract' | 'reflect' | 'lens' | 'splitter';

export interface Prism {
  id: string;
  kind: PrismKind;
  x: number; // center x
  y: number; // center y
  w: number;
  h: number;
  refractAngle?: number; // radians, refract kind (default 0.5)
  focus?: Vec2;          // lens kind: focus point
  splitAngle?: number;   // radians, splitter kind (default 0.6)
}

export interface Beam {
  id: number;
  pos: Vec2;
  dir: Vec2; // unit vector
  speed: number; // px per second
  alive: boolean;
  trail: Vec2[];
  prismsHit: string[];
}

export const DEFAULT_SPEED = 260;

export function normalize(v: Vec2): Vec2 {
  const len = Math.hypot(v.x, v.y);
  if (len === 0) return { x: 1, y: 0 };
  return { x: v.x / len, y: v.y / len };
}

export function rotate(v: Vec2, angle: number): Vec2 {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
}

export function angleBetween(a: Vec2, b: Vec2): number {
  const dot = a.x * b.x + a.y * b.y;
  const clamped = Math.max(-1, Math.min(1, dot));
  return Math.acos(clamped);
}

export function angleOf(v: Vec2): number {
  return Math.atan2(v.y, v.x);
}

export function makeBeam(id: number, pos: Vec2, dir: Vec2, speed = DEFAULT_SPEED): Beam {
  return { id, pos: { ...pos }, dir: normalize(dir), speed, alive: true, trail: [{ ...pos }], prismsHit: [] };
}

export function inPrism(p: Vec2, prism: Prism): boolean {
  return Math.abs(p.x - prism.x) <= prism.w / 2 && Math.abs(p.y - prism.y) <= prism.h / 2;
}

/** Which face of the prism did the beam enter through (based on previous position). */
export function entryFace(prev: Vec2, prism: Prism): 'left' | 'right' | 'top' | 'bottom' {
  const dx = prev.x - prism.x;
  const dy = prev.y - prism.y;
  const px = Math.abs(dx) / (prism.w / 2);
  const py = Math.abs(dy) / (prism.h / 2);
  if (px > py) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'top' : 'bottom';
}

function normalForFace(face: 'left' | 'right' | 'top' | 'bottom'): Vec2 {
  switch (face) {
    case 'left': return { x: -1, y: 0 };
    case 'right': return { x: 1, y: 0 };
    case 'top': return { x: 0, y: -1 };
    case 'bottom': return { x: 0, y: 1 };
  }
}

/** Refract: bend dir toward the prism center by at most refractAngle. */
export function refractDir(dir: Vec2, pos: Vec2, prism: Prism): Vec2 {
  const toCenter = normalize({ x: prism.x - pos.x, y: prism.y - pos.y });
  const a = angleOf(dir);
  const b = angleOf(toCenter);
  let diff = b - a;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const angle = prism.refractAngle ?? 0.5;
  const bend = Math.max(-angle, Math.min(angle, diff));
  return normalize(rotate(dir, bend));
}

/** Reflect: reflect dir about the entry face normal. */
export function reflectDir(dir: Vec2, face: 'left' | 'right' | 'top' | 'bottom'): Vec2 {
  const n = normalForFace(face);
  const d = dir.x * n.x + dir.y * n.y;
  return normalize({ x: dir.x - 2 * d * n.x, y: dir.y - 2 * d * n.y });
}

/** Lens: bend dir toward the focus point. */
export function lensDir(dir: Vec2, pos: Vec2, focus: Vec2): Vec2 {
  const toFocus = normalize({ x: focus.x - pos.x, y: focus.y - pos.y });
  // Blend: strong pull toward focus (rotate dir toward focus by 70% of the angle).
  const a = angleOf(dir);
  const b = angleOf(toFocus);
  let diff = b - a;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return normalize(rotate(dir, diff * 0.7));
}

/** Splitter: returns two directions rotated ±splitAngle. */
export function splitDirs(dir: Vec2, splitAngle = 0.6): [Vec2, Vec2] {
  return [normalize(rotate(dir, -splitAngle)), normalize(rotate(dir, splitAngle))];
}

export interface PrismEvent {
  prism: Prism;
  beams: Beam[];
  event: 'refract' | 'reflect' | 'lens' | 'split';
}

/** Apply a prism bend rule to a beam. Returns new beam(s) (splitter returns 2). */
export function applyPrism(beam: Beam, prism: Prism, prevPos: Vec2): PrismEvent {
  const face = entryFace(prevPos, prism);
  const base = { ...beam, trail: [...beam.trail], prismsHit: [...beam.prismsHit, prism.id] };
  switch (prism.kind) {
    case 'refract': {
      const dir = refractDir(beam.dir, beam.pos, prism);
      return { prism, event: 'refract', beams: [{ ...base, dir }] };
    }
    case 'reflect': {
      const dir = reflectDir(beam.dir, face);
      return { prism, event: 'reflect', beams: [{ ...base, dir }] };
    }
    case 'lens': {
      const focus = prism.focus ?? { x: prism.x, y: prism.y };
      const dir = lensDir(beam.dir, beam.pos, focus);
      return { prism, event: 'lens', beams: [{ ...base, dir }] };
    }
    case 'splitter': {
      const [d1, d2] = splitDirs(beam.dir, prism.splitAngle ?? 0.6);
      const b1 = { ...base, id: beam.id * 2 + 1, dir: d1, trail: [...beam.trail] };
      const b2 = { ...base, id: beam.id * 2 + 2, dir: d2, trail: [...beam.trail] };
      return { prism, event: 'split', beams: [b1, b2] };
    }
  }
}

/** Advance a beam by dt; if it enters a prism, apply the bend rule and return the event. */
export function stepBeam(
  beam: Beam,
  dt: number,
  prisms: Prism[],
  currents: CurrentLike[] = [],
): { beams: Beam[]; event: PrismEvent | null; current: CurrentLike | null } {
  const prev = { ...beam.pos };
  let next = {
    x: beam.pos.x + beam.dir.x * beam.speed * dt,
    y: beam.pos.y + beam.dir.y * beam.speed * dt,
  };
  const zone = currentAt(next, currents);
  if (zone) next = applyCurrent(next, zone, dt);
  const moved: Beam = { ...beam, pos: next, trail: [...beam.trail, next] };
  for (const prism of prisms) {
    if (inPrism(next, prism) && !beam.prismsHit.includes(prism.id)) {
      const ev = applyPrism(moved, prism, prev);
      return { beams: ev.beams, event: ev, current: zone };
    }
  }
  return { beams: [moved], event: null, current: zone };
}

// --- Current-zone physics ---

export interface CurrentLike {
  id: string;
  x: number; y: number; w: number; h: number;
  dx: number; dy: number; // push px/s
}

/** Return the current zone containing pos, or null. */
export function currentAt(pos: Vec2, currents: CurrentLike[]): CurrentLike | null {
  for (const c of currents) {
    if (Math.abs(pos.x - c.x) <= c.w / 2 && Math.abs(pos.y - c.y) <= c.h / 2) return c;
  }
  return null;
}

/** Apply current push to a beam position (returns new pos). */
export function applyCurrent(pos: Vec2, zone: CurrentLike, dt: number): Vec2 {
  return { x: pos.x + zone.dx * dt, y: pos.y + zone.dy * dt };
}
