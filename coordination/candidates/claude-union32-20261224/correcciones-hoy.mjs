import { juegoDot, espacioDot } from './mejoras-dot.mjs'
// Correcciones propias de la base del 24 dic. fuera: correcciones viejas que aquí no aplican.
export const fuera = ['{ corre: vmax > 4, libre: !OTRO }']
export default {
// sombras de sol de Dot (candidates/sombra-solar32) puestas por texto sobre el cielo.js de hoy
'cielo.js': [
  ["export const LUZ = `uniform vec3 uL,uSo,uAm;uniform float uDi,uHu,uNi,uRe,uVi;uniform sampler2D tSh;uniform mat4 mSh;", () => "export const LUZ = `uniform vec3 uL,uSo,uAm;uniform float uDi,uHu,uNi,uRe,uVi,uSh;uniform sampler2D tSh;uniform mat4 mSh;"],
  ["float som(vec3 p,vec3 n){vec3 s=(mSh*vec4(p+n*.35,1.)).xyz*.5+.5;if(s.x<.01||s.y<.01||s.x>.99||s.y>.99||s.z>1.)return 1.;float r=0.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-.5:.5,i==0||i==2?-.5:.5)/1024.;r+=step(s.z-.0016,texture2D(tSh,s.xy+o).r);}return r*.25;}", () => "float som(vec3 p,vec3 n){if(uSh<.5)return 1.;vec3 s=(mSh*vec4(p+n*.35,1.)).xyz*.5+.5;float e=max(abs(s.x-.5),abs(s.y-.5))*2.;if(e>=.98||s.z<0.||s.z>1.)return 1.;float r=0.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-.5:.5,i==0||i==2?-.5:.5)/1024.;r+=step(s.z-.0016,texture2D(tSh,s.xy+o).r);}return mix(r*.25,1.,smoothstep(.84,.98,e));}"],
  ["uTi: { value: 0 } }", () => "uSh: { value: 0 }, uTi: { value: 0 } }"],
  ["  const ahora = () => {", () => "  const shadowL32=V3(), shadowReset32=()=>{u.uSh.value=0;A.cs=0;};let retryShadow32=0;\n  const ahora = () => {"],
  ["async poner(la, lo) { ", () => "async poner(la, lo) { shadowReset32(); retryShadow32 = 0; "],
  ["ponerHora(h) { ", () => "ponerHora(h) { shadowReset32(); "],
  ["mostrar(v) { ", () => "mostrar(v) { if (g.visible !== v) shadowReset32(); "],
  ["    sombras(grupo, p) { if (u.uSo.value.x < .04) return; A.cs = (A.cs || 0) + 1; if (Math.hypot(ps.x - p.x, ps.z - p.z) < 14 && A.cs < 40) return; A.cs = 0; ps.copy(p); const L = u.uL.value; camS.position.copy(p).addScaledVector(L, 300); camS.up.set(0, 1, 0); if (L.y > .98) camS.up.set(0, 0, 1); camS.lookAt(p); camS.updateMatrixWorld(); a1.copy(p).project(camS); const vis = [], hijos = S.children.filter(c => c !== grupo && c.visible); for (const c of hijos) c.visible = false; grupo.traverse(m => { if ((m.userData.sombra || m.isPoints) && m.visible) { m.visible = false; vis.push(m) } }); const bg = S.background; S.background = null; S.overrideMaterial = mDep; const pr = R.getRenderTarget(); R.setRenderTarget(rt); R.clear(); R.render(S, camS); R.setRenderTarget(pr); S.overrideMaterial = null; S.background = bg; for (const c of hijos) c.visible = true; for (const m of vis) m.visible = true; u.mSh.value.multiplyMatrices(camS.projectionMatrix, camS.matrixWorldInverse) } }", () => "    sombras(grupo,p){\n      if(!grupo?.visible||u.uSo.value.x<.04){shadowReset32();return false;}\n      const L=u.uL.value;if(!Number.isFinite(L.lengthSq())||L.lengthSq()<.5||!Number.isFinite(p.x+p.y+p.z)){shadowReset32();return false;}\n      if(retryShadow32>0){--retryShadow32;return false;}\n      A.cs=(A.cs||0)+1;\n      if(u.uSh.value>.5&&Math.hypot(ps.x-p.x,ps.z-p.z)<14&&shadowL32.dot(L)>.99965&&A.cs<40)return false;\n      shadowReset32();camS.position.copy(p).addScaledVector(L,300);camS.up.set(0,1,0);if(L.y>.98)camS.up.set(0,0,1);camS.lookAt(p);camS.updateMatrixWorld();\n      const vis=[],hijos=S.children.filter(c=>c!==grupo&&c.visible),bg=S.background,ov=S.overrideMaterial,pr=R.getRenderTarget(),face=R.getActiveCubeFace?.()??0,mip=R.getActiveMipmapLevel?.()??0;\n      let ok=false;\n      try{for(const c of hijos)c.visible=false;grupo.traverse(m=>{if((m.userData.sombra||m.isPoints)&&m.visible){vis.push(m);m.visible=false;}});S.background=null;S.overrideMaterial=mDep;R.setRenderTarget(rt);R.clear();R.render(S,camS);ok=true;}\n      catch{retryShadow32=15;}\n      finally{S.overrideMaterial=ov;S.background=bg;for(const c of hijos)c.visible=true;for(const m of vis)m.visible=true;R.setRenderTarget(pr,face,mip);}\n      if(ok){u.mSh.value.multiplyMatrices(camS.projectionMatrix,camS.matrixWorldInverse);ps.copy(p);shadowL32.copy(L);u.uSh.value=1;}return ok;\n    } }"]
],
'espacio.js': espacioDot,
'juego.js': [
  ...juegoDot,
  ["if (e.code === 'Space' && modo === 'juego' && !J.enAuto && !J.sec && !J.silla && !J.alt)", "if (e.code === 'Space' && J.alt && !e.repeat) saltar(); if (e.code === 'Space' && modo === 'juego' && !J.enAuto && !J.sec && !J.silla && !J.alt)"],
  // salto de Dot (claude-20261224-0706): si se pide un instante antes de caer, se guarda y sale al tocar el piso
  ["function saltar() { if (modo !== 'juego' || J.enAuto || J.sec || J.silla || J.alt) return; J.vy", "let saltoBuffer32 = 0\nfunction saltar() { if (modo !== 'juego' || sis?.abierto || J.enAuto || J.sec || J.silla) { saltoBuffer32 = 0; return } if (J.alt) { if (!TR.vuela && J.vy < 0 && J.alt < .45) saltoBuffer32 = .16; return } saltoBuffer32 = 0; J.vy"],
  // relieve y desgaste de muros y piso; la versión liviana no lo usa
  ["import { crearUnion32, crearAlcance32 } from './union32.mjs'\n", "import { crearUnion32, crearAlcance32 } from './union32.mjs'\nimport { textura32 } from './textura32.mjs'\n"],
  ["reflectedLight.indirectDiffuse += lightMapTexel.rgb*lightMapTexel.rgb;') }", "reflectedLight.indirectDiffuse += lightMapTexel.rgb*lightMapTexel.rgb;'); if (d.map && !LIV32) textura32(x, 'vP', U.tC, false) }"],
  ["diffuseColor.rgb*=zk[i];}') };", "diffuseColor.rgb*=zk[i];}'); if (d.map && d.k !== 'vidrio' && !LIV32) textura32(x, 'vQ', U.tC, true) };"],
  ['{ corre: vmax > 4, libre: !OTRO && !concierto?.activo }', '{ corre: vmax > 4, libre: union32.pie && !TR.vuela }', 1, 32],
  ["(OTRO || coh?.cerca(J.pos) ? cercaR(J.pos) : cosas?.cerca(J.pos));", "(OTRO || coh?.cerca(J.pos) ? cercaR(J.pos) : cosas?.cerca(J.pos)); union32.objetivo = !on || OTRO || mini32?.dentro || J.enAuto || J.sec || J.silla ? null : co?.p ? [co.p[0], co.p[1]] : J.pos.distanceTo(C.pos) < 3.4 ? [C.pos.x, C.pos.z, 2.5] : null;", 1, 1],
  // ideas propias: navidad, portales y desafío del día
  ["import { crearUnion32, crearAlcance32 } from './union32.mjs'\n", "import { crearUnion32, crearAlcance32 } from './union32.mjs'\nimport { crearIdeas32 } from './ideas32/ideas32.mjs'\nlet ideas32 = null\n"],
  ["window.mini32 = mini32;", "window.mini32 = mini32; ideas32 = crearIdeas32({ aire: () => respiracion32, T, S, R, J, C, CFG, NUM, cam, mira, cosas, LIV32, env: cubo.texture, alcance: alcance32, union: union32, parkour: parkour32, jefe: jefe32, asalto: asalto32, sonido: () => AJ.sonido, negro: v => negro = v, telefono: k => sis?.telefono(k), paga: n => { if (crimen) return crimen.plata(n); try { const v = JSON.parse(localStorage.getItem('vida32') || '{}'); v.plata = (v.plata ?? 200) + n; localStorage.setItem('vida32', JSON.stringify(v)) } catch { } } }); sis?.suma32((...a) => ideas32.apps(...a));"],
  ["  union32.paso(dt);\n", "  union32.paso(dt); ideas32?.paso(dt, estado32()); if (saltoBuffer32 > 0) { saltoBuffer32 -= dt; if (!J.alt) saltar() }\n"],
  ['get tienda32() { return tienda32 }, ', 'get ideas32() { return ideas32 }, get mods32() { return mods32 }, get realismo32() { return realismo32 }, get clip32() { return clip32 }, video32: () => clip32.pon(true, cam, cv), ']
],
// la pantalla de cine caía donde estuvieras mirando: encima de un muro, de la calle o tapando la vista. En el barrio tiene su lugar fijo
'cine32.mjs': [
  ["g.rotation.y = J.dir + Math.PI; g.visible = true }", n => "g.rotation.y = J.dir + Math.PI; if (!window.realM?.()) { const F = " + { 32: '[13.5, 4.4, Math.PI]', 27: '[19.2, -13, -Math.PI / 2]', 509: '[-38, 5.2, Math.PI]' }[n] + "; g.position.set(F[0], 0, F[1]); g.rotation.y = F[2] } g.visible = true }"],
  ["if (armado && d < 2.4 && puede())", "if (armado && d < 2.4 && !window.ocupado32 && puede())"]
],
// el escritorio y el teléfono del juego llevan de fondo el concierto del video; se descarga solo al abrirlos y no suena
'sistema.js': [
  ['gap:8px;align-content:start}', 'gap:8px;align-content:start;overflow-x:auto;scrollbar-width:thin}'],
  ["const mon = el('div', { className: 'mon' })", "const mon = (m => (fondo32(m, 1), m))(el('div', { className: 'mon' }))"],
  ["  function abrirPC() {", "  function fondo32(a, on) { let v = a.querySelector('video.con32'); if (!on) return v?.remove(); if (v) return; v = el('video', { className: 'con32', src: './concierto-fondo.mp4', loop: true, playsInline: true, tabIndex: -1, st: 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.8;pointer-events:none' }); v.muted = true; v.setAttribute('aria-hidden', 'true'); v.onerror = () => v.remove(); a.prepend(v); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) v.play()?.catch(() => { }) }\n  if (SO !== '27 OS' && SO !== '509 OS') new MutationObserver(() => fondo32(tel.querySelector('.pant'), !tel.hidden)).observe(tel, { attributes: true, attributeFilter: ['hidden'] })\n  function abrirPC() {"],
  ["const A = { get abierto()", "const A = { suma32: f => f(APPS, SVG, { el, texto, boton, cerrar: () => A.cerrar() }), get abierto()"]
],
// main puso su app Juegos encima de la biblioteca, justo donde vive la tienda: quedan las dos
'extra32.mjs': [
  ["  APPS.biblioteca = { n: 'Juegos',", `  SVG.juegos32 = '<path d="M7 8h10a5 5 0 0 1 4.500 7.200c-.9 2-3 2.300-4.300.8L16 14.500H8L6.800 16c-1.300 1.500-3.400 1.200-4.300-.8A5 5 0 0 1 7 8zM8 10v3M6.500 11.500h3M15.500 10.500h.01M17.500 12.500h.01"/>'\n  APPS.juegos32 = { n: 'Juegos',`],
  ['  delete APPS.serp\n', ''],
  ["} else if (!fondo) { fondo = marco(", "} else if (!fondo && zona !== '32') { fondo = marco("],
  // la web se abre dentro del teléfono, sin salir del juego
  ["f() { location.href = '../' } }", "grande: 1, f(q) { const s = [['Inicio', '../'], ['Apps', 'https://32sosayon.com/apps-32/'], ['27gunssosa', 'https://27gunssosa.pages.dev/'], ['LaFnn509', 'https://lafnn509.pages.dev/']], v = el('iframe', { title: 'La web', st: 'width:100%;height:62vh;border:0;border-radius:12px;background:#fff' }), a = el('a', { className: 'b', target: '_blank', rel: 'noopener', textContent: 'Abrir completa' }), va = u => { v.src = a.href = u }; q.append(el('div', { className: 'fil' }, ...s.map(([n, u]) => boton(n, () => va(u)))), v, a); va(s[0][1]) } }"]
]
}
