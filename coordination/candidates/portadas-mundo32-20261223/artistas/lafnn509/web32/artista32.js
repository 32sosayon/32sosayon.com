// Partes comunes de las páginas de artistas: lectura, reproductor, medalla y arranque de la escena.
export const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];
export const angosto = () => innerWidth <= 820 && !(innerHeight <= 560 && innerWidth >= 560);
const cine = $('#cine'), cuadro = $('.cuadro', cine);
export function funcion(v, titulo) { if (!cine.showModal) return false; const f = document.createElement('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${v}?autoplay=1&playsinline=1&rel=0`; f.title = titulo; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.referrerPolicy = 'strict-origin-when-cross-origin'; cuadro.replaceChildren(f); $('#cine-t').textContent = titulo; const y = $('#cine-yt'); y.href = `https://www.youtube.com/watch?v=${v}`; y.textContent = 'Abrir en YouTube'; gusta(v); $$('dialog[open]').forEach(d => d.close()); cine.showModal(); return true; }
cine.addEventListener('close', () => cuadro.replaceChildren());
$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-cerrar]')) d.close(); }));
export const limpio = e => !(e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
document.addEventListener('click', async e => {
  const v = e.target.closest('[data-ver]'); if (v && limpio(e)) { if (funcion(v.dataset.ver, v.dataset.titulo)) e.preventDefault(); return; }
  const c = e.target.closest('[data-compartir]'); if (!c) return; const u = new URL(document.body.dataset.raiz || '', location.href); u.search = ''; u.hash = 'v=' + c.dataset.compartir; const antes = c.dataset.texto ??= c.textContent;
  try { if (navigator.share) return await navigator.share({ title: c.dataset.titulo, url: u.href }); await navigator.clipboard.writeText(u.href); c.textContent = 'Enlace copiado'; } catch (x) { if (x?.name === 'AbortError') return; c.textContent = u.href; } setTimeout(() => c.textContent = antes, 3500);
});
$('#medalla')?.addEventListener('click', async e => { const b = e.currentTarget, s = $('#medalla-estado'); b.disabled = true; s.textContent = 'Cargando la medalla…'; try { await import('https://cdn.jsdelivr.net/npm/@google/model-viewer@4.0.0/dist/model-viewer.min.js'); const v = document.createElement('model-viewer'); for (const [k, x] of Object.entries({ src: (document.body.dataset.raiz || './') + 'Coleccionable-32.glb', alt: 'Medalla 3D de esta página', 'camera-controls': '', 'camera-orbit': '18deg 73deg auto', 'touch-action': 'pan-y', 'interaction-prompt': 'none', reveal: 'auto' })) v.setAttribute(k, x); v.addEventListener('load', () => s.textContent = 'Arrastra para girarla.', { once: true }); v.addEventListener('error', () => s.textContent = 'No se pudo abrir. Puedes descargarla.', { once: true }); $('#visor').replaceChildren(v); } catch { s.textContent = 'El visor no cargó. Puedes descargar la medalla.'; b.disabled = false; } });
export const pedido = () => new URLSearchParams(location.hash.slice(1)).get('v');
// Portada de concierto (portada/portada-artista.js): va arriba de todo. Mientras se ve, la escena de esta página espera.
const N = document.body.dataset.n; let tapado = false; const alDestapar = []; let mundoVivo = null;
function concierto() {
  if (!N || liviana() || !document.body.hasAttribute('data-concierto') || pedido()) return;
  const s = document.createElement('script'); s.type = 'module'; s.dataset.portada = N; s.src = new URL('./portada/portada-artista.js', location.href).href; tapado = true;
  const libre = v => { if (v === tapado && document.documentElement.classList.contains('en-concierto') === v) return; tapado = v; document.documentElement.classList.toggle('en-concierto', v); if (mundoVivo) mundoVivo.pausa = v; if (!v) alDestapar.splice(0).forEach(f => f()); };
  s.onerror = () => libre(false); s.onload = () => { const c = $('.pa32'); if (!c) return libre(false); if (location.hash.length > 1) $(location.hash)?.scrollIntoView(); new IntersectionObserver(([e]) => libre(e.intersectionRatio > .55), { threshold: [0, .3, .55, .8] }).observe(c); }; document.head.append(s);
}
export const vigilar = m => { mundoVivo = m; m.pausa = tapado; };
// Lo que cada persona mira queda en su navegador y ordena la página para ella.
export const gustos = () => { try { return JSON.parse(localStorage.getItem('gusto32') || '{}') || {}; } catch { return {}; } };
export function gusta(v) { const g = gustos(); g[v] = (g[v] || 0) + 1; try { localStorage.setItem('gusto32', JSON.stringify(g)); } catch { } }
export const favorito = ids => { const g = gustos(), m = ids.reduce((a, b) => (g[b] || 0) > (g[a] || 0) ? b : a); return (g[m] || 0) > 1 ? m : null; };
document.addEventListener('click', e => { const b = e.target.closest('[data-clip32]'); if (!b || !limpio(e) || !cine.showModal) return; e.preventDefault(); const f = document.createElement('iframe'); f.src = './juego/index.html?clip=1'; f.title = 'El juego en movimiento'; cuadro.replaceChildren(f); $('#cine-t').textContent = 'El juego en movimiento'; const y = $('#cine-yt'); y.href = './juego/'; y.textContent = 'Jugar'; cine.showModal(); });
export function lectura(secciones, alCambiar) {
  const raiz = document.documentElement; let viaje = null, pend = false, act = -1;
  const lugar = () => { const alto = innerHeight, y = scrollY; let q = 0; for (let i = 0; i < secciones.length; i++) { const a = secciones[i].offsetTop, h = secciones[i].offsetHeight; if (y < a) break; const rep = Math.max(0, h - alto * 1.55), k = Math.min(1, Math.max(0, (y - a - rep) / Math.max(1, h - rep))); q = i + (i < secciones.length - 1 ? k : 0); } return q; };
  const leer = () => { pend = false; const q = lugar(); secciones.forEach((s, i) => { const v = Math.max(0, Math.min(1, 1 - (Math.abs(q - i) - .1) / .22)); s.style.setProperty('--v', v.toFixed(3)); s.style.setProperty('--vis', v > .02 ? 'visible' : 'hidden'); if (Math.abs(q - i) < 1.3) s.classList.add('cerca'); }); const n = Math.round(q); if (n !== act) { act = n; alCambiar?.(n); } viaje?.ir(q); };
  addEventListener('scroll', () => { if (!pend) { pend = true; requestAnimationFrame(leer); } }, { passive: true }); addEventListener('resize', leer); leer();
  return { lugar, apagar() { viaje?.parar(); viaje = null; raiz.classList.remove('vivo'); raiz.classList.add('quieto'); }, escena(v, lienzo) { viaje = v; lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); this.apagar(); }); v.saltar(lugar()); if (window.__prueba) window.__prueba(v); else v.empezar(); } };
}
// Versión liviana: sin escena 3D. La pide la persona (?liviana) o se activa sola con ahorro de datos, red lenta o poca memoria.
export const liviana = () => { const c = navigator.connection, q = new URLSearchParams(location.search); return q.has('liviana') || !q.has('completa') && (c?.saveData || /2g|3g/.test(c?.effectiveType || '') || (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2); };
export function alCargar(f) { const quieto = () => document.documentElement.classList.add('quieto'); if (liviana()) return quieto(); const g = () => f().then(ok => ok || quieto()).catch(e => { console.warn('Escena no disponible', e); quieto(); }); const h = () => tapado ? alDestapar.push(g) : g(); concierto(); if (document.readyState === 'complete') h(); else addEventListener('load', h); }
export const fuentes = (...f) => Promise.race([Promise.all(f.map(x => document.fonts.load(x))), new Promise(r => setTimeout(r, 1500))]);

if (liviana()) { const m = $('#modo'); if (m) { m.textContent = 'Versión 3D'; m.href = '?completa'; } }
