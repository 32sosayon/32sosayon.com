// node enganchar.mjs <carpeta juego>: enganche pequeño en juego.js y portadas32.mjs
import fs from 'node:fs'
const d = process.argv[2], f = d + '/juego.js'; let s = fs.readFileSync(f, 'utf8'); if (s.includes('miniaturas32.mjs')) { console.log('ya enganchado'); process.exit() }
const r = (a, b, n = 1) => { const c = s.split(a).length - 1; if (c !== n) throw new Error(`esperaba ${n} y hay ${c}: ${a}`); s = s.split(a).join(b) }
r("import { crearVida } from './vida.js'", "import { crearVida } from './vida.js'\nimport { crearMiniaturas32, lugares32 } from './miniaturas32.mjs'")
r("ver: [[-10, 9, 8], [-12, 5, 8], [-14.5, 1.6, 1.6]] } }", "ver: [[-10, 9, 8], [-12, 5, 8], [-14.5, 1.6, 1.6]] } }; Object.assign(LUG, lugares32(NUM)); let mini32 = null")
r("function entrarMundo(n, dir) { if (REAL)", "function entrarMundo(n, dir) { mini32?.fuera(); if (REAL)")
r("if(r){coh?.quita();colocar(", "if(r){mini32?.fuera();coh?.quita();colocar(")
s = s.replaceAll('ASI[', '(C.asi || ASI)[')
r("  trauma *= Math.exp(-3 * dt);", "  mini32?.camara(cp, cm, dt)\n  trauma *= Math.exp(-3 * dt);")
r("reactivar", "reactivar", 0)
r("C.obj.position.copy(C.pos); mundos = crearMundos(", "mini32 = crearMiniaturas32({ T, S, CFG, NUM, tex, suelos, sueloMojado, luces, cosas, J, C, R, cam, amb, mira, subir, sonido: () => AJ.sonido, lluvia: () => lluvia, aviso, negro: v => negro = v, titulo: (a, b) => pan.titulo(a, b, 3), camara: () => { cp.set(J.pos.x + Math.sin(mira.y) * 2.2, 1.7, J.pos.z + Math.cos(mira.y) * 2.2); cm.set(J.pos.x, 1.4, J.pos.z) } }); window.mini32 = mini32; C.obj.position.copy(C.pos); mundos = crearMundos(")
r("window.listo=1;", "window.listo=1; setTimeout(() => mini32.precarga(), 2500);")
fs.writeFileSync(f, s)
const p = d + '/portadas32.mjs'; let q = fs.readFileSync(p, 'utf8'); q = q.replace("['KAoPNMaJowE','rubiapeli']", "['KAoPNMaJowE','rubiapeli','rubiapeli']"); fs.writeFileSync(p, q); console.log('enganchado')
