'use strict';

const { createSuite } = require('./harness.js');
const Ballast = require('../ballast.js');
const Astrolabe = require('../astrolabe.js');

const suite = createSuite('Ballast & Pressure Tests');

suite.test('calculateChamberPressure computes hydrostatic equilibrium and ballast offset', ({ approxEqual }) => {
  const chamber = Ballast.createBallastChamber({
    depthMeters: 2000,
    ballastLevel: 60,
    targetBallast: 60,
  });
  approxEqual(Ballast.calculateChamberPressure(chamber), 201, 0.2, 'equilibrium pressure');

  Ballast.setBallastLevel(chamber, 80);
  approxEqual(Ballast.calculateChamberPressure(chamber), 230, 0.2, 'over-ballasted pressure');
});

suite.test('evaluateChamberStability flags unstable warnings and stabilized state', ({ assert }) => {
  const chamber = Ballast.createBallastChamber({
    ballastLevel: 20,
    targetBallast: 65,
    tolerance: 8,
  });
  const lowStab = Ballast.evaluateChamberStability(chamber);
  assert.ok(lowStab < 0.55);
  assert.strictEqual(chamber.warning, true);
  assert.strictEqual(chamber.stabilized, false);

  Ballast.setBallastLevel(chamber, 63);
  assert.ok(chamber.stability >= 0.9);
  assert.strictEqual(chamber.warning, false);
  assert.strictEqual(chamber.stabilized, true);
});

suite.test('syncChambersToNodes updates astrolabe node stability', ({ assert }) => {
  const rig = Astrolabe.createAstrolabeRig([{ id: 'n1', chamberId: 'c1' }]);
  const ballast = Ballast.createBallastSystem([{ id: 'c1', nodeId: 'n1', ballastLevel: 50, targetBallast: 50 }]);
  Ballast.syncChambersToNodes(ballast, rig);
  assert.strictEqual(rig.nodes[0].stability, 1);
});

suite.test('adjustBallast clamps between 0 and 100 and respects closed valves', ({ assert }) => {
  const chamber = Ballast.createBallastChamber({ ballastLevel: 95, targetBallast: 50 });
  Ballast.adjustBallast(chamber, 20);
  assert.strictEqual(chamber.ballastLevel, 100);
  Ballast.toggleChamberValve(chamber);
  Ballast.adjustBallast(chamber, -30);
  assert.strictEqual(chamber.ballastLevel, 100);
  Ballast.toggleChamberValve(chamber);
  Ballast.adjustBallast(chamber, -150);
  assert.strictEqual(chamber.ballastLevel, 0);
});

const result = suite.run();
module.exports = result;
