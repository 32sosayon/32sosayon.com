import { createNoise3DTexture } from "./noise3d.js";
import { CosmicWorld } from "./world.js";
import { CosmicAudio } from "./audio.js";
import { GodotBridge } from "./bridge.js";
import { AdaptivePhotorealController } from "./adaptive.js";

const canvas = document.getElementById("gl-canvas");
const boot = document.getElementById("boot");
const hud = document.getElementById("hud");
const startBtn = document.getElementById("start-btn");
const autoBtn = document.getElementById("auto-btn");
const errorBox = document.getElementById("error-box");
const phaseNameEl = document.getElementById("phase-name");
const altitudeEl = document.getElementById("altitude-val");
const speedEl = document.getElementById("speed-val");
const fpsEl = document.getElementById("fps-val");
const tripNameEl = document.getElementById("trip-name");
const tripBarEl = document.getElementById("trip-bar");
const resonanceEl = document.getElementById("resonance-val");
const qualityEl = document.getElementById("quality-val");
const toastEl = document.getElementById("toast");
const pulseBtn = document.getElementById("pulse-btn");
const boostBtn = document.getElementById("boost-btn");
const audioBtn = document.getElementById("audio-btn");
const tripSlider = document.getElementById("trip-slider");
const qualitySelect = document.getElementById("quality-select");

const world = new CosmicWorld();
const audio = new CosmicAudio();
const bridge = new GodotBridge("ws://127.0.0.1:8766");
const adaptive = new AdaptivePhotorealController();

tripSlider.value = String(Math.round(adaptive.tripStrength * 100));
qualitySelect.value = adaptive.mode === "auto" ? "auto" : String(adaptive.scale);
autoBtn.setAttribute("aria-pressed", String(world.autopilot));
autoBtn.textContent = "Piloto: " + (world.autopilot ? "ON" : "OFF");

const input = {
  keys: Object.create(null),
  lookDeltaX: 0,
  lookDeltaY: 0,
  dragging: false,
  pointerX: null,
  pointerY: null,
};

let gl = null;
let vao = null;
let noiseTex = null;
let sceneProgram = null;
let postProgram = null;
let sceneUniforms = null;
let postUniforms = null;
let sceneTexture = null;
let sceneFramebuffer = null;
let sceneWidth = 0;
let sceneHeight = 0;
let historyTextures = [null, null];
let historyFramebuffers = [null, null];
let historyWidth = 0;
let historyHeight = 0;
let historyWriteIndex = 0;
let historyValid = false;
let rendererReady = false;
let isPlaying = false;
let frameIndex = 0;
let lastTime = performance.now();
let currentFps = 60;
let fpsTime = 0;
let fpsFrames = 0;
let hudTime = 0;
let toastTimer = 0;

const entityBuf = new Float32Array(16);
const entityMetaBuf = new Float32Array(16);
const portalBuf = new Float32Array(24);
const portalMetaBuf = new Float32Array(24);
const orbBuf = new Float32Array(40);
const shotBuf = new Float32Array(24);

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove("hidden");
}

function clearError() {
  errorBox.classList.add("hidden");
  errorBox.textContent = "";
}

async function fetchText(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error("No se pudo cargar " + url + " (" + response.status + ")");
  return response.text();
}

function compileShader(type, source, label) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || "sin detalle";
    gl.deleteShader(shader);
    throw new Error("Shader " + label + ": " + log);
  }
  return shader;
}

function createProgram(vertexSource, fragmentSource, label) {
  const vs = compileShader(gl.VERTEX_SHADER, vertexSource, label + " vertex");
  const fs = compileShader(gl.FRAGMENT_SHADER, fragmentSource, label + " fragment");
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) || "sin detalle";
    gl.deleteProgram(program);
    throw new Error("Programa " + label + ": " + log);
  }
  return program;
}

function locations(program, names) {
  const out = {};
  for (const name of names) out[name] = gl.getUniformLocation(program, name);
  return out;
}

function deleteSceneTarget() {
  if (sceneTexture) gl.deleteTexture(sceneTexture);
  if (sceneFramebuffer) gl.deleteFramebuffer(sceneFramebuffer);
  sceneTexture = null;
  sceneFramebuffer = null;
  sceneWidth = 0;
  sceneHeight = 0;
}

function deleteHistoryTargets() {
  for (const texture of historyTextures) if (texture) gl.deleteTexture(texture);
  for (const fbo of historyFramebuffers) if (fbo) gl.deleteFramebuffer(fbo);
  historyTextures = [null, null];
  historyFramebuffers = [null, null];
  historyWidth = 0;
  historyHeight = 0;
  historyWriteIndex = 0;
  historyValid = false;
}

function allocateHistoryTargets(width, height) {
  if (historyTextures[0] && width === historyWidth && height === historyHeight) return;

  deleteHistoryTargets();
  historyWidth = width;
  historyHeight = height;

  for (let i = 0; i < 2; i += 1) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error("No se pudo crear el historial temporal.");
    }

    historyTextures[i] = texture;
    historyFramebuffers[i] = fbo;
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

function allocateSceneTarget(width, height) {
  if (sceneTexture && width === sceneWidth && height === sceneHeight) return;

  deleteSceneTarget();

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  let useHdr = Boolean(
    gl.getExtension("EXT_color_buffer_float") &&
    gl.getExtension("OES_texture_float_linear")
  );
  if (useHdr) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }

  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && useHdr) {
    useHdr = false;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }

  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteFramebuffer(fbo);
    gl.deleteTexture(texture);
    throw new Error("No se pudo crear el framebuffer de escena.");
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  sceneTexture = texture;
  sceneFramebuffer = fbo;
  sceneWidth = width;
  sceneHeight = height;
}

function resize() {
  if (!gl || !rendererReady) return;

  const mobileCap = adaptive.device.mobile ? 1.55 : 2.0;
  const dpr = Math.min(window.devicePixelRatio || 1, mobileCap);
  const width = Math.max(320, Math.floor(innerWidth * dpr));
  const height = Math.max(220, Math.floor(innerHeight * dpr));

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const sw = Math.max(256, Math.floor(width * adaptive.scale));
  const sh = Math.max(160, Math.floor(height * adaptive.scale));
  allocateSceneTarget(sw, sh);
  allocateHistoryTargets(width, height);
}

async function initRenderer() {
  rendererReady = false;
  clearError();
  startBtn.disabled = true;
  startBtn.textContent = "Cargando motor…";

  gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: "high-performance",
  });

  if (!gl) throw new Error("Este dispositivo no expone WebGL2 con aceleración por hardware.");

  const [vertex, sceneFrag, postFrag] = await Promise.all([
    fetchText("src/shaders/fullscreen.vert.glsl"),
    fetchText("src/shaders/scene.frag.glsl"),
    fetchText("src/shaders/post.frag.glsl"),
  ]);

  sceneProgram = createProgram(vertex, sceneFrag, "escena");
  postProgram = createProgram(vertex, postFrag, "postproceso");

  vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  noiseTex = createNoise3DTexture(gl, adaptive.device.mobile ? 48 : 64);

  sceneUniforms = locations(sceneProgram, [
    "uResolution", "uTime", "uCamPos", "uCamRight", "uCamUp", "uCamForward",
    "uFov", "uSpeed", "uBoost", "uTrip", "uResonance", "uGalaxySeed", "uQuality",
    "uNoise3D", "uEntities[0]", "uEntityMeta[0]", "uPortals[0]", "uPortalMeta[0]",
    "uOrbs[0]", "uShots[0]", "uBlackHole", "uBlackHoleMeta",
    "uPulseOrigin", "uPulseRadius", "uPulseAlpha"
  ]);

  postUniforms = locations(postProgram, [
    "uScene", "uHistory", "uHistoryValid", "uResolution",
    "uTime", "uTrip", "uBoost", "uExposure", "uQuality"
  ]);

  rendererReady = true;
  resize();
  startBtn.disabled = false;
  startBtn.textContent = isPlaying ? "Reanudar" : "Entrar";
}

function fillWorldBuffers() {
  entityBuf.fill(0);
  entityMetaBuf.fill(0);
  portalBuf.fill(0);
  portalMetaBuf.fill(0);
  orbBuf.fill(0);
  shotBuf.fill(0);

  for (let i = 0; i < 4; i += 1) {
    const e = world.entities[i];
    if (!e) continue;
    const o = i * 4;
    entityBuf[o] = e.pos[0];
    entityBuf[o + 1] = e.pos[1];
    entityBuf[o + 2] = e.pos[2];
    entityBuf[o + 3] = e.radius;
    entityMetaBuf[o] = e.type;
    entityMetaBuf[o + 1] = e.seed;
    entityMetaBuf[o + 2] = e.glow;
    entityMetaBuf[o + 3] = e.active;
  }

  for (let i = 0; i < 6; i += 1) {
    const p = world.portals[i];
    if (!p) continue;
    const o = i * 4;
    portalBuf[o] = p.pos[0];
    portalBuf[o + 1] = p.pos[1];
    portalBuf[o + 2] = p.pos[2];
    portalBuf[o + 3] = p.radius;
    portalMetaBuf[o] = p.normal[0];
    portalMetaBuf[o + 1] = p.normal[1];
    portalMetaBuf[o + 2] = p.normal[2];
    portalMetaBuf[o + 3] = p.state;
  }

  for (let i = 0; i < 10; i += 1) {
    const orb = world.orbs[i];
    if (!orb || !orb.active) continue;
    const o = i * 4;
    orbBuf[o] = orb.pos[0];
    orbBuf[o + 1] = orb.pos[1];
    orbBuf[o + 2] = orb.pos[2];
    orbBuf[o + 3] = orb.radius;
  }

  for (let i = 0; i < 6; i += 1) {
    const s = world.shots[i];
    if (!s || s.life <= 0) continue;
    const o = i * 4;
    shotBuf[o] = s.pos[0];
    shotBuf[o + 1] = s.pos[1];
    shotBuf[o + 2] = s.pos[2];
    shotBuf[o + 3] = s.radius;
  }
}

function renderScene(time, speed, trip) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFramebuffer);
  gl.viewport(0, 0, sceneWidth, sceneHeight);
  gl.useProgram(sceneProgram);
  gl.bindVertexArray(vao);

  gl.uniform2f(sceneUniforms.uResolution, sceneWidth, sceneHeight);
  gl.uniform1f(sceneUniforms.uTime, time);
  gl.uniform3fv(sceneUniforms.uCamPos, world.pos);
  gl.uniform3fv(sceneUniforms.uCamRight, world.right);
  gl.uniform3fv(sceneUniforms.uCamUp, world.up);
  gl.uniform3fv(sceneUniforms.uCamForward, world.forward);
  gl.uniform1f(sceneUniforms.uFov, world.fov);
  gl.uniform1f(sceneUniforms.uSpeed, speed);
  gl.uniform1f(sceneUniforms.uBoost, world.boost);
  gl.uniform1f(sceneUniforms.uTrip, trip);
  gl.uniform1f(sceneUniforms.uResonance, world.resonance);
  gl.uniform1f(sceneUniforms.uGalaxySeed, world.galaxySeed);
  gl.uniform1f(sceneUniforms.uQuality, adaptive.quality);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_3D, noiseTex);
  gl.uniform1i(sceneUniforms.uNoise3D, 0);

  gl.uniform4fv(sceneUniforms["uEntities[0]"], entityBuf);
  gl.uniform4fv(sceneUniforms["uEntityMeta[0]"], entityMetaBuf);
  gl.uniform4fv(sceneUniforms["uPortals[0]"], portalBuf);
  gl.uniform4fv(sceneUniforms["uPortalMeta[0]"], portalMetaBuf);
  gl.uniform4fv(sceneUniforms["uOrbs[0]"], orbBuf);
  gl.uniform4fv(sceneUniforms["uShots[0]"], shotBuf);

  gl.uniform4f(
    sceneUniforms.uBlackHole,
    world.blackHolePos[0],
    world.blackHolePos[1],
    world.blackHolePos[2],
    world.blackHoleRadius
  );
  gl.uniform4f(
    sceneUniforms.uBlackHoleMeta,
    world.blackHoleEnergy,
    world.supernovaFlash,
    1,
    0
  );

  gl.uniform3fv(sceneUniforms.uPulseOrigin, world.pulseOrigin);
  gl.uniform1f(sceneUniforms.uPulseRadius, world.pulseRadius);
  gl.uniform1f(sceneUniforms.uPulseAlpha, world.pulseAlpha);

  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function renderPost(time, trip) {
  const writeIndex = historyWriteIndex;
  const readIndex = 1 - writeIndex;

  gl.bindFramebuffer(gl.FRAMEBUFFER, historyFramebuffers[writeIndex]);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.useProgram(postProgram);
  gl.bindVertexArray(vao);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, sceneTexture);
  gl.uniform1i(postUniforms.uScene, 0);

  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, historyTextures[readIndex]);
  gl.uniform1i(postUniforms.uHistory, 1);
  gl.uniform1f(postUniforms.uHistoryValid, historyValid ? 1 : 0);

  gl.uniform2f(postUniforms.uResolution, canvas.width, canvas.height);
  gl.uniform1f(postUniforms.uTime, time);
  gl.uniform1f(postUniforms.uTrip, trip);
  gl.uniform1f(postUniforms.uBoost, world.boost);

  const altitude = world.pos[1];
  const daylightExposure = 1.02 - smoothstep(4500, 12000, altitude) * 0.10;
  const novaGuard = 1 - world.supernovaFlash * 0.16;
  gl.uniform1f(postUniforms.uExposure, daylightExposure * novaGuard);
  gl.uniform1f(postUniforms.uQuality, adaptive.quality);

  gl.drawArrays(gl.TRIANGLES, 0, 3);

  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, historyFramebuffers[writeIndex]);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  gl.blitFramebuffer(
    0, 0, canvas.width, canvas.height,
    0, 0, canvas.width, canvas.height,
    gl.COLOR_BUFFER_BIT,
    gl.LINEAR
  );
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  historyValid = true;
  historyWriteIndex = readIndex;
}

function requestLock() {
  if (!canvas.requestPointerLock || document.pointerLockElement === canvas || adaptive.device.mobile) return;
  try {
    const result = canvas.requestPointerLock();
    if (result && typeof result.catch === "function") result.catch(() => {});
  } catch {
    // Drag look remains available.
  }
}

function resetPointer() {
  input.dragging = false;
  input.pointerX = null;
  input.pointerY = null;
}

world.onEvent = (type, payload) => {
  if (type === "pulse") audio.playPulse();
  if (type === "orb") audio.playChime(1.0 + Math.min(0.4, world.combo * 0.015));
  if (type === "portal") {
    audio.playChime(1.28);
    showToast("Portal atravesado · resonancia " + Math.round(world.resonance * 100) + "%");
  }
  if (type === "phase") {
    audio.playChime(1.48);
    showToast(payload);
  }
  if (type === "bh_hit") {
    audio.playPulse();
    showToast("El disco de acreción respondió al impacto");
  }
  if (type === "galaxy") {
    audio.playPulse();
    showToast("Ruptura · Galaxia " + payload);
  }
};

bridge.onSyncStatus = (connected) => {
  if (connected) showToast("Godot Forward+ sincronizado");
};

window.addEventListener("resize", resize);

window.addEventListener("keydown", (event) => {
  input.keys[event.code] = true;
  if (!isPlaying) return;

  if (event.code === "KeyF") world.triggerPulse();
  if (event.code === "KeyX") world.fireWeapon();
  if (event.code === "KeyP") {
    world.autopilot = !world.autopilot;
    autoBtn.setAttribute("aria-pressed", String(world.autopilot));
    autoBtn.textContent = "Piloto: " + (world.autopilot ? "ON" : "OFF");
    showToast(world.autopilot ? "Piloto automático activado" : "Control manual");
  }
  if (event.code === "KeyM") {
    audio.setEnabled(!audio.enabled);
    audioBtn.setAttribute("aria-pressed", String(audio.enabled));
    audioBtn.textContent = "Audio " + (audio.enabled ? "ON" : "OFF");
  }
});

window.addEventListener("keyup", (event) => {
  input.keys[event.code] = false;
});

canvas.addEventListener("mousedown", (event) => {
  if (!isPlaying) return;
  input.dragging = true;
  input.pointerX = event.clientX;
  input.pointerY = event.clientY;
  if (event.button === 0) world.fireWeapon();
  requestLock();
});

window.addEventListener("mouseup", resetPointer);

window.addEventListener("mousemove", (event) => {
  if (!isPlaying) return;

  if (document.pointerLockElement === canvas) {
    input.lookDeltaX += event.movementX;
    input.lookDeltaY += event.movementY;
    return;
  }

  if (!input.dragging || input.pointerX === null) return;
  const dx = event.clientX - input.pointerX;
  const dy = event.clientY - input.pointerY;
  input.pointerX = event.clientX;
  input.pointerY = event.clientY;

  if (Math.abs(dx) < 160 && Math.abs(dy) < 160) {
    input.lookDeltaX += dx * 1.1;
    input.lookDeltaY += dy * 1.1;
  }
});

canvas.addEventListener("touchstart", (event) => {
  if (!isPlaying || event.touches.length === 0) return;
  const t = event.touches[0];
  input.dragging = true;
  input.pointerX = t.clientX;
  input.pointerY = t.clientY;
}, { passive: true });

canvas.addEventListener("touchmove", (event) => {
  if (!isPlaying || !input.dragging || event.touches.length === 0 || input.pointerX === null) return;
  const t = event.touches[0];
  input.lookDeltaX += (t.clientX - input.pointerX) * 1.45;
  input.lookDeltaY += (t.clientY - input.pointerY) * 1.45;
  input.pointerX = t.clientX;
  input.pointerY = t.clientY;
}, { passive: true });

canvas.addEventListener("touchend", resetPointer);
canvas.addEventListener("touchcancel", resetPointer);

pulseBtn.addEventListener("click", () => world.triggerPulse());

boostBtn.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  world.boostHeld = true;
  boostBtn.setAttribute("aria-pressed", "true");
});

for (const eventName of ["pointerup", "pointercancel", "pointerleave"]) {
  boostBtn.addEventListener(eventName, () => {
    world.boostHeld = false;
    boostBtn.setAttribute("aria-pressed", "false");
  });
}

audioBtn.addEventListener("click", () => {
  audio.init();
  audio.setEnabled(!audio.enabled);
  audioBtn.setAttribute("aria-pressed", String(audio.enabled));
  audioBtn.textContent = "Audio " + (audio.enabled ? "ON" : "OFF");
});

autoBtn.addEventListener("click", () => {
  world.autopilot = !world.autopilot;
  autoBtn.setAttribute("aria-pressed", String(world.autopilot));
  autoBtn.textContent = "Piloto: " + (world.autopilot ? "ON" : "OFF");
});

tripSlider.addEventListener("input", () => {
  adaptive.setTripStrength(Number(tripSlider.value) / 100);
});

qualitySelect.addEventListener("change", () => {
  adaptive.setQuality(qualitySelect.value);
  resize();
});

startBtn.addEventListener("click", () => {
  if (!rendererReady) return;
  audio.init();
  bridge.connect();
  isPlaying = true;
  boot.classList.add("hidden");
  hud.classList.remove("hidden");
  requestLock();
  showToast("WASD · ratón/táctil · F pulso · X disparo · Shift impulso");
});

document.addEventListener("visibilitychange", () => {
  lastTime = performance.now();
  fpsTime = 0;
  fpsFrames = 0;
  adaptive.resetTiming();
});

canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  rendererReady = false;
  isPlaying = false;
  boot.classList.remove("hidden");
  hud.classList.add("hidden");
  startBtn.disabled = true;
  showError("La GPU reinició WebGL. El motor intentará reconstruirse.");
});

canvas.addEventListener("webglcontextrestored", async () => {
  try {
    await initRenderer();
    clearError();
    showToast("WebGL reconstruido");
  } catch (error) {
    showError(error.message || String(error));
  }
});

function updateHud(step) {
  phaseNameEl.textContent = step.phase.name;
  altitudeEl.textContent = Math.round(world.pos[1]).toLocaleString("es-CL") + " m";
  speedEl.textContent = Math.round(step.speed) + " m/s";
  fpsEl.textContent = String(currentFps);
  tripNameEl.textContent = step.tripName;
  tripBarEl.style.width = Math.round(step.trip * 100) + "%";
  resonanceEl.textContent = Math.round(world.resonance * 100) + "%";
  qualityEl.textContent = adaptive.label;
}

function frame(now) {
  requestAnimationFrame(frame);

  if (!rendererReady || !gl) {
    lastTime = now;
    return;
  }

  const rawDt = (now - lastTime) * 0.001;
  const dt = clamp(rawDt, 0, 0.1);
  lastTime = now;
  const time = now * 0.001;
  frameIndex += 1;

  fpsTime += dt;
  fpsFrames += 1;
  if (fpsTime >= 0.45) {
    currentFps = Math.max(1, Math.round(fpsFrames / fpsTime));
    fpsTime = 0;
    fpsFrames = 0;
  }

  let step = {
    speed: 0,
    nearestEntityDist: 99999,
    phase: world.getPhaseInfo(),
    trip: world.trip,
    tripName: world.getTripName(),
  };

  if (isPlaying) {
    step = world.update(dt, input);
    if (adaptive.tick(dt)) resize();
    audio.update(world.pos[1], step.speed, world.boost, world.resonance, step.nearestEntityDist);
    bridge.sendFrame(frameIndex, world);
  } else {
    world.yaw = Math.sin(time * 0.055) * 0.28;
    world.pitch = 0.02 + Math.sin(time * 0.09) * 0.035;
    world._updateCameraBasis();
  }

  const trip = clamp(step.trip * (0.72 + adaptive.tripStrength * 0.78), 0, 1);

  fillWorldBuffers();
  resize();
  renderScene(time, step.speed, trip);
  renderPost(time, trip);

  hudTime += dt;
  if (hudTime >= 0.10) {
    hudTime = 0;
    if (isPlaying) updateHud(step);
  }
}

(async function bootRenderer() {
  try {
    await initRenderer();
    requestAnimationFrame(frame);
  } catch (error) {
    showError(error.message || String(error));
    startBtn.disabled = true;
    startBtn.textContent = "Motor no disponible";
  }
})();
