/**
 * 旗舰手机端液态玻璃参考UI · Mobile Controller App
 * Composes unified ../design-system/ engines:
 *   - WearEarsBackdrop / WearEarsBubbleSystem / WearEarsOpticalLight
 *   - WearEarsSoundwave / WearEarsGlassEngine / WearEarsLightSensor
 */
(function (global) {
  'use strict';

  const DEVICES = [
    { id: 'qcy', name: 'QCY MeloBuds Pro', codec: 'LDAC', type: 'tws', battery: { left: 86, right: 92, case: 64, charging: true } },
    { id: 'buds2pro', name: 'Galaxy Buds2 Pro', codec: 'SSC 24bit', type: 'tws', battery: { left: 84, right: null, case: null, charging: false } },
    { id: 'xm5', name: 'WH-1000XM5', codec: 'LDAC', type: 'headphone', battery: { single: 78, hours: 24, charging: false } }
  ];

  const EQ_PRESETS = {
    vocal: { label: '人声增强', bands: [-1, 1, 4, 3, 1] },
    flat: { label: '原声均衡', bands: [0, 0, 0, 0, 0] },
    bass: { label: '澎湃低音', bands: [5, 3, 0, 1, 2] },
    bright: { label: '水晶高音', bands: [0, 0, 1, 4, 5] }
  };

  const SPATIAL_OPTIONS = [
    { id: 'fixed', label: '固定声场', desc: '稳定沉浸的立体声空间定位' },
    { id: 'tracked', label: '头部追踪', desc: '声场随头部转动实时自然跟随' },
    { id: 'off', label: '关闭', desc: '还原双声道原始直出听感' }
  ];

  const THEME_LABELS = {
    crystal: '偏光·晶体阳光折射',
    soundwave: '声浪·音量驱动律动',
    deepsea: '蔚蓝·浅海折光与深海静谧',
    lens: '透镜·厚壁磨砂凸透镜'
  };

  const DEMO_STATES = [
    { id: 'normal', label: '正常', desc: '已连接满态控制' },
    { id: 'loading', label: '加载骨架', desc: '静态骨架与3点同步态' },
    { id: 'unknown', label: '未知电量—', desc: '未上报电量诚实显示—' },
    { id: 'low', label: '低电量', desc: '低电量红橙色预警' },
    { id: 'offline', label: '离线重连', desc: '弱化控件并显眼重连' },
    { id: 'find-confirm', label: '查找确认弹窗', desc: '防入耳震伤安全确认' },
    { id: 'vol-locked', label: '音量锁定', desc: '锁定滑块防止误触' }
  ];

  const TIER_OPTIONS = [
    { id: 'flagship', label: '旗舰全效', desc: '1:1 SVG边缘折射+物理气泡与体积光' },
    { id: 'standard', label: '常规轻量', desc: '关闭SVG折射，保留干净高斯模糊' },
    { id: 'legacy', label: '老机省电', desc: '零模糊高不透明度纯色+1px斜向高光' }
  ];

  const ANC_DEPTHS = ['轻度', '均衡', '深度'];

  function buildEqPath(bands, w, h) {
    const pts = bands.map((db, i) => ({
      x: (i / (bands.length - 1)) * w,
      y: h / 2 - (db / 6) * (h * 0.42)
    }));
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2;
      d += ` C ${mx.toFixed(1)} ${pts[i].y.toFixed(1)}, ${mx.toFixed(1)} ${pts[i + 1].y.toFixed(1)}, ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`;
    }
    return d;
  }

  function initMobileController() {
    const qs = new URLSearchParams(global.location ? global.location.search : '');
    const reqPreset = qs.get('preset');
    const reqApp = qs.get('appearance');
    const GLOBAL = {
      preset: ['crystal', 'soundwave', 'deepsea', 'lens'].includes(reqPreset) ? reqPreset : 'crystal',
      appearance: ['light', 'dark', 'dive'].includes(reqApp) ? reqApp : 'light',
      demoState: 'normal',
      tier: 'flagship',
      simGyro: false,
      reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      reduceTransparency: false
    };

    const defsEl = document.getElementById('wearears-filter-defs');
    const glassEngine = new global.WearEarsGlassEngine(defsEl);
    glassEngine.setMode(GLOBAL.preset);

    const instances = [];

    function createAppInstance(frameEl) {
      const initialTheme = frameEl.dataset.theme || 'light';
      const isSecondary = frameEl.dataset.slot === 'secondary';
      const state = {
        theme: initialTheme,
        appearance: GLOBAL.appearance,
        diveDepth: initialTheme === 'dark' ? 1.0 : 0.0,
        deviceIdx: 0,
        connected: true,
        loading: false,
        batteryOverride: null, // null | 'unknown' | 'low'
        mode: 'anc',
        volume: initialTheme === 'light' ? 76 : 64,
        volLocked: false,
        eqPreset: 'vocal',
        eqBands: [...EQ_PRESETS.vocal.bands],
        spatial: 'fixed',
        inEar: true,
        ancDepthIdx: 2,
        multipoint: true,
        dockIdx: 0,
        activeSheet: null,
        findTarget: 'both', // 'left' | 'right' | 'both'
        findRinging: false,
        lastFocusEl: null
      };

      const root = document.createElement('div');
      root.className = 'app-root';
      root.dataset.theme = state.theme;
      root.dataset.preset = GLOBAL.preset;
      root.dataset.appearance = state.appearance;
      root.dataset.tier = GLOBAL.tier;

      root.innerHTML = `
        <div class="dive-static-bg" data-ref="dive-bg" aria-hidden="true"></div>
        <canvas class="bg-canvas" aria-hidden="true"></canvas>

        <div class="app-scroll">
          <header class="top-bar">
            <div class="top-bar-left">
              <a class="glass icon-lens mobile-back-btn" href="../index.html" aria-label="返回参考UI总览">
                <svg class="svg-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
              </a>
              <button type="button" class="glass device-pill" data-action="open-devices" aria-label="切换耳机设备">
                <span class="status-dot" data-ref="status-dot"></span>
                <span class="device-pill-name" data-ref="pill-name">QCY MeloBuds Pro</span>
                <svg class="svg-ic" style="width:13px;height:13px;opacity:0.58;flex-shrink:0" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
              </button>
            </div>
            <div class="top-bar-actions">
              <button type="button" class="glass icon-lens" data-action="open-states" aria-label="七态实时演示">
                <svg class="svg-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 12l10 5 10-5"/><path d="M2 17l10 5 10-5"/></svg>
              </button>
              <button type="button" class="glass icon-lens" data-action="open-settings" aria-label="打开设置">
                <svg class="svg-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
              </button>
            </div>
          </header>

          <section class="hero-stage" aria-label="当前设备状态">
            <div class="hero-eyebrow">WEAREARS</div>
            <h1 class="hero-title" data-ref="hero-title">QCY MeloBuds Pro</h1>
            <p class="hero-meta" data-ref="hero-meta"></p>
            <div class="dive-gauge" data-ref="dive-gauge">
              <span class="dive-dot" aria-hidden="true"></span>
              <span data-ref="dive-label">潜深0m·浅海阳光（向下滑动潜入深海）</span>
            </div>
          </section>

          <div class="hero-wave-wrap" aria-hidden="true">
            <canvas class="hero-wave-canvas" data-ref="hero-wave"></canvas>
          </div>

          <section class="glass offline-banner" aria-live="polite">
            <div>
              <div class="deck-title">耳机未连接</div>
              <div class="switch-sub">请开盖靠近设备后重新连接</div>
            </div>
            <button type="button" class="reconnect-btn" data-action="reconnect">重新连接</button>
          </section>

          <section class="battery-row connected-only" data-ref="battery-row" aria-label="电量状态"></section>

          <section class="glass control-deck connected-only" aria-label="聆听模式与音量">
            <div>
              <div class="deck-head" style="margin-bottom:9px">
                <span class="deck-title">聆听模式</span>
                <span class="deck-value" data-ref="mode-label">深度降噪</span>
              </div>
              <div class="lg-seg-well mode-well" role="radiogroup" aria-label="聆听模式">
                <div class="lg-seg-lens mode-lens" data-ref="mode-lens" aria-hidden="true"></div>
                <button type="button" class="lg-seg-btn mode-btn" role="radio" aria-checked="false" data-mode="off">
                  <svg class="svg-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M6.4 6.4l11.2 11.2"/></svg>
                  <span>关闭</span>
                </button>
                <button type="button" class="lg-seg-btn mode-btn" role="radio" aria-checked="false" data-mode="transparency">
                  <svg class="svg-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2.1"/><path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6M5.2 5.2a9.6 9.6 0 0 0 0 13.6M18.8 5.2a9.6 9.6 0 0 1 0 13.6"/></svg>
                  <span>通透</span>
                </button>
                <button type="button" class="lg-seg-btn mode-btn is-active" role="radio" aria-checked="true" data-mode="anc">
                  <svg class="svg-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v0M8 8v8M12 5v14M16 8v8M20 12v0"/></svg>
                  <span>降噪</span>
                </button>
              </div>
            </div>

            <div class="vol-block">
              <div class="deck-head vol-head">
                <span class="deck-title">音量</span>
                <span class="deck-value" data-ref="vol-label">76%</span>
              </div>
              <div class="vol-row">
                <svg class="svg-ic vol-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5z"/></svg>
                <div class="lg-vol-slider vol-slider" data-ref="vol-slider" role="slider" tabindex="0" aria-label="媒体音量" aria-valuemin="0" aria-valuemax="100" aria-valuenow="76">
                  <div class="lg-vol-track vol-track"><div class="lg-vol-fill vol-fill" data-ref="vol-fill"></div></div>
                  <div class="lg-vol-droplet vol-droplet" data-ref="vol-droplet"></div>
                </div>
                <svg class="svg-ic vol-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.8 5.5a9.5 9.5 0 0 1 0 13"/></svg>
                <button type="button" class="vol-lock-btn" data-action="toggle-vol-lock" aria-label="锁定音量" aria-pressed="false">
                  <svg class="svg-ic" data-ref="lock-svg" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 7.6-1.6"/></svg>
                </button>
              </div>
            </div>
          </section>

          <section class="bento-grid connected-only" aria-label="音效与声场">
            <button type="button" class="glass bento-tile" data-action="open-eq">
              <div class="bento-top">
                <span class="bento-ic"><svg class="svg-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4v16M12 4v16M18 4v16"/><circle cx="6" cy="9" r="2" fill="currentColor"/><circle cx="12" cy="15" r="2" fill="currentColor"/><circle cx="18" cy="10" r="2" fill="currentColor"/></svg></span>
                <svg class="svg-ic bento-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
              </div>
              <svg class="bento-wave-mini" viewBox="0 0 120 26" preserveAspectRatio="none" aria-hidden="true">
                <path data-ref="mini-eq-path" d="" fill="none" stroke="var(--accent)" stroke-width="2.1" stroke-linecap="round"/>
              </svg>
              <div>
                <div class="bento-label">均衡器</div>
                <div class="bento-sub" data-ref="eq-label">人声增强</div>
              </div>
            </button>

            <button type="button" class="glass bento-tile" data-action="open-spatial">
              <div class="bento-top">
                <span class="bento-ic"><svg class="svg-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.4"/><ellipse cx="12" cy="12" rx="9.5" ry="4.1" transform="rotate(-24 12 12)"/></svg></span>
                <svg class="svg-ic bento-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
              </div>
              <div class="spatial-pill-row">
                <span class="spatial-dot" aria-hidden="true"></span>
                <span class="spatial-chip" data-ref="spatial-chip">全景声场已启</span>
              </div>
              <div>
                <div class="bento-label">空间试听</div>
                <div class="bento-sub" data-ref="spatial-label">固定声场</div>
              </div>
            </button>
          </section>

          <section class="glass switch-pill connected-only" aria-label="入耳检测">
            <div class="switch-left">
              <span class="bento-ic"><svg class="svg-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 10a6 6 0 0 1 12 0c0 3.2-1.8 4.4-2.8 6.1-.8 1.3-1.2 2.9-2.8 2.9-1.4 0-2.1-.9-2.1-2.2"/><path d="M10 10a2 2 0 0 1 4 0c0 1.4-1.2 2.2-1.2 3.5"/></svg></span>
              <div class="switch-texts">
                <span class="switch-title">入耳检测</span>
                <span class="switch-sub">摘下耳机自动暂停播放</span>
              </div>
            </div>
            <input type="checkbox" switch class="ios-switch" data-ref="inear-switch" checked aria-label="入耳检测，摘下耳机自动暂停播放" />
          </section>

          <div class="bottom-dock-wrap connected-only">
            <nav class="glass bottom-dock" aria-label="快捷控制">
              <div class="dock-lens" data-ref="dock-lens" aria-hidden="true"></div>
              <button type="button" class="dock-btn is-active" data-dock="0" data-action="cycle-depth">
                <svg class="svg-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M7 7v10M17 7v10"/></svg>
                <span data-ref="depth-label">降噪·深度</span>
              </button>
              <button type="button" class="dock-btn" data-dock="1" data-action="find-buds">
                <svg class="svg-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2.4"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4"/></svg>
                <span>查找耳机</span>
              </button>
              <button type="button" class="dock-btn" data-dock="2" data-action="toggle-multi">
                <svg class="svg-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="10" height="14" rx="2"/><rect x="13" y="8" width="8" height="11" rx="1.8"/></svg>
                <span data-ref="multi-label">双设备·开</span>
              </button>
            </nav>
          </div>

          <section class="dive-extension connected-only" aria-label="潜深声学详情">
            <div class="dive-hint">向下滑动，从阳光浅海潜入孤寂深海</div>

            <article class="glass dive-card">
              <div class="deck-head">
                <span class="deck-title">声学潜深仪表</span>
                <span class="deck-value" data-ref="dive-meter-txt">0m·透光带</span>
              </div>
              <div class="dive-meter-track"><div class="dive-meter-fill" data-ref="dive-meter-fill"></div></div>
              <div class="dive-row"><span>当前海域光线</span><strong data-ref="dive-zone-txt">浅海折射阳光</strong></div>
              <div class="dive-row"><span>环境隔绝度</span><strong data-ref="dive-iso-txt">-32dB·轻盈通透</strong></div>
            </article>

            <article class="glass dive-card">
              <div class="deck-head">
                <span class="deck-title">链路与声学参数</span>
                <span class="deck-value">LDAC 990kbps</span>
              </div>
              <div class="dive-row"><span>低延迟游戏模式</span><strong>已开启·58ms</strong></div>
              <div class="dive-row"><span>耳塞贴合度检测</span><strong>双耳密封良好</strong></div>
              <div class="dive-row"><span>抗风噪算法</span><strong>自适应开启</strong></div>
            </article>

            <article class="glass dive-card">
              <div class="deck-head">
                <span class="deck-title">深海静谧舱</span>
                <span class="deck-value">1000m·极静区</span>
              </div>
              <div class="dive-row"><span>底噪抑制水平</span><strong>-46dB深海级静谧</strong></div>
              <div class="dive-row"><span>固件版本</span><strong>v3.4.2·已是最新</strong></div>
              <div class="dive-row"><span>空间音频校准</span><strong>HRTF个性化已启用</strong></div>
            </article>
          </section>
        </div>

        <div class="glass crystal-toast" data-ref="toast" role="status" aria-live="polite"></div>

        <div class="sheet-backdrop" data-ref="sheet-backdrop" aria-hidden="true">
          <div class="sheet-card" data-ref="sheet-card" role="dialog" aria-modal="true" aria-labelledby="sheet-h-${frameEl.dataset.slot}">
            <div class="sheet-grabber" aria-hidden="true"></div>
            <div class="sheet-header">
              <h2 class="sheet-title" id="sheet-h-${frameEl.dataset.slot}" data-ref="sheet-title"></h2>
              <button type="button" class="sheet-close" data-action="close-sheet" aria-label="关闭弹窗">
                <svg class="svg-ic" style="width:15px;height:15px" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
              </button>
            </div>
            <div data-ref="sheet-body"></div>
          </div>
        </div>
      `;

      frameEl.appendChild(root);

      const q = (sel) => root.querySelector(sel);
      const qa = (sel) => Array.from(root.querySelectorAll(sel));
      const ref = (name) => root.querySelector(`[data-ref="${name}"]`);

      const bgCanvas = q('.bg-canvas');
      const bgCtx = bgCanvas.getContext('2d');
      const diveBg = ref('dive-bg');
      const scrollEl = q('.app-scroll');
      const bubbles = new global.WearEarsBubbleSystem(390, 804);
      const lightEngine = new global.WearEarsOpticalLight();
      const soundwave = new global.WearEarsSoundwave(ref('hero-wave'));
      const lightSensor = new global.WearEarsLightSensor(root, scrollEl, () => GLOBAL.reduceMotion);

      let cw = 390;
      let ch = 804;
      let dpr = Math.min(window.devicePixelRatio || 1, 2);
      let registeredBattCaps = [];

      function syncDiveBgLayout() {
        if (!diveBg) return;
        const totalH = Math.max(scrollEl.scrollHeight, ch);
        diveBg.style.height = `${totalH}px`;
        diveBg.style.transform = `translate3d(0, ${-scrollEl.scrollTop}px, 0)`;
      }

      function getDarkness() {
        if (state.appearance === 'dive') return state.diveDepth;
        return state.theme === 'dark' ? 1 : 0;
      }

      function syncDiveAppearance(depthVal) {
        const d = Math.max(0, Math.min(1, depthVal));
        state.diveDepth = d;
        syncDiveBgLayout();
        const meters = Math.round(d * 1000);
        const zone = d < 0.28 ? '浅海阳光' : d < 0.68 ? '暮光中层带' : '孤寂深海';
        const lbl = ref('dive-label');
        if (lbl) lbl.textContent = d < 0.04 ? '潜深0m·浅海阳光（向下滑动潜入深海）' : `潜深${meters}m·${zone}`;
        const mt = ref('dive-meter-txt');
        if (mt) mt.textContent = `${meters}m·${zone}`;
        const mf = ref('dive-meter-fill');
        if (mf) mf.style.width = `${(d * 100).toFixed(1)}%`;
        const zt = ref('dive-zone-txt');
        if (zt) zt.textContent = d < 0.28 ? '浅海折射阳光' : d < 0.68 ? '暮蓝渐隐光束' : '零星孤寂微光';
        const iso = ref('dive-iso-txt');
        if (iso) iso.textContent = `-${Math.round(32 + d * 14)}dB·${d < 0.35 ? '轻盈通透' : d < 0.72 ? '静谧隔绝' : '深海级静谧'}`;
      }

      scrollEl.addEventListener('scroll', () => {
        if (state.appearance !== 'dive') return;
        const maxS = Math.max(1, scrollEl.scrollHeight - scrollEl.clientHeight);
        syncDiveAppearance(scrollEl.scrollTop / maxS);
        if (GLOBAL.reduceMotion) renderScene(true);
      }, { passive: true });

      function resizeCanvases() {
        const r = root.getBoundingClientRect();
        if (r.width >= 10 && r.height >= 10) {
          cw = r.width;
          ch = r.height;
          dpr = Math.min(window.devicePixelRatio || 1, 2);
          bgCanvas.width = Math.round(cw * dpr);
          bgCanvas.height = Math.round(ch * dpr);
          bubbles.resize(cw, ch);
        }
        soundwave.resize();
        syncDiveBgLayout();
      }

      function getLeftEarHitPoint() {
        const leftCap = q('[data-batt-idx="0"]');
        if (!leftCap) return { hitX: cw * 0.21, hitY: ch * 0.25 };
        const rr = root.getBoundingClientRect();
        const cr = leftCap.getBoundingClientRect();
        return {
          hitX: (cr.left - rr.left) + cr.width * 0.36,
          hitY: (cr.top - rr.top) + cr.height * 0.44
        };
      }

      function renderScene(still) {
        const isDive = state.appearance === 'dive';
        const darkness = getDarkness();
        const isDark = isDive ? darkness >= 0.55 : (state.theme === 'dark');
        const list = still ? bubbles.getStillSnapshot() : bubbles.bubbles;
        const activeList = list.filter((b) => !b.dying);
        const t = still ? 0 : bubbles.elapsed;

        bgCtx.save();
        bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        bgCtx.clearRect(0, 0, cw, ch);

        if (!isDive) {
          global.WearEarsBackdrop.renderBackdrop(bgCtx, cw, ch, {
            isDark,
            darkness,
            isDive: false,
            theme: GLOBAL.preset,
            t
          });
        }

        bubbles.render(bgCtx, { isDark, theme: GLOBAL.preset, list });

        if (GLOBAL.preset === 'crystal') {
          const { hitX, hitY } = getLeftEarHitPoint();
          lightEngine.renderPrismSunbeam(bgCtx, cw, ch, { isDark, t, bubbles: activeList, hitX, hitY });
        } else if (GLOBAL.preset === 'deepsea' || isDive) {
          lightEngine.renderOceanSunShafts(bgCtx, cw, ch, { isDark, darkness, t, bubbles: activeList });
        }
        bgCtx.restore();

        if (GLOBAL.preset === 'soundwave') {
          soundwave.draw(isDark, state.connected);
        }
      }

      function stepScene(dt, shouldDraw = true) {
        lightSensor.step(dt);
        const isDark = state.appearance === 'dive' ? state.diveDepth >= 0.55 : (state.theme === 'dark');
        bubbles.step(dt, {
          theme: GLOBAL.preset,
          isDark,
          audioMode: state.mode,
          volume: state.volume,
          connected: state.connected
        });
        if (GLOBAL.preset === 'soundwave') {
          soundwave.step(dt, {
            isDark,
            audioMode: state.mode,
            volume: state.volume,
            connected: state.connected
          }, false);
        }
        if (shouldDraw) renderScene(false);
      }

      // Tap empty area to dissolve nearby bubbles
      root.addEventListener('pointerdown', (e) => {
        if (GLOBAL.reduceMotion) return;
        if (e.target.closest('button, a, input, .vol-slider, .sheet-card')) return;
        const r = root.getBoundingClientRect();
        bubbles.popNear(e.clientX - r.left, e.clientY - r.top);
      });

      function registerStaticGlass() {
        glassEngine.register(q('.mobile-back-btn'), { bevel: 11, crystalBlur: 2.0, lensBlur: 13.0, sat: 1.52, bright: 1.05, scales: [18, 12, 7] });
        glassEngine.register(q('.device-pill'), { bevel: 12, crystalBlur: 2.0, lensBlur: 13.0, sat: 1.52, bright: 1.05, scales: [20, 14, 8] });
        qa('.top-bar-actions .icon-lens').forEach((btn) => {
          glassEngine.register(btn, { bevel: 11, crystalBlur: 2.0, lensBlur: 13.0, sat: 1.52, bright: 1.05, scales: [18, 12, 7] });
        });
        glassEngine.register(q('.control-deck'), { bevel: 16, crystalBlur: 2.2, lensBlur: 15.0, sat: 1.54, bright: 1.04, scales: [26, 18, 10] });
        // Sliding lenses are registered so --glass-filter is ready ONLY during .is-gliding (Skia light-mode anti-grey!)
        glassEngine.register(ref('mode-lens'), { bevel: 13, crystalBlur: 1.6, lensBlur: 7.0, sat: 1.72, bright: 1.08, scales: [24, 16, 9] });
        glassEngine.register(ref('dock-lens'), { bevel: 13, crystalBlur: 1.6, lensBlur: 7.0, sat: 1.75, bright: 1.08, scales: [24, 16, 9] });
        qa('.bento-tile').forEach((t) => glassEngine.register(t, { bevel: 14, crystalBlur: 2.2, lensBlur: 14.0, sat: 1.52, bright: 1.04, scales: [24, 16, 9] }));
        glassEngine.register(q('.switch-pill'), { bevel: 13, crystalBlur: 2.2, lensBlur: 13.5, sat: 1.52, bright: 1.04, scales: [22, 15, 8] });
        glassEngine.register(q('.bottom-dock'), { bevel: 15, crystalBlur: 2.0, lensBlur: 13.5, sat: 1.58, bright: 1.05, scales: [26, 18, 10] });
        glassEngine.register(q('.offline-banner'), { bevel: 14, crystalBlur: 2.2, lensBlur: 13.5, sat: 1.52, bright: 1.04, scales: [22, 15, 8] });
        qa('.dive-card').forEach((c) => {
          glassEngine.register(c, { bevel: 14, crystalBlur: 2.2, lensBlur: 14.0, sat: 1.52, bright: 1.04, scales: [22, 15, 8] });
        });
      }

      let toastTimer = null;
      function showToast(msg) {
        const el = ref('toast');
        el.textContent = msg;
        el.classList.add('is-open');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-open'), 1900);
      }

      function renderBattery() {
        registeredBattCaps.forEach((cap) => glassEngine.unregister(cap));
        registeredBattCaps = [];

        const dev = DEVICES[state.deviceIdx];
        const row = ref('battery-row');
        row.innerHTML = '';

        if (state.loading) {
          row.classList.remove('is-single');
          row.innerHTML = ['左耳', '右耳', '充电盒'].map((lbl, idx) => `
            <div class="glass batt-capsule" data-batt-idx="${idx}" aria-label="${lbl}电量加载中">
              <span class="batt-label">${lbl}</span>
              <span class="lg-skeleton batt-skel-val" aria-hidden="true"></span>
              <span class="lg-skeleton batt-skel-bar" aria-hidden="true"></span>
            </div>
          `).join('');
        } else if (dev.type === 'headphone' && !state.batteryOverride) {
          row.classList.add('is-single');
          const pct = dev.battery.single;
          const fillCls = pct <= 20 ? 'is-low' : pct <= 45 ? 'is-mid' : '';
          row.innerHTML = `
            <div class="glass batt-capsule" data-batt-idx="0">
              <div class="batt-single-left">
                <span class="batt-label">头戴式整机电量</span>
                <span class="batt-single-sub">预计可连续聆听${dev.battery.hours}小时</span>
              </div>
              <div class="batt-single-right">
                <span class="batt-val">${pct}<span class="batt-unit">%</span></span>
                <div class="batt-bar"><div class="batt-bar-fill ${fillCls}" style="width:${pct}%"></div></div>
              </div>
            </div>
          `;
        } else {
          row.classList.remove('is-single');
          let items;
          if (state.batteryOverride === 'unknown') {
            items = [
              { label: '左耳', val: 84, chg: false },
              { label: '右耳', val: null, chg: false },
              { label: '充电盒', val: null, chg: false }
            ];
          } else if (state.batteryOverride === 'low') {
            items = [
              { label: '左耳', val: 12, chg: false },
              { label: '右耳', val: 18, chg: false },
              { label: '充电盒', val: 28, chg: false }
            ];
          } else {
            items = [
              { label: '左耳', val: dev.battery.left, chg: false },
              { label: '右耳', val: dev.battery.right, chg: false },
              { label: '充电盒', val: dev.battery.case, chg: dev.battery.charging }
            ];
          }

          row.innerHTML = items.map((it, idx) => {
            const unknown = it.val === null;
            const isLow = !unknown && it.val <= 20;
            const valCls = unknown ? 'is-unknown-text' : isLow ? 'is-low-text' : '';
            const valHtml = unknown ? '—' : `${it.val}<span class="batt-unit">%</span>`;
            const fillCls = unknown ? 'is-unknown' : isLow ? 'is-low' : it.val <= 45 ? 'is-mid' : '';
            const bolt = it.chg && !unknown
              ? '<svg class="batt-bolt" viewBox="0 0 24 24" aria-label="充电中"><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/></svg>'
              : '';
            return `
              <div class="glass batt-capsule" data-batt-idx="${idx}">
                <span class="batt-label">${it.label}</span>
                <span class="batt-val ${valCls}">${valHtml}${bolt}</span>
                <div class="batt-bar"><div class="batt-bar-fill ${fillCls}" style="width:${unknown ? 0 : it.val}%"></div></div>
              </div>
            `;
          }).join('');
        }

        registeredBattCaps = qa('.batt-capsule');
        registeredBattCaps.forEach((cap) => {
          glassEngine.register(cap, { bevel: 13, crystalBlur: 2.1, lensBlur: 13.5, sat: 1.54, bright: 1.05, scales: [22, 15, 8] });
        });
      }

      function updateVolumeUI() {
        const slider = ref('vol-slider');
        const ratio = Math.max(0, Math.min(1, state.volume / 100));
        slider.style.setProperty('--ratio', ratio.toFixed(4));
        slider.setAttribute('aria-valuenow', String(state.volume));
        slider.classList.toggle('is-locked', state.volLocked);
        ref('vol-label').textContent = state.volLocked ? `${state.volume}%·已锁` : `${state.volume}%`;
        const lockBtn = q('[data-action="toggle-vol-lock"]');
        lockBtn.classList.toggle('is-locked', state.volLocked);
        lockBtn.setAttribute('aria-pressed', String(state.volLocked));
        ref('lock-svg').innerHTML = state.volLocked
          ? '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
          : '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 7.6-1.6"/>';
      }

      function updateModeUI(animateGlide) {
        const modes = ['off', 'transparency', 'anc'];
        const lens = ref('mode-lens');
        lens.style.setProperty('--active-idx', String(modes.indexOf(state.mode)));
        if (animateGlide && !GLOBAL.reduceMotion) {
          lens.classList.add('is-gliding');
          clearTimeout(lens._glideTimer);
          lens._glideTimer = setTimeout(() => lens.classList.remove('is-gliding'), 360);
        }
        qa('.mode-btn').forEach((btn) => {
          const on = btn.dataset.mode === state.mode;
          btn.classList.toggle('is-active', on);
          btn.setAttribute('aria-checked', String(on));
        });

        const modeLabel = ref('mode-label');
        if (state.loading) {
          modeLabel.innerHTML = '<span>同步中</span><span class="lg-dots" aria-hidden="true"><span></span><span></span><span></span></span>';
        } else {
          modeLabel.textContent = state.mode === 'anc'
            ? `${ANC_DEPTHS[state.ancDepthIdx]}降噪`
            : state.mode === 'transparency' ? '自然通透' : '聆听关闭';
        }
        updateHeroMeta();
      }

      function updateDockLens(idx, animateGlide) {
        state.dockIdx = idx;
        const lens = ref('dock-lens');
        lens.style.setProperty('--dock-idx', String(idx));
        if (animateGlide && !GLOBAL.reduceMotion) {
          lens.classList.add('is-gliding');
          clearTimeout(lens._glideTimer);
          lens._glideTimer = setTimeout(() => lens.classList.remove('is-gliding'), 360);
        }
        qa('.dock-btn').forEach((b) => b.classList.toggle('is-active', Number(b.dataset.dock) === idx));
      }

      function updateHeroMeta() {
        const dev = DEVICES[state.deviceIdx];
        ref('pill-name').textContent = dev.name;
        ref('hero-title').textContent = dev.name;

        const dot = ref('status-dot');
        dot.classList.toggle('is-offline', !state.connected);
        dot.classList.toggle('is-low', state.connected && state.batteryOverride === 'low');
        dot.classList.toggle('is-loading', state.connected && state.loading);

        root.classList.toggle('is-offline', !state.connected);

        const meta = ref('hero-meta');
        meta.classList.toggle('is-warning', state.connected && state.batteryOverride === 'low');

        const modeText = state.mode === 'anc'
          ? `${ANC_DEPTHS[state.ancDepthIdx]}降噪`
          : state.mode === 'transparency' ? '通透模式' : '标准直出';

        if (!state.connected) {
          meta.innerHTML = '<span>未连接</span><span class="hero-sep">·</span><span>轻点下方重新连接</span>';
        } else if (state.loading) {
          meta.innerHTML = '<span>正在同步设备状态</span><span class="lg-dots" aria-hidden="true"><span></span><span></span><span></span></span>';
        } else if (state.batteryOverride === 'low') {
          meta.innerHTML = `<span>低电量预警</span><span class="hero-sep">·</span><span>请及时充电</span><span class="hero-sep">·</span><span>${dev.codec}</span>`;
        } else if (state.batteryOverride === 'unknown') {
          meta.innerHTML = `<span>已连接</span><span class="hero-sep">·</span><span>部分电量未上报</span><span class="hero-sep">·</span><span>${dev.codec}</span>`;
        } else {
          meta.innerHTML = `<span>已连接</span><span class="hero-sep">·</span><span>${modeText}</span><span class="hero-sep">·</span><span>${dev.codec}</span>`;
        }
      }

      function updateBentoAndDock() {
        const eqLbl = ref('eq-label');
        const spLbl = ref('spatial-label');
        if (state.loading) {
          eqLbl.innerHTML = '<span class="lg-skeleton bento-skel-sub" aria-hidden="true"></span>';
          spLbl.innerHTML = '<span class="lg-skeleton bento-skel-sub" aria-hidden="true"></span>';
          ref('spatial-chip').textContent = '读取声场配置';
        } else {
          eqLbl.textContent = state.eqPreset === 'custom' ? '自定义曲线' : EQ_PRESETS[state.eqPreset].label;
          const sp = SPATIAL_OPTIONS.find((s) => s.id === state.spatial) || SPATIAL_OPTIONS[0];
          spLbl.textContent = sp.label;
          ref('spatial-chip').textContent = state.spatial === 'off' ? '直出立体声' : '全景声场已启';
        }
        ref('mini-eq-path').setAttribute('d', buildEqPath(state.eqBands, 120, 26));
        ref('inear-switch').checked = state.inEar;
        ref('depth-label').textContent = `降噪·${ANC_DEPTHS[state.ancDepthIdx]}`;
        ref('multi-label').textContent = state.multipoint ? '双设备·开' : '双设备·关';
      }

      function renderFindConfirmBody(bodyEl) {
        const dev = DEVICES[state.deviceIdx];
        if (state.findRinging) {
          const targetName = state.findTarget === 'left' ? '左耳' : state.findTarget === 'right' ? '右耳' : '双耳';
          bodyEl.innerHTML = `
            <div class="safety-ringing-box">
              <div class="safety-ring-status">
                <span>正在向${dev.name}（${targetName}）发声</span>
                <span class="lg-dots" aria-hidden="true"><span></span><span></span><span></span></span>
              </div>
              <p class="switch-sub" style="margin:0">提示音由低渐强，找到设备后请立即停止</p>
              <button type="button" class="safety-btn-confirm" style="width:100%;margin-top:6px" data-action="stop-find-ring">停止播放提示音</button>
            </div>
          `;
          return;
        }
        bodyEl.innerHTML = `
          <div class="safety-hero">
            <span class="safety-badge" aria-hidden="true">
              <svg class="svg-ic" viewBox="0 0 24 24"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18.4A2 2 0 0 0 3.5 21.4h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>
            </span>
            <div class="safety-text">
              即将以高分贝播放查找提示音。请确认左右耳机均未佩戴在耳道内，避免听力震伤。
            </div>
          </div>
          <div class="safety-targets" role="radiogroup" aria-label="选择发声侧">
            <button type="button" class="safety-target-btn ${state.findTarget === 'left' ? 'is-active' : ''}" data-find-target="left" role="radio" aria-checked="${state.findTarget === 'left'}">仅响左耳</button>
            <button type="button" class="safety-target-btn ${state.findTarget === 'right' ? 'is-active' : ''}" data-find-target="right" role="radio" aria-checked="${state.findTarget === 'right'}">仅响右耳</button>
            <button type="button" class="safety-target-btn ${state.findTarget === 'both' ? 'is-active' : ''}" data-find-target="both" role="radio" aria-checked="${state.findTarget === 'both'}">双耳齐响</button>
          </div>
          <div class="safety-actions">
            <button type="button" class="safety-btn-cancel" data-action="close-sheet">取消</button>
            <button type="button" class="safety-btn-confirm" data-action="confirm-find-ring">确认播放提示音</button>
          </div>
        `;
      }

      function openSheet(kind, triggerEl) {
        if (triggerEl) state.lastFocusEl = triggerEl;
        state.activeSheet = kind;
        const titleEl = ref('sheet-title');
        const bodyEl = ref('sheet-body');
        const backdropEl = ref('sheet-backdrop');
        const cardEl = ref('sheet-card');
        cardEl.setAttribute('role', kind === 'find-confirm' ? 'alertdialog' : 'dialog');

        if (kind === 'devices') {
          titleEl.textContent = '切换耳机设备';
          bodyEl.innerHTML = `<div class="sheet-list">${DEVICES.map((d, i) => `
            <button type="button" class="sheet-option ${i === state.deviceIdx && state.connected ? 'is-selected' : ''}" data-pick-device="${i}">
              <span>${d.name}<span class="sheet-option-sub">${d.type === 'headphone' ? `头戴式·${d.battery.single}%` : `左${d.battery.left}%·右${d.battery.right === null ? '—' : d.battery.right + '%'}·盒${d.battery.case === null ? '—' : d.battery.case + '%'}`}</span></span>
              <span>${i === state.deviceIdx && state.connected ? '已连接' : '连接'}</span>
            </button>`).join('')}
            <button type="button" class="sheet-option" data-action="toggle-disconnect" style="color:var(--danger);justify-content:center">${state.connected ? '断开当前设备连接' : '重新连接当前设备'}</button>
          </div>`;
        } else if (kind === 'eq') {
          titleEl.textContent = '声学均衡器';
          const freqs = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'];
          bodyEl.innerHTML = `
            <div class="eq-presets">${Object.entries(EQ_PRESETS).map(([k, v]) => `<button type="button" class="eq-chip ${state.eqPreset === k ? 'is-active' : ''}" data-pick-eq="${k}">${v.label}</button>`).join('')}</div>
            <div class="eq-canvas-box"><svg viewBox="0 0 280 64" style="width:100%;height:64px;display:block"><line x1="0" y1="32" x2="280" y2="32" stroke="var(--sep)" stroke-dasharray="3 4"/><path data-ref="sheet-eq-path" d="${buildEqPath(state.eqBands, 280, 64)}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round"/></svg></div>
            <div class="eq-bands">${state.eqBands.map((db, idx) => `<label class="eq-band"><span class="eq-band-db" data-band-db="${idx}">${db > 0 ? '+' + db : db}dB</span><input type="range" class="eq-range" min="-6" max="6" step="1" value="${db}" data-band-idx="${idx}" aria-label="${freqs[idx]}增益"/><span class="eq-band-hz">${freqs[idx]}</span></label>`).join('')}</div>`;
        } else if (kind === 'spatial') {
          titleEl.textContent = '空间试听';
          bodyEl.innerHTML = `<div class="sheet-list">${SPATIAL_OPTIONS.map((sp) => `<button type="button" class="sheet-option ${state.spatial === sp.id ? 'is-selected' : ''}" data-pick-spatial="${sp.id}"><span>${sp.label}<span class="sheet-option-sub">${sp.desc}</span></span><span>${state.spatial === sp.id ? '✓' : ''}</span></button>`).join('')}</div>`;
        } else if (kind === 'find-confirm') {
          titleEl.textContent = '防入耳震伤安全确认';
          renderFindConfirmBody(bodyEl);
        } else if (kind === 'states') {
          titleEl.textContent = '七态实时演示';
          bodyEl.innerHTML = `
            <div class="sheet-state-grid">
              ${DEMO_STATES.map((st) => `<button type="button" class="sheet-state-btn ${GLOBAL.demoState === st.id ? 'is-selected' : ''}" data-pick-demo-state="${st.id}">${st.label}</button>`).join('')}
            </div>
          `;
        } else if (kind === 'settings') {
          titleEl.textContent = '外观、降级与辅助设置';
          bodyEl.innerHTML = `<div class="sheet-list">
            <label class="sheet-option" style="cursor:pointer"><span>深海外观<span class="sheet-option-sub">独立切换浅海或深海视觉风格</span></span><input type="checkbox" switch class="ios-switch" data-setting="dark" ${state.theme === 'dark' ? 'checked' : ''} /></label>
            <label class="sheet-option" style="cursor:pointer"><span>减少透明效果<span class="sheet-option-sub">关闭折射与模糊，回退高对比纯色面</span></span><input type="checkbox" switch class="ios-switch" data-setting="alpha" ${GLOBAL.reduceTransparency ? 'checked' : ''} /></label>
            <label class="sheet-option" style="cursor:pointer"><span>减弱动态效果<span class="sheet-option-sub">冻结背景气泡、体积光与陀螺仪</span></span><input type="checkbox" switch class="ios-switch" data-setting="motion" ${GLOBAL.reduceMotion ? 'checked' : ''} /></label>
            <div class="sheet-state-grid" style="margin-top:4px">
              ${TIER_OPTIONS.map((tr) => `<button type="button" class="sheet-state-btn ${GLOBAL.tier === tr.id ? 'is-selected' : ''}" data-pick-tier="${tr.id}">${tr.label}</button>`).join('')}
            </div>
          </div>`;
        }

        backdropEl.classList.add('is-open');
        backdropEl.setAttribute('aria-hidden', 'false');
        const firstFocusable = cardEl.querySelector('button, input, [tabindex="0"]');
        if (firstFocusable) firstFocusable.focus();
      }

      function closeSheet() {
        const wasOpen = state.activeSheet !== null;
        state.activeSheet = null;
        state.findRinging = false;
        const b = ref('sheet-backdrop');
        b.classList.remove('is-open');
        b.setAttribute('aria-hidden', 'true');
        if (wasOpen && state.lastFocusEl && typeof state.lastFocusEl.focus === 'function') {
          state.lastFocusEl.focus();
          state.lastFocusEl = null;
        }
      }

      function applyDemoState(demoId) {
        state.loading = false;
        state.batteryOverride = null;
        state.connected = true;
        state.volLocked = false;
        state.findRinging = false;

        if (demoId === 'loading') {
          state.loading = true;
          closeSheet();
        } else if (demoId === 'unknown') {
          state.batteryOverride = 'unknown';
          closeSheet();
        } else if (demoId === 'low') {
          state.batteryOverride = 'low';
          closeSheet();
        } else if (demoId === 'offline') {
          state.connected = false;
          closeSheet();
        } else if (demoId === 'vol-locked') {
          state.volLocked = true;
          closeSheet();
        } else if (demoId === 'find-confirm') {
          updateDockLens(1, false);
        } else {
          updateDockLens(0, false);
          closeSheet();
        }

        renderBattery();
        updateHeroMeta();
        updateModeUI(false);
        updateVolumeUI();
        updateBentoAndDock();

        if (demoId === 'find-confirm') {
          openSheet('find-confirm');
        }
        requestAnimationFrame(() => {
          syncDiveBgLayout();
          glassEngine.syncAll();
        });
      }

      // 0.00px Left-Edge Zero-Gap Volume Slider
      const sliderEl = ref('vol-slider');
      function setVolumeFromX(clientX) {
        if (state.volLocked) return;
        const rect = sliderEl.getBoundingClientRect();
        const thumbW = parseFloat(getComputedStyle(sliderEl).getPropertyValue('--thumb-w')) || 40;
        const raw = (clientX - rect.left - thumbW / 2) / Math.max(1, rect.width - thumbW);
        state.volume = Math.round(Math.max(0, Math.min(1, raw)) * 100);
        updateVolumeUI();
      }
      sliderEl.addEventListener('pointerdown', (e) => {
        if (state.volLocked) {
          showToast('音量已锁定，请先解锁');
          return;
        }
        sliderEl.setPointerCapture(e.pointerId);
        sliderEl.classList.add('is-dragging');
        setVolumeFromX(e.clientX);
      });
      sliderEl.addEventListener('pointermove', (e) => {
        if (sliderEl.classList.contains('is-dragging')) setVolumeFromX(e.clientX);
      });
      sliderEl.addEventListener('pointerup', () => sliderEl.classList.remove('is-dragging'));
      sliderEl.addEventListener('pointercancel', () => sliderEl.classList.remove('is-dragging'));
      sliderEl.addEventListener('keydown', (e) => {
        if (state.volLocked) {
          if (['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
            showToast('音量已锁定，请先解锁');
            e.preventDefault();
          }
          return;
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { state.volume = Math.min(100, state.volume + 5); updateVolumeUI(); e.preventDefault(); }
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { state.volume = Math.max(0, state.volume - 5); updateVolumeUI(); e.preventDefault(); }
        else if (e.key === 'Home') { state.volume = 0; updateVolumeUI(); e.preventDefault(); }
        else if (e.key === 'End') { state.volume = 100; updateVolumeUI(); e.preventDefault(); }
      });

      root.addEventListener('click', (e) => {
        const modeBtn = e.target.closest('.mode-btn');
        if (modeBtn) {
          if (modeBtn.dataset.mode && modeBtn.dataset.mode !== state.mode) {
            state.mode = modeBtn.dataset.mode;
            updateModeUI(true);
            updateBentoAndDock();
          }
          return;
        }

        const ft = e.target.closest('[data-find-target]');
        if (ft) {
          state.findTarget = ft.dataset.findTarget;
          renderFindConfirmBody(ref('sheet-body'));
          return;
        }

        const ds = e.target.closest('[data-pick-demo-state]');
        if (ds) {
          setDemoState(ds.dataset.pickDemoState);
          return;
        }

        const tr = e.target.closest('[data-pick-tier]');
        if (tr) {
          setTier(tr.dataset.pickTier);
          openSheet('settings');
          return;
        }

        const actEl = e.target.closest('[data-action]');
        if (actEl) {
          const a = actEl.dataset.action;
          if (a === 'open-devices') openSheet('devices', actEl);
          else if (a === 'open-settings') openSheet('settings', actEl);
          else if (a === 'open-states') openSheet('states', actEl);
          else if (a === 'open-eq') openSheet('eq', actEl);
          else if (a === 'open-spatial') openSheet('spatial', actEl);
          else if (a === 'close-sheet') closeSheet();
          else if (a === 'toggle-vol-lock') {
            state.volLocked = !state.volLocked;
            updateVolumeUI();
            showToast(state.volLocked ? '音量已锁定' : '音量已解锁');
          } else if (a === 'cycle-depth') {
            updateDockLens(0, state.dockIdx !== 0);
            state.mode = 'anc';
            state.ancDepthIdx = (state.ancDepthIdx + 1) % ANC_DEPTHS.length;
            updateModeUI(false);
            updateBentoAndDock();
            showToast(`已切换为${ANC_DEPTHS[state.ancDepthIdx]}降噪`);
          } else if (a === 'find-buds') {
            updateDockLens(1, state.dockIdx !== 1);
            state.findRinging = false;
            openSheet('find-confirm', actEl);
          } else if (a === 'confirm-find-ring') {
            state.findRinging = true;
            renderFindConfirmBody(ref('sheet-body'));
            showToast('查找提示音已启动');
          } else if (a === 'stop-find-ring') {
            state.findRinging = false;
            closeSheet();
            showToast('已停止播放查找提示音');
          } else if (a === 'toggle-multi') {
            updateDockLens(2, state.dockIdx !== 2);
            state.multipoint = !state.multipoint;
            updateBentoAndDock();
            showToast(state.multipoint ? '已开启双设备连接' : '已关闭双设备连接');
          } else if (a === 'reconnect') {
            state.connected = true;
            GLOBAL.demoState = 'normal';
            syncDemoStateBtns();
            renderBattery();
            updateHeroMeta();
            requestAnimationFrame(() => glassEngine.syncAll());
            showToast(`已重新连接${DEVICES[state.deviceIdx].name}`);
          } else if (a === 'toggle-disconnect') {
            state.connected = !state.connected;
            GLOBAL.demoState = state.connected ? 'normal' : 'offline';
            syncDemoStateBtns();
            renderBattery();
            updateHeroMeta();
            closeSheet();
            requestAnimationFrame(() => glassEngine.syncAll());
            showToast(state.connected ? '设备已连接' : '已断开连接');
          }
          return;
        }

        const pd = e.target.closest('[data-pick-device]');
        if (pd) {
          state.deviceIdx = Number(pd.dataset.pickDevice);
          state.connected = true;
          state.loading = false;
          state.batteryOverride = null;
          GLOBAL.demoState = 'normal';
          syncDemoStateBtns();
          renderBattery();
          updateHeroMeta();
          closeSheet();
          showToast(`已切换至${DEVICES[state.deviceIdx].name}`);
          return;
        }
        const pe = e.target.closest('[data-pick-eq]');
        if (pe) {
          state.eqPreset = pe.dataset.pickEq;
          state.eqBands = [...EQ_PRESETS[state.eqPreset].bands];
          updateBentoAndDock();
          openSheet('eq');
          return;
        }
        const ps = e.target.closest('[data-pick-spatial]');
        if (ps) {
          state.spatial = ps.dataset.pickSpatial;
          updateBentoAndDock();
          closeSheet();
          return;
        }
        if (e.target === ref('sheet-backdrop')) closeSheet();
      });

      root.addEventListener('input', (e) => {
        const bi = e.target.closest('[data-band-idx]');
        if (bi) {
          const idx = Number(bi.dataset.bandIdx);
          const val = Number(bi.value);
          state.eqBands[idx] = val;
          state.eqPreset = 'custom';
          const dbEl = root.querySelector(`[data-band-db="${idx}"]`);
          if (dbEl) dbEl.textContent = val > 0 ? `+${val}dB` : `${val}dB`;
          const pathEl = ref('sheet-eq-path');
          if (pathEl) pathEl.setAttribute('d', buildEqPath(state.eqBands, 280, 64));
          qa('.eq-chip').forEach((c) => c.classList.remove('is-active'));
          updateBentoAndDock();
        }
      });

      root.addEventListener('change', (e) => {
        if (e.target === ref('inear-switch')) {
          state.inEar = e.target.checked;
          showToast(state.inEar ? '入耳检测已开启' : '入耳检测已关闭');
        } else if (e.target.dataset.setting === 'dark') {
          applyAppearance(e.target.checked ? 'dark' : 'light');
          syncAppearanceBtns();
        } else if (e.target.dataset.setting === 'alpha') {
          setReduceTransparency(e.target.checked);
        } else if (e.target.dataset.setting === 'motion') {
          setReduceMotion(e.target.checked);
        }
      });

      function applyAppearance(mode, initialDepth) {
        state.appearance = mode;
        root.dataset.appearance = mode;
        if (mode === 'light') {
          state.theme = 'light';
          state.diveDepth = 0;
          root.dataset.theme = 'light';
          frameEl.dataset.theme = 'light';
          scrollEl.scrollTop = 0;
        } else if (mode === 'dark') {
          state.theme = 'dark';
          state.diveDepth = 1;
          root.dataset.theme = 'dark';
          frameEl.dataset.theme = 'dark';
          scrollEl.scrollTop = 0;
        } else {
          state.theme = 'light';
          root.dataset.theme = 'light';
          frameEl.dataset.theme = isSecondary ? 'dark' : 'light';
          const targetD = initialDepth != null ? initialDepth : (isSecondary ? 1.0 : 0.0);
          requestAnimationFrame(() => {
            const maxS = Math.max(1, scrollEl.scrollHeight - scrollEl.clientHeight);
            scrollEl.scrollTop = Math.round(maxS * targetD);
            syncDiveAppearance(targetD);
            glassEngine.syncAll();
            if (GLOBAL.reduceMotion) renderScene(true);
          });
          syncDiveAppearance(targetD);
        }
        if (GLOBAL.reduceMotion) renderScene(true);
      }

      renderBattery();
      updateHeroMeta();
      updateModeUI(false);
      updateDockLens(0, false);
      updateVolumeUI();
      updateBentoAndDock();
      registerStaticGlass();
      resizeCanvases();

      const inst = {
        root,
        frameEl,
        state,
        bubbles,
        soundwave,
        lightSensor,
        scrollEl,
        resize: resizeCanvases,
        step: stepScene,
        render: renderScene,
        applyAppearance,
        applyDemoState,
        setDiveDepth(d) {
          applyAppearance('dive', d);
          const maxS = Math.max(1, scrollEl.scrollHeight - scrollEl.clientHeight);
          scrollEl.scrollTop = Math.round(maxS * d);
          syncDiveAppearance(d);
          renderScene(false);
        },
        setTheme(t) { applyAppearance(t); },
        setVolume(v) {
          state.volume = Math.max(0, Math.min(100, v));
          updateVolumeUI();
        },
        openSheet,
        closeSheet
      };

      instances.push(inst);
      return inst;
    }

    document.querySelectorAll('.phone-frame').forEach(createAppInstance);

    function syncPresetBtns() {
      document.querySelectorAll('[data-set-preset]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.setPreset === GLOBAL.preset);
      });
      const lbl = document.getElementById('stage-brand-label');
      if (lbl) lbl.textContent = `WearEars·${THEME_LABELS[GLOBAL.preset]}`;
    }

    function syncAppearanceBtns() {
      document.querySelectorAll('[data-set-appearance]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.setAppearance === GLOBAL.appearance);
      });
    }

    function syncDemoStateBtns() {
      document.querySelectorAll('[data-demo-state]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.demoState === GLOBAL.demoState);
      });
      const cur = DEMO_STATES.find((s) => s.id === GLOBAL.demoState) || DEMO_STATES[0];
      const lbl = document.getElementById('state-demo-current');
      if (lbl) lbl.textContent = `当前：${cur.label}（${cur.desc}）`;
    }

    function setAppearance(mode) {
      GLOBAL.appearance = mode;
      if (mode === 'dive') {
        instances[0]?.applyAppearance('dive', 0.0);
        instances[1]?.applyAppearance('dive', 1.0);
      } else {
        instances.forEach((inst) => inst.applyAppearance(mode));
      }
      syncAppearanceBtns();
    }

    function setPreset(nextPreset) {
      if (!THEME_LABELS[nextPreset]) return;
      GLOBAL.preset = nextPreset;
      document.body.dataset.preset = nextPreset;
      glassEngine.setMode(nextPreset);
      instances.forEach((inst) => {
        inst.root.dataset.preset = nextPreset;
        inst.resize();
      });
      syncPresetBtns();
      requestAnimationFrame(() => glassEngine.syncAll());
      if (GLOBAL.reduceMotion) instances.forEach((inst) => inst.render(true));
    }

    function setDemoState(demoId) {
      if (!DEMO_STATES.some((s) => s.id === demoId)) return;
      GLOBAL.demoState = demoId;
      instances.forEach((inst, idx) => {
        // For find-confirm modal on desktop dual view, open on primary and keep secondary clear or open both
        if (demoId === 'find-confirm' && idx === 1) {
          inst.applyDemoState('normal');
          inst.openSheet('find-confirm');
        } else {
          inst.applyDemoState(demoId);
        }
      });
      syncDemoStateBtns();
    }

    function setTier(tier) {
      if (!['flagship', 'standard', 'legacy'].includes(tier)) return;
      GLOBAL.tier = tier;
      instances.forEach((inst) => {
        inst.root.dataset.tier = tier;
      });
    }

    function setReduceMotion(on) {
      GLOBAL.reduceMotion = Boolean(on);
      const btn = document.getElementById('btn-reduce-motion');
      btn.classList.toggle('is-active', GLOBAL.reduceMotion);
      btn.setAttribute('aria-pressed', String(GLOBAL.reduceMotion));
      instances.forEach((inst) => {
        inst.root.classList.toggle('reduce-motion', GLOBAL.reduceMotion);
        if (GLOBAL.reduceMotion) inst.render(true);
      });
    }

    function setReduceTransparency(on) {
      GLOBAL.reduceTransparency = Boolean(on);
      const btn = document.getElementById('btn-reduce-alpha');
      btn.classList.toggle('is-active', GLOBAL.reduceTransparency);
      btn.setAttribute('aria-pressed', String(GLOBAL.reduceTransparency));
      instances.forEach((inst) => inst.root.classList.toggle('reduce-transparency', GLOBAL.reduceTransparency));
    }

    function setSimulatedGyro(on) {
      GLOBAL.simGyro = Boolean(on);
      const btn = document.getElementById('btn-sim-gyro');
      btn.classList.toggle('is-active', GLOBAL.simGyro);
      btn.setAttribute('aria-pressed', String(GLOBAL.simGyro));
      instances.forEach((inst) => inst.lightSensor.setSimulatedTilt(GLOBAL.simGyro));
    }

    function toggleStateTray(forceOpen) {
      const tray = document.getElementById('state-demo-tray');
      const btn = document.getElementById('btn-state-bar');
      const open = forceOpen != null ? Boolean(forceOpen) : !tray.classList.contains('is-open');
      tray.classList.toggle('is-open', open);
      tray.setAttribute('aria-hidden', String(!open));
      btn.classList.toggle('is-active', open);
      btn.setAttribute('aria-expanded', String(open));
    }

    document.querySelectorAll('[data-set-preset]').forEach((btn) => {
      btn.addEventListener('click', () => setPreset(btn.dataset.setPreset));
    });
    document.querySelectorAll('[data-set-appearance]').forEach((btn) => {
      btn.addEventListener('click', () => setAppearance(btn.dataset.setAppearance));
    });
    document.querySelectorAll('[data-demo-state]').forEach((btn) => {
      btn.addEventListener('click', () => setDemoState(btn.dataset.demoState));
    });

    document.getElementById('btn-state-bar').addEventListener('click', () => toggleStateTray());
    document.getElementById('btn-close-state-bar').addEventListener('click', () => toggleStateTray(false));
    document.getElementById('btn-sim-gyro').addEventListener('click', () => setSimulatedGyro(!GLOBAL.simGyro));
    document.getElementById('btn-replay-bubbles').addEventListener('click', () => {
      setReduceMotion(false);
      instances.forEach((inst) => inst.bubbles.resetEntrance());
    });
    document.getElementById('btn-reduce-motion').addEventListener('click', () => setReduceMotion(!GLOBAL.reduceMotion));
    document.getElementById('btn-reduce-alpha').addEventListener('click', () => setReduceTransparency(!GLOBAL.reduceTransparency));

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        let closedAny = false;
        instances.forEach((inst) => {
          if (inst.state.activeSheet) {
            inst.closeSheet();
            closedAny = true;
          }
        });
        if (!closedAny) toggleStateTray(false);
      }
    });

    window.addEventListener('resize', () => {
      instances.forEach((inst) => inst.resize());
      glassEngine.syncAll();
    });

    syncPresetBtns();
    syncAppearanceBtns();
    syncDemoStateBtns();

    global.__WEAREARS_PREVIEW__ = {
      instances,
      glassEngine,
      setPreset,
      setAppearance,
      setDemoState,
      setTier,
      setSimulatedGyro,
      toggleStateTray,
      replayBubbles() { instances.forEach((inst) => inst.bubbles.resetEntrance()); },
      fastForward(seconds) {
        const steps = Math.max(1, Math.round(seconds / 0.025));
        for (let i = 0; i < steps; i++) instances.forEach((inst) => inst.step(0.025, i === steps - 1));
      },
      setReduceMotion,
      setReduceTransparency
    };

    let lastTs = performance.now();
    function tick(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      if (!GLOBAL.reduceMotion) {
        for (let i = 0; i < instances.length; i++) instances[i].step(dt, true);
      }
      requestAnimationFrame(tick);
    }

    if (GLOBAL.reduceMotion) setReduceMotion(true);
    else instances.forEach((inst) => inst.render(false));
    requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileController);
  } else {
    initMobileController();
  }
})(window);
