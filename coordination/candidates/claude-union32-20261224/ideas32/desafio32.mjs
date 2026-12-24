// desafio32.mjs · Un desafío distinto cada día, igual para todos los que juegan esa edición. Sin textos sobre el juego:
// el tiempo va escrito en el aro que sigue. En las carreras compites contra la estela de tu mejor intento del día.
import { azar32 } from './ideas32.mjs'
const TIPOS = [
  { k: 'aros', n: 'Carrera de aros', d: 'Pasa por los 8 aros en orden, a pie.', s: 70 },
  { k: 'caza', n: 'Luces sueltas', d: 'Junta las 10 luces en el orden que quieras.', s: 75 },
  { k: 'auto', n: 'Ruta de noche', d: 'Súbete al auto y cruza los 8 aros grandes.', s: 75 },
  { k: 'salto', n: 'Sin pisar', d: 'Pasa por encima de los tres obstáculos del barrio, corriendo o trepando.', s: 80 },
  { k: 'duelo', n: 'Duelo', d: 'Vence a tu rival en sus tres formas.', s: 110 },
  { k: 'golpe', n: 'Golpe limpio', d: 'Haz el asalto y escapa con al menos una bolsa.', s: 150 }
]
const CALLE = { 32: -4, 27: 0, 509: 0 }, COLOR = { 32: 0x7fc4ff, 27: 0xffc53a, 509: 0xff6aa8 }, PARTE = { 32: [-7, -2.5], 27: [-4, -4.6], 509: [-36, -5.4] }
export const dia32 = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5)
export function crearDesafio32({ T, S, J, C, NUM, cosas, red, nota, guarda, halo, paga, union, parkour, jefe, asalto, env }) {
  const G = new T.Group(); G.name = 'desafio32'; S.add(G); const fuerza = /[?&]desafio=(\d)/.exec(location.search)
  const dia = dia32(), D = TIPOS[fuerza ? +fuerza[1] % 6 : (dia + { 32: 0, 27: 2, 509: 4 }[NUM]) % 6], col = new T.Color(COLOR[NUM])
  const g0 = guarda.lee('desafio32', {}), est = { dia: g0.dia ?? 0, mejor: g0.dia === dia ? g0.mejor : null, estela: g0.dia === dia ? g0.estela || [] : [], hecho: g0.hecho || 0, racha: g0.racha || 0, total: g0.total || 0 }; est.dia = dia; if (est.hecho < dia - 1) est.racha = 0
  // ---- partida: un cristal que gira en la vereda
  const pts = [[0, -.34], [.15, -.12], [.2, .04], [.12, .17], [0, .2]].map(p => new T.Vector2(...p)), cris = new T.Mesh(new T.LatheGeometry(pts, 9).toNonIndexed(), new T.MeshStandardMaterial({ color: COLOR[NUM], roughness: .1, metalness: .55, envMap: env, envMapIntensity: 2.2, emissive: COLOR[NUM], emissiveIntensity: .28, flatShading: true })); cris.position.set(PARTE[NUM][0], 1.25, PARTE[NUM][1]); const hc = new T.Sprite(new T.SpriteMaterial({ map: halo, color: COLOR[NUM], transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false })); hc.scale.setScalar(1.5); hc.position.copy(cris.position); G.add(cris, hc)
  cosas.lista.push({ p: PARTE[NUM], r: 1.3, texto: () => 'empezar el desafío: ' + D.n, usar: () => pide = true })
  // ---- aros y luces reutilizables
  const mA = new T.MeshBasicMaterial({ color: col.clone().multiplyScalar(2), transparent: true }), mB = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .28, depthWrite: false }), gA = new T.TorusGeometry(1, .028, 10, 72), aros = Array.from({ length: 8 }, () => { const o = new T.Mesh(gA, mB); o.visible = false; G.add(o); return o }), luces = Array.from({ length: 10 }, () => { const o = new T.Sprite(hc.material.clone()); o.visible = false; o.scale.setScalar(.95); G.add(o); return o })
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const q = cv.getContext('2d'), tN = new T.CanvasTexture(cv), num = new T.Sprite(new T.SpriteMaterial({ map: tN, transparent: true, depthWrite: false, color: col.clone().multiplyScalar(1.4) })); num.scale.set(1.5, .75, 1); num.visible = false; G.add(num)
  const NE = 22, eP = new Float32Array(NE * 3), gE = new T.BufferGeometry(); gE.setAttribute('position', new T.BufferAttribute(eP, 3)); const estela = new T.Points(gE, new T.PointsMaterial({ map: halo, color: 0xffffff, size: .42, transparent: true, opacity: .4, blending: T.AdditiveBlending, depthWrite: false })); estela.frustumCulled = false; estela.visible = false; G.add(estela)
  // ---- recorrido del día: siempre sobre celdas a las que se llega caminando
  const rn = azar32(dia * 31 + +NUM), r = red(); let puntos = []
  const libre = (x, z) => r.libre(x, z) && r.libre(x + 1, z) && r.libre(x - 1, z) && r.libre(x, z + 1) && r.libre(x, z - 1)
  if (D.k === 'aros') { let [x, z] = PARTE[NUM]; for (let i = 0; i < 4000 && puntos.length < 8; i++) { const a = rn() * 6.283, d = 7 + rn() * 6, X = Math.round(x + Math.sin(a) * d), Z = Math.round(z + Math.cos(a) * d); if (Math.abs(X) > 45 || !libre(X, Z) || i < 2500 && puntos.some(p => Math.hypot(p[0] - X, p[1] - Z) < 5)) continue; const c = r.camino(X, Z); if (!c.length) continue; puntos.push([X, Z, Math.atan2(X - x, Z - z)]); x = X; z = Z } }
  if (D.k === 'caza') for (let i = 0; i < 6000 && puntos.length < 10; i++) { const X = Math.round(PARTE[NUM][0] + (rn() - .5) * 52), Z = Math.round(PARTE[NUM][1] + (rn() - .5) * 40); if (Math.abs(X) < 48 && libre(X, Z) && puntos.every(p => Math.hypot(p[0] - X, p[1] - Z) > (i < 4000 ? 6 : 3))) puntos.push([X, Z, 0]) }
  if (D.k === 'auto') { const s = NUM === '27' ? -1 : 1, z = CALLE[NUM]; for (let i = 0; i < 8; i++) { const ida = i < 4, x = ida ? [-12, 6, 24, 40][i] : [28, 10, -8, -26][i - 4]; puntos.push([x * s + (NUM === '509' ? -14 : 0), z + (ida ? 1 : -1) * 1.1 + (rn() - .5) * 1.2, Math.PI / 2]) } }
  let on = false, pide = false, t = 0, i = 0, resto = 0, base = null, graba = [], tG = 0, ultN = -1, tV = 0, fin = null
  const escribe = (n, tx) => { if (n === ultN) return; ultN = n; q.clearRect(0, 0, 256, 128); q.font = '900 104px "Arial Narrow",Arial,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = n <= 10 && !tx ? '#ff5a4a' : '#fff'; q.fillText(tx || n, 128, 68, 250); tN.needsUpdate = true }
  const limpia = () => { on = window.ocupado32 = false; for (const o of [...aros, ...luces, estela]) o.visible = false; num.visible = false }
  const radio = D.k === 'auto' ? 2.6 : 1.25
  function pinta() { if (D.k === 'aros' || D.k === 'auto') aros.forEach((o, j) => { const p = puntos[j]; o.visible = !!p && j >= i && j < i + 3; if (!p) return; o.position.set(p[0], D.k === 'auto' ? 1.6 : 1.3, p[1]); o.rotation.y = p[2]; o.scale.setScalar(radio); o.material = j === i ? mA : mB }) }
  function empieza() {
    if (on || !union.pie || union.zona !== 'calle' && !fuerza) return false
    jefe.retirar(); asalto.cancela(); on = window.ocupado32 = true; t = 0; i = 0; graba = []; tG = 0; ultN = -1; fin = null; resto = D.k === 'caza' ? puntos.length : D.k === 'salto' ? parkour.obstaculos.length : 1
    base = { derrotas: jefe.estado.derrotas, exitos: asalto.estado.exitos, pasos: new Set(), n: parkour.saltos + parkour.trepadas }; luces.forEach((o, j) => { o.visible = D.k === 'caza' && !!puntos[j]; if (o.visible) o.position.set(puntos[j][0], 1.15, puntos[j][1]) })
    if (D.k === 'duelo') { asalto.cancela(); union.pide('rival') } if (D.k === 'golpe') union.pide('asalto'); pinta(); nota([392, 523, 659], .05, .11); return true }
  function termina(bien) {
    limpia(); if (!bien) { fin = 'Se acabó el tiempo. Puedes intentarlo otra vez.'; nota([330, 262], .05, .16); return }
    const s = Math.round(t * 10) / 10, primera = est.hecho !== dia, mejora = est.mejor == null || s < est.mejor; let p = 0
    if (primera) { est.racha = est.hecho === dia - 1 ? est.racha + 1 : 1; est.hecho = dia; est.total++; p = 200 + Math.min(300, 50 * (est.racha - 1)); paga(p) } if (mejora) { est.mejor = s; est.estela = graba.slice(0, 900) }
    fin = `Lo lograste en ${s} s.` + (p ? ` Ganaste $${p}.` : '') + (mejora && !primera ? ' Nuevo mejor tiempo.' : ''); guarda.pon('desafio32', est); nota([523, 659, 784, 1047, 784, 1047], .055, .1)
    num.position.set(J.pos.x + Math.sin(J.dir) * 2.4, 2.1, J.pos.z + Math.cos(J.dir) * 2.4); escribe(-2, s + ' s'); num.visible = true; tV = 3.5 }
  return { tipo: D, est, puntos, empieza, termina, get on() { return on }, get i() { return i }, get t() { return t }, get resto() { return resto }, get fin() { return fin },
    corta() { if (on) { limpia(); fin = null } },
    paso(dt, e) {
      const T0 = performance.now() / 1000; cris.rotation.y = T0 * .8; cris.position.y = 1.25 + Math.sin(T0 * 1.4) * .06; cris.visible = hc.visible = !on; hc.material.opacity = (est.hecho === dia ? .22 : .5) + .1 * Math.sin(T0 * 2)
      if (tV > 0 && (tV -= dt) <= 0 && !on) num.visible = false
      if (e.zona !== 'calle') { if (on) { limpia(); fin = null } pide = false; return }
      if (!e.on) return; if (pide) { pide = false; empieza() } if (!on) return
      t += dt; const s = D.s - t, A = e.auto ? C.pos : J.pos; let meta = null
      if ((tG -= dt) < 0 && D.k !== 'duelo') { tG = .2; graba.push([+A.x.toFixed(1), +A.z.toFixed(1)]) }
      if (D.k === 'aros' || D.k === 'auto') { const p = puntos[i]; if (Math.hypot(A.x - p[0], A.z - p[1]) < radio && (D.k === 'aros' || e.auto)) { i++; nota([440 * Math.pow(2, i / 12 * 1.5)], .05); if (i >= puntos.length) return termina(true); pinta() } const n = puntos[i]; meta = [n[0], D.k === 'auto' ? 4.7 : 3, n[1]] }
      else if (D.k === 'caza') { let m = 1e9; luces.forEach((o, j) => { if (!o.visible) return; o.position.y = 1.15 + Math.sin(t * 2 + j) * .12; o.material.opacity = .7 + .2 * Math.sin(t * 3 + j); const d = Math.hypot(A.x - o.position.x, A.z - o.position.z); if (d < 1.1) { o.visible = false; resto--; nota([880 - resto * 40], .05) } else if (d < m) { m = d; meta = [o.position.x, 2, o.position.z] } }); if (!resto) return termina(true) }
      else if (D.k === 'salto') { const n = parkour.saltos + parkour.trepadas; if (n > base.n) { base.n = n; let m = 1e9, j = 0; parkour.obstaculos.forEach((o, k) => { const d = Math.hypot((o[0] + o[2]) / 2 - J.pos.x, (o[1] + o[3]) / 2 - J.pos.z); if (d < m) { m = d; j = k } }); if (!base.pasos.has(j)) { base.pasos.add(j); resto--; nota([523 + 130 * base.pasos.size], .05) } if (!resto) return termina(true) } let m = 1e9; parkour.obstaculos.forEach((o, k) => { if (base.pasos.has(k)) return; const x = (o[0] + o[2]) / 2, z = (o[1] + o[3]) / 2, d = Math.hypot(x - J.pos.x, z - J.pos.z); if (d < m) { m = d; meta = [x, o[4] + 1, z] } }) }
      else if (D.k === 'duelo') { if (jefe.estado.derrotas > base.derrotas) return termina(true); if (t > 1 && !jefe.vivo) union.pide('rival'); if (jefe.vivo) meta = [jefe.grupo.position.x, 3.9, jefe.grupo.position.z] }
      else { if (asalto.estado.exitos > base.exitos) return termina(true); if (t > 1 && asalto.estado.etapa === 'libre') return termina(false); const o = asalto.estado.etapa === 'escape' || asalto.estado.bolsas ? asalto.escape.position : asalto.boveda.position; meta = [o.x, 4.2, o.z] }
      if (s <= 0) return termina(false)
      escribe(Math.ceil(s)); num.visible = !!meta; if (meta) num.position.set(...meta)
      // estela del mejor intento: se ve por dónde ibas a esta misma altura
      const E = est.estela; estela.visible = E.length > 5 && t * 5 < E.length; if (estela.visible) { for (let k = 0; k < NE; k++) { const u = Math.max(0, t * 5 - k * .5), a = E[Math.min(E.length - 1, u | 0)], b = E[Math.min(E.length - 1, (u | 0) + 1)], f = u % 1; eP.set([a[0] + (b[0] - a[0]) * f, .95 + .15 * Math.sin(u), a[1] + (b[1] - a[1]) * f], k * 3) } gE.attributes.position.needsUpdate = true }
    },
    app(APPS, SVG, { texto, boton, cerrar }) { SVG.desafio32 = '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4.500 3.500 4.500M17 6h3c0 3-1 4.500-3.500 4.500M12 14v4M8 21h8M9.500 18h5"/>'
      APPS.desafio32 = { n: 'Desafío', c: '#9a3412', f(q) { q.append(texto('Desafío de hoy', 'mut'), texto(D.n, 'gr'), texto(`${D.d} Tienes ${D.s} segundos.`)); if (fin) q.append(texto(fin)); if (est.mejor != null) q.append(texto(`Tu mejor tiempo de hoy: ${est.mejor} s` + (est.estela.length > 5 ? '. La estela blanca marca ese intento.' : '.'))); if (est.racha) q.append(texto(`Racha: ${est.racha} ${est.racha === 1 ? 'día' : 'días'}`)); q.append(on ? boton('Dejarlo', () => { limpia(); jefe.retirar(); asalto.cancela(); cerrar() }) : boton(est.mejor != null ? 'Intentarlo otra vez' : 'Empezar', () => { cerrar(); pide = true }), texto(est.hecho === dia ? 'El premio de hoy ya es tuyo. Mañana hay otro.' : `Premio: $${200 + Math.min(300, 50 * (est.hecho === dia - 1 ? est.racha : 0))}. Sube si vuelves cada día.`, 'mut')) } } }
  }
}
