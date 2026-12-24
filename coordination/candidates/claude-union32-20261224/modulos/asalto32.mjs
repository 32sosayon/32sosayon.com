// asalto32.mjs · Asalto completo y jugable para el motor común (candidato, 23 dic 2026). Sin red ni archivos. Original.
// Etapas: 1) plan: entrar en la columna de luz (o tecla K) marca la bóveda, el camino de entrada y el punto de escape.
// 2) entrada: quedarse junto a la puerta fuerza la cerradura (los segmentos del anillo se encienden); las dos cámaras
// barren la zona y si te ven antes de tiempo salta la alarma. 3) alarma: al tomar la primera bolsa suenan sirena suave y
// luces lentas, y salen dos drones guardias que persiguen; si te tocan pierdes una bolsa. La onda (C) los aturde.
// 4) escape: llegar con al menos una bolsa a la columna de escape termina el golpe. Cada bolsa pesa (más lento).
// Sin textos ni barras: todo se ve en el mundo (columnas de luz, puntos en el suelo, anillo de la puerta, luces).
// Seguridad visual: luces de alarma a 0,8 por segundo, sin destellos de pantalla completa. Sonido bajo y opcional.
const TONOS = { '32': 0x7fb4ff, '27': 0xffc94a, '509': 0xff5b9a }
export function crearAsalto32({ T, S, J, num = '32', evo = null, choca = null, raiz = typeof window !== 'undefined' ? window : null }) {
  const COL = TONOS[String(num)] || TONOS['32'], ESC = 0x6dffb0, ROJO = 0xff3030
  const s = { etapa: 'libre', fuerza: 0, bolsas: 0, botin: 0, exitos: 0, perdidas: 0, vista: 0, aturdidos: 0, alarma: false, t: 0, libre: false, sonido: true }
  const cajas = [], geos = [], mats = []
  const M = (o, m) => (mats.push(m), m), G = g => (geos.push(g), g)
  const aditivo = (c, op = .5) => M(0, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }))
  const raizG = new T.Group(); raizG.name = 'asalto32'; S.add(raizG)
  const columna = (c) => { const g = new T.Group(), m = aditivo(c, .28), m2 = aditivo(c, .8); g.add(new T.Mesh(G(new T.CylinderGeometry(.7, .7, 7, 24, 1, true)), m)); const r = new T.Mesh(G(new T.TorusGeometry(1, .05, 8, 40)), m2); r.rotation.x = Math.PI / 2; r.position.y = .06; g.add(r); g.children[0].position.y = 3.5; g.userData = { m, m2 }; raizG.add(g); return g }
  const plan = columna(COL), escape = columna(ESC); escape.visible = false
  // Bóveda: tres paredes, techo y puerta (cajas de choque 2D como el resto del motor)
  const boveda = new T.Group(); boveda.visible = false; raizG.add(boveda)
  // acero usado: planchas con juntas, remaches, rayones y óxido, todo dibujado aquí
  const acero = (() => { const c = document.createElement('canvas'), r = document.createElement('canvas'); c.width = c.height = r.width = r.height = 256; const x = c.getContext('2d'), y = r.getContext('2d'); let q = 7; const n = () => (q = q * 16807 % 2147483647) / 2147483647
    x.fillStyle = '#b9bdc2'; x.fillRect(0, 0, 256, 256); y.fillStyle = '#707070'; y.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 900; i++) { const a = n() * 256, b = n() * 256, l = 10 + n() * 60, k = n(); x.fillStyle = k > .5 ? '#ffffff12' : '#00000014'; x.fillRect(a, b, l, 1); y.fillStyle = k > .5 ? '#ffffff14' : '#00000018'; y.fillRect(a, b, l, 1) }
    for (let i = 0; i < 26; i++) { const a = n() * 256, b = 150 + n() * 106, w = 6 + n() * 26, g = x.createRadialGradient(a, b, 0, a, b, w); g.addColorStop(0, '#6b3a1c70'); g.addColorStop(1, '#6b3a1c00'); x.fillStyle = g; x.fillRect(a - w, b - w, w * 2, w * 2); const h = y.createRadialGradient(a, b, 0, a, b, w); h.addColorStop(0, '#ffffff90'); h.addColorStop(1, '#ffffff00'); y.fillStyle = h; y.fillRect(a - w, b - w, w * 2, w * 2) }
    for (const k of [0, 128]) { x.fillStyle = '#23262b'; x.fillRect(k, 0, 3, 256); x.fillRect(0, k, 256, 3); for (let i = 0; i < 8; i++) { const e = i * 32 + 16; for (const [a, b] of [[k + 11, e], [e, k + 11]]) { x.fillStyle = '#4a4e55'; x.beginPath(); x.arc(a + 1, b + 1, 3.6, 0, 7); x.fill(); x.fillStyle = '#dfe3e8'; x.beginPath(); x.arc(a, b, 2.7, 0, 7); x.fill() } } }
    const t = v => { const o = M(0, new T.CanvasTexture(v)); o.wrapS = o.wrapT = T.RepeatWrapping; o.repeat.set(2, 2); o.anisotropy = 4; return o }, m = t(c); m.colorSpace = T.SRGBColorSpace; return { map: m, roughnessMap: t(r), bumpMap: m, bumpScale: 1.2, envMap: env } })()
  const mMetal = M(0, new T.MeshStandardMaterial({ color: 0x7d838c, roughness: .95, metalness: .8, envMapIntensity: 1.8, emissive: 0x0c0e12, ...acero }))
  const mPuerta = M(0, new T.MeshStandardMaterial({ color: 0xa3a9b1, roughness: .7, metalness: .9, envMapIntensity: 2.2, emissive: 0x101318, ...acero }))
  const pared = (w, h, d, x, y, z, m = mMetal) => { const b = new T.Mesh(G(new T.BoxGeometry(w, h, d)), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; boveda.add(b); return b }
  pared(3.4, 2.8, .2, 0, 1.4, -1.6); pared(.2, 2.8, 3.4, -1.6, 1.4, 0); pared(.2, 2.8, 3.4, 1.6, 1.4, 0); pared(3.4, .2, 3.4, 0, 2.9, 0)
  const puerta = pared(3, 2.6, .16, 0, 1.3, 1.62, mPuerta)
  const anillo = [], mSegOff = M(0, new T.MeshBasicMaterial({ color: 0x222831, toneMapped: false })), mSegOn = M(0, new T.MeshBasicMaterial({ color: COL, toneMapped: false }))
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, b = new T.Mesh(G(new T.BoxGeometry(.12, .05, .03)), mSegOff); b.position.set(Math.sin(a) * .38, 1.4 + Math.cos(a) * .38, 1.72); b.rotation.z = -a; boveda.add(b); anillo.push(b) }
  const luces = [new T.PointLight(ROJO, 0, 14, 2), new T.PointLight(ROJO, 0, 14, 2)]; luces[0].position.set(-1.3, 3.2, 1.8); luces[1].position.set(1.3, 3.2, 1.8); boveda.add(...luces)
  const bolsas = [], gBolsa = G(new T.SphereGeometry(.28, 14, 10)), mBolsa = M(0, new T.MeshStandardMaterial({ color: 0x2c3a2a, roughness: .9, emissive: COL, emissiveIntensity: .25 }))
  for (let i = 0; i < 3; i++) { const b = new T.Mesh(gBolsa, mBolsa); b.scale.y = .8; b.position.set(-.8 + i * .8, .25, -.7); b.castShadow = true; boveda.add(b); bolsas.push(b) }
  // Cámaras que barren
  const camaras = []
  for (let i = 0; i < 2; i++) { const g = new T.Group(), poste = new T.Mesh(G(new T.CylinderGeometry(.05, .05, 3, 8)), mMetal); poste.position.y = 1.5; g.add(poste); const cab = new T.Group(); cab.position.y = 3; const caja = new T.Mesh(G(new T.BoxGeometry(.25, .2, .4)), mMetal); cab.add(caja); const cono = new T.Mesh(G(new T.ConeGeometry(2.3, 7, 20, 1, true)), aditivo(COL, .07)); cono.rotation.x = -Math.PI / 2; cono.position.z = 3.5; cab.add(cono); g.add(cab); g.userData = { cab, cono, fase: i * 2.1 }; boveda.add(g); camaras.push(g) }
  camaras[0].position.set(-4.5, 0, 4.5); camaras[1].position.set(4.5, 0, 4.5)
  // Camino de puntos en el suelo
  const puntos = [], gPunto = G(new T.CircleGeometry(.14, 12)), mPunto = aditivo(COL, .9)
  // Drones guardias
  const drones = []
  for (let i = 0; i < 2; i++) { const g = new T.Group(), cuerpo = new T.Mesh(G(new T.SphereGeometry(.3, 16, 12)), mMetal), ojo = new T.Mesh(G(new T.SphereGeometry(.1, 10, 8)), M(0, new T.MeshBasicMaterial({ color: ROJO, toneMapped: false }))); ojo.position.z = .26; const aro = new T.Mesh(G(new T.TorusGeometry(.45, .03, 6, 30)), aditivo(ROJO, .8)); aro.rotation.x = Math.PI / 2; g.add(cuerpo, ojo, aro); g.visible = false; g.userData = { ojo, aro, aturdido: 0, toque: 0 }; raizG.add(g); drones.push(g) }
  const v = new T.Vector3(), w = new T.Vector3(), base = new T.Vector3(), q = new T.Vector3()
  // Sonido: sirena suave con WebAudio (solo tras un gesto; baja si no hay audio)
  let audio = null
  const sirena = on => { try { if (!s.sonido) return; if (on && !audio) { const A = raiz?.AudioContext || raiz?.webkitAudioContext; if (!A) return; const c = new A(), o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = 640; l.frequency.value = .5; lg.gain.value = 110; l.connect(lg).connect(o.frequency); g.gain.value = .035; o.connect(g).connect(c.destination); o.start(); l.start(); audio = { c, g } } else if (!on && audio) { audio.c.close(); audio = null } } catch { audio = null } }
  const libreEn = (x, z, r = .6) => { if (Math.abs(x) > 55 || Math.abs(z) > 55) return false; if (!choca) return true; q.set(x, 0, z); choca(q); return Math.hypot(q.x - x, q.z - z) < .02 }
  const zonaLibre = (x, z) => [[0, 0], [-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5], [0, 4], [-5, 5], [5, 5]].every(([a, b]) => libreEn(x + a, z + b))
  const ponerPlan = () => { for (let k = 0; k < 24; k++) { const a = J.dir + 1.2 + k * .9, r = 6 + (k % 3) * 2, x = J.pos.x + Math.sin(a) * r, z = J.pos.z + Math.cos(a) * r; if (libreEn(x, z)) { plan.position.set(x, J.pos.y, z); return true } } plan.position.set(J.pos.x + 6, J.pos.y, J.pos.z); return false }
  plan.visible = false; s.espera = .05 // la columna se pone en el primer paso (el choque aún no existe al crear el módulo)
  const caja2D = (o, w2, d2, rot) => { const c = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot)), hx = w2 * c + d2 * sn, hz = w2 * sn + d2 * c; return [o.x - hx, o.z - hz, o.x + hx, o.z + hz] }
  const cajasBoveda = () => { cajas.length = 0; boveda.updateMatrixWorld(true); for (const b of boveda.children) { if (!b.isMesh || b.geometry.type !== 'BoxGeometry' || b.position.y > 2.8 || b.scale.x < .5 || b.geometry.parameters.height < 2) continue; if (b === puerta && s.etapa !== 'entrada' && s.etapa !== 'libre' && s.abierta) continue; b.getWorldPosition(w); const p = b.geometry.parameters; cajas.push(caja2D(w, p.width / 2, p.depth / 2, boveda.rotation.y)) } }
  const empezar = () => {
    if (s.etapa !== 'libre' || !s.libre) return false
    // bóveda a 16-24 m en una zona libre, puerta mirando al jugador; escape a ~30 m hacia otro lado
    let ok = false
    for (let k = 0; k < 40 && !ok; k++) { const a = J.dir + k * .61, r = 16 + (k % 4) * 3, x = J.pos.x + Math.sin(a) * r, z = J.pos.z + Math.cos(a) * r; if (zonaLibre(x, z)) { boveda.position.set(x, J.pos.y, z); ok = true } }
    if (!ok) { s.ultimo = 'sin-lugar'; return false }
    boveda.rotation.y = Math.atan2(J.pos.x - boveda.position.x, J.pos.z - boveda.position.z)
    let ok2 = false
    for (let k = 0; k < 40 && !ok2; k++) { const a = boveda.rotation.y + Math.PI + (k % 2 ? 1 : -1) * Math.floor(k / 2) * .35, r = 28 - (k % 3) * 4, x = boveda.position.x + Math.sin(a) * r, z = boveda.position.z + Math.cos(a) * r; if (libreEn(x, z)) { escape.position.set(x, J.pos.y, z); ok2 = true } }
    if (!ok2) escape.position.set(J.pos.x, J.pos.y, J.pos.z)
    boveda.visible = true; puerta.position.y = 1.3; s.abierta = false; s.fuerza = 0; s.bolsas = 0; s.alarma = false; s.vista = 0
    bolsas.forEach(b => { b.visible = true; boveda.add(b) }); anillo.forEach(a => a.material = mSegOff)
    // puntos hasta la puerta
    puntos.splice(0).forEach(p => raizG.remove(p)); boveda.updateMatrixWorld(true); base.set(0, .02, 2.6).applyMatrix4(boveda.matrixWorld)
    const n = Math.max(2, Math.floor(J.pos.distanceTo(base) / 2.5)); for (let i = 1; i < n; i++) { const p = new T.Mesh(gPunto, mPunto); p.rotation.x = -Math.PI / 2; p.position.lerpVectors(J.pos, base, i / n); p.position.y = J.pos.y + .03; raizG.add(p); puntos.push(p) }
    plan.visible = false; s.etapa = 'entrada'; s.t = 0; cajasBoveda(); return true
  }
  const alarma = por => { if (s.alarma) return; s.alarma = true; s.por = por; drones.forEach((d, i) => { d.visible = true; d.position.copy(boveda.position); d.position.x += i ? 2.5 : -2.5; d.position.y = J.pos.y + 1.6; d.userData.aturdido = 0 }); sirena(true) }
  const terminar = (bien) => { if (bien) { s.exitos++; s.botin += s.bolsas; if (evo?.estado) evo.estado.pulso = 100 } else s.perdidas++; s.ultimo = bien ? 'exito' : 'abortado'; s.bolsas = 0; s.alarma = false; sirena(false); drones.forEach(d => d.visible = false); escape.visible = false; boveda.visible = false; cajas.length = 0; puntos.splice(0).forEach(p => raizG.remove(p)); s.etapa = 'libre'; s.espera = 6; plan.visible = false }
  const tecla = e => { const tg = e.target?.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || e.repeat || !s.libre) return; if (e.code === 'KeyK') s.etapa === 'libre' ? empezar() : terminar(false) }
  raiz?.addEventListener?.('keydown', tecla)
  return {
    estado: s, cajas, boveda, drones, escape, plan, empezar, terminar, alarma,
    get factor() { return Math.pow(.88, s.bolsas) },
    paso(dt, { libre, corre }) {
      s.libre = !!libre; s.t += dt
      const lat = .75 + .25 * Math.sin(s.t * 1.9)
      plan.userData.m.opacity = .22 * lat; escape.userData.m.opacity = .26 * lat
      if (s.etapa === 'libre') {
        if (s.espera > 0) { s.espera -= dt; if (s.espera <= 0) { ponerPlan(); plan.visible = true } return }
        plan.visible = true
        if (libre && Math.hypot(J.pos.x - plan.position.x, J.pos.z - plan.position.z) < 1 && Math.abs(J.pos.y - plan.position.y) < 1.5) empezar()
        return
      }
      if (!libre) return
      if (Math.hypot(J.pos.x - boveda.position.x, J.pos.z - boveda.position.z) > 120) return terminar(false)
      // cámaras
      for (const c of camaras) {
        const u = c.userData; u.cab.rotation.y = Math.sin(s.t * .55 + u.fase) * .7
        if (s.alarma || s.abierta) continue
        u.cab.getWorldPosition(v); u.cab.getWorldDirection(w); w.y = 0; w.normalize()
        q.copy(J.pos).sub(v); q.y = 0; const d = q.length(); q.divideScalar(d || 1)
        if (d < 7 && q.dot(w) > Math.cos(.32)) { s.vista += dt; if (s.vista > .6) alarma('camara') } else s.vista = Math.max(0, s.vista - dt * .5)
      }
      // forzar la puerta: quedarse cerca y quieto
      boveda.updateMatrixWorld(true); base.set(0, 0, 2.3).applyMatrix4(boveda.matrixWorld)
      if (!s.abierta) {
        const cerca = Math.hypot(J.pos.x - base.x, J.pos.z - base.z) < 1.6, quieto = Math.hypot(J.vel.x, J.vel.z) < .6
        s.fuerza = Math.max(0, Math.min(3, s.fuerza + (cerca && quieto ? dt : -dt * .3)))
        const n = Math.floor(s.fuerza / 3 * 12); anillo.forEach((a, i) => a.material = i < n ? mSegOn : mSegOff)
        if (s.fuerza >= 3) { s.abierta = true; s.etapa = 'dentro'; cajasBoveda(); puntos.splice(0).forEach(p => raizG.remove(p)) }
      } else if (puerta.position.y < 4) puerta.position.y += dt * 2.4
      // bolsas
      for (const b of bolsas) if (b.visible && s.abierta) { b.getWorldPosition(v); if (Math.hypot(J.pos.x - v.x, J.pos.z - v.z) < .8) { b.visible = false; s.bolsas++; alarma(s.alarma ? s.por : 'bolsa'); s.etapa = 'escape'; escape.visible = true } }
      // luces de alarma (0,8 Hz)
      const k = s.alarma ? .5 + .5 * Math.sin(s.t * 5) : 0; luces[0].intensity = 6 * k; luces[1].intensity = 6 * (s.alarma ? 1 - k : 0)
      // drones: persiguen, la onda los aturde, al tocarte sueltas una bolsa
      const ondas = evo?.ondas || []
      for (const d of drones) if (d.visible) {
        const u = d.userData; u.toque = Math.max(0, u.toque - dt)
        for (const o of ondas) if (!o.userData.dron && o.position.distanceTo(d.position) < .9) { o.userData.dron = 1; u.aturdido = 3; s.aturdidos++ }
        if (u.aturdido > 0) { u.aturdido -= dt; d.position.y += (J.pos.y + .4 - d.position.y) * Math.min(1, dt * 3); u.aro.material.opacity = .2; continue }
        u.aro.material.opacity = .8
        v.copy(J.pos).sub(d.position); v.y = 0; const dist = v.length(); if (dist > 1e-3) v.divideScalar(dist)
        d.position.addScaledVector(v, Math.min(dist, 4.1 * dt)); if (choca) choca(d.position)
        d.position.y += (J.pos.y + 1.6 + .15 * Math.sin(s.t * 3) - d.position.y) * Math.min(1, dt * 3); d.lookAt(J.pos.x, d.position.y, J.pos.z); u.aro.rotation.z += dt * 4
        if (dist < 1 && !u.toque) { u.toque = 1.5; J.vel.addScaledVector(v, 5); if (s.bolsas > 0) { s.bolsas--; s.soltadas = (s.soltadas || 0) + 1 } }
      }
      // escape
      if (escape.visible && Math.hypot(J.pos.x - escape.position.x, J.pos.z - escape.position.z) < 1.4) { if (s.bolsas > 0) terminar(true) }
    },
    dispose() { raiz?.removeEventListener?.('keydown', tecla); sirena(false); S.remove(raizG); geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()) }
  }
}
