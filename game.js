(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NautilusGame = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const AstrolabeSys =
    typeof module === 'object' && module.exports
      ? require('./astrolabe.js')
      : (typeof globalThis !== 'undefined' && globalThis.AstrolabeSystem) || {};

  const BallastSys =
    typeof module === 'object' && module.exports
      ? require('./ballast.js')
      : (typeof globalThis !== 'undefined' && globalThis.BallastSystem) || {};

  const TriangulationSys =
    typeof module === 'object' && module.exports
      ? require('./triangulation.js')
      : (typeof globalThis !== 'undefined' && globalThis.TriangulationSystem) || {};

  const LevelCatalogSys =
    typeof module === 'object' && module.exports
      ? require('./levels.js')
      : (typeof globalThis !== 'undefined' && globalThis.LevelCatalog) || {};

  const GAME_STATES = {
    WELCOME: 'WELCOME',
    TUTORIAL: 'TUTORIAL',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    VICTORY: 'VICTORY',
    GAME_OVER: 'GAME_OVER',
  };

  const FRICTION_STATES = {
    HIGH: 'HIGH',
    ZERO: 'ZERO',
  };

  const FRICTION_PROFILES = {
    HIGH: {
      id: 'HIGH',
      label: 'HIGH FRICTION',
      moveStep: 22,
      rotationMultiplier: 0.85,
      stabilityModifier: 0.12,
      glideDamping: 0.15,
    },
    ZERO: {
      id: 'ZERO',
      label: 'ZERO FRICTION',
      moveStep: 56,
      rotationMultiplier: 1.65,
      stabilityModifier: -0.18,
      glideDamping: 0.9,
    },
  };

  const STORAGE_KEY = 'nautilus_astrolabe_best_score_v1';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensureContext() {
      if (this.muted || typeof window === 'undefined') return null;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!this.ctx) {
        this.ctx = new Ctx();
      }
      if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playCue(cueName) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const presets = {
        ringTick: { type: 'triangle', f0: 420, f1: 380, dur: 0.055, vol: 0.06 },
        ballast: { type: 'sine', f0: 190, f1: 240, dur: 0.09, vol: 0.08 },
        lock: { type: 'sine', f0: 523.25, f1: 783.99, dur: 0.24, vol: 0.12 },
        starSelect: { type: 'sine', f0: 660, f1: 880, dur: 0.11, vol: 0.08 },
        triangulated: { type: 'triangle', f0: 523.25, f1: 1046.5, dur: 0.35, vol: 0.14 },
        error: { type: 'sawtooth', f0: 170, f1: 120, dur: 0.22, vol: 0.08 },
        impact: { type: 'sawtooth', f0: 110, f1: 55, dur: 0.32, vol: 0.15 },
        frictionSwitch: { type: 'sine', f0: 320, f1: 480, dur: 0.16, vol: 0.09 },
        victory: { type: 'triangle', f0: 440, f1: 880, dur: 0.45, vol: 0.14 },
      };
      const p = presets[cueName] || presets.ringTick;
      osc.type = p.type;
      osc.frequency.setValueAtTime(p.f0, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, p.f1), now + p.dur);
      gain.gain.setValueAtTime(p.vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + p.dur);
      osc.start(now);
      osc.stop(now + p.dur);
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }
  }

  class NautilusEngine {
    constructor(options = {}) {
      this.logicalWidth = options.width || 1280;
      this.logicalHeight = options.height || 760;
      this.canvas = options.canvas || null;
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.state = GAME_STATES.WELCOME;
      this.elapsedTime = 0;
      this.lastTimestamp = 0;
      this.rafId = null;
      this.running = false;
      this.bestScore = this.loadBestScore();
      this.dom = options.dom || null;
      this.sound = new SoundEngine();
      this.environment = this.createEnvironment();
      this.feedbackPulses = [];
      this.statusBanner = { text: '', tone: 'info', timer: 0 };
      this.currentLevelIndex = 0;
      this.currentLevelName = '1 · Abyssal Observatory';
      this.currentObjective = '';
      this.frictionSwitchEnabled = false;
      this.frictionState = FRICTION_STATES.HIGH;
      this.hazardsEnabled = false;
      this.hazards = [];
      this.hazardCycleTimer = 0;
      this.hazardPhase = 'WARNING'; // WARNING -> ACTIVE -> RECOVERY
      this.hullIntegrity = 100;
      this.maxHullIntegrity = 100;
      this.damageGraceTimer = 0;
      this.hazardHitsTaken = 0;
      this.dragState = null;
      this.shakeTimer = 0;
      this.damageFlash = 0;
      this.levelDuration = 180;
      this.timeRemaining = 180;
      this.failureReason = '';
      this.score = 0;
      this.scoreBreakdown = {
        ringAlignment: 0,
        ballastStability: 0,
        triangulation: 0,
        timeBonus: 0,
        hazardAvoidance: 0,
      };
      this.missionProgress = 0;
      this.loadLevel(0);
    }

    loadLevel(levelIndex) {
      const cfg = LevelCatalogSys.getLevelConfig ? LevelCatalogSys.getLevelConfig(levelIndex) : null;
      if (!cfg) return false;
      this.currentLevelIndex = levelIndex;
      this.currentLevelName = cfg.name;
      this.currentObjective = cfg.objective;
      this.frictionSwitchEnabled = Boolean(cfg.frictionSwitchEnabled);
      this.frictionState = cfg.initialFriction || FRICTION_STATES.HIGH;
      this.hazardsEnabled = Boolean(cfg.hazardsEnabled);
      this.hazards = (cfg.hazards || []).map((h) => ({ ...h }));
      this.hazardCycleTimer = 0;
      this.hazardPhase = this.hazardsEnabled ? 'WARNING' : 'RECOVERY';
      this.hullIntegrity = 100;
      this.damageGraceTimer = 0;
      this.hazardHitsTaken = 0;
      this.levelDuration = cfg.timeLimit;
      this.timeRemaining = cfg.timeLimit;
      this.rig = AstrolabeSys.createAstrolabeRig(cfg.nodes);
      this.ballastSystem = BallastSys.createBallastSystem(cfg.chambers);
      this.starMap = TriangulationSys.createStarMap(cfg.starMap);
      if (BallastSys.syncChambersToNodes) {
        BallastSys.syncChambersToNodes(this.ballastSystem, this.rig);
      }
      for (const node of this.rig.nodes) {
        AstrolabeSys.evaluateNodeAlignment(node);
      }
      this.computeMissionProgress();
      return true;
    }

    getFrictionProfile() {
      return FRICTION_PROFILES[this.frictionState] || FRICTION_PROFILES.HIGH;
    }

    toggleFrictionState() {
      if (!this.frictionSwitchEnabled) {
        this.showStatusBanner('Friction switch locked in Observatory sector.', 'info', 1.6);
        return false;
      }
      this.frictionState =
        this.frictionState === FRICTION_STATES.HIGH ? FRICTION_STATES.ZERO : FRICTION_STATES.HIGH;
      if (this.sound) this.sound.playCue('frictionSwitch');
      const profile = this.getFrictionProfile();
      this.showStatusBanner(
        `Room switched to ${profile.label}: ${
          this.frictionState === FRICTION_STATES.ZERO ? 'Fast movement, lower stability!' : 'Stable alignment!'
        }`,
        'info'
      );
      return true;
    }

    updateHazards(dt) {
      if (!this.hazardsEnabled || this.hazards.length === 0) return;
      if (this.damageGraceTimer > 0) {
        this.damageGraceTimer = Math.max(0, this.damageGraceTimer - dt);
      }

      // Cycle: WARNING (1.8s) -> ACTIVE (5.5s) -> RECOVERY (3.2s)
      this.hazardCycleTimer += dt;
      if (this.hazardPhase === 'WARNING' && this.hazardCycleTimer >= 1.8) {
        this.hazardPhase = 'ACTIVE';
        this.hazardCycleTimer = 0;
      } else if (this.hazardPhase === 'ACTIVE' && this.hazardCycleTimer >= 5.5) {
        this.hazardPhase = 'RECOVERY';
        this.hazardCycleTimer = 0;
      } else if (this.hazardPhase === 'RECOVERY' && this.hazardCycleTimer >= 3.2) {
        this.hazardPhase = 'WARNING';
        this.hazardCycleTimer = 0;
      }

      // Move depth-gradient fronts during WARNING/ACTIVE
      if (this.hazardPhase !== 'RECOVERY') {
        const speedFactor = this.hazardPhase === 'WARNING' ? 0.2 : 1.0;
        for (const h of this.hazards) {
          if (h.axis === 'y') {
            h.y += h.vy * speedFactor * dt;
            if (h.y < h.minPos) {
              h.y = h.minPos;
              h.vy = Math.abs(h.vy);
            } else if (h.y > h.maxPos) {
              h.y = h.maxPos;
              h.vy = -Math.abs(h.vy);
            }
          } else {
            h.x += h.vx * speedFactor * dt;
            if (h.x < h.minPos) {
              h.x = h.minPos;
              h.vx = Math.abs(h.vx);
            } else if (h.x > h.maxPos) {
              h.x = h.maxPos;
              h.vx = -Math.abs(h.vx);
            }
          }
        }
      }
      this.checkHazardCollisions();
    }

    circleIntersectsRect(cx, cy, r, rect) {
      const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.width));
      const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.height));
      const dx = cx - closestX;
      const dy = cy - closestY;
      return dx * dx + dy * dy <= r * r;
    }

    checkHazardCollisions() {
      if (!this.hazardsEnabled || this.hazardPhase !== 'ACTIVE' || this.damageGraceTimer > 0) {
        return false;
      }
      for (const node of this.rig.nodes) {
        for (const h of this.hazards) {
          if (this.circleIntersectsRect(node.x, node.y, node.radius * 0.65, h)) {
            this.hullIntegrity = Math.max(0, this.hullIntegrity - 18);
            this.hazardHitsTaken += 1;
            this.damageGraceTimer = 1.6;
            this.shakeTimer = 0.35;
            this.damageFlash = 0.75;
            if (this.sound) this.sound.playCue('impact');
            this.spawnFeedbackPulse(node.x, node.y, '#ff5d6c', node.radius * 1.6);
            this.showStatusBanner(
              `Depth crush hit ${node.label}! Hull ${this.hullIntegrity}% — Dodge with I/J/K/L or drag!`,
              'error'
            );
            if (this.hullIntegrity <= 0) {
              this.triggerGameOver('Submersible hull crushed by abyssal depth gradient.');
            }
            return true;
          }
        }
      }
      return false;
    }

    repositionActiveNode(dxDir, dyDir) {
      const node = AstrolabeSys.getActiveNode ? AstrolabeSys.getActiveNode(this.rig) : null;
      if (!node || !AstrolabeSys.moveNode) return false;
      const profile = this.getFrictionProfile();
      AstrolabeSys.moveNode(node, dxDir * profile.moveStep, dyDir * profile.moveStep);
      return true;
    }

    awardPoints(amount, category = 'ringAlignment') {
      if (!Number.isFinite(amount) || amount <= 0) return;
      this.score += amount;
      if (this.scoreBreakdown && Object.prototype.hasOwnProperty.call(this.scoreBreakdown, category)) {
        this.scoreBreakdown[category] += amount;
      }
      this.saveBestScore(this.score);
    }

    evaluateIncrementalScoring() {
      if (this.rig && this.rig.nodes) {
        for (const node of this.rig.nodes) {
          for (const ring of node.rings) {
            if (ring.aligned && !ring._scored) {
              ring._scored = true;
              this.awardPoints(100, 'ringAlignment');
            }
          }
          if (node.locked && !node._lockScored) {
            node._lockScored = true;
            this.awardPoints(250, 'ringAlignment');
          }
        }
      }
      if (this.ballastSystem && this.ballastSystem.chambers) {
        for (const chamber of this.ballastSystem.chambers) {
          if (chamber.stabilized && !chamber._scored) {
            chamber._scored = true;
            this.awardPoints(150, 'ballastStability');
          }
        }
      }
      if (this.starMap && this.starMap.triangulated && !this.starMap._scored) {
        this.starMap._scored = true;
        this.awardPoints(400, 'triangulation');
      }
    }

    computeMissionProgress() {
      const chambers = this.ballastSystem && this.ballastSystem.chambers ? this.ballastSystem.chambers : [];
      const nodes = this.rig && this.rig.nodes ? this.rig.nodes : [];
      const totalWeight = chambers.length + nodes.length * 2 + 2;
      if (totalWeight <= 0) {
        this.missionProgress = 0;
        return 0;
      }
      let earned = 0;
      for (const c of chambers) {
        if (c.stabilized) earned += 1;
      }
      for (const n of nodes) {
        if (n.locked) {
          earned += 2;
        } else if (n.rings && n.rings.length > 0) {
          const alignedCount = n.rings.filter((r) => r.aligned).length;
          earned += (alignedCount / n.rings.length) * 1.2;
        }
      }
      if (this.starMap && this.starMap.triangulated) {
        earned += 2;
      }
      this.missionProgress = Math.min(1, Math.max(0, earned / totalWeight));
      return this.missionProgress;
    }

    getTutorialStep() {
      const node = AstrolabeSys.getActiveNode ? AstrolabeSys.getActiveNode(this.rig) : null;
      const chamber = node && BallastSys.getChamberForNode ? BallastSys.getChamberForNode(this.ballastSystem, node) : null;
      if (chamber && !chamber.stabilized) {
        return {
          step: 1,
          total: 4,
          title: 'Step 1/4 · Balance Chamber Ballast',
          detail: 'Press W / S (or click the ballast gauge) to match the gold target line.',
        };
      }
      if (node && !node.locked) {
        return {
          step: 2,
          total: 4,
          title: 'Step 2/4 · Align Altitude Rings',
          detail: 'Use Up/Down to pick a ring, A/D to rotate to cyan notches, then Space to lock.',
        };
      }
      const anyUnlocked = this.rig && this.rig.nodes.some((n) => !n.locked);
      if (anyUnlocked) {
        return {
          step: 3,
          total: 4,
          title: 'Step 3/4 · Stabilize Second Rig',
          detail: 'Press Right Arrow (or click Observatory East) and lock the remaining rig.',
        };
      }
      return {
        step: 4,
        total: 4,
        title: 'Step 4/4 · Star Triangulation Tutorial',
        detail: 'Click Polaris -> Vega -> Altair on the Star Map to triangulate the target bearing.',
      };
    }

    getHudSnapshot() {
      const node = AstrolabeSys.getActiveNode ? AstrolabeSys.getActiveNode(this.rig) : null;
      const chamber = node && BallastSys.getChamberForNode ? BallastSys.getChamberForNode(this.ballastSystem, node) : null;
      const alignInfo = node && AstrolabeSys.evaluateNodeAlignment ? AstrolabeSys.evaluateNodeAlignment(node) : { alignedCount: 0, totalRings: 3 };
      return {
        levelLabel: this.currentLevelName,
        nodeLabel: node ? node.label : '--',
        ringsText: `${alignInfo.alignedCount} / ${alignInfo.totalRings}${node && node.locked ? ' (LOCKED)' : ''}`,
        ballastText: chamber ? `${Math.round(chamber.ballastLevel)}% (${chamber.stabilized ? 'Stable' : 'Adjust'})` : '--',
        pressureText: chamber ? `${chamber.pressure} / ${chamber.targetPressure} atm` : '--',
        pressureWarn: Boolean(chamber && chamber.warning),
        bearingText: this.starMap
          ? this.starMap.triangulated
            ? `${Math.round(this.starMap.currentBearing || this.starMap.targetBearing)}° LOCKED`
            : `Target ${this.starMap.targetBearing}°`
          : '--',
        bearingOk: Boolean(this.starMap && this.starMap.triangulated),
        timeRemaining: this.timeRemaining,
        score: Math.floor(this.score),
        progressPercent: Math.round(this.missionProgress * 100),
      };
    }

    formatTime(seconds) {
      const s = Math.max(0, Math.ceil(seconds));
      const mins = Math.floor(s / 60);
      const secs = s % 60;
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }

    updateHudDom() {
      if (!this.dom || !this.dom.hudBar) return;
      const showHud = this.state !== GAME_STATES.WELCOME;
      this.dom.hudBar.classList.toggle('hidden', !showHud);
      if (!showHud) return;

      const snap = this.getHudSnapshot();
      if (this.dom.hudLevel) this.dom.hudLevel.textContent = snap.levelLabel;
      if (this.dom.hudNode) this.dom.hudNode.textContent = snap.nodeLabel;
      if (this.dom.hudRings) this.dom.hudRings.textContent = snap.ringsText;
      if (this.dom.hudBallast) this.dom.hudBallast.textContent = snap.ballastText;
      if (this.dom.hudPressure) {
        this.dom.hudPressure.textContent = snap.pressureText;
        this.dom.hudPressure.classList.toggle('warn', snap.pressureWarn);
      }
      if (this.dom.hudBearing) {
        this.dom.hudBearing.textContent = snap.bearingText;
        this.dom.hudBearing.classList.toggle('ok', snap.bearingOk);
      }
      if (this.dom.hudTimer) {
        this.dom.hudTimer.textContent = this.formatTime(snap.timeRemaining);
        this.dom.hudTimer.classList.toggle('warn', snap.timeRemaining <= 25);
      }
      if (this.dom.hudScore) this.dom.hudScore.textContent = String(snap.score);
      if (this.dom.hudProgressPct) this.dom.hudProgressPct.textContent = `${snap.progressPercent}%`;
      if (this.dom.hudProgressFill) this.dom.hudProgressFill.style.width = `${snap.progressPercent}%`;
      if (this.dom.btnHudPause) {
        this.dom.btnHudPause.textContent = this.state === GAME_STATES.PAUSED ? 'Resume' : 'Pause';
      }
    }

    spawnFeedbackPulse(x, y, color = '#4de89f', maxRadius = 155) {
      this.feedbackPulses.push({ x, y, color, radius: 18, maxRadius, alpha: 0.95 });
    }

    showStatusBanner(text, tone = 'info', duration = 2.6) {
      this.statusBanner = { text, tone, timer: duration };
    }

    createEnvironment() {
      const bubbles = [];
      for (let i = 0; i < 42; i++) {
        bubbles.push({
          x: ((i * 197) % 1240) + 20,
          y: ((i * 113) % 720) + 20,
          radius: 1.5 + (i % 5) * 1.1,
          speedY: 16 + (i % 7) * 6,
          driftPhase: i * 0.7,
          alpha: 0.18 + (i % 4) * 0.1,
        });
      }

      const particles = [];
      for (let i = 0; i < 60; i++) {
        particles.push({
          x: ((i * 223) % 1260) + 10,
          y: ((i * 149) % 740) + 10,
          size: 1 + (i % 3) * 0.8,
          vx: ((i % 5) - 2) * 3.5,
          vy: -4 - (i % 4) * 2.5,
          glow: i % 3 === 0,
        });
      }

      const vents = [
        { x: 170, y: 745, width: 64, height: 82, hue: 'cyan' },
        { x: 520, y: 750, width: 78, height: 96, hue: 'amber' },
        { x: 930, y: 748, width: 72, height: 88, hue: 'cyan' },
        { x: 1150, y: 752, width: 58, height: 74, hue: 'amber' },
      ];

      return { bubbles, particles, vents };
    }

    updateEnvironment(dt) {
      if (!this.environment) return;
      for (const b of this.environment.bubbles) {
        b.y -= b.speedY * dt;
        b.x += Math.sin(this.elapsedTime * 1.6 + b.driftPhase) * 9 * dt;
        if (b.y < -20) {
          b.y = this.logicalHeight + 15;
        }
      }
      for (const p of this.environment.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y < -10) p.y = this.logicalHeight + 10;
        if (p.x < -10) p.x = this.logicalWidth + 10;
        if (p.x > this.logicalWidth + 10) p.x = -10;
      }
    }

    loadBestScore() {
      try {
        if (typeof localStorage !== 'undefined') {
          const val = Number(localStorage.getItem(STORAGE_KEY) || '0');
          return Number.isFinite(val) ? val : 0;
        }
      } catch (_err) {
        return 0;
      }
      return 0;
    }

    saveBestScore(score) {
      if (score > this.bestScore) {
        this.bestScore = score;
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(STORAGE_KEY, String(Math.floor(score)));
          }
        } catch (_err) {
          // Ignore storage quota or private-mode errors
        }
      }
    }

    setState(nextState) {
      this.state = nextState;
      this.syncDomOverlays();
    }

    getPerformanceSummary() {
      const b = this.scoreBreakdown || {};
      return {
        ringAlignment: Math.floor(b.ringAlignment || 0),
        ballastStability: Math.floor(b.ballastStability || 0),
        triangulation: Math.floor(b.triangulation || 0),
        timeBonus: Math.floor(b.timeBonus || 0),
        hazardAvoidance: Math.floor(b.hazardAvoidance || 0),
        totalScore: Math.floor(this.score),
        bestScore: Math.floor(this.bestScore),
      };
    }

    syncDomOverlays() {
      if (!this.dom) return;
      if (this.dom.welcomeScreen) {
        this.dom.welcomeScreen.classList.toggle('hidden', this.state !== GAME_STATES.WELCOME);
      }
      if (this.dom.levelCompleteScreen) {
        this.dom.levelCompleteScreen.classList.toggle('hidden', this.state !== GAME_STATES.LEVEL_COMPLETE);
      }
      if (this.dom.victoryScreen) {
        this.dom.victoryScreen.classList.toggle('hidden', this.state !== GAME_STATES.VICTORY);
        if (this.state === GAME_STATES.VICTORY) {
          const sum = this.getPerformanceSummary();
          if (this.dom.victoryTotalScore) this.dom.victoryTotalScore.textContent = String(sum.totalScore);
          if (this.dom.victoryBestScore) this.dom.victoryBestScore.textContent = String(sum.bestScore);
          if (this.dom.victoryBreakdown) {
            this.dom.victoryBreakdown.innerHTML = [
              ['Ring Alignment', sum.ringAlignment],
              ['Ballast Stability', sum.ballastStability],
              ['Star Triangulation', sum.triangulation],
              ['Dawn Speed Bonus', sum.timeBonus],
              ['Hazard Avoidance', sum.hazardAvoidance],
            ]
              .map(([label, val]) => `<div class="summary-row"><span>${label}</span><strong>+${val}</strong></div>`)
              .join('');
          }
        }
      }
      if (this.dom.levelCompleteSummary && this.state === GAME_STATES.LEVEL_COMPLETE) {
        this.dom.levelCompleteSummary.textContent =
          `Sector ${this.currentLevelName} cleared with ${Math.ceil(this.timeRemaining)}s remaining! Current Score: ${Math.floor(this.score)}`;
      }
      if (this.dom.welcomeBestScore) {
        this.dom.welcomeBestScore.textContent = String(Math.floor(this.bestScore));
      }
      if (this.dom.gameoverScreen) {
        this.dom.gameoverScreen.classList.toggle('hidden', this.state !== GAME_STATES.GAME_OVER);
        if (this.state === GAME_STATES.GAME_OVER) {
          if (this.dom.gameoverReason) {
            this.dom.gameoverReason.textContent = this.failureReason || 'Mission parameters exceeded.';
          }
          if (this.dom.gameoverScore) this.dom.gameoverScore.textContent = String(Math.floor(this.score));
          if (this.dom.gameoverBestScore) this.dom.gameoverBestScore.textContent = String(Math.floor(this.bestScore));
        }
      }
      if (this.dom.pausedScreen) {
        this.dom.pausedScreen.classList.toggle('hidden', this.state !== GAME_STATES.PAUSED);
      }
      if (this.dom.touchDock) {
        const activePlay = this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.TUTORIAL;
        this.dom.touchDock.classList.toggle('hidden', !activePlay);
      }
      this.updateHudDom();
    }

    checkLevelCompletion() {
      const allNodesLocked = AstrolabeSys.areAllNodesLocked ? AstrolabeSys.areAllNodesLocked(this.rig) : false;
      const allChambersStable =
        this.ballastSystem && this.ballastSystem.chambers
          ? this.ballastSystem.chambers.every((c) => c.stabilized)
          : false;
      const starsDone = Boolean(this.starMap && this.starMap.triangulated);
      if (allNodesLocked && allChambersStable && starsDone) {
        const timeBonus = Math.round(this.timeRemaining * 5);
        this.awardPoints(timeBonus, 'timeBonus');
        if (this.hazardsEnabled) {
          const dodgeBonus = Math.max(0, 300 - this.hazardHitsTaken * 75);
          this.awardPoints(dodgeBonus, 'hazardAvoidance');
        }
        const totalLevels = LevelCatalogSys.getLevelCount ? LevelCatalogSys.getLevelCount() : 1;
        if (this.currentLevelIndex < totalLevels - 1) {
          if (this.sound) this.sound.playCue('lock');
          this.setState(GAME_STATES.LEVEL_COMPLETE);
        } else {
          if (this.sound) this.sound.playCue('victory');
          this.setState(GAME_STATES.VICTORY);
        }
        return true;
      }
      return false;
    }

    advanceToNextLevel() {
      const nextIdx = this.currentLevelIndex + 1;
      if (this.loadLevel(nextIdx)) {
        this.setState(GAME_STATES.PLAYING);
        return true;
      }
      this.setState(GAME_STATES.VICTORY);
      return false;
    }

    togglePause() {
      if (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.TUTORIAL) {
        this._stateBeforePause = this.state;
        this.setState(GAME_STATES.PAUSED);
      } else if (this.state === GAME_STATES.PAUSED) {
        this.setState(this._stateBeforePause || GAME_STATES.PLAYING);
      }
    }

    triggerGameOver(reason = 'Mission failed.') {
      this.failureReason = reason;
      this.saveBestScore(this.score);
      this.setState(GAME_STATES.GAME_OVER);
    }

    startNewMission(withTutorial = false) {
      this.score = 0;
      this.scoreBreakdown = {
        ringAlignment: 0,
        ballastStability: 0,
        triangulation: 0,
        timeBonus: 0,
        hazardAvoidance: 0,
      };
      this.feedbackPulses = [];
      this.statusBanner = { text: '', tone: 'info', timer: 0 };
      this.loadLevel(0);
      this.failureReason = '';
      this.setState(withTutorial ? GAME_STATES.TUTORIAL : GAME_STATES.PLAYING);
    }

    restartLevel() {
      const targetLevel = this.currentLevelIndex || 0;
      const keepTutorial = this.state === GAME_STATES.TUTORIAL;
      this.feedbackPulses = [];
      this.statusBanner = { text: 'Sector reset — rigs ready.', tone: 'info', timer: 1.8 };
      this.failureReason = '';
      if (targetLevel === 0) {
        this.score = 0;
        this.scoreBreakdown = {
          ringAlignment: 0,
          ballastStability: 0,
          triangulation: 0,
          timeBonus: 0,
          hazardAvoidance: 0,
        };
      }
      this.loadLevel(targetLevel);
      this.setState(keepTutorial ? GAME_STATES.TUTORIAL : GAME_STATES.PLAYING);
      return true;
    }

    handleKeyDown(key, modifiers = {}) {
      const lower = String(key).toLowerCase();
      if (lower === 'p' || key === 'Escape') {
        if (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.TUTORIAL || this.state === GAME_STATES.PAUSED) {
          this.togglePause();
          return true;
        }
      }
      if (key === 'Enter') {
        if (this.state === GAME_STATES.WELCOME) {
          this.startNewMission(false);
          return true;
        }
        if (this.state === GAME_STATES.LEVEL_COMPLETE) {
          this.advanceToNextLevel();
          return true;
        }
        if (this.state === GAME_STATES.GAME_OVER) {
          this.restartLevel();
          return true;
        }
      }
      if (lower === 'r' && this.state !== GAME_STATES.WELCOME) {
        this.restartLevel();
        return true;
      }
      if (this.state !== GAME_STATES.PLAYING && this.state !== GAME_STATES.TUTORIAL) {
        return false;
      }
      const activeNode = AstrolabeSys.getActiveNode ? AstrolabeSys.getActiveNode(this.rig) : null;
      if (!activeNode) return false;
      const profile = this.getFrictionProfile();
      const baseStep = modifiers.shiftKey ? 2 : 10;
      if (lower === 'a') {
        AstrolabeSys.rotateActiveRing(this.rig, -baseStep, { frictionMultiplier: profile.rotationMultiplier });
        if (this.sound) this.sound.playCue('ringTick');
        return true;
      }
      if (lower === 'd') {
        AstrolabeSys.rotateActiveRing(this.rig, baseStep, { frictionMultiplier: profile.rotationMultiplier });
        if (this.sound) this.sound.playCue('ringTick');
        return true;
      }
      if (lower === 'i') return this.repositionActiveNode(0, -1);
      if (lower === 'k') return this.repositionActiveNode(0, 1);
      if (lower === 'j') return this.repositionActiveNode(-1, 0);
      if (lower === 'l') return this.repositionActiveNode(1, 0);
      if (lower === 'f') return this.toggleFrictionState();
      if (lower === 'w') {
        const chamber = BallastSys.getChamberForNode(this.ballastSystem, activeNode);
        BallastSys.adjustBallast(chamber, 5);
        if (this.sound) this.sound.playCue('ballast');
        return true;
      }
      if (lower === 's') {
        const chamber = BallastSys.getChamberForNode(this.ballastSystem, activeNode);
        BallastSys.adjustBallast(chamber, -5);
        if (this.sound) this.sound.playCue('ballast');
        return true;
      }
      if (lower === 'e') {
        const chamber = BallastSys.getChamberForNode(this.ballastSystem, activeNode);
        BallastSys.toggleChamberValve(chamber);
        return true;
      }
      if (key === 'ArrowUp') {
        AstrolabeSys.selectRing(activeNode, activeNode.selectedRingIndex - 1);
        return true;
      }
      if (key === 'ArrowDown') {
        AstrolabeSys.selectRing(activeNode, activeNode.selectedRingIndex + 1);
        return true;
      }
      if (key === 'ArrowLeft') {
        AstrolabeSys.cycleActiveNode(this.rig, -1);
        return true;
      }
      if (key === 'ArrowRight' || key === 'Tab') {
        AstrolabeSys.cycleActiveNode(this.rig, 1);
        return true;
      }
      if (lower === '1' || lower === '2' || lower === '3') {
        const targetIdx = Number(lower) - 1;
        if (targetIdx < this.rig.nodes.length) {
          AstrolabeSys.selectNode(this.rig, targetIdx);
          return true;
        }
      }
      if (key === ' ' || key === 'Enter') {
        const res = AstrolabeSys.confirmNodeAlignment(activeNode);
        if (res.success && !res.alreadyLocked) {
          this.evaluateIncrementalScoring();
          if (this.sound) this.sound.playCue('lock');
          this.spawnFeedbackPulse(activeNode.x, activeNode.y, '#4de89f', activeNode.radius * 1.65);
          this.showStatusBanner(`${activeNode.label} locked & aligned! (+250)`, 'success');
        } else if (res.reason === 'chamber-unstable') {
          if (this.sound) this.sound.playCue('error');
          this.spawnFeedbackPulse(activeNode.x, activeNode.y, '#ff5d6c', activeNode.radius * 1.3);
          this.showStatusBanner('Chamber unstable! Balance ballast with W/S before locking.', 'error');
        } else if (res.reason === 'rings-misaligned') {
          if (this.sound) this.sound.playCue('error');
          this.showStatusBanner('Align all 3 altitude rings to cyan target notches first.', 'warn');
        }
        return true;
      }
      return false;
    }

    handlePointerClick(logicalX, logicalY) {
      if (this.state !== GAME_STATES.PLAYING && this.state !== GAME_STATES.TUTORIAL) {
        return false;
      }
      if (this.starMap && TriangulationSys.findStarAtPoint) {
        const hitStar = TriangulationSys.findStarAtPoint(this.starMap, logicalX, logicalY);
        if (hitStar) {
          const res = TriangulationSys.selectStar(this.starMap, hitStar.id);
          if (res.action === 'validated' && res.validation) {
            const p = this.starMap.panel;
            const cx = p.x + p.width / 2;
            const cy = p.y + p.height / 2;
            if (res.validation.valid) {
              this.evaluateIncrementalScoring();
              if (this.sound) this.sound.playCue('triangulated');
              this.spawnFeedbackPulse(cx, cy, '#4de89f', 180);
              this.showStatusBanner('Celestial bearing triangulated! (+400)', 'success');
            } else {
              if (this.sound) this.sound.playCue('error');
              this.spawnFeedbackPulse(cx, cy, '#ff5d6c', 140);
              this.showStatusBanner(this.starMap.feedback, 'error');
            }
          } else if (this.sound) {
            this.sound.playCue('starSelect');
          }
          return true;
        }
      }
      if (this.rig && AstrolabeSys.findNodeAtPoint) {
        const hit = AstrolabeSys.findNodeAtPoint(this.rig, logicalX, logicalY);
        if (hit.node) {
          AstrolabeSys.selectNode(this.rig, hit.index);
          return true;
        }
      }
      if (this.frictionSwitchEnabled && this.isPointInFrictionSwitch(logicalX, logicalY)) {
        return this.toggleFrictionState();
      }
      return false;
    }

    getChamberRect(chamber, idx) {
      const node = this.rig.nodes.find((n) => n.id === chamber.nodeId) || this.rig.nodes[idx];
      const cx = node ? node.x - node.radius - 46 : 160 + idx * 140;
      const cy = node ? node.y - 68 : 260;
      return { x: cx, y: cy, width: 26, height: 136 };
    }

    handlePointerDown(logicalX, logicalY) {
      if (this.state !== GAME_STATES.PLAYING && this.state !== GAME_STATES.TUTORIAL) {
        return false;
      }

      // Check ballast gauges for click/drag
      if (this.ballastSystem && this.ballastSystem.chambers) {
        for (let i = 0; i < this.ballastSystem.chambers.length; i++) {
          const chamber = this.ballastSystem.chambers[i];
          const rect = this.getChamberRect(chamber, i);
          if (
            logicalX >= rect.x - 10 &&
            logicalX <= rect.x + rect.width + 10 &&
            logicalY >= rect.y - 8 &&
            logicalY <= rect.y + rect.height + 8
          ) {
            const pct = ((rect.y + rect.height - logicalY) / rect.height) * 100;
            BallastSys.setBallastLevel(chamber, pct);
            this.dragState = { type: 'ballast', chamber, rect };
            return true;
          }
        }
      }

      // Check clickable Lock button beneath aligned nodes
      for (let i = 0; i < this.rig.nodes.length; i++) {
        const node = this.rig.nodes[i];
        const btnX = node.x - 42;
        const btnY = node.y + node.radius + 42;
        if (!node.locked && logicalX >= btnX && logicalX <= btnX + 84 && logicalY >= btnY && logicalY <= btnY + 22) {
          AstrolabeSys.selectNode(this.rig, i);
          const res = AstrolabeSys.confirmNodeAlignment(node);
          if (res.success) {
            this.evaluateIncrementalScoring();
            this.spawnFeedbackPulse(node.x, node.y, '#4de89f', node.radius * 1.65);
            this.showStatusBanner(`${node.label} locked & aligned!`, 'success');
          } else {
            this.showStatusBanner('Balance ballast & align all rings first.', 'warn');
          }
          return true;
        }
      }

      // Check astrolabe core drag (node move in Level 2) or ring drag
      if (this.rig && AstrolabeSys.findNodeAtPoint) {
        const hit = AstrolabeSys.findNodeAtPoint(this.rig, logicalX, logicalY);
        if (hit.node) {
          AstrolabeSys.selectNode(this.rig, hit.index);
          const dist = Math.hypot(logicalX - hit.node.x, logicalY - hit.node.y);
          if (dist <= 24 && this.hazardsEnabled) {
            this.dragState = {
              type: 'node',
              node: hit.node,
              lastX: logicalX,
              lastY: logicalY,
            };
            return true;
          }
          // Determine closest ring by radius ratio
          let bestRingIdx = 0;
          let bestDiff = Infinity;
          hit.node.rings.forEach((ring, idx) => {
            const rr = hit.node.radius * ring.radiusRatio;
            const d = Math.abs(dist - rr);
            if (d < bestDiff) {
              bestDiff = d;
              bestRingIdx = idx;
            }
          });
          if (bestDiff <= 24) {
            AstrolabeSys.selectRing(hit.node, bestRingIdx);
            const pointerAngle = (Math.atan2(logicalY - hit.node.y, logicalX - hit.node.x) * 180) / Math.PI + 90;
            this.dragState = {
              type: 'ring',
              node: hit.node,
              ringIndex: bestRingIdx,
              lastAngle: pointerAngle,
            };
            return true;
          }
        }
      }

      return this.handlePointerClick(logicalX, logicalY);
    }

    handlePointerMove(logicalX, logicalY) {
      if (!this.dragState) return false;
      if (this.dragState.type === 'ballast') {
        const { chamber, rect } = this.dragState;
        const pct = ((rect.y + rect.height - logicalY) / rect.height) * 100;
        BallastSys.setBallastLevel(chamber, pct);
        return true;
      }
      if (this.dragState.type === 'node') {
        const { node, lastX, lastY } = this.dragState;
        const speedScale = this.frictionState === FRICTION_STATES.ZERO ? 1.15 : 0.45;
        AstrolabeSys.moveNode(node, (logicalX - lastX) * speedScale, (logicalY - lastY) * speedScale);
        this.dragState.lastX = logicalX;
        this.dragState.lastY = logicalY;
        return true;
      }
      if (this.dragState.type === 'ring') {
        const { node, ringIndex, lastAngle } = this.dragState;
        const nextAngle = (Math.atan2(logicalY - node.y, logicalX - node.x) * 180) / Math.PI + 90;
        const delta = AstrolabeSys.shortestAngleDelta(lastAngle, nextAngle);
        const profile = this.getFrictionProfile();
        AstrolabeSys.rotateRing(node, ringIndex, delta * profile.rotationMultiplier);
        this.dragState.lastAngle = nextAngle;
        return true;
      }
      return false;
    }

    handlePointerUp() {
      this.dragState = null;
    }

    isPointInFrictionSwitch(x, y) {
      return x >= 890 && x <= 1240 && y >= 462 && y <= 526;
    }

    resize(displayWidth, displayHeight, dpr = 1) {
      if (!this.canvas || !this.ctx) return;
      const scale = Math.min(Math.max(dpr, 1), 2);
      this.canvas.width = Math.max(320, Math.floor(displayWidth * scale));
      this.canvas.height = Math.max(240, Math.floor(displayHeight * scale));
      this.renderScaleX = this.canvas.width / this.logicalWidth;
      this.renderScaleY = this.canvas.height / this.logicalHeight;
    }

    update(dt) {
      const clampedDt = Math.min(Math.max(dt, 0), 0.1);
      this.elapsedTime += clampedDt;
      this.updateEnvironment(clampedDt);
      if (this.rig && AstrolabeSys.updateNodeAnimations) {
        if (BallastSys.syncChambersToNodes) {
          BallastSys.syncChambersToNodes(this.ballastSystem, this.rig);
        }
        const profile = this.getFrictionProfile();
        for (const node of this.rig.nodes) {
          node.stability = Math.max(0.1, Math.min(1, Number((node.stability + profile.stabilityModifier).toFixed(3))));
          // Unstable chambers or zero-friction drift induce slight perturbation on unlocked rings
          if (!node.locked && node.stability < 0.65 && (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.TUTORIAL)) {
            const drift = (0.65 - node.stability) * 14 * clampedDt;
            const ring = node.rings[node.selectedRingIndex];
            if (ring) {
              ring.angle = AstrolabeSys.normalizeAngle(ring.angle + drift);
              AstrolabeSys.evaluateRingAlignment(ring);
            }
          }
          AstrolabeSys.updateNodeAnimations(node, clampedDt);
        }
      }
      if (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.TUTORIAL) {
        this.timeRemaining = Math.max(0, this.timeRemaining - clampedDt);
        this.updateHazards(clampedDt);
        this.evaluateIncrementalScoring();
        this.computeMissionProgress();
        if (this.checkLevelCompletion()) {
          return;
        }
        if (this.timeRemaining <= 0) {
          this.triggerGameOver('Dawn broke over the trench before triangulation completed.');
        }
      }
      for (let i = this.feedbackPulses.length - 1; i >= 0; i--) {
        const pulse = this.feedbackPulses[i];
        pulse.radius += (pulse.maxRadius - pulse.radius) * Math.min(1, clampedDt * 6);
        pulse.alpha -= clampedDt * 1.3;
        if (pulse.alpha <= 0.02) {
          this.feedbackPulses.splice(i, 1);
        }
      }
      if (this.statusBanner.timer > 0) {
        this.statusBanner.timer = Math.max(0, this.statusBanner.timer - clampedDt);
      }
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - clampedDt);
      }
      if (this.damageFlash > 0) {
        this.damageFlash = Math.max(0, this.damageFlash - clampedDt * 1.8);
      }
      this.updateHudDom();
    }

    renderEnvironment(ctx) {
      const w = this.logicalWidth;
      const h = this.logicalHeight;
      const dawnRatio = Math.min(1, Math.max(0, 1 - this.timeRemaining / Math.max(1, this.levelDuration)));

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      const topR = Math.round(9 + dawnRatio * 48);
      const topG = Math.round(40 + dawnRatio * 24);
      const topB = Math.round(68 - dawnRatio * 12);
      grad.addColorStop(0, `rgb(${topR}, ${topG}, ${topB})`);
      grad.addColorStop(0.45, '#05182b');
      grad.addColorStop(1, '#020912');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Caustic light shafts from upper ocean
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const beamX = 180 + i * 230 + Math.sin(this.elapsedTime * 0.4 + i) * 28;
        const beamGrad = ctx.createLinearGradient(beamX, 0, beamX + 80, h * 0.72);
        beamGrad.addColorStop(0, 'rgba(34, 212, 224, 0.08)');
        beamGrad.addColorStop(1, 'rgba(34, 212, 224, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(beamX - 40, 0);
        ctx.lineTo(beamX + 65, 0);
        ctx.lineTo(beamX + 170, h * 0.72);
        ctx.lineTo(beamX - 90, h * 0.72);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Distant trench silhouette ridges
      ctx.fillStyle = '#041220';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h - 135);
      ctx.lineTo(190, h - 185);
      ctx.lineTo(390, h - 120);
      ctx.lineTo(630, h - 205);
      ctx.lineTo(860, h - 130);
      ctx.lineTo(1090, h - 190);
      ctx.lineTo(w, h - 140);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Hydrothermal abyssal trench vents
      for (const vent of this.environment.vents) {
        const plumeColor = vent.hue === 'cyan' ? 'rgba(24, 224, 216, 0.22)' : 'rgba(232, 154, 62, 0.2)';
        const plumeGrad = ctx.createRadialGradient(
          vent.x,
          vent.y - vent.height,
          4,
          vent.x,
          vent.y - vent.height - 65,
          85
        );
        plumeGrad.addColorStop(0, plumeColor);
        plumeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = plumeGrad;
        ctx.beginPath();
        ctx.arc(vent.x, vent.y - vent.height - 35, 85, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#081b2c';
        ctx.strokeStyle = 'rgba(212, 168, 79, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(vent.x - vent.width * 0.6, vent.y);
        ctx.lineTo(vent.x - vent.width * 0.22, vent.y - vent.height);
        ctx.lineTo(vent.x + vent.width * 0.22, vent.y - vent.height);
        ctx.lineTo(vent.x + vent.width * 0.6, vent.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Floating marine particles & bioluminescent motes
      for (const p of this.environment.particles) {
        ctx.fillStyle = p.glow ? 'rgba(24, 224, 216, 0.45)' : 'rgba(176, 224, 240, 0.22)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rising bubbles
      for (const b of this.environment.bubbles) {
        ctx.strokeStyle = `rgba(175, 244, 255, ${b.alpha})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    renderAstrolabeRig(ctx) {
      if (!this.rig || !this.rig.nodes) return;
      // Draw connecting pressurized conduits between nodes
      if (this.rig.nodes.length > 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(24, 224, 216, 0.25)';
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        this.rig.nodes.forEach((n, idx) => {
          if (idx === 0) ctx.moveTo(n.x, n.y);
          else ctx.lineTo(n.x, n.y);
        });
        if (this.rig.nodes.length > 2) {
          ctx.closePath();
        }
        ctx.stroke();
        ctx.restore();
      }
      this.rig.nodes.forEach((node, nodeIdx) => {
        const isActiveNode = nodeIdx === this.rig.activeNodeIndex;
        this.renderAstrolabeNode(ctx, node, isActiveNode);
      });
    }

    renderAstrolabeNode(ctx, node, isActiveNode) {
      ctx.save();
      ctx.translate(node.x, node.y);

      // Outer aura
      const aura = ctx.createRadialGradient(0, 0, node.radius * 0.2, 0, 0, node.radius * 1.25);
      aura.addColorStop(0, node.locked ? 'rgba(77, 232, 159, 0.2)' : 'rgba(24, 224, 216, 0.12)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, node.radius * 1.25, 0, Math.PI * 2);
      ctx.fill();

      // Active node pedestal ring
      if (isActiveNode) {
        ctx.strokeStyle = 'rgba(24, 224, 216, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, node.radius + 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Three altitude rings
      node.rings.forEach((ring, idx) => {
        const r = node.radius * ring.radiusRatio;
        const isSelectedRing = isActiveNode && node.selectedRingIndex === idx;
        const ringColor = ring.aligned
          ? '#4de89f'
          : isSelectedRing
          ? '#18e0d8'
          : '#c99842';

        // Target notch on fixed frame
        const targetRad = ((ring.targetAngle - 90) * Math.PI) / 180;
        const tx = Math.cos(targetRad) * (r + 8);
        const ty = Math.sin(targetRad) * (r + 8);
        ctx.fillStyle = ring.aligned ? '#4de89f' : '#26f0e8';
        ctx.beginPath();
        ctx.arc(tx, ty, 4.5, 0, Math.PI * 2);
        ctx.fill();

        // Brass / glowing ring circle
        ctx.save();
        ctx.rotate((ring.displayAngle * Math.PI) / 180);
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = isSelectedRing ? 10 : 8;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        // Degree ticks
        ctx.strokeStyle = 'rgba(8, 22, 36, 0.7)';
        ctx.lineWidth = 1.4;
        for (let a = 0; a < 360; a += 30) {
          const rad = (a * Math.PI) / 180;
          ctx.beginPath();
          ctx.moveTo(Math.cos(rad) * (r - 4), Math.sin(rad) * (r - 4));
          ctx.lineTo(Math.cos(rad) * (r + 4), Math.sin(rad) * (r + 4));
          ctx.stroke();
        }

        // Pointer needle at top (0 deg in ring local space)
        ctx.fillStyle = ring.aligned ? '#4de89f' : '#f4cf7a';
        ctx.beginPath();
        ctx.moveTo(0, -r - 7);
        ctx.lineTo(-5, -r + 5);
        ctx.lineTo(5, -r + 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      // Center astrolabe core with brass rivets & stability arc
      ctx.strokeStyle = node.stability >= 0.65 ? '#4de89f' : '#ff5d6c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * node.stability);
      ctx.stroke();

      ctx.fillStyle = '#092238';
      ctx.strokeStyle = node.locked ? '#4de89f' : '#d4a84f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      for (let rIdx = 0; rIdx < 4; rIdx++) {
        const ra = (rIdx * Math.PI) / 2;
        ctx.fillStyle = '#e5bd6c';
        ctx.beginPath();
        ctx.arc(Math.cos(ra) * 11, Math.sin(ra) * 11, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#d4eef7';
      ctx.font = '600 13px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(node.label, 0, node.radius + 34);

      if (!node.locked) {
        const alignInfo = AstrolabeSys.evaluateNodeAlignment ? AstrolabeSys.evaluateNodeAlignment(node) : { allRingsAligned: false };
        const ready = alignInfo.allRingsAligned && node.stability >= 0.65;
        ctx.fillStyle = ready ? 'rgba(77, 232, 159, 0.25)' : 'rgba(10, 32, 52, 0.85)';
        ctx.strokeStyle = ready ? '#4de89f' : 'rgba(212, 168, 79, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-42, node.radius + 42, 84, 22);
        ctx.strokeRect(-42, node.radius + 42, 84, 22);
        ctx.fillStyle = ready ? '#4de89f' : '#9cc4d6';
        ctx.font = '700 10px "Segoe UI", sans-serif';
        ctx.fillText(ready ? 'LOCK NODE' : 'ALIGNING...', 0, node.radius + 57);
      }

      ctx.restore();
    }

    renderBallastChambers(ctx) {
      if (!this.ballastSystem || !this.ballastSystem.chambers) return;
      this.ballastSystem.chambers.forEach((chamber, idx) => {
        const rect = this.getChamberRect(chamber, idx);
        const cx = rect.x;
        const cy = rect.y;
        const width = rect.width;
        const height = rect.height;

        ctx.save();
        ctx.fillStyle = 'rgba(5, 19, 34, 0.9)';
        ctx.strokeStyle = chamber.warning ? '#ff5d6c' : chamber.stabilized ? '#4de89f' : '#d4a84f';
        ctx.lineWidth = 2;
        ctx.fillRect(cx, cy, width, height);
        ctx.strokeRect(cx, cy, width, height);

        const fillH = (chamber.ballastLevel / 100) * (height - 4);
        ctx.fillStyle = chamber.stabilized ? 'rgba(77, 232, 159, 0.72)' : 'rgba(24, 224, 216, 0.65)';
        ctx.fillRect(cx + 2, cy + height - 2 - fillH, width - 4, fillH);

        // Target marker line
        const targetY = cy + height - 2 - (chamber.targetBallast / 100) * (height - 4);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 5, targetY);
        ctx.lineTo(cx + width + 5, targetY);
        ctx.stroke();

        ctx.fillStyle = '#a8d3e4';
        ctx.font = '600 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(chamber.ballastLevel)}%`, cx + width / 2, cy + height + 14);
        ctx.restore();
      });
    }

    renderStarMap(ctx) {
      if (!this.starMap || !TriangulationSys.getStarCanvasPosition) return;
      const p = this.starMap.panel;

      ctx.save();
      ctx.fillStyle = 'rgba(4, 15, 29, 0.88)';
      ctx.strokeStyle = this.starMap.triangulated
        ? '#4de89f'
        : this.starMap.feedbackTone === 'error'
        ? '#ff5d6c'
        : 'rgba(212, 168, 79, 0.55)';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.strokeRect(p.x, p.y, p.width, p.height);

      // Subtle celestial grid
      ctx.strokeStyle = 'rgba(24, 224, 216, 0.1)';
      ctx.lineWidth = 1;
      for (let gx = p.x + 50; gx < p.x + p.width; gx += 60) {
        ctx.beginPath();
        ctx.moveTo(gx, p.y + 34);
        ctx.lineTo(gx, p.y + p.height - 26);
        ctx.stroke();
      }
      for (let gy = p.y + 50; gy < p.y + p.height - 26; gy += 55) {
        ctx.beginPath();
        ctx.moveTo(p.x + 12, gy);
        ctx.lineTo(p.x + p.width - 12, gy);
        ctx.stroke();
      }

      ctx.fillStyle = '#d4a84f';
      ctx.font = '700 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('CELESTIAL STAR MAP', p.x + 14, p.y + 22);

      if (this.starMap.clue) {
        ctx.fillStyle = '#89bdd1';
        ctx.font = '500 10px "Segoe UI", sans-serif';
        ctx.fillText(this.starMap.clue, p.x + 14, p.y + 38);
      }

      ctx.fillStyle = '#26f0e8';
      ctx.font = '600 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'right';
      const curText = this.starMap.currentBearing !== null ? `${Math.round(this.starMap.currentBearing)}°` : '--';
      ctx.fillText(`Target: ${this.starMap.targetBearing}° | Cur: ${curText}`, p.x + p.width - 14, p.y + 22);

      // Draw connecting lines between selected stars
      if (this.starMap.selectedStarIds.length >= 2) {
        ctx.save();
        ctx.strokeStyle = this.starMap.triangulated
          ? '#4de89f'
          : this.starMap.feedbackTone === 'error'
          ? '#ff5d6c'
          : '#18e0d8';
        ctx.lineWidth = 2;
        const pts = this.starMap.selectedStarIds
          .map((id) => TriangulationSys.getStarById(this.starMap, id))
          .filter(Boolean)
          .map((s) => TriangulationSys.getStarCanvasPosition(this.starMap, s));
        ctx.beginPath();
        pts.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        if (pts.length === 3) {
          ctx.closePath();
          ctx.fillStyle = this.starMap.triangulated
            ? 'rgba(77, 232, 159, 0.12)'
            : this.starMap.feedbackTone === 'error'
            ? 'rgba(255, 93, 108, 0.1)'
            : 'rgba(24, 224, 216, 0.08)';
          ctx.fill();
        }
        ctx.stroke();
        ctx.restore();
      }

      // Draw stars and coordinates
      for (const star of this.starMap.stars) {
        const pos = TriangulationSys.getStarCanvasPosition(this.starMap, star);
        const isSelected = this.starMap.selectedStarIds.includes(star.id);

        if (isSelected) {
          ctx.strokeStyle = this.starMap.triangulated ? '#4de89f' : '#18e0d8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 11, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = isSelected ? '#4de89f' : '#f4e8c1';
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 3.2 * star.magnitude, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#cbe7f2';
        ctx.font = '600 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(star.name, pos.x, pos.y - 12);
        ctx.fillStyle = '#7ba8bc';
        ctx.font = '500 9px "Segoe UI", sans-serif';
        ctx.fillText(`${star.ra} ${star.dec}`, pos.x, pos.y + 18);
      }

      ctx.fillStyle =
        this.starMap.feedbackTone === 'error'
          ? '#ff8590'
          : this.starMap.triangulated
          ? '#4de89f'
          : '#98c7d8';
      ctx.font = '600 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(this.starMap.feedback, p.x + 14, p.y + p.height - 10);
      ctx.restore();
    }

    renderObjectiveStrip(ctx) {
      if (!this.currentObjective) return;
      ctx.save();
      ctx.fillStyle = 'rgba(4, 16, 30, 0.8)';
      ctx.strokeStyle = 'rgba(24, 224, 216, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(24, 20, this.logicalWidth - 48, 38);
      ctx.strokeRect(24, 20, this.logicalWidth - 48, 38);

      ctx.fillStyle = '#d4a84f';
      ctx.font = '700 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('OBJECTIVE:', 38, 43);

      ctx.fillStyle = '#cdecf7';
      ctx.font = '500 13px "Segoe UI", sans-serif';
      ctx.fillText(this.currentObjective, 122, 43);
      ctx.restore();
    }

    renderHazards(ctx) {
      if (!this.hazardsEnabled || this.hazards.length === 0) return;
      ctx.save();
      for (const h of this.hazards) {
        if (this.hazardPhase === 'RECOVERY') {
          ctx.strokeStyle = 'rgba(77, 232, 159, 0.28)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 8]);
          ctx.strokeRect(h.x, h.y, h.width, h.height);
        } else if (this.hazardPhase === 'WARNING') {
          const pulse = 0.25 + 0.2 * Math.sin(this.elapsedTime * 10);
          ctx.fillStyle = `rgba(255, 196, 61, ${pulse})`;
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.fillRect(h.x, h.y, h.width, h.height);
          ctx.strokeRect(h.x, h.y, h.width, h.height);
        } else {
          ctx.fillStyle = 'rgba(255, 68, 92, 0.36)';
          ctx.strokeStyle = '#ff5d6c';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([]);
          ctx.fillRect(h.x, h.y, h.width, h.height);
          ctx.strokeRect(h.x, h.y, h.width, h.height);
        }
      }

      // Hull integrity & phase indicator bar
      const statusX = 890;
      const statusY = 540;
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(4, 16, 30, 0.9)';
      ctx.strokeStyle = this.hullIntegrity <= 35 ? '#ff5d6c' : 'rgba(212, 168, 79, 0.5)';
      ctx.lineWidth = 2;
      ctx.fillRect(statusX, statusY, 350, 58);
      ctx.strokeRect(statusX, statusY, 350, 58);

      ctx.fillStyle =
        this.hazardPhase === 'ACTIVE' ? '#ff6d7a' : this.hazardPhase === 'WARNING' ? '#ffd166' : '#4de89f';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      const phaseLabel =
        this.hazardPhase === 'RECOVERY'
          ? 'DEPTH RECOVERY WINDOW (SAFE)'
          : this.hazardPhase === 'WARNING'
          ? 'WARNING: DEPTH GRADIENT FORMING'
          : 'CRUSHING DEPTH GRADIENT ACTIVE!';
      ctx.fillText(phaseLabel, statusX + 12, statusY + 20);

      ctx.fillStyle = '#cbe7f2';
      ctx.fillText(`HULL INTEGRITY: ${Math.max(0, Math.round(this.hullIntegrity))}%`, statusX + 12, statusY + 42);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(statusX + 175, statusY + 32, 160, 10);
      ctx.fillStyle = this.hullIntegrity > 50 ? '#4de89f' : this.hullIntegrity > 25 ? '#ffd166' : '#ff5d6c';
      ctx.fillRect(statusX + 175, statusY + 32, (Math.max(0, this.hullIntegrity) / 100) * 160, 10);
      ctx.restore();
    }

    renderFrictionSwitchPanel(ctx) {
      const px = 890;
      const py = 462;
      const pw = 350;
      const ph = 64;
      const isZero = this.frictionState === FRICTION_STATES.ZERO;

      ctx.save();
      ctx.fillStyle = isZero ? 'rgba(10, 48, 66, 0.92)' : 'rgba(18, 28, 42, 0.92)';
      ctx.strokeStyle = isZero ? '#26f0e8' : '#d4a84f';
      ctx.lineWidth = 2;
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeRect(px, py, pw, ph);

      ctx.fillStyle = isZero ? '#26f0e8' : '#d4a84f';
      ctx.font = '700 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`CHAMBER STATE: ${this.getFrictionProfile().label}`, px + 14, py + 24);

      ctx.fillStyle = '#cbe7f2';
      ctx.font = '500 11px "Segoe UI", sans-serif';
      ctx.fillText(
        isZero ? 'Fast move (I/J/K/L), lower stability. Click or press [F] to switch.' : 'Controlled alignment. Click or press [F] for Zero Friction.',
        px + 14,
        py + 46
      );
      ctx.restore();
    }

    renderTutorialGuide(ctx) {
      const guide = this.getTutorialStep();
      const gx = 890;
      const gy = 462;
      const gw = 350;
      const gh = 112;

      ctx.save();
      ctx.fillStyle = 'rgba(7, 29, 48, 0.92)';
      ctx.strokeStyle = '#18e0d8';
      ctx.lineWidth = 2;
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeRect(gx, gy, gw, gh);

      ctx.fillStyle = '#18e0d8';
      ctx.font = '700 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`GUIDED TUTORIAL · ${guide.title}`, gx + 12, gy + 24);

      ctx.fillStyle = '#dff4fc';
      ctx.font = '500 12px "Segoe UI", sans-serif';
      // Simple word wrap across 2 lines
      const words = guide.detail.split(' ');
      let line = '';
      let lineY = gy + 48;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (test.length > 46) {
          ctx.fillText(line, gx + 12, lineY);
          line = word;
          lineY += 20;
        } else {
          line = test;
        }
      }
      if (line) {
        ctx.fillText(line, gx + 12, lineY);
      }
      ctx.restore();
    }

    renderControlsStrip(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(4, 15, 29, 0.8)';
      ctx.strokeStyle = 'rgba(24, 224, 216, 0.2)';
      ctx.lineWidth = 1;
      ctx.fillRect(24, this.logicalHeight - 36, 840, 24);
      ctx.strokeRect(24, this.logicalHeight - 36, 840, 24);
      ctx.fillStyle = '#89bdd1';
      ctx.font = '500 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        'Keys: [Up/Down] Ring · [A/D] Rotate (Shift=Fine) · [W/S] Ballast · [E] Valve · [Space] Lock · [Left/Right] Node · [I/J/K/L] Move · [F] Friction',
        34,
        this.logicalHeight - 20
      );
      ctx.restore();
    }

    renderFeedbackEffects(ctx) {
      for (const pulse of this.feedbackPulses) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pulse.alpha);
        ctx.strokeStyle = pulse.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (this.statusBanner.timer > 0 && this.statusBanner.text) {
        ctx.save();
        const bannerW = 540;
        const bx = (this.logicalWidth - bannerW) / 2;
        const by = this.logicalHeight - 66;
        ctx.fillStyle = 'rgba(4, 16, 30, 0.92)';
        ctx.strokeStyle =
          this.statusBanner.tone === 'error'
            ? '#ff5d6c'
            : this.statusBanner.tone === 'success'
            ? '#4de89f'
            : '#d4a84f';
        ctx.lineWidth = 2;
        ctx.fillRect(bx, by, bannerW, 38);
        ctx.strokeRect(bx, by, bannerW, 38);
        ctx.fillStyle = '#eaf7fc';
        ctx.font = '600 14px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(this.statusBanner.text, this.logicalWidth / 2, by + 24);
        ctx.restore();
      }
      if (this.damageFlash > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 58, 84, ${this.damageFlash * 0.28})`;
        ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);
        ctx.restore();
      }
      if (this.frictionSwitchEnabled && this.frictionState === FRICTION_STATES.ZERO) {
        ctx.save();
        ctx.strokeStyle = 'rgba(38, 240, 232, 0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(10, 10, this.logicalWidth - 20, this.logicalHeight - 20);
        ctx.restore();
      }
    }

    render() {
      if (!this.ctx || !this.canvas) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.canvas.width / this.logicalWidth, this.canvas.height / this.logicalHeight);
      if (this.shakeTimer > 0) {
        const mag = this.shakeTimer * 16;
        ctx.translate(Math.sin(this.elapsedTime * 55) * mag, Math.cos(this.elapsedTime * 48) * mag);
      }

      this.renderEnvironment(ctx);

      if (this.state !== GAME_STATES.WELCOME) {
        this.renderObjectiveStrip(ctx);
        this.renderHazards(ctx);
        this.renderAstrolabeRig(ctx);
        this.renderBallastChambers(ctx);
        this.renderStarMap(ctx);
        if (this.frictionSwitchEnabled) {
          this.renderFrictionSwitchPanel(ctx);
        }
        if (this.state === GAME_STATES.TUTORIAL) {
          this.renderTutorialGuide(ctx);
        }
        this.renderControlsStrip(ctx);
        this.renderFeedbackEffects(ctx);
      }

      ctx.strokeStyle = 'rgba(24, 224, 216, 0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(18, 18, this.logicalWidth - 36, this.logicalHeight - 36);

      // Decorative rotating astrolabe crest in background
      ctx.save();
      ctx.translate(this.logicalWidth / 2, this.logicalHeight / 2);
      const radii = [250, 195, 140];
      radii.forEach((r, idx) => {
        ctx.save();
        ctx.rotate(this.elapsedTime * (idx % 2 === 0 ? 0.14 : -0.22));
        ctx.strokeStyle = idx === 1 ? 'rgba(24, 224, 216, 0.22)' : 'rgba(212, 168, 79, 0.22)';
        ctx.lineWidth = 3;
        ctx.setLineDash([28, 14]);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();

      ctx.restore();
    }

    start() {
      if (this.running) return;
      this.running = true;
      if (typeof requestAnimationFrame === 'function') {
        const tick = (ts) => {
          if (!this.running) return;
          if (!this.lastTimestamp) this.lastTimestamp = ts;
          const dt = (ts - this.lastTimestamp) / 1000;
          this.lastTimestamp = ts;
          this.update(dt);
          this.render();
          this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
      }
    }

    stop() {
      this.running = false;
      if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }
  }

  function bootstrapBrowser() {
    if (typeof document === 'undefined') return null;
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return null;
    const dom = {
      welcomeScreen: document.getElementById('welcome-screen'),
      welcomeBestScore: document.getElementById('welcome-best-score'),
      btnStartMission: document.getElementById('btn-start-mission'),
      btnStartTutorial: document.getElementById('btn-start-tutorial'),
      hudBar: document.getElementById('hud-bar'),
      hudLevel: document.getElementById('hud-level'),
      hudNode: document.getElementById('hud-node'),
      hudRings: document.getElementById('hud-rings'),
      hudBallast: document.getElementById('hud-ballast'),
      hudPressure: document.getElementById('hud-pressure'),
      hudBearing: document.getElementById('hud-bearing'),
      hudTimer: document.getElementById('hud-timer'),
      hudScore: document.getElementById('hud-score'),
      hudProgressPct: document.getElementById('hud-progress-pct'),
      hudProgressFill: document.getElementById('hud-progress-fill'),
      btnHudPause: document.getElementById('btn-hud-pause'),
      btnHudRestart: document.getElementById('btn-hud-restart'),
      btnHudMute: document.getElementById('btn-hud-mute'),
      levelCompleteScreen: document.getElementById('level-complete-screen'),
      levelCompleteSummary: document.getElementById('level-complete-summary'),
      btnNextLevel: document.getElementById('btn-next-level'),
      btnLevelRestart: document.getElementById('btn-level-restart'),
      victoryScreen: document.getElementById('victory-screen'),
      victoryBreakdown: document.getElementById('victory-breakdown'),
      victoryTotalScore: document.getElementById('victory-total-score'),
      victoryBestScore: document.getElementById('victory-best-score'),
      btnVictoryReplay: document.getElementById('btn-victory-replay'),
      btnVictoryMenu: document.getElementById('btn-victory-menu'),
      gameoverScreen: document.getElementById('gameover-screen'),
      gameoverReason: document.getElementById('gameover-reason'),
      gameoverScore: document.getElementById('gameover-score'),
      gameoverBestScore: document.getElementById('gameover-best-score'),
      btnGameoverRetry: document.getElementById('btn-gameover-retry'),
      btnGameoverRestart: document.getElementById('btn-gameover-restart'),
      btnGameoverMenu: document.getElementById('btn-gameover-menu'),
      pausedScreen: document.getElementById('paused-screen'),
      btnPauseResume: document.getElementById('btn-pause-resume'),
      btnPauseRestart: document.getElementById('btn-pause-restart'),
      btnPauseMenu: document.getElementById('btn-pause-menu'),
      touchDock: document.getElementById('touch-dock'),
    };
    const engine = new NautilusEngine({ canvas, dom });
    if (dom.touchDock) {
      dom.touchDock.querySelectorAll('.btn-touch').forEach((btn) => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-key');
          if (k !== null) engine.handleKeyDown(k);
        });
      });
    }
    if (dom.btnStartMission) {
      dom.btnStartMission.addEventListener('click', () => engine.startNewMission(false));
    }
    if (dom.btnStartTutorial) {
      dom.btnStartTutorial.addEventListener('click', () => engine.startNewMission(true));
    }
    if (dom.btnHudPause) {
      dom.btnHudPause.addEventListener('click', () => engine.togglePause());
    }
    if (dom.btnHudMute) {
      dom.btnHudMute.addEventListener('click', () => {
        const muted = engine.sound.toggleMute();
        dom.btnHudMute.textContent = muted ? 'SFX: Off' : 'SFX: On';
      });
    }
    if (dom.btnHudRestart) {
      dom.btnHudRestart.addEventListener('click', () => engine.restartLevel());
    }
    if (dom.btnNextLevel) {
      dom.btnNextLevel.addEventListener('click', () => engine.advanceToNextLevel());
    }
    if (dom.btnLevelRestart) {
      dom.btnLevelRestart.addEventListener('click', () => engine.restartLevel());
    }
    if (dom.btnVictoryReplay) {
      dom.btnVictoryReplay.addEventListener('click', () => engine.startNewMission(false));
    }
    if (dom.btnVictoryMenu) {
      dom.btnVictoryMenu.addEventListener('click', () => engine.setState(GAME_STATES.WELCOME));
    }
    if (dom.btnGameoverRetry) {
      dom.btnGameoverRetry.addEventListener('click', () => engine.restartLevel());
    }
    if (dom.btnGameoverRestart) {
      dom.btnGameoverRestart.addEventListener('click', () => engine.startNewMission(false));
    }
    if (dom.btnGameoverMenu) {
      dom.btnGameoverMenu.addEventListener('click', () => engine.setState(GAME_STATES.WELCOME));
    }
    if (dom.btnPauseResume) {
      dom.btnPauseResume.addEventListener('click', () => engine.togglePause());
    }
    if (dom.btnPauseRestart) {
      dom.btnPauseRestart.addEventListener('click', () => engine.restartLevel());
    }
    if (dom.btnPauseMenu) {
      dom.btnPauseMenu.addEventListener('click', () => engine.setState(GAME_STATES.WELCOME));
    }
    window.addEventListener('keydown', (evt) => {
      if (
        engine.handleKeyDown(evt.key, { shiftKey: evt.shiftKey }) &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(evt.key)
      ) {
        evt.preventDefault();
      }
    });
    const toLogical = (evt) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((evt.clientX - rect.left) / (rect.width || 1)) * engine.logicalWidth,
        y: ((evt.clientY - rect.top) / (rect.height || 1)) * engine.logicalHeight,
      };
    };
    canvas.addEventListener('pointerdown', (evt) => {
      const pt = toLogical(evt);
      engine.handlePointerDown(pt.x, pt.y);
    });
    window.addEventListener('pointermove', (evt) => {
      if (!engine.dragState) return;
      const pt = toLogical(evt);
      engine.handlePointerMove(pt.x, pt.y);
    });
    window.addEventListener('pointerup', () => engine.handlePointerUp());
    engine.syncDomOverlays();
    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      engine.resize(rect.width || 1280, rect.height || 760, window.devicePixelRatio || 1);
    };
    syncSize();
    window.addEventListener('resize', syncSize);
    engine.start();
    return engine;
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootstrapBrowser);
    } else {
      bootstrapBrowser();
    }
  }

  return {
    GAME_STATES,
    FRICTION_STATES,
    FRICTION_PROFILES,
    NautilusEngine,
    bootstrapBrowser,
  };
});
