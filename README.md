# TideLens

A browser runner where a beam of light travels through water-filled prisms and currents — bending, splitting, and refracting as it flows toward the goal.

## Why TideLens?

| | Generic endless runners | Static optics visualizations | TideLens |
|---|---|---|---|
| Core mechanic | Fixed-lane, obstacle-only | Static picture | Light + water physics |
| Game loop | Yes | No | Yes |
| Optics variety | None | Refraction only | Refraction, reflection, lens focus, splitter |
| Currents | None | None | Push the beam mid-flight |
| Daily replayability | Rare | No | Seeded daily levels, shareable via URL hash |

## Features

- Light-ray player with physics-driven bending through water-filled prisms (refraction, reflection, lens focus, splitter)
- Current zones that push the beam sideways/downstream, changing its path mid-flight
- Seeded daily levels (`#seed=YYYY-MM-DD`) with increasing speed and prism density, shareable via URL hash
- Scoring: distance + prisms cleared with streak scaling, plus a current-riding bonus
- Fail states: beam hits a wall, dead-end, or escapes current bounds — instant restart
- Keyboard (arrows/WASD) + touch swipe controls, pause/restart, lightweight HUD
- Framework-free core (ray sim, level gen, scoring, seed parsing) with Vitest unit tests
- Canvas 2D renderer with beam trail, water shimmer, and prism glow

## Install and run

Requires Node.js (v20+) and npm.

```bash
npm install
npm run dev      # start the dev server (Vite)
npm run build    # type-check + production build into dist/
npm test         # run the Vitest suite (unit + e2e + headless renderer smoke test)
```

Open the printed local URL (usually http://localhost:5173).

## How to play

- The beam travels left → right through a water-filled level.
- **Steer** with Arrow keys / WASD (diagonals allowed) or **swipe** on touch.
- **Pause** with `P` / `Esc` / `Space` (or tap on touch). **Restart** with `R`.
- **Enter** advances to the next level after clearing one.
- Light bends through prisms: **Refract** (fixed-angle bend), **Reflect** (mirror off the entry face), **Lens** (focus toward a focal point), **Splitter** (splits into two beams).
- **Current zones** push the beam sideways/downstream — riding them earns bonus points.
- **Fail states:** hitting a wall, escaping the level bounds, or passing the goal line without entering it. Instant restart with `R`.
- **Goal:** reach the pulsing goal zone. Each cleared level advances the seed deterministically.

### Daily seeds & sharing

Every run is seeded by the date (`#seed=YYYY-MM-DD`). The URL hash is kept in sync automatically, so copying the address bar shares the exact level. You can also paste any `#seed=...` hash (a date or a numeric seed) to load that run.

### Scoring

- Distance travelled (1 pt per px)
- Prisms cleared: 100 pts + 25 pts per streak level (streak resets on fail/escape)
- Current-riding bonus: 20 pts per second spent in a current zone

## Project layout

```
src/core/      DOM-free, framework-free engine (no browser APIs)
  seed.ts      daily seeds, hash parsing, RNG (mulberry32)
  ray.ts       beam state, prism bend rules, current-zone physics
  level.ts     seeded level generation (prisms, currents, walls, goal)
  score.ts     distance + prisms + streak + current bonus
  fail.ts      fail-state classification and level progression
src/render/    Canvas 2D renderer (DOM-dependent)
src/main.ts    game loop, input, URL-hash sync
tests/         Vitest unit, e2e, and renderer smoke tests
```

## Wrapping the core as a plugin

The `src/core/` modules are plain TypeScript with no DOM or framework dependencies. Import them into any host (game engine, web app, server) and drive them with your own renderer and input:

```ts
import { dailySeed, runFromHash } from './src/core/seed';
import { generateLevel } from './src/core/level';
import { makeBeam, stepBeam, currentAt, applyCurrent } from './src/core/ray';
import { createScore, addDistance, addPrism, addCurrentTime, totalScore } from './src/core/score';
import { checkBeam, FAIL_MESSAGES, levelSeed } from './src/core/fail';

const { seed } = runFromHash(location.hash);          // or dailySeed(new Date()).seed
const level = generateLevel(seed);
let beams = [makeBeam(1, level.spawn, { x: 1, y: 0 }, level.speed)];
const score = createScore();

// per frame:
let frameDistance = 0;
let anyCurrent = false;
const nextBeams = [];
for (const beam of beams) {
  if (!beam.alive) continue;
  const prev = { ...beam.pos };
  const { beams: stepped, event, current } = stepBeam(beam, dt, level.prisms, level.currents);
  // Count distance/current once per frame (from the first/primary beam),
  // not once per split beam, to avoid double-counting after a splitter.
  if (frameDistance === 0 && stepped.length) {
    frameDistance = Math.hypot(stepped[0].pos.x - prev.x, stepped[0].pos.y - prev.y);
  }
  if (current) anyCurrent = true;
  if (event) addPrism(score);                          // per prism event (per beam)
  for (const nb of stepped) {
    const check = checkBeam(nb.pos, level);
    if (check.status === 'won')  console.log(FAIL_MESSAGES.goal, totalScore(score));
    if (check.status === 'lost') console.log(FAIL_MESSAGES[check.reason!], totalScore(score));
    nextBeams.push({ ...nb, alive: check.status !== 'lost' });
  }
}
addDistance(score, frameDistance);
if (anyCurrent) addCurrentTime(score, dt);
beams = nextBeams;
```

The host owns the canvas/DOM, input, and rendering; the core owns physics, level generation, scoring, and seed parsing.

## License

MIT
