// Correcciones propias de la base del 24 dic. fuera: correcciones viejas que aquí no aplican.
export const fuera = ['{ corre: vmax > 4, libre: !OTRO }']
export default {
'juego.js': [
  ['{ corre: vmax > 4, libre: !OTRO && !concierto?.activo }', '{ corre: vmax > 4, libre: union32.pie && !TR.vuela }', 1, 32],
  ["(OTRO || coh?.cerca(J.pos) ? cercaR(J.pos) : cosas?.cerca(J.pos));", "(OTRO || coh?.cerca(J.pos) ? cercaR(J.pos) : cosas?.cerca(J.pos)); union32.objetivo = !on || OTRO || mini32?.dentro || J.enAuto || J.sec || J.silla ? null : co?.p ? [co.p[0], co.p[1]] : J.pos.distanceTo(C.pos) < 3.4 ? [C.pos.x, C.pos.z, 2.5] : null;", 1, 1],
  // ideas propias: navidad, portales y desafío del día
  ["import { crearUnion32, crearAlcance32 } from './union32.mjs'\n", "import { crearUnion32, crearAlcance32 } from './union32.mjs'\nimport { crearIdeas32 } from './ideas32/ideas32.mjs'\nlet ideas32 = null\n"],
  ["window.mini32 = mini32;", "window.mini32 = mini32; ideas32 = crearIdeas32({ T, S, J, C, CFG, NUM, cam, mira, cosas, LIV32, env: cubo.texture, alcance: alcance32, union: union32, parkour: parkour32, jefe: jefe32, asalto: asalto32, sonido: () => AJ.sonido, negro: v => negro = v, telefono: k => sis?.telefono(k), paga: n => { if (crimen) return crimen.plata(n); try { const v = JSON.parse(localStorage.getItem('vida32') || '{}'); v.plata = (v.plata ?? 200) + n; localStorage.setItem('vida32', JSON.stringify(v)) } catch { } } }); sis?.suma32((...a) => ideas32.apps(...a));"],
  ["  union32.paso(dt);\n", "  union32.paso(dt); ideas32?.paso(dt, estado32());\n"],
  ['get tienda32() { return tienda32 }, ', 'get ideas32() { return ideas32 }, get mods32() { return mods32 }, get realismo32() { return realismo32 }, get clip32() { return clip32 }, video32: () => clip32.pon(true, cam, cv), ']
],
// la pantalla de cine caía donde estuvieras mirando: encima de un muro, de la calle o tapando la vista. En el barrio tiene su lugar fijo
'cine32.mjs': [
  ["g.rotation.y = J.dir + Math.PI; g.visible = true }", n => "g.rotation.y = J.dir + Math.PI; if (!window.realM?.()) { const F = " + { 32: '[13.5, 4.4, Math.PI]', 27: '[19.2, -13, -Math.PI / 2]', 509: '[-38, 5.2, Math.PI]' }[n] + "; g.position.set(F[0], 0, F[1]); g.rotation.y = F[2] } g.visible = true }"],
  ["if (armado && d < 2.4 && puede())", "if (armado && d < 2.4 && !window.ocupado32 && puede())"]
],
// el escritorio y el teléfono del juego llevan de fondo el concierto del video; se descarga solo al abrirlos y no suena
'sistema.js': [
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
