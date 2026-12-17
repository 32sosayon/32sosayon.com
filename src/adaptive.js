const STORAGE_KEY = "motor32_dmt_v2";

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function deviceProfile() {
  const ua = navigator.userAgent || "";
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const cores = Number(navigator.hardwareConcurrency || 4);
  const memory = Number(navigator.deviceMemory || 4);
  const dpr = Math.min(Number(window.devicePixelRatio || 1), 3);

  let initialScale = mobile ? 0.68 : 0.86;
  let targetFps = mobile ? 45 : 58;

  if (cores <= 4) initialScale -= 0.08;
  if (memory <= 4) initialScale -= 0.07;
  if (dpr >= 2.5) initialScale -= 0.05;

  return {
    mobile,
    cores,
    memory,
    dpr,
    targetFps,
    initialScale: clamp(initialScale, 0.52, 0.92),
  };
}

export class AdaptivePhotorealController {
  constructor() {
    this.device = deviceProfile();
    this.mode = "auto";
    this.scale = this.device.initialScale;
    this.minScale = this.device.mobile ? 0.48 : 0.55;
    this.maxScale = this.device.mobile ? 0.88 : 1.0;
    this.targetFps = this.device.targetFps;

    this.quality = this._scaleToQuality(this.scale);
    this.tripStrength = 0.62;

    this._emaFrameMs = 1000 / this.targetFps;
    this._windowTime = 0;
    this._windowFrames = 0;
    this._cooldown = 0;
    this._stableWindows = 0;

    this.load();
  }

  _scaleToQuality(scale) {
    return clamp((scale - 0.45) / 0.55, 0, 1);
  }

  load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved || typeof saved !== "object") return;
      if (saved.mode === "auto" || saved.mode === "manual") this.mode = saved.mode;
      if (Number.isFinite(saved.scale)) this.scale = clamp(saved.scale, this.minScale, this.maxScale);
      if (Number.isFinite(saved.tripStrength)) this.tripStrength = clamp(saved.tripStrength, 0, 1);
      this.quality = this._scaleToQuality(this.scale);
    } catch {
      // Storage is optional.
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        mode: this.mode,
        scale: this.scale,
        tripStrength: this.tripStrength,
      }));
    } catch {
      // Storage is optional.
    }
  }

  setQuality(value) {
    if (value === "auto") {
      this.mode = "auto";
      this.resetTiming();
      this.save();
      return;
    }

    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return;

    this.mode = "manual";
    this.scale = clamp(parsed, this.minScale, this.maxScale);
    this.quality = this._scaleToQuality(this.scale);
    this.save();
  }

  setTripStrength(value) {
    this.tripStrength = clamp(value, 0, 1);
    this.save();
  }

  resetTiming() {
    this._windowTime = 0;
    this._windowFrames = 0;
    this._cooldown = Math.min(this._cooldown, 0.2);
    this._stableWindows = 0;
  }

  tick(dt) {
    if (this.mode !== "auto") return false;
    if (!Number.isFinite(dt) || dt <= 0 || dt > 0.25) {
      this.resetTiming();
      return false;
    }

    const frameMs = dt * 1000;
    this._emaFrameMs += (frameMs - this._emaFrameMs) * 0.08;
    this._windowTime += dt;
    this._windowFrames += 1;
    this._cooldown = Math.max(0, this._cooldown - dt);

    if (this._windowTime < 1.35 || this._cooldown > 0) return false;

    const fps = this._windowFrames / this._windowTime;
    const target = this.targetFps;
    this._windowTime = 0;
    this._windowFrames = 0;

    let next = this.scale;
    const severe = fps < target - 16 || this._emaFrameMs > 31;
    const low = fps < target - 7;
    const high = fps > target + 7 && this._emaFrameMs < 18.5;

    if (severe) {
      next = this.scale - 0.10;
      this._stableWindows = 0;
    } else if (low) {
      next = this.scale - 0.055;
      this._stableWindows = 0;
    } else if (high) {
      this._stableWindows += 1;
      if (this._stableWindows >= 2) {
        next = this.scale + 0.035;
        this._stableWindows = 0;
      }
    } else {
      this._stableWindows = Math.max(0, this._stableWindows - 1);
    }

    next = clamp(Number(next.toFixed(3)), this.minScale, this.maxScale);
    if (next === this.scale) return false;

    this.scale = next;
    this.quality = this._scaleToQuality(this.scale);
    this._cooldown = severe ? 1.1 : 1.8;
    return true;
  }

  get label() {
    if (this.mode === "manual") {
      if (this.scale >= 0.96) return "ULTRA";
      if (this.scale >= 0.84) return "ALTA";
      if (this.scale >= 0.68) return "MEDIA";
      return "RÁPIDA";
    }
    return "AUTO " + Math.round(this.scale * 100) + "%";
  }
}
