import { vigilar, gustos, $, $$, angosto, lectura, alCargar, fuentes, pedido } from './artista32.js';
const raiz = document.documentElement, tramos = $$('.tramo'), lienzo = $('#mundo'), videos = $$('.tramo[data-video]').map(s => s.dataset.video), km = $('#km');
let mover = null; const L = lectura(tramos, n => { km.textContent = n && n <= videos.length ? `${n} de ${videos.length}` : ''; });
const ir = v => { const s = tramos.find(t => t.dataset.video === v); if (s) scrollTo({ top: s.offsetTop + 4, behavior: 'instant' }); };
if (pedido()) ir(pedido()); addEventListener('hashchange', () => ir(pedido()));
const lista = $('#lista'), G = gustos(); { const u = $('ul', lista); [...u.children].sort((a, b) => (G[$('a', b).dataset.ir] || 0) - (G[$('a', a).dataset.ir] || 0)).forEach(x => u.append(x)); } $('#abrir-lista').addEventListener('click', e => { if (lista.showModal) { e.preventDefault(); lista.showModal(); } }); $$('a[data-ir]', lista).forEach(a => a.addEventListener('click', e => { e.preventDefault(); lista.close(); ir(a.dataset.ir); }));
alCargar(async () => {
  const [{ crearMundo, recorrido }, { ruta }] = await Promise.all([import('./mundo32.js'), import('./ruta.js')]); const E = ruta(videos), m = crearMundo(lienzo, E, { calidad: innerWidth < 820 ? .85 : 1 }); if (!m) return; vigilar(m);
  await fuentes('italic 800 100px "Barlow Condensed"'); E.rotulos(); const puestos = new Set(); let n = 0, base = 0;
  const cerca = q => { for (let i = Math.max(0, Math.floor(q) - 1); i < Math.min(videos.length, q + 2); i++) if (!puestos.has(i)) { puestos.add(i); E.pant[i].ref.imagen(`miniaturas/${videos[i]}.jpg`); } };
  L.escena(recorrido(m, E.paradas, { alFallar: () => L.apagar(), util: () => angosto() ? { cy: .30 } : { cy: .10 }, alCuadro(q) { const c = angosto(); for (const s of E.paradas) if (s.lado) { s.m[0] = s.lado * (c ? 10.9 : 7.6); s.ancho = c ? 19.5 : 17.5; } cerca(q); E.auto = m.cam.p[2]; const d = Math.min(1, Math.max(0, 1.25 - Math.abs(q - videos.length - 1) * 2)); E.motel = d * d * (3 - 2 * d); if (++n === 2) raiz.classList.add('vivo'); } }), lienzo); return true;
});
