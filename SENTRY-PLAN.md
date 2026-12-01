# TideLens

> A browser runner where a beam of light travels through water-filled prisms and currents, bending, splitting, and refracting as it flows toward the goal.

Task: TideLens: browser runner where light bends through water-filled prisms and currents; better than generic runners by making light and water the mechanic, with daily seeds #game #web _(idea from Jarvis)_

## Why it is better than what exists
- Generic endless runners with fixed-lane, obstacle-only gameplay
- Static optics visualizations with no game loop
- PrismRun: add water/current physics, refraction variety, and daily-seeded runs

## Features
- Light-ray player with physics-driven bending through water-filled prisms (refraction, reflection, lens focus, splitter)
- Current zones that push the beam sideways/downstream, changing its path mid-flight
- Seeded daily levels (#seed=YYYY-MM-DD) with increasing speed and prism density, shareable via URL hash
- Scoring: distance + prisms cleared with streak scaling, plus current-riding bonus
- Fail states: beam hits wall, dead-end, or escapes current bounds; instant restart
- Keyboard (arrows/WASD) + touch swipe controls, pause/restart, lightweight HUD
- Framework-free core (ray sim, level gen, scoring, seed parsing) with Vitest unit tests
- Canvas 2D renderer with beam trail, water shimmer, and prism glow

## Stack
TypeScript + Vite + Vitest, Canvas 2D renderer, no paid services

## Becoming a plugin
Core engine (src/core/) is DOM-free and framework-free; wrap it as a plugin by importing the ray/level/score/seed modules into any host (e.g. a game engine or web app) and driving it with the host's own renderer and input.

## Steps
- [x] 1. npm init and install Vite, TypeScript, Vitest; add npm scripts for dev/build/test
- [x] 2. Write src/core/seed.ts (daily seed from date + hash parsing) and test it
- [x] 3. Write src/core/ray.ts (beam state, prism bend rules, refraction/reflection/lens/splitter) and test it
- [x] 4. Write src/core/level.ts (seeded level gen with prisms, currents, walls, goal) and test determinism
- [x] 5. Write src/core/score.ts (distance + prisms + streak + current bonus) and test it
- [x] 6. Add current-zone physics to ray.ts and extend tests
- [x] 7. Build src/render/renderer.ts (Canvas 2D: beam trail, water shimmer, prisms, HUD)
- [x] 8. Build src/main.ts (game loop, keyboard/touch input, pause/restart overlays, URL hash sync)
- [x] 9. Wire daily seed into the URL hash and add a shareable-run test
- [x] 10. Add fail states (wall/dead-end/current escape) and goal-clear level progression
- [x] 11. Run full test suite and production build; fix any failures
- [x] 12. Write README with how to run, how to play, and how to wrap the core as a plugin
- [ ] 13. Fix per-beam distance/current double-counting in main.ts and the README plugin example (account for the beams array and per-beam accounting)
- [ ] 14. Surface fail state when any beam dies (or when all beams die) so single-beam loss with a surviving split beam shows the message
- [ ] 15. Replace the trivial smoke test with a real end-to-end core-loop test (generateLevel -> stepBeam -> checkBeam -> score) across multiple seeds
- [ ] 16. Add a headless/canvas smoke check or screenshot test to verify the renderer actually paints
