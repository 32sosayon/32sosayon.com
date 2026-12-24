// Agenda para la app Conciertos: el show que concierto32.mjs ya hace solo a cada hora en punto.
// Solo informa horarios; no reproduce música, no usa red y no inventa canciones ni artistas invitados.
const HORA = 3600000
export function crearAgendaHora32({ artista, duraMs = 90000, cuantos = 3, ahora = () => Date.now() } = {}) {
  if (typeof artista !== 'string' || !artista.trim()) throw TypeError('artista')
  if (!Number.isSafeInteger(duraMs) || duraMs < 1000 || duraMs >= HORA) throw TypeError('duraMs')
  if (!Number.isSafeInteger(cuantos) || cuantos < 1 || cuantos > 24) throw TypeError('cuantos')
  let base = -1, foto = null
  function snapshot() {
    const t = ahora(), h = Math.floor(t / HORA) * HORA, b = t < h + duraMs ? h : h + HORA // el que está en vivo o el siguiente
    if (b !== base) {
      base = b
      foto = Object.freeze({
        verified: true, // el horario es la regla fija del propio juego
        revision: 'hora-' + b,
        shows: Object.freeze(Array.from({ length: cuantos }, (_, i) => Object.freeze({
          id: 'hora-' + (b + i * HORA), artist: artista.trim(), startMs: b + i * HORA, durationMs: duraMs, tracks: Object.freeze([]) })))
      })
    }
    return foto
  }
  return Object.freeze({ snapshot })
}
