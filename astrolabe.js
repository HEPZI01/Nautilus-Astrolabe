(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AstrolabeSystem = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const RING_NAMES = ['Outer Altitude', 'Middle Altitude', 'Inner Altitude'];
  const RING_RATIOS = [1.0, 0.72, 0.45];

  function normalizeAngle(deg) {
    const wrapped = ((deg % 360) + 360) % 360;
    return wrapped === 360 ? 0 : wrapped;
  }

  function createRing(index, config = {}) {
    const startAngle = normalizeAngle(config.angle !== undefined ? config.angle : index * 75 + 40);
    const targetAngle = normalizeAngle(config.targetAngle !== undefined ? config.targetAngle : 0);
    return {
      index,
      name: config.name || RING_NAMES[index] || `Ring ${index + 1}`,
      radiusRatio: config.radiusRatio || RING_RATIOS[index] || 0.35,
      angle: startAngle,
      displayAngle: startAngle,
      targetAngle,
      tolerance: Number.isFinite(config.tolerance) ? config.tolerance : 8,
      stepDeg: Number.isFinite(config.stepDeg) ? config.stepDeg : 5,
      aligned: false,
    };
  }

  function createDefaultRings(ringConfigs = []) {
    const rings = [];
    for (let i = 0; i < 3; i++) {
      rings.push(createRing(i, ringConfigs[i] || {}));
    }
    return rings;
  }

  function createAstrolabeNode(config = {}) {
    const rings =
      Array.isArray(config.rings) && config.rings.length > 0
        ? config.rings.map((rc, idx) => createRing(idx, rc))
        : createDefaultRings();
    return {
      id: config.id || 'node-alpha',
      label: config.label || 'Astrolabe Alpha',
      x: Number.isFinite(config.x) ? config.x : 380,
      y: Number.isFinite(config.y) ? config.y : 390,
      baseX: Number.isFinite(config.x) ? config.x : 380,
      baseY: Number.isFinite(config.y) ? config.y : 390,
      radius: config.radius || 118,
      selectedRingIndex: 0,
      rings,
      chamberId: config.chamberId || null,
      stability: Number.isFinite(config.stability) ? config.stability : 1,
      locked: false,
      alignmentFlash: 0,
    };
  }

  function shortestAngleDelta(fromDeg, toDeg) {
    return ((toDeg - fromDeg + 540) % 360) - 180;
  }

  function updateNodeAnimations(node, dt) {
    if (!node || !node.rings) return;
    const lerpRate = Math.min(1, dt * 14);
    for (const ring of node.rings) {
      const delta = shortestAngleDelta(ring.displayAngle, ring.angle);
      ring.displayAngle = normalizeAngle(ring.displayAngle + delta * lerpRate);
    }
    if (node.alignmentFlash > 0) {
      node.alignmentFlash = Math.max(0, node.alignmentFlash - dt * 1.8);
    }
  }

  function createAstrolabeRig(nodeConfigs = []) {
    const nodes = nodeConfigs.map((cfg) => createAstrolabeNode(cfg));
    return {
      nodes,
      activeNodeIndex: 0,
    };
  }

  function selectRing(node, ringIndex) {
    if (!node || !node.rings || node.rings.length === 0) return null;
    const count = node.rings.length;
    const wrapped = ((ringIndex % count) + count) % count;
    node.selectedRingIndex = wrapped;
    return node.rings[wrapped];
  }

  function rotateRing(node, ringIndex, deltaDeg, options = {}) {
    if (!node || !node.rings || !node.rings[ringIndex]) return null;
    if (node.locked && !options.force) return node.rings[ringIndex];
    const ring = node.rings[ringIndex];
    const frictionMult = Number.isFinite(options.frictionMultiplier) ? options.frictionMultiplier : 1;
    const step = deltaDeg * frictionMult;
    ring.angle = normalizeAngle(ring.angle + step);
    return ring;
  }

  function rotateActiveRing(rig, deltaDeg, options = {}) {
    const node = getActiveNode(rig);
    if (!node) return null;
    return rotateRing(node, node.selectedRingIndex, deltaDeg, options);
  }

  function setRingAngle(node, ringIndex, angleDeg) {
    if (!node || !node.rings || !node.rings[ringIndex]) return null;
    const ring = node.rings[ringIndex];
    ring.angle = normalizeAngle(angleDeg);
    return ring;
  }

  function getActiveNode(rig) {
    if (!rig || !rig.nodes || rig.nodes.length === 0) return null;
    const idx = Math.max(0, Math.min(rig.activeNodeIndex || 0, rig.nodes.length - 1));
    return rig.nodes[idx];
  }

  return {
    RING_NAMES,
    RING_RATIOS,
    normalizeAngle,
    shortestAngleDelta,
    createRing,
    createDefaultRings,
    createAstrolabeNode,
    createAstrolabeRig,
    getActiveNode,
    selectRing,
    rotateRing,
    rotateActiveRing,
    setRingAngle,
    updateNodeAnimations,
  };
});
