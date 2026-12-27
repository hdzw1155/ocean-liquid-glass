/**
 * 组件与七态实验室控制器 (showcases/component-lab.html)
 * 复用 ../design-system/ 共享引擎，实测纯水晶vs凸透镜、0.00px零缝滑块、七态、三档降级、200%/320px压测
 */
(function (global) {
  'use strict';

  const PRESET_ORDER = ['crystal', 'soundwave', 'deepsea', 'lens'];
  const THEME_ORDER = ['light', 'dark'];
  const STATE_LABELS = {
    normal: '稳态',
    loading: '骨架加载与3点等待',
    empty: '空白态',
    unknown: '未知“—”态',
    offline: '离线重连态',
    permission: '权限缺失/失败态',
    danger: '安全确认弹窗态'
  };

  const state = {
    preset: 'crystal',
    theme: 'light',
    tier: 'flagship',
    simGyro: false,
    reduceMotion: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    reduceTransparency: false,
    showGrid: true,
    targetShift: 0,
    volume: 72,
    volLocked: false,
    demoModeIdx: 2,
    activeState: 'normal',
    pendingSwitch: false,
    stressMode: '390-100'
  };

  const body = document.body;
  const bgCanvas = document.getElementById('lab-bg-canvas');
  const bgCtx = bgCanvas.getContext('2d');
  const defsEl = document.getElementById('wearears-filter-defs');

  // 主引擎（供全页玻璃卡片复用，随全局四材质切换）
  const mainGlassEngine = new global.WearEarsGlassEngine(defsEl);
  // 实验一双独立引擎：左侧锁死纯水晶、右侧锁死厚壁磨砂凸透镜
  const crystalGlassEngine = new global.WearEarsGlassEngine(defsEl);
  crystalGlassEngine.setMode('crystal');
  const lensGlassEngine = new global.WearEarsGlassEngine(defsEl);
  lensGlassEngine.setMode('lens');

  const bubbles = new global.WearEarsBubbleSystem(window.innerWidth, window.innerHeight);
  const lightEngine = new global.WearEarsOpticalLight();
  const lightSensor = new global.WearEarsLightSensor(body, window, () => state.reduceMotion);

  const toastEl = document.getElementById('lab-toast');
  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-open');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-open'), 1900);
  }

  let cw = window.innerWidth;
  let ch = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function glideLens(lensEl, idx, onStateChange) {
    if (!lensEl) return;
    lensEl.style.setProperty('--active-idx', String(idx));
    if (!state.reduceMotion && !state.reduceTransparency) {
      lensEl.classList.add('is-gliding');
      if (onStateChange) onStateChange(true);
      clearTimeout(lensEl._glideTimer);
      lensEl._glideTimer = setTimeout(() => {
        lensEl.classList.remove('is-gliding');
        if (onStateChange) onStateChange(false);
      }, 360);
    }
  }

  /* ========================================================================
     实验一：背景校准靶环与彩泡绘制（纯水晶 vs 凸透镜）
     ======================================================================== */
  const cCrystal = document.getElementById('canvas-target-crystal');
  const cLens = document.getElementById('canvas-target-lens');

  function drawCalibrationTarget(canvas, t) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
    }

    const ctx = canvas.getContext('2d');
    const isDark = state.theme === 'dark';
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    // 高对比度基底，方便直观看出边缘折射与中心凸镜放大
    const bg = ctx.createLinearGradient(0, 0, w, h);
    if (isDark) {
      bg.addColorStop(0, '#071426');
      bg.addColorStop(0.5, '#0b1e36');
      bg.addColorStop(1, '#06101e');
    } else {
      bg.addColorStop(0, '#eaf4ff');
      bg.addColorStop(0.5, '#ddecfc');
      bg.addColorStop(1, '#d3e5f8');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5 + state.targetShift;
    const cy = h * 0.5;

    // 校准网格线（跨越玻璃边界，清晰展示边缘折弯）
    if (state.showGrid) {
      ctx.strokeStyle = isDark ? 'rgba(116, 212, 255, 0.24)' : 'rgba(0, 102, 230, 0.18)';
      ctx.lineWidth = 1;
      for (let x = ((state.targetShift % 22) + 22) % 22; x < w; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 12; y < h; y += 22) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }

    // 同心校准靶环（突出凸透镜放大与边缘扭曲对比）
    const radii = [26, 52, 78, 106, 134];
    radii.forEach((rad, i) => {
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.lineWidth = i % 2 === 0 ? 2.4 : 1.5;
      ctx.strokeStyle = isDark
        ? (i % 2 === 0 ? 'rgba(56, 224, 248, 0.72)' : 'rgba(130, 176, 255, 0.45)')
        : (i % 2 === 0 ? 'rgba(0, 112, 243, 0.55)' : 'rgba(18, 184, 198, 0.48)');
      ctx.stroke();
    });

    // 两条斜向校准色带穿过玻璃倒角
    ctx.lineWidth = 10;
    ctx.strokeStyle = isDark ? 'rgba(46, 230, 214, 0.42)' : 'rgba(0, 112, 243, 0.28)';
    ctx.beginPath();
    ctx.moveTo(cx - 160, cy + 95);
    ctx.lineTo(cx + 160, cy - 95);
    ctx.stroke();

    // 缓慢穿梭的校准彩泡
    const drift = state.reduceMotion ? 0 : Math.sin(t * 0.9) * 34;
    const orbList = [
      { x: cx - 86 + drift, y: cy - 36, r: 22, c: isDark ? 'rgba(56, 189, 248, 0.68)' : 'rgba(0, 112, 243, 0.48)' },
      { x: cx + 92 - drift * 0.8, y: cy + 38, r: 26, c: isDark ? 'rgba(45, 212, 191, 0.62)' : 'rgba(18, 184, 198, 0.46)' },
      { x: cx + drift * 0.5, y: cy - 64, r: 15, c: isDark ? 'rgba(167, 139, 250, 0.66)' : 'rgba(99, 102, 241, 0.42)' }
    ];
    for (const o of orbList) {
      const g = ctx.createRadialGradient(o.x - o.r * 0.3, o.y - o.r * 0.3, 2, o.x, o.y, o.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, o.c);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function updateOpticsProbes() {
    const pC = document.getElementById('pane-crystal');
    const pL = document.getElementById('pane-lens');
    const outC = document.getElementById('probe-crystal');
    const outL = document.getElementById('probe-lens');
    if (pC && outC) {
      const fC = pC.dataset.glassId ? document.getElementById(pC.dataset.glassId) : null;
      const fw = fC ? fC.getAttribute('width') : '—';
      const fh = fC ? fC.getAttribute('height') : '—';
      outC.textContent = `${Math.round(pC.offsetWidth)}×${Math.round(pC.offsetHeight)} · SVG ${fw}×${fh}`;
    }
    if (pL && outL) {
      const fL = pL.dataset.glassId ? document.getElementById(pL.dataset.glassId) : null;
      const fw = fL ? fL.getAttribute('width') : '—';
      const fh = fL ? fL.getAttribute('height') : '—';
      outL.textContent = `${Math.round(pL.offsetWidth)}×${Math.round(pL.offsetHeight)} · SVG ${fw}×${fh}`;
    }
  }

  /* ========================================================================
     实验二：0.00px左沿零缝水滴滑块实测
     ======================================================================== */
  const volSlider = document.getElementById('lab-vol-slider');
  const volFill = document.getElementById('lab-vol-fill');
  const volDrop = document.getElementById('lab-vol-droplet');
  const volValEl = document.getElementById('lab-vol-val');
  const volLockBtn = document.getElementById('lab-vol-lock');
  const lockIc = document.getElementById('lab-lock-ic');

  function measureSliderGap() {
    const fr = volFill.getBoundingClientRect();
    const dr = volDrop.getBoundingClientRect();
    const gap = Math.abs(fr.right - dr.left);
    document.getElementById('m-fill-r').textContent = fr.right.toFixed(2);
    document.getElementById('m-drop-l').textContent = dr.left.toFixed(2);
    document.getElementById('m-gap').textContent = gap.toFixed(2);
    document.getElementById('slider-gap-badge').textContent = `左沿间隙 ${gap.toFixed(2)}px`;
  }

  function setVolume(v) {
    state.volume = Math.max(0, Math.min(100, Math.round(v)));
    const ratio = state.volume / 100;
    volSlider.style.setProperty('--ratio', ratio.toFixed(4));
    volSlider.setAttribute('aria-valuenow', String(state.volume));
    volValEl.textContent = state.volLocked ? `${state.volume}% · 已锁` : `${state.volume}%`;
    document.querySelectorAll('[data-vol]').forEach((b) => {
      b.classList.toggle('is-active', Number(b.dataset.vol) === state.volume);
    });
    requestAnimationFrame(measureSliderGap);
  }

  function updateVolFromClientX(clientX) {
    if (state.volLocked) return;
    const rect = volSlider.getBoundingClientRect();
    const thumbW = volDrop.offsetWidth || 40;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left - thumbW / 2) / Math.max(1, rect.width - thumbW)));
    setVolume(ratio * 100);
  }

  volSlider.addEventListener('pointerdown', (e) => {
    if (state.volLocked) { showToast('音量已锁定，点击右侧解锁'); return; }
    volSlider.setPointerCapture(e.pointerId);
    volSlider.classList.add('is-dragging');
    volSlider._drag = true;
    updateVolFromClientX(e.clientX);
  });
  volSlider.addEventListener('pointermove', (e) => {
    if (volSlider._drag) updateVolFromClientX(e.clientX);
  });
  const endDrag = () => {
    volSlider._drag = false;
    volSlider.classList.remove('is-dragging');
    requestAnimationFrame(measureSliderGap);
  };
  volSlider.addEventListener('pointerup', endDrag);
  volSlider.addEventListener('pointercancel', endDrag);

  volSlider.addEventListener('keydown', (e) => {
    if (state.volLocked) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setVolume(state.volume + 5); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setVolume(state.volume - 5); }
    else if (e.key === 'Home') { e.preventDefault(); setVolume(0); }
    else if (e.key === 'End') { e.preventDefault(); setVolume(100); }
  });

  document.querySelectorAll('[data-vol]').forEach((b) => {
    b.addEventListener('click', () => {
      if (state.volLocked) { showToast('请先解除音量锁定'); return; }
      setVolume(Number(b.dataset.vol));
    });
  });

  volLockBtn.addEventListener('click', () => {
    state.volLocked = !state.volLocked;
    volLockBtn.classList.toggle('is-active', state.volLocked);
    volLockBtn.setAttribute('aria-pressed', String(state.volLocked));
    volSlider.classList.toggle('is-locked', state.volLocked);
    lockIc.innerHTML = state.volLocked
      ? '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
      : '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 7.6-1.6"/>';
    setVolume(state.volume);
  });

  // 防发灰分段胶囊
  const demoLens = document.getElementById('lab-demo-lens');
  const segStateLabel = document.getElementById('seg-filter-state');
  function setDemoMode(idx) {
    state.demoModeIdx = idx;
    document.querySelectorAll('[data-demo-mode]').forEach((b) => {
      const active = Number(b.dataset.demoMode) === idx;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-checked', String(active));
    });
    glideLens(demoLens, idx, (gliding) => {
      segStateLabel.textContent = gliding ? '滑行 · 瞬时SVG折射' : '静息 · 纯CSS防发灰';
    });
  }
  document.querySelectorAll('[data-demo-mode]').forEach((b) => {
    b.addEventListener('click', () => setDemoMode(Number(b.dataset.demoMode)));
  });

  /* ========================================================================
     实验三：七态切换器（含焦点归还模态框）
     ======================================================================== */
  const stateStage = document.getElementById('state-stage');
  const stateActiveLabel = document.getElementById('state-active-label');
  const modalScrim = document.getElementById('lab-safety-modal');
  const modalCancel = document.getElementById('modal-cancel');
  const modalConfirm = document.getElementById('modal-confirm');
  let modalTriggerEl = null;

  function openSafetyModal(triggerEl) {
    modalTriggerEl = triggerEl || document.activeElement;
    modalScrim.hidden = false;
    modalCancel.focus();
  }

  function closeSafetyModal(confirmed) {
    modalScrim.hidden = true;
    if (confirmed) showToast('已发送寻机提示音（模拟）');
    if (modalTriggerEl && typeof modalTriggerEl.focus === 'function') {
      modalTriggerEl.focus();
    }
  }

  modalCancel.addEventListener('click', () => closeSafetyModal(false));
  modalConfirm.addEventListener('click', () => closeSafetyModal(true));
  modalScrim.addEventListener('click', (e) => {
    if (e.target === modalScrim) closeSafetyModal(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modalScrim.hidden) closeSafetyModal(false);
  });

  function renderSevenState(kind) {
    state.activeState = kind;
    stateActiveLabel.textContent = `当前：${STATE_LABELS[kind] || '稳态'}`;
    document.querySelectorAll('[data-state]').forEach((btn) => {
      const active = btn.dataset.state === kind;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (kind === 'normal') {
      stateStage.innerHTML = `
        <div class="st-card">
          <div class="st-head">
            <span class="st-device"><span class="st-dot"></span>QCY MeloBuds Pro</span>
            <span class="lab-mode-chip">已连接 · 深度降噪</span>
          </div>
          <div class="st-batt-row tabular-nums">
            <div class="st-batt-box"><span class="st-batt-lbl">左耳</span><strong class="st-batt-val">86%</strong><div class="st-bar"><div class="st-bar-fill" style="width:86%"></div></div></div>
            <div class="st-batt-box"><span class="st-batt-lbl">右耳</span><strong class="st-batt-val">92%</strong><div class="st-bar"><div class="st-bar-fill" style="width:92%"></div></div></div>
            <div class="st-batt-box"><span class="st-batt-lbl">充电盒 ⚡</span><strong class="st-batt-val">64%</strong><div class="st-bar"><div class="st-bar-fill" style="width:64%"></div></div></div>
          </div>
        </div>
      `;
    } else if (kind === 'loading') {
      stateStage.innerHTML = `
        <div class="st-card">
          <div class="st-head">
            <span class="lg-skeleton" style="width:170px;height:20px"></span>
            <span class="lab-mode-chip">读取协议电量中</span>
          </div>
          <div class="st-batt-row">
            <div class="st-batt-box"><span class="lg-skeleton" style="width:44px;height:12px"></span><span class="lg-skeleton" style="width:64px;height:24px"></span><span class="lg-skeleton" style="width:100%;height:5px"></span></div>
            <div class="st-batt-box"><span class="lg-skeleton" style="width:44px;height:12px"></span><span class="lg-skeleton" style="width:64px;height:24px"></span><span class="lg-skeleton" style="width:100%;height:5px"></span></div>
            <div class="st-batt-box"><span class="lg-skeleton" style="width:52px;height:12px"></span><span class="lg-skeleton" style="width:64px;height:24px"></span><span class="lg-skeleton" style="width:100%;height:5px"></span></div>
          </div>
          <div class="st-actions">
            <button type="button" class="st-btn-primary" id="btn-sim-pending">
              ${state.pendingSwitch ? '<span class="lg-dots" aria-label="下发中"><span></span><span></span><span></span></span><span>等待回执</span>' : '模拟下发切档（3点等待）'}
            </button>
          </div>
        </div>
      `;
      const pendingBtn = document.getElementById('btn-sim-pending');
      if (pendingBtn) {
        pendingBtn.addEventListener('click', () => {
          if (state.pendingSwitch) return;
          state.pendingSwitch = true;
          renderSevenState('loading');
          setTimeout(() => {
            state.pendingSwitch = false;
            if (state.activeState === 'loading') renderSevenState('loading');
            showToast('收到设备回执，3点等待态结束');
          }, 800);
        });
      }
    } else if (kind === 'empty') {
      stateStage.innerHTML = `
        <div class="st-empty-box">
          <span class="st-device"><span class="st-dot is-off"></span>暂未绑定耳机设备</span>
          <h3>先配对蓝牙耳机</h3>
          <p>请先在系统蓝牙中完成耳机配对，再返回此页面一键添加并读取协议能力。</p>
          <button type="button" class="st-btn-primary" id="btn-add-dev">添加附近耳机</button>
        </div>
      `;
      document.getElementById('btn-add-dev').addEventListener('click', () => {
        showToast('已模拟绑定 QCY MeloBuds Pro');
        renderSevenState('normal');
      });
    } else if (kind === 'unknown') {
      stateStage.innerHTML = `
        <div class="st-card">
          <div class="st-head">
            <span class="st-device"><span class="st-dot"></span>QCY MeloBuds Pro</span>
            <span class="lab-mode-chip">充电盒未开盖 · 诚实标“—”</span>
          </div>
          <div class="st-batt-row tabular-nums">
            <div class="st-batt-box"><span class="st-batt-lbl">左耳</span><strong class="st-batt-val">86%</strong><div class="st-bar"><div class="st-bar-fill" style="width:86%"></div></div></div>
            <div class="st-batt-box"><span class="st-batt-lbl">右耳</span><strong class="st-batt-val">92%</strong><div class="st-bar"><div class="st-bar-fill" style="width:92%"></div></div></div>
            <div class="st-batt-box"><span class="st-batt-lbl">充电盒（未获取）</span><strong class="st-batt-val">—</strong><div class="st-bar"><div class="st-bar-fill" style="width:0%"></div></div></div>
          </div>
        </div>
      `;
    } else if (kind === 'offline') {
      stateStage.innerHTML = `
        <div class="st-card">
          <div class="st-head">
            <span class="st-device"><span class="st-dot is-off"></span>设备已断开连接</span>
            <button type="button" class="st-btn-primary" id="btn-st-reconnect">重新连接</button>
          </div>
          <div class="st-disabled-controls" aria-disabled="true">
            <span class="st-disabled-pill">降噪模式（不可用）</span>
            <span class="st-disabled-pill">媒体音量（不可用）</span>
            <span class="st-disabled-pill">本机均衡器（不可用）</span>
          </div>
        </div>
      `;
      document.getElementById('btn-st-reconnect').addEventListener('click', () => {
        showToast('重新连接成功');
        renderSevenState('normal');
      });
    } else if (kind === 'permission') {
      stateStage.innerHTML = `
        <div class="st-empty-box">
          <span class="st-device"><span class="st-dot is-warn"></span>缺少「附近蓝牙设备」权限</span>
          <h3>无法读取耳机私有协议状态</h3>
          <p>系统已拒绝蓝牙扫描与连接权限，导致电量与降噪档位读取失败。授予后立即恢复。</p>
          <div class="st-actions">
            <button type="button" class="st-btn-primary" id="btn-grant-perm">前往授权</button>
            <button type="button" class="lab-chip-btn" id="btn-retry-perm">重新检测</button>
          </div>
        </div>
      `;
      document.getElementById('btn-grant-perm').addEventListener('click', () => {
        showToast('权限已授予，恢复稳态');
        renderSevenState('normal');
      });
      document.getElementById('btn-retry-perm').addEventListener('click', () => {
        showToast('权限检测完成');
      });
    } else if (kind === 'danger') {
      stateStage.innerHTML = `
        <div class="st-empty-box">
          <span class="st-device"><span class="st-dot is-danger"></span>听觉安全护栏 · 查找耳机</span>
          <h3>高分贝提示音需要二次确认</h3>
          <p>涉及听力安全的操作绝不在桌面微件暴露单点触发，必须在主控端二次确认未佩戴耳机。</p>
          <button type="button" class="lab-danger-btn" id="btn-open-safety">查找耳机（弹出安全确认）</button>
        </div>
      `;
      const btnOpen = document.getElementById('btn-open-safety');
      btnOpen.addEventListener('click', () => openSafetyModal(btnOpen));
    }
  }

  document.querySelectorAll('[data-state]').forEach((btn) => {
    btn.addEventListener('click', () => renderSevenState(btn.dataset.state));
  });

  /* ========================================================================
     实验四：三档设备降级联动
     ======================================================================== */
  document.querySelectorAll('[data-page-tier]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tier = btn.dataset.pageTier;
      body.dataset.tier = state.tier;
      document.querySelectorAll('[data-page-tier]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.pageTier === state.tier);
      });
      showToast(`整页已切换至 ${state.tier} 档位`);
    });
  });

  /* ========================================================================
     实验五：200%大字与320px窄屏压测
     ======================================================================== */
  const stressFrame = document.getElementById('stress-frame');
  const stressBadge = document.getElementById('stress-overflow-badge');

  function measureStressOverflow() {
    const ov = Math.max(0, stressFrame.scrollWidth - stressFrame.clientWidth);
    stressBadge.textContent = `水平溢出 ${ov}px`;
  }

  document.querySelectorAll('[data-stress]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.stressMode = btn.dataset.stress;
      stressFrame.dataset.stressMode = state.stressMode;
      document.querySelectorAll('[data-stress]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.stress === state.stressMode);
      });
      setTimeout(measureStressOverflow, 260);
    });
  });

  /* ========================================================================
     全局状态同步与主动画循环
     ======================================================================== */
  const presetLens = document.getElementById('lab-preset-lens');
  const themeLens = document.getElementById('lab-theme-lens');

  function syncGlobalUI() {
    body.dataset.preset = state.preset;
    body.dataset.theme = state.theme;
    body.dataset.tier = state.tier;
    body.classList.toggle('reduce-motion', state.reduceMotion);
    body.classList.toggle('reduce-transparency', state.reduceTransparency);

    mainGlassEngine.setMode(state.preset);

    // 同步独立作用域的浅海/深海主题，同时锁死各自材质与档位
    document.getElementById('optics-stage-crystal').dataset.theme = state.theme;
    document.getElementById('optics-stage-lens').dataset.theme = state.theme;
    document.querySelectorAll('.tier-host').forEach((el) => {
      el.dataset.theme = state.theme;
      el.dataset.preset = state.preset;
    });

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

    const btnGyro = document.getElementById('lab-btn-gyro');
    const btnMotion = document.getElementById('lab-btn-motion');
    const btnAlpha = document.getElementById('lab-btn-alpha');
    btnGyro.classList.toggle('is-active', state.simGyro);
    btnGyro.setAttribute('aria-pressed', String(state.simGyro));
    btnMotion.classList.toggle('is-active', state.reduceMotion);
    btnMotion.setAttribute('aria-pressed', String(state.reduceMotion));
    btnAlpha.classList.toggle('is-active', state.reduceTransparency);
    btnAlpha.setAttribute('aria-pressed', String(state.reduceTransparency));

    crystalGlassEngine.syncAll();
    lensGlassEngine.syncAll();
    mainGlassEngine.syncAll();
    updateOpticsProbes();
    renderAll(state.reduceMotion);
  }

  function resizeAll() {
    cw = Math.max(300, window.innerWidth);
    ch = Math.max(400, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    bgCanvas.width = Math.round(cw * dpr);
    bgCanvas.height = Math.round(ch * dpr);
    bubbles.resize(cw, ch);
    mainGlassEngine.syncAll();
    crystalGlassEngine.syncAll();
    lensGlassEngine.syncAll();
    updateOpticsProbes();
    measureSliderGap();
    measureStressOverflow();
  }

  function renderAll(still) {
    const isDark = state.theme === 'dark';
    const list = still ? bubbles.getStillSnapshot() : bubbles.bubbles;
    const activeList = list.filter((b) => !b.dying);
    const t = still ? 0 : bubbles.elapsed;

    bgCtx.save();
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    global.WearEarsBackdrop.renderBackdrop(bgCtx, cw, ch, { isDark, theme: state.preset, t });
    bubbles.render(bgCtx, { isDark, theme: state.preset, list });

    if (state.preset === 'crystal') {
      lightEngine.renderPrismSunbeam(bgCtx, cw, ch, { isDark, t, bubbles: activeList, hitX: cw * 0.24, hitY: ch * 0.24 });
    } else if (state.preset === 'deepsea') {
      lightEngine.renderOceanSunShafts(bgCtx, cw, ch, { isDark, t, bubbles: activeList });
    }
    bgCtx.restore();

    drawCalibrationTarget(cCrystal, t);
    drawCalibrationTarget(cLens, t);
  }

  // 注册玻璃节点：避免在已启用SVG滤镜的父容器内嵌套子SVG滤镜（遵守Skia防发灰禁令）
  crystalGlassEngine.register(document.getElementById('pane-crystal'), {
    bevel: 16, crystalBlur: 2.0, lensBlur: 14.0, sat: 1.56, bright: 1.05, scales: [26, 18, 10]
  });
  lensGlassEngine.register(document.getElementById('pane-lens'), {
    bevel: 16, crystalBlur: 2.0, lensBlur: 14.0, sat: 1.48, bright: 1.06, scales: [26, 18, 10]
  });

  document.querySelectorAll('.lab-topbar, #lab-controls, #lab-states, #lab-stress, #tier-card-flagship').forEach((el) => {
    const isPill = el.classList.contains('glass-pill');
    mainGlassEngine.register(el, {
      bevel: isPill ? 12 : 16,
      crystalBlur: 2.2,
      lensBlur: 14.0,
      sat: 1.52,
      bright: 1.04,
      scales: isPill ? [20, 14, 8] : [24, 16, 9]
    });
  });

  // 顶栏事件
  document.querySelectorAll('[data-preset]').forEach((b) => {
    b.addEventListener('click', () => { state.preset = b.dataset.preset; syncGlobalUI(); });
  });
  document.querySelectorAll('[data-theme]').forEach((b) => {
    b.addEventListener('click', () => { state.theme = b.dataset.theme; syncGlobalUI(); });
  });
  document.getElementById('lab-btn-gyro').addEventListener('click', () => {
    state.simGyro = !state.simGyro;
    lightSensor.setSimulatedTilt(state.simGyro);
    syncGlobalUI();
  });
  document.getElementById('lab-btn-motion').addEventListener('click', () => {
    state.reduceMotion = !state.reduceMotion;
    syncGlobalUI();
  });
  document.getElementById('lab-btn-alpha').addEventListener('click', () => {
    state.reduceTransparency = !state.reduceTransparency;
    syncGlobalUI();
  });

  // 实验一交互
  document.getElementById('lab-target-shift').addEventListener('input', (e) => {
    state.targetShift = Number(e.target.value) || 0;
    drawCalibrationTarget(cCrystal, bubbles.elapsed);
    drawCalibrationTarget(cLens, bubbles.elapsed);
  });
  const btnGrid = document.getElementById('lab-btn-grid');
  btnGrid.addEventListener('click', () => {
    state.showGrid = !state.showGrid;
    btnGrid.classList.toggle('is-active', state.showGrid);
    btnGrid.setAttribute('aria-pressed', String(state.showGrid));
    drawCalibrationTarget(cCrystal, bubbles.elapsed);
    drawCalibrationTarget(cLens, bubbles.elapsed);
  });

  window.addEventListener('resize', resizeAll);

  // 暴露审计探针钩子
  global.__REF_LAB__ = {
    state,
    setPreset(p) { if (PRESET_ORDER.includes(p)) { state.preset = p; syncGlobalUI(); } },
    setTheme(t) { if (THEME_ORDER.includes(t)) { state.theme = t; syncGlobalUI(); } },
    setState(s) { if (STATE_LABELS[s]) renderSevenState(s); },
    setVolume,
    measureSliderGap,
    openSafetyModal
  };

  let lastTs = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    if (!state.reduceMotion) {
      lightSensor.step(dt);
      bubbles.step(dt, { theme: state.preset, isDark: state.theme === 'dark', audioMode: 'anc', volume: state.volume, connected: true });
      renderAll(false);
    }
    requestAnimationFrame(tick);
  }

  renderSevenState('normal');
  setDemoMode(2);
  setVolume(72);
  resizeAll();
  syncGlobalUI();
  requestAnimationFrame(tick);
})(window);
