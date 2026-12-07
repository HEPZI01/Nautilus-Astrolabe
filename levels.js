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
