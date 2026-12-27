import * as T from 'three'
import { GLTFLoader } from '../z3/pub/lib/GLTFLoader.js'
import { crearConcierto32 } from './concierto32.mjs'

const url = n => new URL(n, import.meta.url).href
const suave = matchMedia('(prefers-reduced-motion: reduce)').matches
const OCUPADO = 'dialog[open],#mesa .ventana:not([hidden])'
const UI = 'a,button,input,select,textarea,label,summary,dialog,header,nav,footer,.ventana,[role=dialog],[role=menu],[contenteditable],#pulso-dock32,#acompanantes32,#c32-ui,iframe,img'

// accesos del juego dentro del chat del monito, en vez del cartel sobre la pantalla
function accesos () {
  const caja = document.querySelector('.p32-mono-chat'); if (!caja || caja.parentNode.querySelector('.c32-accesos')) return
  const n = document.createElement('nav'); n.className = 'c32-accesos'; n.setAttribute('aria-label', 'Accesos del juego')
  for (const [t, h] of [['Jugar', '/jugar/32sosayon/'], ['Ver portada', '/portada/'], ['Aplicaciones', '/apps-32/']]) { const a = document.createElement('a'); a.textContent = t; a.href = h; n.append(a) }
  caja.before(n)
}

// sin 3D (equipo sin tarjeta gráfica): una foto nítida del mismo concierto, sin el cartel ni el fondo borroso
function quieto () {
  const d = document.createElement('div'); d.id = 'c32-fondo'; d.setAttribute('aria-hidden', 'true')
  d.style.background = `#12060f url("${url(innerWidth < innerHeight ? 'quieto-alto.jpg?5' : 'quieto-ancho.jpg?5')}") center 40%/cover no-repeat`
  const i = new Image(); i.onload = () => { document.getElementById('c32-fondo')?.remove(); document.body.prepend(d); document.body.classList.add('c32-listo') }
  i.src = url(innerWidth < innerHeight ? 'quieto-alto.jpg?5' : 'quieto-ancho.jpg?5')
}

function arranca () {
  const lienzo = document.createElement('canvas'); lienzo.id = 'c32-fondo'; lienzo.setAttribute('aria-hidden', 'true')
  const css = document.createElement('style'); css.textContent = `
#p32-welcome{display:none!important}
html{background:#12060f}
#c32-fondo{position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;opacity:0;transition:opacity 1.2s;touch-action:none}
body.c32-listo #c32-fondo{opacity:1}
body.c32-listo #lugar32,body.c32-listo #fondo-concierto{visibility:hidden!important}
#c32-ui{position:fixed;left:max(10px,env(safe-area-inset-left));bottom:calc(84px + env(safe-area-inset-bottom));z-index:2;display:flex;gap:8px;align-items:center;font:600 13px system-ui;color:#fff;pointer-events:none}
#c32-ui button{pointer-events:auto;width:44px;height:44px;border-radius:50%;border:1px solid #ffffff55;background:#0b1020aa;color:#fff;font-size:18px;cursor:pointer}
#c32-ui span{text-shadow:0 1px 6px #000;transition:opacity 1s}
.c32-accesos{display:flex;flex-wrap:wrap;gap:8px;padding:8px 0}
.c32-accesos a{min-height:40px;display:inline-flex;align-items:center;padding:0 12px;border-radius:10px;border:1px solid #8593aa;background:#192940;color:#fff;text-decoration:none;font:600 14px system-ui}`
  document.head.append(css)
  accesos(); new MutationObserver(accesos).observe(document.body, { childList: true, subtree: true })

  let k
  try {
    if (!document.createElement('canvas').getContext('webgl2')) return quieto()
    document.body.prepend(lienzo)
    k = crearConcierto32({ T, GLTFLoader, lienzo, suave, modelos: ['zyon.glb', '27.glb', '509.glb'].map(url), avisa: () => {} })
  } catch (e) { console.warn('concierto32', e); lienzo.remove(); return quieto() }

  const forzado = location.search.includes('concierto=1')
  if (k.programa && !forzado) { k.cierra(); lienzo.remove(); return quieto() } // sin tarjeta gráfica queda el fondo de antes
  const talla = () => k.talla(innerWidth, innerHeight)
  talla(); addEventListener('resize', talla)
  const ui = document.createElement('div'); ui.id = 'c32-ui'
  const son = document.createElement('button'); son.type = 'button'; son.textContent = '♪'; son.setAttribute('aria-label', 'Activar música del concierto'); son.setAttribute('aria-pressed', 'false')
  const guia = document.createElement('span'); guia.textContent = 'Toca el cielo o el agua al ritmo · mantén para cargar'
  son.onclick = () => { const s = son.getAttribute('aria-pressed') !== 'true'; k.sonar(s); son.setAttribute('aria-pressed', String(s)); son.textContent = s ? '❚❚' : '♪' }
  ui.append(son, guia); document.body.append(ui); setTimeout(() => { guia.style.opacity = 0 }, 9000)

  let baja = null, sostiene = 0
  const libre = e => !(e.target instanceof Element && e.target.closest(UI)) && !document.querySelector(OCUPADO)
  addEventListener('pointerdown', e => { if (!libre(e) || e.button > 0) return; baja = { x: e.clientX, y: e.clientY, movio: false }; sostiene = setTimeout(() => { if (baja && !baja.movio) { baja.cargo = true; k.carga(true) } }, 350) }, { passive: true })
  addEventListener('pointermove', e => { if (!baja) return; const dx = e.clientX - baja.x, dy = e.clientY - baja.y; if (!baja.movio && Math.hypot(dx, dy) < 9) return; baja.movio = true; k.mira(dx / innerWidth, dy / innerHeight); baja.x = e.clientX; baja.y = e.clientY }, { passive: true })
  const suelta = e => { clearTimeout(sostiene); if (!baja) return; if (baja.cargo) k.carga(false); else if (!baja.movio && e.type === 'pointerup') k.toque(e.clientX / innerWidth, e.clientY / innerHeight); baja = null }
  addEventListener('pointerup', suelta, { passive: true }); addEventListener('pointercancel', suelta, { passive: true })

  let antes = 0, media = 16, lentos = 0, id = 0
  const cuadro = ahora => {
    id = requestAnimationFrame(cuadro)
    const tapado = !!document.querySelector(OCUPADO), paso = ahora - antes
    if (tapado && paso < 200) return // con ventanas abiertas casi no gasta
    antes = ahora; const dt = Math.min(.1, paso / 1000 || .016)
    k.pinta(dt)
    if (!tapado && paso < 1000) { media += (paso - media) * .05; k.regula(media); lentos = media > 110 ? lentos + 1 : 0 }
    if (lentos > 60 && !forzado) apaga() // equipo que no da: vuelve el fondo anterior
  }
  function apaga () { cancelAnimationFrame(id); lienzo.style.display = 'none'; document.body.classList.remove('c32-listo'); ui.remove(); k.sonar(false); setTimeout(() => { k.cierra(); lienzo.remove(); quieto() }, 1300) }
  lienzo.addEventListener('webglcontextlost', apaga)
  document.addEventListener('visibilitychange', () => { if (document.hidden) { k.sonar(false); son.textContent = '♪'; son.setAttribute('aria-pressed', 'false') } })
  k.lista.then(() => { document.body.classList.add('c32-listo'); id = requestAnimationFrame(cuadro) }).catch(e => { console.warn('concierto32', e); apaga() })
}
if (!window.__c32) { window.__c32 = 1; document.readyState === 'loading' ? addEventListener('DOMContentLoaded', arranca) : arranca() }
