/**
 * Liquid Glass Design System · Ambient & Continuous Depth Backdrop Renderer
 * -------------------------------------------------------------------------
 * Reusable across all four themes (crystal / soundwave / deepsea / lens)
 * in Light (浅海), Dark (深海), and continuous Dive depth (darkness 0.0 -> 1.0).
 */
(function (global) {
  'use strict';

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function mixRgb3(c0, cMid, c1, d) {
    const t = clamp(d, 0, 1);
    const [a, b, u] = t < 0.5 ? [c0, cMid, t * 2] : [cMid, c1, (t - 0.5) * 2];
    return `${Math.round(lerp(a[0], b[0], u))}, ${Math.round(lerp(a[1], b[1], u))}, ${Math.round(lerp(a[2], b[2], u))}`;
  }

  function drawGlow(ctx, x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function renderBackdrop(ctx, W, H, opts) {
    const o = opts || {};
    const theme = o.theme || 'crystal';
    const d = o.darkness != null ? clamp(o.darkness, 0, 1) : (o.isDark ? 1 : 0);
    const t = o.t || 0;
    const drift = Math.sin(t * 0.22) * 14;

    if (theme === 'deepsea' || o.isDive) {
      const base = ctx.createLinearGradient(0, 0, 0, H);
      if (d >= 0.999) {
        // Pure Abyssal Deep-Sea 4-stop curve
        base.addColorStop(0, '#041220');
        base.addColorStop(0.24, '#020812');
        base.addColorStop(0.62, '#01040a');
        base.addColorStop(1, '#000103');
      } else {
        // 3-stop ocean depth curve: Sunlit Shallow (0.0) -> Sapphire Twilight (0.5) -> Abyssal Midnight (1.0)
        const topRgb = mixRgb3([244, 251, 255], [34, 108, 152], [4, 18, 32], d);
        const midRgb = mixRgb3([230, 244, 252], [18, 66, 108], [2, 8, 18], d);
        const botRgb = mixRgb3([212, 234, 248], [8, 32, 62], [0, 1, 3], d);
        base.addColorStop(0, `rgb(${topRgb})`);
        base.addColorStop(0.45, `rgb(${midRgb})`);
        base.addColorStop(1, `rgb(${botRgb})`);
      }
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, W, H);

      // Shallow sunlit pools fade smoothly out as depth increases
      const shallowA = Math.pow(1 - d, 1.35);
      if (shallowA > 0.01) {
        drawGlow(ctx, W * 0.18 + drift, H * 0.22, W * 0.64, `rgba(84, 194, 248, ${(0.42 * shallowA).toFixed(3)})`);
        drawGlow(ctx, W * 0.82 - drift, H * 0.24, W * 0.56, `rgba(104, 232, 224, ${(0.40 * shallowA).toFixed(3)})`);
        drawGlow(ctx, W * 0.78, H * 0.78, W * 0.56, `rgba(255, 206, 162, ${(0.34 * shallowA).toFixed(3)})`);
      }

      // Mid-twilight pelagic sapphire bloom peaking gently around depth = 0.5
      const twilightA = Math.sin(d * Math.PI) * 0.46;
      if (twilightA > 0.01) {
        drawGlow(ctx, W * 0.46 + drift * 0.6, H * 0.14, W * 0.70, `rgba(54, 174, 226, ${twilightA.toFixed(3)})`);
      }

      // Distant surface cold glow & marine snow fade in past depth > 0.32
      const abyssA = clamp((d - 0.32) / 0.68, 0, 1);
      if (abyssA > 0.01) {
        drawGlow(ctx, W * 0.48 + drift * 0.5, -H * 0.04, W * 0.62, `rgba(38, 152, 212, ${(0.26 * abyssA).toFixed(3)})`);
        drawGlow(ctx, W * 0.24 - drift * 0.4, H * 0.28, W * 0.44, `rgba(18, 92, 148, ${(0.15 * abyssA).toFixed(3)})`);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let m = 0; m < 22; m++) {
          const mx = ((m * 97.3 + Math.sin(t * 0.20 + m) * 18) % W + W) % W;
          const my = ((m * 131.7 - t * (4.2 + (m % 5) * 1.4)) % H + H) % H;
          const df = Math.max(0.06, 1 - (my / H) * 0.88);
          const tw = 0.45 + 0.55 * Math.sin(t * 0.85 + m * 1.7);
          ctx.fillStyle = `rgba(176, 234, 255, ${(0.34 * df * tw * abyssA).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(mx, my, 0.85 + (m % 3) * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      return;
    }

    // Standard ambient backdrop (crystal / soundwave / lens)
    const topRgb = mixRgb3([246, 250, 255], [46, 86, 134], [7, 10, 18], d);
    const midRgb = mixRgb3([236, 243, 252], [24, 52, 92], [5, 7, 12], d);
    const botRgb = mixRgb3([225, 236, 250], [12, 26, 52], [3, 5, 9], d);
    const base = ctx.createLinearGradient(0, 0, W * (1 - d), H);
    base.addColorStop(0, `rgb(${topRgb})`);
    base.addColorStop(0.55, `rgb(${midRgb})`);
    base.addColorStop(1, `rgb(${botRgb})`);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);

    drawGlow(ctx, W * 0.17 + drift, H * 0.23, W * 0.64, `rgba(${Math.round(lerp(86, 28, d))}, ${Math.round(lerp(188, 118, d))}, 255, ${lerp(0.44, 0.40, d).toFixed(3)})`);
    drawGlow(ctx, W * 0.84 - drift, H * 0.78, W * 0.58, `rgba(${Math.round(lerp(255, 18, d))}, ${Math.round(lerp(196, 200, d))}, ${Math.round(lerp(150, 194, d))}, ${lerp(0.42, 0.34, d).toFixed(3)})`);
    drawGlow(ctx, W * 0.78 + drift * 0.4, H * 0.18, W * 0.52, `rgba(${Math.round(lerp(112, 106, d))}, ${Math.round(lerp(232, 90, d))}, ${Math.round(lerp(222, 248, d))}, ${lerp(0.38, 0.28, d).toFixed(3)})`);
  }

  global.WearEarsBackdrop = { renderBackdrop };
})(window);
