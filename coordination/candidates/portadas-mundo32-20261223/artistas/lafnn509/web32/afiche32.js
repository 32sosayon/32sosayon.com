// Afiche del concierto con el nombre del visitante. Todo se dibuja aquí; nada se envía.
const $ = q => document.querySelector(q), d = document.body.dataset, c = $('#hoja'), x = c.getContext('2d'), W = c.width, H = c.height, rosa = document.body.classList.contains('a509'), foto = new Image();
const letra = t => rosa ? `italic 800 ${t}px "Barlow Condensed",sans-serif` : `800 ${t}px Unbounded,sans-serif`, AC = rosa ? '#ff4a86' : '#ffd21f';
let lista = false; try { $('#nombre').value = localStorage.getItem('afiche32') || ''; } catch { }
function cabe(t, max, tam) { do x.font = letra(tam); while (x.measureText(t).width > max && (tam -= 4) > 30); return tam; }
function dibujar() {
  const tono = +new FormData($('#datos')).get('tono'), n = ($('#nombre').value.trim() || 'Tu nombre').toUpperCase(); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#0b0710'; x.fillRect(0, 0, W, H);
  if (lista) x.drawImage(foto, 0, 0, W, H);
  if (tono) { x.globalCompositeOperation = 'saturation'; x.fillStyle = '#808080'; x.fillRect(0, 0, W, H); if (tono === 1) { x.globalCompositeOperation = 'color'; x.fillStyle = rosa ? '#6a3cff' : '#0f9a86'; x.fillRect(0, 0, W, H); } x.globalCompositeOperation = 'source-over'; }
  const g = x.createLinearGradient(0, H * .66, 0, H); g.addColorStop(0, '#08050c00'); g.addColorStop(.45, '#08050ccc'); g.addColorStop(1, '#08050c'); x.fillStyle = g; x.fillRect(0, H * .66, W, H * .34);
  const L = 72, A = W - L * 2; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#fff'; const a = d.artista.toUpperCase(), t = cabe(a, A, 340); x.fillText(a, L, 70 + t * .8);
  x.fillStyle = tono === 2 ? '#fff' : AC; x.font = letra(rosa ? 62 : 44); x.fillText('EN CONCIERTO', L, 70 + t * .8 + (rosa ? 74 : 72));
  x.font = letra(rosa ? 58 : 40); x.fillText('EN PRIMERA FILA', L, H - 268); x.fillStyle = '#fff'; const u = cabe(n, A, rosa ? 210 : 150); x.fillText(n, L, H - 236 + u * .82);
  x.font = '600 30px system-ui,sans-serif'; x.fillStyle = '#ffffffd0'; x.fillText('Concierto 3D en la web · ' + (rosa ? 'lafnn509.pages.dev' : '27gunssosa.pages.dev'), L, H - 52);
}
foto.onload = () => { lista = true; dibujar(); }; foto.src = d.foto;
document.fonts.load(letra(100), 'A').then(dibujar, dibujar); $('#datos').addEventListener('input', () => { dibujar(); $('#final').hidden = true; try { localStorage.setItem('afiche32', $('#nombre').value.trim()); } catch { } });
const archivo = () => new Promise(r => c.toBlob(r, 'image/jpeg', .92)), nombre = 'afiche-' + d.artista.toLowerCase() + '.jpg';
$('#datos').addEventListener('submit', async e => { e.preventDefault(); const a = document.createElement('a'); a.href = c.toDataURL('image/jpeg', .92); a.download = nombre; const f = $('#final'); f.src = a.href; f.hidden = false; $('#estado').textContent = 'Listo. Si no aparece en tus descargas, mantén presionada la imagen y guárdala.'; a.click(); });
if (navigator.canShare?.({ files: [new File(['x'], nombre, { type: 'image/jpeg' })] })) { const b = $('#mandar'); b.hidden = false; b.addEventListener('click', async () => { try { await navigator.share({ files: [new File([await archivo()], nombre, { type: 'image/jpeg' })] }); } catch (e) { if (e.name !== 'AbortError') $('#estado').textContent = 'No se pudo compartir. Descárgalo y envíalo desde tu galería.'; } }); }
