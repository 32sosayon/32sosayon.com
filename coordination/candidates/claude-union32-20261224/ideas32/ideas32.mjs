// ideas32.mjs · Ideas propias que viven dentro del mundo: Navidad, portales entre juegos, desafío del día e historia.
// Cada una es un módulo aparte; este archivo solo las crea, las avanza y pone sus apps en el teléfono. Sin red ni archivos.
import { crearNavidad32 } from './navidad32.mjs'
import { crearPortal32 } from './portal32.mjs'
import { crearDesafio32 } from './desafio32.mjs'
import { crearAliento32 } from './aliento32.mjs'
import { crearHistoria32 } from './historia32.mjs'
export const azar32 = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export function crearIdeas32(x) {
  let ac = null
  // campanitas cortas: notas en Hz, una tras otra
  x.nota = (l, v = .05, paso = .09) => { if (!x.sonido()) return; try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') { ac.resume?.(); if (!navigator.userActivation?.hasBeenActive) return } l.forEach((f, i) => { const t = ac.currentTime + i * paso, o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(1e-4, t + .6); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .65) }) } catch { } }
  x.guarda = { lee(k, d) { try { return JSON.parse(localStorage.getItem(k + '-' + x.NUM)) ?? d } catch { return d } }, pon(k, v) { try { localStorage.setItem(k + '-' + x.NUM, JSON.stringify(v)) } catch { } } }
  // halo suave compartido
  const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), g = q.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, 64, 64); x.halo = new x.T.CanvasTexture(c)
  x.red ??= (() => { let r = null; return () => r ??= x.alcance(x.CFG.jpos?.[0] ?? x.J.pos.x, x.CFG.jpos?.[2] ?? x.J.pos.z) })()
  const l = [], prueba = (n, f) => { try { l.push([n, f()]) } catch (e) { console.error('ideas32 ' + n, e) } }
  prueba('portal', () => crearPortal32(x)); prueba('navidad', () => crearNavidad32(x)); prueba('desafio', () => crearDesafio32(x)); prueba('historia', () => crearHistoria32(x)); prueba('aliento', () => crearAliento32(x))
  const A = Object.fromEntries(l)
  return { ...A, paso(dt, e) { for (const [n, m] of l) m.paso?.(dt, e) }, apps(APPS, SVG, h) { for (const [, m] of l) m.app?.(APPS, SVG, h) } }
}
