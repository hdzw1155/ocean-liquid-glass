/**
 * Liquid Glass Design System · Physical Cauchy Prism & Volumetric Light Engine
 * ----------------------------------------------------------------------------
 * Reusable across themes:
 *   - 偏光 (crystal): Narrow collimated sunbeam (Light halfW=0.042W / Dark 0.078W)
 *     anchored onto real DOM facet -> 7-wavelength Cauchy dispersion fan.
 *     Light uses 'source-over' (zero overexposure); Dark uses 'screen'.
 *   - 蔚蓝 / 下潜 (deepsea / dive): Continuous ocean sunlit shafts -> abyssal god-rays.
 *   - Bubble interference: Soft downstream attenuation (0.24-0.54) + sunlit rim glint.
 */
(function (global) {
  'use strict';

  const CAUCHY_SPECTRUM = [
    { nm: 645, n: 1.514, rgb: [255, 118, 92]  },
    { nm: 605, n: 1.518, rgb: [255, 178, 96]  },
    { nm: 575, n: 1.522, rgb: [255, 236, 134] },
    { nm: 530, n: 1.528, rgb: [118, 244, 186] },
    { nm: 492, n: 1.533, rgb: [82, 234, 255]  },
    { nm: 458, n: 1.539, rgb: [96, 162, 255]  },
    { nm: 425, n: 1.546, rgb: [176, 128, 255] }
  ];

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function prismDeviation(theta1, n, apexA) {
    const r1 = Math.asin(clamp(Math.sin(theta1) / n, -0.99, 0.99));
    const r2 = apexA - r1;
    const theta2 = Math.asin(clamp(n * Math.sin(r2), -0.99, 0.99));
    return theta1 + theta2 - apexA;
  }

  function testBubbleOnBeam(b, ox, oy, dx, dy, beamHalfW, maxLen) {
    const rx = b.x - ox;
    const ry = b.y - oy;
    const s = rx * dx + ry * dy;
    if (s < -b.r || s > maxLen + b.r) return null;
    const perp = Math.abs(rx * (-dy) + ry * dx);
    if (perp > beamHalfW + b.r * 1.1) return null;
    return { s, perp, overlap: clamp(1 - perp / (beamHalfW + b.r), 0, 1) };
  }

  class WearEarsOpticalLight {
    constructor() {
      this._buf = document.createElement('canvas');
      this._bctx = this._buf.getContext('2d');
    }

    _ensureBuf(W, H) {
      const scale = 0.5;
      const iw = Math.max(1, Math.round(W * scale));
      const ih = Math.max(1, Math.round(H * scale));
      if (this._buf.width !== iw || this._buf.height !== ih) {
        this._buf.width = iw;
        this._buf.height = ih;
      }
      this._bctx.setTransform(scale, 0, 0, scale, 0, 0);
      this._bctx.clearRect(0, 0, W, H);
      return this._bctx;
    }

    _applyBubbleBrightnessModulation(bctx, targetCtx, bubbles, ox, oy, dx, dy, beamHalfW, maxLen, isDark, tintRgb) {
      if (!bubbles || !bubbles.length) return;
      const hits = [];

      // 1. Soft downstream brightness attenuation behind bubble (0.24 - 0.54, never harsh black)
      bctx.save();
      bctx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        const hit = testBubbleOnBeam(b, ox, oy, dx, dy, beamHalfW, maxLen);
        if (!hit || hit.overlap < 0.08) continue;
        hits.push({ b, hit });

        const nx = -dy;
        const ny = dx;
        const shadowLen = Math.min(maxLen - hit.s, b.r * 4.6 + 76);
        if (shadowLen <= b.r * 0.4) continue;

        const sx = b.x + dx * (b.r * 0.35);
        const sy = b.y + dy * (b.r * 0.35);
        const ex = b.x + dx * shadowLen;
        const ey = b.y + dy * shadowLen;
        const rNear = b.r * 0.82;
        const rFar = b.r * 1.32;

        const dim = clamp(0.24 + hit.overlap * 0.30, 0, 0.54);
        const sg = bctx.createLinearGradient(sx, sy, ex, ey);
        sg.addColorStop(0, `rgba(0,0,0,${dim.toFixed(3)})`);
        sg.addColorStop(0.5, `rgba(0,0,0,${(dim * 0.48).toFixed(3)})`);
        sg.addColorStop(1, 'rgba(0,0,0,0)');

        bctx.fillStyle = sg;
        bctx.beginPath();
        bctx.moveTo(sx + nx * rNear, sy + ny * rNear);
        bctx.lineTo(sx - nx * rNear, sy - ny * rNear);
        bctx.lineTo(ex - nx * rFar, ey - ny * rFar);
        bctx.lineTo(ex + nx * rFar, ey + ny * rFar);
        bctx.closePath();
        bctx.fill();
      }
      bctx.restore();

      // 2. Luminous rim glint & forward caustic on bubbles intersecting the beam
      if (!hits.length) return;
      targetCtx.save();
      targetCtx.globalCompositeOperation = 'screen';
      const [tr, tg, tb] = tintRgb;
      const angle = Math.atan2(dy, dx);

      for (let i = 0; i < hits.length; i++) {
        const { b, hit } = hits[i];
        const power = hit.overlap * (isDark ? 0.42 : 0.24);
        const fx = b.x + dx * (b.r * 1.08);
        const fy = b.y + dy * (b.r * 1.08);

        const fg = targetCtx.createRadialGradient(fx, fy, 0, fx, fy, b.r * 0.78);
        fg.addColorStop(0, `rgba(255, 252, 240, ${(power * 0.78).toFixed(3)})`);
        fg.addColorStop(0.45, `rgba(${tr}, ${tg}, ${tb}, ${(power * 0.38).toFixed(3)})`);
        fg.addColorStop(1, 'rgba(255,255,255,0)');
        targetCtx.fillStyle = fg;
        targetCtx.beginPath();
        targetCtx.arc(fx, fy, b.r * 0.78, 0, Math.PI * 2);
        targetCtx.fill();

        targetCtx.beginPath();
        targetCtx.arc(b.x, b.y, b.r * 0.96, angle + Math.PI - 0.58, angle + Math.PI + 0.58);
        targetCtx.lineWidth = Math.max(1.4, b.r * 0.075);
        targetCtx.lineCap = 'round';
        targetCtx.strokeStyle = `rgba(255, 252, 244, ${(power * 0.95).toFixed(3)})`;
        targetCtx.stroke();
      }
      targetCtx.restore();
    }

    renderPrismSunbeam(ctx, W, H, opts) {
      const o = opts || {};
      const isDark = Boolean(o.isDark);
      const t = o.t || 0;
      const bubbles = o.bubbles || [];
      const bctx = this._ensureBuf(W, H);
      const sway = Math.sin(t * 0.32) * 0.025;

      const entryX = (o.hitX != null ? o.hitX : W * 0.21) + Math.sin(t * 0.28) * 5;
      const entryY = (o.hitY != null ? o.hitY : H * 0.25) + Math.cos(t * 0.24) * 4;
      const incAngle = 0.88 + sway;
      const incDx = Math.cos(incAngle);
      const incDy = Math.sin(incAngle);
      const srcX = entryX - incDx * (W * 0.72);
      const srcY = entryY - incDy * (W * 0.72);

      bctx.save();
      bctx.globalCompositeOperation = 'lighter';

      // A. Narrow collimated incident beam
      const incLen = Math.hypot(entryX - srcX, entryY - srcY) + 18;
      const incNx = -incDy;
      const incNy = incDx;
      const incHalf = isDark ? W * 0.078 : W * 0.042;
      const incA = isDark ? 0.19 : 0.24;

      const ig = bctx.createLinearGradient(srcX, srcY, entryX + incDx * 14, entryY + incDy * 14);
      ig.addColorStop(0, `rgba(255, 248, 224, ${incA.toFixed(3)})`);
      ig.addColorStop(0.82, `rgba(255, 242, 208, ${(incA * 0.82).toFixed(3)})`);
      ig.addColorStop(1, 'rgba(255, 244, 214, 0)');
      bctx.fillStyle = ig;
      bctx.beginPath();
      bctx.moveTo(srcX + incNx * incHalf, srcY + incNy * incHalf);
      bctx.lineTo(srcX - incNx * incHalf, srcY - incNy * incHalf);
      bctx.lineTo(entryX + incDx * 14 - incNx * (incHalf * 0.92), entryY + incDy * 14 - incNy * (incHalf * 0.92));
      bctx.lineTo(entryX + incDx * 14 + incNx * (incHalf * 0.92), entryY + incDy * 14 + incNy * (incHalf * 0.92));
      bctx.closePath();
      bctx.fill();

      // B. Physical 7-wavelength Cauchy dispersion fan
      const theta1 = 0.74 + sway * 1.4;
      const apexA = 0.96;
      const baseDev = prismDeviation(theta1, CAUCHY_SPECTRUM[3].n, apexA);
      const fanLen = Math.hypot(W, H) * 0.88;

      for (let i = 0; i < CAUCHY_SPECTRUM.length; i++) {
        const sp = CAUCHY_SPECTRUM[i];
        const dev = prismDeviation(theta1, sp.n, apexA);
        const rayAngle = incAngle + 0.14 + (dev - baseDev) * 6.4;
        const rdx = Math.cos(rayAngle);
        const rdy = Math.sin(rayAngle);
        const rnx = -rdy;
        const rny = rdx;

        const wNear = isDark ? W * 0.052 : W * 0.034;
        const wFar = isDark ? W * 0.160 : W * 0.135;
        const [cr, cg, cb] = sp.rgb;
        const bandA = isDark ? 0.138 : 0.125;

        const endX = entryX + rdx * fanLen;
        const endY = entryY + rdy * fanLen;
        const bg = bctx.createLinearGradient(entryX, entryY, endX, endY);
        bg.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0)`);
        bg.addColorStop(0.08, `rgba(${cr}, ${cg}, ${cb}, ${(bandA * 1.05).toFixed(3)})`);
        bg.addColorStop(0.55, `rgba(${cr}, ${cg}, ${cb}, ${(bandA * 0.54).toFixed(3)})`);
        bg.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);

        bctx.fillStyle = bg;
        bctx.beginPath();
        bctx.moveTo(entryX + rnx * wNear, entryY + rny * wNear);
        bctx.lineTo(entryX - rnx * wNear, entryY - rny * wNear);
        bctx.lineTo(endX - rnx * wFar, endY - rny * wFar);
        bctx.lineTo(endX + rnx * wFar, endY + rny * wFar);
        bctx.closePath();
        bctx.fill();
      }

      // Prism contact glint on facet
      const glintR = isDark ? W * 0.16 : W * 0.10;
      const facetGlow = bctx.createRadialGradient(entryX, entryY, 0, entryX, entryY, glintR);
      facetGlow.addColorStop(0, `rgba(255, 252, 240, ${isDark ? 0.28 : 0.30})`);
      facetGlow.addColorStop(0.45, `rgba(176, 236, 255, ${isDark ? 0.11 : 0.10})`);
      facetGlow.addColorStop(1, 'rgba(255,255,255,0)');
      bctx.fillStyle = facetGlow;
      bctx.beginPath();
      bctx.arc(entryX, entryY, glintR, 0, Math.PI * 2);
      bctx.fill();
      bctx.restore();

      const meanAngle = incAngle + 0.14;
      this._applyBubbleBrightnessModulation(
        bctx, ctx, bubbles, srcX, srcY, Math.cos(meanAngle), Math.sin(meanAngle),
        isDark ? W * 0.34 : W * 0.24, incLen + fanLen, isDark, [146, 234, 255]
      );

      ctx.save();
      ctx.globalCompositeOperation = isDark ? 'screen' : 'source-over';
      ctx.drawImage(this._buf, 0, 0, W, H);
      ctx.restore();
    }

    renderOceanSunShafts(ctx, W, H, opts) {
      const o = opts || {};
      const d = o.darkness != null ? clamp(o.darkness, 0, 1) : (o.isDark ? 1 : 0);
      const isDark = d > 0.5;
      const t = o.t || 0;
      const bubbles = o.bubbles || [];
      const bctx = this._ensureBuf(W, H);
      const lerp = (a, b, u) => a + (b - a) * u;

      const rayDefs = [
        {
          x0: W * lerp(0.18, 0.28, d), x1: W * lerp(0.44, 0.14, d),
          wt: lerp(36, 18, d), wb: lerp(106, 68, d), len: H * lerp(0.78, 0.66, d),
          spd: lerp(0.34, 0.22, d), ph: 0.35, a: lerp(0.22, 0.23, d),
          rgb: [Math.round(lerp(255, 164, d)), Math.round(lerp(252, 232, d)), Math.round(lerp(234, 255, d))]
        },
        {
          x0: W * lerp(0.48, 0.52, d), x1: W * lerp(0.72, 0.43, d),
          wt: lerp(48, 28, d), wb: lerp(132, 102, d), len: H * lerp(0.86, 0.84, d),
          spd: lerp(0.28, 0.18, d), ph: 1.95, a: lerp(0.26, 0.28, d),
          rgb: [Math.round(lerp(255, 188, d)), Math.round(lerp(254, 242, d)), Math.round(lerp(242, 255, d))]
        },
        {
          x0: W * lerp(0.76, 0.72, d), x1: W * lerp(0.96, 0.80, d),
          wt: lerp(32, 14, d), wb: lerp(92, 52, d), len: H * lerp(0.68, 0.52, d),
          spd: lerp(0.40, 0.26, d), ph: 3.65, a: lerp(0.18, 0.14, d),
          rgb: [Math.round(lerp(220, 132, d)), Math.round(lerp(250, 214, d)), Math.round(lerp(255, 248, d))]
        }
      ];

      bctx.save();
      bctx.globalCompositeOperation = 'lighter';
      const rayAxes = [];

      for (let i = 0; i < rayDefs.length; i++) {
        const ry = rayDefs[i];
        const sw = Math.sin(t * ry.spd + ry.ph) * lerp(18, 16, d);
        const fl = 0.78 + 0.22 * Math.sin(t * ry.spd * 1.45 + ry.ph);
        const ex = ry.x1 + sw;
        const ey = ry.len;
        const [r, g, b] = ry.rgb;

        for (const ly of [{ wScale: 1.0, aScale: 0.55 }, { wScale: 0.48, aScale: 0.72 }]) {
          const grad = bctx.createLinearGradient(ry.x0, -10, ex, ey);
          const peak = ry.a * fl * ly.aScale;
          grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${peak.toFixed(3)})`);
          grad.addColorStop(0.36, `rgba(${r}, ${g}, ${b}, ${(peak * 0.52).toFixed(3)})`);
          grad.addColorStop(0.76, `rgba(${r}, ${g}, ${b}, ${(peak * 0.14).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
          bctx.fillStyle = grad;
          bctx.beginPath();
          bctx.moveTo(ry.x0 - ry.wt * 0.5 * ly.wScale, -12);
          bctx.lineTo(ry.x0 + ry.wt * 0.5 * ly.wScale, -12);
          bctx.lineTo(ex + ry.wb * 0.5 * ly.wScale, ey);
          bctx.lineTo(ex - ry.wb * 0.5 * ly.wScale, ey);
          bctx.closePath();
          bctx.fill();
        }

        const len = Math.hypot(ex - ry.x0, ey) || 1;
        rayAxes.push({ ox: ry.x0, oy: -10, dx: (ex - ry.x0) / len, dy: ey / len, halfW: (ry.wt + ry.wb) * 0.28, len, rgb: ry.rgb });
      }
      bctx.restore();

      for (const ax of rayAxes) {
        this._applyBubbleBrightnessModulation(bctx, ctx, bubbles, ax.ox, ax.oy, ax.dx, ax.dy, ax.halfW, ax.len, isDark, ax.rgb);
      }

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(this._buf, 0, 0, W, H);
      ctx.restore();
    }
  }

  global.WearEarsOpticalLight = WearEarsOpticalLight;
})(window);
