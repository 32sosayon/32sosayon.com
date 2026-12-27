import { createNoise3DTexture } from "./noise3d.js";
import { VERTEX_SHADER, FRAGMENT_SHADER } from "./shaders.js";
import { CosmicWorld } from "./world.js";
import { CosmicAudio } from "./audio.js";
import { GodotBridge } from "./bridge.js";
import { AdaptivePhotorealController } from "./adaptive.js";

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
const toastEl = document.getElementById("toast");

const presetSelect = document.getElementById("preset-select");
const intensitySlider = document.getElementById("intensity-slider");
const qualitySelect = document.getElementById("quality-select");
const audioBtn = document.getElementById("audio-btn");

let gl = null;
let program = null;
let vao = null;
let noiseTex = null;
let uniforms = {};

const world = new CosmicWorld();

// IA32: comandos locales, sin evaluar código ni transmitir texto.
function installIA32(w) {
  const host=document.createElement('div')
  host.style.cssText='position:fixed;bottom:12%;right:10px;z-index:9999;pointer-events:auto'
  host.hidden=true
  new MutationObserver(()=>{host.hidden=!overlay.classList.contains('hidden')}).observe(overlay,{attributes:true,attributeFilter:['class']})
  document.body.append(host)
  const root=host.attachShadow({mode:'open'})
  root.innerHTML=`<style>details{font:14px system-ui;color:white;background:#071127ef;border:1px solid #55e9ff;border-radius:16px;padding:10px;max-width:85vw}summary{cursor:pointer}button,input{padding:9px;border:0;border-radius:9px;margin:3px;background:#183555;color:white}input{width:70%}output{display:block;max-width:260px}</style>
  <details><summary>✦ IA32</summary><form><input maxlength="180" aria-label="Orden" placeholder="Civilización galáctica"><button>Crear</button></form><button>Voz</button><button>Pausa</button><button>Detener</button><output>Prueba con flota, portal o auto rojo.</output></details>`
  for(const e of ['keydown','keyup','pointerdown','touchstart','click'])host.addEventListener(e,x=>x.stopPropagation())
  const [submit,mic,pause,stop]=root.querySelectorAll('button')
  const input=root.querySelector('input'),out=root.querySelector('output')
  const canvas=document.createElement('canvas')
  canvas.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:1;width:100%;height:100%'
  document.body.append(canvas)
  const ctx=canvas.getContext('2d')
  let kind='',paused=false,items=[],origin,recognition,hue,seed,sector,clock=0,last=0
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  function generate(s){
    sector=s
    let n=(seed+s*7919)>>>0
    const rnd=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
    items=Array.from({length:kind==='civilización'?84:kind==='flota'?24:1},(_,i)=>{
      const z=i?80+rnd()*420:65
      const x=i?(rnd()-.5)*z:0,y=i?(rnd()-.5)*z*.55:0
      return {p:w.pos.map((v,j)=>v+w.forward[j]*z+w.right[j]*x+w.up[j]*y),a:rnd()*6,h:rnd()*18+6}
    })
  }
  function run(){
    const t=input.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    const k=/civiliza|ciudad|imperio/.test(t)?'civilización':/flota|nave/.test(t)?'flota':/portal/.test(t)?'portal':/auto|ferrari|deportivo/.test(t)?'deportivo':null
    if(!k){document.dispatchEvent(new CustomEvent('ia32-talk',{detail:input.value}));return}
    kind=k
    hue=/amarill/.test(t)?51:/roj/.test(t)?355:/verde/.test(t)?145:/violeta/.test(t)?280:k==='deportivo'?355:185
    seed=Array.from(t).reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0)|0,32)
    origin=Array.from(w.pos);paused=false;pause.textContent='Pausa'
    generate(0);out.value='Vista procedural · '+kind
  }
  document.addEventListener('ia32-command',e=>{input.value=e.detail;run()})
  document.addEventListener('ia32-track',()=>{if(!isPlaying)startBtn.click();else audio.startTrack()})
  root.querySelector('summary').textContent='Mundo'
  root.querySelector('form').onsubmit=e=>{e.preventDefault();run()}
  mic.onclick=()=>{
    const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
    if(!Speech||!('processLocally' in Speech.prototype)){out.value='Voz local no disponible. Escribe la orden.';return}
    if(recognition)return
    const r=recognition=new Speech()
    r.lang='es-CL';r.processLocally=true
    r.onresult=e=>{if(recognition===r){input.value=e.results[0][0].transcript;run()}}
    r.onend=()=>{if(recognition===r)recognition=null}
    r.onerror=()=>{if(recognition===r)out.value='Voz local no disponible. Usa texto.'}
    try{r.start()}catch{recognition=null;out.value='Usa texto.'}
  }
  pause.onclick=()=>{paused=!paused;pause.textContent=paused?'Reanudar':'Pausa'}
  stop.onclick=()=>{
    const r=recognition;recognition=null;r?.abort()
    kind='';items=[];paused=false;pause.textContent='Pausa';out.value='Vista detenida'
    ctx.clearRect(0,0,canvas.width,canvas.height)
  }
  return now=>{
    if(!kind)return
    if(canvas.width!==innerWidth||canvas.height!==innerHeight){canvas.width=innerWidth;canvas.height=innerHeight}
    if(!paused)clock+=Math.min(.06,now-last)
    last=now
    const s=Math.floor(Math.hypot(...origin.map((v,j)=>w.pos[j]-v))/220)
    if(!paused&&kind==='civilización'&&sector!==s)generate(s)
    ctx.clearRect(0,0,innerWidth,innerHeight)
    const f=innerHeight/(2*Math.tan(w.fov*Math.PI/360))
    for(const o of items){
      const d=o.p.map((v,j)=>v-w.pos[j]),z=dot(d,w.forward)
      if(z<6)continue
      const x=innerWidth/2+dot(d,w.right)*f/z,y=innerHeight/2-dot(d,w.up)*f/z
      const scale=f/z
      ctx.save();ctx.translate(x,y);ctx.scale(scale,scale)
      ctx.strokeStyle='hsl('+hue+' 95% 73%)';ctx.lineWidth=.19
      const g=ctx.createLinearGradient(-6,-4,5,4)
      g.addColorStop(0,'#101427');g.addColorStop(.48,'hsl('+hue+' 85% 48%)');g.addColorStop(1,'#06081b')
      ctx.fillStyle=g
      function shape(p){ctx.beginPath();for(let i=0;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.closePath();ctx.fill();ctx.stroke()}
      if(kind==='deportivo'){
        shape([-11,2,-10,0,-5,-1,-2,-4,4,-4,7,-1,11,0,11,3,-11,3])
        ctx.fillStyle='#09182d';shape([-4,-1,-1.7,-3.5,3.6,-3.5,6,-1])
        for(const a of [-7,7]){ctx.beginPath();ctx.arc(a,2.5,1.9,0,7);ctx.fill();ctx.stroke()}
      }else if(kind==='portal'){
        for(let i=0;i<12;i++){ctx.rotate(.22+Math.sin(clock)*.02);ctx.beginPath();ctx.ellipse(0,0,12,7,0,0,7);ctx.stroke()}
      }else if(kind==='flota'){
        ctx.translate(0,Math.sin(clock+o.a)*2);shape([-9,3,0,-4,9,3,1,1,0,4,-1,1])
      }else{
        ctx.translate(0,Math.sin(clock+o.a))
        shape([-6,0,0,-2,6,0,0,5])
        shape([-2,0,-2,-o.h,0,-o.h-3,2,-o.h,2,0])
        ctx.fillStyle='#caffff'
        for(let j=2;j<o.h;j+=2)ctx.fillRect(-1,j-o.h,1.7,.4)
      }
      ctx.restore()
    }
  }
}
const drawIA32=installIA32(world)

const audio = new CosmicAudio();
const bridge = new GodotBridge("ws://127.0.0.1:8766");
const adaptive = new AdaptivePhotorealController();

let isPlaying = false, raf32=0;
let contextLost = false;
let hudVisible = true;
let renderScale = adaptive.scale;
let intensity = adaptive.intensity;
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
  if (!isPlaying) return;
  if(e.code==='Escape'){volver32();return}
  if(e.target.closest?.('input,button,select,textarea,dialog'))return
  input.keys[e.code] = true;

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

presetSelect.addEventListener("change", () => {
  userChangedQuality = true;
  adaptive.applyPreset(presetSelect.value);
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

const back32=document.getElementById('back32')
function volver32(){
 if(!isPlaying)return
 isPlaying=false;cancelAnimationFrame(raf32)
 if(document.pointerLockElement===canvas)document.exitPointerLock()
 input.keys=Object.create(null);input.dragging=false;input.lookDeltaX=input.lookDeltaY=0
 if(audio.enabled){audio.setEnabled(false);audioBtn.textContent='Pista: OFF';back32.dataset.sound='1'}
 overlay.classList.remove('hidden');hud.classList.add('hidden');back32.hidden=true
 startBtn.textContent='Reanudar vuelo';startBtn.focus()
}
back32.addEventListener('click',volver32)
startBtn.addEventListener("click", () => {
  if(isPlaying)return
  if(back32.dataset.sound){audio.setEnabled(true);audioBtn.textContent='Pista: ON';delete back32.dataset.sound}
  startBtn.blur();back32.hidden=false
  lastTime=null
  raf32=requestAnimationFrame(frame)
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
  hudVisible=true;hud.classList.remove("hidden");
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
  if(!isPlaying)return;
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

  if (!contextLost) {
    resizeCanvas();
    uploadWorldUniforms(timeSec, speed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawIA32(timeSec);
  }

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
    orbsEl.textContent = String(world.orbsCollected);
    portalsEl.textContent = String(world.portalsCleared);
    breakthroughEl.textContent = `${world.breakthroughLevel.toFixed(1)}x`;
  }

  raf32=requestAnimationFrame(frame);
}

try {
  initWebGL();
  syncAdaptiveControls();
  loadColabProfile();
  resizeCanvas();
  startBtn.disabled=false;
} catch (err) {
  errorBox.textContent = err.message;
  errorBox.classList.remove("hidden");
  startBtn.disabled = true;
}
