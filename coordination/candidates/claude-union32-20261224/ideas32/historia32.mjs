// historia32.mjs · La historia de cada juego, un recuerdo por canción o video. Se vive caminando: cada recuerdo es una postal
// que brilla en la calle; al tomarla aparecen siluetas de luz y una voz cuenta el capítulo. Nada se escribe sobre la pantalla:
// el texto queda en el teléfono. Es ficción inspirada en los títulos y las portadas; no cita letras ni cuenta la vida real de nadie.
import { azar32 } from './ideas32.mjs'
// [título, id del video o null, escena, texto, imagen opcional para la postal: ruta desde juego/]
export const HISTORIA32 = {
  27: { n: 'Las 03:27', quien: 'Un chico hace el turno de noche en la bencinera. El reloj se quedó pegado en las 03:27.', fin: 'El reloj marcó 03:28. Llegó la mañana, y la radio siguió sola con su voz.', cap: [
    ['LO K SIENTE', 'rrcv00mMTlc', 'solo', 'La bencinera está vacía y la radio pide una voz. Él agarra el micrófono por aburrimiento. Dice una sola frase, y al otro lado de la ciudad alguien sube el volumen.'],
    ['rubiapeli', 'KAoPNMaJowE', 'pareja', 'Ella llega por un café y se queda por la radio. Tiene el pelo claro y una risa que apaga los motores. No deja su nombre, solo una canción pedida.'],
    ['9kbrona', 'b88Md27c_Zg', 'grupo', 'Tres desconocidos miran demasiado la caja. Él no corre. Sube la música, prende todas las luces, y son ellos los que se van caminando rápido.'],
    ['PELOXO', 'cAyEMwBxXKE', 'solo', 'Esa noche se mira en el vidrio del surtidor y casi no se reconoce. Despeinado, sin dormir, contento. Decide que así va a salir en la foto.'],
    ['Loko ma', 'V6EoCOzdzpQ', 'grupo', 'Se corre la voz. Llegan diez, después treinta, y bailan entre los autos. Nadie compró entrada. Nadie quiere que termine.'],
    ['XAMBIE', 'XzELbjPYtyo', 'telefono', 'Un mensaje de un número viejo: “cambiaste”. Lo lee tres veces. Contesta con la verdad: sigue siendo el mismo, pero ahora se escucha.'],
    ['elite', '6mInL0mc1wU', 'solo', 'Le ofrecen un escenario grande con una condición: dejar atrás la bencinera. Él mira el techo que gotea y dice que el escenario puede venir para acá.'],
    ['monrrial', 'Ojhx0FXB4tE', 'pareja', 'Ella vuelve. Trae dos pasajes a una ciudad con nieve y un nombre, por fin. Él guarda uno en el bolsillo. No dice que sí. Tampoco que no.'],
    ['KARRO', 'gz2aaO_aH34', 'auto', 'Queda medio estanque y una calle recta. Dejan la radio encendida, con el micrófono abierto, y parten. El reloj, detrás de ellos, por fin se mueve.']] },
  509: { n: 'Kilómetro 509', quien: 'Un auto bajo la lluvia, una ruta que no termina y alguien que no contesta.', fin: 'Dejó de llover en el kilómetro 509. Había otro auto esperando, con las luces encendidas.', cap: [
    ['Una 23', '6rE374t4N7A', 'auto', 'Sale a las once de la noche, sin mapa. En el asiento de al lado va una chaqueta que no es suya. Promete parar en el próximo pueblo. No para.'],
    ['Como esa Vez', 'iKqxeh79DGM', 'pareja', 'La lluvia suena igual que esa vez, cuando se quedaron conversando bajo un techo de lata hasta que amaneció. Baja la ventana para escucharla mejor.'],
    ['Pensandote', 'UJWhZvGrWWs', 'telefono', 'Escribe un mensaje y lo borra. Lo escribe de nuevo y lo borra otra vez. El teléfono se apaga con la frase a la mitad.'],
    ['Diablo Ma', 'O-vhmHMKsgY', 'grupo', 'En una bencinera roja le ofrecen un atajo. Los que sonríen demasiado no se mojan con la lluvia. Él da las gracias y sigue por el camino largo.'],
    ['Glock', 'JWoAlVIVl_g', 'solo', 'Encuentra en la guantera algo que le dejaron para defenderse. Lo mira un rato. Lo tira al río desde el puente, y el auto se siente más liviano.'],
    ['Como yo ati Te daba', 'lRsYx3mymGE', 'pareja', 'Recuerda todo lo que dio: la última papa, el lado seco del paraguas, las canciones sin terminar. Descubre que no lo quiere de vuelta. Quiere darlo otra vez.'],
    ['Cuando tú y yo', '1BlKIydpZ3g', 'pareja', 'En un callejón de neón hay un dibujo de los dos, medio borrado por el agua. Alguien lo repasó hace poco. La pintura todavía mancha los dedos.'],
    ['Hagámoslo otra vez', 'W-3TfOp4sGk', 'telefono', 'Desde el motel de la ruta llama por fin. Suena cinco veces. Una voz contesta: “¿empezamos de nuevo?”. Afuera, todas las luces rojas pasan a azul.'],
    ['Bajo la lluvia', 'DiFFSb80etE', 'auto', 'No se dieron una dirección, se dieron un número. Kilómetro 509. Llega empapado, apaga el motor, y por primera vez en toda la noche no pone música.']] },
  32: { n: 'La señal', quien: 'En el puerto se escuchan dos canciones a la vez: una viene de una bencinera y la otra de una ruta con lluvia.', fin: 'Las tres señales quedaron en una sola. Desde esa noche, cualquiera puede cruzar de un barrio al otro.', cap: [
    ['A ti yo te pienso', null, 'telefono', 'Frente al agua, un viejo parlante capta dos voces que nunca se han conocido. Una dice que son las 03:27. La otra, que falta poco para el kilómetro 509.'],
    ['Solo en la azotea', null, 'solo', 'Sube a la azotea con una antena hecha de fierros. Desde arriba la ciudad parece una mesa de sonido: cada ventana es una perilla encendida.'],
    ['La bencinera', null, 'solo', 'Contesta la primera voz. Es un chico con un micrófono abierto y un reloj pegado. Pregunta si allá también es de noche. En todas partes es de noche.'],
    ['Cruce nocturno', null, 'grupo', 'En el paso de cebra se cruzan tres personas que tararean lo mismo sin conocerse. Él entiende que la señal ya no está en la radio. Está en la gente.'],
    ['La ruta', null, 'auto', 'Contesta la segunda voz, con lluvia de fondo. Viene manejando hace horas. Le dice que siga la luz del puerto, que se ve desde lejos.'],
    ['Un portal se abre', null, 'grupo', 'Junta las dos voces en un mismo compás y el aire se dobla. Al otro lado se ven un techo que gotea y un auto empapado. Alguien estira la mano.']] }
}
const COLOR = { 32: 0x7ea6ff, 27: 0xd8ff5a, 509: 0xff8fb4 }
const PINTA = { solo: [['p', 256, 1, 0]], telefono: [['p', 256, 1, 1]], pareja: [['p', 178, 1, 0, 1.15], ['p', 334, .93, 0, -1.15]], grupo: [['p', 112, .94, 0, .6], ['p', 402, .92, 0, -.6], ['p', 256, 1.03, 0]], auto: [['c'], ['p', 430, .97, 0, -.35]] }
export function crearHistoria32({ T, S, R, J, C, NUM, cosas, red, nota, guarda, halo, paga, sonido, LIV32 }) {
  const H = HISTORIA32[NUM], N = H.cap.length, G = new T.Group(); G.name = 'historia32'; S.add(G)
  const est = Object.assign({ n: 0, voz: true }, guarda.lee('historia32', null)); est.n = Math.min(N, Math.max(0, est.n | 0)); const col = new T.Color(COLOR[NUM])
  const suma = o => Object.assign(o, { transparent: true, depthWrite: false, blending: T.AdditiveBlending })
  // ---- postal que flota: una foto chica con borde, dibujada aquí
  const cp = document.createElement('canvas'); cp.width = 256; cp.height = 320; const tp = new T.CanvasTexture(cp); tp.colorSpace = T.SRGBColorSpace; tp.anisotropy = 4
  const postal = new T.Mesh(new T.PlaneGeometry(.34, .425), new T.MeshBasicMaterial({ map: tp, color: 0x8f8f8f, side: T.DoubleSide })), brillo = new T.Sprite(new T.SpriteMaterial(suma({ map: halo, color: col, opacity: .2 }))); brillo.scale.setScalar(1.1)
  // rayo fino hacia arriba, para encontrarla desde lejos
  const cr = document.createElement('canvas'); cr.width = 32; cr.height = 128; { const q = cr.getContext('2d'), g = q.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#0000'); g.addColorStop(1, '#fff'); q.fillStyle = g; q.fillRect(0, 0, 32, 128); q.globalCompositeOperation = 'destination-in'; const h = q.createLinearGradient(0, 0, 32, 0); h.addColorStop(0, '#0000'); h.addColorStop(.5, '#fff'); h.addColorStop(1, '#0000'); q.fillStyle = h; q.fillRect(0, 0, 32, 128) }
  const rayo = new T.Sprite(new T.SpriteMaterial(suma({ map: new T.CanvasTexture(cr), color: col, opacity: .22 }))); rayo.scale.set(.5, 9, 1); G.add(postal, brillo, rayo)
  // ---- siluetas de luz
  const cs = document.createElement('canvas'); cs.width = cs.height = 512; const ts = new T.CanvasTexture(cs), sil = new T.Sprite(new T.SpriteMaterial(suma({ map: ts, color: col.clone().lerp(new T.Color(1, 1, 1), .35).multiplyScalar(.62), opacity: 0 }))); sil.scale.setScalar(2.5); sil.visible = false; G.add(sil)
  const NP = LIV32 ? 24 : 70, pp = new Float32Array(NP * 3), fase = Array.from({ length: NP }, (_, i) => [i * 2.4, .4 + i % 7 * .17, i / NP]), gp = new T.BufferGeometry(); gp.setAttribute('position', new T.BufferAttribute(pp, 3)); const chispas = new T.Points(gp, new T.PointsMaterial(suma({ map: halo, color: col, size: .09, opacity: 0 }))); chispas.frustumCulled = false; chispas.visible = false; G.add(chispas)
  // las figuras salen del personaje y del auto del propio juego: se retratan una vez, sin luces, y se dejan solo volumen y contorno
  const fotos = {}, retrato = (k, o, giro, ancho, alto, cy) => fotos[k] ??= (() => {
    const W = 384, Hh = 512, rt = new T.WebGLRenderTarget(W, Hh, { samples: LIV32 ? 0 : 4 }), E = new T.Scene(), cam = new T.OrthographicCamera(-ancho / 2, ancho / 2, alto / 2, -alto / 2, .1, 40), m = new T.MeshNormalMaterial(), px = new Uint8Array(W * Hh * 4)
    const pa = o.parent, pos = o.position.clone(), rot = o.rotation.clone(), vis = o.visible, antes = R.getRenderTarget(), cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha(), fuera = []
    try { E.add(o); o.position.set(0, 0, 0); o.rotation.set(0, giro, 0); o.visible = true; o.traverse(q => { if (q.visible && (q.isSprite || q.isPoints || q.isLight || q.isMesh && (Array.isArray(q.material) ? q.material[0] : q.material)?.blending === T.AdditiveBlending)) { q.visible = false; fuera.push(q) } }); E.overrideMaterial = m; cam.position.set(0, cy, 20); cam.lookAt(0, cy, 0); E.updateMatrixWorld(true); cam.updateMatrixWorld(); R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(E, cam); R.readRenderTargetPixels(rt, 0, 0, W, Hh, px) }
    finally { for (const q of fuera) q.visible = true; pa ? pa.add(o) : E.remove(o); o.position.copy(pos); o.rotation.copy(rot); o.visible = vis; o.updateMatrixWorld(true); R.setRenderTarget(antes); R.setClearColor(cc, ca); rt.dispose(); m.dispose() }
    const c = document.createElement('canvas'); c.width = W; c.height = Hh; const q = c.getContext('2d'), I = q.createImageData(W, Hh)
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const i = ((Hh - 1 - y) * W + x) * 4, j = (y * W + x) * 4, al = px[i + 3]; if (!al) continue; const nx = px[i] / 127.5 - 1, ny = px[i + 1] / 127.5 - 1, nz = px[i + 2] / 127.5 - 1, l = .1 + .5 * Math.max(0, nx * .45 + ny * .65 + nz * .35) + .85 * Math.pow(1 - Math.min(1, Math.abs(nz)), 1.7); I.data[j] = I.data[j + 1] = I.data[j + 2] = 255; I.data[j + 3] = Math.min(255, l * al) * Math.min(1, (Hh - y) / 46) }
    q.putImageData(I, 0, 0); return c })()
  // la persona mide 2 de alto por 1.5 de ancho en el retrato; el auto, 4.6 por 6.133
  const persona = (q, x, k, tel, giro) => { const c = retrato('p' + giro, J.obj, giro, 1.5, 2, .97), h = 404 * k; q.drawImage(c, x - h * .375, 496 - h, h * .75, h); if (tel) { q.save(); q.shadowBlur = 26; q.globalAlpha = 1; q.fillRect(x - 40 * k, 496 - 196 * k, 9, 17); q.restore() } }
  const carro = q => { const c = retrato('c', C.obj, Math.PI / 2, 5, 6.667, 1.2); q.drawImage(c, -4, 512 - 412, 384, 512) }
  function escena(q, k, w) { q.save(); q.scale(w / 512, w / 512); q.fillStyle = '#fff'; q.shadowColor = '#fff'; for (const f of PINTA[k]) f[0] === 'c' ? carro(q) : persona(q, f[1], f[2], f[3], f[4] || 0); q.restore() }
  const fs = {}, imagen = u => { let f = fs[u]; if (!f) { f = fs[u] = new Image(); f.onload = () => { f.ok = 1; falta = true }; f.src = new URL('../' + u, import.meta.url).href } return f.ok ? f : null }
  function pinta() {
    const c = H.cap[est.n]; if (!c) return; const q = cp.getContext('2d'); q.shadowBlur = 0; q.globalAlpha = 1; q.fillStyle = '#efeae0'; q.fillRect(0, 0, 256, 320); const g = q.createLinearGradient(0, 14, 0, 242), h = '#' + col.getHexString(); g.addColorStop(0, '#0b1020'); g.addColorStop(.7, h); g.addColorStop(1, '#141218'); q.fillStyle = g; q.fillRect(14, 14, 228, 228); q.save(); q.translate(14, 14); q.beginPath(); q.rect(0, 0, 228, 228); q.clip(); const f = c[4] && imagen(c[4]); if (f) { const e = 228 / Math.min(f.width, f.height); q.drawImage(f, (228 - f.width * e) / 2, (228 - f.height * e) / 2, f.width * e, f.height * e) } else escena(q, c[2], 228); q.restore()
    q.fillStyle = '#2a2622'; q.font = 'italic 600 24px Georgia,serif'; q.textAlign = 'center'; q.fillText(c[0], 128, 284, 220); tp.needsUpdate = true }
  // ---- lugares: siempre donde se llega caminando, lejos uno del otro y sin tapar otra cosa
  const r = red(), rn = azar32(+NUM * 977), sitios = []; for (let i = 0, d = 13; i < 8000 && sitios.length < N; i++) { if (i % 1000 === 999) d *= .75; const x = Math.round((rn() - .5) * 92), z = Math.round((rn() - .5) * 92); if (!r.libre(x, z) || !r.libre(x + 1, z) || !r.libre(x - 1, z) || !r.libre(x, z + 1) || !r.libre(x, z - 1) || sitios.some(s => Math.hypot(s[0] - x, s[1] - z) < d) || cosas.lista.some(e => e.p && Math.hypot(e.p[0] - x, e.p[e.p.length > 2 ? 2 : 1] - z) < 2.6)) continue; sitios.push([x, z]) }
  // el primero, cerca de donde se parte
  const c0 = [J.pos.x, J.pos.z]; sitios.sort((a, b) => Math.hypot(a[0] - c0[0], a[1] - c0[1]) - Math.hypot(b[0] - c0[0], b[1] - c0[1]))
  const cosa = { p: [999, 999], r: 1.3, texto: () => 'mirar el recuerdo', usar: () => pide = true }; cosas.lista.push(cosa)
  let falta = false, pide = false, t = 0, viva = 0, cual = -1
  const pon = () => { const s = est.n < N && sitios[est.n]; cosa.p = s || [999, 999]; postal.visible = brillo.visible = rayo.visible = !!s; if (s) { postal.position.set(s[0], 1.3, s[1]); brillo.position.copy(postal.position); rayo.position.set(s[0], 6, s[1]); falta = true } }
  const calla = () => { try { if (cual >= 0) window.speechSynthesis?.cancel() } catch { } }
  const habla = x => { const s = window.speechSynthesis; if (!s || !est.voz || !sonido()) return; try { const v = s.getVoices().filter(v => /^es/i.test(v.lang)), b = v.find(q => /CL|MX|US|419|AR/i.test(q.lang)) || v[0]; if (!b) return; s.cancel(); const u = new SpeechSynthesisUtterance(x); u.voice = b; u.lang = b.lang; u.rate = .94; u.pitch = .92; s.speak(u) } catch { } }
  function vive(i) { cual = i; const q = cs.getContext('2d'); q.clearRect(0, 0, 512, 512); escena(q, H.cap[i][2], 512); ts.needsUpdate = true; const s = sitios[i]; sil.position.set(s[0], 1.27, s[1]); if (Math.hypot(J.pos.x - s[0], J.pos.z - s[1]) > 9) sil.position.set(J.pos.x + Math.sin(J.dir) * 2.6, J.pos.y + 1.27, J.pos.z + Math.cos(J.dir) * 2.6); viva = 14; sil.visible = chispas.visible = true; habla(H.cap[i][3] + (i === N - 1 && est.n >= N ? ' ' + H.fin : '')) }
  function toma() { if (est.n >= N || viva > 11) return false; const i = est.n++; guarda.pon('historia32', est); nota(i === N - 1 ? [392, 494, 587, 784, 988] : [392, 494, 587], .045, .16); if (!est.repite) paga(i === N - 1 ? 500 : 60); vive(i); pon(); return true }
  pon()
  const distancia = () => { const s = sitios[est.n]; return s ? Math.round(Math.hypot(J.pos.x - s[0], J.pos.z - s[1])) : 0 }
  return { H, est, sitios, toma, get viva() { return viva }, sil, postal,
    paso(dt, e) {
      const calle = e.zona === 'calle'; G.visible = calle; if (!calle) { if (viva) { viva = 0; sil.visible = chispas.visible = false; calla() } pide = false; return }
      t += dt; if (postal.visible) { postal.rotation.y = t * .7; postal.position.y = 1.3 + Math.sin(t * 1.3) * .05; brillo.material.opacity = .16 + .05 * Math.sin(t * 2); rayo.material.opacity = Math.min(.24, Math.max(0, (distancia() - 4) / 40)) }
      if (falta && e.on && t > .5) { falta = false; pinta() }
      if (pide) { pide = false; if (e.on) toma() }
      if (viva > 0) { viva -= dt; const k = Math.min(1, (14 - viva) / 1.6, Math.max(0, viva) / 2.2); sil.material.opacity = k * (.8 + .05 * Math.sin(t * 9) + .03 * Math.sin(t * 23)); chispas.material.opacity = k * .7; for (let i = 0; i < NP; i++) { const [a, v, f] = fase[i], y = (f + t * v * .12) % 1, R = .5 + .7 * Math.sin(y * 3.14); pp[i * 3] = sil.position.x + Math.sin(a + t * v * .5) * R; pp[i * 3 + 1] = sil.position.y - 1.2 + y * 2.5; pp[i * 3 + 2] = sil.position.z + Math.cos(a + t * v * .5) * R } gp.attributes.position.needsUpdate = true; if (viva <= 0) { viva = 0; sil.visible = chispas.visible = false } } },
    app(APPS, SVG, { el, texto, boton, cerrar }) { SVG.historia32 = '<path d="M12 6.500C10 4.800 7 4.500 4 5v13c3-.5 6-.2 8 1.500 2-1.700 5-2 8-1.500V5c-3-.5-6-.2-8 1.500zM12 6.500V19.500"/>'
      APPS.historia32 = { n: 'Historia', c: '#7c2d5a', f(q) { q.append(texto(H.n, 'gr'), texto(H.quien)); if (est.n < N) q.append(texto(`Recuerdo ${est.n + 1} de ${N}: a ${distancia()} metros. Busca la luz que sube en la calle.`, 'mut')); else q.append(texto(H.fin))
        for (let i = est.n - 1; i >= 0; i--) { const c = H.cap[i], f = el('div', { className: 'fil' }); f.append(boton('Revivir', () => { cerrar(); vive(i) })); if (c[1]) f.append(el('a', { className: 'b', href: 'https://www.youtube.com/watch?v=' + c[1], target: '_blank', rel: 'noopener', textContent: 'Ver el video' })); q.append(texto(`${i + 1}. ${c[0]}`, 'gr'), texto(c[3]), f) }
        q.append(boton(est.voz ? 'Apagar la voz' : 'Prender la voz', () => { est.voz = !est.voz; if (!est.voz) calla(); guarda.pon('historia32', est); cerrar() })); if (est.n) q.append(boton('Empezar de nuevo', () => { est.n = 0; est.repite = 1; guarda.pon('historia32', est); pon(); cerrar() })) } } }
  }
}
