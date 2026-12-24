// Historia: la marca de arriba (hora o kilómetro) sigue al capítulo que se lee. Los videos los abre artista32.js.
import { $, $$ } from './artista32.js';
const donde = $('#donde'), o = new IntersectionObserver(l => l.forEach(e => { e.target.classList.toggle('visto', e.isIntersecting); if (e.isIntersecting) donde.textContent = e.target.dataset.marca || ''; }), { rootMargin: '-45% 0px -45%' });
document.documentElement.classList.add('js'); $$('.cap').forEach(c => o.observe(c));
