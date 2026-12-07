(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BallastSystem = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function createBallastChamber(config = {}) {
    const targetBallast = clamp(Number.isFinite(config.targetBallast) ? config.targetBallast : 55, 0, 100);
    const ballastLevel = clamp(Number.isFinite(config.ballastLevel) ? config.ballastLevel : 35, 0, 100);
    const depthMeters = Number.isFinite(config.depthMeters) ? config.depthMeters : 1800;

    return {
      id: config.id || 'chamber-1',
      label: config.label || 'Ballast Chamber I',
      nodeId: config.nodeId || 'node-1',
      ballastLevel,
      targetBallast,
      tolerance: Number.isFinite(config.tolerance) ? config.tolerance : 8,
      depthMeters,
      pressure: 100,
      targetPressure: 100,
      stability: 0.5,
      stabilized: false,
      valveOpen: true,
      warning: false,
    };
  }

  function createBallastSystem(chamberConfigs = []) {
    return {
      chambers: chamberConfigs.map((cfg) => createBallastChamber(cfg)),
      activeChamberIndex: 0,
    };
  }

  function getChamberById(system, id) {
    if (!system || !Array.isArray(system.chambers)) return null;
    return system.chambers.find((c) => c.id === id) || null;
  }

  function getChamberForNode(system, node) {
    if (!system || !node) return null;
    if (node.chamberId) {
      const byId = getChamberById(system, node.chamberId);
      if (byId) return byId;
    }
    return system.chambers.find((c) => c.nodeId === node.id) || system.chambers[0] || null;
  }

  function calculateChamberPressure(chamber) {
    if (!chamber) return 0;
    const ambientAtm = 1 + chamber.depthMeters / 10;
    const ballastDelta = chamber.ballastLevel - chamber.targetBallast;
    // Balanced chamber matches ambient hydrostatic equilibrium; imbalance spikes or drops internal psi
    return Math.round((ambientAtm + ballastDelta * 1.45) * 10) / 10;
  }

  function evaluateChamberStability(chamber) {
    if (!chamber) return 0;
    const diff = Math.abs(chamber.ballastLevel - chamber.targetBallast);
    const stability = clamp(1 - diff / 45, 0.1, 1);
    chamber.targetPressure = Math.round((1 + chamber.depthMeters / 10) * 10) / 10;
    chamber.pressure = calculateChamberPressure(chamber);
    chamber.stability = Number(stability.toFixed(3));
    chamber.stabilized = diff <= chamber.tolerance && chamber.stability >= 0.7;
    chamber.warning = chamber.stability < 0.55;
    return chamber.stability;
  }

  function syncChambersToNodes(ballastSystem, rig) {
    if (!ballastSystem || !rig || !rig.nodes) return;
    for (const node of rig.nodes) {
      const chamber = getChamberForNode(ballastSystem, node);
      if (chamber) {
        evaluateChamberStability(chamber);
        node.stability = chamber.stability;
      }
    }
  }

  function adjustBallast(chamber, delta, options = {}) {
    if (!chamber) return null;
    if (!chamber.valveOpen && !options.force) return chamber;
    chamber.ballastLevel = clamp(chamber.ballastLevel + delta, 0, 100);
    evaluateChamberStability(chamber);
    return chamber;
  }

  function setBallastLevel(chamber, level) {
    if (!chamber) return null;
    chamber.ballastLevel = clamp(level, 0, 100);
    evaluateChamberStability(chamber);
    return chamber;
  }

  function toggleChamberValve(chamber) {
    if (!chamber) return false;
    chamber.valveOpen = !chamber.valveOpen;
    return chamber.valveOpen;
  }

  return {
    clamp,
    createBallastChamber,
    createBallastSystem,
    getChamberById,
    getChamberForNode,
    calculateChamberPressure,
    evaluateChamberStability,
    syncChambersToNodes,
    adjustBallast,
    setBallastLevel,
    toggleChamberValve,
  };
});
