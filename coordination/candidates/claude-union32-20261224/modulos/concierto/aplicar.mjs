// Conecta concierto32.mjs con el juego. Uso: node aplicar.mjs <carpeta juego>
// Cambia juego.js y apps32.mjs por anclas cortas, y se niega si un ancla falta, esta repetida o ya fue aplicada.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'
const aqui = path.dirname(fileURLToPath(import.meta.url)), dest = path.resolve(process.argv[2] || '')
const cambios = { 'juego.js': [
  ["import { crearVida } from './vida.js'\n", "import { crearVida } from './vida.js'\nimport { crearConcierto32 } from './concierto32.mjs'\n"],
  // superficies y choques del lugar del show
  ["function choca(p, r, camara, anterior32) { ", "function choca(p, r, camara, anterior32) { if (concierto?.dentro) return concierto.choca(p, r, camara); "],
  ["const alturaSuelo = (x, z) => SUP", "const alturaSuelo = (x, z) => concierto?.dentro ? concierto.altura(x, z) : SUP"],
  // durante el show, usar o tocar lanza una bengala
  ["function subir() { if (modo !== 'juego' || J.sec) return\n", "function subir() { if (modo !== 'juego' || J.sec) return\n  if (concierto?.activo) return concierto.accion()\n"],
  ["eventos(dt, on); minimapa(dt);", "if (!concierto?.activo) eventos(dt, on); minimapa(dt);"],
  ["if (modo === 'juego') uso(tt(", "if (concierto?.activo) uso(''); else if (modo === 'juego') uso(tt("],
  ["else if (modo === 'cine') uso('' )}", "else if (modo === 'cine') uso('' ); concierto?.paso(dt, on, modo === 'juego')}"],
  ["SUP ? -.95 : REAL ? -.7 : -.25, .8)", "SUP ? -.95 : REAL || concierto?.dentro ? -.7 : -.25, .8)"],
  ["const flota = (REAL || SUP) &&", "const flota = (REAL || SUP || concierto?.vuelo) &&"],
  ["J.obj.scale.setScalar(REAL || SUP ? TR.tam : 1); if ((REAL || SUP) &&", "J.obj.scale.setScalar(REAL || SUP ? TR.tam : 1); if ((REAL || SUP || concierto?.vuelo) &&"],
  // luz, y sin reflejo de piso donde no hay piso mojado
  ["mF.uniforms.fl.value = e || SUP ? 0 : 1;", "mF.uniforms.fl.value = e || SUP ? 0 : 1; if (!e) concierto?.luz(mF.uniforms);"],
  ["if (!e) espejar(); else {", "if (!e) { if (!concierto?.sinEspejo) espejar() } else {"],
  // viajar a otra parte corta el show y devuelve todo a su lugar
  ["function ir(k, cielo) { if (!cargado || !LUG[k]) return;", "function ir(k, cielo) { if (!cargado || !LUG[k]) return; concierto?.corta();"],
  ["async function entrarReal(lat,lon,n,est){const d=destino32(lat,lon);if(!d||cargaMapa32||bajando||mar32.activa||sube||enEsp)return null;", "async function entrarReal(lat,lon,n,est){const d=destino32(lat,lon);if(!d||cargaMapa32||bajando||mar32.activa||sube||enEsp)return null;concierto?.corta();"],
  ["function globo() { if(mar32.activa||cargaMapa32||bajando||sube||enEsp||!cargado)return false;", "function globo() { if(mar32.activa||cargaMapa32||bajando||sube||enEsp||!cargado)return false;concierto?.corta();"],
  ["function irMundo(n) { if (!mundos || J.enAuto || J.sec || sube || enEsp) return false;", "function irMundo(n) { if (!mundos || J.enAuto || J.sec || sube || enEsp) return false; concierto?.corta();"],
  ["function llamarCohete() { if (!coh ||", "function llamarCohete() { if (concierto?.activo || !coh ||"],
  ["function abrirRopero() { if (modo === 'ropero' ||", "function abrirRopero() { if (concierto?.activo || modo === 'ropero' ||"],
  ["seguro:()=>cargado&&!REAL&&", "seguro:()=>!concierto?.activo&&cargado&&!REAL&&"],
  ["const puedeMar32=()=>cargado&&", "const puedeMar32=()=>!concierto?.activo&&cargado&&"],
  ["let ant = 0, med = 16, cu = 0\n", `// concierto: parte desde el escenario (E o toque) o desde el telefono; en la ciudad se vuelve al mismo punto al terminar
function crearShow32() {
  const botonTel = v => { botonTelefono32.style.opacity = v ? '' : '0' }
  concierto = crearConcierto32({ T, S, R, J, C, K, cam, mira, TR, cp, cm, tex, U, uS, uSy, cubo, sol: solL, amb, vivas, lluvia, suelos, sueloMojado, cajas: () => cosas ? caja.concat(cosas.cajas) : caja, alturas: CFG.alturas || [], sacude: v => trauma = Math.min(1, trauma + v), sonido: () => AJ.sonido, movil: tactil(), reducido: movRed32.matches, avisa: t => aviso(t, 6),
    situacion: marcha => enEsp || SUP || sube || bajando || cargaMapa32 || mar32.activa ? 'El concierto es en la Tierra. Vuelve a tu barrio o a una ciudad.' : marcha ? REAL ? 'viaje' : '' : modo !== 'juego' ? 'Termina lo que estás haciendo y vuelve a pedirlo.' : '',
    prepara: () => { sis?.cerrar(); radio?.prender(false); charla?.cerrar?.(); coh?.quita(); OV.visible = false; reloj = 0; for (const e of cosas?.lista || []) if (/concierto|música/.test(e.texto?.() || '')) e.on = false; botonTel(false); if (!REAL) return null; const r = { lat: BAJA[0], lon: BAJA[1], x: C.pos.x, z: C.pos.z, cd: C.dir }; salirReal(); return r },
    vuelve: (g, seco) => { botonTel(true); C.obj.position.copy(C.pos); if (!g || seco) return; const j = J.pos.clone(), d = J.dir, m = { ...mira }; colocar({ x: g.x, z: g.z, px: j.x, pz: j.z, dir: d, ancho: 8, desvio: 0 }, g.lat, g.lon); Object.assign(mira, m); C.pos.set(g.x, 0, g.z); C.dir = g.cd } })
  const e = cosas?.lista.find(q => /concierto/.test(q.texto?.() || '')); if (e) { e.texto = () => 'empezar el concierto'; e.usar = () => concierto.empezar(); e.r = 3.2 }
  window.concierto32 = concierto
}
let ant = 0, med = 16, cu = 0
`],
  // el telefono se arma antes que el show: con esto muestra la app Conciertos desde el comienzo
  ["trabajo, get concierto() { return concierto },", "trabajo, get concierto() { return concierto || !!CFG.mar },"],
  ["cargado = true; $('ropb').disabled = false;", "cargado = true; if (CFG.real && CFG.mar) crearShow32(); $('ropb').disabled = false;"]],
'apps32.mjs': [
  ["q.append(texto('Próximo concierto para todos'), o); t(); q.append(texto('Cada hora en punto, en la ciudad. El artista aparece gigante, el mundo cambia con la música y puedes saltar y volar mientras suena.', 'mut'),", "q.append(texto('Próximo aviso de concierto'), o); t(); q.append(texto('Cada hora en punto una luz marca el escenario de la costanera. También puedes verlo ahora: el mundo cambia con la música y puedes caminar, saltar y volar mientras suena.', 'mut'),"],
  ["c.activo ? c.terminar() : c.empezar() }));", "c.activo ? c.terminar() : c.empezar() }), boton(c.suave ? 'Modo suave: sí' : 'Modo suave: no', () => { c.suave = !c.suave; re() }, c.suave), texto('El modo suave baja los destellos y quita las sacudidas de cámara.', 'mut'));"],
  ["'Suena con las canciones de los artistas.'", "'Suena «Sube el pulso», de 32 Sosayon, con uniones provisorias hechas para este show.'"]] }
// si el parkour ya esta puesto, se queda quieto durante el show
const extra = { 'juego.js': [["libre: !OTRO }", "libre: !OTRO && !concierto?.activo }"]] }
if (!process.argv[2]) { console.error('Falta la carpeta del juego'); process.exit(1) }
const listos = {}; let mal = 0
for (const f in cambios) { let s = fs.readFileSync(path.join(dest, f), 'utf8'); if (s.includes('concierto32') && f === 'juego.js') { console.error('Ya estaba aplicado'); process.exit(1) } for (const [a, b] of cambios[f]) { const n = s.split(a).length - 1; if (n !== 1) { mal++; console.error(`${f}: ancla ${n} veces: ${a.slice(0, 80)}`); continue } s = s.replace(a, () => b) } for (const [a, b] of extra[f] || []) s = s.replace(a, () => b); listos[f] = s }
if (mal) { console.error('No se escribió nada.'); process.exit(1) }
for (const f in listos) fs.writeFileSync(path.join(dest, f), listos[f])
fs.copyFileSync(path.join(aqui, 'juego/concierto32.mjs'), path.join(dest, 'concierto32.mjs')); fs.mkdirSync(path.join(dest, 'concierto'), { recursive: true }); for (const f of fs.readdirSync(path.join(aqui, 'juego/concierto'))) fs.copyFileSync(path.join(aqui, 'juego/concierto', f), path.join(dest, 'concierto', f))
console.log('Aplicado:', Object.entries(cambios).map(([f, c]) => `${f} (${c.length})`).join(', '))
