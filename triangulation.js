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

    const requiredStarIds = config.requiredStarIds || ['polaris', 'vega', 'altair'];
    const map = {
      panel: config.panel || { x: 890, y: 120, width: 350, height: 320 },
      stars,
      selectedStarIds: [],
      requiredStarIds,
      targetBearing: Number.isFinite(config.targetBearing) ? config.targetBearing : 0,
      bearingTolerance: Number.isFinite(config.bearingTolerance) ? config.bearingTolerance : 12,
      clue: config.clue || `Apex: ${requiredStarIds[0]}`,
      currentBearing: null,
      triangulated: false,
      feedback: 'Select 3 celestial beacons to triangulate.',
      feedbackTone: 'neutral',
    };

    if (!Number.isFinite(config.targetBearing)) {
      const reqStars = requiredStarIds.map((id) => getStarById(map, id)).filter(Boolean);
      const computed = calculateTriangleBearing(reqStars);
      map.targetBearing = computed !== null ? Math.round(computed) : 0;
    }

    return map;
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

  function normalizeBearing(deg) {
    const wrapped = ((deg % 360) + 360) % 360;
    return Math.round(wrapped * 10) / 10;
  }

  function calculateBearing(starA, starB) {
    if (!starA || !starB) return 0;
    const dx = starB.nx - starA.nx;
    const dy = starB.ny - starA.ny;
    // Compass azimuth: North (0 deg) is -y, East (90 deg) is +x
    const rad = Math.atan2(dx, -dy);
    return normalizeBearing((rad * 180) / Math.PI);
  }

  function calculateTriangleBearing(stars) {
    if (!Array.isArray(stars) || stars.length < 3) return null;
    const [a, b, c] = stars;
    const cx = (a.nx + b.nx + c.nx) / 3;
    const cy = (a.ny + b.ny + c.ny) / 3;
    // Vector from centroid toward apex (first selected star) gives primary celestial bearing
    const rad = Math.atan2(a.nx - cx, -(a.ny - cy));
    return normalizeBearing((rad * 180) / Math.PI);
  }

  function bearingDifference(a, b) {
    const diff = Math.abs(((a - b + 540) % 360) - 180);
    return Math.round(diff * 10) / 10;
  }

  function clearStarSelection(starMap) {
    if (!starMap) return;
    starMap.selectedStarIds = [];
    starMap.currentBearing = null;
    if (!starMap.triangulated) {
      starMap.feedback = 'Select 3 celestial beacons to triangulate.';
      starMap.feedbackTone = 'neutral';
    }
  }

  function validateTriangulation(starMap) {
    if (!starMap || starMap.selectedStarIds.length < 3) {
      return { valid: false, reason: 'incomplete' };
    }
    const selectedStars = starMap.selectedStarIds.map((id) => getStarById(starMap, id)).filter(Boolean);
    const bearing = calculateTriangleBearing(selectedStars);
    starMap.currentBearing = bearing;

    const reqSet = new Set(starMap.requiredStarIds);
    const allRequiredMatched =
      starMap.requiredStarIds.length === 3 &&
      starMap.selectedStarIds.every((id) => reqSet.has(id));
    const delta = bearingDifference(bearing, starMap.targetBearing);
    const withinBearing = delta <= starMap.bearingTolerance;

    if (allRequiredMatched && withinBearing) {
      starMap.triangulated = true;
      starMap.feedback = `Bearing locked at ${Math.round(bearing)}°! Constellation aligned.`;
      starMap.feedbackTone = 'success';
      return { valid: true, bearing, delta };
    }

    starMap.triangulated = false;
    starMap.feedback = allRequiredMatched
      ? `Wrong apex order (${Math.round(bearing)}° vs ${starMap.targetBearing}°). Pick ${starMap.requiredStarIds[0]} first!`
      : `Wrong bearing (${Math.round(bearing)}° vs ${starMap.targetBearing}°). Re-select stars.`;
    starMap.feedbackTone = 'error';
    return { valid: false, reason: allRequiredMatched ? 'bearing-order' : 'wrong-stars', bearing, delta };
  }

  function selectStar(starMap, starId) {
    if (!starMap || starMap.triangulated) return { changed: false };
    const star = getStarById(starMap, starId);
    if (!star) return { changed: false };

    const existingIdx = starMap.selectedStarIds.indexOf(starId);
    if (existingIdx !== -1) {
      starMap.selectedStarIds.splice(existingIdx, 1);
      starMap.currentBearing = null;
      starMap.feedback = `Selected ${starMap.selectedStarIds.length}/3 beacons.`;
      starMap.feedbackTone = 'neutral';
      return { changed: true, action: 'deselected' };
    }

    if (starMap.selectedStarIds.length >= 3) {
      starMap.selectedStarIds = [starId];
      starMap.currentBearing = null;
      starMap.feedback = 'Selected 1/3 beacons.';
      starMap.feedbackTone = 'neutral';
      return { changed: true, action: 'reset-and-selected' };
    }

    starMap.selectedStarIds.push(starId);
    if (starMap.selectedStarIds.length < 3) {
      starMap.feedback = `Selected ${starMap.selectedStarIds.length}/3 beacons.`;
      starMap.feedbackTone = 'neutral';
      return { changed: true, action: 'selected' };
    }

    const validation = validateTriangulation(starMap);
    return { changed: true, action: 'validated', validation };
  }

  function findStarAtPoint(starMap, x, y, hitRadius = 18) {
    if (!starMap) return null;
    for (const star of starMap.stars) {
      const pos = getStarCanvasPosition(starMap, star);
      const dist = Math.hypot(x - pos.x, y - pos.y);
      if (dist <= hitRadius) {
        return star;
      }
    }
    return null;
  }

  return {
    createStarMap,
    getStarById,
    getStarCanvasPosition,
    normalizeBearing,
    calculateBearing,
    calculateTriangleBearing,
    bearingDifference,
    clearStarSelection,
    validateTriangulation,
    selectStar,
    findStarAtPoint,
  };
});
