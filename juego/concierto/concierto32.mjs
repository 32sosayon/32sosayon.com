// concierto32.mjs · Concierto en Saturno. Escenario, luces, público, música y coreografía originales de 32SOSAYON.
// crearConcierto32({T, GLTFLoader, lienzo, modelos:[url...]}) → { pinta(dt), talla(w,h), toque(x,y), carga(si), mira(dx,dy), siguiente(), sonar(si), acto, energia, cierra() }
import { vestir } from './marca.mjs'
const ACTOS = [
  { n: 'Saturno', a: 0xff9a4d, b: 0x46c8ff, c: 0xffe2b8, cieloA: 0x0a0c24, cieloB: 0x6a3148, agua: 1, seg: 44 },
  { n: 'Corazón de cromo', a: 0xff3fa4, b: 0x8a5bff, c: 0xffd0f0, cieloA: 0x12041f, cieloB: 0x7a1460, agua: 1, seg: 44 },
  { n: 'Bajo el agua', a: 0x24e0d0, b: 0x2f6bff, c: 0xc8fff4, cieloA: 0x01131f, cieloB: 0x0b6f86, agua: 0, seg: 40 },
  { n: 'Sin gravedad', a: 0xb48cff, b: 0x57ffc4, c: 0xffffff, cieloA: 0x020208, cieloB: 0x1c1440, agua: 1, seg: 44 },
  { n: 'Final', a: 0xffc14d, b: 0xff2f6d, c: 0xfff3d0, cieloA: 0x0b0716, cieloB: 0x8a3a24, agua: 1, seg: 50 }
]
const BPM = 142, NEGRA = 60 / BPM
const RUIDO = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`

// ---------- música propia, hecha al momento: bombo grave que resbala, palmas, platillos y acordes ----------
export function crearMusica32() {
  let ax = null, sal, ana, datos, prox = 0, paso = 0, ini = 0, si = false, acto = 0
  const ACORDES = [[[45, 52, 57, 60], [41, 48, 53, 57], [48, 52, 55, 60], [43, 50, 55, 59]], [[42, 49, 54, 57], [45, 52, 57, 61], [38, 45, 50, 54], [40, 47, 52, 56]], [[40, 47, 52, 55], [43, 50, 55, 59], [36, 43, 48, 52], [38, 45, 50, 54]], [[38, 45, 50, 53], [41, 48, 53, 57], [36, 43, 48, 52], [45, 52, 57, 60]], [[45, 52, 57, 60], [48, 55, 60, 64], [41, 48, 53, 57], [43, 50, 55, 62]]]
  const BOMBO = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1], PLAT = [1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 3, 1, 1, 2, 1], MEL = [0, 9, 9, 2, 9, 3, 9, 2, 1, 9, 9, 3, 9, 2, 9, 1]
  const hz = m => 440 * 2 ** ((m - 69) / 12)
  let ruido
  function env(t, g, d, v) { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d) }
  function osc(t, f, tipo, d, v, dest, f2, det = 0) { const o = ax.createOscillator(), g = ax.createGain(); o.type = tipo; o.detune.value = det; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + Math.min(d, .16)); env(t, g, d, v); o.connect(g).connect(dest); o.start(t); o.stop(t + d + .02) }
  function soplo(t, d, v, corte, tipo = 'highpass') { const s = ax.createBufferSource(), g = ax.createGain(), f = ax.createBiquadFilter(); s.buffer = ruido; f.type = tipo; f.frequency.value = corte; env(t, g, d, v); s.connect(f).connect(g).connect(sal); s.start(t, Math.random()); s.stop(t + d + .02) }
  let filtro, eco
  function toca(t, p) {
    const s = NEGRA / 2, i = p % 16, comp = (p / 16 | 0), ac = ACORDES[acto][comp % 4], frase = comp % 8, lleno = frase > 1
    if (BOMBO[i] && (lleno || i === 0)) { osc(t, hz(ac[0] - 12) * 3, 'sine', .9, .62, sal, hz(ac[0] - 12)); osc(t, 150, 'triangle', .07, .3, sal, 50) }
    if (i === 8 && lleno) { soplo(t, .19, .3, 1500, 'bandpass'); soplo(t + .012, .12, .2, 2600, 'bandpass') }
    const k = PLAT[i]; if (lleno || i % 2 === 0) for (let j = 0; j < k; j++) soplo(t + s * j / k, .04, .07 + .04 * (i % 4 === 0), 8500)
    if (i === 14 && frase === 7) soplo(t, .5, .16, 5200)
    if (i % 8 === 0) for (const n of ac.slice(1)) for (const d of [-9, 7]) osc(t, hz(n + 12), 'sawtooth', s * 7.6, .032, filtro, 0, d)
    const m = MEL[(i + (frase > 3 ? 4 : 0)) % 16]; if (m !== 9 && frase !== 0) { osc(t, hz(ac[m] + 24), 'square', .26, .038, eco); osc(t, hz(ac[m] + 24) * 1.003, 'triangle', .4, .07, eco) }
  }
  return {
    get suena() { return si }, set acto(v) { acto = v },
    async sonar(v) {
      if (v && !ax) {
        ax = new (window.AudioContext || window.webkitAudioContext)(); const c = ax.createDynamicsCompressor(); sal = ax.createGain(); sal.gain.value = 0; ana = ax.createAnalyser(); ana.fftSize = 256; datos = new Uint8Array(128)
        sal.connect(c).connect(ana).connect(ax.destination); ruido = ax.createBuffer(1, ax.sampleRate * 2, ax.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
        filtro = ax.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 1500; filtro.Q.value = 2; filtro.connect(sal)
        eco = ax.createGain(); const r = ax.createDelay(1), g = ax.createGain(); r.delayTime.value = NEGRA * .75; g.gain.value = .38; eco.connect(sal); eco.connect(r); r.connect(g).connect(r); g.connect(sal)
      }
      if (!ax) return false; si = v; if (v) { await ax.resume(); ini = prox = ax.currentTime + .08; paso = 0 } sal.gain.setTargetAtTime(v ? .5 : 0, ax.currentTime, .12); if (!v) setTimeout(() => si || ax.suspend(), 500); return si
    },
    golpe(f = 1) { if (si) { osc(ax.currentTime, 520 * f, 'triangle', .5, .12, eco, 130 * f); soplo(ax.currentTime, .4, .1, 900, 'bandpass') } },
    // agenda por adelantado y devuelve el pulso (en negras) que se está oyendo
    pulso(t0) { if (!si) return t0 / NEGRA; const a = ax.currentTime; if (prox < a - .3) { prox = a + .05 } while (prox < a + .22) { toca(prox, paso++); prox += NEGRA / 2 } filtro.frequency.setTargetAtTime(900 + 1500 * (.5 + .5 * Math.sin(a * .35)), a, .1); return Math.max(0, a - ini) / NEGRA },
    bandas(n, sale) { if (!si) return false; ana.getByteFrequencyData(datos); for (let i = 0; i < n; i++) sale[i] = datos[Math.min(110, 1 + (i / n) ** 1.6 * 100 | 0)] / 255; return true },
    cierra() { ax?.close() }
  }
}

// ---------- coreografía sobre los huesos ----------
function crearBaile(T, raiz) {
  const H = {}, R = {}; raiz.updateMatrixWorld(true); const qr = raiz.getWorldQuaternion(new T.Quaternion()).invert()
  raiz.traverse(o => { if (!o.isBone) return; const n = o.name.replace(/^mixamorig:?/, ''); H[n] = o; const p = o.parent.getWorldQuaternion(new T.Quaternion()).premultiply(qr); R[n] = { p, pi: p.clone().invert(), l: o.quaternion.clone(), pos: o.position.clone() } })
  const e = new T.Euler(), q = new T.Quaternion(), eje = new T.Vector3(), M = {}
  const g = (n, x = 0, y = 0, z = 0) => { M[n] = [x, y, z] }
  const S = Math.sin, C = Math.cos, P = Math.PI
  // Los brazos parten abiertos en cruz: z negativo baja el izquierdo, z positivo baja el derecho.
  const pasos = [
    (b, f) => { const s = S(b * P), m = S(b * P / 2); g('Spine', .06 + .05 * f, m * .12); g('Spine1', .04, m * .1, s * .05); g('Head', .1 * f, -m * .25); g('LeftArm', 0, -.35, .75 + .3 * f); g('LeftForeArm', 0, -.7 - .3 * f); g('RightArm', 0, .55, 1.0); g('RightForeArm', 0, .55 + .15 * s); g('Hips', 0, m * .15, s * .05) },
    (b, f) => { const s = S(b * P), v = S(b * P / 2); g('Spine', .03, v * .3); g('Spine1', 0, v * .2, v * .06); g('Head', -.05 + .1 * f, -v * .3, s * .06); g('LeftArm', 0, -.2, 1.05 + .25 * v); g('LeftForeArm', 0, -.25 - .2 * f, .25); g('RightArm', 0, .2, -1.05 + .25 * v); g('RightForeArm', 0, .25 + .2 * f, -.25); g('Hips', 0, v * .2, v * .07) },
    (b, f) => { const v = S(b * P / 4), u = C(b * P / 4); g('Spine', -.08, 0, v * .12); g('Spine1', -.08, 0, v * .1); g('Head', -.22, v * .15); g('LeftArm', 0, -.2, .25 + .3 * v); g('LeftForeArm', 0, -.2, .2 * u); g('RightArm', 0, .2, -.25 + .3 * v); g('RightForeArm', 0, .2, .2 * u); g('Hips', 0, 0, v * .08); g('LeftUpLeg', .12 * v); g('RightUpLeg', -.12 * v) },
    (b, f) => { const l = S(b * P) > 0 ? 1 : -1, s = S(b * P); g('Spine', .16 * f + .05, l * .18); g('Spine1', .1 * f, l * .12); g('Head', .24 * f, -l * .1); g('LeftArm', 0, -.8, -.45 + .3 * f); g('LeftForeArm', 0, -.55 - .15 * s); g('RightArm', 0, .3, -1.15 - .15 * f); g('RightForeArm', 0, .35); g('Hips', 0, l * .1, s * .06) }
  ]
  const A = {}, act = {}
  return {
    H, paso(b, dt) {
      const i = Math.floor(b / 16) % pasos.length, f = Math.pow(1 - (b % 1), 2.2); for (const k in M) delete M[k]; pasos[i](b, f)
      if (!M.LeftUpLeg) { g('LeftUpLeg', -.12 * f - .04, 0, .06); g('RightUpLeg', -.12 * f - .04, 0, -.06); g('LeftLeg', .26 * f + .08); g('RightLeg', .26 * f + .08) }
      const k = 1 - Math.exp(-dt * 11)
      for (const n in H) { const m = M[n] || (/^(Left|Right)Hand(Index|Middle|Ring|Pinky)/.test(n) ? [0, 0, /^Left/.test(n) ? -.22 : .22] : null); if (!m && !act[n]) continue; const a = act[n] ??= [0, 0, 0]; for (let j = 0; j < 3; j++) a[j] += ((m?.[j] || 0) - a[j]) * k; const r = R[n]; q.setFromEuler(e.set(a[0], a[1], a[2])); H[n].quaternion.copy(r.pi).multiply(q).multiply(r.p).multiply(r.l) }
      return f
    }
  }
}

export function crearConcierto32({ T, GLTFLoader, lienzo, modelos = [], orden = [0, 1, 2], suave = false, avisa = () => { } }) {
  const R = new T.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance', stencil: false }); R.autoClear = false; R.toneMapping = T.NoToneMapping; R.outputColorSpace = T.LinearSRGBColorSpace; R.info.autoReset = false
  const info = R.getContext().getExtension('WEBGL_debug_renderer_info'), nom = info ? R.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL) : ''
  const S = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .5, 2600), camR = cam.clone(), mus = crearMusica32()
  const V = (x, y, z) => new T.Vector3(x, y, z), col = h => new T.Color(h), al = (a, b) => a + Math.random() * (b - a)
  const U = { t: { value: 0 }, b: { value: 0 }, f: { value: 0 }, A: { value: col(ACTOS[0].a) }, B: { value: col(ACTOS[0].b) }, C: { value: col(ACTOS[0].c) }, cA: { value: col(ACTOS[0].cieloA) }, cB: { value: col(ACTOS[0].cieloB) }, hondo: { value: 0 }, vacio: { value: 0 }, on: { value: V(0, 0, -99) }, ener: { value: 0 } }
  const sh = (vertexShader, fragmentShader, o = {}, u = {}) => new T.ShaderMaterial({ uniforms: { ...U, ...u }, vertexShader, fragmentShader: RUIDO + 'uniform float t,b,f,hondo,vacio,ener;uniform vec3 A,B,C,cA,cB,on;' + fragmentShader, ...o })
  const suma = { transparent: true, blending: T.AdditiveBlending, depthWrite: false }

  // cielo
  const cielo = new T.Mesh(new T.SphereGeometry(1500, 48, 32), sh('varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', `varying vec3 d;
  void main(){vec3 r=normalize(d);float h=r.y;vec3 k=mix(cB,cA,smoothstep(-.02,.55,h));k+=cB*exp(-abs(h)*14.)*.9;
   vec2 q=r.xz/(abs(h)+.28);float n=fb(q*1.5+vec2(t*.006,0.)),m=fb(q*2.7-vec2(0.,t*.008)+n);k+=mix(A,B,m)*pow(max(n*m*2.1-.32,0.),1.6)*(.55+.3*f)*(1.-hondo);
   vec3 s=r*230.;vec3 c=floor(s);float e=h2(c.xy+c.z*7.1);vec3 g=fract(s)-.5;float bri=step(.9965-.003*vacio,e)*smoothstep(.34,.0,length(g))*(.5+.5*sin(t*(1.+e*3.)+e*90.));k+=bri*vec3(1.1,1.15,1.4)*(1.-hondo)*smoothstep(-.02,.18,h)*1.5;
   if(hondo>.01){float ra=n2(vec2(atan(r.x,-r.z)*13.+t*.12,2.))*n2(vec2(atan(r.x,-r.z)*31.-t*.2,5.));vec3 w=mix(vec3(.0,.035,.06),vec3(.03,.42,.5),smoothstep(-.35,.8,h));w+=ra*vec3(.2,.75,.7)*smoothstep(-.1,.8,h)*1.1;k=mix(k,w,hondo);}
   gl_FragColor=vec4(k,1.);}`, { side: T.BackSide, depthWrite: false })); S.add(cielo)
  // Saturno con anillos
  const sat = new T.Group(); sat.position.set(-60, 170, -900); S.add(sat)
  const luzS = V(.75, .35, .55).normalize()
  sat.add(new T.Mesh(new T.SphereGeometry(190, 96, 64), sh('varying vec3 n,v,o;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);v=normalize(cameraPosition-w.xyz);o=position/190.;gl_Position=projectionMatrix*viewMatrix*w;}', `varying vec3 n,v,o;uniform vec3 L;
  void main(){float y=o.y+.012*fb(vec2(atan(o.z,o.x)*5.+t*.02,o.y*9.));float ba=fb(vec2(y*17.,2.))*.6+fb(vec2(y*52.,7.))*.4;vec3 k=mix(vec3(.62,.44,.27),vec3(.98,.85,.62),ba);k=mix(k,k*(A*.7+.5),.35);float l=dot(n,L);
   float so=smoothstep(.03,.0,abs(o.y-.17-.0*o.x))*step(0.,l)*.55;k*=smoothstep(-.18,.75,l)*(1.-so)+.012;float r=pow(1.-max(dot(n,v),0.),3.);k+=r*mix(A,C,.4)*smoothstep(-.3,.6,l)*.55;gl_FragColor=vec4(k*(1.-hondo*.9)*1.15,1.);}`, {}, { L: { value: luzS } })))
  const an = new T.Mesh(new T.RingGeometry(235, 440, 256, 1), sh('varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', `varying vec3 p;void main(){float r=(length(p.xy)-235.)/205.;float g=fb(vec2(r*46.,3.))*.7+n2(vec2(r*210.,1.))*.5;float hu=smoothstep(.0,.03,abs(r-.62)-.018);float a=g*hu*smoothstep(0.,.05,r)*smoothstep(1.,.93,r);float so=smoothstep(.0,.25,abs(p.x*.78-p.y*.35)/190.-.55+step(p.y,0.)*2.);
   vec3 k=mix(vec3(.95,.78,.55),C,.3)*(.45+.75*g)*mix(.12,1.,so);k+=mix(A,B,.5+.5*sin(atan(p.y,p.x)*3.-t))*exp(-abs(fract(r*2.-b*.25)-.5)*24.)*.7*f;gl_FragColor=vec4(k,a*(1.-hondo*.9));}`, { side: T.DoubleSide, transparent: true, depthWrite: false })); an.rotation.set(-1.32, .0, 0); sat.add(an); sat.rotation.z = -.32

  // rocas del horizonte
  const rocas = new T.Group(); S.add(rocas); const mR = new T.MeshStandardMaterial({ color: 0x2a2530, roughness: .92, flatShading: false })
  for (let i = 0; i < 11; i++) { const g = new T.IcosahedronGeometry(1, 5), p = g.attributes.position, sx = i * 7.3; for (let j = 0; j < p.count; j++) { const v = V().fromBufferAttribute(p, j); const k = 1 + .32 * Math.sin(v.x * 3.1 + sx) * Math.cos(v.z * 2.7 + sx) + .16 * Math.sin(v.y * 9 + v.x * 6 + sx) + .07 * Math.sin(v.x * 21 + v.z * 17 + v.y * 13); v.multiplyScalar(k); p.setXYZ(j, v.x, v.y * (v.y > 0 ? 1.25 : .5), v.z) } g.computeVertexNormals()
    const m = new T.Mesh(g, mR), l = i % 2 ? 1 : -1; m.position.set(l * al(120, 330), -4, -al(120, 420)); m.scale.set(al(28, 60), al(26, 78), al(26, 54)); m.rotation.y = al(0, 6); m.userData = { y: m.position.y, k: al(.6, 1.6) }; rocas.add(m) }

  // luces de verdad para el gigante, las rocas y los cromos
  S.fog = new T.FogExp2(0x20141f, .0011)
  const hemi = new T.HemisphereLight(0x8fa6ff, 0x201018, .55), l1 = new T.DirectionalLight(0xffffff, 3.2), l2 = new T.DirectionalLight(0xffffff, 2.6), l3 = new T.DirectionalLight(0xffe0c0, 1.5); l1.position.set(-60, 30, 30); l2.position.set(70, 20, 20); l3.position.set(20, 60, 90); S.add(hemi, l1, l2, l3)

  // agua con reflejo de toda la escena
  const rtR = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }), tm = new T.Matrix4()
  const agua = new T.Mesh(new T.PlaneGeometry(2600, 2600), sh('varying vec3 w;varying vec4 q;uniform mat4 tm;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;q=tm*p;gl_Position=projectionMatrix*viewMatrix*p;}', `varying vec3 w;varying vec4 q;uniform sampler2D tR;uniform float refl;
  float al(vec2 p){return n2(p*.09+t*.12)*1.6+n2(p*.27-t*.2)*.7+n2(p*vec2(.8,1.1)+t*.45)*.24;}
  void main(){float d=distance(cameraPosition,w);vec2 e=vec2(.35,0.);float a0=al(w.xz);vec3 n=normalize(vec3(a0-al(w.xz+e.xy),1.15,a0-al(w.xz+e.yx)));
   float r=length(w.xz-on.xy),o=t-on.z;float an=exp(-abs(r-o*46.)*.12)*exp(-o*1.1);n.xz+=normalize(w.xz-on.xy+.001)*an*.55;float bo=sin(length(w.xz-vec2(0.,-62.))*.22-b*6.2832)*exp(-length(w.xz-vec2(0.,-62.))*.012)*.05*f;n.xz+=bo;n=normalize(n);
   vec3 v=normalize(cameraPosition-w);float fr=.03+.97*pow(1.-max(dot(n,v),0.),4.2);vec2 u=q.xy/q.w+n.xz*vec2(.075,.13)*(1.+18./(d+8.));vec3 c=refl>.5?texture2D(tR,clamp(u,.002,.998)).rgb:mix(cB,cA,.5)*.8;
   vec3 k=mix(cA*.35+vec3(.0,.012,.02),c*.95,clamp(fr+.18,0.,1.));k+=mix(A,B,.5+.5*sin(r*.05))*an*1.6;k=mix(k,cB*.9,1.-exp(-d*.0011));gl_FragColor=vec4(k,1.);}`, {}, { tR: { value: rtR.texture }, tm: { value: tm }, refl: { value: 1 } })); agua.rotation.x = -Math.PI / 2; S.add(agua)

  // gigantes
  const gig = [], cargador = new GLTFLoader(); const mirimG = []
  function rimbo(m) { m.envMapIntensity = .55; m.onBeforeCompile = s => { Object.assign(s.uniforms, { uA: U.A, uB: U.B, uF: U.f, uT: U.t }); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uA,uB;uniform float uF,uT;\nvoid main() {').replace('#include <opaque_fragment>', `vec3 vN=normalize(normal),vV=normalize(vViewPosition);float ri=pow(1.-clamp(abs(dot(vN,vV)),0.,1.),2.6);outgoingLight+=mix(uA,uB,smoothstep(-.35,.35,vN.x))*ri*(1.1+1.5*uF);\n#include <opaque_fragment>`) } }
  function pon(url, i) {
    return cargador.loadAsync(url).then(g => {
      const o = g.scene, vistos = new Set(); o.traverse(m => { if (!m.isMesh) return; m.frustumCulled = false; if (m.name === 'Numero' || m.material.name === 'Estampa' || /^Lentes/.test(m.material.name)) m.visible = false; if (!vistos.has(m.material)) { vistos.add(m.material); rimbo(m.material) } })
      return vestir(T, o, orden[i]).catch(e => console.warn('marca', e)).then(() => {
      const c = new T.Group(); c.add(o); c.scale.setScalar(24); S.add(c); const G = { c, o, baile: crearBaile(T, o), i, ve: i ? 0 : 1 }; gig[i] = G; coloca(); avisa('gigante', i); return G }) })
  }
  function coloca() { for (const G of gig) if (G) { G.c.position.set(G.i ? (G.i === 1 ? -34 : 34) : 0, -13, G.i ? -76 : -62); G.c.rotation.y = G.i ? (G.i === 1 ? .3 : -.3) : 0; G.c.visible = !G.i } }
  const lista = pon(modelos[0], 0)

  // anillos de luz detrás del gigante
  const aros = new T.Group(); aros.position.set(0, 20, -84); S.add(aros)
  for (let i = 0; i < 4; i++) { const m = new T.Mesh(new T.TorusGeometry(22 + i * 6.5, .34 - i * .04, 8, 180), sh('varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', `varying vec2 u;uniform float i;void main(){float s=step(.38,fract(u.x*(16.+i*8.)))*step(.2,h2(vec2(floor(u.x*(16.+i*8.)),floor(b*2.)+i)));float c=pow(.5+.5*sin(u.x*6.2832*2.-t*(2.+i)),3.);gl_FragColor=vec4(mix(A,B,fract(i*.5+u.x))*(.35+2.6*c*s+f*1.2),1.);}`, {}, { i: { value: i } })); m.userData.v = (i % 2 ? -1 : 1) * (.12 + i * .05); aros.add(m) }
  // barras de sonido que salen del agua
  const NB = 72, nivel = new Float32Array(NB), barras = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), sh('varying float y,k;void main(){y=position.y;vec4 p=instanceMatrix*vec4(position,1.);k=float(gl_InstanceID)/72.;gl_Position=projectionMatrix*modelViewMatrix*p;}', 'varying float y,k;void main(){float s=step(.28,fract(y*16.));gl_FragColor=vec4(mix(A,B,abs(k-.5)*2.)*(.25+1.9*s*y*y+.5*f*s),1.);}'), NB); barras.frustumCulled = false; S.add(barras)
  const m4 = new T.Matrix4(), qq = new T.Quaternion(), ej = V(0, 1, 0)
  // focos y láser
  const NH = 26, haz = new T.InstancedMesh(new T.ConeGeometry(1, 1, 20, 1, true).translate(0, -.5, 0).rotateX(Math.PI), sh('varying float y,k;varying vec3 n,v;void main(){y=position.y;k=float(gl_InstanceID);vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);n=normalize(normalMatrix*mat3(instanceMatrix)*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', `varying float y,k;varying vec3 n,v;void main(){float s=pow(abs(dot(normalize(n),v)),2.2);float on2=.35+.65*step(.35,h2(vec2(k,floor(b))));gl_FragColor=vec4(mix(A,B,mod(k,2.))*s*pow(max(1.-y,0.),1.7)*(.11+.24*f)*on2*(.7+.5*n2(vec2(y*7.-t*.3,k))),1.);}`, { ...suma, side: T.DoubleSide }), NH); haz.frustumCulled = false; S.add(haz)
  const NL = 14, laser = new T.InstancedMesh(new T.BoxGeometry(.09, .09, 1).translate(0, 0, .5), sh('varying float z,k;void main(){z=position.z;k=float(gl_InstanceID);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', 'varying float z,k;void main(){gl_FragColor=vec4(mix(B,A,mod(k,2.))*2.2*(1.-z)*(.3+.7*f),1.);}', suma), NL); laser.frustumCulled = false; S.add(laser)

  // público: siluetas propias que saltan con el pulso, con teléfonos encendidos
  const lz = document.createElement('canvas'); lz.width = 1024; lz.height = 256; { const x = lz.getContext('2d'); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round'
    for (let i = 0; i < 8; i++) { x.save(); x.translate(i * 128 + 64, 0); const ca = 84 + i % 3 * 5; x.beginPath(); x.ellipse(0, ca, 13, 16, 0, 0, 7); x.fill(); if (i % 3 === 1) { x.beginPath(); x.ellipse(0, ca + 6, 17, 22, 0, 0, 7); x.fill() } if (i % 4 === 2) x.fillRect(-14, ca - 15, 34, 7)
      x.beginPath(); x.moveTo(-27, ca + 30); x.quadraticCurveTo(0, ca + 10, 27, ca + 30); x.lineTo(24, 256); x.lineTo(-24, 256); x.fill(); x.lineWidth = 12
      const br = [[[-24, 34, -36, 8, -30, -34], [24, 34, 38, 10, 30, -40]], [[-24, 34, -44, 40, -34, 80], [24, 34, 36, 2, 40, -46]], [[-24, 34, -40, 14, -46, -20], [24, 34, 42, 46, 32, 84]], [[-24, 34, -30, 6, -14, -36], [24, 34, 32, 6, 14, -36]]][i % 4]; for (const [a, b2, c, d, e, g] of br) { x.beginPath(); x.moveTo(a, ca + b2); x.quadraticCurveTo(c, ca + d, e, ca + g); x.stroke(); x.beginPath(); x.arc(e, ca + g, 7, 0, 7); x.fill() } x.restore() } }
  const tG = new T.CanvasTexture(lz); tG.anisotropy = 4; const NP = 900, pub = new T.InstancedMesh(new T.PlaneGeometry(1.15, 2.3).translate(0, 1.15, 0), sh(`varying vec2 u;varying float k,z;attribute vec4 dt;uniform float b,f,vacio,t;void main(){k=dt.x;u=vec2((uv.x+floor(dt.x*7.99))/8.,uv.y);vec4 p=instanceMatrix*vec4(position,1.);p.y+=abs(sin((b+dt.y*.16)*3.14159))*.42*dt.z-.62+vacio*(dt.y*16.+sin(t*.5+dt.x*40.)*1.5);p.x+=sin(b*1.5708+dt.y*6.)*.07*uv.y;z=uv.y;gl_Position=projectionMatrix*modelViewMatrix*p;}`, `varying vec2 u;varying float k,z;uniform sampler2D m;void main(){float a=texture2D(m,u).r;if(a<.5)discard;float bo=1.-smoothstep(.5,1.,a);vec3 c=vec3(.012,.01,.02)+mix(A,B,step(.5,fract(k*7.)))*(pow(z,3.)*.14*(1.+f)+.02);gl_FragColor=vec4(c,1.);}`, { side: T.DoubleSide }, { m: { value: tG } }), NP); pub.frustumCulled = false
  { const d = new Float32Array(NP * 4), tel = [], fa = []; for (let i = 0; i < NP; i++) { const z = 9 - Math.pow(Math.random(), .75) * 50, x = al(-1, 1) * (26 + (9 - z) * 1.1); m4.makeTranslation(x, 0, z); const s = al(.88, 1.12); m4.scale(V(s, s, s)); pub.setMatrixAt(i, m4); d.set([Math.random(), Math.random(), al(.4, 1), 0], i * 4); if (Math.random() < .3) { tel.push(x + al(-.3, .3), 2.05 * s, z + .05); fa.push(Math.random()) } } pub.geometry.setAttribute('dt', new T.InstancedBufferAttribute(d, 4)); S.add(pub)
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(tel, 3)); g.setAttribute('fa', new T.Float32BufferAttribute(fa, 1)); const p = new T.Points(g, sh('attribute float fa;varying float k;uniform float t,b,vacio,esc;void main(){k=fa;vec3 p=position;p.x+=sin(t*1.4+fa*6.)*.16;p.y+=abs(sin((b+fa*.16)*3.14159))*.3-.35+vacio*fa*16.;vec4 q=modelViewMatrix*vec4(p,1.);gl_PointSize=esc*.5/-q.z;gl_Position=projectionMatrix*q;}', 'varying float k;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(.8,.9,1.2),C,k)*smoothstep(.5,.0,r)*1.5,1.);}', suma, { esc: { value: 800 } })); p.frustumCulled = false; pub.userData.tel = p; S.add(p) }

  // cromos que flotan: estrellas, corazones y cristales
  const forma = (k) => { const s = new T.Shape(); if (k) { s.moveTo(0, -.9); s.bezierCurveTo(-1.5, .1, -.9, 1.15, 0, .5); s.bezierCurveTo(.9, 1.15, 1.5, .1, 0, -.9) } else for (let i = 0; i <= 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .45 : 1.05; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r) } return new T.ExtrudeGeometry(s, { depth: .16, bevelEnabled: true, bevelSize: .13, bevelThickness: .16, bevelSegments: 4, curveSegments: 14 }).center() }
  const mC = sh('varying vec3 n,w;void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}', 'varying vec3 n,w;void main(){vec3 N=normalize(n),V0=normalize(cameraPosition-w),r=reflect(-V0,N);float fr=pow(max(1.-abs(dot(N,V0)),0.),2.);vec3 iri=.5+.5*cos(6.2832*(fr*1.4+r.y*.35+t*.05)+vec3(0.,2.1,4.2));float ban=smoothstep(.55,.95,sin(r.x*7.+r.y*5.+t*.6));vec3 c=mix(cB,cA,.5+.5*r.y)*.6+mix(A,B,.5+.5*r.x)*.75+iri*(.25+fr)+vec3(ban)*1.3+C*pow(max(r.y,0.),6.)*1.6;gl_FragColor=vec4(c,1.);}'), cromos = [forma(0), forma(1), new T.OctahedronGeometry(1).scale(.62, 1.35, .62)].map((g, j) => { const m = new T.InstancedMesh(g, mC, 26); m.frustumCulled = false; m.userData.d = Array.from({ length: 26 }, () => ({ a: al(0, 6.28), r: al(20, 74), y: al(5, 58), s: al(.7, 2.3), v: al(.04, .13), g: al(0, 6), z: al(-26, 14) })); m.visible = false; S.add(m); return m })
  const pm = new T.PMREMGenerator(R), eS = new T.Scene(); { const g = new T.Mesh(new T.SphereGeometry(20, 32, 24), sh('varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'varying vec3 d;void main(){vec3 r=normalize(d);float s=smoothstep(.72,.8,sin(r.x*9.+r.y*4.))*step(-.1,r.y);gl_FragColor=vec4(mix(cB,cA,.5+.5*r.y)*1.2+mix(A,B,step(0.,r.x))*s*3.+C*smoothstep(.93,.99,r.y)*4.,1.);}', { side: T.BackSide })); eS.add(g) } let envRT = null
  function entorno() { const v = envRT; envRT = pm.fromScene(eS, .03, .1, 60); S.environment = envRT.texture; S.environmentIntensity = .5; v?.dispose() }

  // medusas del acto bajo el agua
  const med = new T.InstancedMesh(new T.SphereGeometry(1, 24, 14, 0, 6.2832, 0, 1.75), sh('varying float y,k;varying vec3 n,v;uniform float t;void main(){k=float(gl_InstanceID);float p=sin(t*1.7+k*2.1);vec3 q=position;q.xz*=1.+.18*p*(1.-q.y);q.y*=1.-.14*p;y=q.y;vec4 w=modelViewMatrix*instanceMatrix*vec4(q,1.);n=normalize(normalMatrix*mat3(instanceMatrix)*normal);v=normalize(-w.xyz);gl_Position=projectionMatrix*w;}', 'varying float y,k;varying vec3 n,v;void main(){float r=pow(1.-abs(dot(normalize(n),v)),2.);gl_FragColor=vec4(mix(A,mix(B,vec3(1.,.4,.9),fract(k*.37)),y)*(r*1.3+.08+.3*f*r),1.);}', { ...suma, side: T.DoubleSide }), 34); med.frustumCulled = false; med.visible = false; S.add(med); const mD = Array.from({ length: 34 }, () => ({ x: al(-70, 70), y: al(0, 55), z: al(-90, 2), s: al(1, 4.2), v: al(.5, 1.5) }))

  // chispas: ambiente y fuegos, movidas en la tarjeta gráfica
  const NC = 6000, gC = new T.BufferGeometry(), cP = new Float32Array(NC * 3), cV = new Float32Array(NC * 3), cI = new Float32Array(NC * 3).fill(-99); gC.setAttribute('position', new T.BufferAttribute(cP, 3)); gC.setAttribute('ve', new T.BufferAttribute(cV, 3)); gC.setAttribute('inf', new T.BufferAttribute(cI, 3))
  const chis = new T.Points(gC, sh('attribute vec3 ve,inf;varying float e,k;uniform float t,esc,vacio;void main(){float d=t-inf.x;e=1.-d/inf.y;k=inf.z;vec3 p=position+ve*(1.-exp(-d*1.6))/1.6;p.y-=d*d*2.2*(1.-vacio);vec4 q=modelViewMatrix*vec4(p,1.);gl_PointSize=(d<0.||e<0.)?0.:esc*(.5+.6*fract(k*9.))*sqrt(max(e,0.))/-q.z;gl_Position=projectionMatrix*q;}', 'varying float e,k;void main(){float r=length(gl_PointCoord-.5);if(e<0.||r>.5)discard;vec3 c=k<.45?A:(k<.85?B:C);gl_FragColor=vec4(c*smoothstep(.5,.0,r)*e*3.4,1.);}', suma, { esc: { value: 800 } })); chis.frustumCulled = false; S.add(chis); let ic = 0
  function estalla(p, n = 160, v = 17, vida = 2.4, dib = 0) { for (let i = 0; i < n; i++) { const j = ic++ % NC, a = Math.acos(1 - 2 * (i + .5) / n), b = i * 2.39996, s = v * (dib ? 1 : al(.72, 1.05)); let x = Math.sin(a) * Math.cos(b), y = Math.cos(a), z = Math.sin(a) * Math.sin(b); if (dib) { const q = i / n * 6.2832; x = 16 * Math.sin(q) ** 3 / 15; y = (13 * Math.cos(q) - 5 * Math.cos(2 * q) - 2 * Math.cos(3 * q) - Math.cos(4 * q)) / 15; z = al(-.06, .06) } cP.set([p.x, p.y, p.z], j * 3); cV.set([x * s, y * s, z * s], j * 3); cI.set([U.t.value, vida * al(.6, 1), Math.random()], j * 3) } gC.attributes.position.needsUpdate = gC.attributes.ve.needsUpdate = gC.attributes.inf.needsUpdate = true }
  // esfera de energía al mantener apretado
  const orbe = new T.Mesh(new T.IcosahedronGeometry(1, 6), sh('varying vec3 n,v,o;uniform float t;void main(){o=position;vec3 p=position*(1.+.06*sin(position.y*9.+t*11.)*sin(position.x*7.-t*8.));n=normalize(normalMatrix*normal);vec4 w=modelViewMatrix*vec4(p,1.);v=normalize(-w.xyz);gl_Position=projectionMatrix*w;}', 'varying vec3 n,v,o;void main(){float r=pow(1.-max(dot(n,v),0.),1.6);float e=fb(o.xy*4.+t*2.)*fb(o.yz*5.-t*2.4);gl_FragColor=vec4(C*(.6+pow(e*3.2,3.))+mix(A,B,e)*r*3.,1.);}')); orbe.visible = false; S.add(orbe)

  // acabado de cámara
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }), b1 = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }), b2 = b1.clone(), b3 = b1.clone(), b4 = b1.clone(), cq = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sq = new T.Scene(), tri = new T.Mesh(new T.PlaneGeometry(2, 2)); tri.frustumCulled = false; sq.add(tri)
  const vP = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', mp = (fragmentShader, u) => new T.ShaderMaterial({ vertexShader: vP, fragmentShader, uniforms: u, depthTest: false, depthWrite: false })
  const mB = mp('varying vec2 u;uniform sampler2D m;void main(){vec3 c=min(texture2D(m,u).rgb,vec3(9.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.75,1.7,l),1.);}', { m: { value: null } }), mD2 = mp('varying vec2 u;uniform sampler2D m;uniform vec2 d;void main(){vec3 s=texture2D(m,u).rgb*.227;vec2 a=d*1.3846,b=d*3.2308;s+=(texture2D(m,u+a).rgb+texture2D(m,u-a).rgb)*.3162+(texture2D(m,u+b).rgb+texture2D(m,u-b).rgb)*.0703;gl_FragColor=vec4(s,1.);}', { m: { value: null }, d: { value: new T.Vector2() } })
  const mF = mp(`varying vec2 u;uniform sampler2D m,x,y;uniform float t,f,vel,ca;uniform vec3 fl;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
   vec3 ac(vec3 v){return clamp((v*(2.51*v+.03))/(v*(2.43*v+.59)+.14),0.,1.);}
   void main(){vec2 c=u-.5;float k=ca*dot(c,c);vec3 a=vec3(texture2D(m,u-c*k).r,texture2D(m,u).g,texture2D(m,u+c*k).b);a+=texture2D(x,u).rgb*.55+texture2D(y,u).rgb*.6;a+=fl;a*=1.-dot(c,c)*.75;a=ac(a*1.05);a=pow(a,vec3(1./2.2));a+=(h(u*917.+fract(t))-.5)*.022;gl_FragColor=vec4(a*vel,1.);}`, { m: { value: rt.texture }, x: { value: b1.texture }, y: { value: b3.texture }, t: U.t, f: U.f, vel: { value: 0 }, ca: { value: .02 }, fl: { value: V(0, 0, 0) } })
  const pase = (m, d) => { tri.material = m; R.setRenderTarget(d); R.render(sq, cq) }

  let W = 1, H = 1, esc = 1, dpr = 1, calidad = 2, ms = 16, cuenta = 0, acto = 0, tA = 0, ener = 0, gx = 0, gy = 0, dx = 0, dy = 0, cargaT = -1, golpeT = 0, viaje = 0, pf = 1, ultB = 0, finTres = false, muerto = false, flA = 0
  const A = ACTOS.map(a => ({ ...a, a: col(a.a), b: col(a.b), c: col(a.c), cieloA: col(a.cieloA), cieloB: col(a.cieloB) }))
  function talla(w, h) { W = Math.max(2, w); H = Math.max(2, h); dpr = Math.min(window.devicePixelRatio || 1, 1.75); pendiente = true }
  function aplica() { const w = Math.round(W * dpr * esc), h = Math.round(H * dpr * esc); R.setPixelRatio(1); R.setSize(w, h, false); rt.samples = calidad > 1 ? 4 : 0; rt.dispose(); rt.setSize(w, h); const q = calidad > 1 ? .5 : .33; rtR.setSize(Math.max(2, w * q | 0), Math.max(2, h * q | 0)); b1.setSize(w >> 2 || 1, h >> 2 || 1); b2.setSize(w >> 2 || 1, h >> 2 || 1); b3.setSize(w >> 4 || 1, h >> 4 || 1); b4.setSize(w >> 4 || 1, h >> 4 || 1); cam.aspect = W / H; cam.fov = W < H ? 62 : 48; cam.updateProjectionMatrix(); pub.userData.tel.material.uniforms.esc.value = chis.material.uniforms.esc.value = h; agua.material.uniforms.refl.value = calidad ? 1 : 0; pub.count = calidad ? NP : 420 }
  function pasa(n) { acto = (n + A.length) % A.length; tA = 0; mus.acto = acto; viaje = 1; flA = .5; U.on.value.set(0, -62, U.t.value); mus.golpe(1.5); if (acto === 4 && !finTres && modelos.length > 1) { finTres = true; modelos.slice(1).forEach((u, i) => pon(u, i + 1).catch(() => { })) } avisa('acto', acto) }
  const ray = new T.Raycaster(), pl = new T.Plane(V(0, 1, 0), 0), pun = V()
  // apunta al agua o al cielo según donde se toque
  function punto(x, y) { ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), cam); if (ray.ray.direction.y < -.02 && ray.ray.intersectPlane(pl, pun) && pun.distanceTo(cam.position) < 260) return { p: pun.clone(), agua: true }; return { p: ray.ray.at(al(70, 95), V()).clone(), agua: false } }
  function suma32(v) { ener = Math.min(1, ener + v); if (ener >= 1) { ener = 0; estalla(V(0, 34, -58), 700, 34, 3.6); pasa(acto + 1) } }
  let pendiente = false
  function pinta(dt) { if (pendiente) { pendiente = false; aplica() }
    if (muerto) return; const t0 = performance.now(); dt = Math.min(dt, .1); U.t.value += dt; const t = U.t.value, a = A[acto]; tA += dt
    const b = mus.pulso(t), k = 1 - Math.exp(-dt * 1.7), fue = Math.pow(1 - b % 1, 2.4) * (suave ? .35 : 1); U.b.value = b; U.f.value = fue; U.ener.value = ener
    for (const [u, c] of [['A', 'a'], ['B', 'b'], ['C', 'c'], ['cA', 'cieloA'], ['cB', 'cieloB']]) U[u].value.lerp(a[c], k)
    U.hondo.value += ((acto === 2 ? 1 : 0) - U.hondo.value) * k; U.vacio.value += ((acto === 3 ? 1 : 0) - U.vacio.value) * k * .6
    const ho = U.hondo.value, va = U.vacio.value; S.fog.color.copy(U.cB.value).multiplyScalar(.55); S.fog.density = .0011 + ho * .0065; l1.color.copy(U.A.value); l2.color.copy(U.B.value); l1.intensity = 2.4 + 2.2 * fue; l2.intensity = 2.4 + 2.2 * fue; l3.color.copy(U.C.value); hemi.color.copy(U.cB.value).lerp(U.C.value, .4)
    if (cuenta++ % 90 === 0 || viaje > .97) entorno(); viaje = Math.max(0, viaje - dt * .5)
    if (tA > a.seg) pasa(acto + 1)
    const nB = Math.floor(b); if (nB !== ultB) { ultB = nB; if (acto === 4 && nB % 2 === 0) estalla(V(al(-70, 70), al(38, 74), al(-130, -80)), 200, al(15, 25), 2.8, nB % 8 === 0); if (acto === 1 && nB % 8 === 0) estalla(V(al(-46, 46), al(34, 60), -90), 200, 13, 2.8, 1) }
    // gigantes
    for (const G of gig) if (G) { const ver = !G.i || acto === 4; G.ve += ((ver ? 1 : 0) - G.ve) * k; G.c.visible = G.ve > .02; const f = G.baile.paso(b + G.i * .5, dt); G.c.position.y = -13 - (1 - G.ve) * 46 - f * .5 + va * 7 + ho * (4 + Math.sin(t * .6) * 2); G.c.rotation.y = (G.i ? (G.i === 1 ? .3 : -.3) : 0) + Math.sin(b * Math.PI / 16) * .14 + gx * .25 }
    aros.children.forEach((m, i) => { m.rotation.z += m.userData.v * dt * (1 + ener * 3); m.rotation.x = Math.sin(t * .3 + i) * .16 * (1 + va * 3); m.rotation.y = Math.cos(t * .24 + i * 1.7) * .2 * (1 + va * 3); m.scale.setScalar(1 + fue * .025 * (i + 1)) })
    if (!mus.bandas(NB, nivel)) for (let i = 0; i < NB; i++) { const c = Math.abs(i - NB / 2) / (NB / 2); nivel[i] = (.25 + .75 * Math.abs(Math.sin(i * 1.7 + Math.floor(b * 2) * 2.3))) * (.35 + .65 * Math.pow(1 - (b * 2) % 1, 1.3)) * (1 - c * .5) }
    for (let i = 0; i < NB; i++) { const c = i / (NB - 1) - .5, g = c * 2.5; m4.makeRotationY(-g); m4.scale(V(1.05, Math.max(.4, nivel[NB / 2 - Math.abs(i - NB / 2) | 0] * 15), .5)); m4.setPosition(Math.sin(g) * 46, ho * -8 + va * (3 + Math.sin(i + t) * 2), -44 - Math.cos(g) * 40 + 16); barras.setMatrixAt(i, m4) } barras.instanceMatrix.needsUpdate = true
    for (let i = 0; i < NH; i++) { const l = i % 2 ? 1 : -1, j = i / NH, x = l * (12 + j * 58), fa = b * Math.PI / 8 + i * .7; qq.setFromEuler(new T.Euler(-.3 + Math.sin(fa) * .42, 0, -l * .28 + Math.cos(fa * .9) * .5)); m4.compose(V(x, -1, -66 - (i % 3) * 14), qq, V(7.5, 120, 7.5)); haz.setMatrixAt(i, m4) } haz.instanceMatrix.needsUpdate = true
    for (let i = 0; i < NL; i++) { const l = i % 2 ? 1 : -1, w = Math.sin(b * Math.PI / 4 + i * .45) * .55; qq.setFromEuler(new T.Euler(-.12 - (i >> 1) * .055 + Math.sin(b * .8 + i) * .05, l * (-.1 + w), 0)); m4.compose(V(l * 40, 3, -74), qq, V(1, 1, 190)); laser.setMatrixAt(i, m4) } laser.instanceMatrix.needsUpdate = true; laser.visible = acto !== 2 && tA > 8
    haz.visible = true; med.visible = ho > .05; agua.visible = ho < .6; rocas.children.forEach(m => { m.position.y = m.userData.y + va * m.userData.k * (26 + Math.sin(t * .3 + m.userData.k * 9) * 5) - ho * 10; m.rotation.y += dt * .02 * va })
    if (med.visible) { mD.forEach((d, i) => { const y = (d.y + t * d.v) % 62 - 4, s = d.s * ho; m4.makeScale(s, s, s); m4.setPosition(d.x + Math.sin(t * .3 + i) * 3, y, d.z); med.setMatrixAt(i, m4) }); med.instanceMatrix.needsUpdate = true }
    cromos.forEach((m, j) => { const ver = (acto === 1 && j < 2) || (acto === 3 && j !== 1) || acto === 4; m.userData.v = (m.userData.v || 0) + ((ver ? 1 : 0) - (m.userData.v || 0)) * k; const q = m.userData.v; m.visible = q > .02; if (!m.visible) return; m.userData.d.forEach((d, i) => { const an2 = d.a + t * d.v; qq.setFromEuler(new T.Euler(Math.sin(t * .5 + d.g) * .4, t * .8 + d.g, Math.sin(t * .4 + d.g) * .3)); const s = d.s * q * (1 + fue * .12); m4.compose(V(Math.cos(an2) * d.r, d.y + Math.sin(t * .6 + d.g) * 2, -58 + Math.sin(an2) * d.r * .75 + d.z * .3), qq, V(s, s, s)); m.setMatrixAt(i, m4) }); m.instanceMatrix.needsUpdate = true })
    if (cuenta % 3 === 0) { const j = ic++ % NC; cP.set([al(-50, 50), al(0, 34), al(-70, 10)], j * 3); cV.set([al(-1, 1), al(1, 5), al(-1, 1)], j * 3); cI.set([t, al(2, 5), Math.random()], j * 3); gC.attributes.position.needsUpdate = gC.attributes.ve.needsUpdate = gC.attributes.inf.needsUpdate = true }
    if (cargaT >= 0) { cargaT += dt; const s = Math.min(9, 1 + cargaT * 4.2); orbe.visible = true; orbe.scale.setScalar(s * (1 + .05 * Math.sin(t * 30))); orbe.position.set(0, 47 + s * .4, -58) } else if (orbe.visible) { orbe.scale.multiplyScalar(Math.exp(-dt * 9)); if (orbe.scale.x < .1) orbe.visible = false }
    // cámara de concierto: planos largos que derivan, sin cortes bruscos
    gx += (dx - gx) * (1 - Math.exp(-dt * 3.5)); gy += (dy - gy) * (1 - Math.exp(-dt * 3.5)); dx *= Math.exp(-dt * .12); dy *= Math.exp(-dt * .12); const lejos = Math.max(1, Math.min(1.5, .95 / cam.aspect)), v = t * .055, an3 = Math.sin(v) * .34 + gx * 1.25, r = (74 + Math.cos(v * 1.7) * 13) * lejos - viaje * 9
    cam.position.set(Math.sin(an3) * r, Math.max(2.4, 6.2 + Math.sin(v * 1.3) * 3 + gy * 30 + va * 7 + ho * 5) + viaje * 3, -56 + Math.cos(an3) * r); cam.lookAt(0, 17.5 + gy * 5 + va * 5, -62); cam.position.y += fue * .05 * (suave ? 0 : 1); cam.updateMatrixWorld()
    R.info.reset()
    if (agua.visible && calidad) { camR.copy(cam); const o = V().setFromMatrixPosition(cam.matrixWorld), d = V(0, 0, -1).transformDirection(cam.matrixWorld); camR.position.set(o.x, -o.y, o.z); camR.up.set(0, -1, 0); camR.lookAt(o.x + d.x, -(o.y + d.y), o.z + d.z); camR.up.set(0, 1, 0); camR.updateMatrixWorld(); camR.projectionMatrix.copy(cam.projectionMatrix); tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(camR.projectionMatrix).multiply(camR.matrixWorldInverse); agua.visible = false; R.clippingPlanes = [new T.Plane(V(0, 1, 0), 0)]; const pv = pub.visible; R.setRenderTarget(rtR); R.clear(); R.render(S, camR); R.clippingPlanes = []; agua.visible = true; pub.visible = pv }
    R.setRenderTarget(rt); R.clear(); R.render(S, cam)
    mB.uniforms.m.value = rt.texture; pase(mB, b1); const bl = (x, y, w, h) => { mD2.uniforms.m.value = x.texture; mD2.uniforms.d.value.set(1 / w, 0); pase(mD2, y); mD2.uniforms.m.value = y.texture; mD2.uniforms.d.value.set(0, 1 / h); pase(mD2, x) }; bl(b1, b2, b1.width, b1.height); mD2.uniforms.m.value = b1.texture; mD2.uniforms.d.value.set(1 / b1.width, 0); pase(mD2, b3); bl(b3, b4, b3.width, b3.height); bl(b3, b4, b3.width * .6, b3.height * .6)
    pf = Math.max(0, pf - dt * .7); flA *= Math.exp(-dt * 2.6); mF.uniforms.vel.value = 1 - pf; mF.uniforms.fl.value.set(U.C.value.r, U.C.value.g, U.C.value.b).multiplyScalar(flA * (suave ? .1 : .32)); mF.uniforms.ca.value = suave ? 0 : .012 + .02 * fue + flA * .06; pase(mF, null)
    ener = Math.max(0, ener - dt * .008); return performance.now() - t0
  }
  // ajusta nitidez y carga según lo que aguante el equipo
  function regula(ms2) { ms += (ms2 - ms) * .06; if (cuenta < 90 || cuenta % 75) return; if (ms > 27) { if (esc > .62) esc -= .13; else if (calidad > 1) calidad--; else if (esc > .42) esc -= .1; else return; ms = 20; pendiente = true } else if (ms < 17.4 && esc < 1 && cuenta % 450 === 0) { esc = Math.min(1, esc + .08); pendiente = true } }
  return {
    R, S, cam, U, gig, mus, lista, talla, pinta, regula, actos: ACTOS, programa: /swiftshader|llvmpipe|software|basic render/i.test(nom),
    get acto() { return acto }, get energia() { return ener }, get suena() { return mus.suena }, get ms() { return ms }, get calidad() { return calidad },
    toque(x, y) { const q = punto(x, y), d = Math.min(U.b.value % 1, 1 - U.b.value % 1), ritmo = d < .17; if (q.agua) { U.on.value.set(q.p.x, q.p.z, U.t.value); estalla(q.p.setY(.5), 90, 12, 1.8) } else estalla(q.p, ritmo ? 260 : 150, ritmo ? 23 : 15, 2.5, acto === 1); mus.golpe(ritmo ? 1.5 : 1); suma32(ritmo ? .09 : .035); return ritmo },
    carga(si) { if (si) { if (cargaT < 0) cargaT = 0 } else if (cargaT >= 0) { const c = Math.min(1, cargaT / 2); cargaT = -1; flA = .3 + c * .5; estalla(orbe.position, 200 + c * 700 | 0, 18 + c * 26, 3.2); U.on.value.set(0, -58, U.t.value); mus.golpe(.6); suma32(.1 + c * .4) } },
    mira(x, y) { dx = Math.max(-.85, Math.min(.85, dx - x)); dy = Math.max(-.12, Math.min(.9, dy + y)) }, siguiente: () => pasa(acto + 1), ir: pasa, sonar: v => mus.sonar(v),
    cierra() { muerto = true; mus.cierra(); R.dispose() }
  }
}
