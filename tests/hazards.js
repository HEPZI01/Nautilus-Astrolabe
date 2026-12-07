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
  // Keep nodes clear of test sweep so hull remains intact throughout full cycle
  engine.hazards = [];
  engine.hazards = [{ id: 'far', axis: 'y', x: 90, y: 120, width: 40, height: 40, vx: 0, vy: 10, minPos: 100, maxPos: 160 }];
  assert.strictEqual(engine.hazardsEnabled, true);
  assert.strictEqual(engine.hazardPhase, 'WARNING');
  for (let i = 0; i < 20; i++) engine.update(0.1);
  assert.strictEqual(engine.hazardPhase, 'ACTIVE');
  for (let i = 0; i < 60; i++) engine.update(0.1);
  assert.strictEqual(engine.hazardPhase, 'RECOVERY');
});

suite.test('circleIntersectsRect and checkHazardCollisions detect crushing depth impacts and GAME_OVER', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  engine.loadLevel(1);
  assert.strictEqual(engine.circleIntersectsRect(200, 200, 50, { x: 180, y: 180, width: 80, height: 80 }), true);
  assert.strictEqual(engine.circleIntersectsRect(200, 200, 20, { x: 400, y: 400, width: 40, height: 40 }), false);

  engine.hazardPhase = 'ACTIVE';
  engine.damageGraceTimer = 0;
  engine.hazards = [{ id: 'test-h', axis: 'y', x: engine.rig.nodes[0].x - 30, y: engine.rig.nodes[0].y - 30, width: 60, height: 60, vx: 0, vy: 0, minPos: 0, maxPos: 600 }];
  const hit = engine.checkHazardCollisions();
  assert.strictEqual(hit, true);
  assert.ok(engine.hullIntegrity < 100);

  engine.hullIntegrity = 15;
  engine.damageGraceTimer = 0;
  engine.checkHazardCollisions();
  assert.strictEqual(engine.hullIntegrity, 0);
  assert.strictEqual(engine.state, 'GAME_OVER');
});

suite.test('Temporary RECOVERY and WARNING periods prevent hazard collisions', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  engine.loadLevel(1);
  engine.hazards = [{ id: 'overlap', axis: 'y', x: engine.rig.nodes[0].x - 20, y: engine.rig.nodes[0].y - 20, width: 50, height: 50, vx: 0, vy: 0, minPos: 0, maxPos: 600 }];
  engine.hazardPhase = 'WARNING';
  assert.strictEqual(engine.checkHazardCollisions(), false);
  engine.hazardPhase = 'RECOVERY';
  assert.strictEqual(engine.checkHazardCollisions(), false);
  assert.strictEqual(engine.hullIntegrity, 100);
});

const result = suite.run();
module.exports = result;
