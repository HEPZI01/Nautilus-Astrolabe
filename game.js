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

      ctx.fillStyle = '#9fe9f0';
      ctx.font = '600 18px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('NAUTILUS ASTROLABE — CANVAS INITIALIZED', this.logicalWidth / 2, this.logicalHeight / 2);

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
    const engine = new NautilusEngine({ canvas });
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
