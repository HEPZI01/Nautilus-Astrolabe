# Nautilus Astrolabe

**Project ID:** G0705  
**Category:** Sports / Align-Driven Sports  
**Genre:** 2D Underwater Alignment Puzzle Game

Operate chamber-ballast astrolabe rigs across abyssal trench vents: align altitude rings, stabilize chamber ballast, triangulate star bearings before dawn, alternate rooms between high-friction and zero-friction states, and evade crushing depth gradients.

## Project Structure

- `index.html` — Game entry page and responsive layout shell
- `style.css` — Underwater atmospheric styling and HUD typography
- `game.js` — Main game loop, rendering, input handling, audio, and state machine
- `astrolabe.js` — Multi-ring astrolabe geometry, rotation, and alignment logic
- `ballast.js` — Chamber ballast levels, pressure balance, and stability calculations
- `triangulation.js` — Celestial star map, bearing math, and triangulation validation
- `levels.js` — Level 1 (Abyssal Observatory) and Level 2 (Crushing Depth) definitions
- `tests/` — Zero-dependency Node.js automated test suite

## Running Tests

```bash
node tests/smoke.js
```
