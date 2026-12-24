'use strict';
const $ = s => document.querySelector(s), baja = (dato, tipo, nombre) => { const u = URL.createObjectURL(dato instanceof Blob ? dato : new Blob([dato], { type: tipo })), a = document.createElement('a'); a.href = u; a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500); };
/* Cine */
const fichas = [...document.querySelectorAll('.programa button')], pantalla = $('#pantalla'), play = $('#play'), img = $('#afiche'), aviso = $('#clip-status'), respaldo = $('#clip-fallback');
const corto = t => t.replace(/^32sosayon\s*-\s*/i, '').split(/\s+\||\s+\(/)[0]; let ficha = fichas[0];
function elegir(f) {
  ficha = f; fichas.forEach(x => x === f ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'));
  $('#titulo-video').textContent = corto(f.dataset.title); $('#en-youtube').href = 'https://www.youtube.com/watch?v=' + f.dataset.video;
  img.src = f.querySelector('img').src; pantalla.replaceChildren(play); aviso.textContent = ''; respaldo.hidden = true;
}
function reproducir() {
  $('.sonido audio').pause(); const i = document.createElement('iframe'); i.src = 'https://www.youtube-nocookie.com/embed/' + ficha.dataset.video + '?autoplay=1';
  i.title = 'Reproductor: ' + ficha.dataset.title; i.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; i.allowFullscreen = true; i.referrerPolicy = 'strict-origin-when-cross-origin'; pantalla.replaceChildren(i); i.focus({ preventScroll: true });
}
fichas.forEach(f => f.addEventListener('click', () => { elegir(f); reproducir(); pantalla.scrollIntoView({ block: 'nearest' }); })); play.addEventListener('click', reproducir);
const pedido = fichas.find(f => f.dataset.video === new URL(location.href).searchParams.get('video'));
if (pedido) { elegir(pedido); const b = document.createElement('button'), p = $('#clip-invite'); b.type = 'button'; b.className = 'boton'; b.textContent = 'Ver ahora'; b.onclick = () => { reproducir(); p.hidden = true; }; p.append('Te compartieron ' + corto(pedido.dataset.title) + '.', b); p.hidden = false; }
$('#clip-share').addEventListener('click', async () => {
  const u = new URL(location.href); u.searchParams.set('video', ficha.dataset.video); u.hash = 'videos';
  try { await navigator.clipboard.writeText(u.href); respaldo.hidden = true; aviso.textContent = 'Enlace copiado.'; } catch { respaldo.value = u.href; respaldo.hidden = false; respaldo.focus(); respaldo.select(); aviso.textContent = 'Seleccioné el enlace para que lo copies.'; }
});
/* Portadas */
const form = $('#cover-form'), titulo = $('#cover-title'), sub = $('#cover-sub'), color = $('#cover-color'), lienzo = $('#cover'), nota = $('#cover-status'), c = lienzo.getContext('2d'); let foto = null, afiche = null;
const fondo = () => form.elements.fondo.value;
function dibujar() {
  if (!c) return; const w = 1280, h = 720, tinta = color.value, g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#1b1726'); g.addColorStop(1, '#283349'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const linea = p => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  if (fondo() === 'foto') { const f = foto || afiche; if (f) { const e = Math.max(w / f.width, h / f.height); c.imageSmoothingQuality = 'high'; c.drawImage(f, (w - f.width * e) / 2, (h - f.height * e) / 2, f.width * e, f.height * e); } }
  else {
    c.fillStyle = tinta; c.beginPath(); c.arc(940, 235, 165, 0, 7); c.fill(); c.strokeStyle = tinta; c.lineWidth = 3; c.globalAlpha = .68;
    if (fondo() === 'ciudad') for (let i = 0; i < 15; i++) { const x = i * 94, y0 = 285 + i * 79 % 178; c.fillStyle = '#1c2130'; c.fillRect(x, y0, 73, h - y0); for (let y = y0 + 20; y < 520; y += 24) linea([x + 12, y, x + 57, y]); }
    else if (fondo() === 'olas') for (let j = 0; j < 13; j++) { c.beginPath(); c.moveTo(0, 350 + j * 27); for (let x = 0; x <= w; x += 8) c.lineTo(x, 365 + j * 27 + Math.sin(x / 140 + j * .36) * 38); c.stroke(); }
    else { for (let x = -700; x < 2100; x += 112) linea([950 + (x - 950) * .2, 330, x, h]); for (let j = 0; j < 10; j++) linea([0, 345 + 4 * j * j, w, 345 + 4 * j * j]); }
    c.globalAlpha = 1;
  }
  const s = c.createLinearGradient(0, 0, w, 0); s.addColorStop(0, '#11111cee'); s.addColorStop(.9, '#17152600'); c.fillStyle = s; c.fillRect(0, 0, w, h); c.strokeStyle = tinta; c.lineWidth = 4; c.strokeRect(45, 45, w - 90, h - 90);
  const palabras = (titulo.value.trim() || 'SIN TÍTULO').split(/\s+/); let t = palabras.join(' ').length > 20 ? 86 : 126, filas; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff4eb';
  do { c.font = `400 ${t}px "Pirata One", "New Rocker", Georgia, serif`; filas = []; let f = ''; for (const p of palabras) { const n = f ? f + ' ' + p : p; if (f && c.measureText(n).width > 1060) { filas.push(f); f = p; } else f = n; } if (f) filas.push(f); t -= 6; } while (filas.length > 3 && t >= 48);
  const paso = t + 16; filas.forEach((f, i) => c.fillText(f, 82, 518 - paso * (filas.length - 1 - i), 1060)); c.fillStyle = tinta; c.font = '700 34px Inter, system-ui, sans-serif'; c.fillText(sub.value.trim() || '32SOSAYON', 84, 596, 1050);
}
form.addEventListener('input', () => { $('#zona-foto').hidden = fondo() !== 'foto'; dibujar(); });
$('#cover-foto').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { foto = await createImageBitmap(f); $('#nombre-foto').textContent = f.name; nota.textContent = ''; } catch { nota.textContent = 'No pude abrir esa imagen. Prueba con un JPG o PNG.'; } dibujar(); });
form.addEventListener('submit', e => { e.preventDefault(); if (!c) return; lienzo.toBlob(b => { if (!b) return nota.textContent = 'No se pudo crear el PNG.'; baja(b, '', 'costa-32-portada.png'); nota.textContent = 'Portada lista: 1280 × 720.'; }, 'image/png'); });
if (!c) { $('#download').disabled = true; nota.textContent = 'Este navegador no permite crear el PNG.'; }
$('#clip-cover').addEventListener('click', async () => {
  titulo.value = corto(ficha.dataset.title).slice(0, 42); foto = null; $('#nombre-foto').textContent = 'Usando el video. Puedes cambiarla por tu foto.'; form.elements.fondo.value = 'foto'; $('#zona-foto').hidden = false;
  try { const i = new Image(); i.src = ficha.querySelector('img').src; await i.decode(); afiche = i; } catch { form.elements.fondo.value = 'ciudad'; $('#zona-foto').hidden = true; }
  dibujar(); $('#crear').scrollIntoView(); titulo.focus({ preventScroll: true });
});
dibujar(); document.fonts?.load('96px "Pirata One"').then(dibujar).catch(() => { });
/* Guion y compartir */
$('#story-form').addEventListener('submit', e => {
  e.preventDefault(); const partes = [['Gancho', 'story-hook'], ['Acción', 'story-proof'], ['Resultado', 'story-result'], ['Cierre', 'story-close']];
  baja('# Storyboard · 32sosayon\n\n' + partes.map(([p, id], i) => `## ${i + 1}. ${p}\n\n${document.getElementById(id).value.trim() || 'Por definir'}\n`).join('\n'), 'text/markdown;charset=utf-8', 'storyboard-32sosayon.md'); $('#story-status').textContent = 'Guion listo.';
});
$('#compartir').addEventListener('click', async () => {
  const u = new URL(location.href), s = $('#compartir-estado'); u.hash = ''; u.search = '';
  try { if (navigator.share) return await navigator.share({ title: 'Cine y taller · 32sosayon', url: u.href }); await navigator.clipboard.writeText(u.href); s.textContent = 'Enlace copiado.'; } catch (e) { if (e.name !== 'AbortError') s.textContent = u.href; }
});
