(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TriangulationSystem = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createStarMap(config = {}) {
    const stars = Array.isArray(config.stars) && config.stars.length > 0
      ? config.stars.map((s) => ({
          id: s.id,
          name: s.name,
          ra: s.ra,
          dec: s.dec,
          nx: s.nx, // normalized 0..1 inside star map panel
          ny: s.ny,
          magnitude: s.magnitude || 1,
        }))
      : [
          { id: 'polaris', name: 'Polaris', ra: '02h 31m', dec: '+89°', nx: 0.48, ny: 0.16, magnitude: 1.4 },
          { id: 'vega', name: 'Vega', ra: '18h 36m', dec: '+38°', nx: 0.2, ny: 0.34, magnitude: 1.3 },
          { id: 'altair', name: 'Altair', ra: '19h 50m', dec: '+08°', nx: 0.78, ny: 0.42, magnitude: 1.2 },
          { id: 'deneb', name: 'Deneb', ra: '20h 41m', dec: '+45°', nx: 0.64, ny: 0.24, magnitude: 1.1 },
          { id: 'sirius', name: 'Sirius', ra: '06h 45m', dec: '-16°', nx: 0.28, ny: 0.76, magnitude: 1.5 },
          { id: 'rigel', name: 'Rigel', ra: '05h 14m', dec: '-08°', nx: 0.72, ny: 0.8, magnitude: 1.2 },
        ];

    return {
      panel: config.panel || { x: 890, y: 120, width: 350, height: 320 },
      stars,
      selectedStarIds: [],
      requiredStarIds: config.requiredStarIds || ['polaris', 'vega', 'altair'],
      targetBearing: Number.isFinite(config.targetBearing) ? config.targetBearing : 122,
      bearingTolerance: Number.isFinite(config.bearingTolerance) ? config.bearingTolerance : 12,
      currentBearing: null,
      triangulated: false,
      feedback: 'Select 3 celestial beacons to triangulate.',
      feedbackTone: 'neutral',
    };
  }

  function getStarById(starMap, id) {
    if (!starMap || !Array.isArray(starMap.stars)) return null;
    return starMap.stars.find((s) => s.id === id) || null;
  }

  function getStarCanvasPosition(starMap, star) {
    const p = starMap.panel;
    return {
      x: p.x + 28 + star.nx * (p.width - 56),
      y: p.y + 48 + star.ny * (p.height - 84),
    };
  }

  return {
    createStarMap,
    getStarById,
    getStarCanvasPosition,
  };
});
