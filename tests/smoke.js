'use strict';

const { createSuite } = require('./harness.js');
const { GAME_STATES, NautilusEngine } = require('../game.js');

const suite = createSuite('Smoke Tests');

suite.test('NautilusEngine initializes in headless mode', ({ assert }) => {
  const engine = new NautilusEngine();
  assert.strictEqual(engine.state, GAME_STATES.WELCOME);
  assert.strictEqual(engine.logicalWidth, 1280);
  assert.strictEqual(engine.logicalHeight, 760);
  engine.update(0.05);
  assert.ok(engine.elapsedTime > 0);
});

const result = suite.run();
module.exports = result;
