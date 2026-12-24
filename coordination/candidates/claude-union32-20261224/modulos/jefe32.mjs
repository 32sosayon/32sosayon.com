// jefe32.mjs · Jefe rival original por edición para el motor común (candidato, 23 dic 2026). Sin red ni archivos.
// Un rival de energía con tres fases propias de cada edición (nombre, color y forma). Aparece la primera vez que el
// personaje sube de forma (o con la tecla J) delante de él, se acerca, avisa y lanza esferas. Se le daña con la onda
// de las evoluciones (C o mantener pulsado en la mitad derecha), con un golpe (V) o embistiéndolo corriendo.
// Sin barras ni textos encima del juego: la vida se ve en el núcleo y en los segmentos del halo, que se apagan.
// Seguridad visual: el aviso de ataque es un brillo que sube y baja una vez (menos de 1 por segundo), sin destellos.
const RIVALES = {
  '32': { fases: ['Vigía de Niebla', 'Marea Rota', 'Ojo del Puerto'], col: [0x7f93b8, 0x3f6fff, 0xb07bff], nucleo: [0xcfe0ff, 0x8fd0ff, 0xf0d0ff] },
  '27': { fases: ['Capataz de Ceniza', 'Brasa Vieja', 'Sol Negro'], col: [0x8a6a3a, 0xd9661f, 0x3a2410], nucleo: [0xffd9a0, 0xffa040, 0xffe27a] },
  '509': { fases: ['Espejo Estático', 'Cromo Roto', 'Eco 509'], col: [0x9a9aae, 0xff3f8f, 0x40e0ff], nucleo: [0xffffff, 0xffb0d8, 0xb0f6ff] }
}
export function crearJefe32({ T, S, J, num = '32', evo = null, choca = null, raiz = typeof window !== 'undefined' ? window : null }) {
  const R = RIVALES[String(num)] || RIVALES['32']
  const s = { activo: false, fase: 0, vida: 0, derrotas: 0, impactos: 0, recibidos: 0, disparos: 0, por: { onda: 0, golpe: 0, embestida: 0 }, espera: 0, t: 0, libre: false, ultimo: '' }
  const VIDA = 100, VEL = [2.2, 2.8, 3.4], CADENCIA = [2.6, 2.1, 1.7], DANO = { onda: 14, golpe: 7, embestida: 9 }
  // Cuerpo con armadura por piezas (diseño propio): torso torneado, peto, piernas y brazos articulados, casco con visor,
  // texturas hechas en el navegador (paneles, desgaste y vetas de energía que brillan con el color de la fase).
  const g = new T.Group(); g.name = 'jefe32'; g.visible = false
  const texs = [], semilla = String(num).split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7)
  let sd = semilla; const azar = () => (sd = (sd * 16807) % 2147483647) / 2147483647
  const tex = dib => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); dib(x); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; texs.push(t); return t }
  const rugos = tex(x => { x.fillStyle = '#8c8c8c'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 1400; i++) { const v = 90 + azar() * 110 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(azar() * 256, azar() * 256, 1 + azar() * 3, 1 + azar() * 2) } x.strokeStyle = '#2a2a2a'; x.lineWidth = 2; for (let y = 0; y < 256; y += 64) for (let xx = (y / 64 % 2) * 32; xx < 256; xx += 64) x.strokeRect(xx + 2, y + 2, 60, 60); x.fillStyle = '#c8c8c8'; for (let y = 8; y < 256; y += 64) for (let xx = 8; xx < 256; xx += 64) { x.beginPath(); x.arc(xx, y, 2.2, 0, 6.3); x.fill() } })
  const vetas = tex(x => { x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#fff'; x.lineCap = 'round'; for (let k = 0; k < 7; k++) { let px = azar() * 256, py = azar() * 256; x.lineWidth = 1.5 + azar() * 2; x.beginPath(); x.moveTo(px, py); for (let n = 0; n < 9; n++) { px += (azar() - .5) * 60; py += 14 + azar() * 20; x.lineTo(px, py) } x.stroke() } x.globalAlpha = .45; x.lineWidth = 1; for (let y = 4; y < 256; y += 64) { x.beginPath(); x.moveTo(0, y); x.lineTo(256, y); x.stroke() } })
  const mCuerpo = new T.MeshStandardMaterial({ color: R.col[0], roughness: .42, metalness: .78, roughnessMap: rugos, bumpMap: rugos, bumpScale: .015, emissive: R.nucleo[0], emissiveMap: vetas, emissiveIntensity: .55 })
  const mOscuro = new T.MeshStandardMaterial({ color: 0x14161b, roughness: .62, metalness: .45, roughnessMap: rugos, bumpMap: rugos, bumpScale: .01 })
  const mNucleo = new T.MeshBasicMaterial({ color: R.nucleo[0], toneMapped: false })
  const mHalo = new T.MeshBasicMaterial({ color: R.nucleo[0], transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })
  const geos = []
  const pieza = (padre, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { geos.push(geo); const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; padre.add(m); return m }
  const grupo = (padre, x, y, z) => { const o = new T.Group(); o.position.set(x, y, z); padre.add(o); return o }
  // torso torneado y peto
  const perfil = [[0, 0], [.27, .02], [.31, .14], [.27, .34], [.34, .56], [.47, .8], [.5, .96], [.42, 1.08], [.2, 1.16], [0, 1.16]].map(([r, y]) => new T.Vector2(r, y))
  pieza(g, new T.LatheGeometry(perfil, 28), mCuerpo, 0, .9, 0, 1, 1, .72)
  const forma = new T.Shape(); forma.moveTo(-.3, .28); forma.lineTo(.3, .28); forma.lineTo(.36, .02); forma.lineTo(0, -.3); forma.lineTo(-.36, .02); forma.closePath()
  pieza(g, new T.ExtrudeGeometry(forma, { depth: .05, bevelEnabled: true, bevelThickness: .025, bevelSize: .02, bevelSegments: 2 }), mCuerpo, 0, 1.68, .27)
  for (let i = 0; i < 3; i++) pieza(g, new T.TorusGeometry(.29 - i * .01, .028, 8, 28), mOscuro, 0, 1.08 + i * .1, 0, 1, 1, .74).rotation.x = Math.PI / 2
  const nucleo = pieza(g, new T.SphereGeometry(.11, 18, 14), mNucleo, 0, 1.68, .39)
  pieza(g, new T.TorusGeometry(.15, .03, 10, 28), mCuerpo, 0, 1.68, .37)
  // cadera y piernas
  pieza(g, new T.BoxGeometry(.56, .24, .34), mOscuro, 0, .95, 0)
  pieza(g, new T.TorusGeometry(.3, .04, 8, 28), mCuerpo, 0, 1.0, 0, 1, 1, .66).rotation.x = Math.PI / 2
  const piernas = [-1, 1].map(l => { const cad = grupo(g, l * .17, .92, 0)
    pieza(cad, new T.CapsuleGeometry(.12, .3, 4, 12), mOscuro, 0, -.22, 0); pieza(cad, new T.CylinderGeometry(.15, .12, .3, 12), mCuerpo, 0, -.18, .01, 1, 1, .9)
    pieza(cad, new T.SphereGeometry(.1, 12, 8), mCuerpo, 0, -.44, .06, 1, 1, .8)
    const rod = grupo(cad, 0, -.46, 0); pieza(rod, new T.CapsuleGeometry(.1, .28, 4, 12), mOscuro, 0, -.2, 0); pieza(rod, new T.CylinderGeometry(.12, .1, .3, 12), mCuerpo, 0, -.2, .02, 1, 1, .85)
    pieza(rod, new T.BoxGeometry(.2, .12, .34), mCuerpo, 0, -.42, .05); return { cad, rod } })
  // brazos con hombrera, guantelete y garras
  const brazos = [-1, 1].map(l => { const h = grupo(g, l * .58, 1.86, 0)
    pieza(h, new T.SphereGeometry(.24, 18, 10, 0, 6.283, 0, Math.PI / 2), mCuerpo, l * .04, .02, 0, 1.25, .9, 1.1)
    pieza(h, new T.TorusGeometry(.25, .025, 8, 24), mOscuro, l * .04, .01, 0, 1.2, 1.2, 1.05).rotation.x = Math.PI / 2
    pieza(h, new T.CapsuleGeometry(.1, .26, 4, 12), mOscuro, 0, -.26, 0); pieza(h, new T.SphereGeometry(.1, 12, 8), mCuerpo, 0, -.46, 0)
    const ant = grupo(h, 0, -.48, 0); pieza(ant, new T.CylinderGeometry(.14, .11, .34, 12), mCuerpo, 0, -.2, 0)
    pieza(ant, new T.BoxGeometry(.15, .12, .12), mOscuro, 0, -.43, 0)
    for (let d = -1; d <= 1; d++) pieza(ant, new T.ConeGeometry(.025, .14, 6), mCuerpo, d * .045, -.54, .03).rotation.x = Math.PI
    return h })
  const hombros = brazos
  // cabeza: cuello, casco, visor, cresta y mentonera
  pieza(g, new T.CylinderGeometry(.1, .13, .16, 12), mOscuro, 0, 2.1, 0)
  const cabeza = grupo(g, 0, 2.32, 0)
  pieza(cabeza, new T.SphereGeometry(.23, 24, 18), mCuerpo, 0, 0, 0, 1, 1.08, 1.12)
  pieza(cabeza, new T.BoxGeometry(.3, .05, .08), mNucleo, 0, .01, .22)
  pieza(cabeza, new T.BoxGeometry(.22, .1, .1), mOscuro, 0, -.13, .17)
  const cresta = new T.Shape(); cresta.moveTo(0, 0); cresta.lineTo(.32, .04); cresta.lineTo(.05, .16); cresta.closePath()
  pieza(cabeza, new T.ExtrudeGeometry(cresta, { depth: .03, bevelEnabled: false }), mCuerpo, -.015, .2, -.18).rotation.set(0, -Math.PI / 2, 0)
  // halo segmentado (vida) y aletas que salen por fase
  const halo = [], gSeg = new T.BoxGeometry(.2, .04, .04); geos.push(gSeg)
  for (let i = 0; i < 10; i++) { const m = new T.Mesh(gSeg, mHalo), a = i / 10 * 6.283; m.position.set(Math.cos(a) * .55, 2.85, Math.sin(a) * .55); m.rotation.y = -a; g.add(m); halo.push(m) }
  const pinchos = []; const gP = new T.ConeGeometry(.06, .55, 4); geos.push(gP)
  for (let i = 0; i < 6; i++) { const l = i % 2 ? 1 : -1, n = i >> 1, m = new T.Mesh(gP, mCuerpo); m.position.set(l * (.16 + n * .07), 1.55 + n * .22, -.3); m.rotation.set(-.9, 0, l * (.5 + n * .2)); m.visible = false; m.castShadow = true; g.add(m); pinchos.push(m) }
  const estela = pieza(g, new T.TorusGeometry(.42, .02, 6, 40), mHalo, 0, .04, 0); estela.rotation.x = Math.PI / 2
  const luz = new T.PointLight(R.nucleo[0], 0, 9, 2); luz.position.y = 1.6; g.add(luz)
  S.add(g)
  // Esferas del jefe
  const balas = [], gB = new T.IcosahedronGeometry(.12, 2); geos.push(gB)
  const brilloT = tex(x => { const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256) })
  const v = new T.Vector3(), d = new T.Vector3()
  const ponerFase = f => {
    s.fase = f; s.vida = VIDA; s.ultimo = R.fases[f]
    mCuerpo.color.setHex(R.col[f]); mCuerpo.emissive.setHex(R.nucleo[f]); mNucleo.color.setHex(R.nucleo[f]); mHalo.color.setHex(R.nucleo[f]); luz.color.setHex(R.nucleo[f])
    g.scale.setScalar(1 + .12 * f); pinchos.forEach((p, i) => p.visible = f >= 1 && (f >= 2 || i % 2 === 0))
  }
  const invocar = () => {
    if (s.activo || !s.libre) return false
    d.set(Math.sin(J.dir), 0, Math.cos(J.dir))
    g.position.copy(J.pos).addScaledVector(d, 11); g.position.y = J.pos.y
    if (choca) choca(g.position)
    ponerFase(0); s.activo = true; g.visible = true; s.espera = 1.6; s.entrada = .8; s.t = 0; return true
  }
  const retirar = () => { s.activo = false; g.visible = false; balas.splice(0).forEach(b => { S.remove(b); b.children.forEach(c => c.material.dispose()) }) }
  const danar = (n, tipo = 'onda') => {
    if (!s.activo) return false
    s.vida -= n; s.recibidos++; s.por[tipo] = (s.por[tipo] || 0) + 1; s.golpeado = .35
    v.copy(g.position).sub(J.pos); v.y = 0; if (v.lengthSq() > 1e-4) g.position.addScaledVector(v.normalize(), tipo === 'golpe' ? .5 : .9)
    if (s.vida <= 0) { if (s.fase < 2) ponerFase(s.fase + 1); else { s.derrotas++; s.ultimo = 'derrotado'; s.caida = 1.2 } }
    return true
  }
  const golpe = () => { if (!s.activo || !s.libre) return false; v.copy(g.position).sub(J.pos); v.y = 0; if (v.length() < 2.2 * g.scale.x) return danar(DANO.golpe * (evo ? 1 + .3 * evo.forma : 1), 'golpe'); return false }
  const tecla = e => { const tg = e.target?.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || e.repeat || !s.libre) return; if (e.code === 'KeyJ') s.activo ? retirar() : invocar(); else if (e.code === 'KeyV') golpe() }
  raiz?.addEventListener?.('keydown', tecla)
  let formaAntes = 0, embiste = 0
  return {
    estado: s, rivales: R, invocar, retirar, danar, golpe, grupo: g,
    get vivo() { return s.activo },
    paso(dt, { libre, corre }) {
      s.libre = !!libre
      const f = evo ? evo.forma : 0
      if (f > formaAntes && f >= 1 && !s.activo && !s.derrotas) invocar()
      formaAntes = f
      if (!s.activo) return
      if (!libre) { retirar(); return }
      s.t += dt
      if (s.caida > 0) { s.caida -= dt; g.scale.multiplyScalar(Math.max(.01, 1 - dt * 2.5)); g.position.y += dt * .8; if (s.caida <= 0) { retirar(); g.scale.setScalar(1) } return }
      v.copy(J.pos).sub(g.position); v.y = 0; const dist = v.length(); if (dist > 1e-3) v.divideScalar(dist)
      g.rotation.y = Math.atan2(v.x, v.z)
      if (dist > 45) { retirar(); return }
      // moverse: se acerca hasta ~4 m, se aleja si lo tienen encima
      const quiere = dist > 4.5 ? 1 : dist < 2.6 ? -.6 : 0
      s.entrada = Math.max(0, (s.entrada || 0) - dt)
      if (!s.entrada && quiere) { g.position.addScaledVector(v, quiere * VEL[s.fase] * dt); if (choca) choca(g.position) }
      g.position.y = J.pos.y + .25 + .12 * Math.sin(s.t * 1.8)
      // embestida: correr contra el jefe lo daña (sirve con joystick táctil)
      embiste = Math.max(0, embiste - dt)
      if (corre && dist < 1.4 * g.scale.x && !embiste && Math.hypot(J.vel.x, J.vel.z) > 3.6) { embiste = .8; danar(DANO.embestida * (evo ? 1 + .3 * f : 1), 'embestida') }
      // ondas de la evolución
      const ondas = evo?.ondas || []
      for (const o of ondas) if (!o.userData.jefe && o.position.distanceTo(v.copy(g.position).setY(g.position.y + 1.4)) < 1.1 * g.scale.x) { o.userData.jefe = 1; o.userData.vida = Math.min(o.userData.vida, .1); danar(DANO.onda * (1 + .25 * f), 'onda') }
      // ataque con aviso
      s.espera -= dt
      const aviso = s.espera < .8 && s.espera > 0 ? 1 - s.espera / .8 : 0
      if (s.espera <= 0) {
        s.espera = CADENCIA[s.fase]
        const n = s.fase + 1
        for (let i = 0; i < n; i++) {
          const b = new T.Group(), a = (i - (n - 1) / 2) * .22
          b.add(new T.Mesh(gB, new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })))
          const sp = new T.Sprite(new T.SpriteMaterial({ map: brilloT, color: R.nucleo[s.fase], transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); sp.scale.setScalar(.9); b.add(sp)
          d.copy(J.pos).sub(g.position); d.y = 0; d.normalize(); d.applyAxisAngle(new T.Vector3(0, 1, 0), a)
          b.position.copy(g.position); b.position.y += 1.55 * g.scale.x; b.userData = { d: d.clone(), vida: 2.4 }; S.add(b); balas.push(b); s.disparos++
        }
      }
      for (let i = balas.length - 1; i >= 0; i--) {
        const b = balas[i], u = b.userData; u.vida -= dt; b.position.addScaledVector(u.d, (8 + 1.5 * s.fase) * dt); b.position.y += (J.pos.y + 1.1 - b.position.y) * Math.min(1, dt * 2)
        const pega = b.position.distanceTo(v.copy(J.pos).setY(J.pos.y + 1.1)) < .7
        if (pega) { s.impactos++; J.vel.addScaledVector(u.d, 6); if (evo?.estado) evo.estado.pulso = Math.max(0, evo.estado.pulso - 15) }
        if (pega || u.vida <= 0) { S.remove(b); b.children.forEach(c => c.material.dispose()); balas.splice(i, 1) }
      }
      // vida en el cuerpo: segmentos del halo y brillo del núcleo
      const k = Math.max(0, s.vida / VIDA), golpeado = s.golpeado > 0 ? (s.golpeado -= dt, 1) : 0
      halo.forEach((h, i) => h.visible = i < Math.ceil(k * 10)); halo.forEach((h, i) => { const a = i / 10 * 6.283 + s.t * (.6 + .4 * s.fase); h.position.set(Math.cos(a) * .55, 2.85, Math.sin(a) * .55); h.rotation.y = -a })
      mNucleo.color.setHex(R.nucleo[s.fase]).multiplyScalar(.5 + .5 * k + aviso * 1.2)
      mCuerpo.emissiveIntensity = .55 + aviso * .9 + golpeado * .4
      luz.intensity = 2 + 4 * aviso + 2 * golpeado
      brazos[0].rotation.x = brazos[1].rotation.x = -aviso * 1.4; cabeza.rotation.y = Math.sin(s.t * .7) * .4
      const mov = Math.min(1, Math.hypot(g.position.x - (s.px ?? g.position.x), g.position.z - (s.pz ?? g.position.z)) / Math.max(dt, 1e-3) / 2.5); s.px = g.position.x; s.pz = g.position.z; s.paso = (s.paso || 0) + dt * 7 * mov
      piernas.forEach((p, i) => { const a = Math.sin(s.paso + i * Math.PI) * .5 * mov; p.cad.rotation.x = a; p.rod.rotation.x = Math.max(0, -a) * .9 }); estela.scale.setScalar(1 + .1 * Math.sin(s.t * 2.2))
    },
    dispose() { raiz?.removeEventListener?.('keydown', tecla); retirar(); S.remove(g); geos.forEach(x => x.dispose()); mCuerpo.dispose(); mOscuro.dispose(); mNucleo.dispose(); mHalo.dispose(); texs.forEach(t => t.dispose()) }
  }
}
