# Nautilus Astrolabe Automated Test Suite

Zero-dependency Node.js tests powered by `tests/harness.js`.

## Running All Tests

```bash
node tests/smoke.js
```

`tests/smoke.js` runs the engine smoke suite and automatically executes all module test suites (`alignment.js`, `ballast.js`, `triangulation.js`, `progression.js`, and `hazards.js`), reporting the combined pass/fail summary.

## Individual Suites

- `node tests/alignment.js` — Angle normalization, `0°/360°` wrap-around distance, tolerance checks, friction-scaled rotation, and node lock-in conditions.
- `node tests/ballast.js` — Hydrostatic pressure calculations, stability warnings, valve locking, clamping, and node stability coupling.
- `node tests/triangulation.js` — Cardinal compass azimuth math, invalid constellation feedback, valid triangulation, and Level 2 8-star apex-order validation.
- `node tests/progression.js` — Level 1 & Level 2 completion flow, score breakdown, timer expiration `GAME_OVER`, and instant restart resets.
- `node tests/hazards.js` — `HIGH`/`ZERO` friction state switching, movement speed scaling, `WARNING`/`ACTIVE`/`RECOVERY` depth-gradient cycles, and circle-AABB collision detection.
- `node tests/smoke.js` — Headless engine lifecycle, HUD snapshots, tutorial progression, mouse drag interactions, audio mute safety, and full suite aggregation.
