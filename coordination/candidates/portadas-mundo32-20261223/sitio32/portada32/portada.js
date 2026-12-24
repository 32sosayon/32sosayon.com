const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];
const raiz = document.documentElement, paradasEl = $$('.parada'), enlaces = $$('nav a'), foto = $('#foto'), lienzo = $('#mundo');
const angosto = () => innerWidth <= 820 && !(innerHeight <= 560 && innerWidth >= 560);
let actual = -1, viaje = null, E = null, mundo = null;

// Lugar del recorrido según la lectura: cada sección descansa en el centro y viaja en los bordes.
function lugar() { const alto = innerHeight, y = scrollY; let q = 0; for (let i = 0; i < paradasEl.length; i++) { const a = paradasEl[i].offsetTop, h = paradasEl[i].offsetHeight; if (y < a) break; const reposo = Math.max(0, h - alto * 1.55), k = Math.min(1, Math.max(0, (y - a - reposo) / Math.max(1, h - reposo))); q = i + (i < paradasEl.length - 1 ? k : 0); } return q; }
const caja = paradasEl.map(s => $$('.panel,.bienvenida,#rotulos', s));
function pintar(q) {
  paradasEl.forEach((_, i) => { const v = Math.max(0, Math.min(1, 1 - (Math.abs(q - i) - .12) / .24)); caja[i].forEach(c => { c.style.setProperty('--v', v.toFixed(3)); c.style.setProperty('--vis', v > .02 ? 'visible' : 'hidden'); }); });
  const n = Math.round(q); if (n !== actual) { actual = n; enlaces.forEach((a, i) => i + 1 === n ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); const a = enlaces[n - 1]; if (a && a.parentElement.scrollWidth > a.parentElement.clientWidth) a.parentElement.scrollTo({ left: a.offsetLeft - 60, behavior: 'smooth' }); if (!viaje) foto.style.backgroundImage = `url("/portada32/vistas/${n}-${innerWidth >= innerHeight ? 'pc' : 'cel'}.webp")`; }
}
let pend = false; const leer = () => { pend = false; const q = lugar(); pintar(q); viaje?.ir(q); };
addEventListener('scroll', () => { if (!pend) { pend = true; requestAnimationFrame(leer); } }, { passive: true }); addEventListener('resize', leer); leer();

// Pantallas de la escena
const cambiar = (c, src) => c?.ref?.imagen(src);
$$('[data-pantalla]').forEach(a => { const f = () => cambiar(E?.pantallas.juego, a.dataset.pantalla); a.addEventListener('pointerenter', f); a.addEventListener('focus', f); a.addEventListener('pointerleave', () => cambiar(E?.pantallas.juego, '/jugar/32sosayon/portada.jpg')); });
const ver = $('#ver'), fichas = $$('.ficha[data-video]'); let puesto = ver.dataset.video;
function elegir(a) { puesto = a.dataset.video; cambiar(E?.pantallas.video, `/miniaturas/${puesto}.jpg`); fichas.forEach(f => f === a ? f.setAttribute('aria-current', 'true') : f.removeAttribute('aria-current')); ver.dataset.video = puesto; ver.dataset.titulo = a.dataset.titulo; ver.href = a.href; ver.textContent = 'Ver ' + $('span', a).textContent; }
fichas.forEach(a => { a.addEventListener('pointerenter', e => e.pointerType === 'mouse' && elegir(a)); a.addEventListener('focus', () => elegir(a)); });

// Reproductor: YouTube se carga solo al elegir un video.
const cine = $('#cine'), cuadro = $('.cuadro', cine), copiar = $('#cine-copiar');
function funcion(a) { const v = a.dataset.video, f = document.createElement('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${v}?autoplay=1&playsinline=1&rel=0`; f.title = a.dataset.titulo; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.referrerPolicy = 'strict-origin-when-cross-origin'; cuadro.replaceChildren(f); $('#cine-t').textContent = a.dataset.titulo; $('#cine-yt').href = `https://www.youtube.com/watch?v=${v}`; copiar.textContent = 'Copiar enlace'; callar(); cine.showModal(); }
[ver, ...fichas].forEach(a => a.addEventListener('click', e => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !cine.showModal) return; e.preventDefault(); if (a !== ver) elegir(a); funcion(a); }));
cine.addEventListener('close', () => cuadro.replaceChildren()); $('#cine-cerrar').addEventListener('click', () => cine.close()); cine.addEventListener('click', e => { if (e.target === cine) cine.close(); });
copiar.addEventListener('click', async () => { const u = $('#cine-yt').href; try { await navigator.clipboard.writeText(u); copiar.textContent = 'Enlace copiado'; } catch { copiar.textContent = u; } });

// Sonido: nada suena ni se descarga hasta que lo piden.
const bs = $('#sonido'); let audio = null; const callar = () => { audio?.pause(); bs.setAttribute('aria-pressed', 'false'); };
bs.addEventListener('click', async () => { if (audio && !audio.paused) return callar(); audio ??= Object.assign(new Audio('/audio/senal-distrito.mp3'), { loop: true, volume: .55 }); try { await audio.play(); bs.setAttribute('aria-pressed', 'true'); } catch { callar(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) callar(); });

// Versión liviana: fotos en vez de escena 3D. La pide la persona (?liviana) o se activa con ahorro de datos, red lenta o poca memoria.
const liviana = () => { const c = navigator.connection, q = new URLSearchParams(location.search); return q.has('liviana') || !q.has('completa') && (c?.saveData || /2g|3g/.test(c?.effectiveType || '') || (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2); };
if (liviana()) { const m = $('#modo'); m.textContent = 'Versión 3D'; m.href = '?completa'; }
async function empezar() {
  if (liviana()) return;
  const [{ crearMundo, recorrido }, { puerto, paradas, anclas }] = await Promise.all([import('./mundo32.js'), import('./puerto.js')]);
  const esc = puerto(), m = crearMundo(lienzo, esc, { calidad: innerWidth < 820 ? .85 : 1 }); if (!m) return; E = esc; mundo = m;
  await Promise.race([document.fonts.load('100px "New Rocker"'), new Promise(r => setTimeout(r, 1500))]); E.rotulos();
  E.pantallas.juego.ref.imagen('/jugar/32sosayon/portada.jpg'); E.pantallas.video.ref.imagen(`/miniaturas/${puesto}.jpg`); fichas.slice(1, 7).forEach((a, i) => E.pantallas.afiches[i]?.ref.imagen(`/miniaturas/${a.dataset.video}.jpg`));
  const rot = $$('#rotulos a'); let listo = 0;
  const util = q => { const c = angosto(), ini = Math.max(0, 1 - q * 1.6); if (c) return { cy: .43 - .28 * ini, util: 1 }; return { cx: (1 - ini) * Math.min(.36, .30 + 60 / innerWidth), cy: .06 * ini, util: 1 - (1 - ini) * .34 }; };
  const apagar = () => { viaje?.parar(); viaje = null; actual = -1; raiz.classList.remove('vivo'); leer(); };
  viaje = recorrido(m, paradas, { util, alFallar: apagar, alCuadro(q) {
    if (++listo === 2) raiz.classList.add('vivo');
    if (q < .5) for (const a of rot) { const s = m.proyectar(anclas[a.dataset.a]); const w = a.offsetWidth, x = s.x - w / 2, dentro = s.w > 0 && x > 8 && x + w < innerWidth - 8 && s.y > 90; a.style.visibility = dentro ? '' : 'hidden'; a.style.transform = `translate(${x.toFixed(1)}px,${(s.y - 66).toFixed(1)}px)`; } } });
  lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); apagar(); });
  viaje.saltar(lugar()); if (window.__prueba) window.__prueba(viaje, m); else viaje.empezar();
}
const arranque = () => empezar().catch(e => console.warn('Escena no disponible', e)); if (document.readyState === 'complete') arranque(); else addEventListener('load', arranque);
