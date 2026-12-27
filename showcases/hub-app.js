/**
 * 参考UI 总览展厅主控脚本 (index.html)
 * 复用 design-system 统一引擎：Backdrop / Bubbles / OpticalLight / Soundwave / GlassEngine / LightSensor
 */
(function (global) {
  'use strict';

  const PRESET_ORDER = ['crystal', 'soundwave', 'deepsea', 'lens'];
  const THEME_ORDER = ['light', 'dark'];

  const PRESET_META = {
    crystal: { name: '偏光 · 晶体棱镜色散', engine: '纯水晶', blur: '2.2px' },
    soundwave: { name: '声浪 · 实时律动湍流', engine: '纯水晶', blur: '2.2px' },
    deepsea: { name: '蔚蓝 · 海洋体积光束', engine: '纯水晶', blur: '2.2px' },
    lens: { name: '透镜 · 厚壁磨砂凸镜', engine: '凸透镜', blur: '14.0px' }
  };

  const state = {
    preset: 'crystal',
    theme: 'light',
    simGyro: false,
    reduceMotion: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    reduceTransparency: false
  };

  const body = document.body;
  const bgCanvas = document.getElementById('hub-bg-canvas');
  const bgCtx = bgCanvas.getContext('2d');
  const waveCanvas = document.getElementById('hub-wave-canvas');
  const prismAnchor = document.getElementById('hub-prism-anchor');
  const presetLens = document.getElementById('hub-preset-lens');
  const themeLens = document.getElementById('hub-theme-lens');

  const glassEngine = new global.WearEarsGlassEngine(document.getElementById('wearears-filter-defs'));
  const bubbles = new global.WearEarsBubbleSystem(window.innerWidth, window.innerHeight);
  const lightEngine = new global.WearEarsOpticalLight();
  const soundwave = new global.WearEarsSoundwave(waveCanvas);
  const lightSensor = new global.WearEarsLightSensor(body, window, () => state.reduceMotion);

  let cw = window.innerWidth;
  let ch = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resizeCanvas() {
    cw = Math.max(300, window.innerWidth);
    ch = Math.max(400, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    bgCanvas.width = Math.round(cw * dpr);
    bgCanvas.height = Math.round(ch * dpr);
    bubbles.resize(cw, ch);
    soundwave.resize();
    glassEngine.syncAll();
    updateFilterReadout();
  }

  function updateFilterReadout() {
    const out = document.getElementById('hub-filter-readout');
    if (!out || !prismAnchor) return;
    if (state.reduceTransparency) {
      out.textContent = '纯色回退';
      return;
    }
    const w = Math.round(prismAnchor.offsetWidth);
    const h = Math.round(prismAnchor.offsetHeight);
    out.textContent = `SVG ${w}×${h}`;
  }

  function glideLens(lensEl, idx) {
    if (!lensEl) return;
    lensEl.style.setProperty('--active-idx', String(idx));
    if (!state.reduceMotion && !state.reduceTransparency) {
      lensEl.classList.add('is-gliding');
      clearTimeout(lensEl._glideTimer);
      lensEl._glideTimer = setTimeout(() => lensEl.classList.remove('is-gliding'), 360);
    }
  }

  function syncUI() {
    body.dataset.preset = state.preset;
    body.dataset.theme = state.theme;
    body.classList.toggle('reduce-motion', state.reduceMotion);
    body.classList.toggle('reduce-transparency', state.reduceTransparency);

    glassEngine.setMode(state.preset);

    const pIdx = PRESET_ORDER.indexOf(state.preset);
    const tIdx = THEME_ORDER.indexOf(state.theme);
    glideLens(presetLens, Math.max(0, pIdx));
    glideLens(themeLens, Math.max(0, tIdx));

    document.querySelectorAll('[data-preset]').forEach((btn) => {
      const active = btn.dataset.preset === state.preset;
      btn.classList.toggle('is-active', active);
      if (btn.getAttribute('role') === 'radio') btn.setAttribute('aria-checked', String(active));
    });

    document.querySelectorAll('[data-theme]').forEach((btn) => {
      const active = btn.dataset.theme === state.theme;
      btn.classList.toggle('is-active', active);
      if (btn.getAttribute('role') === 'radio') btn.setAttribute('aria-checked', String(active));
    });

    const meta = PRESET_META[state.preset] || PRESET_META.crystal;
    document.getElementById('hub-preset-name').textContent = meta.name;
    document.getElementById('hub-engine-mode').textContent = state.reduceTransparency ? '纯色描边' : meta.engine;
    document.getElementById('hub-blur-val').textContent = state.reduceTransparency ? '0px' : meta.blur;

    const btnGyro = document.getElementById('hub-btn-gyro');
    const btnMotion = document.getElementById('hub-btn-motion');
    const btnAlpha = document.getElementById('hub-btn-alpha');
    btnGyro.classList.toggle('is-active', state.simGyro);
    btnGyro.setAttribute('aria-pressed', String(state.simGyro));
    btnMotion.classList.toggle('is-active', state.reduceMotion);
    btnMotion.setAttribute('aria-pressed', String(state.reduceMotion));
    btnAlpha.classList.toggle('is-active', state.reduceTransparency);
    btnAlpha.setAttribute('aria-pressed', String(state.reduceTransparency));

    soundwave.resize();
    updateFilterReadout();
    renderFrame(state.reduceMotion);
  }

  function getPrismHit() {
    if (!prismAnchor) return { hitX: cw * 0.62, hitY: ch * 0.28 };
    const r = prismAnchor.getBoundingClientRect();
    return {
      hitX: Math.max(80, Math.min(cw - 40, r.left + r.width * 0.24)),
      hitY: Math.max(80, Math.min(ch - 80, r.top + r.height * 0.36))
    };
  }

  function renderFrame(still) {
    const isDark = state.theme === 'dark';
    const list = still ? bubbles.getStillSnapshot() : bubbles.bubbles;
    const activeBubbles = list.filter((b) => !b.dying);
    const t = still ? 0 : bubbles.elapsed;

    bgCtx.save();
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    global.WearEarsBackdrop.renderBackdrop(bgCtx, cw, ch, { isDark, theme: state.preset, t });
    bubbles.render(bgCtx, { isDark, theme: state.preset, list });

    if (state.preset === 'crystal') {
      const { hitX, hitY } = getPrismHit();
      lightEngine.renderPrismSunbeam(bgCtx, cw, ch, { isDark, t, bubbles: activeBubbles, hitX, hitY });
    } else if (state.preset === 'deepsea') {
      lightEngine.renderOceanSunShafts(bgCtx, cw, ch, { isDark, t, bubbles: activeBubbles });
    }
    bgCtx.restore();

    if (state.preset === 'soundwave') {
      soundwave.draw(isDark, true);
    }

    const angleStr = body.style.getPropertyValue('--light-angle') || '135deg';
    const angleEl = document.getElementById('hub-angle-val');
    if (angleEl) angleEl.textContent = `${Math.round(parseFloat(angleStr) || 135)}°`;
  }

  // Register all glass surfaces with 1:1 SVG refraction engine
  document.querySelectorAll('.glass').forEach((el) => {
    const isPill = el.classList.contains('glass-pill');
    glassEngine.register(el, {
      bevel: isPill ? 12 : 16,
      crystalBlur: 2.2,
      lensBlur: 14.0,
      sat: 1.54,
      bright: 1.04,
      scales: isPill ? [20, 14, 8] : [26, 18, 10]
    });
  });

  // Event bindings
  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.preset = btn.dataset.preset;
      syncUI();
    });
  });

  document.querySelectorAll('[data-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.theme = btn.dataset.theme;
      syncUI();
    });
  });

  document.getElementById('hub-btn-gyro').addEventListener('click', () => {
    state.simGyro = !state.simGyro;
    lightSensor.setSimulatedTilt(state.simGyro);
    syncUI();
  });

  document.getElementById('hub-btn-motion').addEventListener('click', () => {
    state.reduceMotion = !state.reduceMotion;
    syncUI();
  });

  document.getElementById('hub-btn-alpha').addEventListener('click', () => {
    state.reduceTransparency = !state.reduceTransparency;
    syncUI();
  });

  document.addEventListener('pointerdown', (e) => {
    if (state.reduceMotion) return;
    if (e.target.closest('button, a, input')) return;
    bubbles.popNear(e.clientX, e.clientY);
  });

  window.addEventListener('resize', resizeCanvas);

  // Public inspection hooks
  global.__REF_HUB__ = {
    state,
    glassEngine,
    bubbles,
    setPreset(p) { if (PRESET_META[p]) { state.preset = p; syncUI(); } },
    setTheme(t) { if (THEME_ORDER.includes(t)) { state.theme = t; syncUI(); } },
    fastForward(seconds) {
      const steps = Math.max(1, Math.round(seconds / 0.025));
      for (let i = 0; i < steps; i++) {
        lightSensor.step(0.025);
        bubbles.step(0.025, { theme: state.preset, isDark: state.theme === 'dark', audioMode: 'anc', volume: 72, connected: true });
        if (state.preset === 'soundwave') {
          soundwave.step(0.025, { isDark: state.theme === 'dark', audioMode: 'anc', volume: 72, connected: true }, i === steps - 1);
        }
      }
      renderFrame(false);
    }
  };

  let lastTs = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    if (!state.reduceMotion) {
      lightSensor.step(dt);
      bubbles.step(dt, { theme: state.preset, isDark: state.theme === 'dark', audioMode: 'anc', volume: 72, connected: true });
      if (state.preset === 'soundwave') {
        soundwave.step(dt, { isDark: state.theme === 'dark', audioMode: 'anc', volume: 72, connected: true }, false);
      }
      renderFrame(false);
    }
    requestAnimationFrame(tick);
  }

  resizeCanvas();
  syncUI();
  requestAnimationFrame(tick);
})(window);
