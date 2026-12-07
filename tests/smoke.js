'use strict';

const { createSuite } = require('./harness.js');
const AstrolabeSystem = require('../astrolabe.js');
const BallastSystem = require('../ballast.js');
const TriangulationSystem = require('../triangulation.js');
const LevelCatalog = require('../levels.js');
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

suite.test('NautilusEngine transitions from WELCOME to TUTORIAL and PLAYING', ({ assert }) => {
  const engine = new NautilusEngine();
  assert.strictEqual(engine.state, GAME_STATES.WELCOME);
  engine.startNewMission(true);
  assert.strictEqual(engine.state, GAME_STATES.TUTORIAL);
  engine.startNewMission(false);
  assert.strictEqual(engine.state, GAME_STATES.PLAYING);
});

suite.test('NautilusEngine updates abyssal trench environment particles and bubbles', ({ assert }) => {
  const engine = new NautilusEngine();
  assert.ok(engine.environment.bubbles.length >= 30);
  assert.ok(engine.environment.vents.length >= 3);
  const firstBubbleY = engine.environment.bubbles[0].y;
  engine.update(0.1);
  assert.notStrictEqual(engine.environment.bubbles[0].y, firstBubbleY);
});

suite.test('AstrolabeSystem creates astrolabe rig with active node', ({ assert }) => {
  const rig = AstrolabeSystem.createAstrolabeRig([{ id: 'n1', label: 'Node 1', x: 300, y: 400 }]);
  const active = AstrolabeSystem.getActiveNode(rig);
  assert.strictEqual(active.id, 'n1');
  assert.strictEqual(active.x, 300);
  assert.strictEqual(active.rings.length, 3);
  assert.strictEqual(active.rings[0].name, 'Outer Altitude');
  assert.strictEqual(active.rings[1].name, 'Middle Altitude');
  assert.strictEqual(active.rings[2].name, 'Inner Altitude');
});

suite.test('Ring rotation controls rotate and switch rings via keyboard', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  const node = AstrolabeSystem.getActiveNode(engine.rig);
  const startAngle = node.rings[0].angle;
  engine.handleKeyDown('d');
  assert.strictEqual(node.rings[0].angle, AstrolabeSystem.normalizeAngle(startAngle + 8.5));
  engine.handleKeyDown('ArrowDown');
  assert.strictEqual(node.selectedRingIndex, 1);
});

suite.test('BallastSystem links chambers to astrolabe nodes', ({ assert }) => {
  const sys = BallastSystem.createBallastSystem([{ id: 'c1', nodeId: 'n1', ballastLevel: 40, targetBallast: 60 }]);
  const chamber = BallastSystem.getChamberForNode(sys, { id: 'n1', chamberId: 'c1' });
  assert.strictEqual(chamber.id, 'c1');
  assert.strictEqual(chamber.ballastLevel, 40);
});

suite.test('Ballast controls adjust level via W/S and toggle valve via E', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  const node = AstrolabeSystem.getActiveNode(engine.rig);
  const chamber = BallastSystem.getChamberForNode(engine.ballastSystem, node);
  const initial = chamber.ballastLevel;
  engine.handleKeyDown('w');
  assert.strictEqual(chamber.ballastLevel, initial + 5);
  engine.handleKeyDown('e');
  assert.strictEqual(chamber.valveOpen, false);
  engine.handleKeyDown('s');
  assert.strictEqual(chamber.ballastLevel, initial + 5);
  engine.handleKeyDown('e');
  engine.handleKeyDown('s');
  assert.strictEqual(chamber.ballastLevel, initial);
});

suite.test('Two-node astrolabe cycles active node via ArrowRight/ArrowLeft', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  assert.strictEqual(engine.rig.nodes.length, 2);
  assert.strictEqual(engine.rig.activeNodeIndex, 0);
  engine.handleKeyDown('ArrowRight');
  assert.strictEqual(engine.rig.activeNodeIndex, 1);
  engine.handleKeyDown('ArrowLeft');
  assert.strictEqual(engine.rig.activeNodeIndex, 0);
});

suite.test('TriangulationSystem creates celestial star map with coordinates', ({ assert }) => {
  const starMap = TriangulationSystem.createStarMap();
  assert.ok(starMap.stars.length >= 6);
  const polaris = TriangulationSystem.getStarById(starMap, 'polaris');
  assert.strictEqual(polaris.name, 'Polaris');
  assert.ok(polaris.ra && polaris.dec);
});

suite.test('TriangulationSystem calculates star-to-star and triad bearings', ({ approxEqual }) => {
  const north = { nx: 0.5, ny: 0.1 };
  const east = { nx: 0.9, ny: 0.1 };
  approxEqual(TriangulationSystem.calculateBearing(north, east), 90, 0.1, 'eastward bearing');
  const south = { nx: 0.5, ny: 0.9 };
  approxEqual(TriangulationSystem.calculateBearing(north, south), 180, 0.1, 'southward bearing');
});

suite.test('Alignment feedback spawns pulses and updates status banner', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  engine.handleKeyDown(' ');
  assert.ok(engine.statusBanner.timer > 0);
  engine.spawnFeedbackPulse(200, 200, '#4de89f', 120);
  assert.strictEqual(engine.feedbackPulses.length, 1);
  for (let i = 0; i < 12; i++) {
    engine.update(0.1);
  }
  assert.strictEqual(engine.feedbackPulses.length, 0);
});

suite.test('HUD snapshot formats telemetry and pause state toggles', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  const snap = engine.getHudSnapshot();
  assert.strictEqual(snap.levelLabel, '1 · Abyssal Observatory');
  assert.ok(snap.nodeLabel.includes('Observatory'));
  assert.strictEqual(engine.formatTime(125), '02:05');
  engine.togglePause();
  assert.strictEqual(engine.state, GAME_STATES.PAUSED);
  engine.togglePause();
  assert.strictEqual(engine.state, GAME_STATES.PLAYING);
});

suite.test('Scoring system awards points for ballast stability, ring alignment, and triangulation', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  const node = AstrolabeSystem.getActiveNode(engine.rig);
  const chamber = BallastSystem.getChamberForNode(engine.ballastSystem, node);
  BallastSystem.setBallastLevel(chamber, chamber.targetBallast);
  for (const ring of node.rings) {
    ring.angle = ring.targetAngle;
    AstrolabeSystem.evaluateRingAlignment(ring);
  }
  engine.update(0.05);
  assert.ok(engine.score >= 450);
  engine.handleKeyDown(' ');
  assert.ok(engine.score >= 700);
});

suite.test('Countdown to dawn ticks down and triggers GAME_OVER on expiration', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  engine.timeRemaining = 0.15;
  engine.update(0.1);
  assert.ok(engine.timeRemaining < 0.1);
  engine.update(0.1);
  assert.strictEqual(engine.timeRemaining, 0);
  assert.strictEqual(engine.state, GAME_STATES.GAME_OVER);
});

suite.test('Mission progress reaches 100% when chambers stabilized, nodes locked, and stars triangulated', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  for (const chamber of engine.ballastSystem.chambers) {
    BallastSystem.setBallastLevel(chamber, chamber.targetBallast);
  }
  for (const node of engine.rig.nodes) {
    node.stability = 1;
    for (const ring of node.rings) {
      ring.angle = ring.targetAngle;
      AstrolabeSystem.evaluateRingAlignment(ring);
    }
    AstrolabeSystem.confirmNodeAlignment(node);
  }
  TriangulationSystem.selectStar(engine.starMap, 'polaris');
  TriangulationSystem.selectStar(engine.starMap, 'vega');
  TriangulationSystem.selectStar(engine.starMap, 'altair');
  engine.update(0.05);
  assert.strictEqual(engine.missionProgress, 1);
});

suite.test('LevelCatalog loads Abyssal Observatory with 2 nodes and relaxed timer', ({ assert }) => {
  const lvl1 = LevelCatalog.getLevelConfig(0);
  assert.strictEqual(lvl1.id, 'abyssal-observatory');
  assert.strictEqual(lvl1.nodes.length, 2);
  assert.strictEqual(lvl1.chambers.length, 2);
  assert.strictEqual(lvl1.hazardsEnabled, false);
  assert.strictEqual(lvl1.timeLimit, 180);
});

suite.test('Guided tutorial advances dynamically across ballast, rings, nodes, and triangulation', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(true);
  assert.strictEqual(engine.getTutorialStep().step, 1);
  const node0 = engine.rig.nodes[0];
  const chamber0 = BallastSystem.getChamberForNode(engine.ballastSystem, node0);
  BallastSystem.setBallastLevel(chamber0, chamber0.targetBallast);
  BallastSystem.syncChambersToNodes(engine.ballastSystem, engine.rig);
  assert.strictEqual(engine.getTutorialStep().step, 2);
  for (const r of node0.rings) {
    r.angle = r.targetAngle;
    AstrolabeSystem.evaluateRingAlignment(r);
  }
  AstrolabeSystem.confirmNodeAlignment(node0);
  assert.strictEqual(engine.getTutorialStep().step, 3);
});

suite.test('Multi-node controls select 3rd node via key or pointer hit-test', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  engine.loadLevel(1);
  assert.strictEqual(engine.rig.nodes.length, 3);
  engine.handleKeyDown('3');
  assert.strictEqual(engine.rig.activeNodeIndex, 2);
  const firstNode = engine.rig.nodes[0];
  engine.handlePointerClick(firstNode.x, firstNode.y);
  assert.strictEqual(engine.rig.activeNodeIndex, 0);
});

suite.test('Shift+A/D performs fine ring rotation and Escape toggles pause', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  const node = AstrolabeSystem.getActiveNode(engine.rig);
  const start = node.rings[0].angle;
  engine.handleKeyDown('d', { shiftKey: true });
  assert.strictEqual(node.rings[0].angle, AstrolabeSystem.normalizeAngle(start + 1.7));
  engine.handleKeyDown('Escape');
  assert.strictEqual(engine.state, GAME_STATES.PAUSED);
  engine.handleKeyDown('Escape');
  assert.strictEqual(engine.state, GAME_STATES.PLAYING);
});

suite.test('Mouse pointer drag adjusts ballast gauge and rotates altitude ring', ({ assert }) => {
  const engine = new NautilusEngine();
  engine.startNewMission(false);
  const chamber = engine.ballastSystem.chambers[0];
  const rect = engine.getChamberRect(chamber, 0);
  engine.handlePointerDown(rect.x + 10, rect.y + rect.height * 0.25);
  assert.ok(Math.abs(chamber.ballastLevel - 75) <= 2);
  engine.handlePointerUp();

  const node = engine.rig.nodes[0];
  const startAngle = node.rings[0].angle;
  engine.handlePointerDown(node.x, node.y - node.radius);
  engine.handlePointerMove(node.x + node.radius, node.y);
  engine.handlePointerUp();
  assert.notStrictEqual(node.rings[0].angle, startAngle);
});

suite.test('SoundEngine operates safely in headless Node and toggles mute', ({ assert }) => {
  const engine = new NautilusEngine();
  assert.strictEqual(engine.sound.muted, false);
  engine.sound.playCue('ringTick');
  assert.strictEqual(engine.sound.toggleMute(), true);
  assert.strictEqual(engine.sound.toggleMute(), false);
});

const result = suite.run();

if (require.main === module) {
  const subResults = [
    require('./alignment.js'),
    require('./ballast.js'),
    require('./triangulation.js'),
    require('./progression.js'),
    require('./hazards.js'),
  ];
  const all = [result, ...subResults];
  const totalPassed = all.reduce((acc, r) => acc + r.passed, 0);
  const totalFailed = all.reduce((acc, r) => acc + r.failed, 0);
  console.log(`\n=== ALL SUITES TOTAL: ${totalPassed} passed, ${totalFailed} failed ===`);
  if (totalFailed > 0) {
    process.exit(1);
  }
}

module.exports = result;
