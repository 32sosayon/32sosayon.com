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
  psychedelic: {
    label: "Hiper-Kaleido Psicodélico",
    intensity: 1.0,
    quality: "0.7",
    psyMode: 1.0,
  },
};

const STORAGE_KEY = "ascension_user_algo_v1";

export class AdaptivePhotorealController {
  constructor(profile = null) {
    this.targetFps = profile?.target_fps ?? 55;
    this.minScale = profile?.min_render_scale ?? 0.5;
    this.maxScale = profile?.max_render_scale ?? 1.0;

    this.mode = "auto"; // "auto" | "manual"
    this.preset = "photoreal";
    this.scale = 0.78;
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
      if (typeof saved.scale === "number" && Number.isFinite(saved.scale)) {
        this.scale = Math.max(0.45, Math.min(1.0, saved.scale));
      }
      if (typeof saved.intensity === "number" && Number.isFinite(saved.intensity)) {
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
      if (Number.isFinite(num)) {
        this.mode = "manual";
        this.scale = Math.max(0.45, Math.min(1.0, num));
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

  /**
   * Samples live frame delta and returns true if renderScale changed.
   */
  tick(dt) {
    if (this.mode !== "auto") return false;
    if (!Number.isFinite(dt) || dt <= 0 || dt > 1.0) return false;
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
