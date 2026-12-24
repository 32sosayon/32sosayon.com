// Correcciones de la unión: [texto exacto, reemplazo, veces]. Cada grupo dice qué choque arregla.
const LUZ = "(c => ({ color: new T.Color(c), intensity: 0, position: new T.Vector3() }))"
export default {
'index.html': [
  // parkour no tenía nada que saltar en ningún mapa: vallas y muros en veredas y patios, fuera de la calzada
  ["<script>window.CFG={num:", n => "<script>window.CFG={parkour:" + { 32: '[[-22,-10.6,-21.4,-8,.8],[10,-10.6,10.6,-8,1],[-40,-10.6,-39.5,-7.6,1.9]]', 27: '[[-14,5.7,-13.4,8.3,.8],[20,5.7,20.6,8.3,1],[-34,5.7,-33.5,8.3,1.9]]', 509: '[[-29,-16.6,-26,-16,.8],[-15.6,-14,-15,-11,1],[-43,-19,-40,-18.5,1.9]]' }[n] + ",num:"],
  ['<p id="est" role="status">Cargando la noche…</p>', '<p id="est" role="status">Cargando la noche…</p><p id="con32"><span class="t32">Dedo izquierdo camina; empújalo a fondo y corre. El derecho mira: toca para usar o pegar, desliza rápido hacia arriba para saltar y hacia abajo para evolucionar, y mantén apretado para lanzar la onda. Dos dedos cortos a la derecha abren el teléfono.</span><span class="c32">WASD camina, Mayús corre, Espacio salta, E usa, F pega, H evoluciona, C lanza la onda, K arma un asalto, T abre el teléfono.</span></p>'],
  // esta imagen no existe en el repo
  ['url(/32sosayon-bahia-portada.webp) 62% 25%/cover,', '', n => n === '32' ? 1 : 0],
  ['#tac{display:none}', '#con32{font-size:15px;opacity:.9}.t32{display:none}@media(pointer:coarse){.t32{display:inline}.c32{display:none}}.limpio32 #tac,.limpio32 .boton32,.limpio32 .mapa32{display:none!important}.limpio32 #pa32 :is(.us,.avs,.ti,.lu,.hu,.vi){opacity:0!important}#tac{display:none}'],
],
'sistema.js': [
  ["if (api.otro) q.append(el('a', { className: 'b', href: api.otro[1], textContent: 'Saltar al juego de '", "q.append(texto('Botones y textos sobre el juego')); q.append(el('div', { className: 'fil' }, boton('No', () => { o.ayudas = false; api.guardar(); re() }, !o.ayudas), boton('Sí', () => { o.ayudas = true; api.guardar(); re() }, !!o.ayudas)), texto(D.getElementById('con32') ? [...D.getElementById('con32').children].find(x => getComputedStyle(x).display !== 'none')?.textContent || '' : '', 'mut')); if (api.otro) q.append(el('a', { className: 'b', href: api.otro[1], textContent: 'Saltar al juego de '"],
],
'evolucion32.mjs': [
  // luz compartida (prender luces recompilaba todos los materiales)
  ['const luz = new T.PointLight(P.col[1], 0, 6, 2); luz.position.y = 1.1', 'const luz = ' + LUZ + '(P.col[1])'],
  ['g.add(anillo, anillo2, chispas, luz)', 'g.add(anillo, anillo2, chispas)'],
  ['new T.TorusGeometry(.55, .025, 8, 48)', 'new T.TorusGeometry(.55, .009, 8, 64)'], ['new T.TorusGeometry(.42, .018, 8, 48)', 'new T.TorusGeometry(.42, .006, 8, 64)'],
  // las teclas y los toques los reparte union32
  ["raiz?.addEventListener?.('keydown', tecla); raiz?.addEventListener?.('pointerdown', toque, true); raiz?.addEventListener?.('pointerup', suelta, true)", ''],
  ['estado: s, paletas: P, ondas,', "estado: s, paletas: P, ondas, luz, corta() { s.forma = 0; s.libre = false; g.visible = false; luz.intensity = 0; for (const o of ondas.splice(0)) { S.remove(o); o.children.forEach(c => c.material.dispose()) } },"],
  ['paso(dt, { libre, corre, salta, parkour }) {', 'paso(dt, { libre, corre, salta, parkour, ver = true }) {'],
  ['g.visible = k > 0\n', 'g.visible = k > 0 && ver; if (!g.visible) luz.intensity = 0\n'],
],
'jefe32.mjs': [
  ['evo = null, choca = null,', 'evo = null, choca = null, alcance = null, env = null,'],
  ['roughness: .42, metalness: .78,', 'roughness: .42, metalness: .78, envMap: env, envMapIntensity: 1.3,'],
  ['const luz = new T.PointLight(R.nucleo[0], 0, 9, 2); luz.position.y = 1.6; g.add(luz)', 'const luz = ' + LUZ + '(R.nucleo[0])'],
  ["  raiz?.addEventListener?.('keydown', tecla)\n", ''],
  // aparecía dentro de edificios o en el agua: busca un punto libre al que se pueda llegar caminando
  ["    g.position.copy(J.pos).addScaledVector(d, 11); g.position.y = J.pos.y\n    if (choca) choca(g.position)\n", "    const al = alcance?.(J.pos.x, J.pos.z); let hay = !al\n    for (let k = 0; k < 48 && !hay; k++) { const a = J.dir + (k % 2 ? 1 : -1) * Math.ceil((k % 16) / 2) * .4, r = [11, 8, 6][k / 16 | 0], x = J.pos.x + Math.sin(a) * r, z = J.pos.z + Math.cos(a) * r; if (al.libre(x, z)) { d.set(Math.sin(a), 0, Math.cos(a)); g.position.set(x, 0, z); hay = true } }\n    if (!hay) return false; if (!al) g.position.copy(J.pos).addScaledVector(d, 11)\n    g.position.y = J.pos.y - (J.alt || 0)\n"],
  // retirarlo mientras caía lo dejaba encogido y moría solo al volver
  ['const retirar = () => { s.activo = false; g.visible = false;', 'const retirar = () => { s.activo = false; g.visible = false; s.caida = 0; g.scale.setScalar(1); luz.intensity = 0;'],
  ["    if (!s.activo) return false\n    s.vida -= n;", "    if (!s.activo || s.caida > 0) return false\n    s.vida -= n;"],
  ['rivales: R, invocar,', 'rivales: R, luz, invocar,'],
  ['paso(dt, { libre, corre }) {', 'paso(dt, { libre, corre, puede = true }) {'],
  ["if (f > formaAntes && f >= 1 && !s.activo && !s.derrotas) invocar()\n      formaAntes = f", "if (puede) { if (f > formaAntes && f >= 1 && !s.activo && !s.derrotas) invocar(); formaAntes = f }"],
  // subía y bajaba con los saltos del personaje
  ['g.position.y = J.pos.y + .25 +', 'g.position.y = J.pos.y - (J.alt || 0) + .25 +'],
],
'asalto32.mjs': [
  ['aditivo(COL, .07)', 'aditivo(COL, .022)'],
  // la bóveda era una caja: columnas redondas, zócalo, remaches y volante en la puerta
  ["  const anillo = [], mSegOff", "  { const suma = (g, m, x, y, z, a = boveda, rx = 0, rz = 0) => { const o = new T.Mesh(G(g), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; a.add(o); return o }, col = G(new T.CylinderGeometry(.17, .17, 3, 20)), tapa = G(new T.SphereGeometry(.2, 18, 12)), rem = G(new T.SphereGeometry(.035, 8, 6))\n    for (const x of [-1.62, 1.62]) for (const z of [-1.62, 1.62]) { suma(col, mMetal, x, 1.5, z); suma(tapa, mPuerta, x, 3, z) }\n    for (const [r, y] of [[2.32, .1], [2.36, 2.95]]) { const o = suma(new T.TorusGeometry(r, .09, 10, 4, Math.PI * 2), mPuerta, 0, y, 0, boveda, Math.PI / 2, Math.PI / 4); o.scale.set(1, 1, 1) }\n    suma(new T.TorusGeometry(1.02, .07, 12, 48), mMetal, 0, .1, .1, puerta); suma(new T.CylinderGeometry(1, 1, .07, 48), mPuerta, 0, .1, .08, puerta, Math.PI / 2); suma(new T.TorusGeometry(.24, .028, 10, 32), mMetal, 0, .1, .2, puerta); suma(new T.CylinderGeometry(.07, .09, .14, 16), mMetal, 0, .1, .17, puerta, Math.PI / 2)\n    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; suma(new T.CylinderGeometry(.016, .016, .24, 8), mMetal, Math.cos(a) * .12, .1 + Math.sin(a) * .12, .2, puerta, 0, a - Math.PI / 2) } for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; suma(rem, mMetal, Math.cos(a) * .88, .1 + Math.sin(a) * .88, .12, puerta) } }\n  const anillo = [], mSegOff"],
  ["Math.sin(a) * .38, 1.4 + Math.cos(a) * .38, 1.72)", "Math.sin(a) * .56, 1.4 + Math.cos(a) * .56, 1.76)"],
  // el metal sin entorno que reflejar salía negro
  ['color: 0x3a3f47, roughness: .45, metalness: .85', 'color: 0x6d747e, roughness: .42, metalness: .8, envMap: env, envMapIntensity: 1.8, emissive: 0x0c0e12'], ['color: 0x585f69, roughness: .3, metalness: .95', 'color: 0x9aa3ae, roughness: .28, metalness: .9, envMap: env, envMapIntensity: 2.2, emissive: 0x101318'],
  ['evo = null, choca = null,', 'evo = null, choca = null, alcance = null, env = null, evita = () => [], sonido = () => true, alPagar = () => {},'],
  ["const luces = [new T.PointLight(ROJO, 0, 14, 2), new T.PointLight(ROJO, 0, 14, 2)]; luces[0].position.set(-1.3, 3.2, 1.8); luces[1].position.set(1.3, 3.2, 1.8); boveda.add(...luces)", 'const luces = [ROJO, ROJO].map(' + LUZ + ')'],
  ['try { if (!s.sonido) return; if (on', 'try { if (!s.sonido || !sonido()) on = false; if (on'],
  // la bóveda tapaba puertas o quedaba donde no se puede llegar
  ["if (!choca) return true; q.set(x, 0, z);", "if (evita().some(([a, b, d]) => Math.hypot(a - x, b - z) < d + r)) return false; if (red && !red.libre(x, z)) return false; if (!choca) return true; q.set(x, 0, z);"],
  ["  const zonaLibre = (x, z) => ", "  let red = null\n  const zonaLibre = (x, z) => "],
  ["  const ponerPlan = () => { for", "  const ponerPlan = () => { red = alcance?.(J.pos.x, J.pos.z) || null; for"],
  ["    let ok = false\n", "    red = alcance?.(J.pos.x, J.pos.z) || null; let ok = false\n"],
  // girada en diagonal, las cajas de choque tapaban la puerta: solo en ángulo recto
  ["boveda.rotation.y = Math.atan2(J.pos.x - boveda.position.x, J.pos.z - boveda.position.z)\n", "{ let a = Math.atan2(J.pos.x - boveda.position.x, J.pos.z - boveda.position.z) / (Math.PI / 2), g0 = Math.round(a); boveda.rotation.y = g0 * Math.PI / 2 } for (const [i, x] of [[0, -1.3], [1, 1.3]]) { boveda.updateMatrixWorld(true); luces[i].position.set(x, 3.2, 1.8).applyMatrix4(boveda.matrixWorld) } s.vacio = s.lejos = 0\n"],
  // el camino de puntos cruzaba edificios
  ["const n = Math.max(2, Math.floor(J.pos.distanceTo(base) / 2.5)); for (let i = 1; i < n; i++) { const p = new T.Mesh(gPunto, mPunto); p.rotation.x = -Math.PI / 2; p.position.lerpVectors(J.pos, base, i / n); p.position.y = J.pos.y + .03; raizG.add(p); puntos.push(p) }", "const cam_ = red?.camino(base.x, base.z) || [], n = cam_.length ? Math.floor(cam_.length / 2) : Math.max(2, Math.floor(J.pos.distanceTo(base) / 2.5)); for (let i = 1; i < n; i++) { const p = new T.Mesh(gPunto, mPunto); p.rotation.x = -Math.PI / 2; if (cam_.length) p.position.set(cam_[i * 2][0], 0, cam_[i * 2][1]); else p.position.lerpVectors(J.pos, base, i / n); p.position.y = J.pos.y - (J.alt || 0) + .03; raizG.add(p); puntos.push(p) }"],
  ["if (bien) { s.exitos++; s.botin += s.bolsas;", "for (const l of luces) l.intensity = 0; if (bien) { s.exitos++; s.botin += s.bolsas; alPagar(s.bolsas);"],
  ["  raiz?.addEventListener?.('keydown', tecla)\n", ''],
  ["estado: s, cajas, boveda, drones,", "estado: s, cajas, luces, cancela() { if (s.etapa !== 'libre') terminar(false) }, calla() { sirena(false); for (const l of luces) l.intensity = 0 }, golpe() { let n = 0; for (const d of drones) if (d.visible && !(d.userData.aturdido > 0) && d.position.distanceTo(J.pos) < 2.4) { d.userData.aturdido = 2.2; s.aturdidos++; n++ } return n > 0 }, boveda, drones,"],
  ['paso(dt, { libre, corre }) {', 'paso(dt, { libre, corre, auto = false, puede = true }) {'],
  ["        plan.visible = true\n        if (libre && ", "        plan.visible = puede\n        if (libre && !auto && puede && "],
  ["if (!libre) return\n", "if (!libre) return; if (s.alarma) sirena(true)\n"],
  ["quieto = Math.hypot(J.vel.x, J.vel.z) < .6", "quieto = !auto && Math.hypot(J.vel.x, J.vel.z) < .6"],
  ["for (const b of bolsas) if (b.visible && s.abierta) {", "if (!auto) for (const b of bolsas) if (b.visible && s.abierta) {"],
  // sin bolsas, o si te ibas, el asalto no terminaba nunca (en celular no hay K)
  ["{ if (s.bolsas > 0) terminar(true) }\n", "{ if (s.bolsas > 0) return terminar(true) }\n      s.vacio = s.etapa === 'escape' && !s.bolsas && !bolsas.some(b => b.visible) ? s.vacio + dt : 0; s.lejos = !s.bolsas && Math.hypot(J.pos.x - boveda.position.x, J.pos.z - boveda.position.z) > 34 ? s.lejos + dt : 0; if (s.vacio > 2 || s.lejos > 10) terminar(false)\n"],
],
'parkour32.mjs': [
  // eran cubos lisos: ahora barrera vial con perfil inclinado, o muro con zócalo y remate redondeado
  ["const q = new T.Mesh(new T.BoxGeometry(c - a, h, d - b), m); q.position.set((a + c) / 2, h / 2, (b + d) / 2);", "const X = c - a > d - b, L = Math.max(c - a, d - b), w = Math.min(c - a, d - b) / 2, f = new T.Shape(), P = h > 1.3 ? [[-w, 0], [-w, .22], [-w * .78, .28], [-w * .78, h - .16], [-w, h - .12], [-w, h - .04], [-w * .8, h]] : [[-w, 0], [-w, .09], [-w * .62, h * .36], [-w * .36, h - .04], [-w * .28, h]]; P.concat(P.slice().reverse().map(([x, y]) => [-x, y])).forEach(([x, y], i) => i ? f.lineTo(x, y) : f.moveTo(x, y)); f.closePath(); const q = new T.Mesh(new T.ExtrudeGeometry(f, { depth: L - .06, bevelEnabled: true, bevelThickness: .03, bevelSize: .015, bevelSegments: 2 }), m); if (X) { q.rotation.y = Math.PI / 2; q.position.set(a + .03, 0, (b + d) / 2) } else q.position.set((a + c) / 2, 0, b + .03);"],
  ['lista = [], radio = .32 }', 'lista = [], radio = .32, choca = null, textura = null }'],
  ['new T.MeshStandardMaterial({ color: 0x8d8a84, roughness: .92 })', 'new T.MeshStandardMaterial({ color: 0x8d8a84, roughness: .92, map: textura, emissive: 0x4a4844, emissiveMap: textura })'],
  // si algo movía al personaje en pleno salto (una puerta, el teléfono), el arco lo devolvía de golpe
  ["      if (v) {\n", "      if (v && Math.hypot(J.pos.x - v.px, J.pos.z - v.pz) > .6) v = null\n      if (v) {\n"],
  ["J.pos.z = v.z0 + (v.z1 - v.z0) * k\n", "J.pos.z = v.z0 + (v.z1 - v.z0) * k; v.px = J.pos.x; v.pz = J.pos.z\n"],
  ["        v = { t: 0,", "        if (choca) { const q = { x: J.pos.x + dx * sal, y: 0, z: J.pos.z + dz * sal }, a = q.x, b = q.z; choca(q); if (Math.hypot(q.x - a, q.z - b) > .05) continue }\n        v = { px: J.pos.x, pz: J.pos.z, t: 0,"],
  ['cajas, obstaculos: obs,', 'cajas, obstaculos: obs, cancela() { v = null; rueda = 0; pAlt = pVy = 0 },'],
],
'miniaturas32.mjs': [
  ["return { texto: () => 'entrar a ' + r.lug.n, usar:", "return { p: r.punto, texto: () => 'entrar a ' + r.lug.n, usar:"],
],
'juego.js': [
  ["import { crearVida } from './vida.js'\n", "import { crearVida } from './vida.js'\nimport { crearUnion32, crearAlcance32 } from './union32.mjs'\n"],
  // ---- quién actúa y cuándo
  ["const parkour32 = crearParkour32({ T, S, lista: CFG.parkour || [] })", "const alcance32 = crearAlcance32((p, r) => choca(p, r, false)), parkour32 = crearParkour32({ T, S, lista: CFG.parkour || [], textura: tex('hormigon.jpg'), choca: p => choca(p, .3, false) })"],
  ["jefe32 = crearJefe32({ T, S, J, num: NUM, evo: evo32,", "jefe32 = crearJefe32({ T, S, J, num: NUM, evo: evo32, env: cubo.texture, alcance: alcance32,"],
  ["asalto32 = crearAsalto32({ T, S, J, num: NUM, evo: evo32,", "asalto32 = crearAsalto32({ T, S, J, num: NUM, evo: evo32, env: cubo.texture, alcance: alcance32, sonido: () => AJ.sonido, alPagar: n => { n *= 150; if (crimen) return crimen.plata(n); try { const v = JSON.parse(localStorage.getItem('vida32') || '{}'); v.plata = (v.plata ?? 200) + n; localStorage.setItem('vida32', JSON.stringify(v)) } catch { } }, evita: () => [[C.pos.x, C.pos.z, 4], [FR.position.x, FR.position.z, 3], ...(cosas?.lista || []).filter(e => e.p).map(e => [e.p[0], e.p[1], 3]), ...(mini32?.lista || []).map(r => [...r.punto, 3])],"],
  [", QA32 = /[?&]qa=parkour/.test(location.search)\n", `, QA32 = /[?&]qa=parkour/.test(location.search)
const estado32 = () => ({ zona: !cargado || REAL || SUP || enEsp || cargaMapa32 || mar32.activa || concierto?.activo ? 'fuera' : J.pos.z > 500 ? 'lugar' : 'calle', on: modo === 'juego' && !sis?.abierto && !charla?.abierta, auto: J.enAuto, ocupado: !!(J.sec || J.silla || sube), vuela: !!TR.vuela })
const union32 = crearUnion32({ T, S, J, C, evo: evo32, jefe: jefe32, asalto: asalto32, parkour: parkour32, estado: estado32, golpear: () => manos32(), saltar: () => saltar(), escribe: () => escr })
const hayUso32 = () => J.enAuto || J.silla || !!(REAL || SUP || coh?.cerca(J.pos) ? cercaR(J.pos) : cosas?.cerca(J.pos)) || J.pos.distanceTo(C.pos) < 3.4 || Math.hypot(J.pos.x - FR.position.x, J.pos.z - FR.position.z) < 1.3 || puedeMar32()
TRU.rival = ['Que venga tu rival', () => { if (REAL || SUP) return false; sis?.cerrar(); union32.pide('rival') }]; TRU.boveda = ['Armar un asalto', () => { if (REAL || SUP) return false; sis?.cerrar(); union32.pide('asalto') }]
// pantalla limpia: jugando no hay textos ni botones encima. Vuelven en Ajustes del teléfono.
let limpio32 = null; function limpia32() { const v = !!(cargado && (modo === 'juego' || modo === 'cine') && !enEsp && !sis?.abierto && !AJ.ayudas); if (v !== limpio32) document.body.classList.toggle('limpio32', limpio32 = v) }
`],
  ["if (QA32 && !window.__pk32) window.__pk32 = { J, K, mira, parkour32, evo32, jefe32, asalto32 };", "J.corre32 = vmax > 4 && m > .08;"],
  [" evo32.paso(dt, { libre: !OTRO, corre: vmax > 4 && m > .08, salta: !!J.alt, parkour: parkour32.activo }); jefe32.paso(dt, { libre: !OTRO, corre: vmax > 4 }); asalto32.paso(dt, { libre: !OTRO, corre: vmax > 4 });", ''],
  ["{ corre: vmax > 4, libre: !OTRO }", "{ corre: vmax > 4, libre: union32.pie && !TR.vuela }"],
  ["*asalto32.factor*evo32.factor;", "*union32.vel;"],
  ["J.vy = TR.salto * evo32.salto;", "J.vy = TR.salto * union32.salto;"],
  ["function paso(dt) { actualizaManos32(dt);", "function paso(dt) { limpia32(); J.corre32 = false; actualizaManos32(dt);"],
  ["  if (on && J.enAuto && !J.sec) { if (REAL && !TR.autov", "  union32.paso(dt);\n  if (on && J.enAuto && !J.sec) { if (REAL && !TR.autov"],
  ["actualizaTelefono32();if(mar32.activa){", "actualizaTelefono32();if((enEsp||mar32.activa)&&union32.zona!=='fuera')union32.corta();if(mar32.activa){"],
  // el aura se agregaba antes que el cuerpo y el balanceo al caminar movía el aura en vez del personaje
  ["const h0 = J.obj.children[0];", "const h0 = rp.raiz || J.obj.children[0];"],
  // al viajar con jefe o asalto en marcha, al volver quedaban fantasmas en la calle
  ["  if (!REAL) { casaB = {", "  union32.corta(); if (!REAL) { casaB = {"],
  ["function entrarMundo(n, dir) { mini32?.fuera();", "function entrarMundo(n, dir) { union32.corta(); mini32?.fuera();"],
  ["prepara: () => { sis?.cerrar();", "prepara: () => { union32.corta(); mini32?.fuera(); sis?.cerrar();"],
  ["...vivas])", "...vivas, union32.luz])", 2],
  // el ropero sacaba al personaje del lugar y lo mostraba en la calle
  ["J.obj.visible = true; if (!REAL) { J.pos.set(...(CFG.jpos", "J.obj.visible = true; if (!REAL && !mini32?.dentro) { J.pos.set(...(CFG.jpos"],
  // ---- manos: el golpe de F, V y el toque es el mismo y pega a jefe y drones
  ["J.pu={t:0,k:practica32.serie};\n aviso('Práctica · secuencia '+practica32.serie+'/3',1.1);return true", "J.pu={t:0,k:practica32.serie};\n union32.golpe();return true"],
  // ---- gestos: un solo lugar decide qué significa cada dedo
  ["  else if(d.rol==='mirar')arr={id:d.id,x:d.x,y:d.y};", "  else if(d.rol==='mirar'){arr={id:d.id,x:d.x,y:d.y};d.mira={y:mira.y,p:mira.p}}"],
  ["  const corto=e.type==='pointerup'", "  const dur32=e.timeStamp-d.t,dx32=e.clientX-d.x,dy32=e.clientY-d.y;\n  if(!TR.vuela&&d.rol!=='mover'&&!d.iz&&e.type==='pointerup'&&modo==='juego'&&!sis.abierto&&!J.enAuto&&dur32<280&&Math.abs(dy32)>64&&Math.abs(dx32)<Math.abs(dy32)*.6){if(d.mira)Object.assign(mira,d.mira);if(dy32<0)saltar();else union32.forma(false);return}\n  if(d.rol!=='mover'&&!d.iz&&!d.noTap&&e.type==='pointerup'&&modo==='juego'&&!sis.abierto&&dur32>=450&&Math.max(d.m,Math.hypot(dx32,dy32))<14&&union32.onda())return;\n  const corto=e.type==='pointerup'"],
  ["crimen.ataca();else subir();", "crimen.ataca();else if(concierto?.activo||hayUso32()&&!union32.enemigo())subir();else if(!d.iz)union32.toqueLibre();"],
  ["m > .95 && toque.y < -.9 ? 5.4", "Math.hypot(toque.x, toque.y) > .98 ? 5.4"],
  ["addEventListener('blur',limpiaTouch32);", "addEventListener('blur',limpiaTouch32);addEventListener('orientationchange',limpiaTouch32);"],
  ["function actualizaTelefono32(){\n", "function actualizaTelefono32(){\n limpia32();"],
  ["document.body.append(b);return b};", "b.className='boton32';document.body.append(b);return b};"],
  ["document.body.append(botonTelefono32);", "botonTelefono32.className='boton32';document.body.append(botonTelefono32);"],
  ["document.body.append(botonManos32);", "botonManos32.className='boton32';document.body.append(botonManos32);"],
  ["document.body.append(mmC, mmT);", "mmC.className = mmT.className = 'mapa32'; document.body.append(mmC, mmT);"],
  ["E.hidden = true; document.body.append(E);", "E.hidden = true; E.className = 'mapa32'; document.body.append(E);"],
  ["'Izquierda: caminar. Arrastra derecha para mirar. Botones Saltar, Correr y Puños o Práctica. Teléfono: botón o dos dedos quietos a la derecha.'", "'Izquierda: caminar, a fondo corre. Derecha: mirar, toca para usar o pegar, desliza arriba para saltar. Dos dedos cortos a la derecha: teléfono.'"],
  ["'Dedo izquierdo camina, derecho mira. Saltar, Correr y Puños o Práctica: botones. Teléfono: botón o dos dedos quietos a la derecha. Toca para usar lo cercano.' : 'WASD camina, E usa, F puños o práctica, T abre el teléfono y Tab los trucos.'", "'Dedo izquierdo camina y a fondo corre. El derecho mira: toca para usar o pegar, desliza rápido arriba para saltar y abajo para evolucionar, mantén apretado para la onda. Dos dedos cortos a la derecha abren el teléfono.' : 'WASD camina, Mayús corre, Espacio salta, E usa, F pega, H evoluciona, C lanza la onda, J llama a tu rival, K arma un asalto, T abre el teléfono y Tab los trucos.'"],
  ["(OTRO || coh?.cerca(J.pos) ? cercaR(J.pos) : cosas?.cerca(J.pos)); if (concierto?.activo) uso('');", "(OTRO || coh?.cerca(J.pos) ? cercaR(J.pos) : cosas?.cerca(J.pos)); union32.objetivo = !on || OTRO || concierto?.activo || mini32?.dentro || J.enAuto || J.sec || J.silla ? null : co?.p ? [co.p[0], co.p[1]] : J.pos.distanceTo(C.pos) < 3.4 ? [C.pos.x, C.pos.z, 2.5] : null; if (concierto?.activo) uso('');"],
  // ---- celular: versión liviana automática (?liviana la fuerza, ?completa la quita)
  ["const pan = crearPantalla(NUM)\n", "const pan = crearPantalla(NUM), LIV32 = !/[?&]completa/.test(location.search) && (matchMedia('(pointer:coarse)').matches || /[?&]liviana/.test(location.search)); if (LIV32 && CFG.lluvia) CFG.lluvia = Math.min(1400, CFG.lluvia); let turno32 = 0\n"],
  ["samples: CFG.real ? 4 : 2 }", "samples: LIV32 ? 2 : CFG.real ? 4 : 2 }"],
  ["CFG.real ? AJ.calidad === 2 ? 2 : 1.75 : 1.5)", "AJ.calidad === 2 ? 2 : LIV32 ? 1.25 : CFG.real ? 1.75 : 1.5)"],
  ["espejo.setSize(W >> 1, H >> 1);", "espejo.setSize(LIV32 ? W * .36 | 0 : W >> 1, LIV32 ? H * .36 | 0 : H >> 1);"],
  ["function espejar() { if (SUP) return;", "function espejar() { if (SUP || LIV32 && (turno32 ^= 1)) return;"],
  ["(AJ.calidad || q > .6)", "(AJ.calidad || !LIV32 && q > .6)"],
  ["setTimeout(() => mini32.precarga(), 2500);", "if (!LIV32) setTimeout(() => mini32.precarga(), 2500);"],
  ["window.introducir = introducir;", "window.introducir = introducir; if (QA32) window.qa32 = { union32, parkour32, evo32, jefe32, asalto32, estado32, alcance32, K, mira, R, S, cam, T, AJ, toque, LIV32, hayUso32, choca, get caja() { return cosas ? caja.concat(cosas.cajas) : caja }, get mini32() { return mini32 }, get concierto() { return concierto }, get tienda32() { return tienda32 }, get modo() { return modo }, get sis() { return sis } };"],
] }
