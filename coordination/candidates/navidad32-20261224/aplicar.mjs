// node aplicar.mjs <carpeta juego> · Suma navidad32.mjs a una copia del juego (32, 27 o 509). Cinco cambios cortos; si uno no calza, no escribe nada.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'
const d = process.argv[2], aqui = path.dirname(fileURLToPath(import.meta.url)); if (!d || !fs.existsSync(path.join(d, 'juego.js'))) { console.error('Falta la carpeta del juego'); process.exit(1) }
const C = {
  'juego.js': [
    ["import { crearVida } from './vida.js'", "import { crearVida } from './vida.js'\nimport { montarNavidad32 } from './navidad32.mjs'\nlet navidad32 = null"],
    ["C.obj.position.copy(C.pos); mundos = crearMundos(", "navidad32 = montarNavidad32({ T, S, J, CFG, NUM, cam, cosas, choca, env: cubo.texture, LIV32: matchMedia('(pointer:coarse)').matches, sonido: () => AJ.sonido, paga: n => { if (crimen) return crimen.plata(n); try { const v = JSON.parse(localStorage.getItem('vida32') || '{}'); v.plata = (v.plata ?? 200) + n; localStorage.setItem('vida32', JSON.stringify(v)) } catch { } } }); window.navidad32 = navidad32; if (navidad32.app) sis?.suma32((...a) => navidad32.app(...a)); C.obj.position.copy(C.pos); mundos = crearMundos("],
    ["function paso(dt) { actualizaManos32(dt);", "function paso(dt) { navidad32?.paso(dt, { zona: !cargado || REAL || SUP || enEsp || mar32.activa ? 'fuera' : 'calle', on: modo === 'juego' && !sis?.abierto, auto: J.enAuto }); actualizaManos32(dt);"]],
  'sistema.js': [["const A = { get abierto()", "const A = { suma32: f => f(APPS, SVG, { el, texto, boton, cerrar: () => A.cerrar() }), get abierto()"]]
}
const sale = {}, mal = []; for (const f in C) { let s = fs.readFileSync(path.join(d, f), 'utf8'); if (s.includes('navidad32')) { console.error('Ya estaba puesta'); process.exit(1) } for (const [a, b] of C[f]) { const n = s.split(a).length - 1; if (n !== 1) mal.push(`${f}: ${n} veces: ${a}`); s = s.replace(a, () => b) } sale[f] = s }
if (mal.length) { console.error(mal.join('\n') + '\nNo se cambió nada.'); process.exit(1) }
for (const f in sale) fs.writeFileSync(path.join(d, f), sale[f]); fs.copyFileSync(path.join(aqui, 'navidad32.mjs'), path.join(d, 'navidad32.mjs')); console.log('Navidad puesta en ' + d)
