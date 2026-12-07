'use strict';

const { createSuite } = require('./harness.js');
const Triangulation = require('../triangulation.js');
const LevelCatalog = require('../levels.js');

const suite = createSuite('Star Triangulation Tests');

suite.test('calculateBearing computes cardinal compass azimuths', ({ approxEqual }) => {
  const origin = { nx: 0.5, ny: 0.5 };
  approxEqual(Triangulation.calculateBearing(origin, { nx: 0.5, ny: 0.1 }), 0, 0.1, 'North');
  approxEqual(Triangulation.calculateBearing(origin, { nx: 0.9, ny: 0.5 }), 90, 0.1, 'East');
  approxEqual(Triangulation.calculateBearing(origin, { nx: 0.5, ny: 0.9 }), 180, 0.1, 'South');
  approxEqual(Triangulation.calculateBearing(origin, { nx: 0.1, ny: 0.5 }), 270, 0.1, 'West');
});

suite.test('selectStar connects 3 beacons and rejects incorrect constellations with feedback', ({ assert }) => {
  const starMap = Triangulation.createStarMap();
  Triangulation.selectStar(starMap, 'sirius');
  Triangulation.selectStar(starMap, 'rigel');
  const res = Triangulation.selectStar(starMap, 'deneb');
  assert.strictEqual(res.action, 'validated');
  assert.strictEqual(res.validation.valid, false);
  assert.strictEqual(starMap.triangulated, false);
  assert.strictEqual(starMap.feedbackTone, 'error');
});

suite.test('selectStar locks triangulation when required stars and bearing match', ({ assert }) => {
  const starMap = Triangulation.createStarMap();
  Triangulation.selectStar(starMap, 'polaris');
  Triangulation.selectStar(starMap, 'vega');
  const res = Triangulation.selectStar(starMap, 'altair');
  assert.strictEqual(res.action, 'validated');
  assert.strictEqual(res.validation.valid, true);
  assert.strictEqual(starMap.triangulated, true);
  assert.strictEqual(starMap.feedbackTone, 'success');
});

suite.test('Level 2 advanced 8-star puzzle enforces apex order and tight tolerance', ({ assert }) => {
  const lvl2 = LevelCatalog.getLevelConfig(1);
  const starMap = Triangulation.createStarMap(lvl2.starMap);
  assert.strictEqual(starMap.stars.length, 8);
  assert.strictEqual(starMap.bearingTolerance, 8);

  // Wrong apex order (Rigel first instead of Deneb)
  Triangulation.selectStar(starMap, 'rigel');
  Triangulation.selectStar(starMap, 'sirius');
  const wrongOrder = Triangulation.selectStar(starMap, 'deneb');
  assert.strictEqual(wrongOrder.validation.valid, false);
  assert.strictEqual(wrongOrder.validation.reason, 'bearing-order');

  // Correct apex order (Deneb -> Sirius -> Rigel)
  Triangulation.clearStarSelection(starMap);
  Triangulation.selectStar(starMap, 'deneb');
  Triangulation.selectStar(starMap, 'sirius');
  const ok = Triangulation.selectStar(starMap, 'rigel');
  assert.strictEqual(ok.validation.valid, true);
  assert.strictEqual(starMap.triangulated, true);
});

const result = suite.run();
module.exports = result;
