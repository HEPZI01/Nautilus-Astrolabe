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
        requiredStarIds: ['deneb', 'sirius', 'rigel'],
        bearingTolerance: 9,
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
