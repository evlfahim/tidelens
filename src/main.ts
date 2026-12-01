// TideLens entry point: game loop, input, pause/restart, URL hash sync.

import { dailySeed, parseHash, formatHash, runFromHash } from './core/seed';
import { generateLevel, type Level } from './core/level';
import { checkBeam, FAIL_MESSAGES, levelSeed } from './core/fail';
import { makeBeam, stepBeam, type Beam, type Vec2 } from './core/ray';
import { createScore, addDistance, addPrism, addCurrentTime, type ScoreState } from './core/score';
import { Renderer } from './render/renderer';

type Status = 'playing' | 'paused' | 'won' | 'lost';

interface GameState {
  level: Level;
  beams: Beam[];
  score: ScoreState;
  status: Status;
  message: string;
  time: number;
  cameraX: number;
  seed: number;
  date?: string;
  levelIndex: number;
  lastTs: number;
  targetDir: Vec2 | null;
}

const canvas = document.getElementById('game') as HTMLCanvasElement | null;
if (!canvas) throw new Error('Missing #game canvas');
const renderer = new Renderer(canvas);

function seedFromHash(): { seed: number; date?: string } {
  return runFromHash(window.location.hash);
}

function syncHash(seed: number, date?: string): void {
  const hash = formatHash(seed, date);
  if (window.location.hash !== hash) {
    history.replaceState(null, '', hash);
  }
}

function makeGame(seed: number, date?: string, levelIndex = 0): GameState {
  const level = generateLevel(levelSeed(seed, levelIndex));
  const beam = makeBeam(1, level.spawn, { x: 1, y: 0 }, level.speed);
  return {
    level,
    beams: [beam],
    score: createScore(),
    status: 'playing',
    message: '',
    time: 0,
    cameraX: 0,
    seed,
    date,
    levelIndex,
    lastTs: 0,
    targetDir: null,
  };
}

const initial = seedFromHash();
let game = makeGame(initial.seed, initial.date, 0);
syncHash(game.seed, game.date);

// React to shared-link navigation (e.g. pasting a new #seed=... hash).
window.addEventListener('hashchange', () => {
  const parsed = runFromHash(window.location.hash);
  if (parsed.seed !== game.seed || parsed.date !== game.date) {
    game = makeGame(parsed.seed, parsed.date);
    syncHash(game.seed, game.date);
  }
});

function restart(): void {
  game = makeGame(game.seed, game.date, game.levelIndex);
}

function nextLevel(): void {
  game = makeGame(game.seed, game.date, game.levelIndex + 1);
}

function togglePause(): void {
  if (game.status === 'playing') game.status = 'paused';
  else if (game.status === 'paused') game.status = 'playing';
}

// --- input ---

const KEY_DIRS: Record<string, Vec2> = {
  ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
  ArrowUpRight: { x: 1, y: -1 },
  ArrowDownRight: { x: 1, y: 1 },
  ArrowUpLeft: { x: -1, y: -1 },
  ArrowDownLeft: { x: -1, y: 1 },
};

const pressed = new Set<string>();
function currentDirFromKeys(): Vec2 | null {
  let x = 0, y = 0;
  for (const code of pressed) {
    const d = KEY_DIRS[code];
    if (d) { x += d.x; y += d.y; }
  }
  if (x === 0 && y === 0) return null;
  return { x, y };
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' || e.code === 'Escape') { togglePause(); e.preventDefault(); return; }
  if (e.code === 'KeyR') { restart(); e.preventDefault(); return; }
  if (e.code === 'Enter' && game.status === 'won') { nextLevel(); e.preventDefault(); return; }
  if (e.code === 'Space') { togglePause(); e.preventDefault(); return; }
  const dir = KEY_DIRS[e.code];
  if (dir) {
    pressed.add(e.code);
    game.targetDir = currentDirFromKeys();
    e.preventDefault();
  }
});
window.addEventListener('keyup', (e) => {
  if (KEY_DIRS[e.code]) {
    pressed.delete(e.code);
    game.targetDir = currentDirFromKeys();
  }
});

// touch swipe
let touchStart: { x: number; y: number } | null = null;
canvas.addEventListener('touchstart', (e) => {
  const t = e.changedTouches[0];
  touchStart = { x: t.clientX, y: t.clientY };
}, { passive: true });
canvas.addEventListener('touchend', (e) => {
  if (!touchStart) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  touchStart = null;
  if (Math.hypot(dx, dy) < 24) { togglePause(); return; }
  game.targetDir = { x: dx, y: dy };
  window.setTimeout(() => { if (game.targetDir && !pressed.size) game.targetDir = null; }, 600);
}, { passive: true });

window.addEventListener('resize', () => renderer.resize());
renderer.resize();

// --- loop ---

function steerBeam(beam: Beam, dt: number): Beam {
  if (!game.targetDir) return beam;
  const target = game.targetDir;
  const len = Math.hypot(target.x, target.y);
  if (len === 0) return beam;
  const tx = target.x / len, ty = target.y / len;
  // smooth turn toward target
  const cur = Math.atan2(beam.dir.y, beam.dir.x);
  const want = Math.atan2(ty, tx);
  let diff = want - cur;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const turn = Math.min(Math.abs(diff), 4.5 * dt) * Math.sign(diff);
  const a = cur + turn;
  return { ...beam, dir: { x: Math.cos(a), y: Math.sin(a) } };
}

function update(dt: number): void {
  if (game.status !== 'playing') return;
  game.time += dt;

  const nextBeams: Beam[] = [];
  let frameDistance = 0;
  let anyCurrent = false;
  let primaryCounted = false;
  for (const beam of game.beams) {
    if (!beam.alive) continue;
    let b = steerBeam(beam, dt);
    const prev = { ...b.pos };
    const { beams, event, current } = stepBeam(b, dt, game.level.prisms, game.level.currents);
    // Distance and current-riding are counted once per frame (primary beam),
    // not once per split beam, to avoid double-counting after a splitter.
    if (!primaryCounted) {
      frameDistance = Math.hypot(beams[0].pos.x - prev.x, beams[0].pos.y - prev.y);
      primaryCounted = true;
    }
    if (current) anyCurrent = true;
    if (event) addPrism(game.score);
    for (const nb of beams) {
      const check = checkBeam(nb.pos, game.level);
      let alive = true;
      if (check.status === 'won') {
        if (game.status !== 'lost') {
          game.status = 'won';
          game.message = FAIL_MESSAGES.goal;
        }
      } else if (check.status === 'lost') {
        alive = false;
        // Surface the fail immediately even if a split beam survives.
        if (game.status !== 'won') {
          game.status = 'lost';
          game.message = FAIL_MESSAGES[check.reason!];
        }
      }
      nextBeams.push({ ...nb, alive });
    }
  }
  addDistance(game.score, frameDistance);
  if (anyCurrent) addCurrentTime(game.score, dt);
  game.beams = nextBeams;

  if (game.status === 'playing') {
    const anyAlive = game.beams.some((b) => b.alive);
    if (!anyAlive) {
      game.status = 'lost';
      if (!game.message) game.message = 'Beam lost';
    }
  }

  // camera follows primary beam
  const primary = game.beams.find((b) => b.alive) ?? game.beams[0];
  if (primary) {
    const targetCam = primary.pos.x - renderer.width * 0.35;
    game.cameraX = Math.max(0, Math.min(game.level.width - renderer.width, targetCam));
  }
}

function frame(ts: number): void {
  if (!game.lastTs) game.lastTs = ts;
  const dt = Math.min((ts - game.lastTs) / 1000, 0.05);
  game.lastTs = ts;

  update(dt);

  renderer.draw({
    level: game.level,
    beams: game.beams,
    score: game.score,
    time: game.time,
    cameraX: game.cameraX,
    status: game.status,
    message: game.message,
    levelIndex: game.levelIndex,
  });

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
