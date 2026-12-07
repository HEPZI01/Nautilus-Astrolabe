(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AstrolabeSystem = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const RING_NAMES = ['Outer Altitude', 'Middle Altitude', 'Inner Altitude'];

  function normalizeAngle(deg) {
    const wrapped = ((deg % 360) + 360) % 360;
    return wrapped === 360 ? 0 : wrapped;
  }

  function createAstrolabeNode(config = {}) {
    return {
      id: config.id || 'node-alpha',
      label: config.label || 'Astrolabe Alpha',
      x: Number.isFinite(config.x) ? config.x : 380,
      y: Number.isFinite(config.y) ? config.y : 390,
      baseX: Number.isFinite(config.x) ? config.x : 380,
      baseY: Number.isFinite(config.y) ? config.y : 390,
      radius: config.radius || 118,
      selectedRingIndex: 0,
      rings: config.rings || [],
      chamberId: config.chamberId || null,
      stability: Number.isFinite(config.stability) ? config.stability : 1,
      locked: false,
      alignmentFlash: 0,
    };
  }

  function createAstrolabeRig(nodeConfigs = []) {
    const nodes = nodeConfigs.map((cfg) => createAstrolabeNode(cfg));
    return {
      nodes,
      activeNodeIndex: 0,
    };
  }

  function getActiveNode(rig) {
    if (!rig || !rig.nodes || rig.nodes.length === 0) return null;
    const idx = Math.max(0, Math.min(rig.activeNodeIndex || 0, rig.nodes.length - 1));
    return rig.nodes[idx];
  }

  return {
    RING_NAMES,
    normalizeAngle,
    createAstrolabeNode,
    createAstrolabeRig,
    getActiveNode,
  };
});
