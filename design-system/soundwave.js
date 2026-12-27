/**
 * Liquid Glass Design System · Living Multi-Strand Silk Acoustic Wave
 * Mounted in the hero stage for 声浪 theme; scales smoothly with live Volume & Mode.
 */
(function (global) {
  'use strict';

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  class WearEarsSoundwave {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.t = 0;
      this.amp = 0.7;
      this.freq = 1.2;
      this.speed = 1.2;
      this.glow = 0.8;
    }

    resize() {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(rect.width * dpr);
      this.canvas.height = Math.round(rect.height * dpr);
    }

    step(dt, opts, shouldDraw) {
      const o = opts || {};
      const connected = o.connected !== false;
      const vNorm = connected ? clamp((o.volume != null ? o.volume : 72) / 100, 0, 1) : 0.08;
      const mode = o.audioMode || 'anc';
      const targetAmp = connected
        ? (mode === 'transparency' ? 1.05 : mode === 'anc' ? 0.82 : 0.42) * (0.28 + 1.08 * Math.pow(vNorm, 0.9))
        : 0.12;
      const targetFreq = (mode === 'anc' ? 1.28 : mode === 'transparency' ? 0.92 : 0.72) + 0.34 * vNorm;
      const targetSpeed = (0.58 + 1.48 * Math.pow(vNorm, 1.15)) * (mode === 'anc' ? 1.1 : 0.95);
      const targetGlow = 0.45 + 0.65 * vNorm;

      const s = 1 - Math.exp(-Math.min(dt, 0.05) * 6.5);
      this.amp = lerp(this.amp, targetAmp, s);
      this.freq = lerp(this.freq, targetFreq, s);
      this.speed = lerp(this.speed, targetSpeed, s);
      this.glow = lerp(this.glow, targetGlow, s);
      this.t += Math.min(dt, 0.05) * this.speed;

      const drawFlag = shouldDraw != null ? shouldDraw : (o.shouldDraw !== false);
      if (drawFlag) this.draw(Boolean(o.isDark), connected);
    }

    draw(isDark, connected) {
      if (!this.canvas || !this.ctx) return;
      const W = this.canvas.width;
      const H = this.canvas.height;
      if (W < 10 || H < 10) return;
      const ctx = this.ctx;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const midY = H * 0.5;
      const maxLift = H * 0.40;
      const t = this.t;

      ctx.clearRect(0, 0, W, H);
      ctx.save();

      const mist = ctx.createRadialGradient(W * 0.5, midY, 0, W * 0.5, midY, W * 0.40);
      mist.addColorStop(0, `rgba(48, 180, 248, ${(0.20 * this.glow * (connected ? 1 : 0.2)).toFixed(3)})`);
      mist.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, 0, W, H);

      const ribbons = [
        { dir: 1, f1: 1.9 * this.freq, f2: 3.1 * this.freq, p1: 0.4, p2: 1.7, spd: 1.05, ampMul: 0.94, thick: 0.36, fibers: 7, alpha: 0.52,
          cols: isDark ? ['#1c64eb', '#22b8ee', '#88dcff', '#3b82ff'] : ['#2482f2', '#22bce8', '#68d8f2', '#4c7ef0'] },
        { dir: -1, f1: 2.4 * this.freq, f2: 3.9 * this.freq, p1: 2.3, p2: 0.8, spd: 1.28, ampMul: 0.84, thick: 0.28, fibers: 8, alpha: 0.78,
          cols: isDark ? ['#248eff', '#38e0f8', '#c8f0ff', '#4898ff'] : ['#0074ea', '#00b4e8', '#4ad4ee', '#3a72ec'] },
        { dir: 1, f1: 2.9 * this.freq, f2: 4.5 * this.freq, p1: 4.1, p2: 2.6, spd: 1.48, ampMul: 0.72, thick: 0.20, fibers: 6, alpha: 0.96,
          cols: isDark ? ['#44b0ff', '#78ecff', '#f0faff', '#62c4ff'] : ['#0064da', '#00a4e6', '#38c8ee', '#3268e6'] }
      ];

      const N = 72;
      for (const r of ribbons) {
        const grad = ctx.createLinearGradient(W * 0.04, 0, W * 0.96, 0);
        grad.addColorStop(0, 'rgba(60,150,240,0)');
        r.cols.forEach((c, idx) => grad.addColorStop(0.10 + (idx / (r.cols.length - 1)) * 0.80, c));
        grad.addColorStop(1, 'rgba(60,150,240,0)');

        const topPts = new Float32Array(N + 1);
        const botPts = new Float32Array(N + 1);
        for (let i = 0; i <= N; i++) {
          const u = i / N;
          const win = Math.pow(Math.sin(Math.PI * u), 1.5);
          const ph = t * r.spd * r.dir;
          const w1 = Math.sin(u * Math.PI * 2 * r.f1 + ph + r.p1);
          const w2 = Math.sin(u * Math.PI * 2 * r.f2 - ph * 0.72 + r.p2) * 0.42;
          const centerOffset = (w1 + w2) * 0.56 * win * maxLift * this.amp * r.ampMul;
          const twist = Math.sin(u * Math.PI * 2 * (r.f1 * 0.65) - ph * 0.88 + r.p2);
          const halfW = (0.32 + 0.68 * Math.abs(twist)) * maxLift * r.thick * win * clamp(this.amp + 0.16, 0.14, 1.15);
          topPts[i] = midY + centerOffset - halfW * (twist >= 0 ? 1 : -1);
          botPts[i] = midY + centerOffset + halfW * (twist >= 0 ? 1 : -1);
        }

        ctx.strokeStyle = grad;
        for (let f = 0; f < r.fibers; f++) {
          const frac = f / Math.max(1, r.fibers - 1);
          const edgeBoost = 1 - Math.abs(frac - 0.5) * 1.1;
          ctx.globalAlpha = r.alpha * (0.34 + 0.66 * edgeBoost);
          ctx.lineWidth = (f === 0 || f === r.fibers - 1 ? 1.35 : 0.85) * dpr;
          ctx.beginPath();
          for (let i = 0; i <= N; i++) {
            const x = (i / N) * W;
            const y = lerp(topPts[i], botPts[i], frac);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  global.WearEarsSoundwave = WearEarsSoundwave;
})(window);
