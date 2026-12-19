/**
 * Audio engine for 32-SOSAYON:
 * - Plays original track `assets/Sube-el-pulso-32-Sosayon.mp3` routed through a live Web Audio AnalyserNode
 * - Measures sub-bass / dembow punch (38-145 Hz) + highs every frame to drive shaders, lasers & entities
 * - Includes an optional procedural 32sosayon Dembow/808 synth pulse when MP3 is muted or paused
 * - Generates plasma fire, chimes, and supernova bass drops
 */
export class CosmicAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.analyser = null;
    this.freqData = null;
    this.audioEl = null;
    this.mediaSource = null;

    this.enabled = true;
    this.trackPlaying = false;
    this.initialized = false;

    this.bass = 0.0;
    this.mid = 0.0;
    this.high = 0.0;
    this.beatPulse = 0.0;
    this._lastStep = -1;

    this.windFilter = null;
    this.windGain = null;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.65 : 0.0;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.72;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    this.master.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    // Connect 32sosayon MP3 track
    this.audioEl = new Audio("assets/Sube-el-pulso-32-Sosayon.mp3");
    this.audioEl.loop = true;
    this.audioEl.preload = "auto";
    this.audioEl.addEventListener("error", () => {
      this.trackPlaying = false;
    });
    this.audioEl.addEventListener("pause", () => {
      this.trackPlaying = false;
    });
    this.audioEl.addEventListener("playing", () => {
      this.trackPlaying = true;
    });
    this.mediaSource = this.ctx.createMediaElementSource(this.audioEl);
    const trackGain = this.ctx.createGain();
    trackGain.gain.value = 0.85;
    this.mediaSource.connect(trackGain);
    trackGain.connect(this.master);

    // Subtle atmospheric flight wind
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const out = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      out[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = "bandpass";
    this.windFilter.frequency.value = 260;
    this.windFilter.Q.value = 1.2;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.015;

    noise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    noise.start();

    this.initialized = true;
  }

  startTrack() {
    this.init();
    if (!this.audioEl || !this.enabled) return;
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    const p = this.audioEl.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        this.trackPlaying = true;
      }).catch(() => {
        this.trackPlaying = false;
      });
    } else {
      this.trackPlaying = true;
    }
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(flag ? 0.65 : 0.0, this.ctx.currentTime, 0.06);
    }
    if (this.audioEl) {
      if (flag && !this.trackPlaying) {
        this.startTrack();
      } else if (!flag && !this.audioEl.paused) {
        this.audioEl.pause();
        this.trackPlaying = false;
      }
    }
  }

  getTrackProgress() {
    if (!this.audioEl || !this.audioEl.duration) return { current: 0, duration: 43.39 };
    return { current: this.audioEl.currentTime, duration: this.audioEl.duration };
  }

  update(timeSec, altitude, speed, boost) {
    // Fallback procedural dembow pulse (104 BPM) when track isn't playing
    const bpm = 104.0;
    const stepFloat = (timeSec * bpm) / 60.0 * 4.0; // 16th notes
    const step = Math.floor(stepFloat) % 16;
    const frac = stepFloat - Math.floor(stepFloat);

    let measuredBass = 0;
    let measuredMid = 0;
    let measuredHigh = 0;

    if (this.initialized && this.analyser && this.freqData && this.trackPlaying) {
      this.analyser.getByteFrequencyData(this.freqData);
      // Bins 0..2 cover ~0-562 Hz at 48 kHz with fftSize=256 (sub/dembow punch)
      measuredBass = (this.freqData[0] + this.freqData[1] * 1.15 + this.freqData[2]) / (3 * 255);
      measuredMid = (this.freqData[4] + this.freqData[6] + this.freqData[8] + this.freqData[10]) / (4 * 255);
      measuredHigh = (this.freqData[16] + this.freqData[22] + this.freqData[30]) / (3 * 255);
    } else {
      // Dembow pattern: kick on 0, 4, 8, 12 + snare accent on 3, 6, 11, 14
      const isKick = step % 4 === 0;
      const isSnare = step === 3 || step === 6 || step === 11 || step === 14;
      measuredBass = isKick ? Math.exp(-frac * 4.5) * 0.85 : 0.12;
      measuredMid = isSnare ? Math.exp(-frac * 5.5) * 0.75 : 0.15;
      measuredHigh = (step % 2 === 0 ? 0.35 : 0.18) * Math.exp(-frac * 3.0);
    }

    this.bass += (measuredBass - this.bass) * 0.42;
    this.mid += (measuredMid - this.mid) * 0.35;
    this.high += (measuredHigh - this.high) * 0.35;
    this.beatPulse = Math.max(this.beatPulse * 0.88, this.bass);
    this._lastStep = step;

    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const speedNorm = Math.min(1.0, speed / 900);
    this.windFilter.frequency.setTargetAtTime(240 + speedNorm * 950 + boost * 750, now, 0.08);
    this.windGain.gain.setTargetAtTime(0.012 + speedNorm * 0.065 + boost * 0.055, now, 0.08);
  }

  playChime(pitchMultiplier = 1.0) {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const notes = [440, 523.25, 587.33, 659.25, 783.99, 880];
    const baseFreq = notes[Math.floor(Math.random() * notes.length)] * pitchMultiplier;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.06, now + 0.18);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.55);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  playLaser() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.16);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playPulse() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.75);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.9);
  }
}
