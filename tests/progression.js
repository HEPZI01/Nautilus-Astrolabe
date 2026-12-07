'use strict';

const { createSuite } = require('./harness.js');
const Astrolabe = require('../astrolabe.js');
const Ballast = require('../ballast.js');
const Triangulation = require('../triangulation.js');
const { GAME_STATES, NautilusEngine } = require('../game.js');

const suite = createSuite('Level Progression & State Tests');

function solveCurrentLevel(engine) {
  for (const chamber of engine.ballastSystem.chambers) {
    Ballast.setBallastLevel(chamber, chamber.targetBallast);
  }
  Ballast.syncChambersToNodes(engine.ballastSystem, engine.rig);
  for (const node of engine.rig.nodes) {
    for (const ring of node.rings) {
      ring.angle = ring.targetAngle;
      Astrolabe.evaluateRingAlignment(ring);
    }
    Astrolabe.confirmNodeAlignment(node);
  }
  const req = engine.starMap.requiredStarIds;
  for (const id of req) {
    Triangulation.selectStar(engine.starMap, id);
  }
}

suite.test('Completing Level 1 awards time bonus and concludes sector', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  solveCurrentLevel(engine);
  engine.update(0.05);
  assert.ok(engine.score > 1000);
  assert.strictEqual(engine.state, GAME_STATES.LEVEL_COMPLETE);
  engine.advanceToNextLevel();
  assert.strictEqual(engine.state, GAME_STATES.PLAYING);
  assert.strictEqual(engine.currentLevelIndex, 1);
  assert.strictEqual(engine.rig.nodes.length, 3);
  assert.strictEqual(engine.ballastSystem.chambers.length, 3);
  solveCurrentLevel(engine);
  engine.update(0.05);
  assert.strictEqual(engine.state, GAME_STATES.VICTORY);
  const summary = engine.getPerformanceSummary();
  assert.ok(summary.totalScore > 2000);
  assert.ok(summary.triangulation >= 800);
});

suite.test('Timer expiration transitions engine to GAME_OVER', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  engine.timeRemaining = 0.05;
  engine.update(0.1);
  assert.strictEqual(engine.state, GAME_STATES.GAME_OVER);
  assert.ok(engine.failureReason.length > 0);
});

suite.test('Instant restart resets timer, hull, nodes, and clears GAME_OVER', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  engine.loadLevel(1);
  engine.timeRemaining = 10;
  engine.hullIntegrity = 20;
  engine.rig.nodes[0].locked = true;
  engine.triggerGameOver('Test failure');
  assert.strictEqual(engine.state, GAME_STATES.GAME_OVER);

  engine.handleKeyDown('r');
  assert.strictEqual(engine.state, GAME_STATES.PLAYING);
  assert.strictEqual(engine.currentLevelIndex, 1);
  assert.strictEqual(engine.hullIntegrity, 100);
  assert.strictEqual(engine.timeRemaining, 135);
  assert.strictEqual(engine.rig.nodes[0].locked, false);
});

const result = suite.run();
module.exports = result;
