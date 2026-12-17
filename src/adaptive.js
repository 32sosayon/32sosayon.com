/**
 * Adaptive photorealism algorithm:
 * 1. Auto-tunes render scale against frame times to maximize visual sharpness while avoiding drops.
 * 2. Applies user overrides (preset, quality, fractal intensity) persisted in localStorage.
 */
export const PRESETS = {
  photoreal: {
    label: "Fotorrealismo Máximo",
    intensity: 0.18,
    quality: "auto",
  },
  cinematic: {
    label: "Cinematográfico",
    intensity: 0.35,
    quality: "0.9",
  },
  cosmic: {
    label: "Viaje Cósmico DMT",
    intensity: 0.85,
    quality: "0.7",
  },
};

const STORAGE_KEY = "ascension_user_algo_v1";

export class AdaptivePhotorealController {
  constructor(profile = null) {
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
    const cores = Number(navigator.hardwareConcurrency || 4);
    const memory = Number(navigator.deviceMemory || 4);

    this.targetFps = profile?.target_fps ?? (isMobile ? 45 : 55);
    this.minScale = Math.max(0.45, Math.min(0.8, profile?.min_render_scale ?? 0.5));
    this.maxScale = Math.max(this.minScale, Math.min(1.0, profile?.max_render_scale ?? 1.0));

    this.mode = "auto"; // "auto" | "manual"
    this.preset = "photoreal";
    const hardwareScale = isMobile
      ? (cores <= 4 || memory <= 4 ? 0.60 : 0.70)
      : (cores <= 4 ? 0.72 : 0.82);
    this.scale = Math.max(this.minScale, Math.min(this.maxScale, hardwareScale));
    this.intensity = profile?.default_fractal_intensity ?? 0.22;

    this._windowTime = 0;
    this._windowFrames = 0;
    this._cooldown = 0;

    this.loadUserPreferences();
  }

  loadUserPreferences() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.mode === "manual" || saved.mode === "auto") {
        this.mode = saved.mode;
      }
      if (typeof saved.scale === "number") {
        this.scale = Math.max(this.minScale, Math.min(this.maxScale, saved.scale));
      }
      if (typeof saved.intensity === "number") {
        this.intensity = Math.max(0, Math.min(1, saved.intensity));
      }
      if (saved.preset && PRESETS[saved.preset]) {
        this.preset = saved.preset;
      }
    } catch {
      // Ignore storage errors
    }
  }

  saveUserPreferences() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          mode: this.mode,
          scale: this.scale,
          intensity: this.intensity,
          preset: this.preset,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  setUserQuality(value) {
    if (value === "auto") {
      this.mode = "auto";
    } else {
      const num = parseFloat(value);
      if (!Number.isNaN(num)) {
        this.mode = "manual";
        this.scale = Math.max(this.minScale, Math.min(this.maxScale, num));
      }
    }
    this.saveUserPreferences();
  }

  setUserIntensity(val) {
    this.intensity = Math.max(0, Math.min(1, val));
    this.saveUserPreferences();
  }

  applyPreset(name) {
    const p = PRESETS[name];
    if (!p) return;
    this.preset = name;
    this.intensity = p.intensity;
    this.setUserQuality(p.quality);
  }

  resetTiming() {
    this._windowTime = 0;
    this._windowFrames = 0;
    this._cooldown = Math.min(this._cooldown, 0.25);
  }

  /**
   * Samples live frame delta and returns true if renderScale changed.
   */
  tick(dt) {
    if (this.mode !== "auto") return false;
    if (!Number.isFinite(dt) || dt <= 0 || dt > 0.25) {
      this.resetTiming();
      return false;
    }
    this._windowTime += dt;
    this._windowFrames += 1;
    if (this._cooldown > 0) this._cooldown -= dt;

    if (this._windowTime < 1.5 || this._cooldown > 0) return false;

    const avgFps = this._windowFrames / this._windowTime;
    this._windowTime = 0;
    this._windowFrames = 0;

    let nextScale = this.scale;
    if (avgFps < this.targetFps - 12 && this.scale > this.minScale) {
      nextScale = Math.max(this.minScale, Number((this.scale - 0.08).toFixed(2)));
    } else if (avgFps > this.targetFps + 4 && this.scale < this.maxScale) {
      nextScale = Math.min(this.maxScale, Number((this.scale + 0.05).toFixed(2)));
    }

    if (nextScale !== this.scale) {
      this.scale = nextScale;
      this._cooldown = 2.0;
      return true;
    }
    return false;
  }
}
