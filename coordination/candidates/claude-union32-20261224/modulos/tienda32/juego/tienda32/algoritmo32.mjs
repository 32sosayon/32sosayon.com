// algoritmo32.mjs · Qué se recomienda, qué es "top" y cómo se acomoda la página. Sin pantalla: solo cuentas.
// Capa 1: la base de Zyon (reglas32.mjs, sale de mi-algoritmo.json > tienda). Capa 2: el artista de la edición.
// Capa 3: lo que hace el usuario en este navegador. Nada de esto sale del navegador.
import REGLAS from './reglas32.mjs'

const DIA = 86400e3, SEMANA = 7 * DIA, MAX = 24
export const ARTISTAS = {
  32: { n: '32SOSAYON', so: 'SOSAYON OS', luz: '#ffba78', tinta: '#1c0d04', fondo: '#1b1027', letra: '"New Rocker"', archivo: 'new-rocker.woff2' },
  27: { n: '27gunssosa', so: '27 OS', luz: '#ffd23e', tinta: '#141000', fondo: '#0b1a17', letra: 'Unbounded', peso: 800, archivo: 'unbounded-latin-800-normal.woff2' },
  509: { n: 'LaFnn509', so: '509 OS', luz: '#ff5b86', tinta: '#1a0410', fondo: '#1c0713', letra: '"Barlow Condensed"', peso: 800, inclinada: 1, archivo: 'barlow-condensed-latin-800-italic.woff2' }
}
// pal: cielo arriba, cielo abajo, luz, acento, silueta. pulso: ritmo de NUESTRA base sintética, no el de la canción.
export const OBRAS = {
  32: [
    { k: 'pienso', n: 'A Ti Yo Te Pienso', mundo: 'puerto', pal: ['#1a1440', '#8a4a86', '#ffc98a', '#ff7f6b', '#120d24'], pulso: 92 },
    { k: 'pariseo', n: 'De Pariseo', mundo: 'guirnaldas', pal: ['#2a1330', '#a8542f', '#ffd28a', '#ff9a4a', '#1d0d14'], pulso: 96 },
    { k: 'tujuego', n: 'Tu Juego', mundo: 'ventana', pal: ['#1a0d22', '#9c1f3a', '#ff8f7a', '#ff3d5e', '#0d0714'], pulso: 100 },
    { k: 'matas', n: 'Y Es Que Me Matas', mundo: 'neon', pal: ['#14040b', '#5c0f22', '#ff6f8b', '#ff2f55', '#0a0206'], pulso: 98 }],
  27: [
    { k: 'losiente', n: 'LO K SIENTE', mundo: 'bencinera', pal: ['#0b1a22', '#1f5a52', '#ffd23e', '#e8f6e4', '#07110f'], pulso: 94 },
    { k: 'karro', n: 'KARRO', mundo: 'carrusel', pal: ['#12082b', '#5a2a92', '#ffd98a', '#c07bff', '#0b0518'], pulso: 104 },
    { k: 'rubiapeli', n: 'rubiapeli', mundo: 'mansion', pal: ['#3a0b3a', '#ff5fa8', '#ffe1ef', '#ff8ccb', '#230524'], pulso: 100 },
    { k: 'amantes', n: 'AMANTES', mundo: 'sala', pal: ['#2a0306', '#a3121c', '#ffc9a8', '#ff4a3d', '#160103'], pulso: 90 },
    { k: 'lokoma', n: 'Loko ma', mundo: 'dorado', pal: ['#2a1a04', '#c98a1c', '#fff0b8', '#ffc93e', '#190f02'], pulso: 102 },
    { k: 'peloxo', n: 'PELOXO', mundo: 'bencinera', pal: ['#07180f', '#2f7a3f', '#ffb347', '#a6ffb0', '#040d08'], pulso: 98 }],
  509: [
    { k: 'una23', n: 'Una 23', mundo: 'tunel', pal: ['#170a24', '#6d1140', '#ff9ec4', '#ff3a63', '#0b0512'], pulso: 96 },
    { k: 'lluvia', n: 'Bajo la Lluvia', mundo: 'lluvia', pal: ['#14161c', '#5d6470', '#e8ecf7', '#b9c3d6', '#0a0b0f'], pulso: 88 },
    { k: 'estrella', n: 'Estrella', mundo: 'estrella', pal: ['#0a0a22', '#7a0f1c', '#9fd0ff', '#ff4040', '#05050f'], pulso: 104 },
    { k: 'alokate', n: 'Alokate', mundo: 'disco', pal: ['#041f2a', '#0f8a8f', '#d9fff8', '#38e8d6', '#03141b'], pulso: 108 },
    { k: 'tuyyo', n: 'Cuando tú y yo', mundo: 'callejon', pal: ['#0a1430', '#3b66b8', '#cfe2ff', '#6fa0ff', '#060c1d'], pulso: 92 },
    { k: 'luz', n: 'No Apague la Luz', mundo: 'portal', pal: ['#0c0620', '#4a1a8c', '#b6ff9a', '#a05bff', '#070313'], pulso: 100 }]
}
// tipo: juego o app. corto: con qué palabra se arma el nombre si el usuario no pone uno.
export const MOLDES = {
  pajaro: { n: 'Pájaros que pescan', tipo: 'Juego', corto: 'Pájaros', toque: 'Toca para lanzarte al agua' },
  vuelo: { n: 'Vuelo', tipo: 'Juego', corto: 'Vuelo', toque: 'Toca para subir y pasa entre los postes' },
  ruta: { n: 'Carrera', tipo: 'Juego', corto: 'Ruta', toque: 'Toca a la izquierda o a la derecha para cambiar de pista' },
  ritmo: { n: 'Ritmo', tipo: 'Juego', corto: 'Ritmo', toque: 'Toca cada pista cuando la luz llegue a la línea' },
  pads: { n: 'Caja de ritmos', tipo: 'App', corto: 'Beat', toque: 'Toca los botones y graba tu base' },
  letrero: { n: 'Letrero de neón', tipo: 'App', corto: 'Neón', toque: 'Toca el letrero para cambiar cómo prende' },
  trivia: { n: '¿Quién la canta?', tipo: 'App', corto: 'Trivia', toque: 'Elige de quién es cada canción' }
}
// Lo que trae la tienda antes de que nadie cree nada.
const INCLUIDOS = {
  32: [['pajaro', 'pienso', 'Gaviotas del puerto'], ['ritmo', 'tujuego', 'Ritmo Tu Juego'], ['vuelo', 'pariseo', 'Vuelo De Pariseo'], ['letrero', 'matas', 'Neón Me Matas'], ['trivia', 'pienso', '¿Quién la canta?']],
  27: [['ruta', 'losiente', 'Vuelta a la bencinera'], ['pads', 'lokoma', 'Beat Loko ma'], ['ritmo', 'karro', 'Carrusel KARRO'], ['pajaro', 'rubiapeli', 'Flamencos rubiapeli'], ['trivia', 'amantes', '¿Quién la canta?']],
  509: [['ruta', 'una23', 'Una 23 de noche'], ['ritmo', 'alokate', 'Pista Alokate'], ['letrero', 'lluvia', 'Letrero bajo la lluvia'], ['vuelo', 'luz', 'Portal de luz'], ['trivia', 'tuyyo', '¿Quién la canta?']]
}
export const num32 = so => so === '27 OS' ? '27' : so === '509 OS' ? '509' : '32'
export const obra32 = (a, k) => OBRAS[a].find(o => o.k === k) || OBRAS[a][0]
export const llano = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!.,;:"“”«»()]+/g, ' ').replace(/\s+/g, ' ').trim()
const limpiaNombre = t => String(t ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 28)
const nombreDe = (m, a, o) => limpiaNombre(MOLDES[m].corto + ' ' + obra32(a, o).n)

// Una receta es lo único que se guarda o se comparte: valores de listas fijas y un nombre. Nunca código.
export function receta32(r, a) {
  if (!r || typeof r !== 'object' || !Object.hasOwn(MOLDES, r.m) || !OBRAS[a].some(o => o.k === r.o)) return null
  return { v: 1, id: typeof r.id === 'string' && /^u[a-z0-9]{8}$/.test(r.id) ? r.id : 'u' + Math.random().toString(36).slice(2, 10).padEnd(8, '0'), a: String(a), m: r.m, o: r.o, n: limpiaNombre(r.n) || nombreDe(r.m, a, r.o), d: [1, 2, 3].includes(r.d) ? r.d : 2, c: !!r.c, p: !!r.p, de: r.de === 'otra' ? 'otra' : 'yo', t: Number.isFinite(r.t) ? r.t : Date.now() }
}
// Código para pasarle una creación a otra persona. La foto nunca va adentro.
const suma = s => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0; return (h % 1296).toString(36).padStart(2, '0') }
export function aCodigo(r) { const s = JSON.stringify([r.m, r.o, r.n, r.d]), b = btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return r.a + '.' + b + '.' + suma(b) }
export function deCodigo(c, a) {
  const p = String(c).trim().split('.'); if (p.length !== 3 || c.length > 200 || suma(p[1]) !== p[2]) return { error: 'Ese código no está completo.' }
  if (p[0] !== String(a)) return { error: ARTISTAS[p[0]] ? 'Ese código es de la edición de ' + ARTISTAS[p[0]].n + '.' : 'Ese código no sirve.' }
  try { const [m, o, n, d] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p[1].replace(/-/g, '+').replace(/_/g, '/')), q => q.charCodeAt(0)))); const r = receta32({ m, o, n, d, de: 'otra' }, a); return r ? { receta: r } : { error: 'Ese código no sirve.' } } catch { return { error: 'Ese código no sirve.' } }
}

// "quiero que mi cara salga en la portada de un juego de pájaros que matan peces" → receta
const PIDE = [
  ['trivia', /\b(trivia|adivina\w*|preguntas?|quiz|quien la canta)\b/], ['pads', /\b(beats?|caja de ritmos|pads?|producir|hacer (una )?(musica|base|pista)s?)\b/],
  ['letrero', /\b(letreros?|cartel(es)?|rotulo|mensaje luminoso|neon)\b/], ['pajaro', /\b(pajar\w*|aves?|gaviotas?|flamencos?|pelicanos?|pez|peces|pesca\w*)\b/],
  ['ruta', /\b(autos?|carros?|karros?|carreras?|manej\w*|conduc\w*|motos?|camionetas?|taxis?)\b/], ['vuelo', /\b(vol\w*|vuel\w*|naves?|cohetes?|drones?|dron|avion\w*|dragon\w*)\b/], ['ritmo', /\b(ritmos?|bail\w*|notas|musical\w*|tocar)\b/]]
export function interpreta32(texto, a) {
  const t = ' ' + llano(texto) + ' ', R = REGLAS.artistas[a], entendi = []
  let m = PIDE.map(([k, x]) => [k, t.search(x)]).filter(q => q[1] >= 0).sort((p, q) => p[1] - q[1])[0]?.[0]; const falta = !m; m ||= R.moldes[0]
  if (!falta) entendi.push(MOLDES[m].n)
  const ob = OBRAS[a].filter(o => t.includes(' ' + llano(o.n) + ' ')).sort((p, q) => q.n.length - p.n.length)[0]; if (ob) entendi.push(ob.n)
  const c = /\bmi (cara|foto|rostro|selfie)\b|\bcon mi cara\b/.test(t), p = /\b(que yo sea|yo sea|soy yo|sea yo|siendo yo)\b|\bmi cara (en|como) (el|la|un|una) (pajaro|ave|gaviota|auto|carro|nave|personaje|protagonista)\b/.test(t)
  if (c || p) entendi.push(p ? 'tu cara en el personaje' : 'tu cara en la portada')
  const d = /\b(facil|lento|tranquilo|suave)\b/.test(t) ? 1 : /\b(dificil|rapido|veloz|imposible)\b/.test(t) ? 3 : 2; if (d !== 2) entendi.push(d === 1 ? 'tranquilo' : 'rápido')
  const q = /(?:que se llame|llamad[oa]|con el nombre(?: de)?|titulad[oa])\s+["“«]?([^"”»,.;]{2,40})/i.exec(String(texto))
  return { receta: receta32({ m, o: ob?.k || R.obras[0], n: q?.[1], d, c: c || p, p }, a), entendi, falta }
}

export function crearAlgoritmo32({ num, storage, ahora = () => Date.now() }) {
  const a = String(num), R = REGLAS, RA = R.artistas[a], CLAVE = 'tienda32.v1.' + a, CARA = 'tienda32.cara.' + a + '.', oye = new Set()
  const incluidos = INCLUIDOS[a].map(([m, o, n], i) => ({ v: 1, id: 'i' + a + i, a, m, o, n, d: 2, c: false, p: false, de: 'casa', t: 0 })), SERP = { v: 1, id: 'serp', a, m: 'serp', o: RA.obras[0], n: 'Serpiente', d: 2, de: 'casa', t: 0 }
  const vacio = () => ({ v: 1, sem: ahora(), creadas: [], uso: {}, obras: {}, quieta: 0 }); let E = vacio()
  const n0 = (v, max = 1e9) => Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0
  function lee() { try { const j = JSON.parse(storage?.getItem(CLAVE) || 'null'); if (!j || typeof j !== 'object') return vacio(); const e = vacio(); e.sem = n0(j.sem, 1e15) || e.sem; e.quieta = n0(j.quieta, 1e15); if (Array.isArray(j.creadas)) e.creadas = j.creadas.map(r => receta32(r, a)).filter(Boolean).slice(0, MAX)
    for (const [k, u] of Object.entries(j.uso || {})) if (/^[a-z0-9]{3,12}$/.test(k) && u) e.uso[k] = { n: n0(u.n), s: n0(u.s), r: n0(u.r), g: u.g ? 1 : 0, dd: n0(u.dd, 999), d: n0(u.d) }
    for (const o of OBRAS[a]) if (n0(j.obras?.[o.k])) e.obras[o.k] = n0(j.obras[o.k], 999); return e } catch { return vacio() } }
  // Cada semana lo viejo pesa menos, igual que en uso.js de IA32.
  function olvida() { const s = Math.floor((ahora() - E.sem) / SEMANA); if (s < 1) return; const f = R.olvido_semanal ** s; for (const u of Object.values(E.uso)) u.s = Math.round(u.s * f); for (const k in E.obras) E.obras[k] *= f; E.sem += s * SEMANA }
  const guarda = (avisa = true) => { let ok = true; try { storage?.setItem(CLAVE, JSON.stringify(E)) } catch { ok = false } if (avisa) for (const f of oye) f(); return ok }
  E = lee(); olvida()
  const u0 = () => ({ n: 0, s: 0, r: 0, g: 0, dd: 0, d: 0 }), uso = id => E.uso[id] || u0(), toma = id => E.uso[id] ||= u0(), todo = () => [...E.creadas, ...incluidos, SERP], busca = id => todo().find(r => r.id === id)
  // Cuánto le tira al usuario cada obra y cada molde: lo de Zyon para el artista, más lo que juega, crea y marca.
  function gustos() { const o = {}, m = {}; RA.obras.forEach((k, i) => { o[k] = 2 * (1 - i / RA.obras.length) }); RA.moldes.forEach((k, i) => { m[k] = 2 * (1 - i / 4) })
    for (const r of todo()) { const u = uso(r.id), p = u.s / 60 + u.n * .5 + u.g * 3 + (r.de === 'yo' ? 2 : 0); if (!p) continue; if (r.id !== 'serp') o[r.o] = (o[r.o] || 0) + p; m[r.m] = (m[r.m] || 0) + p }
    for (const k in E.obras) o[k] = (o[k] || 0) + E.obras[k]; const nor = q => { const x = Math.max(1, ...Object.values(q)); for (const k in q) q[k] /= x; return q }; return { o: nor(o), m: nor(m) } }
  function puntaje(r, G = gustos()) { const u = uso(r.id), P = R.pesos, dias = r.t ? (ahora() - r.t) / DIA : 99
    const partes = { tiempo: P.tiempo * Math.min(1, u.s / 60 / R.minutos_tope), vuelve: P.vuelve * Math.min(1, u.dd / R.dias_tope), gusta: P.gusta * u.g, artista: P.artista * (G.o[r.o] || 0) * (r.id === 'serp' ? 0 : 1), nuevo: P.nuevo * Math.exp(-dias / 7) }, total = Object.values(partes).reduce((x, y) => x + y, 0)
    const [k] = Object.entries(partes).sort((x, y) => y[1] - x[1])[0]; return { total: Math.round(total), partes, porque: { tiempo: 'Es donde pasas más rato', vuelve: 'Vuelves seguido', gusta: 'Te gusta', artista: 'Por ' + obra32(a, r.o).n, nuevo: 'Recién creado' }[k] } }
  const A = {
    num: a, artista: ARTISTAS[a], obras: OBRAS[a], reglas: R, todo, busca, uso, gustos, puntaje, alCambiar(f) { oye.add(f); return () => oye.delete(f) }, relee() { E = lee(); for (const f of oye) f() },
    get creadas() { return [...E.creadas] }, get lleno() { return E.creadas.length >= MAX }, maximo: MAX,
    catalogo: () => todo().filter(r => r.id !== 'serp').map(r => ({ id: r.id, nombre: r.n, tipo: MOLDES[r.m].tipo })),
    crea(r) { r = receta32({ ...r, id: undefined, t: ahora() }, a); if (!r || E.creadas.length >= MAX) return null; E.creadas.unshift(r); if (!guarda()) { E.creadas.shift(); return null } return r },
    cambia(id, x) { const i = E.creadas.findIndex(r => r.id === id); if (i < 0) return null; const r = receta32({ ...E.creadas[i], ...x, id, de: E.creadas[i].de, t: E.creadas[i].t }, a); if (!r) return null; E.creadas[i] = r; guarda(); return r },
    borra(id) { const i = E.creadas.findIndex(r => r.id === id); if (i < 0) return false; E.creadas.splice(i, 1); delete E.uso[id]; try { storage?.removeItem(CARA + id) } catch { } guarda(); return true },
    // La foto queda solo en este navegador.
    cara: id => { try { const c = storage?.getItem(CARA + id); return c && /^data:image\/(jpeg|webp|png);base64,/.test(c) ? c : null } catch { return null } },
    ponCara(id, d) { try { d ? storage.setItem(CARA + id, d) : storage.removeItem(CARA + id); return true } catch { return false } },
    abre(id) { const u = toma(id), h = Math.floor((ahora() - new Date(ahora()).getTimezoneOffset() * 6e4) / DIA); u.n++; if (u.d !== h) { u.dd++; u.d = h } guarda() },
    rato(id, s) { toma(id).s += Math.min(s, 60); guarda(false) }, marca(id, p) { const u = toma(id), sube = p > u.r; if (sube) u.r = Math.round(p); guarda(); return sube },
    gusta(id) { const u = toma(id); u.g = u.g ? 0 : 1; guarda(); return u.g }, mira(k) { if (OBRAS[a].some(o => o.k === k)) { E.obras[k] = (E.obras[k] || 0) + 1; guarda() } },
    paraTi() { const G = gustos(); return todo().filter(r => r.id !== 'serp').map(r => ({ r, x: (G.o[r.o] || 0) + (G.m[r.m] || 0) + (r.de === 'yo' ? .3 : 0) + (uso(r.id).n ? 0 : .15) })).sort((p, q) => q.x - p.x).map(q => q.r).concat(SERP) },
    // Top: solo entra lo que ya se abrió de verdad. Nunca números inventados.
    top() { const G = gustos(); return todo().filter(r => uso(r.id).n).map(r => ({ r, u: uso(r.id), ...puntaje(r, G) })).sort((p, q) => q.total - p.total || q.u.s - p.u.s) },
    // Cómo se acomoda la página: qué obra manda y en qué orden van las secciones.
    pagina() { const base = [...R.secciones], j = incluidos.concat(SERP).reduce((s, r) => s + uso(r.id).n, 0), c = E.creadas.length, v = Object.values(E.obras).reduce((s, x) => s + x, 0), juegos = j + E.creadas.reduce((s, r) => s + uso(r.id).n, 0)
      const original = { obra: RA.obras[0], orden: base, cambio: false, motivo: '' }; if (juegos + c + v < R.veces_para_cambiar || ahora() < E.quieta) return original
      const G = gustos(), obra = Object.entries(G.o).sort((p, q) => q[1] - p[1])[0][0], p = { juega: j, crea: c * 3, top: Math.max(0, A.top().length - 2) * 2, obras: v }, orden = [...base].sort((x, y) => (p[y] || 0) - (p[x] || 0) || base.indexOf(x) - base.indexOf(y)), cambio = obra !== original.obra || orden.join() !== base.join()
      const que = { juega: 'los juegos', crea: 'tus creaciones', top: 'tu Top', obras: 'las canciones' }[orden[0]]; return { obra, orden, cambio, motivo: cambio ? `Quedó con ${obra32(a, obra).n} al frente y ${que} primero, por lo que usas.` : '' } },
    original(dias = 14) { E.quieta = ahora() + dias * DIA; guarda() }, adapta() { E.quieta = 0; guarda() }, get quieta() { return ahora() < E.quieta },
    olvidaUso() { E.uso = {}; E.obras = {}; E.quieta = 0; guarda() }
  }
  return A
}
