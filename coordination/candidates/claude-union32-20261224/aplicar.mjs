// aplicar.mjs <carpeta juego de main 24 dic> · Suma a la versión de hoy (32: aa9b5f5, 27: 2826982, 509: 5f7100c) lo que le falta y corrige los choques.
// No toca lo nuevo de main (mods, ropa de marca, teléfono, mascotas, cine, muro, clip). Si falta un ancla, no cambia nada.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync as corre } from 'node:child_process'
const aqui = path.dirname(fileURLToPath(import.meta.url)), M = path.join(aqui, 'modulos'), dest = path.resolve(process.argv[2] || ''), D = dest + '.nuevo'
if (!process.argv[2] || !fs.existsSync(path.join(dest, 'mods32.mjs'))) { console.error('Falta la carpeta del juego de hoy'); process.exit(1) }
if (fs.existsSync(path.join(dest, 'union32.mjs')) || fs.existsSync(D)) { console.error('Ya estaba aplicado, o quedó una copia a medias'); process.exit(1) }
const lee = f => fs.readFileSync(path.join(D, f), 'utf8'), pon = (f, s) => fs.writeFileSync(path.join(D, f), s), copia = (a, b) => fs.copyFileSync(path.join(M, a), path.join(D, b)), nodo = (...a) => corre(process.execPath, a, { stdio: 'pipe' })
fs.cpSync(dest, D, { recursive: true }); const NUM = /num:'(\d+)'/.exec(lee('index.html'))[1]
const mal = []; let total = 0
const cambia = (f, l) => { let s = lee(f); for (const [a, b, n = 1] of l) { const c = s.split(a).length - 1, v = typeof n === 'function' ? n(NUM) : n; if (c !== v) mal.push(`${f}: esperaba ${v} y hay ${c}: ${a.slice(0, 120)}`); else { s = s.split(a).join(typeof b === 'function' ? b(NUM) : b); total++ } } pon(f, s) }
try {
  // 1. lugares de las miniaturas (4 por juego). El módulo de autos cambia de nombre: main ya tiene un autos32.mjs
  const { REGISTRO32 } = await import('./modulos/miniaturas32/miniaturas32.mjs'); fs.mkdirSync(path.join(D, 'lugares'), { recursive: true })
  for (const f of ['kit32', 'miniautos32', 'miniaturas32']) copia(`miniaturas32/${f}.mjs`, f + '.mjs'); for (const f of ['comun', 'juega', ...REGISTRO32[NUM].map(r => r.k)]) copia(`miniaturas32/lugares/${f}.mjs`, `lugares/${f}.mjs`)
  for (const { k } of REGISTRO32[NUM]) { const l = `miniaturas32/luz/${k}.luz`; if (!fs.existsSync(path.join(M, l))) { nodo(path.join(M, 'miniaturas32/hornear.mjs'), D, k); fs.copyFileSync(path.join(D, `lugares/${k}.luz`), path.join(M, l)) } else copia(l, `lugares/${k}.luz`) }
  nodo(path.join(M, 'miniaturas32/enganchar.mjs'), D)
  // 2. concierto de la costanera, el del video (solo 32: ahí reemplaza al de ciudad; 27 y 509 siguen con el de main)
  const J0 = lee('juego.js')
  if (NUM === '32') {
    cambia('juego.js', [["import { crearConcierto32 } from './concierto32.mjs'\n", ''], [/if \(CFG\.real\) concierto = window\.concierto32 = crearConcierto32\(.*\n/.exec(J0)?.[0] ?? '#falta', ''], ["if (on) concierto?.paso(Math.max(dt, 0));", ''], ["aviso(concierto.empezar(), 4)", 'concierto.empezar()']])
    nodo(path.join(M, 'concierto/aplicar.mjs'), D)
  }
  // 3. tienda que crea e instala apps: respeta el orden por uso que main ya tiene
  cambia('sistema.js', [["for (const k of Object.keys(APPS).sort((a, b) => (u32[b] || 0) - (u32[a] || 0))) if (!APPS[k].pc) g.append(icono(k, () => {", "for (const k in APPS) if (!APPS[k].pc) g.append(icono(k, () => app(k)));/*T32"]])
  const s0 = lee('sistema.js'), i = s0.indexOf('/*T32'), j = s0.indexOf(' const pie = extra.pie', i); pon('sistema.js', s0.slice(0, i) + s0.slice(j)); nodo(path.join(M, 'tienda32/aplicar.mjs'), D)
  cambia('sistema.js', [["for (const k of tienda.ordena(Object.keys(APPS))) if (!APPS[k].pc) { const b = icono(k, () => app(k));", "for (const k of tienda.ordena(Object.keys(APPS).sort((a, b) => (u32[b] || 0) - (u32[a] || 0)))) if (!APPS[k].pc) { const b = icono(k, () => { u32[k] = (u32[k] || 0) + 1; try { localStorage.setItem('usoapps32', JSON.stringify(u32)) } catch { } app(k) });"]])
  if (fs.existsSync(path.join(M, 'concierto-fondo.mp4'))) fs.copyFileSync(path.join(M, 'concierto-fondo.mp4'), path.join(D, 'concierto-fondo.mp4'))
  // 4. asalto, y las versiones nuevas y corregidas de jefe y evolución (main tiene la copia del 23 a mediodía)
  for (const f of ['asalto32', 'jefe32', 'evolucion32', 'parkour32', 'textura32']) copia(f + '.mjs', f + '.mjs'); fs.copyFileSync(path.join(aqui, 'union32.mjs'), path.join(D, 'union32.mjs')); fs.cpSync(path.join(aqui, 'ideas32'), path.join(D, 'ideas32'), { recursive: true })
  cambia('juego.js', [
    ["import { crearJefe32 } from './jefe32.mjs'", "import { crearJefe32 } from './jefe32.mjs'\nimport { crearAsalto32 } from './asalto32.mjs'"],
    [", QA32 = /[?&]qa=parkour/", ", asalto32 = crearAsalto32({ T, S, J, num: NUM, evo: evo32, choca: p => choca(p, .4, false) }), QA32 = /[?&]qa=parkour/"],
    [".concat(parkour32.cajas))", ".concat(parkour32.cajas, asalto32.cajas))"], ["parkour32, evo32, jefe32 };", "parkour32, evo32, jefe32, asalto32 };"],
    ["jefe32.paso(dt, { libre: !OTRO, corre: vmax > 4 });", "jefe32.paso(dt, { libre: !OTRO, corre: vmax > 4 }); asalto32.paso(dt, { libre: !OTRO, corre: vmax > 4 });"],
    ["*evo32.factor*realismo32.factor;", "*realismo32.factor*asalto32.factor*evo32.factor;"]])
  // 5. correcciones de la unión del 23 y las propias de esta base
  const { default: viejas } = await import('./correcciones-base.mjs'), { default: hoy, fuera } = await import('./correcciones-hoy.mjs')
  const sin = NUM === '32' ? fuera : ["prepara: () => { sis?.cerrar();", "(OTRO || coh?.cerca(J.pos) ? cercaR(J.pos) : cosas?.cerca(J.pos)); if (concierto"]
  for (const f in viejas) cambia(f, viejas[f].filter(([a]) => !sin.some(q => a.startsWith(q)))); for (const f in hoy) cambia(f, hoy[f].filter(q => !q[3] || q[3] === (NUM === '32' ? 32 : 1)))
  if (mal.length) throw Error(mal.join('\n'))
  for (const f of fs.readdirSync(D, { recursive: true })) if (/\.m?js$/.test(f) && !/clasico|compat|fondo|lib\//.test(f)) corre(process.execPath, ['--check', path.join(D, f)], { stdio: 'pipe' })
  fs.renameSync(dest, dest + '.antes'); fs.renameSync(D, dest); fs.rmSync(dest + '.antes', { recursive: true }); console.log(`Edición ${NUM}: puesto, ${total} cambios`)
} catch (e) { fs.rmSync(D, { recursive: true, force: true }); console.error((e.stderr?.toString() || '') + e.stack + '\nNo se cambió nada.'); process.exit(1) }
