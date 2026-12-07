(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NautilusGame = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const GAME_STATES = {
    WELCOME: 'WELCOME',
    TUTORIAL: 'TUTORIAL',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    VICTORY: 'VICTORY',
    GAME_OVER: 'GAME_OVER',
  };

  const STORAGE_KEY = 'nautilus_astrolabe_best_score_v1';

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

    syncDomOverlays() {
      if (!this.dom) return;
      if (this.dom.welcomeScreen) {
        this.dom.welcomeScreen.classList.toggle('hidden', this.state !== GAME_STATES.WELCOME);
      }
      if (this.dom.welcomeBestScore) {
        this.dom.welcomeBestScore.textContent = String(Math.floor(this.bestScore));
      }
    }

    startNewMission(withTutorial = false) {
      this.setState(withTutorial ? GAME_STATES.TUTORIAL : GAME_STATES.PLAYING);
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
    }

    render() {
      if (!this.ctx || !this.canvas) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.canvas.width / this.logicalWidth, this.canvas.height / this.logicalHeight);

      const grad = ctx.createLinearGradient(0, 0, 0, this.logicalHeight);
      grad.addColorStop(0, '#07223a');
      grad.addColorStop(0.55, '#041425');
      grad.addColorStop(1, '#020912');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);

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
    };
    const engine = new NautilusEngine({ canvas, dom });
    if (dom.btnStartMission) {
      dom.btnStartMission.addEventListener('click', () => engine.startNewMission(false));
    }
    if (dom.btnStartTutorial) {
      dom.btnStartTutorial.addEventListener('click', () => engine.startNewMission(true));
    }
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
    NautilusEngine,
    bootstrapBrowser,
  };
});
