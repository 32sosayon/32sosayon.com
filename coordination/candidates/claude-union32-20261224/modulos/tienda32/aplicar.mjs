// aplicar.mjs <carpeta juego> [mi-algoritmo.json] · Pone la tienda en una copia del juego. Sirve igual en 32, 27 y 509.
// Busca trozos exactos de sistema.js y apps32.mjs; si uno cambió, se detiene y no toca nada.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process'
const aqui = path.dirname(fileURLToPath(import.meta.url)), [dir, alg] = process.argv.slice(2); if (!dir || !fs.existsSync(path.join(dir, 'sistema.js'))) { console.error('Falta la carpeta del juego (la que tiene sistema.js).'); process.exit(1) }
const CAMBIOS = {
  'sistema.js': [
    ["import { sumarApps } from './apps32.mjs'", "import { sumarApps } from './apps32.mjs'\nimport { crearTienda32 } from './tienda32/tienda32.mjs'"],
    ["export function bibliotecaTelefono(so,storage){", "export function bibliotecaTelefono(so,storage,catalogo=()=>CATALOGO){"],
    ["const permitidos=new Set(CATALOGO.map(x=>x.id)),instalados=new Set()", "const permitidos={has:id=>catalogo().some(x=>x.id===id)},instalados=new Set()"],
    ["listado:()=>CATALOGO.map(", "listado:()=>catalogo().map("],
    ["const bib=bibliotecaTelefono(SO,bibStorage);", "const tienda=api.tienda32=crearTienda32({so:SO,storage:bibStorage});const bib=tienda.biblioteca=bibliotecaTelefono(SO,bibStorage,()=>[...CATALOGO,...tienda.algoritmo.catalogo()]);"],
    ["  if (!api.hogar) delete APPS.hogar32;", "  if (api.solo) for (const k in APPS) if (!api.solo.includes(k)) delete APPS[k]\n  if (!api.hogar) delete APPS.hogar32;"],
    ["  const icono = (k, f) => el('button', { className: 'ico', type: 'button', onclick: f }, Object.assign(", "  tienda.montar({ APPS, SVG, api, el, texto, boton, app: k => app(k), inicio: () => inicio(), act: () => act, abierto: () => A.telefonoAbierto, oculto: () => tel.hidden && !pc, telefono: k => A.telefono(k) })\n  const icono = (k, f) => el('button', { className: 'ico', type: 'button', onclick: f }, APPS[k].icono32 ? APPS[k].icono32() : Object.assign("],
    ["for (const k in APPS) if (!APPS[k].pc) g.append(icono(k, () => app(k)));", "for (const k of tienda.ordena(Object.keys(APPS))) if (!APPS[k].pc) { const b = icono(k, () => app(k)); if (tienda.recien(k)) b.classList.add('nueva32'); g.append(b) }"],
    ["const app = k => { if (APPS[k].d) return APPS[k].f(); act = k;", "const app = k => { if (APPS[k].d) return APPS[k].f(); act = k; if (APPS[k].grande) cambiarVista32(true);"]
  ],
  'apps32.mjs': [["const o = entiende(t, ia.mando);", "const o = api.tienda32?.orden(t) || entiende(t, ia.mando);"]]
}
const lee = f => fs.readFileSync(path.join(dir, f), 'utf8'); if (lee('sistema.js').includes('tienda32.mjs')) { console.error('La tienda ya estaba puesta.'); process.exit(1) }
const sale = {}, mal = []; for (const f in CAMBIOS) { let s = lee(f); for (const [a, b] of CAMBIOS[f]) { const n = s.split(a).length - 1; if (n !== 1) mal.push(`${f}: esperaba 1 y hay ${n}: ${a.slice(0, 80)}`); s = s.replace(a, () => b) } sale[f] = s }
if (mal.length) { console.error(mal.join('\n') + '\nNo se cambió nada.'); process.exit(1) }
const j = JSON.parse(fs.readFileSync(alg || path.join(aqui, 'algoritmo-tienda.json'), 'utf8')), t = alg ? j.tienda : j; if (!t?.pesos || !t.artistas?.[32] || !t.artistas[27] || !t.artistas[509]) { console.error('El algoritmo no trae la sección "tienda" completa.'); process.exit(1) } delete t._ayuda
fs.cpSync(path.join(aqui, 'juego/tienda32'), path.join(dir, 'tienda32'), { recursive: true }); fs.writeFileSync(path.join(dir, 'tienda32/reglas32.mjs'), '// Lo escribe aplicar.mjs desde mi-algoritmo.json > tienda. No editar aquí.\nexport default ' + JSON.stringify(t, null, 1) + '\n'); for (const f in sale) fs.writeFileSync(path.join(dir, f), sale[f])
for (const f of ['tienda32/algoritmo32.mjs', 'tienda32/mundos32.mjs', 'tienda32/moldes32.mjs', 'tienda32/tienda32.mjs', 'tienda32/pagina-tienda32.mjs', 'apps32.mjs']) execFileSync(process.execPath, ['--check', path.join(dir, f)]); console.log('Tienda puesta en ' + dir)
