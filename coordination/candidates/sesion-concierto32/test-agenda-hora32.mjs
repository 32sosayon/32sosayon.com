import assert from 'node:assert/strict'
import { crearAgendaHora32 } from './agenda-hora32.mjs'
import { crearEventosTelefono32 } from './eventos-telefono32.mjs'
const H = 3600000, Z = 500000 * H; let t = Z + 10 * 60000, n = 0
const ok = (d, f) => { f(); n++; console.log('ok', d) }
const agenda = crearAgendaHora32({ artista: 'LaFnn509', ahora: () => t }), api = { conciertoAgenda32: agenda }, ev = crearEventosTelefono32({ api, ahora: () => t })
ok('antes del show: próximos tres, ninguno en vivo', () => { const v = ev.refresh(); assert.deepEqual(v.shows.map(s => s.startMs), [Z + H, Z + 2 * H, Z + 3 * H]); assert(!v.shows.some(s => s.viva)) })
ok('sin permiso no hay avisos', () => { t = Z + H + 1000; const v = ev.refresh(); assert(v.shows[0].viva); assert.equal(v.avisos.length, 0) })
ok('con permiso avisa una sola vez por show', () => { ev.prefs(true, false); assert.equal(ev.refresh().avisos.length, 1); assert.equal(ev.refresh().avisos.length, 1) })
ok('unirse en vivo funciona y borra el aviso', () => { assert(ev.unir('hora-' + (Z + H)).ok); const v = ev.refresh(); assert.equal(v.sesion.artist, 'LaFnn509'); assert.equal(v.avisos.length, 0) })
ok('al terminar sale solo y muestra el siguiente', () => { t = Z + H + 90000; const v = ev.refresh(); assert.equal(v.sesion, null); assert.equal(v.shows[0].startMs, Z + 2 * H) })
ok('no deja unirse a uno que no empezó', () => assert(!ev.unir('hora-' + (Z + 2 * H)).ok))
ok('la hora siguiente vuelve a avisar', () => { t = Z + 2 * H; assert.equal(ev.refresh().avisos.length, 1) })
ok('misma foto dentro de la misma hora', () => { const a = agenda.snapshot(); t += 1000; assert.equal(agenda.snapshot(), a) })
ok('rechaza datos malos', () => { for (const o of [{}, { artista: ' ' }, { artista: 'x', duraMs: H }, { artista: 'x', cuantos: 0 }]) assert.throws(() => crearAgendaHora32(o)) })
console.log(n + '/9 PASS')
