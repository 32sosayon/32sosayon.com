import { createNoise3DTexture } from "./noise3d.js";
import { VERTEX_SHADER, FRAGMENT_SHADER } from "./shaders.js";
import { CosmicWorld } from "./world.js";
import { CosmicAudio } from "./audio.js";
import { GodotBridge } from "./bridge.js";
import { AdaptivePhotorealController } from "./adaptive.js";
import { PerfProbe } from "./perfProbe.js";
import { SpectrumHUD } from "./hudVisualizer.js";

const canvas = document.getElementById("gl-canvas");
const overlay = document.getElementById("overlay");
const hud = document.getElementById("hud");
const startBtn = document.getElementById("start-btn");
const autopilotBtn = document.getElementById("autopilot-btn");
const errorBox = document.getElementById("error-box");

const phaseNameEl = document.getElementById("phase-name");
const galaxyValEl = document.getElementById("galaxy-val");
const godotStatusEl = document.getElementById("godot-status");
const altitudeEl = document.getElementById("altitude-val");
const speedEl = document.getElementById("speed-val");
const fpsEl = document.getElementById("fps-val");
const resonanceBarEl = document.getElementById("resonance-bar");
const orbsEl = document.getElementById("orbs-val");
const portalsEl = document.getElementById("portals-val");
const breakthroughEl = document.getElementById("breakthrough-val");
const weaponModeEl = document.getElementById("weapon-mode-val");
const trackClockEl = document.getElementById("track-clock-val");
const spectrumMountEl = document.getElementById("spectrum-mount");
const toastEl = document.getElementById("toast");

const presetSelect = document.getElementById("preset-select");
const intensitySlider = document.getElementById("intensity-slider");
const qualitySelect = document.getElementById("quality-select");
const audioBtn = document.getElementById("audio-btn");
const psyBtn = document.getElementById("psy-btn");

let gl = null;
let program = null;
let vao = null;
let noiseTex = null;
let uniforms = {};

const world = new CosmicWorld();
const audio = new CosmicAudio();
const bridge = new GodotBridge("ws://127.0.0.1:8766");
const adaptive = new AdaptivePhotorealController();
const perfProbe = new PerfProbe(600);
const spectrumHud = new SpectrumHUD(16);
perfProbe.mount(document.body);
spectrumHud.mount(spectrumMountEl);

let isPlaying = false;
let contextLost = false;
let hudVisible = true;
let renderScale = adaptive.scale;
let intensity = adaptive.intensity;
let psyMode = 0.0;
let psyTarget = 0.0;
let webFrameIndex = 0;
let userChangedQuality = false;

const isLocalHost =
  location.hostname === "localhost" ||
  location.hostname === "127.0.0.1" ||
  location.hostname === "::1";
const godotEnabled = isLocalHost || new URLSearchParams(location.search).get("godot") === "1";

const input = {
  keys: Object.create(null),
  lookDeltaX: 0,
  lookDeltaY: 0,
  dragging: false,
  lastPointerX: null,
  lastPointerY: null,
};

// Preallocated uniform buffers
const entityBuf = new Float32Array(4 * 4);
const entityMetaBuf = new Float32Array(4 * 4);
const portalBuf = new Float32Array(6 * 4);
const portalMetaBuf = new Float32Array(6 * 4);
const orbBuf = new Float32Array(10 * 4);
const shotBuf = new Float32Array(6 * 4);

let toastTimeout = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2600);
}

bridge.onSyncStatus = (connected, rendererName) => {
  godotStatusEl.textContent = connected ? `GODOT: CONECTADO (${rendererName})` : "GODOT: STANDBY";
  if (connected) {
    showToast("Puente frame-a-frame conectado con Godot 4 Forward+");
  }
};

world.onEvent = (type, payload) => {
  if (type === "orb") {
    audio.playChime(1.0);
  } else if (type === "portal") {
    audio.playChime(1.33);
    showToast(`Portal #${payload} · ¡Sube el pulso!`);
  } else if (type === "phase") {
    audio.playChime(1.5);
    showToast(`Zona: ${payload}`);
  } else if (type === "pulse") {
    audio.playPulse();
  } else if (type === "fire") {
    audio.playLaser();
  } else if (type === "bh_hit") {
    audio.playPulse();
    showToast("¡Impacto en el disco de acreción del Agujero Negro!");
  } else if (type === "galaxy") {
    audio.playPulse();
    showToast(`Supernova · Saltando a Galaxia #${payload}`);
  }
};

function compileShader(glCtx, type, source) {
  const shader = glCtx.createShader(type);
  glCtx.shaderSource(shader, source);
  glCtx.compileShader(shader);
  if (!glCtx.getShaderParameter(shader, glCtx.COMPILE_STATUS)) {
    const info = glCtx.getShaderInfoLog(shader);
    glCtx.deleteShader(shader);
    throw new Error(`Error compilando shader: ${info}`);
  }
  return shader;
}

function initWebGL() {
  gl = canvas.getContext("webgl2", {
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
  });
  if (!gl) {
    throw new Error("Tu navegador no soporta WebGL2. Activa la aceleración por hardware.");
  }

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);

  program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program);
    throw new Error(`Error enlazando programa WebGL2: ${info}`);
  }

  vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  noiseTex = createNoise3DTexture(gl, 64);

  const names = [
    "uResolution",
    "uTime",
    "uCamPos",
    "uCamRight",
    "uCamUp",
    "uCamForward",
    "uFov",
    "uSpeed",
    "uBoost",
    "uIntensity",
    "uResonance",
    "uGalaxySeed",
    "uBass",
    "uHigh",
    "uPsyMode",
    "uNoise3D",
    "uEntities",
    "uEntityMeta",
    "uPortals",
    "uPortalMeta",
    "uOrbs",
    "uShots",
    "uBlackHole",
    "uBlackHoleMeta",
    "uPulseOrigin",
    "uPulseRadius",
    "uPulseAlpha",
  ];
  for (const name of names) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }
}

function resizeCanvas() {
  if (!gl) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(320, Math.floor(window.innerWidth * dpr * renderScale));
  const h = Math.max(200, Math.floor(window.innerHeight * dpr * renderScale));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
  }
}

function uploadWorldUniforms(timeSec, speed) {
  gl.useProgram(program);
  gl.bindVertexArray(vao);

  gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
  gl.uniform1f(uniforms.uTime, timeSec);
  gl.uniform3fv(uniforms.uCamPos, world.pos);
  gl.uniform3fv(uniforms.uCamRight, world.right);
  gl.uniform3fv(uniforms.uCamUp, world.up);
  gl.uniform3fv(uniforms.uCamForward, world.forward);
  gl.uniform1f(uniforms.uFov, world.fov);
  gl.uniform1f(uniforms.uSpeed, speed);
  gl.uniform1f(uniforms.uBoost, world.boost);
  gl.uniform1f(uniforms.uIntensity, intensity);
  gl.uniform1f(uniforms.uResonance, world.resonance);
  gl.uniform1f(uniforms.uGalaxySeed, world.galaxySeed);
  gl.uniform1f(uniforms.uBass, audio.bass);
  gl.uniform1f(uniforms.uHigh, audio.high);
  gl.uniform1f(uniforms.uPsyMode, psyMode);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_3D, noiseTex);
  gl.uniform1i(uniforms.uNoise3D, 0);

  for (let i = 0; i < 4; i++) {
    const e = world.entities[i];
    const off = i * 4;
    if (e) {
      entityBuf[off] = e.pos[0];
      entityBuf[off + 1] = e.pos[1];
      entityBuf[off + 2] = e.pos[2];
      entityBuf[off + 3] = e.radius;

      entityMetaBuf[off] = e.type;
      entityMetaBuf[off + 1] = e.seed;
      entityMetaBuf[off + 2] = e.glow;
      entityMetaBuf[off + 3] = e.active;
    } else {
      entityMetaBuf[off + 3] = 0.0;
    }
  }
  gl.uniform4fv(uniforms.uEntities, entityBuf);
  gl.uniform4fv(uniforms.uEntityMeta, entityMetaBuf);

  for (let i = 0; i < 6; i++) {
    const p = world.portals[i];
    const off = i * 4;
    if (p) {
      portalBuf[off] = p.pos[0];
      portalBuf[off + 1] = p.pos[1];
      portalBuf[off + 2] = p.pos[2];
      portalBuf[off + 3] = p.radius;

      portalMetaBuf[off] = p.normal[0];
      portalMetaBuf[off + 1] = p.normal[1];
      portalMetaBuf[off + 2] = p.normal[2];
      portalMetaBuf[off + 3] = p.state;
    } else {
      portalMetaBuf[off + 3] = 0.0;
    }
  }
  gl.uniform4fv(uniforms.uPortals, portalBuf);
  gl.uniform4fv(uniforms.uPortalMeta, portalMetaBuf);

  for (let i = 0; i < 10; i++) {
    const o = world.orbs[i];
    const off = i * 4;
    if (o && o.active) {
      orbBuf[off] = o.pos[0];
      orbBuf[off + 1] = o.pos[1];
      orbBuf[off + 2] = o.pos[2];
      orbBuf[off + 3] = o.radius;
    } else {
      orbBuf[off + 3] = 0.0;
    }
  }
  gl.uniform4fv(uniforms.uOrbs, orbBuf);

  for (let i = 0; i < 6; i++) {
    const s = world.shots[i];
    const off = i * 4;
    if (s && s.life > 0) {
      shotBuf[off] = s.pos[0];
      shotBuf[off + 1] = s.pos[1];
      shotBuf[off + 2] = s.pos[2];
      shotBuf[off + 3] = s.radius;
    } else {
      shotBuf[off + 3] = 0.0;
    }
  }
  gl.uniform4fv(uniforms.uShots, shotBuf);

  gl.uniform4f(
    uniforms.uBlackHole,
    world.blackHolePos[0],
    world.blackHolePos[1],
    world.blackHolePos[2],
    world.blackHoleRadius
  );
  gl.uniform4f(
    uniforms.uBlackHoleMeta,
    world.blackHoleEnergy,
    world.supernovaFlash,
    1.0,
    0.0
  );

  gl.uniform3fv(uniforms.uPulseOrigin, world.pulseOrigin);
  gl.uniform1f(uniforms.uPulseRadius, world.pulseRadius);
  gl.uniform1f(uniforms.uPulseAlpha, world.pulseAlpha);
}

// --- Input & UI Handlers ---

window.addEventListener("resize", resizeCanvas);

window.addEventListener("keydown", (e) => {
  input.keys[e.code] = true;
  if (!isPlaying) return;

  if (e.code === "KeyF") {
    world.triggerPulse();
  } else if (e.code === "KeyX") {
    world.fireWeapon();
  } else if (e.code === "KeyG") {
    world.nextGalaxy();
  } else if (e.code === "Digit1") {
    world.jumpToPhase(0);
  } else if (e.code === "Digit2") {
    world.jumpToPhase(1);
  } else if (e.code === "Digit3") {
    world.jumpToPhase(2);
  } else if (e.code === "Digit4") {
    world.jumpToPhase(3);
  } else if (e.code === "KeyM") {
    toggleAudio();
  } else if (e.code === "KeyQ") {
    const name = world.cycleWeapon();
    if (weaponModeEl) weaponModeEl.textContent = `ARMA: ${name} [Q]`;
    showToast(`Arma activa: ${name}`);
  } else if (e.code === "KeyK") {
    togglePsyMode();
  } else if (e.code === "KeyT") {
    const on = perfProbe.toggle();
    showToast(on ? "Perf Probe ACTIVO (JSON exportable)" : "Perf Probe oculto");
  } else if (e.code === "KeyH") {
    hudVisible = !hudVisible;
    hud.classList.toggle("hidden", !hudVisible);
  } else if (e.code === "KeyP") {
    world.autopilot = !world.autopilot;
    syncAutopilotButton();
    showToast(world.autopilot ? "Piloto automático ACTIVADO" : "Control manual ACTIVADO");
  }
});

window.addEventListener("keyup", (e) => {
  input.keys[e.code] = false;
});

function tryPointerLock() {
  if (!canvas.requestPointerLock || document.pointerLockElement === canvas) return;
  try {
    const res = canvas.requestPointerLock();
    if (res && typeof res.catch === "function") {
      res.catch(() => {});
    }
  } catch {
    // Fallback works automatically without pointer lock
  }
}

canvas.addEventListener("mousedown", (e) => {
  if (!isPlaying) return;
  if (e.button === 0) {
    world.fireWeapon();
  }
  input.dragging = true;
  input.lastPointerX = e.clientX;
  input.lastPointerY = e.clientY;
  tryPointerLock();
});

window.addEventListener("mouseup", () => {
  input.dragging = false;
});

window.addEventListener("mousemove", (e) => {
  if (!isPlaying) return;
  if (document.pointerLockElement === canvas) {
    input.lookDeltaX += e.movementX;
    input.lookDeltaY += e.movementY;
  } else {
    // Smooth steering even when Chrome/iframe blocks pointer lock
    if (input.lastPointerX !== null && (input.dragging || e.buttons === 0)) {
      const dx = e.clientX - input.lastPointerX;
      const dy = e.clientY - input.lastPointerY;
      const mult = input.dragging ? 1.45 : 0.65;
      if (Math.abs(dx) < 120 && Math.abs(dy) < 120) {
        input.lookDeltaX += dx * mult;
        input.lookDeltaY += dy * mult;
      }
    }
    input.lastPointerX = e.clientX;
    input.lastPointerY = e.clientY;
  }
});

canvas.addEventListener(
  "touchstart",
  (e) => {
    if (!isPlaying || e.touches.length === 0) return;
    input.dragging = true;
    input.lastPointerX = e.touches[0].clientX;
    input.lastPointerY = e.touches[0].clientY;
  },
  { passive: true }
);

canvas.addEventListener(
  "touchmove",
  (e) => {
    if (!isPlaying || !input.dragging || e.touches.length === 0) return;
    const tx = e.touches[0].clientX;
    const ty = e.touches[0].clientY;
    input.lookDeltaX += (tx - input.lastPointerX) * 1.6;
    input.lookDeltaY += (ty - input.lastPointerY) * 1.6;
    input.lastPointerX = tx;
    input.lastPointerY = ty;
  },
  { passive: true }
);

canvas.addEventListener("touchend", () => {
  input.dragging = false;
});

function toggleAudio() {
  audio.init();
  audio.setEnabled(!audio.enabled);
  audioBtn.textContent = audio.enabled ? "Pista: ON" : "Pista: OFF";
}

audioBtn.addEventListener("click", toggleAudio);

function syncAutopilotButton() {
  autopilotBtn.textContent = `Piloto Automático: ${world.autopilot ? "ON" : "OFF"}`;
}

function formatQualityOption(scale) {
  const exact = String(scale);
  if ([...qualitySelect.options].some((opt) => opt.value === exact)) {
    return exact;
  }
  const fixed = Number(scale).toFixed(1);
  if ([...qualitySelect.options].some((opt) => opt.value === fixed)) {
    return fixed;
  }
  return "auto";
}

function syncAdaptiveControls() {
  renderScale = adaptive.scale;
  intensity = adaptive.intensity;
  intensitySlider.value = String(Math.round(intensity * 100));
  presetSelect.value = adaptive.preset;
  qualitySelect.value = adaptive.mode === "auto" ? "auto" : formatQualityOption(adaptive.scale);
  resizeCanvas();
}

async function loadColabProfile() {
  try {
    const res = await fetch("assets/photoreal_profile.json", { cache: "no-store" });
    if (!res.ok) return;
    const profile = await res.json();
    if (typeof profile.target_fps === "number") adaptive.targetFps = profile.target_fps;
    if (typeof profile.min_render_scale === "number") adaptive.minScale = profile.min_render_scale;
    if (typeof profile.max_render_scale === "number") adaptive.maxScale = profile.max_render_scale;
    // Apply Colab default only if user hasn't explicitly overridden in localStorage
    let hasSaved = false;
    try {
      hasSaved = Boolean(localStorage.getItem("ascension_user_algo_v1"));
    } catch {
      hasSaved = false;
    }
    if (!hasSaved && !userChangedQuality) {
      if (typeof profile.default_fractal_intensity === "number") {
        adaptive.intensity = profile.default_fractal_intensity;
      }
      syncAdaptiveControls();
    }
  } catch {
    // Fallback to local adaptive defaults
  }
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = String(s % 60).padStart(2, "0");
  return `${m}:${r}`;
}

function togglePsyMode() {
  psyTarget = psyTarget > 0.5 ? 0.0 : 1.0;
  if (psyBtn) {
    psyBtn.textContent = psyTarget > 0.5 ? "Kaleido: ON" : "Kaleido: OFF";
    psyBtn.classList.toggle("psy-active", psyTarget > 0.5);
  }
  showToast(psyTarget > 0.5 ? "Hiper-Kaleido Psicodélico ACTIVADO [K]" : "Hiper-Kaleido desactivado");
}

if (psyBtn) psyBtn.addEventListener("click", togglePsyMode);

presetSelect.addEventListener("change", () => {
  userChangedQuality = true;
  adaptive.applyPreset(presetSelect.value);
  psyTarget = presetSelect.value === "psychedelic" ? 1.0 : 0.0;
  if (psyBtn) {
    psyBtn.textContent = psyTarget > 0.5 ? "Kaleido: ON" : "Kaleido: OFF";
    psyBtn.classList.toggle("psy-active", psyTarget > 0.5);
  }
  syncAdaptiveControls();
  showToast(`Perfil aplicado: ${presetSelect.options[presetSelect.selectedIndex].text}`);
});

intensitySlider.addEventListener("input", () => {
  userChangedQuality = true;
  adaptive.setUserIntensity(parseFloat(intensitySlider.value) / 100);
  intensity = adaptive.intensity;
});

qualitySelect.addEventListener("change", () => {
  userChangedQuality = true;
  adaptive.setUserQuality(qualitySelect.value);
  renderScale = adaptive.scale;
  resizeCanvas();
});

autopilotBtn.addEventListener("click", () => {
  world.autopilot = !world.autopilot;
  syncAutopilotButton();
});

startBtn.addEventListener("click", () => {
  try {
    audio.startTrack();
  } catch {
    // Keep visual experience usable even if Web Audio is unavailable
  }
  if (godotEnabled) {
    bridge.connect();
  }
  isPlaying = true;
  overlay.classList.add("hidden");
  hud.classList.remove("hidden");
  showToast("Sube el pulso (32sosayon) · WASD volar · Clic/X disparar · 1-4 fases · G galaxia");
  tryPointerLock();
});

canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  contextLost = true;
  errorBox.textContent = "Contexto WebGL2 perdido temporalmente. Intentando restaurar…";
  errorBox.classList.remove("hidden");
});

canvas.addEventListener("webglcontextrestored", () => {
  try {
    initWebGL();
    contextLost = false;
    errorBox.classList.add("hidden");
    resizeCanvas();
    showToast("Contexto WebGL2 restaurado");
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.classList.remove("hidden");
  }
});

// --- Main Loop ---

let lastTime = null;
let fpsAcc = 0;
let fpsFrames = 0;
let currentFps = null;
let hudTick = 0;

function frame(now) {
  const dt = lastTime === null ? 0 : Math.max(0, (now - lastTime) * 0.001);
  lastTime = now;
  const timeSec = now * 0.001;
  webFrameIndex += 1;

  if (dt > 0) {
    fpsAcc += dt;
    fpsFrames += 1;
    if (fpsAcc >= 0.4) {
      currentFps = Math.round(fpsFrames / fpsAcc);
      fpsAcc = 0;
      fpsFrames = 0;
    }
  }

  let speed = 0;
  let nearestEntityDist = 99999;
  let phase = world.getPhaseInfo();

  if (isPlaying) {
    const step = world.update(dt, input);
    speed = step.speed;
    nearestEntityDist = step.nearestEntityDist;
    phase = step.phase;
    if (adaptive.tick(dt)) {
      renderScale = adaptive.scale;
    }
    audio.update(timeSec, world.pos[1], speed, world.boost);
    if (godotEnabled) bridge.sendFrame(webFrameIndex, world);
  } else {
    audio.update(timeSec, 185, 0, 0);
    world.yaw = Math.sin(timeSec * 0.07) * 0.35;
    world.pitch = 0.05 + Math.sin(timeSec * 0.11) * 0.04;
    world._updateCameraBasis();
  }

  const cpuStart = performance.now();
  psyMode += (psyTarget - psyMode) * Math.min(1, dt * 3.5);
  let drawMs = 0;
  if (!contextLost) {
    resizeCanvas();
    uploadWorldUniforms(timeSec, speed);
    const drawStart = performance.now();
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawMs = performance.now() - drawStart;
  }
  const cpuMs = performance.now() - cpuStart;
  perfProbe.record(now, cpuMs, drawMs, phase.name);

  hudTick += dt;
  if (isPlaying && hudTick >= 0.08) {
    hudTick = 0;
    phaseNameEl.textContent = phase.name;
    galaxyValEl.textContent = String(world.galaxySeed);
    altitudeEl.textContent = `${Math.round(world.pos[1]).toLocaleString("es-ES")} m`;
    speedEl.textContent = `${Math.round(speed)} m/s`;
    fpsEl.textContent = currentFps === null ? "--" : String(currentFps);
    const meter = Math.min(1.0, Math.max(world.resonance, audio.bass));
    resonanceBarEl.style.width = `${Math.round(meter * 100)}%`;
    spectrumHud.draw(audio, timeSec);
    perfProbe.renderHud();
    if (trackClockEl) {
      const prog = audio.getTrackProgress();
      trackClockEl.textContent = `${formatClock(prog.current)} / ${formatClock(prog.duration)}`;
    }
    orbsEl.textContent = String(world.orbsCollected);
    portalsEl.textContent = String(world.portalsCleared);
    breakthroughEl.textContent = `${world.breakthroughLevel.toFixed(1)}x`;
  }

  requestAnimationFrame(frame);
}

try {
  initWebGL();
  syncAdaptiveControls();
  loadColabProfile();
  resizeCanvas();
  requestAnimationFrame(frame);
} catch (err) {
  errorBox.textContent = err.message;
  errorBox.classList.remove("hidden");
  startBtn.disabled = true;
}
