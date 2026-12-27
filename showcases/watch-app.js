/**
 * 圆表与2×2微件参考页控制器 (showcases/watch-and-widget.html)
 * 全部复用 ../design-system/ 统一引擎：
 *   - Wear OS圆表16%上下安全区与2*sqrt(r^2-d^2)弦长约束
 *   - 赤道黄金降噪胶囊 + 0.00px左沿零缝水滴音量滑块
 *   - 表冠滚动实时高光光角联动
 *   - 2×2微件四象限防空圈交互与3点等待态 / 超时回退
 */
(function (global) {
  'use strict';

  const PRESET_ORDER = ['crystal', 'soundwave', 'deepsea', 'lens'];
  const THEME_ORDER = ['light', 'dark'];
  const MODE_ORDER = ['off', 'transparency', 'anc'];

  const PRESET_NAMES = {
    crystal: '偏光',
    soundwave: '声浪',
    deepsea: '蔚蓝',
    lens: '透镜'
  };

  const MODE_META = {
    anc: {
      label: '降噪',
      cls: '',
      svg: '<path d="M4 12v0M8 8v8M12 5v14M16 8v8M20 12v0"/>'
    },
    transparency: {
      label: '通透',
      cls: 'is-trans',
      svg: '<circle cx="12" cy="12" r="2.2"/><path d="M8 8a5.6 5.6 0 0 0 0 8M16 8a5.6 5.6 0 0 1 0 8"/>'
    },
    off: {
      label: '普通',
      cls: 'is-off',
      svg: '<circle cx="12" cy="12" r="8"/><path d="M6.4 6.4l11.2 11.2"/>'
    }
  };

  const state = {
    preset: 'lens',
    theme: 'dark',
    connected: true,
    mode: 'anc',
    volume: 72,
    volLocked: false,
    spatialOn: true,
    spatialScene: 'wide',
    slot4Kind: 'case',
    showGuides: false,
    simGyro: false,
    reduceMotion: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    reduceTransparency: false,
    widgetPending: false,
    tilePendingMode: null,
    crownAngle: 135
  };

  const body = document.body;
  const defsEl = document.getElementById('wearears-filter-defs');
  const glassEngine = new global.WearEarsGlassEngine(defsEl);
  glassEngine.setMode(state.preset);

  const toastEl = document.getElementById('w-page-toast');
  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-open');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-open'), 1900);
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

  function ringColor(pct) {
    if (pct < 0) return 'var(--bar-track)';
    if (pct <= 20) return 'var(--danger)';
    if (pct <= 45) return 'var(--amber)';
    return 'var(--green-track)';
  }

  function renderRingSVG(size, stroke, pct) {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const clamped = pct < 0 ? 0 : Math.max(0, Math.min(100, pct));
    const dash = (c * clamped) / 100;
    return `
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--bar-track)" stroke-width="${stroke}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${ringColor(pct)}" stroke-width="${stroke}"
        stroke-linecap="round" stroke-dasharray="${dash.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    `;
  }

  function fmtPct(val) {
    if (val === null || val === undefined || val < 0) {
      return '<span class="w7-bcard-num">—</span>';
    }
    return `<span class="w7-bcard-num tabular-nums">${val}<span class="w7-bcard-pct">%</span></span>`;
  }

  function arcSvg(gradId, initRot) {
    return `
      <svg class="w-arc-svg" viewBox="0 0 270 270" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#38bdf8"/>
            <stop offset="50%" stop-color="#e0f7ff"/>
            <stop offset="100%" stop-color="#3b82f6"/>
          </linearGradient>
        </defs>
        <path d="M 248 75 A 131 131 0 0 1 248 195" fill="none" stroke="rgba(148,188,228,0.22)" stroke-width="5" stroke-linecap="round"/>
        <path data-ref="arc-thumb" d="M 256 96 A 131 131 0 0 1 265 136" fill="none" stroke="url(#${gradId})" stroke-width="5.2" stroke-linecap="round" transform="rotate(${initRot} 135 135)"/>
      </svg>
    `;
  }

  function guidesSvg() {
    // 16% of 276 = 44.16px top/bottom safe band; equator chord line at y=138
    return `
      <svg class="w-guide-svg" viewBox="0 0 276 276" aria-hidden="true">
        <rect x="0" y="0" width="276" height="44" fill="rgba(239,68,68,0.16)"/>
        <rect x="0" y="232" width="276" height="44" fill="rgba(239,68,68,0.16)"/>
        <line x1="20" y1="44" x2="256" y2="44" stroke="#f87171" stroke-width="1.2" stroke-dasharray="4 3"/>
        <line x1="20" y1="232" x2="256" y2="232" stroke="#f87171" stroke-width="1.2" stroke-dasharray="4 3"/>
        <line x1="12" y1="138" x2="264" y2="138" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="3 3"/>
        <text x="138" y="36" text-anchor="middle" fill="#f87171" font-size="9.5" font-weight="700">顶部16%安全区</text>
        <text x="138" y="248" text-anchor="middle" fill="#f87171" font-size="9.5" font-weight="700">底部16%安全区</text>
        <text x="138" y="132" text-anchor="middle" fill="#38bdf8" font-size="9" font-weight="700">赤道最大弦长 2√(r²-d²)</text>
      </svg>
    `;
  }

  /* ========================================================================
     三只圆表实例（主控 / 磁贴 / 设置）
     ======================================================================== */
  const watchInstances = [];
  let mainWatch = null;

  function buildMainWatchMarkup() {
    return `
      <button type="button" class="glass glass-pill w7-status-pill" data-action="status">
        <span class="w7-dot" data-ref="st-dot"></span>
        <span data-ref="st-txt">已连接 · 降噪</span>
      </button>
      <div class="w7-sub" data-ref="st-sub">QCY MeloBuds Pro</div>
      <button type="button" class="w7-reconnect-btn" data-action="reconnect">重新连接</button>

      <div class="w7-wave-wrap" aria-hidden="true"><canvas class="w7-wave-canvas" data-ref="wave"></canvas></div>

      <!-- 赤道黄金降噪胶囊（置于首屏赤道最宽安全带） -->
      <div class="glass glass-pill w7-equator-mode" aria-label="圆表赤道聆听模式">
        <div class="lg-seg-well" style="--seg-count:3" role="radiogroup">
          <div class="lg-seg-lens" data-ref="w-mode-lens" aria-hidden="true"></div>
          <button type="button" class="lg-seg-btn" role="radio" aria-checked="false" data-w-mode="off">
            <svg class="svg-ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M6.4 6.4l11.2 11.2"/></svg>
            <span>普通</span>
          </button>
          <button type="button" class="lg-seg-btn" role="radio" aria-checked="false" data-w-mode="transparency">
            <svg class="svg-ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="2.1"/><path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6"/></svg>
            <span>通透</span>
          </button>
          <button type="button" class="lg-seg-btn is-active" role="radio" aria-checked="true" data-w-mode="anc">
            <svg class="svg-ic" viewBox="0 0 24 24"><path d="M4 12v0M8 8v8M12 5v14M16 8v8M20 12v0"/></svg>
            <span>降噪</span>
          </button>
        </div>
      </div>

      <!-- 2+1 镜像条状电量卡 -->
      <section class="w7-batt-section" aria-label="耳机电量">
        <div class="w7-bento-top">
          <div class="glass w7-bcard" data-ref="batt-l-card">
            <span class="w7-bcard-lbl">左耳</span>
            <div data-ref="batt-l-num">${fmtPct(86)}</div>
            <div class="w7-hbar-track"><div class="w7-hbar-fill" data-ref="batt-l-bar" style="width:86%"></div></div>
          </div>
          <div class="glass w7-bcard is-right" data-ref="batt-r-card">
            <span class="w7-bcard-lbl">右耳</span>
            <div data-ref="batt-r-num">${fmtPct(92)}</div>
            <div class="w7-hbar-track"><div class="w7-hbar-fill" data-ref="batt-r-bar" style="width:92%"></div></div>
          </div>
        </div>
        <div class="glass w7-bcard-wide">
          <div class="w7-bcard-wide-head">
            <span class="w7-bcard-lbl">
              充电盒
              <svg class="w7-bcard-bolt" data-ref="batt-c-bolt" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/></svg>
            </span>
            <div data-ref="batt-c-num">${fmtPct(64)}</div>
          </div>
          <div class="w7-hbar-track"><div class="w7-hbar-fill" data-ref="batt-c-bar" style="width:64%"></div></div>
        </div>
      </section>

      <!-- 带锁0.00px零缝水滴音量卡 -->
      <section class="glass w7-card" aria-label="圆表音量控制">
        <div class="w7-card-head">
          <span class="w7-card-title">媒体音量</span>
          <span class="w7-card-val tabular-nums" data-ref="vol-txt">72%</span>
        </div>
        <div class="w7-vol-row">
          <div class="lg-vol-slider" data-ref="vol-slider" role="slider" tabindex="0" aria-label="圆表媒体音量" aria-valuemin="0" aria-valuemax="100" aria-valuenow="72" style="--ratio:0.72">
            <div class="lg-vol-track"><div class="lg-vol-fill"></div></div>
            <div class="lg-vol-droplet"></div>
          </div>
          <button type="button" class="w7-lock-btn" data-action="vol-lock" data-ref="lock-btn" aria-label="切换音量锁">
            <svg class="svg-ic" data-ref="lock-ic" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 7.6-1.6"/></svg>
          </button>
        </div>
      </section>

      <!-- 空间音频 -->
      <section class="glass w7-card" aria-label="手表空间音频">
        <div class="w7-card-head">
          <span class="w7-card-title">手表空间音频</span>
          <input type="checkbox" switch class="ios-switch" data-ref="spatial-sw" checked aria-label="手表空间音频开关"/>
        </div>
        <div class="w7-grid-2">
          <button type="button" class="w7-opt-btn is-active" data-scene="wide">自然宽阔</button>
          <button type="button" class="w7-opt-btn" data-scene="cinema">影院</button>
        </div>
      </section>
    `;
  }

  function buildTileWatchMarkup() {
    return `
      <div class="tile-stage">
        <div>
          <div class="tile-title">WearEars</div>
          <div class="tile-sub" data-ref="tile-sub">QCY MeloBuds Pro · 降噪</div>
        </div>

        <div class="tile-rings" data-ref="tile-rings"></div>

        <div class="glass tile-mode-row" role="group" aria-label="表端磁贴快切">
          <button type="button" class="tile-mode-btn" data-tile-mode="off">
            <span class="tile-btn-label">普通</span>
          </button>
          <button type="button" class="tile-mode-btn" data-tile-mode="transparency">
            <span class="tile-btn-label">通透</span>
          </button>
          <button type="button" class="tile-mode-btn is-active" data-tile-mode="anc">
            <span class="tile-btn-label">降噪</span>
          </button>
        </div>

        <button type="button" class="tile-open-pill" data-action="tile-open">打开表端主控</button>
      </div>
    `;
  }

  function buildSettingsWatchMarkup() {
    return `
      <div style="font-size:15px;font-weight:700;color:var(--ink-1)">表端设置</div>
      <section class="glass w7-card" aria-label="外观设置">
        <span class="w7-card-title">浅海 / 深海</span>
        <div class="w7-grid-2">
          <button type="button" class="w7-opt-btn" data-pick-theme="light">浅海</button>
          <button type="button" class="w7-opt-btn is-active" data-pick-theme="dark">深海</button>
        </div>
      </section>
      <section class="glass w7-card" aria-label="界面风格">
        <span class="w7-card-title">液态玻璃四材质</span>
        <div class="w7-grid-2">
          <button type="button" class="w7-opt-btn" data-pick-preset="crystal">偏光</button>
          <button type="button" class="w7-opt-btn" data-pick-preset="soundwave">声浪</button>
          <button type="button" class="w7-opt-btn" data-pick-preset="deepsea">蔚蓝</button>
          <button type="button" class="w7-opt-btn is-active" data-pick-preset="lens">透镜</button>
        </div>
        <span class="w7-legacy-tag">保留经典皮肤（已去“新”字）</span>
        <div class="w7-grid-2">
          <button type="button" class="w7-opt-btn" data-legacy="至上">至上</button>
          <button type="button" class="w7-opt-btn" data-legacy="极简">极简</button>
          <button type="button" class="w7-opt-btn" data-legacy="经典">经典</button>
          <button type="button" class="w7-opt-btn" data-legacy="液位">液位</button>
        </div>
      </section>
    `;
  }

  function createWatchInstance(bezelEl, idx) {
    const view = bezelEl.dataset.view;
    const isTile = view === 'tile';
    const root = document.createElement('div');
    root.className = 'watch-root';
    root.dataset.theme = state.theme;
    root.dataset.preset = state.preset;
    if (isTile) root.dataset.tier = 'legacy'; // 磁贴静态省电档，零实时模糊

    root.innerHTML = `
      <canvas class="bg-canvas" aria-hidden="true"></canvas>
      ${isTile ? '' : arcSvg('w-arc-' + idx, view === 'settings' ? 4 : -14)}
      ${view === 'main' ? guidesSvg() : ''}
      ${isTile ? buildTileWatchMarkup() : `<div class="w-scroll" data-ref="scroll">${view === 'main' ? buildMainWatchMarkup() : buildSettingsWatchMarkup()}</div>`}
    `;
    bezelEl.appendChild(root);

    const q = (s) => root.querySelector(s);
    const qa = (s) => Array.from(root.querySelectorAll(s));
    const ref = (n) => root.querySelector(`[data-ref="${n}"]`);

    const bgCanvas = q('.bg-canvas');
    const bgCtx = bgCanvas.getContext('2d');
    const scrollEl = ref('scroll');
    const arcThumb = ref('arc-thumb');
    const bubbles = new global.WearEarsBubbleSystem(276, 276);
    const lightEngine = new global.WearEarsOpticalLight();
    const soundwave = ref('wave') ? new global.WearEarsSoundwave(ref('wave')) : null;
    const lightSensor = isTile ? null : new global.WearEarsLightSensor(root, scrollEl, () => state.reduceMotion);

    let cw = 276, ch = 276, dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      const r = root.getBoundingClientRect();
      if (r.width >= 10 && r.height >= 10) {
        cw = r.width;
        ch = r.height;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        bgCanvas.width = Math.round(cw * dpr);
        bgCanvas.height = Math.round(ch * dpr);
        bubbles.resize(cw, ch);
      }
      if (soundwave) soundwave.resize();
    }

    function syncScrollAndCrownLight() {
      if (!scrollEl || !arcThumb) return;
      const maxS = Math.max(1, scrollEl.scrollHeight - scrollEl.clientHeight);
      const ratio = scrollEl.scrollTop / maxS;
      arcThumb.setAttribute('transform', `rotate(${(-14 + ratio * 38).toFixed(1)} 135 135)`);
      if (view === 'main') {
        const crownSlider = document.getElementById('crown-range');
        if (crownSlider) crownSlider.value = String(Math.round(ratio * 100));
        // 表冠滚动直接联动光角偏置
        const deg = Math.round(122 + ratio * 48);
        state.crownAngle = deg;
        root.style.setProperty('--light-angle', `${deg}deg`);
        root.style.setProperty('--conic-angle', `${Math.round(18 + ratio * 76)}deg`);
        const out = document.getElementById('crown-angle-out');
        if (out) out.textContent = `光角 ${deg}°`;
      }
    }

    if (scrollEl) {
      scrollEl.addEventListener('scroll', syncScrollAndCrownLight, { passive: true });
    }

    // 主控表音量零缝滑块交互
    const volSlider = ref('vol-slider');
    if (volSlider) {
      const setVolFromX = (cx) => {
        if (state.volLocked || !state.connected) return;
        const r = volSlider.getBoundingClientRect();
        const thumbW = 32;
        const ratio = Math.max(0, Math.min(1, (cx - r.left - thumbW / 2) / Math.max(1, r.width - thumbW)));
        state.volume = Math.round(ratio * 100);
        syncAllViews();
      };
      volSlider.addEventListener('pointerdown', (e) => {
        if (state.volLocked) { showToast('音量已锁，点击右侧解锁'); return; }
        volSlider.setPointerCapture(e.pointerId);
        volSlider.classList.add('is-dragging');
        volSlider._drag = true;
        setVolFromX(e.clientX);
      });
      volSlider.addEventListener('pointermove', (e) => { if (volSlider._drag) setVolFromX(e.clientX); });
      const endV = () => { volSlider._drag = false; volSlider.classList.remove('is-dragging'); };
      volSlider.addEventListener('pointerup', endV);
      volSlider.addEventListener('pointercancel', endV);
      volSlider.addEventListener('keydown', (e) => {
        if (state.volLocked || !state.connected) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); state.volume = Math.min(100, state.volume + 5); syncAllViews(); }
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); state.volume = Math.max(0, state.volume - 5); syncAllViews(); }
      });
    }

    // 点击表内交互
    root.addEventListener('click', (e) => {
      const wm = e.target.closest('[data-w-mode]');
      if (wm) {
        if (!state.connected) { showToast('设备已断开，请先重新连接'); return; }
        state.mode = wm.dataset.wMode;
        syncAllViews();
        return;
      }
      const tm = e.target.closest('[data-tile-mode]');
      if (tm) {
        if (!state.connected) { showToast('设备已断开，请先重新连接'); return; }
        const targetMode = tm.dataset.tileMode;
        state.tilePendingMode = targetMode;
        syncAllViews();
        setTimeout(() => {
          state.tilePendingMode = null;
          state.mode = targetMode;
          syncAllViews();
          showToast(`磁贴已切换至「${MODE_META[targetMode].label}」`);
        }, 360);
        return;
      }
      const sc = e.target.closest('[data-scene]');
      if (sc) { state.spatialScene = sc.dataset.scene; syncAllViews(); return; }
      const pt = e.target.closest('[data-pick-theme]');
      if (pt) { state.theme = pt.dataset.pickTheme; syncAllViews(); return; }
      const pp = e.target.closest('[data-pick-preset]');
      if (pp) { state.preset = pp.dataset.pickPreset; syncAllViews(); return; }
      const lg = e.target.closest('[data-legacy]');
      if (lg) { showToast(`保留经典皮肤「${lg.dataset.legacy}」`); return; }

      const act = e.target.closest('[data-action]');
      if (!act) return;
      const a = act.dataset.action;
      if (a === 'reconnect') {
        state.connected = true;
        syncAllViews();
        showToast('已重新连接 QCY MeloBuds Pro');
      } else if (a === 'vol-lock') {
        state.volLocked = !state.volLocked;
        syncAllViews();
        showToast(state.volLocked ? '圆表音量已防误触锁定' : '圆表音量已解锁');
      } else if (a === 'tile-open') {
        showToast('已跳转至圆表主控页');
      }
    });

    // 注册主控与设置圆表内玻璃节点（磁贴保持静态省电，不注册SVG置换）
    if (!isTile) {
      qa('.glass').forEach((el) => {
        glassEngine.register(el, {
          bevel: 13, crystalBlur: 2.0, lensBlur: 13.0, sat: 1.54, bright: 1.05, scales: [22, 14, 8]
        });
      });
    }

    function syncState() {
      root.dataset.theme = state.theme;
      root.dataset.preset = state.preset;
      root.classList.toggle('is-offline', !state.connected);
      root.classList.toggle('reduce-transparency', state.reduceTransparency);

      if (view === 'main') {
        const lbl = MODE_META[state.mode].label;
        ref('st-dot').classList.toggle('is-off', !state.connected);
        ref('st-txt').textContent = state.connected ? `已连接 · ${lbl}` : '没找到耳机';
        ref('st-sub').textContent = state.connected ? 'QCY MeloBuds Pro' : '请连接已配对耳机后重试';

        const vals = state.connected ? [86, 92, 64] : [-1, -1, -1];
        ref('batt-l-num').innerHTML = fmtPct(vals[0]);
        ref('batt-r-num').innerHTML = fmtPct(vals[1]);
        ref('batt-c-num').innerHTML = fmtPct(vals[2]);
        ref('batt-l-bar').style.width = `${Math.max(0, vals[0])}%`;
        ref('batt-r-bar').style.width = `${Math.max(0, vals[1])}%`;
        ref('batt-c-bar').style.width = `${Math.max(0, vals[2])}%`;
        ref('batt-c-bolt').style.display = state.connected ? 'inline-block' : 'none';

        const mIdx = MODE_ORDER.indexOf(state.mode);
        glideLens(ref('w-mode-lens'), Math.max(0, mIdx));
        qa('[data-w-mode]').forEach((b) => {
          const active = b.dataset.wMode === state.mode;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-checked', String(active));
        });

        const v = state.connected ? state.volume : 0;
        const vs = ref('vol-slider');
        vs.style.setProperty('--ratio', (v / 100).toFixed(4));
        vs.setAttribute('aria-valuenow', String(v));
        vs.classList.toggle('is-locked', state.volLocked || !state.connected);
        ref('vol-txt').textContent = state.volLocked ? `${v}% · 锁` : `${v}%`;
        ref('lock-btn').classList.toggle('is-locked', state.volLocked);
        ref('lock-ic').innerHTML = state.volLocked
          ? '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
          : '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 7.6-1.6"/>';

        qa('[data-scene]').forEach((b) => b.classList.toggle('is-active', b.dataset.scene === state.spatialScene));
      } else if (view === 'tile') {
        const lbl = MODE_META[state.mode].label;
        ref('tile-sub').textContent = state.connected ? `QCY MeloBuds Pro · ${lbl}` : '未连接 · 点此重试';
        const items = state.connected
          ? [{ lbl: '左耳', pct: 86 }, { lbl: '右耳', pct: 92 }, { lbl: '充电盒', pct: 64 }]
          : [{ lbl: '左耳', pct: -1 }, { lbl: '右耳', pct: -1 }, { lbl: '充电盒', pct: -1 }];
        ref('tile-rings').innerHTML = items.map((it) => `
          <div class="tile-ring-item">
            <svg class="tile-ring-svg" viewBox="0 0 50 50">
              ${renderRingSVG(50, 4.5, it.pct)}
              <text x="25" y="28.5" text-anchor="middle" fill="var(--ink-1)" font-size="11" font-weight="700">${it.pct < 0 ? '—' : it.pct + '%'}</text>
            </svg>
            <span class="tile-ring-lbl">${it.lbl}</span>
          </div>
        `).join('');

        qa('[data-tile-mode]').forEach((b) => {
          const m = b.dataset.tileMode;
          const isPending = state.tilePendingMode === m;
          const active = !state.tilePendingMode && m === state.mode;
          b.classList.toggle('is-active', active || isPending);
          b.innerHTML = isPending
            ? '<span class="lg-dots" aria-label="等待回执"><span></span><span></span><span></span></span>'
            : `<span class="tile-btn-label">${MODE_META[m].label}</span>`;
        });
      } else if (view === 'settings') {
        qa('[data-pick-theme]').forEach((b) => b.classList.toggle('is-active', b.dataset.pickTheme === state.theme));
        qa('[data-pick-preset]').forEach((b) => b.classList.toggle('is-active', b.dataset.pickPreset === state.preset));
      }
    }

    function render(still) {
      const isDark = state.theme === 'dark';
      const list = (still || isTile) ? bubbles.getStillSnapshot() : bubbles.bubbles;
      const activeList = list.filter((b) => !b.dying);
      const t = (still || isTile) ? 0 : bubbles.elapsed;

      bgCtx.save();
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      global.WearEarsBackdrop.renderBackdrop(bgCtx, cw, ch, { isDark, theme: state.preset, t });
      if (isTile) bgCtx.globalAlpha = 0.42;
      bubbles.render(bgCtx, { isDark, theme: state.preset, list });
      bgCtx.globalAlpha = 1;

      if (state.preset === 'crystal') {
        lightEngine.renderPrismSunbeam(bgCtx, cw, ch, { isDark, t, bubbles: activeList, hitX: cw * 0.28, hitY: ch * 0.40 });
      } else if (state.preset === 'deepsea') {
        lightEngine.renderOceanSunShafts(bgCtx, cw, ch, { isDark, t, bubbles: activeList });
      }
      bgCtx.restore();

      if (soundwave && state.preset === 'soundwave') {
        soundwave.draw(isDark, state.connected);
      }
    }

    function step(dt) {
      if (isTile) return; // 磁贴静态绘制，零后台动画循环
      if (lightSensor) lightSensor.step(dt);
      bubbles.step(dt, { theme: state.preset, isDark: state.theme === 'dark', audioMode: state.mode, volume: state.volume, connected: state.connected });
      if (soundwave && state.preset === 'soundwave') {
        soundwave.step(dt, { isDark: state.theme === 'dark', audioMode: state.mode, volume: state.volume, connected: state.connected }, false);
      }
      render(false);
    }

    const inst = { root, view, scrollEl, lightSensor, resize, syncState, render, step, syncScrollAndCrownLight };
    watchInstances.push(inst);
    if (view === 'main') mainWatch = inst;
    return inst;
  }

  /* ========================================================================
     安卓 2×2 桌面微件控制器
     ======================================================================== */
  function renderWidget() {
    const watchPct = 84;
    const budsPct = state.connected ? 86 : -1;
    document.getElementById('svg-ring-watch').innerHTML = renderRingSVG(66, 5.2, watchPct);
    document.getElementById('svg-ring-buds').innerHTML = renderRingSVG(66, 5.2, budsPct);
    document.getElementById('wslot-buds-val').textContent = state.connected ? '86%' : '—';
    document.getElementById('wslot-buds-sub').textContent = state.connected ? '左86·右92' : '未连接';

    const meta = MODE_META[state.mode];
    const disc = document.getElementById('widget-mode-disc');
    disc.className = 'wslot-action-disc ' + meta.cls + (state.widgetPending ? ' is-pending' : '');
    document.getElementById('widget-mode-ic').innerHTML = meta.svg;
    document.getElementById('widget-mode-val').textContent = state.widgetPending ? '等待中' : meta.label;
    document.getElementById('widget-mode-sub').textContent = state.widgetPending ? '短连接下发' : '点按切换';

    // 第四槽防空圈自适应
    const vis = document.getElementById('slot4-visual');
    const val = document.getElementById('slot4-val');
    const sub = document.getElementById('slot4-sub');
    const btn = document.getElementById('slot-fourth');

    if (state.slot4Kind === 'case') {
      const cp = state.connected ? 64 : -1;
      vis.innerHTML = `
        <svg class="wslot-ring-svg" viewBox="0 0 66 66">${renderRingSVG(66, 5.2, cp)}</svg>
        <svg class="wslot-center-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="7" width="16" height="11" rx="4"/><path d="M4 11.5h16M10 11.5h4"/></svg>
      `;
      val.textContent = state.connected ? '64% ⚡' : '—';
      sub.textContent = state.connected ? '充电盒' : '盒未上报';
      btn.dataset.toast = state.connected ? '充电盒64%充电中' : '充电盒未开盖上报，诚实显示“—”';
    } else if (state.slot4Kind === 'phone') {
      vis.innerHTML = `
        <svg class="wslot-ring-svg" viewBox="0 0 66 66">${renderRingSVG(66, 5.2, 94)}</svg>
        <svg class="wslot-center-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3.5" width="10" height="17" rx="2.4"/><path d="M11 17.5h2"/></svg>
      `;
      val.textContent = '94%';
      sub.textContent = '本机手机';
      btn.dataset.toast = '充电盒未上报时自适应显示本机手机电量94%';
    } else {
      vis.innerHTML = `
        <div class="wslot-action-disc is-off" style="width:58px;height:58px">
          <svg class="wslot-center-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/></svg>
        </div>
      `;
      val.textContent = '刷新';
      sub.textContent = '短连同步';
      btn.dataset.toast = '已发起900ms短连接刷新三端电量';
    }

    document.querySelectorAll('[data-slot4]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.slot4 === state.slot4Kind);
    });
  }

  /* ========================================================================
     全局同步与事件绑定
     ======================================================================== */
  const presetLens = document.getElementById('w-preset-lens');
  const themeLens = document.getElementById('w-theme-lens');

  function syncAllViews() {
    body.dataset.preset = state.preset;
    body.dataset.theme = state.theme;
    body.classList.toggle('show-guides', state.showGuides);
    body.classList.toggle('reduce-motion', state.reduceMotion);
    body.classList.toggle('reduce-transparency', state.reduceTransparency);

    glassEngine.setMode(state.preset);

    glideLens(presetLens, Math.max(0, PRESET_ORDER.indexOf(state.preset)));
    glideLens(themeLens, Math.max(0, THEME_ORDER.indexOf(state.theme)));

    document.querySelectorAll('[data-preset]').forEach((b) => {
      const active = b.dataset.preset === state.preset;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-checked', String(active));
    });
    document.querySelectorAll('[data-theme]').forEach((b) => {
      const active = b.dataset.theme === state.theme;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-checked', String(active));
    });

    document.getElementById('watch-brand-label').textContent = `圆表与2×2微件 · ${PRESET_NAMES[state.preset]}`;

    const btnConn = document.getElementById('w-btn-conn');
    btnConn.classList.toggle('is-active', !state.connected);
    btnConn.setAttribute('aria-pressed', String(!state.connected));
    btnConn.textContent = state.connected ? '切未连接态' : '恢复已连接';

    const btnGuides = document.getElementById('w-btn-guides');
    btnGuides.classList.toggle('is-active', state.showGuides);
    btnGuides.setAttribute('aria-pressed', String(state.showGuides));

    const btnGyro = document.getElementById('w-btn-gyro');
    btnGyro.classList.toggle('is-active', state.simGyro);
    btnGyro.setAttribute('aria-pressed', String(state.simGyro));

    const btnMotion = document.getElementById('w-btn-motion');
    btnMotion.classList.toggle('is-active', state.reduceMotion);
    btnMotion.setAttribute('aria-pressed', String(state.reduceMotion));

    const btnAlpha = document.getElementById('w-btn-alpha');
    btnAlpha.classList.toggle('is-active', state.reduceTransparency);
    btnAlpha.setAttribute('aria-pressed', String(state.reduceTransparency));

    watchInstances.forEach((w) => {
      w.syncState();
      w.resize();
      w.render(state.reduceMotion);
    });
    glassEngine.syncAll();
    renderWidget();
  }

  // 创建三只圆表
  document.querySelectorAll('.watch-bezel').forEach(createWatchInstance);

  // 注册顶栏和微件外层玻璃卡片
  document.querySelectorAll('.watch-topbar, .widget-section').forEach((el) => {
    const isPill = el.classList.contains('glass-pill');
    glassEngine.register(el, {
      bevel: isPill ? 12 : 16,
      crystalBlur: 2.2,
      lensBlur: 14.0,
      sat: 1.52,
      bright: 1.04,
      scales: isPill ? [20, 14, 8] : [24, 16, 9]
    });
  });

  // 顶栏按钮事件
  document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { state.preset = b.dataset.preset; syncAllViews(); }));
  document.querySelectorAll('[data-theme]').forEach((b) => b.addEventListener('click', () => { state.theme = b.dataset.theme; syncAllViews(); }));
  document.getElementById('w-btn-conn').addEventListener('click', () => { state.connected = !state.connected; syncAllViews(); });
  document.getElementById('w-btn-guides').addEventListener('click', () => { state.showGuides = !state.showGuides; syncAllViews(); });
  document.getElementById('w-btn-gyro').addEventListener('click', () => {
    state.simGyro = !state.simGyro;
    watchInstances.forEach((w) => { if (w.lightSensor) w.lightSensor.setSimulatedTilt(state.simGyro); });
    syncAllViews();
  });
  document.getElementById('w-btn-motion').addEventListener('click', () => { state.reduceMotion = !state.reduceMotion; syncAllViews(); });
  document.getElementById('w-btn-alpha').addEventListener('click', () => { state.reduceTransparency = !state.reduceTransparency; syncAllViews(); });

  // 模拟表冠滚动控制
  const crownRange = document.getElementById('crown-range');
  crownRange.addEventListener('input', () => {
    if (!mainWatch || !mainWatch.scrollEl) return;
    const maxS = Math.max(1, mainWatch.scrollEl.scrollHeight - mainWatch.scrollEl.clientHeight);
    mainWatch.scrollEl.scrollTop = (Number(crownRange.value) / 100) * maxS;
    mainWatch.syncScrollAndCrownLight();
  });
  document.getElementById('hw-crown-btn').addEventListener('click', () => {
    if (!mainWatch || !mainWatch.scrollEl) return;
    const maxS = Math.max(1, mainWatch.scrollEl.scrollHeight - mainWatch.scrollEl.clientHeight);
    const next = mainWatch.scrollEl.scrollTop + 76;
    mainWatch.scrollEl.scrollTop = next > maxS ? 0 : next;
    mainWatch.syncScrollAndCrownLight();
  });

  // 2×2微件事件
  document.getElementById('slot-mode-cycle').addEventListener('click', () => {
    if (!state.connected) { showToast('耳机未连接，无法切档'); return; }
    if (state.widgetPending) return;
    const order = ['anc', 'transparency', 'off'];
    const nextMode = order[(order.indexOf(state.mode) + 1) % order.length];
    state.widgetPending = true;
    renderWidget();
    setTimeout(() => {
      state.widgetPending = false;
      state.mode = nextMode;
      syncAllViews();
      showToast(`已切换为「${MODE_META[nextMode].label}」并同步至圆表`);
    }, 380);
  });

  document.getElementById('btn-sim-timeout').addEventListener('click', () => {
    if (state.widgetPending) return;
    const prevLabel = MODE_META[state.mode].label;
    state.widgetPending = true;
    renderWidget();
    setTimeout(() => {
      state.widgetPending = false;
      renderWidget();
      showToast(`指令超时，已自动回退至「${prevLabel}」并释放连接`);
    }, 520);
  });

  document.querySelectorAll('[data-slot4]').forEach((b) => {
    b.addEventListener('click', () => { state.slot4Kind = b.dataset.slot4; renderWidget(); });
  });

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-toast]');
    if (el && el.dataset.toast) showToast(el.dataset.toast);
  });

  window.addEventListener('resize', () => {
    watchInstances.forEach((w) => { w.resize(); w.render(state.reduceMotion); });
    glassEngine.syncAll();
  });

  global.__REF_WATCH__ = {
    state,
    watchInstances,
    setPreset(p) { if (PRESET_ORDER.includes(p)) { state.preset = p; syncAllViews(); } },
    setTheme(t) { if (THEME_ORDER.includes(t)) { state.theme = t; syncAllViews(); } },
    setCrownPct(pct) {
      crownRange.value = String(pct);
      crownRange.dispatchEvent(new Event('input'));
    }
  };

  let lastTs = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    if (!state.reduceMotion) {
      watchInstances.forEach((w) => w.step(dt));
    }
    requestAnimationFrame(tick);
  }

  syncAllViews();
  requestAnimationFrame(tick);
})(window);
