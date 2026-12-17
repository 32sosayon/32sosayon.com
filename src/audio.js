/**
 * Pure Web Audio API procedural soundscape:
 * - Harmonic binaural drone tuned to altitude & resonance
 * - Filtered atmospheric wind proportional to flight speed
 * - Crystalline pentatonic chimes on collecting orbs / portals
 * - Deep resonant sub-pulse on shockwave (F key)
 */
export class CosmicAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.initialized = false;

    this.droneOsc1 = null;
    this.droneOsc2 = null;
    this.droneOsc3 = null;
    this.droneFilter = null;
    this.droneGain = null;

    this.windFilter = null;
    this.windGain = null;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.42 : 0.0;
    this.master.connect(this.ctx.destination);

    // 1. Harmonic Drone (432 Hz / 216 Hz / 108 Hz root + fifth)
    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = "lowpass";
    this.droneFilter.frequency.value = 340;
    this.droneFilter.Q.value = 2.2;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.22;

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = "sawtooth";
    this.droneOsc1.frequency.value = 108.0;

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = "triangle";
    this.droneOsc2.frequency.value = 162.0; // Perfect fifth

    this.droneOsc3 = this.ctx.createOscillator();
    this.droneOsc3.type = "sine";
    this.droneOsc3.frequency.value = 216.0;

    this.droneOsc1.connect(this.droneFilter);
    this.droneOsc2.connect(this.droneFilter);
    this.droneOsc3.connect(this.droneFilter);
    this.droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.master);

    this.droneOsc1.start();
    this.droneOsc2.start();
    this.droneOsc3.start();

    // 2. Atmospheric Wind / Hyperspace Rush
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
    this.windFilter.frequency.value = 240;
    this.windFilter.Q.value = 1.4;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.03;

    noise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    noise.start();

    this.initialized = true;
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(flag ? 0.42 : 0.0, this.ctx.currentTime, 0.08);
    }
  }

  update(altitude, speed, boost, resonance, nearestEntityDist) {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    // Altitude shifts harmonic root smoothly
    const altNorm = Math.min(1, Math.max(0, altitude / 22000));
    const root = 108.0 + altNorm * 36.0 + boost * 14.0;
    this.droneOsc1.frequency.setTargetAtTime(root, now, 0.15);
    this.droneOsc2.frequency.setTargetAtTime(root * 1.5, now, 0.15);
    this.droneOsc3.frequency.setTargetAtTime(root * 2.0 + resonance * 4.0, now, 0.15);

    const entityProximity = nearestEntityDist < 1200 ? 1.0 - nearestEntityDist / 1200 : 0.0;
    const cutoff = 260 + altNorm * 580 + boost * 650 + entityProximity * 480;
    this.droneFilter.frequency.setTargetAtTime(cutoff, now, 0.12);

    const speedNorm = Math.min(1.0, speed / 900);
    this.windFilter.frequency.setTargetAtTime(220 + speedNorm * 950 + boost * 700, now, 0.1);
    this.windGain.gain.setTargetAtTime(0.02 + speedNorm * 0.11 + boost * 0.08, now, 0.1);
  }

  playChime(pitchMultiplier = 1.0) {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const pentatonic = [432, 486, 540, 648, 729, 864];
    const baseFreq = pentatonic[Math.floor(Math.random() * pentatonic.length)] * pitchMultiplier;

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(baseFreq, now);
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(baseFreq * 1.5, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.15);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.master);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.2);
    osc2.stop(now + 1.2);
  }

  playPulse() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.9);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 1.1);
  }
}
