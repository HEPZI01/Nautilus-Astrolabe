(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LevelCatalog = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const LEVELS = [
    {
      id: 'abyssal-observatory',
      number: 1,
      name: '1 · Abyssal Observatory',
      title: 'Level 1 — Abyssal Observatory',
      objective: 'Stabilize both ballast chambers (W/S), align both astrolabe rigs (A/D + Space), and triangulate Polaris–Vega–Altair.',
      timeLimit: 180,
      hazardsEnabled: false,
      frictionSwitchEnabled: false,
      initialFriction: 'HIGH',
      nodes: [
        {
          id: 'node-1',
          label: 'Observatory West',
          x: 270,
          y: 410,
          radius: 112,
          chamberId: 'chamber-1',
          rings: [
            { angle: 30, targetAngle: 60, tolerance: 10, stepDeg: 10 },
            { angle: 120, targetAngle: 90, tolerance: 10, stepDeg: 10 },
            { angle: 240, targetAngle: 210, tolerance: 10, stepDeg: 10 },
          ],
        },
        {
          id: 'node-2',
          label: 'Observatory East',
          x: 640,
          y: 410,
          radius: 112,
          chamberId: 'chamber-2',
          rings: [
            { angle: 150, targetAngle: 180, tolerance: 10, stepDeg: 10 },
            { angle: 310, targetAngle: 340, tolerance: 10, stepDeg: 10 },
            { angle: 70, targetAngle: 40, tolerance: 10, stepDeg: 10 },
          ],
        },
      ],
      chambers: [
        {
          id: 'chamber-1',
          label: 'West Ballast',
          nodeId: 'node-1',
          ballastLevel: 35,
          targetBallast: 60,
          tolerance: 10,
          depthMeters: 1650,
        },
        {
          id: 'chamber-2',
          label: 'East Ballast',
          nodeId: 'node-2',
          ballastLevel: 72,
          targetBallast: 45,
          tolerance: 10,
          depthMeters: 1650,
        },
      ],
      starMap: {
        panel: { x: 890, y: 120, width: 350, height: 320 },
        requiredStarIds: ['polaris', 'vega', 'altair'],
        bearingTolerance: 14,
        clue: 'Constellation: Polaris -> Vega -> Altair',
      },
      hazards: [],
    },
    {
      id: 'crushing-depth',
      number: 2,
      name: '2 · Crushing Depth',
      title: 'Level 2 — Crushing Depth',
      objective: 'Switch HIGH/ZERO friction (F) to move nodes clear of depth gradients, stabilize 3 chambers, align all rings, and lock advanced bearings.',
      timeLimit: 135,
      hazardsEnabled: true,
      frictionSwitchEnabled: true,
      initialFriction: 'HIGH',
      nodes: [
        {
          id: 'node-1',
          label: 'Trench North',
          x: 245,
          y: 235,
          radius: 96,
          chamberId: 'chamber-1',
          rings: [
            { angle: 45, targetAngle: 105, tolerance: 6, stepDeg: 10 },
            { angle: 210, targetAngle: 150, tolerance: 6, stepDeg: 10 },
            { angle: 300, targetAngle: 20, tolerance: 6, stepDeg: 10 },
          ],
        },
        {
          id: 'node-2',
          label: 'Trench Center',
          x: 615,
          y: 245,
          radius: 96,
          chamberId: 'chamber-2',
          rings: [
            { angle: 120, targetAngle: 200, tolerance: 6, stepDeg: 10 },
            { angle: 15, targetAngle: 295, tolerance: 6, stepDeg: 10 },
            { angle: 255, targetAngle: 175, tolerance: 6, stepDeg: 10 },
          ],
        },
        {
          id: 'node-3',
          label: 'Abyssal Core',
          x: 430,
          y: 525,
          radius: 96,
          chamberId: 'chamber-3',
          rings: [
            { angle: 330, targetAngle: 40, tolerance: 6, stepDeg: 10 },
            { angle: 185, targetAngle: 95, tolerance: 6, stepDeg: 10 },
            { angle: 80, targetAngle: 220, tolerance: 6, stepDeg: 10 },
          ],
        },
      ],
      chambers: [
        {
          id: 'chamber-1',
          label: 'North Ballast',
          nodeId: 'node-1',
          ballastLevel: 24,
          targetBallast: 68,
          tolerance: 6,
          depthMeters: 3400,
        },
        {
          id: 'chamber-2',
          label: 'Center Ballast',
          nodeId: 'node-2',
          ballastLevel: 82,
          targetBallast: 38,
          tolerance: 6,
          depthMeters: 3400,
        },
        {
          id: 'chamber-3',
          label: 'Core Ballast',
          nodeId: 'node-3',
          ballastLevel: 18,
          targetBallast: 54,
          tolerance: 6,
          depthMeters: 3650,
        },
      ],
      starMap: {
        panel: { x: 890, y: 120, width: 350, height: 320 },
        stars: [
          { id: 'polaris', name: 'Polaris', ra: '02h 31m', dec: '+89°', nx: 0.48, ny: 0.14, magnitude: 1.4 },
          { id: 'vega', name: 'Vega', ra: '18h 36m', dec: '+38°', nx: 0.16, ny: 0.34, magnitude: 1.3 },
          { id: 'deneb', name: 'Deneb', ra: '20h 41m', dec: '+45°', nx: 0.68, ny: 0.2, magnitude: 1.3 },
          { id: 'capella', name: 'Capella', ra: '05h 16m', dec: '+46°', nx: 0.32, ny: 0.24, magnitude: 1.1 },
          { id: 'altair', name: 'Altair', ra: '19h 50m', dec: '+08°', nx: 0.84, ny: 0.44, magnitude: 1.2 },
          { id: 'antares', name: 'Antares', ra: '16h 29m', dec: '-26°', nx: 0.54, ny: 0.56, magnitude: 1.2 },
          { id: 'sirius', name: 'Sirius', ra: '06h 45m', dec: '-16°', nx: 0.24, ny: 0.78, magnitude: 1.5 },
          { id: 'rigel', name: 'Rigel', ra: '05h 14m', dec: '-08°', nx: 0.76, ny: 0.82, magnitude: 1.3 },
        ],
        requiredStarIds: ['deneb', 'sirius', 'rigel'],
        bearingTolerance: 8,
        clue: 'Advanced Triad: Deneb (Apex) -> Sirius -> Rigel',
      },
      hazards: [
        { id: 'grad-1', axis: 'y', x: 90, y: 120, width: 730, height: 68, vx: 0, vy: 58, minPos: 105, maxPos: 560 },
        { id: 'grad-2', axis: 'x', x: 140, y: 95, width: 64, height: 560, vx: 66, vy: 0, minPos: 95, maxPos: 740 },
      ],
    },
  ];

  function getLevelConfig(index) {
    if (!Number.isFinite(index) || index < 0 || index >= LEVELS.length) {
      return null;
    }
    return JSON.parse(JSON.stringify(LEVELS[index]));
  }

  function getLevelCount() {
    return LEVELS.length;
  }

  return {
    LEVELS,
    getLevelConfig,
    getLevelCount,
  };
});
