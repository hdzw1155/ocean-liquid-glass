/**
 * Liquid Glass Design System · Blown-Crystal Bubble Physics & Dissolve-Burst Engine
 * ---------------------------------------------------------------------------------
 * Features:
 *   - Entrance: 3 vanguard bubbles peeking from bottom at t = 0 -> staggered buoyant clusters
 *   - Physical Surface-Tension Burst (Top 1.5% - 7.5%, ZERO mid-screen vanish):
 *       Phase 1 (0 -> 0.36): Elastic +16% swell + iridescent thin-film flash
 *       Phase 2 (0.36 -> 1): Expanding gossamer ripple ring + 5-7 evaporating micro-mist droplets
 *   - Interactive tap-to-pop (`popNear(x, y)`)
 *   - 声浪 (soundwave): Volume-driven speed + multi-harmonic turbulence (ZERO trails)
 *   - 蔚蓝 (deepsea): Quiet sparse abyssal bubbles in Dark, crisp airy bubbles in Light
 */
(function (global) {
  'use strict';

  const PALETTES = {
    standardLight: [
      { tint: [76, 168, 255], rimA: [48, 148, 255], rimB: [130, 232, 240] },
      { tint: [56, 206, 214], rimA: [28, 186, 198], rimB: [164, 244, 238] },
      { tint: [138, 152, 255], rimA: [112, 128, 248], rimB: [192, 212, 255] },
      { tint: [248, 184, 146], rimA: [236, 158, 118], rimB: [255, 226, 204] }
    ],
    standardDark: [
      { tint: [52, 158, 255], rimA: [104, 206, 255], rimB: [76, 242, 234] },
      { tint: [32, 216, 212], rimA: [88, 244, 236], rimB: [132, 196, 255] },
      { tint: [134, 118, 255], rimA: [178, 164, 255], rimB: [98, 224, 255] },
      { tint: [74, 186, 255], rimA: [152, 228, 255], rimB: [212, 244, 255] }
    ],
    deepseaDark: [
      { tint: [42, 146, 206], rimA: [96, 196, 238], rimB: [62, 214, 222] },
      { tint: [30, 178, 196], rimA: [82, 224, 234], rimB: [118, 196, 236] },
      { tint: [58, 134, 198], rimA: [122, 194, 238], rimB: [88, 218, 232] },
      { tint: [86, 182, 224], rimA: [162, 228, 248], rimB: [196, 242, 255] }
    ]
  };

  function makeMistSparks(b) {
    const count = b.r >= 26 ? 7 : 5;
    const sparks = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (b.phase * 0.7) + (i % 2) * 0.25;
      sparks.push({
        ang: a,
        distMul: 0.95 + (i % 3) * 0.38,
        size: Math.max(1.2, Math.min(3.2, b.r * (0.065 + (i % 2) * 0.025)))
      });
    }
    return sparks;
  }

  class WearEarsBubbleSystem {
    constructor(w, h) {
      this.w = w || 390;
      this.h = h || 804;
      this.elapsed = 0;
      this.turbulenceClock = 0;
      this.nextClusterAt = 1.15;
      this.clusterCursor = 0;
      this.bubbles = [];
      this.resetEntrance();
    }

    resize(w, h) {
      if (w < 10 || h < 10) return;
      const sx = w / Math.max(1, this.w);
      const sy = h / Math.max(1, this.h);
      this.w = w;
      this.h = h;
      for (const b of this.bubbles) {
        b.baseX *= sx;
        b.x *= sx;
        b.y *= sy;
        if (b.popY != null) b.popY *= sy;
      }
    }

    resetEntrance() {
      this.elapsed = 0;
      this.turbulenceClock = 0;
      this.nextClusterAt = 1.15;
      this.clusterCursor = 0;
      this.bubbles = [];
      const W = this.w;
      const H = this.h;
      const vanguards = [
        { x: W * 0.27, y: H + 24, r: 46, vy: 76, swayA: 10, swayF: 0.85, phase: 0.5, phB: 1.9, phC: 3.4, pal: 0, popY: H * 0.045 },
        { x: W * 0.67, y: H + 16, r: 35, vy: 88, swayA: 12, swayF: 1.10, phase: 2.2, phB: 0.7, phC: 4.1, pal: 1, popY: H * 0.025 },
        { x: W * 0.48, y: H + 30, r: 22, vy: 100, swayA: 9, swayF: 1.35, phase: 4.1, phB: 2.8, phC: 1.2, pal: 2, popY: H * 0.060 }
      ];
      vanguards.forEach((b) => this.bubbles.push({
        ...b, baseX: b.x, vx: 0, curVy: -b.vy, age: 0, dying: false, dieT: 0, dieDur: 0.46, sparks: null
      }));
    }

    triggerDissolve(b) {
      if (b.dying) return;
      b.dying = true;
      b.dieT = 0;
      b.dieDur = b.r >= 32 ? 0.50 : 0.40;
      b.sparks = makeMistSparks(b);
    }

    popNear(x, y) {
      let popped = false;
      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        if (b.dying) continue;
        if (Math.hypot(b.x - x, b.y - y) <= b.r + 22) {
          this.triggerDissolve(b);
          popped = true;
        }
      }
      return popped;
    }

    spawnCluster(sparse) {
      const W = this.w;
      const H = this.h;
      const lanes = [0.22, 0.76, 0.48, 0.16, 0.82, 0.36, 0.64];
      const anchor = lanes[this.clusterCursor % lanes.length];
      const palBase = this.clusterCursor % 4;
      this.clusterCursor++;

      const cx = W * anchor + Math.sin(this.clusterCursor * 2.4) * 16;
      const count = sparse ? (2 + (this.clusterCursor % 2)) : (4 + (this.clusterCursor % 3));

      for (let i = 0; i < count; i++) {
        const isHero = i === 0;
        const isMid = i === 1 || i === 2;
        const r = isHero
          ? 40 + ((this.clusterCursor * 9) % 18)
          : isMid
            ? 18 + ((this.clusterCursor * 7 + i * 7) % 13)
            : 6.5 + ((this.clusterCursor * 5 + i * 5) % 8);
        const spreadX = isHero ? 0 : Math.cos(i * 2.25 + this.clusterCursor) * (24 + i * 14);
        const spreadY = i * 24 + (i % 2) * 16;
        const bx = Math.max(r * 0.6, Math.min(W - r * 0.6, cx + spreadX));
        const speed = isHero ? 68 : isMid ? 84 : 102;
        // Burst strictly within top 1.5% - 7.5% surface zone
        const popY = H * (0.015 + ((this.clusterCursor * 3 + i * 5) % 10) * 0.006);

        this.bubbles.push({
          baseX: bx,
          x: bx,
          y: H + r + 14 + spreadY,
          r,
          vy: speed + ((i * 7 + this.clusterCursor * 3) % 16),
          vx: 0,
          curVy: -speed,
          swayA: 7 + (i % 3) * 5,
          swayF: 0.72 + (i % 4) * 0.22,
          phase: this.clusterCursor * 1.4 + i * 1.8,
          phB: this.clusterCursor * 2.3 + i * 1.1,
          phC: this.clusterCursor * 0.9 + i * 2.9,
          pal: (palBase + (i === 2 ? 1 : i === 3 ? 2 : 0)) % 4,
          age: 0,
          popY,
          dying: false,
          dieT: 0,
          dieDur: 0.46,
          sparks: null
        });
      }

      // Soft-retire only bubbles already in the upper 30% so nothing vanishes mid-screen
      const cap = sparse ? 22 : 38;
      let activeCount = 0;
      for (const b of this.bubbles) if (!b.dying) activeCount++;
      if (activeCount > cap) {
        let toRetire = activeCount - cap;
        for (let i = 0; i < this.bubbles.length && toRetire > 0; i++) {
          if (!this.bubbles[i].dying && this.bubbles[i].y < H * 0.30) {
            this.triggerDissolve(this.bubbles[i]);
            toRetire--;
          }
        }
      }
    }

    getStillSnapshot() {
      const W = this.w;
      const H = this.h;
      return [
        { x: W * 0.24, y: H * 0.74, r: 48, pal: 0, age: 2.0, phase: 0.4, dying: false },
        { x: W * 0.37, y: H * 0.82, r: 24, pal: 1, age: 1.8, phase: 1.2, dying: false },
        { x: W * 0.76, y: H * 0.56, r: 52, pal: 1, age: 3.1, phase: 2.0, dying: false },
        { x: W * 0.65, y: H * 0.64, r: 24, pal: 2, age: 2.8, phase: 3.1, dying: false },
        { x: W * 0.20, y: H * 0.34, r: 42, pal: 2, age: 4.0, phase: 4.0, dying: false },
        { x: W * 0.80, y: H * 0.25, r: 36, pal: 3, age: 4.5, phase: 5.0, dying: false },
        { x: W * 0.50, y: H * 0.90, r: 28, pal: 0, age: 1.2, phase: 1.7, dying: false }
      ];
    }

    step(dt, opts) {
      const o = opts || {};
      const theme = o.theme || 'crystal';
      const isDark = Boolean(o.isDark);
      const audioMode = o.audioMode || 'anc';
      const volume = o.volume != null ? o.volume : 72;
      const connected = o.connected !== false;

      const modeMul = audioMode === 'transparency' ? 1.12 : audioMode === 'anc' ? 0.88 : 0.72;
      const clampedDt = Math.min(dt, 0.05);

      if (theme === 'soundwave') {
        const vNorm = connected ? Math.max(0, Math.min(1, volume / 100)) : 0.1;
        const speedMul = 0.42 + 2.95 * Math.pow(vNorm, 1.3);
        const chaosPx = 14 + 190 * Math.pow(vNorm, 1.45);
        this.elapsed += clampedDt * (0.7 + 1.8 * vNorm);
        this.turbulenceClock += clampedDt * (0.9 + 2.6 * vNorm);

        const spawnEvery = Math.max(0.55, 1.55 - 0.92 * vNorm);
        if (this.elapsed >= this.nextClusterAt) {
          this.spawnCluster(false);
          this.nextClusterAt = this.elapsed + spawnEvery;
        }

        const tc = this.turbulenceClock;
        const smooth = 1 - Math.exp(-clampedDt * (5.0 + 7.0 * vNorm));
        for (let i = this.bubbles.length - 1; i >= 0; i--) {
          const b = this.bubbles[i];
          if (b.dying) {
            b.dieT += clampedDt;
            b.y -= 14 * clampedDt;
            if (b.dieT >= b.dieDur) this.bubbles.splice(i, 1);
            continue;
          }
          b.age += clampedDt;
          const irregX = Math.sin(tc * 1.45 + b.phase)
            + 0.65 * Math.cos(tc * 2.55 + b.phB)
            + 0.42 * Math.sin(tc * 4.10 + b.phC);
          const irregY = Math.cos(tc * 2.15 + b.phB) * 0.65
            + 0.45 * Math.sin(tc * 3.65 + b.phase);

          const targetVx = irregX * chaosPx;
          const targetVy = -(b.vy * speedMul) + irregY * chaosPx * 0.48;
          b.vx += (targetVx - b.vx) * smooth;
          b.curVy += (targetVy - b.curVy) * smooth;
          b.x += b.vx * clampedDt;
          b.y += b.curVy * clampedDt;

          if (b.x < b.r * 0.5) { b.x = b.r * 0.5; b.vx = Math.abs(b.vx) * 0.85; }
          if (b.x > this.w - b.r * 0.5) { b.x = this.w - b.r * 0.5; b.vx = -Math.abs(b.vx) * 0.85; }
          if (b.y <= b.popY) this.triggerDissolve(b);
        }
        return;
      }

      // 偏光 / 透镜 / 蔚蓝
      const oceanScale = (theme === 'deepsea' && isDark) ? 0.52 : 1.0;
      const stepDt = clampedDt * modeMul * oceanScale;
      this.elapsed += stepDt;

      const sparse = theme === 'deepsea' && isDark;
      if (this.elapsed >= this.nextClusterAt) {
        this.spawnCluster(sparse);
        this.nextClusterAt = this.elapsed + (sparse ? 2.1 : 1.48);
      }

      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        if (b.dying) {
          b.dieT += clampedDt;
          b.y -= 12 * clampedDt;
          if (b.dieT >= b.dieDur) this.bubbles.splice(i, 1);
          continue;
        }
        b.age += stepDt;
        b.y -= b.vy * stepDt;
        b.x = b.baseX + Math.sin(b.age * b.swayF + b.phase) * b.swayA;
        if (b.y <= b.popY) this.triggerDissolve(b);
      }
    }

    render(ctx, opts) {
      const o = opts || {};
      const isDark = Boolean(o.isDark);
      const theme = o.theme || 'crystal';
      const list = o.list || this.bubbles;
      const palList = (theme === 'deepsea' && isDark)
        ? PALETTES.deepseaDark
        : (isDark ? PALETTES.standardDark : PALETTES.standardLight);
      const baseAlpha = (theme === 'deepsea' && isDark) ? 0.72 : 1.0;

      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const p = palList[b.pal % palList.length];
        const [tr, tg, tb] = p.tint;
        const [ar, ag, ab] = p.rimA;
        const [br, bg, bb] = p.rimB;

        if (b.dying) {
          const u = Math.min(1, b.dieT / Math.max(0.01, b.dieDur));
          ctx.save();
          ctx.translate(b.x, b.y);

          if (u < 0.36) {
            const k = u / 0.36;
            const ease = 1 - Math.pow(1 - k, 2.2);
            const r = b.r * (1 + 0.16 * ease);
            const fade = (1 - 0.35 * k) * baseAlpha;

            const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.32, r * 0.12, 0, 0, r);
            grad.addColorStop(0, `rgba(255,255,255,${((isDark ? 0.24 : 0.64) * fade).toFixed(3)})`);
            grad.addColorStop(0.70, `rgba(${tr},${tg},${tb},${(0.14 * fade).toFixed(3)})`);
            grad.addColorStop(0.95, `rgba(${ar},${ag},${ab},${(0.62 * fade).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fillStyle = grad;
            ctx.fill();

            ctx.beginPath();
            ctx.arc(0, 0, r - 0.8, 0, Math.PI * 2);
            ctx.lineWidth = Math.max(1.2, b.r * 0.055 * (1 - 0.3 * k));
            ctx.strokeStyle = `rgba(255,255,255,${((isDark ? 0.82 : 0.96) * fade).toFixed(3)})`;
            ctx.stroke();
          } else {
            const k = (u - 0.36) / 0.64;
            const easeOut = 1 - Math.pow(1 - k, 2.4);
            const alpha = Math.pow(1 - k, 1.75) * baseAlpha;
            const ringR = b.r * (1.16 + 0.36 * easeOut);

            ctx.beginPath();
            ctx.arc(0, 0, ringR, 0, Math.PI * 2);
            ctx.lineWidth = Math.max(0.8, (2.2 - 1.5 * k));
            ctx.strokeStyle = isDark
              ? `rgba(${br},${bg},${bb},${(0.58 * alpha).toFixed(3)})`
              : `rgba(${ar},${ag},${ab},${(0.52 * alpha).toFixed(3)})`;
            ctx.stroke();

            if (b.sparks) {
              for (const sp of b.sparks) {
                const dist = b.r * (0.98 + easeOut * 0.62 * sp.distMul);
                const sx = Math.cos(sp.ang) * dist;
                const sy = Math.sin(sp.ang) * dist - easeOut * 6;
                const sr = sp.size * (1 - 0.55 * k);
                ctx.beginPath();
                ctx.arc(sx, sy, sr, 0, Math.PI * 2);
                ctx.fillStyle = isDark
                  ? `rgba(232,248,255,${(0.85 * alpha).toFixed(3)})`
                  : `rgba(255,255,255,${(0.95 * alpha).toFixed(3)})`;
                ctx.fill();
                ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(0.45 * alpha).toFixed(3)})`;
                ctx.lineWidth = 0.75;
                ctx.stroke();
              }
            }
          }

          ctx.restore();
          continue;
        }

        const r = b.r;
        const squish = 1 + Math.sin(b.age * 2.1 + b.phase) * 0.018;
        const entryAlpha = Math.min(1, Math.max(0.15, (this.h + r * 0.9 - b.y) / (r * 1.4)));
        const aScale = baseAlpha * entryAlpha;

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(1 / squish, squish);

        const bodyGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.32, r * 0.12, 0, 0, r);
        if (!isDark) {
          bodyGrad.addColorStop(0, `rgba(255,255,255,${(0.52 * aScale).toFixed(3)})`);
          bodyGrad.addColorStop(0.56, `rgba(${tr},${tg},${tb},${(0.05 * aScale).toFixed(3)})`);
          bodyGrad.addColorStop(0.84, `rgba(${tr},${tg},${tb},${(0.22 * aScale).toFixed(3)})`);
          bodyGrad.addColorStop(0.96, `rgba(${ar},${ag},${ab},${(0.48 * aScale).toFixed(3)})`);
          bodyGrad.addColorStop(1, `rgba(${ar},${ag},${ab},0.06)`);
        } else {
          bodyGrad.addColorStop(0, `rgba(255,255,255,${(0.14 * aScale).toFixed(3)})`);
          bodyGrad.addColorStop(0.56, `rgba(${tr},${tg},${tb},${(0.04 * aScale).toFixed(3)})`);
          bodyGrad.addColorStop(0.82, `rgba(${tr},${tg},${tb},${(0.24 * aScale).toFixed(3)})`);
          bodyGrad.addColorStop(0.95, `rgba(${ar},${ag},${ab},${(0.56 * aScale).toFixed(3)})`);
          bodyGrad.addColorStop(1, `rgba(${ar},${ag},${ab},0.05)`);
        }

        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        const rimGrad = ctx.createLinearGradient(-r, -r, r, r);
        rimGrad.addColorStop(0, `rgba(255,255,255,${((isDark ? 0.76 : 0.94) * aScale).toFixed(3)})`);
        rimGrad.addColorStop(0.32, `rgba(${ar},${ag},${ab},${((isDark ? 0.70 : 0.60) * aScale).toFixed(3)})`);
        rimGrad.addColorStop(0.68, `rgba(${br},${bg},${bb},${((isDark ? 0.56 : 0.50) * aScale).toFixed(3)})`);
        rimGrad.addColorStop(1, `rgba(225,248,255,${((isDark ? 0.70 : 0.86) * aScale).toFixed(3)})`);

        ctx.beginPath();
        ctx.arc(0, 0, r - 0.9, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(1.1, Math.min(2.5, r * 0.052));
        ctx.strokeStyle = rimGrad;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(-r * 0.36, -r * 0.36, r * 0.22, r * 0.085, -Math.PI / 4, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${((isDark ? 0.66 : 0.92) * aScale).toFixed(3)})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(-r * 0.16, -r * 0.56, Math.max(1.0, r * 0.044), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(240,252,255,${((isDark ? 0.78 : 0.94) * aScale).toFixed(3)})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.80, Math.PI * 0.14, Math.PI * 0.42);
        ctx.lineWidth = Math.max(1.0, r * 0.038);
        ctx.lineCap = 'round';
        ctx.strokeStyle = isDark
          ? `rgba(${br},${bg},${bb},${(0.46 * aScale).toFixed(3)})`
          : `rgba(255,255,255,${(0.76 * aScale).toFixed(3)})`;
        ctx.stroke();

        ctx.restore();
      }
    }
  }

  global.WearEarsBubbleSystem = WearEarsBubbleSystem;
})(window);
