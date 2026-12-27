/**
 * Liquid Glass Design System · Cross-Platform 4-Layer Optical Light-Angle Driver
 * ------------------------------------------------------------------------------
 * Unified 4-Layer Priority Stack outputting --light-angle, --conic-angle, --mx, --my:
 *   1. Mobile Gyroscope / Gravity Tilt (DeviceOrientationEvent centered at 42° pitch)
 *      -> Android: Sensor.TYPE_ROTATION_VECTOR | iOS: CMMotionManager
 *   2. Touch / Pointer Contact Tracking (smooth spring-damped pull & release)
 *   3. Scroll-Linked Specular Sweep (also supports Watch crown scroll bias)
 *   4. Serene Idle Ambient Breathing (freezes cleanly under Reduced Motion)
 */
(function (global) {
  'use strict';

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  class WearEarsLightSensor {
    constructor(rootEl, scrollEl, isReducedMotion) {
      this.root = rootEl;
      this.scrollEl = scrollEl || null;
      this.isReducedMotion = typeof isReducedMotion === 'function' ? isReducedMotion : () => false;

      this.curX = -0.22;
      this.curY = -0.34;
      this.targetX = -0.22;
      this.targetY = -0.34;

      this.gyroActive = false;
      this.gyroX = 0;
      this.gyroY = 0;
      this.pointerActive = false;
      this.pointerX = -0.22;
      this.pointerY = -0.34;
      this.lastPointerTs = 0;
      this.scrollBiasY = 0;
      this.idleTime = 0;
      this.simTilt = false;

      this._bindEvents();
    }

    _bindEvents() {
      const updateFromPointer = (e) => {
        const r = this.root.getBoundingClientRect();
        if (r.width < 10 || r.height < 10) return;
        this.pointerX = clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5);
        this.pointerY = clamp((e.clientY - r.top) / r.height - 0.5, -0.5, 0.5);
        this.pointerActive = true;
        this.lastPointerTs = performance.now();
      };

      this._onPointerDown = (e) => {
        updateFromPointer(e);
        this._requestGyroIfNeeded();
      };
      this._onPointerMove = (e) => {
        if (e.pointerType === 'mouse' || e.buttons > 0) updateFromPointer(e);
      };
      this._onPointerRelease = () => {
        this.pointerActive = false;
      };

      this.root.addEventListener('pointerdown', this._onPointerDown, { passive: true });
      this.root.addEventListener('pointermove', this._onPointerMove, { passive: true });
      this.root.addEventListener('pointerup', this._onPointerRelease, { passive: true });
      this.root.addEventListener('pointercancel', this._onPointerRelease, { passive: true });
      this.root.addEventListener('pointerleave', this._onPointerRelease, { passive: true });

      if (this.scrollEl) {
        this._onScroll = () => {
          const maxScroll = Math.max(1, this.scrollEl.scrollHeight - this.scrollEl.clientHeight);
          this.scrollBiasY = ((this.scrollEl.scrollTop / maxScroll) - 0.5) * 0.24;
        };
        this.scrollEl.addEventListener('scroll', this._onScroll, { passive: true });
      }

      this._onDeviceOrientation = (e) => {
        if (e.gamma == null || e.beta == null) return;
        this.gyroX = clamp(e.gamma / 42, -0.5, 0.5);
        this.gyroY = clamp((e.beta - 42) / 42, -0.5, 0.5);
        this.gyroActive = true;
      };

      if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
        if (typeof DeviceOrientationEvent.requestPermission !== 'function') {
          window.addEventListener('deviceorientation', this._onDeviceOrientation, { passive: true });
        }
      }
    }

    _requestGyroIfNeeded() {
      if (this._gyroRequested) return;
      this._gyroRequested = true;
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission()
          .then((res) => {
            if (res === 'granted') {
              window.addEventListener('deviceorientation', this._onDeviceOrientation, { passive: true });
            }
          })
          .catch(() => {});
      }
    }

    setSimulatedTilt(on) {
      this.simTilt = Boolean(on);
    }

    setScrollBias(bias) {
      this.scrollBiasY = clamp(bias, -0.35, 0.35);
    }

    destroy() {
      if (this.root) {
        this.root.removeEventListener('pointerdown', this._onPointerDown);
        this.root.removeEventListener('pointermove', this._onPointerMove);
        this.root.removeEventListener('pointerup', this._onPointerRelease);
        this.root.removeEventListener('pointercancel', this._onPointerRelease);
        this.root.removeEventListener('pointerleave', this._onPointerRelease);
      }
      if (this.scrollEl && this._onScroll) {
        this.scrollEl.removeEventListener('scroll', this._onScroll);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('deviceorientation', this._onDeviceOrientation);
      }
    }

    step(dt) {
      if (this.isReducedMotion()) return;
      const now = performance.now();
      this.idleTime += Math.min(dt, 0.05);

      if (this.simTilt) {
        this.targetX = Math.sin(this.idleTime * 1.15) * 0.42;
        this.targetY = Math.sin(this.idleTime * 2.30) * 0.26 - 0.10;
      } else if (this.pointerActive || (now - this.lastPointerTs < 1800 && this.lastPointerTs > 0)) {
        this.targetX = this.pointerX;
        this.targetY = this.pointerY + this.scrollBiasY;
      } else if (this.gyroActive) {
        this.targetX = this.gyroX;
        this.targetY = this.gyroY + this.scrollBiasY;
      } else {
        this.targetX = -0.22 + Math.sin(this.idleTime * 0.45) * 0.14;
        this.targetY = -0.32 + Math.cos(this.idleTime * 0.36) * 0.10 + this.scrollBiasY;
      }

      const damping = 1 - Math.exp(-Math.min(dt, 0.05) * (this.pointerActive ? 11.0 : 5.5));
      this.curX = lerp(this.curX, this.targetX, damping);
      this.curY = lerp(this.curY, this.targetY, damping);

      const lightAngle = 135 + this.curX * 42 - this.curY * 26;
      const conicAngle = 28 + this.curX * 72 + this.curY * 42;
      const mxPct = (this.curX + 0.5) * 100;
      const myPct = (this.curY + 0.5) * 100;

      this.root.style.setProperty('--light-angle', `${lightAngle.toFixed(1)}deg`);
      this.root.style.setProperty('--conic-angle', `${conicAngle.toFixed(1)}deg`);
      this.root.style.setProperty('--mx', `${mxPct.toFixed(1)}%`);
      this.root.style.setProperty('--my', `${myPct.toFixed(1)}%`);
    }
  }

  global.WearEarsLightSensor = WearEarsLightSensor;
})(window);
