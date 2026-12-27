/**
 * Liquid Glass Design System · 1:1 SVG Optical Refraction & Convex Micro-Fresnel Engine
 * -------------------------------------------------------------------------------------
 * Modes:
 *   - 'crystal' (Pure Sapphire Meniscus Refraction + Alpha=1-Conserved RGB Dispersion)
 *   - 'lens'    (3D Domed Convex Magnification + 2.6px Pitch Micro-Fresnel + Spotless White Silica Grain)
 */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const dispCache = new Map();
  let uid = 0;

  const DEFAULT_CFG = {
    bevel: 14,
    crystalBlur: 2.2,
    lensBlur: 14.0,
    sat: 1.52,
    bright: 1.04,
    scales: [24, 16, 9]
  };

  function ensureDefsElement(defsEl) {
    if (defsEl) return defsEl;
    const existing = document.getElementById('wearears-filter-defs');
    if (existing) return existing;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('id', 'wearears-svg-defs');
    svg.setAttribute('aria-hidden', 'true');
    const defs = document.createElementNS(SVG_NS, 'defs');
    defs.setAttribute('id', 'wearears-filter-defs');
    svg.appendChild(defs);
    document.body.prepend(svg);
    return defs;
  }

  /* Spotless pure-white micro-frost silica sparkle tile (RGB=255,255,255, alpha 0-18/255) */
  function mountSpotlessFrostGrain() {
    const S = 128;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const d = img.data;
    let seed = 13379;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed & 65535) / 65535; };
    for (let i = 0; i < d.length; i += 4) {
      const r = rand();
      d[i] = 255; d[i + 1] = 255; d[i + 2] = 255;
      d[i + 3] = r > 0.78 ? Math.round(6 + (r - 0.78) * 56) : Math.round(r * 5);
    }
    ctx.putImageData(img, 0, 0);
    document.documentElement.style.setProperty('--silica-grain', `url("${c.toDataURL('image/png')}")`);
  }

  function buildDispMap(mode, W, H, R, B) {
    const key = `${mode}-${W}x${H}x${R}x${B}`;
    if (dispCache.has(key)) return dispCache.get(key);

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const r = Math.min(R, W / 2 - 0.5, H / 2 - 0.5);
    const hx = Math.max(0, W / 2 - r);
    const hy = Math.max(0, H / 2 - r);
    const invRx = 1 / Math.max(1, W * 0.5);
    const invRy = 1 / Math.max(1, H * 0.5);
    const ringPitch = 2.6;

    for (let y = 0; y < H; y++) {
      const py = y - H / 2 + 0.5;
      const ay = Math.abs(py);
      const qy = ay - hy;
      const oy = qy > 0 ? qy : 0;
      const sy = py < 0 ? -1 : 1;

      for (let x = 0; x < W; x++) {
        const px = x - W / 2 + 0.5;
        const ax = Math.abs(px);
        const qx = ax - hx;
        const ox = qx > 0 ? qx : 0;
        const sx = px < 0 ? -1 : 1;

        const sd = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
        const dist = -sd;
        let dx = 0;
        let dy = 0;

        if (dist > 0) {
          if (dist < B) {
            const u = dist / B;
            const mag = Math.sin(Math.min(1, u * 3.3) * Math.PI * 0.5) * Math.pow(1 - u, 1.32);
            let gx = 0;
            let gy = 0;
            if (ox > 0 || oy > 0) {
              const len = Math.hypot(ox, oy) || 1;
              gx = sx * ox / len;
              gy = sy * oy / len;
            } else {
              const k = 1 / (1 + Math.exp(-(qx - qy) * 0.5));
              gx = sx * k;
              gy = sy * (1 - k);
              const len = Math.hypot(gx, gy) || 1;
              gx /= len;
              gy /= len;
            }
            const edgeScale = mode === 'lens' ? 0.85 : 1.0;
            dx += gx * mag * edgeScale;
            dy += gy * mag * edgeScale;
          }

          if (mode === 'lens') {
            // Smooth 3D convex dome spherical magnification + 2.6px micro-Fresnel grooves
            const radialPx = Math.hypot(px, py);
            const normR = Math.min(1, Math.hypot(px * invRx, py * invRy));
            const invRad = radialPx > 0.5 ? 1 / radialPx : 0;
            const convexMag = -normR * (1 - normR * normR * 0.30) * 0.38 * Math.min(1, dist / 10);
            const saw = ((radialPx / ringPitch) % 1) - 0.5;
            const zoneStrength = (0.04 + 0.13 * normR * normR) * Math.min(1, dist / 4);
            dx += (px * invRad) * (convexMag + saw * zoneStrength);
            dy += (py * invRad) * (convexMag + saw * zoneStrength);
          }
        }

        dx = Math.max(-1, Math.min(1, dx));
        dy = Math.max(-1, Math.min(1, dy));
        const idx = (y * W + x) * 4;
        d[idx] = Math.round(128 + dx * 127);
        d[idx + 1] = Math.round(128 + dy * 127);
        d[idx + 2] = 128;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const url = c.toDataURL('image/png');
    dispCache.set(key, url);
    return url;
  }

  class WearEarsGlassEngine {
    constructor(defsEl) {
      this.defsEl = ensureDefsElement(defsEl);
      this.mode = 'crystal';
      this.records = new Map();
      this.ro = new ResizeObserver((entries) => {
        for (const e of entries) this.syncOne(e.target);
      });
      mountSpotlessFrostGrain();
    }

    _createFilter(id, scales) {
      const f = document.createElementNS(SVG_NS, 'filter');
      f.setAttribute('id', id);
      f.setAttribute('x', '0');
      f.setAttribute('y', '0');
      f.setAttribute('filterUnits', 'userSpaceOnUse');
      f.setAttribute('color-interpolation-filters', 'sRGB');

      const feImg = document.createElementNS(SVG_NS, 'feImage');
      feImg.setAttribute('result', 'disp');
      feImg.setAttribute('x', '0');
      feImg.setAttribute('y', '0');
      feImg.setAttribute('preserveAspectRatio', 'none');
      f.appendChild(feImg);

      // RGB dispersion channels with strict Alpha=1 conservation (0 0 0 1 0)
      const mats = [
        { ch: 'R', s: scales[0], m: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', out: 'rCh' },
        { ch: 'G', s: scales[1], m: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', out: 'gCh' },
        { ch: 'B', s: scales[2], m: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0', out: 'bCh' }
      ];
      mats.forEach((it) => {
        const disp = document.createElementNS(SVG_NS, 'feDisplacementMap');
        disp.setAttribute('in', 'SourceGraphic');
        disp.setAttribute('in2', 'disp');
        disp.setAttribute('scale', String(it.s));
        disp.setAttribute('xChannelSelector', 'R');
        disp.setAttribute('yChannelSelector', 'G');
        disp.setAttribute('result', 'd' + it.ch);
        f.appendChild(disp);

        const cm = document.createElementNS(SVG_NS, 'feColorMatrix');
        cm.setAttribute('in', 'd' + it.ch);
        cm.setAttribute('type', 'matrix');
        cm.setAttribute('values', it.m);
        cm.setAttribute('result', it.out);
        f.appendChild(cm);
      });

      const rg = document.createElementNS(SVG_NS, 'feComposite');
      rg.setAttribute('in', 'rCh'); rg.setAttribute('in2', 'gCh');
      rg.setAttribute('operator', 'arithmetic');
      rg.setAttribute('k1', '0'); rg.setAttribute('k2', '1'); rg.setAttribute('k3', '1'); rg.setAttribute('k4', '0');
      rg.setAttribute('result', 'rg');
      f.appendChild(rg);

      const rgb = document.createElementNS(SVG_NS, 'feComposite');
      rgb.setAttribute('in', 'rg'); rgb.setAttribute('in2', 'bCh');
      rgb.setAttribute('operator', 'arithmetic');
      rgb.setAttribute('k1', '0'); rgb.setAttribute('k2', '1'); rgb.setAttribute('k3', '1'); rgb.setAttribute('k4', '0');
      f.appendChild(rgb);

      this.defsEl.appendChild(f);
      return { filter: f, feImg };
    }

    register(el, cfg) {
      if (!el) return;
      if (this.records.has(el)) { this.syncOne(el); return; }
      const merged = Object.assign({}, DEFAULT_CFG, cfg || {});
      const id = 'wg-' + (++uid);
      const { filter, feImg } = this._createFilter(id, merged.scales);
      el.dataset.glassId = id;
      this.records.set(el, { id, filter, feImg, cfg: merged, lastKey: '' });
      this.ro.observe(el);
      this.syncOne(el);
    }

    unregister(el) {
      const rec = this.records.get(el);
      if (!rec) return;
      this.ro.unobserve(el);
      if (rec.filter && rec.filter.parentNode) rec.filter.parentNode.removeChild(rec.filter);
      delete el.dataset.glassId;
      el.style.removeProperty('--glass-filter');
      this.records.delete(el);
    }

    setMode(mode) {
      const next = mode === 'lens' ? 'lens' : 'crystal';
      if (this.mode === next) return;
      this.mode = next;
      for (const el of this.records.keys()) {
        this.records.get(el).lastKey = '';
        this.syncOne(el);
      }
    }

    syncAll() {
      for (const el of this.records.keys()) this.syncOne(el);
    }

    syncOne(el) {
      const rec = this.records.get(el);
      if (!rec) return;
      const W = Math.round(el.offsetWidth);
      const H = Math.round(el.offsetHeight);
      if (W < 8 || H < 8) return;

      const cs = getComputedStyle(el);
      const R = Math.min(Math.round(parseFloat(cs.borderTopLeftRadius) || 16), Math.floor(Math.min(W, H) / 2));
      const B = Math.min(rec.cfg.bevel, Math.max(6, Math.floor(Math.min(W, H) * 0.42)));
      const key = `${this.mode}-${W}x${H}x${R}x${B}`;
      if (rec.lastKey === key) return;
      rec.lastKey = key;

      rec.filter.setAttribute('width', String(W));
      rec.filter.setAttribute('height', String(H));
      rec.feImg.setAttribute('width', String(W));
      rec.feImg.setAttribute('height', String(H));
      rec.feImg.setAttribute('href', buildDispMap(this.mode, W, H, R, B));

      const blur = this.mode === 'lens' ? rec.cfg.lensBlur : rec.cfg.crystalBlur;
      const sat = this.mode === 'lens' ? 1.44 : rec.cfg.sat;
      const bright = this.mode === 'lens' ? 1.06 : rec.cfg.bright;
      el.style.setProperty('--glass-filter', `url(#${rec.id}) blur(${blur}px) saturate(${sat}) brightness(${bright})`);
    }
  }

  global.WearEarsGlassEngine = WearEarsGlassEngine;
})(window);
