// Bóveda de videos: se camina por una calle de pantallas. Al acercarse, cada una pasa de estática a su video.
import { $, $$, alCargar, gustos, funcion, fuentes } from './artista32.js';
const raiz = document.documentElement, cuerpo = document.body.dataset, CLAVE = 'vault3d:' + cuerpo.handle, rosa = cuerpo.handle === 'lafnn509', lienzo = $('#mundo');
const V = $$('#fichas li').map(li => ({ id: li.dataset.v, li, corto: $('strong', li).textContent, titulo: $('a', li).dataset.titulo, foto: $('img', li).getAttribute('src') }));
let vistos = []; try { const a = JSON.parse(localStorage.getItem(CLAVE) || '[]'); if (Array.isArray(a)) vistos = V.filter(v => a.includes(v.id)).map(v => v.id); } catch { }
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(vistos)); } catch { } };
// La lista se ordena con lo que esta persona más ve.
{ const g = gustos(), u = $('#fichas'), o = [...V].sort((a, b) => (g[b.id] || 0) - (g[a.id] || 0)); if (V.some(v => g[v.id])) { o.forEach(v => u.append(v.li)); $('#orden').textContent = 'Primero, los que más ves.'; } }
const contar = () => { $('#cuenta').textContent = `${vistos.length} de ${V.length}`; V.forEach(v => v.li.classList.toggle('prendida', vistos.includes(v.id))); if (vistos.length === V.length) $('#m-texto').textContent = 'Encendiste todas las pantallas. La medalla está al fondo de la bóveda y también aquí.'; };
contar();

const PASO = 7.2, lugares = V.map((v, i) => { const l = i % 2 ? 1 : -1, z = -5 - i * PASO; return { x: l * 6.1, z, g: -l * .82, px: l * 2.3, pz: z + 3.4 }; }), FIN = -5 - V.length * PASO - 6;
async function escena() {
  const { crearMundo, azar, arco, guirnaldas } = await import('./mundo32.js'), z = azar(rosa ? 509 : 27), H = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
  const cajas = [], halos = [], luces = [], carteles = [], caja = (p, s, c, o = {}) => cajas.push({ p, s, c, ...o }), base = (x, q, a, b, d, c, o) => caja([x, b / 2, q], [a, b, d], c, o);
  const OSC = H(rosa ? '#1c0f1a' : '#16201f'), MET = H(rosa ? '#4a3a48' : '#66706e'), AC = H(rosa ? '#ff2f75' : '#ffd21f'), FRIO = rosa ? [.5, .35, 1.3] : [.35, .9, .7], CASA = (rosa ? ['#3a1c33', '#2a1a3a', '#46203a', '#241430'] : ['#1c3a38', '#234a46', '#2c3b3a', '#3b4440']).map(H);
  lugares.forEach((s, i) => { // cada pantalla con marco, pie y su luz
    const c = Math.cos(s.g), n = Math.sin(s.g); V[i].cartel = { p: [s.x + n * .16, 2.75, s.z + c * .16], g: s.g, w: 5, h: 2.81, k: 1.25, pantalla: 1, estatica: 1 }; carteles.push(V[i].cartel);
    caja([s.x, 2.75, s.z], [5.3, 3.1, .22], OSC, { g: s.g }); for (const k of [-1.9, 1.9]) caja([s.x + c * k - n * .1, .65, s.z - n * k - c * .1], [.16, 1.3, .16], MET, { g: s.g }); caja([s.x + n * .02, 4.42, s.z + c * .02], [5.3, .1, .3], AC, { g: s.g, e: 1.6 });
    luces.push({ p: [s.x + n * 2.6, 2.6, s.z + c * 2.6], r: 6, c: [AC[0] * 1.5 + .3, AC[1] * 1.5 + .3, AC[2] * 1.5 + .35] }); halos.push({ p: [s.px, .12, s.pz], r: .9, c: [AC[0] * .5, AC[1] * .5, AC[2] * .5], b: .22 }); });
  const LARGO = Math.ceil(-FIN / 14.4) + 1, arcos = [];
  for (let i = 0; i < LARGO; i++) { const q = 2 - i * 14.4; if (rosa) { arcos.push({ p: [0, 4.6, q - 5], w: 21, h: 11.5, k: i % 2 ? .75 : 1 }); luces.push({ p: [0, 8, q - 5], r: 9, c: i % 2 ? [.6, .4, 1.7] : [1.9, .3, .8] }); }
    else { caja([0, 7.1, q - 5], [21, .7, 3.4], AC, { e: .45 }); for (const x of [-5.5, 0, 5.5]) { caja([x, 6.7, q - 5], [2.6, .08, 1.3], [.86, 1, .95], { e: 3 }); halos.push({ p: [x, 6.5, q - 5], r: 1.6, c: [.4, .5, .46] }); } for (const x of [-10, 10]) base(x, q - 5, .6, 6.8, .6, H('#e4ebe8')); luces.push({ p: [0, 5.6, q - 4], r: 9, c: [1.7, 2, 1.85] }); } }
  carteles.push(...arcos);
  for (const l of [-1, 1]) for (let i = 0; i < V.length + 5; i++) { const a = 6 + z() * 4, h = 5 + z() * z() * 15; base(l * (15.5 + z() * 4), 10 - i * 7.8, a, h, 7.2, CASA[z() * 4 | 0], { t: h > 11 ? 2 : 1, r: z() }); }
  for (let i = 0; i < 16; i++) { const h = 9 + z() * 22; if (Math.abs(-41 + i * 6) > 9) base(-44 + i * 6 + z() * 2, FIN - 26 - z() * 14, 6, h, 7, CASA[z() * 4 | 0], { t: 2, r: z() }); }
  // al fondo, el pedestal de la medalla
  base(0, FIN, 3.4, .5, 3.4, OSC); base(0, FIN, 2.2, 1, 2.2, MET); halos.push({ p: [0, 1.1, FIN], r: 2.6, c: [AC[0] * .5, AC[1] * .5, AC[2] * .5] }); luces.push({ p: [0, 4, FIN + 3], r: 7, c: [AC[0] * 2 + .4, AC[1] * 2 + .4, AC[2] * 2 + .4] });
  const medalla = { p: [0, 0, 0], w: 2.5, h: 2.5, k: 1.5 }, giro = { carteles: [medalla], mov: t => [0, vistos.length === V.length ? 2.7 + Math.sin(t * 1.3) * .08 : -40, FIN, Math.sin(t * .7) * .9] };
  const E = { cajas, halos, luces, carteles, grupos: [giro, ...guirnaldas(Array.from({ length: LARGO }, (_, i) => [[-10, 6, -9 - i * 14.4], [10, 6, -9 - i * 14.4], 19, 1.2, .3]))], lluvia: rosa ? 1100 : 0, umbral: .95, exposicion: 1.12, espejo: [rosa ? 1 : 0, 0], piso: { tipo: 'asfalto', media: 400, reflejo: .75 },
    cielo: rosa ? { arriba: [.018, .008, .035], horizonte: [.12, .03, .09], nube: [.16, .05, .13], niebla: [.055, .015, .045], densidad: .011, ambiente: [.05, .03, .05], ambienteAlto: [.10, .06, .11], luna: [-.45, .5, -.8, .5], cerros: .7, estrellas: .5 } : { arriba: [.006, .020, .026], horizonte: [.035, .10, .105], nube: [.05, .13, .12], niebla: [.022, .058, .060], densidad: .009, ambiente: [.035, .055, .055], ambienteAlto: [.07, .115, .115], luna: [-.45, .5, -.8, .7], cerros: .8, estrellas: .8 } };
  const m = crearMundo(lienzo, E, { calidad: innerWidth < 820 ? .8 : 1 }); if (!m) return null;
  await fuentes(rosa ? 'italic 800 100px "Barlow Condensed"' : '800 100px Unbounded');
  if (rosa) { const a = arco(), b = arco('#7a5bff', '#e8e2ff'); arcos.forEach((x, i) => x.ref.imagen(i % 2 ? b : a)); }
  const d = document.createElement('canvas'), x = d.getContext('2d'); d.width = d.height = 512; x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512); x.strokeStyle = x.fillStyle = rosa ? '#ff6a9b' : '#ffd21f'; x.lineWidth = 26; x.beginPath(); x.arc(256, 256, 225, 0, 7); x.stroke(); x.lineWidth = 6; x.beginPath(); x.arc(256, 256, 192, 0, 7); x.stroke(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = rosa ? 'italic 800 230px "Barlow Condensed"' : '800 170px Unbounded'; x.fillText(cuerpo.medalla, 250, 268); medalla.ref.imagen(d);
  return m;
}

const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, avisar = (t, dura = 3500) => { const a = $('#aviso'); a.textContent = t; a.classList.remove('fuera'); clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.add('fuera'), dura); };
alCargar(async () => {
  const m = await escena(); if (!m) return false;
  const s = { x: 0, z: 5, y: 0, c: 0 }, tecla = new Set(), pal = { x: 0, y: 0 }; let meta = null, paseo = false, frente = -1, visible = true, vivo = true, ant = 0, t = 30, n = 0, suma = 0, cuenta = 0;
  const prender = i => { const v = V[i]; if (!v.puesta) { v.puesta = true; v.cartel.ref.imagen(v.foto); } if (!vistos.includes(v.id)) { vistos.push(v.id); guardar(); contar(); avisar(vistos.length === V.length ? 'Encendiste todo. La medalla está al fondo.' : 'Encendiste ' + v.corto); } };
  const alFrente = i => { if (i === frente) return; frente = i; const f = $('#frente'); f.hidden = i < 0; if (i >= 0) { $('#f-t').textContent = V[i].corto; prender(i); } };
  const dif = a => Math.atan2(Math.sin(a), Math.cos(a)), ir = i => { const l = i < V.length ? lugares[i] : { px: 0, pz: FIN + 6, x: 0, z: FIN }; meta = { i, x: l.px, z: l.pz, y: Math.atan2(l.x - l.px, -(l.z - l.pz)), espera: 0 }; };
  const parar = () => { meta = null; if (paseo) { paseo = false; $('#pasear').setAttribute('aria-pressed', 'false'); $('#pasear').textContent = 'Pasear solo'; } };
  V.forEach((v, i) => { if (vistos.includes(v.id)) { v.puesta = true; v.cartel.ref.imagen(v.foto); } });
  function paso(dt) {
    let f = (tecla.has('w') ? 1 : 0) - (tecla.has('s') ? 1 : 0) - pal.y, r = (tecla.has('d') ? 1 : 0) - (tecla.has('a') ? 1 : 0); s.y += ((tecla.has('e') ? 1 : 0) - (tecla.has('q') ? 1 : 0) + pal.x) * dt * 1.7;
    if (f || r || pal.x) parar();
    if (meta) { const dx = meta.x - s.x, dz = meta.z - s.z, D = Math.hypot(dx, dz), rumbo = D > 2.2 ? Math.atan2(dx, -dz) : meta.y; s.y += dif(rumbo - s.y) * (1 - Math.exp(-dt * 3.2)); s.c += -s.c * dt * 2;
      if (D > .05) { const v = Math.min(D, Math.min(7, 1.2 + D * 1.6) * dt); s.x += dx / D * v; s.z += dz / D * v; } else if (Math.abs(dif(meta.y - s.y)) < .05) { if (!paseo) meta = null; else if ((meta.espera += dt) > 2.4) meta.i >= V.length ? parar() : ir(meta.i + 1); } }
    else { const v = 5.2 * dt / Math.max(1, Math.hypot(f, r)); s.x += (Math.sin(s.y) * f + Math.cos(s.y) * r) * v; s.z += (-Math.cos(s.y) * f + Math.sin(s.y) * r) * v; }
    s.x = Math.max(-4.6, Math.min(4.6, s.x)); s.z = Math.max(FIN + 4, Math.min(8, s.z));
    let c = -1, mejor = 3.1; lugares.forEach((l, i) => { const q = Math.hypot(l.px - s.x, l.pz - s.z); if (q < mejor) { mejor = q; c = i; } }); alFrente(c);
    V.forEach(v => { const k = v.puesta ? 0 : 1, e = v.cartel.ref; e.estatica += (k - e.estatica) * (quieto ? 1 : Math.min(1, dt * 2.6)); if (e.estatica < .01) e.estatica = 0; });
  }
  function pintar(tt) { const c = m.cam, a = quieto ? 0 : Math.sin(tt * 1.1) * .02; c.p = [s.x, 1.75 + a, s.z]; c.m = [s.x + Math.sin(s.y) * 10, 2.35 + s.c * 10, s.z - Math.cos(s.y) * 10]; c.fov = 56; c.ancho = 8.4; m.cuadro(tt); }
  function cuadro(ahora) { if (!vivo) return; requestAnimationFrame(cuadro); if (document.hidden || !visible || $('dialog[open]')) { ant = 0; return; } const dt = ant ? Math.min(.1, (ahora - ant) / 1000) : .016; if (ant && ahora - ant < 14) return; ant = ahora; t += quieto ? 0 : dt; paso(dt); pintar(t); if (++n === 2) raiz.classList.add('vivo');
    if (n > 20) { suma += dt; if (++cuenta === 24) { const q = suma / 24; suma = cuenta = 0; if (q > .03) { if (m.escala > .45) { m.escala = Math.max(.45, m.escala * (q > .06 ? .62 : .82)); n = 12; } else if (q > .095 && !window.__prueba) { vivo = false; raiz.classList.replace('vivo', 'quieto'); } } } } }
  const T = { ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'q', ArrowRight: 'e' };
  lienzo.addEventListener('keydown', e => { const k = T[e.key] || e.key.toLowerCase(); if ('wasdqe'.includes(k) && k.length === 1 && !e.ctrlKey && !e.metaKey) { e.preventDefault(); tecla.add(k); } else if (e.key === 'Enter' && frente >= 0) funcion(V[frente].id, V[frente].titulo); });
  addEventListener('keyup', e => tecla.delete(T[e.key] || e.key.toLowerCase())); addEventListener('blur', () => tecla.clear()); lienzo.addEventListener('blur', () => tecla.clear());
  let dedo = null; lienzo.addEventListener('pointerdown', e => { dedo = { x: e.clientX, y: e.clientY, d: 0 }; lienzo.focus({ preventScroll: true }); lienzo.setPointerCapture(e.pointerId); });
  lienzo.addEventListener('pointermove', e => { if (!dedo) return; const dx = e.clientX - dedo.x, dy = e.clientY - dedo.y; dedo.d += Math.abs(dx) + Math.abs(dy); if (dedo.d > 6) { if (meta) parar(); s.y -= dx * .0052; if (e.pointerType === 'mouse' || document.fullscreenElement) s.c = Math.max(-.35, Math.min(.4, s.c + dy * .003)); } dedo.x = e.clientX; dedo.y = e.clientY; });
  const soltar = e => { if (dedo && e.type === 'pointerup' && dedo.d < 7) { const q = lienzo.getBoundingClientRect(); let c = -1, k = 1e9; lugares.forEach((l, i) => { const p = m.proyectar([l.x, 2.75, l.z]); if (p.w < .5) return; const r = 2.6 / p.w * q.height, D = Math.hypot(p.x - (e.clientX - q.left), p.y - (e.clientY - q.top)); if (D < r && p.w < k) { k = p.w; c = i; } }); if (c >= 0) c === frente ? funcion(V[c].id, V[c].titulo) : ir(c); } dedo = null; }; for (const x of ['pointerup', 'pointercancel']) lienzo.addEventListener(x, soltar);
  const pl = $('#palanca'), bo = $('i', pl), mueve = e => { const q = pl.getBoundingClientRect(), R = q.width / 2; let x = (e.clientX - q.left - R) / R, y = (e.clientY - q.top - R) / R; const l = Math.max(1, Math.hypot(x, y)); pal.x = x / l; pal.y = y / l; if (Math.abs(pal.x) < .15) pal.x = 0; bo.style.transform = `translate(${x / l * 36}px,${y / l * 36}px)`; }; let agarra = false;
  pl.addEventListener('pointerdown', e => { agarra = true; pl.setPointerCapture(e.pointerId); mueve(e); }); pl.addEventListener('pointermove', e => agarra && mueve(e)); for (const x of ['pointerup', 'pointercancel']) pl.addEventListener(x, () => { agarra = false; pal.x = pal.y = 0; bo.style.transform = ''; });
  $('#f-ver').addEventListener('click', () => { if (frente >= 0 && !funcion(V[frente].id, V[frente].titulo)) location.href = 'https://www.youtube.com/watch?v=' + V[frente].id; });
  $('#pasear').addEventListener('click', e => { if (paseo) return parar(); paseo = true; e.currentTarget.setAttribute('aria-pressed', 'true'); e.currentTarget.textContent = 'Detener paseo'; ir(frente >= 0 && frente < V.length - 1 ? frente + 1 : 0); });
  $('#inicio').addEventListener('click', () => { parar(); Object.assign(s, { x: 0, z: 5, y: 0, c: 0 }); });
  const sala = $('#sala'), com = $('#completa'); if (!sala.requestFullscreen) com.hidden = true; else { com.addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : sala.requestFullscreen()).catch(() => avisar('Tu navegador no permite pantalla completa aquí.'))); document.addEventListener('fullscreenchange', () => com.textContent = document.fullscreenElement ? 'Salir' : 'Pantalla completa'); }
  $$('#fichas [data-ir]').forEach(b => b.addEventListener('click', () => { sala.scrollIntoView(); ir(V.findIndex(v => v.id === b.dataset.ir)); lienzo.focus({ preventScroll: true }); }));
  $('#borrar').addEventListener('click', () => { vistos = []; guardar(); contar(); V.forEach(v => v.puesta = false); frente = -1; $('#frente').hidden = true; sala.scrollIntoView(); Object.assign(s, { x: 0, z: 5, y: 0, c: 0 }); });
  new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(sala); lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); vivo = false; raiz.classList.replace('vivo', 'quieto'); });
  if (window.__prueba) window.__prueba({ s, ir, paso, pintar, listo: () => raiz.classList.add('vivo') }); else requestAnimationFrame(cuadro);
  avisar(matchMedia('(pointer: coarse)').matches ? 'Usa la palanca para caminar y arrastra para mirar.' : 'Camina con las flechas o toca una pantalla.', 6000); return true;
});
