# Changelog

## 0.1.0

First public release.

- Light-ray player with physics-driven bending through water-filled prisms (refraction, reflection, lens focus, splitter)
- Current zones that push the beam sideways/downstream, changing its path mid-flight
- Seeded daily levels (`#seed=YYYY-MM-DD`) with increasing speed and prism density, shareable via URL hash
- Scoring: distance + prisms cleared with streak scaling, plus a current-riding bonus
- Fail states: wall, dead-end, current-bounds escape — instant restart
- Keyboard (arrows/WASD) + touch swipe controls, pause/restart, lightweight HUD
- Framework-free core (ray sim, level gen, scoring, seed parsing) with Vitest unit tests
- Canvas 2D renderer with beam trail, water shimmer, and prism glow
