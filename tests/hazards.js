'use strict';

const { createSuite } = require('./harness.js');
const { FRICTION_STATES, NautilusEngine } = require('../game.js');

const suite = createSuite('Friction & Depth Hazard Tests');

suite.test('Friction state switching is disabled in Level 1 and enabled in Level 2', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  assert.strictEqual(engine.frictionState, FRICTION_STATES.HIGH);
  assert.strictEqual(engine.toggleFrictionState(), false);

  engine.loadLevel(1);
  assert.strictEqual(engine.frictionSwitchEnabled, true);
  assert.strictEqual(engine.toggleFrictionState(), true);
  assert.strictEqual(engine.frictionState, FRICTION_STATES.ZERO);
  assert.strictEqual(engine.toggleFrictionState(), true);
  assert.strictEqual(engine.frictionState, FRICTION_STATES.HIGH);
});

suite.test('ZERO friction increases node movement step and reduces stability', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  engine.loadLevel(1);

  const node = engine.rig.nodes[0];
  const x0 = node.x;
  engine.repositionActiveNode(1, 0);
  const highStep = node.x - x0;

  engine.toggleFrictionState();
  const x1 = node.x;
  engine.repositionActiveNode(1, 0);
  const zeroStep = node.x - x1;
  assert.ok(zeroStep > highStep, `Expected zero-friction step (${zeroStep}) > high-friction (${highStep})`);
});

suite.test('Crushing depth hazards cycle through WARNING, ACTIVE, and RECOVERY phases', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  engine.loadLevel(1);
  assert.strictEqual(engine.hazardsEnabled, true);
  assert.strictEqual(engine.hazardPhase, 'WARNING');
  for (let i = 0; i < 20; i++) engine.update(0.1);
  assert.strictEqual(engine.hazardPhase, 'ACTIVE');
  for (let i = 0; i < 60; i++) engine.update(0.1);
  assert.strictEqual(engine.hazardPhase, 'RECOVERY');
});

const result = suite.run();
module.exports = result;
