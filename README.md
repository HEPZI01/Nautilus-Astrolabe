# Nautilus Astrolabe

**Project ID:** G0705  
**Category:** Sports / Align-Driven Sports  
**Genre:** 2D Underwater Alignment Puzzle Game  
**Repository:** https://github.com/HEPZI01/Nautilus-Astrolabe

Operate chamber-ballast astrolabe rigs across abyssal trench vents before dawn breaks over the ocean surface.

## Features

- **Three-Tier Brass Astrolabes:** Outer, Middle, and Inner altitude rings with smooth animated rotation, degree tick marks, cyan target notches, and lock-in resonance feedback.
- **Chamber-Ballast Pressure System:** Adjust ballast levels (`0%–100%`) to match hydrostatic equilibrium at depth (`1650m–3650m`). Unstable chambers trigger pressure warnings and ring drift.
- **Celestial Star Triangulation:** Interactive star map displaying Right Ascension / Declination coordinates, real-time azimuth bearing calculations, apex-order validation, and visual error/success feedback.
- **Two Playable Levels:**
  - **Level 1 — Abyssal Observatory:** 2 astrolabe nodes, 2 ballast chambers, relaxed 180s dawn countdown, guided 4-step tutorial, no depth hazards.
  - **Level 2 — Crushing Depth:** 3 astrolabe nodes, 3 high-pressure ballast chambers, faster 135s countdown, HIGH/ZERO friction room state switching, moving depth-gradient hazards with warning/active/recovery cycles, and an 8-star advanced bearing puzzle.
- **Scoring & Persistence:** Awards points for ring alignment, chamber stability, star triangulation, dawn speed bonus, and hazard avoidance; persists best score in `localStorage`.
- **Responsive Controls & Web Audio:** Full keyboard, mouse drag, and touch dock support with synthesized Web Audio underwater sound effects and mute toggle.

## Controls

| Action | Keyboard | Mouse / Touch |
| :--- | :--- | :--- |
| Select Ring | `ArrowUp` / `ArrowDown` | Click/drag target ring |
| Rotate Ring | `A` / `D` (`Shift+A/D` for fine 2° step) | Drag ring around node center |
| Select Node | `ArrowLeft` / `ArrowRight` / `Tab` / `1`–`3` | Click node pedestal |
| Adjust Ballast | `W` / `S` (and `E` valve toggle) | Click/drag ballast gauge bar |
| Confirm / Lock Node | `Space` / `Enter` | Click `LOCK NODE` badge |
| Switch Room Friction (L2) | `F` | Click `CHAMBER STATE` panel |
| Reposition Node (L2) | `I` / `J` / `K` / `L` | Drag node core |
| Triangulate Stars | — | Click 3 celestial stars in order |
| Pause / Restart | `P` (or `Esc`) / `R` | HUD buttons |

## Project Structure

```text
Nautilus-Astrolabe/
├── index.html          # Responsive game shell, HUD bar, and state overlays
├── style.css           # Abyssal brass & cyan styling + mobile/tablet breakpoints
├── astrolabe.js        # Ring normalization, angular distance, rotation, and lock logic
├── ballast.js          # Ballast chambers, hydrostatic pressure, and node stability
├── triangulation.js    # Celestial star coordinates, azimuth bearings, and validation
├── levels.js           # Level 1 (Abyssal Observatory) & Level 2 (Crushing Depth)
├── game.js             # Canvas renderer, physics/hazards, audio, input, and state machine
├── tests/              # Zero-dependency Node.js test suite
│   ├── harness.js
│   ├── alignment.js
│   ├── ballast.js
│   ├── triangulation.js
│   ├── progression.js
│   ├── hazards.js
│   ├── smoke.js
│   └── README.md
├── LICENSE
├── README.md
└── .gitignore
```

## Running the Game & Tests

Open `index.html` directly in any modern browser (or serve locally with any static HTTP server).

Run the complete automated test suite with Node.js:

```bash
node tests/smoke.js
```

Run individual suites:

```bash
node tests/alignment.js
node tests/ballast.js
node tests/triangulation.js
node tests/progression.js
node tests/hazards.js
```
