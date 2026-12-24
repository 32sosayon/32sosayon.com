// Ruta 509: cada video es un cartel al costado de la carretera y entre uno y otro hay un túnel.
import { azar, neon, arco, guirnaldas } from './mundo32.js';
import { auto } from './auto32.js';
const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
export const PASO = 78;
export function ruta(videos) {
  const z = azar(509), cajas = [], halos = [], luces = [], carteles = [], n = videos.length, fin = -(n + 2.6) * PASO; const caja = (p, s, c, o = {}) => cajas.push({ p, s, c, ...o }), base = (x, y, q, a, b, d, c, o) => caja([x, y + b / 2, q], [a, b, d], c, o);
  const OSC = hex('#23222b'), MET = hex('#5a5866'), PARED = ['#4a2333', '#2b2b4a', '#51303a', '#33304f', '#5b2a2f', '#26324c', '#1f3d42', '#5c4436', '#3d3d46'].map(hex), CO = ['#ff2558', '#6a5cff', '#ff2fa0', '#3f7bff'];
  const paradas = [{ p: [-2.2, 1.75, 20], m: [.4, 3.6, -8], ancho: 13.5 }], arcos = [], pant = [];
  const portal = (q, k, a) => { const c = { p: [0, 5.1, q], w: 20.4, h: 11.1, k, col: a }; carteles.push(c); arcos.push(c); };
  for (let i = 0; i <= 9; i++) portal(-4 - i * 5.2, 1.6 - i * .04, i % 2);
  luces.push({ p: [0, 7, -8], r: 17, c: [2.8, .35, 1.1] }, { p: [0, 7, -34], r: 17, c: [.8, .5, 2.8] });
  videos.forEach((v, i) => { const q = -(i + 1.35) * PASO, l = i % 2 ? -1 : 1, x = l * 11.6; const c = { p: [x, 7.9, q], w: 15.4, h: 8.66, k: 1.7, pantalla: 1, g: -l * .34 }; carteles.push(c); pant.push(c);
    caja([x + l * .1, 7.9, q - .5], [16.2, 9.4, .5], OSC, { g: -l * .34 }); for (const a of [-5, 5]) base(x + a, 0, q - .9 + a * l * .34, .5, 4, .5, MET); for (const a of [-6, -2, 2, 6]) { halos.push({ p: [x + a, 12.9, q + .9 + a * l * .34], r: .8, c: [1.6, 1.3, 1.5] }); }
    luces.push({ p: [x - l * 3, 6.5, q + 6], r: 13, c: [2.2, .9, 1.7] }); paradas.push({ p: [l * -1.4, 2.5, q + 23], m: [l * 7.6, 5.7, q], ancho: 17.5, lado: l });
    if (i < n - 1) { for (let k = 0; k < 6; k++) portal(q - 24 - k * 5.2, 1.35, (i + k) % 2 ? 2 + i % 2 : i % 2); luces.push({ p: [0, 7, q - 36], r: 16, c: i % 2 ? [.7, .6, 2.8] : [2.7, .35, 1.2] }); } });
  // el motel: los juegos
  const qm = -(n + 1.45) * PASO; base(17, 0, qm - 4, 22, 7.4, 12, hex('#5b2740'), { t: 3 }); caja([17, 7.7, qm - 4], [23, .5, 13], OSC); base(5.6, 0, qm - 1, .6, 13, .6, MET); const motel = { p: [9, 12.4, qm - .6], w: 13, h: 4.6, k: 1.6, falla: .5 }, lib = { p: [9, 9.3, qm - .6], w: 7.5, h: 1.9, k: 1.5 }; carteles.push(motel, lib);
  for (let i = 0; i < 7; i++) halos.push({ p: [8 + i * 3, 6.7, qm + 2.6], r: 1.1, c: [1.7, .5, .9] }); luces.push({ p: [12, 6, qm + 6], r: 14, c: [2.8, .6, 1.5] }, { p: [5, 9, qm + 5], r: 11, c: [2.2, .4, 1.2] }); paradas.push({ p: [-3, 2.4, qm + 25], m: [9.2, 6.2, qm], ancho: 20 });
  paradas.push({ p: [-.6, 2.3, qm - 26], m: [0, 5.2, qm - 58], ancho: 24 }); for (let k = 0; k < 14; k++) portal(qm - 50 - k * 5.2, 1.45, k % 4);
  // borde de la ruta
  for (let q = 40; q > fin - 60; q -= 6) { for (const s of [-1, 1]) { caja([s * 8.3, .78, q], [.12, .34, 6], MET); base(s * 8.35, 0, q, .14, .8, .14, MET); } if (q % 24 === 4) for (const s of [-1, 1]) halos.push({ p: [s * 8.2, 1.05, q], r: .28, c: s > 0 ? [1.6, .15, .1] : [1.3, 1.2, .8] }); }
  for (let q = 30; q > fin - 60; q -= 13) for (const s of [-1, 1]) { if (z() < .12) continue; const a = 7 + z() * 11, h = 6 + z() * z() * 38, x = s * (29 + z() * 14); if (s > 0 && Math.abs(q - qm) < 20) continue; const col = PARED[z() * PARED.length | 0], forma = z(), tt = h > 11 ? 2 : 1; base(x, 0, q, a, h, 11, col, { t: tt, r: z() });
    if (h > 14 && forma < .45) { const h2 = 3 + z() * 9; base(x + s * .8, h, q - .5, a * .66, h2, 7.5, col, { t: 2, r: z() }); base(x + s * .8, h + h2, q - .5, .14, 4, .14, MET); halos.push({ p: [x + s * .8, h + h2 + 4, q - .5], r: 1, c: [2.2, .15, .12] }); } else if (forma < .7) { base(x - s * a * .2, h, q + 2, 2.2, 2.4, 2.2, hex('#3b2f3f')); base(x + s * a * .15, h, q - 2, 3, 1.2, 2.6, MET); } else { caja([x, h + .3, q], [a + .6, .6, 11.6], OSC); if (forma > .85) caja([x, h + .05, q], [a + .7, .1, 11.7], z() < .5 ? [1, .12, .4] : [.35, .3, 1], { e: 1.7 }); }
    if (forma > .5) base(x - s * (a / 2 + 1.4), 0, q + 1, 3, 3.6, 8, PARED[z() * PARED.length | 0], { t: 3, r: z() }); if (z() < .3) caja([x - s * (a / 2 + .1), 3 + z() * h * .5, q + z() * 4], [.16, 1.2 + z() * 4, .22], z() < .5 ? [1, .1, .35] : [.3, .3, 1], { e: 2.2 }); }
  for (let q = 10; q > fin; q -= 39) for (const s of [-1, 1]) { base(s * 9.6, 0, q, .16, 8.4, .16, MET); caja([s * 8.7, 8.4, q], [2, .12, .2], MET); halos.push({ p: [s * 7.9, 8.2, q], r: 2, c: [1.1, .8, 1.3] }); }
  const letr = ['BAR', 'HOTEL', '24 HORAS', 'BILLAR', 'CLUB'].map((t, i) => ({ t, i, usos: [] })); for (let i = 0; i < 12; i++) { const l = i % 2 ? 1 : -1, e = letr[i % 5], c = { p: [l * (16 + z() * 3), 5.6 + z() * 4, -(i * .86 + .55) * PASO], w: 5.4 + e.t.length * .5, h: 2.9, k: 1.25, g: -l * .5 }; if (Math.abs(c.p[2] - qm) < 45 || videos.some((v, k) => (k % 2 ? -1 : 1) === l && Math.abs(c.p[2] + (k + 1.35) * PASO) < 16)) continue; carteles.push(c); e.usos.push(c); }
  // el auto: cuña baja, cabina oscura y barra de luz roja
  const coche = { ...auto({ color: hex('#7d1238'), aleron: true, noche: true, llanta: [.5, .46, .52] }), halos: [{ p: [-.82, .68, 2.4], r: .85, c: [2.2, .12, .16] }, { p: [.82, .68, 2.4], r: .85, c: [2.2, .12, .16] }, { p: [0, .7, 2.4], r: 1.1, c: [.7, .03, .06] }], luces: [{ p: [0, .8, 4], r: 5, c: [2, .12, .2] }, { p: [0, 1.4, -8], r: 11, c: [1.5, 1.35, 1.3] }] };
  const E = { cajas, halos, luces, carteles, grupos: [coche, ...guirnaldas(Array.from({ length: Math.ceil((10 - fin) / 39) }, (_, i) => [[-7.9, 8.1, 10 - i * 39], [7.9, 8.1, 10 - i * 39], 15, 1.7, .75]))], lluvia: 1500, colorLluvia: [.12, .10, .15], espejo: [1, 0], exposicion: 1.2, umbral: .8, piso: { tipo: 'asfalto', media: 7.4 }, avance: 0, vivo: 0,
    cielo: { arriba: [.012, .009, .032], horizonte: [.105, .028, .075], nube: [.15, .035, .10], niebla: [.060, .016, .046], densidad: .0068, ambiente: [.042, .028, .052], ambienteAlto: [.085, .062, .115], luna: [.3, .4, -.8, 0], cerros: 0, estrellas: 0 } };
  coche.cajas.push({ p: [0, .1, 0], s: [1.5, .03, 3.6], c: [1, .08, .4], e: 1.1 });
  // en el motel el auto se estaciona adelante, lejos de los textos
  const mz = (a, b) => a + (b - a) * E.motel; coche.mov = t => [mz(2.05 + Math.sin(t * .5) * .1, 5.2), 0, mz(E.auto - 11.5 + Math.sin(t * .33) * .5, qm + 5.4), mz(0, -.62)];
  E.auto = 20; E.motel = 0; E.pant = pant; E.paradas = paradas;
  E.rotulos = () => { letr.forEach(e => { if (!e.usos.length) return; const im = neon(e.t, { fuente: 'italic 800 170px "Barlow Condensed"', color: CO[e.i % 4], centro: '#fff0f6', grosor: 6 }); e.usos.forEach(c => { c.ref.w = im.width / im.height * c.h; c.ref.imagen(im); }); }); const A = CO.map(c => arco(c, '#ffc4d6')); arcos.forEach(a => a.ref.imagen(A[a.col])); motel.ref.imagen(neon('MOTEL', { fuente: 'italic 800 210px "Barlow Condensed"', color: '#ff2f75', centro: '#ffe6ef', grosor: 7 })); lib.ref.imagen(neon('3 JUEGOS', { fuente: 'italic 800 190px "Barlow Condensed"', color: '#6a7bff', centro: '#e9ecff', grosor: 6 })); };
  return E;
}
