'use strict';

const { createSuite } = require('./harness.js');
const Astrolabe = require('../astrolabe.js');

const suite = createSuite('Astrolabe Alignment Tests');

suite.test('normalizeAngle wraps negative and >=360 angles cleanly', ({ assert }) => {
  assert.strictEqual(Astrolabe.normalizeAngle(0), 0);
  assert.strictEqual(Astrolabe.normalizeAngle(360), 0);
  assert.strictEqual(Astrolabe.normalizeAngle(725), 5);
  assert.strictEqual(Astrolabe.normalizeAngle(-30), 330);
});

suite.test('angularDistance handles 0/360 wrap-around accurately', ({ assert }) => {
  assert.strictEqual(Astrolabe.angularDistance(355, 5), 10);
  assert.strictEqual(Astrolabe.angularDistance(2, 359), 3);
  assert.strictEqual(Astrolabe.angularDistance(90, 270), 180);
});

suite.test('evaluateRingAlignment respects tolerance boundaries', ({ assert }) => {
  const ring = Astrolabe.createRing(0, { angle: 354, targetAngle: 2, tolerance: 8 });
  assert.strictEqual(Astrolabe.evaluateRingAlignment(ring), true);
  Astrolabe.setRingAngle(ring ? { rings: [ring] } : null, 0, 350);
  assert.strictEqual(Astrolabe.evaluateRingAlignment(ring), false);
});

suite.test('confirmNodeAlignment locks node only when all rings aligned and stable', ({ assert }) => {
  const node = Astrolabe.createAstrolabeNode({
    rings: [
      { angle: 10, targetAngle: 12, tolerance: 6 },
      { angle: 90, targetAngle: 92, tolerance: 6 },
      { angle: 180, targetAngle: 210, tolerance: 6 },
    ],
    stability: 0.9,
  });

  const failRings = Astrolabe.confirmNodeAlignment(node);
  assert.strictEqual(failRings.success, false);
  assert.strictEqual(failRings.reason, 'rings-misaligned');

  Astrolabe.setRingAngle(node, 2, 208);
  node.stability = 0.4;
  const failUnstable = Astrolabe.confirmNodeAlignment(node);
  assert.strictEqual(failUnstable.success, false);
  assert.strictEqual(failUnstable.reason, 'chamber-unstable');

  node.stability = 0.9;
  const ok = Astrolabe.confirmNodeAlignment(node);
  assert.strictEqual(ok.success, true);
  assert.strictEqual(node.locked, true);
  assert.strictEqual(node.rings[2].angle, 210);
});

suite.test('rotateRing scales step by friction multiplier and preserves locked rings', ({ assert }) => {
  const node = Astrolabe.createAstrolabeNode({
    rings: [{ angle: 0, targetAngle: 90, tolerance: 6 }],
  });
  Astrolabe.rotateRing(node, 0, 10, { frictionMultiplier: 1.65 });
  assert.strictEqual(node.rings[0].angle, 16.5);
  node.locked = true;
  Astrolabe.rotateRing(node, 0, 10);
  assert.strictEqual(node.rings[0].angle, 16.5);
});

const result = suite.run();
module.exports = result;
