// union32.mjs · Reparte teclas, gestos, pausas y luz entre parkour, evoluciones, jefe, asalto, lugares, tiendas y concierto.
// Cada módulo se hizo por separado; aquí se decide quién actúa en cada momento para que no se pisen.
//   calle: todo activo · lugar (miniatura): solo evolución y parkour · fuera (otra ciudad, planeta, espacio, mar, concierto): nada
//   pausa (teléfono, ropero, menú, subiendo al auto): se congela y sigue igual al volver
// Hasta dónde se puede llegar caminando desde un punto (cuadrícula de 1 m). libre(x, z) y camino(x, z)
export function crearAlcance32(choca, L = 58) {
  const N = 2 * L + 1, q = { x: 0, y: 0, z: 0 }, abierto = (x, z) => { q.x = x; q.y = 0; q.z = z; choca(q, .45); return Math.hypot(q.x - x, q.z - z) < .02 }
  return (x0, z0) => { const de = new Int32Array(N * N).fill(-2), id = (x, z) => x < -L || z < -L || x > L || z > L ? -1 : (z + L) * N + x + L, cola = []
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) { const x = Math.round(x0) + a, z = Math.round(z0) + b, i = id(x, z); if (i >= 0 && de[i] === -2 && abierto(x, z)) { de[i] = -1; cola.push(i); break } }
    for (let k = 0; k < cola.length; k++) { const i = cola[k], x = i % N - L, z = (i / N | 0) - L; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = id(x + a, z + b); if (j >= 0 && de[j] === -2) { if (abierto(x + a, z + b)) { de[j] = i; cola.push(j) } else de[j] = -3 } } }
    const en = (x, z) => { const i = id(Math.round(x), Math.round(z)); return i >= 0 && de[i] >= -1 ? i : -1 }
    return { libre: (x, z) => en(x, z) >= 0, celdas: cola.length, camino(x, z) { let i = en(x, z); const l = []; while (i >= 0) { l.push([i % N - L, (i / N | 0) - L]); i = de[i] } return l.reverse() } } }
}
export function crearUnion32({ T, S, J, C, evo, jefe, asalto, parkour, estado, golpear, saltar, escribe = () => false }) {
  // Una sola luz para los tres: prender y apagar luces obliga a recompilar todos los materiales y da tirones.
  const luz = new T.PointLight(0xffffff, 0, 12, 2); luz.name = 'luz union32'; S.add(luz)
  const aro = new T.Mesh(new T.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), g = q.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [a, b] of [[0, 0], [.6, .04], [.84, .42], [.92, .3], [1, 0]]) g.addColorStop(a, `rgba(255,255,255,${b})`); q.fillStyle = g; q.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c) })(), color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); aro.renderOrder = 5; aro.visible = false; aro.name = 'aro union32'; S.add(aro)
  let zona = '', t = 0, pide = '', toques = [], pie = false
  const cierraCombate = () => { jefe.retirar(); asalto.cancela(); luz.intensity = 0 }
  const corta = () => { cierraCombate(); evo.corta(); parkour.cancela(); pide = ''; pie = false; toques = []; aro.visible = false; aro.material.opacity = 0; zona = 'fuera' }
  const enemigo = () => { if (jefe.vivo && jefe.grupo.position.distanceTo(J.pos) < 3.4 * jefe.grupo.scale.x) return true; return asalto.drones.some(d => d.visible && d.position.distanceTo(J.pos) < 2.6) }
  const vivo = () => { const e = estado(); return e.zona !== 'fuera' && e.on && !e.auto && !e.ocupado }
  const calle = () => vivo() && estado().zona === 'calle'
  const golpe = () => { if (!calle()) return false; const a = jefe.golpe(), b = asalto.golpe(); return a || b }
  const rival = () => calle() && asalto.estado.etapa === 'libre' && jefe.invocar(), robo = () => calle() && !jefe.vivo && asalto.empezar()
  const A = {
    luz, corta, golpe, enemigo, pide(q) { pide = q }, objetivo: null, get zona() { return zona }, get pie() { return pie },
    // factores que el juego multiplica al moverse; fuera de la calle y de los lugares valen 1
    get vel() { return zona === 'fuera' ? 1 : evo.factor * (zona === 'calle' ? asalto.factor : 1) }, get salto() { return zona === 'fuera' ? 1 : evo.salto },
    onda() { return vivo() && !estado().vuela && evo.lanzar() },
    // sube de forma. bajar: solo con H, para que tres golpes seguidos no te devuelvan a la base
    forma(bajar) { return vivo() && (evo.forma < 3 || bajar) && evo.subir() },
    toqueLibre() { const n = performance.now(); toques = toques.filter(x => n - x < 650); toques.push(n); if (toques.length >= 3 && !enemigo()) { toques = []; if (A.forma(false)) return true } return golpear() },
    paso(dt) {
      t += dt; const e = estado()
      if (e.zona === 'fuera') { if (zona !== 'fuera') corta(); return }
      if (e.zona === 'lugar' && zona !== 'lugar') cierraCombate()
      zona = e.zona; pie = e.on && !e.auto && !e.ocupado
      if (pide && calle()) { const q = pide; pide = ''; q === 'rival' ? rival() : robo() }
      evo.paso(dt, { libre: pie, corre: pie && J.corre32, salta: pie && !!J.alt, parkour: parkour.activo, ver: !e.auto && J.obj.visible })
      if (zona === 'calle' && e.on) {
        if (jefe.vivo && (e.auto || J.sec)) jefe.retirar()
        if (pie) jefe.paso(dt, { libre: true, corre: J.corre32, puede: asalto.estado.etapa === 'libre' })
        asalto.paso(dt, { libre: !J.sec && !J.silla, auto: e.auto, puede: !jefe.vivo })
      } else asalto.calla()
      // luz compartida: gana el que más alumbra
      let m = null, f = 0; for (const [l, p, y] of [[evo.luz, J.pos, 2.5], [jefe.luz, jefe.grupo.position, 1.6], ...asalto.luces.map(l => [l, l.position, 0])]) if (l.intensity > f) { f = l.intensity; m = [l, p, y] }
      luz.intensity = f; if (m) { luz.color.copy(m[0].color); luz.position.copy(m[1]); luz.position.y += m[2] }
      // aro en el suelo: marca lo que se puede usar, en vez de un cartel en pantalla
      const o = A.objetivo, k = aro.material; k.opacity += ((o ? .30 + .10 * Math.sin(t * 3) : 0) - k.opacity) * Math.min(1, dt * 8); aro.visible = k.opacity > .01; if (o) { aro.position.set(o[0], (o[3] || 0) + .03, o[1]); aro.scale.setScalar(o[2] || .45) }
    }
  }
  addEventListener('keydown', e => {
    if (e.repeat || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '') || e.ctrlKey || e.metaKey || e.altKey || escribe()) return
    if (e.code === 'KeyH') A.forma(true); else if (e.code === 'KeyC') A.onda(); else if (e.code === 'KeyV') { if (vivo()) golpear() }
    else if (e.code === 'KeyJ') jefe.vivo ? jefe.retirar() : rival(); else if (e.code === 'KeyK') asalto.estado.etapa === 'libre' ? robo() : calle() && asalto.cancela()
  })
  return A
}
