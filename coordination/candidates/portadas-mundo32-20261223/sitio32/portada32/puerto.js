// El Puerto 32: cada lugar de la escena es una sección de la portada.
import { azar, neon, arco, guirnaldas } from './mundo32.js';
const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const FU = '"New Rocker",Georgia,serif';

export const paradas = [
  { p: [6, 9, 118], m: [4, 23, -20], ancho: 122 },
  { p: [-62, 8, 66], m: [-66, 11.5, 0], ancho: 46, arco: [6, 22] },
  { p: [62, 10, 62], m: [62, 16.5, -12], ancho: 47, arco: [7, 34] },
  { p: [122, 6, 34], m: [124, 7.5, -8], ancho: 30, arco: [3, 14] },
  { p: [-104, 15, 108], m: [-138, 19, 46], ancho: 46, arco: [16, 70] },
  { p: [214, 8, 52], m: [221, 10, -8], ancho: 66, arco: [16, 60] },
];
// Dónde se ancla cada nombre en la vista inicial.
export const anclas = { jugar: [-66, 23, 2], videos: [62, 32, -10], crear: [124, 17, -8], pulso: [-138, 47, 46] };

export function puerto() {
  const z = azar(32), cajas = [], halos = [], luces = [], carteles = [], haces = [], el = a => a[z() * a.length | 0];
  const caja = (p, s, c, o = {}) => cajas.push({ p, s, c, ...o });
  const base = (x, y, zz, sx, sy, sz, c, o) => caja([x, y + sy / 2, zz], [sx, sy, sz], c, o);
  const cerro = (x, zz) => { const d = Math.max(0, -zz - 34); return Math.max(0, (d * .40) * (.78 + .22 * Math.sin(x * .017 + 1.2) + .12 * Math.sin(x * .05)) - 1); };
  const CASA = ['#a8503c', '#c78a3a', '#3f7c84', '#a94f69', '#d7c3a1', '#5a6ea3', '#7f9a5b', '#c9684a', '#8b3f4f', '#e0d6c8'].map(hex), OSC = hex('#3a3f4a'), HOR = hex('#7d7a76'), MET = hex('#59606c');
  // muelle
  base(20, -3, -16, 520, 5, 32, hex('#54525a')); base(20, 2, -1.2, 520, .5, 1.4, hex('#8a8378'));
  for (let x = -230; x < 275; x += 13) { base(x, 2, -2.6, .22, 7.4, .22, OSC); caja([x, 9.2, -1.9], [.3, .16, 1.6], OSC); halos.push({ p: [x, 9, -1.3], r: 2.3, c: [1.5, .82, .36] }); if (Math.abs(x) % 39 < 13) luces.push({ p: [x, 8.6, -1], r: 9, c: [2.2, 1.2, .52] }); }
  // cerros con casas
  for (let zz = -38; zz > -205; zz -= 8.2) for (let x = -225; x < 275; x += 7.6) {
    const px = x + (z() - .5) * 3, pz = zz + (z() - .5) * 3, h = cerro(px, pz); if (Math.abs(px - 26 + (pz + 40) * .0) < 4.4) continue; if (z() < .07) continue;
    const a = 5 + z() * 3.4, alt = (z() < .05 ? 9 + z() * 5 : 3.6 + z() * 3), c = el(CASA), k = .75 + z() * .5;
    base(px, h - 7, pz, 8.4, 7.2, 9.4, hex('#4b433c')); base(px, h, pz, a, alt, 5.4 + z() * 2, c.map(v => v * k), { t: 1, r: z() }); if (z() < .6) base(px, h + alt, pz, a + .5, .35, 6.6, HOR.map(v => v * .5));
    if (z() < .1) halos.push({ p: [px + a * .6, h + 5, pz + 5], r: 1.5, c: [1.1, .62, .25] });
  }
  // edificios del plano
  for (const [x, w, h, d] of [[-30, 13, 34, 11], [-15, 9, 24, 10], [10, 10, 20, 10], [40, 11, 27, 11], [94, 12, 38, 12], [108, 10, 25, 10], [150, 14, 30, 12], [170, 10, 42, 10], [-100, 13, 29, 12], [-118, 10, 21, 11], [-150, 14, 36, 12]]) { base(x, 2, -40, w, h, d, el(CASA).map(v => v * .3 + .03), { t: 2 }); base(x, 2 + h, -40, w * .4, 2.4, 4, OSC); halos.push({ p: [x, h + 6, -40], r: 1.5, c: [1.8, .1, .08], b: .28 }); base(x, 2, -40, w + .8, 3.6, d + .8, hex('#6b5a4a'), { t: 3 }); }
  // ascensor
  for (let i = 0; i < 20; i++) { const q = -36 - i * 7; caja([26, cerro(26, q) + .4, q], [4.6, .5, 7.4], HOR); for (const s of [-2.5, 2.5]) halos.push({ p: [26 + s, cerro(26, q) + 2, q], r: .95, c: [1.3, .95, .5] }); }
  // letrero grande sobre su andamio
  for (const x of [-32, -19, -6.5, 6.5, 19, 32]) { base(x + 4, 2, -8, .5, 21, .5, OSC); caja([x + 4, 12, -10], [.35, 20, .35], OSC); } for (const y of [8, 15, 22.5]) caja([4, y, -8], [66, .3, .3], OSC);
  const letrero = { p: [4, 30.5, -7.6], w: 74, h: 17, k: 1.55, falla: .35 }; carteles.push(letrero);
  luces.push({ p: [-14, 21, 2], r: 22, c: [1.7, .36, .3] }, { p: [24, 21, 2], r: 22, c: [1.7, .36, .3] });
  // JUGAR: escenario sobre el agua
  const ex = -66; base(ex, -2, 6, 50, 4.4, 20, hex('#2b2a30')); base(ex, 2.4, 2, 32, 1.5, 12, hex('#17171c'));
  for (const x of [-17, 17]) { base(ex + x, 2, -2, 1.1, 19, 1.1, MET); base(ex + x, 2, 7, 1.1, 19, 1.1, MET); } for (const q of [-2, 7]) caja([ex, 20.6, q], [36, 1.1, 1.1], MET); for (const x of [-17, 17]) caja([ex + x, 20.6, 2.5], [1, 1, 9], MET);
  const pantJuego = { p: [ex, 12, -2.9], w: 25, h: 14, k: 1.75, pantalla: 1 }; carteles.push(pantJuego); caja([ex, 12, -3.3], [26, 15, .5], OSC);
  for (const x of [-15.2, 15.2]) for (let i = 0; i < 5; i++) caja([ex + x, 9 + i * 1.7, 3], [2.4, 1.55, 1.7], hex('#141418'));
  for (let i = 0; i < 9; i++) { const x = ex - 14 + i * 3.5, c = [[1.5, .3, .9], [.2, .95, 1.5], [1.6, .75, .3]][i % 3]; caja([x, 19.7, 7], [.7, .8, .7], OSC); halos.push({ p: [x, 19.3, 7.3], r: 1.7, c: c.map(v => v * 1.5) }); haces.push({ p: [x, 19.3, 7.2], w0: .16, d: [(i - 4) * .5, -17, 4], w1: 2.7, c: c.map(v => v * .30), m: 1 + i }); }
  luces.push({ p: [ex - 8, 9, 6], r: 12, c: [2.6, .5, 1.7] }, { p: [ex + 8, 9, 6], r: 12, c: [.4, 1.7, 2.6] });
  for (let i = 0; i < 150; i++) { const x = ex + (z() - .5) * 44, q = 9.6 + z() * 5.6, h = 1.05 + z() * .22, c = el(CASA).map(v => v * .35); caja([x, 2.4 + h / 2, q], [.46, h, .3], c, { t: 9 }); caja([x, 2.55 + h + .12, q], [.24, .28, .26], hex('#7b5542').map(v => v * .7), { t: 9, r: cajas[cajas.length - 1].r ?? ((cajas.length - 1) * .618 % 1) }); }
  // VIDEOS: autocine en la fachada
  const vx = 62; base(vx, 2, -18, 40, 25, 10, hex('#5b3038'), { t: 0 }); base(vx, 27, -18, 41, .8, 11, HOR.map(v => v * .5)); caja([vx, 17.4, -12.8], [31.4, 18, .5], hex('#0d0d11'));
  const pantVideo = { p: [vx, 17.4, -12.4], w: 30, h: 16.9, k: 1.9, pantalla: 1 }; carteles.push(pantVideo); luces.push({ p: [vx, 15, -4], r: 17, c: [1.7, 1.25, 1.0] });
  caja([vx, 6.4, -11.5], [33, 1.3, 4], hex('#8d2f3b')); for (let i = 0; i < 27; i++) halos.push({ p: [vx - 16.2 + i * 1.25, 5.7, -9.4], r: .62, c: [1.7, 1.05, .45], b: i % 3 ? 0 : 1.1 }); base(vx, 2, -13.2, 26, 3.7, 1, hex('#8a5a3a'), { t: 3 });
  const afiches = []; [-24.5, 24.5].forEach(s => [0, 1, 2].forEach(i => { const c = { p: [vx + s, 9.2 + i * 6.4, -10.8], w: 9.2, h: 5.2, k: 1.25, pantalla: 1, g: s < 0 ? .3 : -.3 }; carteles.push(c); afiches.push(c); caja([vx + s * 1.012, 9.2 + i * 6.4, -11.2], [9.8, 5.7, .4], OSC, { g: s < 0 ? .3 : -.3 }); })); for (const s of [-24.5, 24.5]) base(vx + s, 2, -11.8, .8, 24, .8, OSC);
  for (let i = 0; i < 7; i++) auto(vx - 18 + i * 6, 2.5, -5.4 + (i % 2) * .4, el(CASA), Math.PI, 0);
  function auto(x, y, q, c, g, luzD) { const s = Math.sin(g), k = Math.cos(g), en = (a, b, d) => [x + k * a + s * d, y + b, q - s * a + k * d]; caja(en(0, .62, 0), [1.85, .62, 4.3], c.map(v => v * .7), { g }); caja(en(0, 1.18, -.2), [1.75, .6, 2.8], hex('#15181f'), { g, t: 5 }); for (const a of [-.65, .65]) { halos.push({ p: en(a, .7, -2.2), r: .5, c: [1.8, .1, .08] }); if (luzD) halos.push({ p: en(a, .7, 2.25), r: .9, c: [1.7, 1.5, 1.2] }); } }
  // CREAR: taller abierto
  const tx = 124; base(tx, 2, -15, 24, 11, 14, hex('#3f7c84').map(v => v * .8), { t: 0 }); caja([tx, 13.4, -15], [25, .7, 15], MET); const dentro = { p: [tx, 6.6, -7.8], w: 17, h: 8.2, k: 1.5, pantalla: 1 }; carteles.push(dentro); for (let i = 0; i < 6; i++) caja([tx - 8.5 + i * 3.4, 6.6, -7.65], [.18, 8.2, .2], OSC); for (const y of [2.6, 6.6, 10.6]) caja([tx, y, -7.65], [17.2, .2, .2], OSC);
 
  const lTaller = { p: [tx, 15.6, -7.7], w: 13, h: 3.4, k: 1.7 }; carteles.push(lTaller); luces.push({ p: [tx, 6, -2], r: 12, c: [3, 1.75, .8] }); for (let i = 0; i < 11; i++) halos.push({ p: [tx - 12 + i * 2.4, 12.4 - Math.sin(i / 10 * Math.PI) * 1.4, -7], r: .75, c: [1.5, .9, .4] });
  // contenedores y grúas
  for (let i = 0; i < 46; i++) { const x = 146 + z() * 38, q = -10 - (i % 3) * 3; const n = z() * 4 | 0; caja([Math.round(x / 6.4) * 6.4, 3.3 + n * 2.6, q], [6.1, 2.5, 2.5], el(CASA).map(v => v * .8), { t: 0 }); }
  for (const x of [-186, 166]) { for (const a of [-7, 7]) for (const q of [-3, -17]) base(x + a, 2, q, .9, 30, .9, hex('#a83a2a')); caja([x, 32, -8], [15.6, 1.4, 1.2], hex('#a83a2a')); caja([x, 33.4, 6], [1.4, 1.6, 58], hex('#a83a2a')); base(x, 34, -10, 1, 13, 1, hex('#a83a2a')); caja([x, 31, 14], [2.4, 2, 3], hex('#cfc7b8')); halos.push({ p: [x, 47.6, -10], r: 2, c: [2, .12, .1], b: .4 }, { p: [x, 33.6, 35], r: 1.7, c: [2, .12, .1], b: .4 }, { p: [x, 29.6, 14], r: 2, c: [1.4, 1.3, 1.1] }); }
  // PULSO: el faro
  const fx = -138, fz = 46; for (let i = 0; i < 26; i++) { const a = z() * 6.28, r = z() * 9; caja([fx + Math.cos(a) * r, -.6 + z() * 1.6, fz + Math.sin(a) * r], [3 + z() * 4, 3.4, 3 + z() * 4], hex('#4a4744'), { g: z() * 3 }); } base(fx, 2, fz, 9, 1.6, 9, HOR);
  for (let i = 0; i < 9; i++) { const w = 6.2 - i * .3; for (const g of [0, Math.PI / 4]) caja([fx, 5.3 + i * 3.4, fz], [w * .92, 3.4, w * .92], i % 2 ? hex('#c23b3b') : hex('#e9e2d6'), { g }); } base(fx, 33.6, fz, 6.4, .6, 6.4, OSC); for (const g of [0, Math.PI / 4]) { caja([fx, 36, fz], [2.9, 4, 2.9], [1, .83, .5], { e: 1.7, g }); caja([fx, 38.6, fz], [4.2, 1.2, 4.2], hex('#8f2b2b'), { g }); } for (const [y, q] of [[8, 1], [17, 1], [26, 1]]) caja([fx + .4, y, fz + 2.85 - y * .02], [1, 1.5, .5], [1, .65, .3], { e: 1.3 });
  halos.push({ p: [fx, 36, fz], r: 10, c: [1.8, 1.3, .7] }); haces.push({ p: [fx, 36, fz], w0: .8, d: [0, -3, 150], w1: 13, c: [.95, .75, .45], m: 99 }); haces.push({ p: [fx, 36, fz], w0: .8, d: [0, -3, -150], w1: 13, c: [.95, .75, .45], m: 99 }); luces.push({ p: [fx + 9, 22, fz + 14], r: 17, c: [1.2, .95, .7] });
  // VECINOS: la bencinera 27 y el arco 509
  const g7 = 205; base(g7, 2, -8, 26, .4, 15, hex('#6a6a68')); for (const x of [-9, 9]) base(g7 + x, 2, -8, .7, 7, .7, hex('#e8ecec')); caja([g7, 9.6, -8], [27, 1.7, 14], hex('#f0c400'), { e: .55 }); caja([g7, 8.7, -8], [26.4, .15, 13.4], [.93, 1, .97], { e: 1.25 }); for (const x of [-5, 0, 5]) { base(g7 + x, 2.4, -7, 1.2, 2.5, .8, hex('#e6e9ea')); caja([g7 + x, 4.2, -6.5], [.8, .5, .1], [.6, 1, .85], { e: 1 }); } base(g7, 2, -17, 24, 6, 5, hex('#dfe6e2'), { t: 3 }); auto(g7 + 7.6, 2.4, -4.6, hex('#d8dde0'), 1.3, 1);
  const l27 = { p: [g7, 13.7, -1.6], w: 13, h: 6, k: 1.7 }; carteles.push(l27); luces.push({ p: [g7, 7.6, -6], r: 11, c: [2.3, 2.6, 2.3] });
  const a5 = 240, arcos = []; for (let k = 0; k < 6; k++) { const c = { p: [a5, 7, -2.6 - k * 4.4], w: 21, h: 11.5, k: 2.3 - k * .25 }; carteles.push(c); arcos.push(c); }
  base(a5, 1.9, -12, 14, .6, 26, hex('#26242c')); const l509 = { p: [a5, 16, -2.6], w: 12, h: 5, k: 1.7 }; carteles.push(l509); luces.push({ p: [a5, 7, -4], r: 12, c: [2.8, .5, 1.3] }); auto(a5 + 2.4, 2.4, -2, hex('#7a1f3a'), Math.PI, 0);
  // vehículos y barcos
  const coche = (dir, fase, c) => ({ cajas: [{ p: [0, .7, 0], s: [4.3, .7, 1.8], c }, { p: [-.2, 1.25, 0], s: [2.2, .55, 1.6], c: hex('#15181f') }], halos: [{ p: [2.2 * dir, .75, .6], r: 1.1, c: [1.9, 1.7, 1.3] }, { p: [-2.2 * dir, .75, .6], r: .8, c: [1.8, .1, .08] }], mov: t => [((t * 11 * dir + fase) % 480 + 480) % 480 - 215, 2.5, dir > 0 ? -24.6 : -28.2, 0] });
  const grupos = []; for (let i = 0; i < 9; i++) grupos.push(coche(i % 2 ? 1 : -1, i * 57 + z() * 20, el(CASA)));
  grupos.push(...guirnaldas(Array.from({ length: 38 }, (_, i) => [[-230 + i * 13, 10.6, -1.2], [-217 + i * 13, 10.6, -1.2], 9, 1.6, 1.05])));
  const barco = (x, q, e, vel, c) => ({ cajas: [{ p: [0, .5 * e, 0], s: [9 * e, 1.7 * e, 3 * e], c }, { p: [-1.6 * e, 2.2 * e, 0], s: [3.4 * e, 2 * e, 2.2 * e], c: hex('#e9e2d6'), t: 3 }, { p: [2 * e, 3 * e, 0], s: [.16 * e, 5 * e, .16 * e], c: OSC }], halos: [{ p: [2 * e, 5.7 * e, 0], r: 1.6 * e, c: [1.6, 1.4, 1] }, { p: [4.4 * e, 1.8 * e, 0], r: 1.1 * e, c: [.1, 1.5, .5] }, { p: [-4.4 * e, 1.8 * e, 0], r: 1.1 * e, c: [1.7, .1, .1] }], mov: t => [x + Math.sin(t * vel) * 22, Math.sin(t * .9 + x) * .16 - .1, q, Math.sin(t * .5 + x) * .03] });
  grupos.push(barco(-14, 34, 1, .05, hex('#c98a2f')), barco(34, 24, .8, .06, hex('#3f7c84')), barco(-34, 52, .7, .045, hex('#a94f69')), barco(96, 40, 1.1, .04, hex('#8b3f4f')));
  grupos.push({ cajas: [{ p: [0, 1.6, 0], s: [3.4, 2.7, 4], c: hex('#d8a03a'), t: 3 }], halos: [{ p: [0, 1.6, 2.4], r: 2.4, c: [1.4, .9, .4] }], mov: t => { const k = .5 - .5 * Math.cos(t * .13), q = -40 - k * 118; return [26, cerro(26, q) + .4, q, 0]; } });

  const arcoA = arco('#ff2558', '#ffe3ee'), arcoB = arco('#5a5bff', '#e6e6ff');
  const E = { cajas, halos, haces, luces, carteles, grupos, exposicion: 1.18, umbral: .85, piso: { tipo: 'agua', color: [.010, .020, .036] },
    cielo: { arriba: [.012, .018, .055], horizonte: [.17, .075, .125], nube: [.20, .085, .10], niebla: [.105, .055, .095], densidad: .0021, ambiente: [.05, .045, .075], ambienteAlto: [.115, .12, .20], luna: [.42, .34, -.84, 1], cerros: 1, estrellas: 1 } };
  E.rotulos = () => { arcos.forEach((a, i) => a.ref.imagen(i % 2 ? arcoB : arcoA)); dentro.ref.imagen(interior()); letrero.ref.imagen(neon('32SOSAYON', { fuente: `176px ${FU}`, color: '#ff4a3d', centro: '#ffe9c9', relleno: '#ff7a4a', grosor: 4, alto: 232 })); lTaller.ref.imagen(neon('Taller', { fuente: `170px ${FU}`, color: '#ffa63d', centro: '#fff2d8' })); l27.ref.imagen(neon('27', { fuente: '800 210px system-ui', color: '#ffd21f', centro: '#fffbe0', grosor: 9 })); l509.ref.imagen(neon('509', { fuente: 'italic 800 190px system-ui', color: '#ff2f75', centro: '#ffe3ee', grosor: 8 })); };
  E.pantallas = { juego: pantJuego, video: pantVideo, afiches };
  return E;
}

// Interior del taller: mesa, afiches y lámparas dibujados una sola vez.
function interior() {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1024; c.height = 494; let g = x.createLinearGradient(0, 0, 0, 494); g.addColorStop(0, '#6b3d22'); g.addColorStop(.75, '#b56f38'); g.addColorStop(1, '#5d3520'); x.fillStyle = g; x.fillRect(0, 0, 1024, 494);
  const afiche = (a, b, w, h, c1, c2, t) => { g = x.createLinearGradient(a, b, a, b + h); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = '#1b1210'; x.fillRect(a - 6, b - 6, w + 12, h + 12); x.fillStyle = g; x.fillRect(a, b, w, h); x.fillStyle = '#ffd9a0'; x.beginPath(); x.arc(a + w * .68, b + h * .38, h * .2, 0, 7); x.fill(); x.fillStyle = '#fff4e2'; x.font = `${h * .2}px ${FU}`; x.fillText(t, a + w * .08, b + h * .86); };
  afiche(90, 92, 230, 130, '#3b1f5c', '#c2435f', 'Costa 32'); afiche(400, 70, 270, 152, '#0f3550', '#d9663a', 'Noche'); afiche(750, 96, 190, 118, '#1d4c46', '#cfa23c', 'Guion');
  x.fillStyle = '#1f120c'; x.fillRect(40, 330, 944, 24); for (const a of [70, 330, 660, 930]) x.fillRect(a, 350, 18, 144); x.fillStyle = '#0d1420'; x.fillRect(420, 226, 200, 98); g = x.createLinearGradient(430, 0, 610, 0); g.addColorStop(0, '#53d7e8'); g.addColorStop(1, '#7a5cff'); x.fillStyle = g; x.fillRect(430, 234, 180, 82); x.fillStyle = '#1f120c'; x.fillRect(505, 322, 30, 12);
  const gente = (a, h) => { x.fillStyle = '#160c0a'; x.beginPath(); x.arc(a, 494 - h, 26, 0, 7); x.fill(); x.beginPath(); x.roundRect(a - 42, 494 - h + 26, 84, h, 28); x.fill(); }; gente(470, 214); gente(760, 226);
  for (const a of [210, 535, 850]) { g = x.createRadialGradient(a, 30, 4, a, 60, 260); g.addColorStop(0, 'rgba(255,226,160,.95)'); g.addColorStop(.08, 'rgba(255,200,120,.45)'); g.addColorStop(1, 'rgba(255,170,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 1024, 494); } return c;
}
