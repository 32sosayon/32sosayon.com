// kit32: piezas para levantar lugares recorribles con luz calculada antes (sin luces extra en tiempo real).
// Todo recibe T (three) por parametro: asi el mismo codigo corre en el juego y en node para hornear la luz.
export const azar32 = s => () => (s = s + 0x6D2B79F5 | 0, (n => ((n ^ n >>> 14) >>> 0) / 4294967296)((n => n + Math.imul(n ^ n >>> 7, 61 | n) ^ n)(Math.imul(s ^ s >>> 15, 1 | s))))
export function crearKit32(T) {
  const cubos = new Map(), oclu = [], luces = [], cajas = [], V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
  const M0 = new T.Matrix4(), Q0 = new T.Quaternion(), E0 = new T.Euler(), v = V(), n = V(), NM = new T.Matrix3()
  const mat = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? V(...s) : V(s, s, s))
  // junta geometrias por material; uv en metros cuando se pide
  function pon(m, g, mx, o = {}) {
    let b = cubos.get(m); if (!b) cubos.set(m, b = { p: [], n: [], uv: [], c: [], i: [], luz: [] })
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, base = b.p.length / 3; NM.getNormalMatrix(mx)
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mx); n.fromBufferAttribute(N, i).applyMatrix3(NM).normalize(); b.p.push(v.x, v.y, v.z); b.n.push(n.x, n.y, n.z)
      if (o.uvm) { const a = Math.abs(n.x), e = Math.abs(n.y), f = Math.abs(n.z), k = 1 / o.uvm; if (e >= a && e >= f) b.uv.push(v.x * k, v.z * k); else if (a > f) b.uv.push(v.z * k, v.y * k); else b.uv.push(v.x * k, v.y * k) } else U ? b.uv.push(U.getX(i), U.getY(i)) : b.uv.push(0, 0)
      const c = o.c || [1, 1, 1]; b.c.push(c[0], c[1], c[2]); b.luz.push(o.brillo ?? -1) }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) b.i.push(base + i)
  }
  // caja centrada en x,z con base en y; o: ry, sub (lado max del triangulo), choca, bajo, sombra, c, uvm
  function caja(m, x, y, z, w, h, d, o = {}) {
    const s = o.sub || 9, q = l => Math.max(1, Math.min(48, Math.ceil(l / s))), g = new T.BoxGeometry(w, h, d, q(w), q(h), q(d)); pon(m, g, mat(x, y + h / 2, z, o.rx || 0, o.ry || 0, o.rz || 0), o)
    if (o.sombra !== false && w * h * d > .0015 && Math.max(w, h, d) > .3) oclu.push([x, y + h / 2, z, w / 2, h / 2, d / 2, o.ry || 0])
    if (o.choca) { const c = Math.abs(Math.cos(o.ry || 0)), e = Math.abs(Math.sin(o.ry || 0)), a = (w * c + d * e) / 2, b = (w * e + d * c) / 2; cajas.push([x - a, z - b, x + a, z + b, o.bajo ? 1 : 0]) }
  }
  const plano = (m, x, y, z, w, d, o = {}) => { const s = o.sub || .5, g = new T.PlaneGeometry(w, d, Math.min(90, Math.ceil(w / s)), Math.min(90, Math.ceil(d / s))); pon(m, g, mat(x, y, z, o.rx ?? -Math.PI / 2, o.ry || 0, 0), o) }
  const cil = (m, x, y, z, r1, r2, h, o = {}) => { pon(m, new T.CylinderGeometry(r1, r2, h, o.seg || 16, o.alto || 1, !!o.abierto), mat(x, y + h / 2, z, o.rx || 0, o.ry || 0, o.rz || 0), o); if (o.sombra !== false && r1 > .1) oclu.push([x, y + h / 2, z, r1 * .85, h / 2, r1 * .85, 0]) }
  const torno = (m, x, y, z, per, o = {}) => pon(m, new T.LatheGeometry(per.map(p => new T.Vector2(p[0], p[1])), o.seg || 24), mat(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0, o.s || 1), o)
  const bola = (m, x, y, z, r, o = {}) => pon(m, new T.SphereGeometry(1, o.seg || 20, o.alto || 14), mat(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0, Array.isArray(r) ? r : [r, r, r]), o)
  const tubo = (m, pts, r, o = {}) => { const c = new T.CatmullRomCurve3(pts.map(p => V(...p)), !!o.cerrado, 'catmullrom', o.ten ?? .5); pon(m, new T.TubeGeometry(c, o.n || pts.length * 6, r, o.seg || 8, !!o.cerrado), o.mx || M0.identity().clone(), o) }
  // cojin: caja redondeada con panza
  const cojin = (m, x, y, z, w, h, d, o = {}) => { const g = new T.BoxGeometry(1, 1, 1, o.q || 8, o.q2 || 5, o.q || 8), P = g.attributes.position, r = o.r ?? .28, a = V(); for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i); const b = a.clone().multiplyScalar(2), L = Math.pow(Math.abs(b.x) ** (1 / r) + Math.abs(b.y) ** (1 / r) + Math.abs(b.z) ** (1 / r), r); b.multiplyScalar(.5 / Math.max(L, .5)); let ex = 1; if (o.costura) { const u = a.x * w / o.costura, t = a.z * d / o.costura, e = Math.min(Math.abs(((u + t) % 1 + 1) % 1 - .5), Math.abs(((u - t) % 1 + 1) % 1 - .5)); ex = 1 - .0 * e } P.setXYZ(i, b.x * w * ex, b.y * h, b.z * d) } g.computeVertexNormals(); pon(m, g, mat(x, y + h / 2, z, o.rx || 0, o.ry || 0, o.rz || 0), o); if (o.sombra !== false && w * h * d > .01) oclu.push([x, y + h / 2, z, w * .45, h * .45, d * .45, o.ry || 0]) }
  const luz = (x, y, z, k, r, g, b, o = {}) => luces.push({ x, y, z, k, r, g, b, R: o.R || 14, s: o.sombra !== false, viva: o.viva !== false, dir: o.dir || null, cono: o.cono ?? -2 })
  // rayo contra cajas giradas
  const tapa = (x, y, z, dx, dy, dz, L, lista) => { for (const b of lista) { let ox = x - b[0], oy = y - b[1], oz = z - b[2], ex = dx, ez = dz; if (b[6]) { const c = Math.cos(b[6]), s = Math.sin(b[6]), a = ox * c - oz * s; oz = ox * s + oz * c; ox = a; const e = ex * c - ez * s; ez = ex * s + ez * c; ex = e }
      let t0 = .02, t1 = L; const eje = (o, d, h) => { if (Math.abs(d) < 1e-6) return Math.abs(o) <= h; let a = (-h - o) / d, e = (h - o) / d; if (a > e) { const q = a; a = e; e = q } if (a > t0) t0 = a; if (e < t1) t1 = e; return t0 <= t1 }
      if (eje(ox, ex, b[3]) && eje(oy, dy, b[4]) && eje(oz, ez, b[5]) && t1 - t0 > .004) return true } return false }
  // calcula la luz de cada vertice: directa con sombra + rebote del suelo + oclusion ambiental
  function hornea({ amb = [.02, .02, .03], amb2 = [.02, .015, .015], rayos = 14, fino = true, rebote = .10 } = {}) {
    const sal = {}, R = azar32(7), dirs = Array.from({ length: rayos }, (_, i) => { const a = i * 2.39996, h = (i + .5) / rayos, r = Math.sqrt(1 - h * h * .98); return [Math.cos(a) * r, h, Math.sin(a) * r] })
    for (const [m, b] of cubos) { const c = b.p.length / 3, o = new Uint8Array(c * 3)
      for (let i = 0; i < c; i++) { const nx = b.n[i * 3], ny = b.n[i * 3 + 1], nz = b.n[i * 3 + 2], x = b.p[i * 3] + nx * .03, y = b.p[i * 3 + 1] + ny * .03, z = b.p[i * 3 + 2] + nz * .03; let r, g, e
        if (b.luz[i] >= 0) r = g = e = b.luz[i]; else { const h = ny * .5 + .5; let ao = 1
          if (fino) { const cer = oclu.filter(q => Math.abs(q[0] - x) < 1.6 + q[3] + q[5] && Math.abs(q[1] - y) < 1.6 + q[4] && Math.abs(q[2] - z) < 1.6 + q[3] + q[5]); let f = 0; const ux = Math.abs(ny) > .9 ? 1 : 0, uy = Math.abs(ny) > .9 ? 0 : 1; let ax = uy * nz, ay = -ux * nz, az = ux * ny - uy * nx; const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax; for (const d of dirs) { const X = ax * d[0] + nx * d[1] + bx * d[2], Y = ay * d[0] + ny * d[1] + by * d[2], Z = az * d[0] + nz * d[1] + bz * d[2]; if (tapa(x, y, z, X, Y, Z, 1.5, cer) || Y < 0 && y + Y * 1.5 < 0) f++ } ao = 1 - .82 * f / rayos }
          r = (amb2[0] + (amb[0] - amb2[0]) * h) * ao; g = (amb2[1] + (amb[1] - amb2[1]) * h) * ao; e = (amb2[2] + (amb[2] - amb2[2]) * h) * ao
          for (const L of luces) { let dx = L.x - x, dy = L.y - y, dz = L.z - z; const d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2); if (d > L.R) continue; dx /= d; dy /= d; dz /= d; const nl = nx * dx + ny * dy + nz * dz; const w = Math.max(0, 1 - (d / L.R) ** 4) ** 2; let k = L.k * w / (d2 + .12); if (L.dir) { const q = -(dx * L.dir[0] + dy * L.dir[1] + dz * L.dir[2]); k *= Math.max(0, Math.min(1, (q - L.cono) / .25)) } if (k < .0004) continue; let s = Math.max(0, nl); if (s > 0 && L.s && fino && tapa(x, y, z, dx, dy, dz, d - .25, oclu)) s = 0; s = s + rebote * ao * (.5 + .5 * nl); r += L.r * k * s; g += L.g * k * s; e += L.b * k * s } }
        o[i * 3] = Math.min(255, Math.sqrt(Math.max(0, r) / 4) * 255 + R() * .9); o[i * 3 + 1] = Math.min(255, Math.sqrt(Math.max(0, g) / 4) * 255 + R() * .9); o[i * 3 + 2] = Math.min(255, Math.sqrt(Math.max(0, e) / 4) * 255 + R() * .9) }
      sal[m] = o } return sal }
  function mallas(mats, luz) { const l = []; for (const [m, b] of cubos) { const M = mats[m]; if (!M) throw new Error('kit32: falta material ' + m); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(b.p), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(b.n), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(b.uv), 2)); g.setIndex(b.p.length / 3 > 65535 ? new T.BufferAttribute(new Uint32Array(b.i), 1) : new T.BufferAttribute(new Uint16Array(b.i), 1)); g.setAttribute('luz32', new T.BufferAttribute(luz[m], 3, true)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(b.c), 3)); const q = new T.Mesh(g, M); q.name = m; q.matrixAutoUpdate = false; l.push(q) } return l }
  const cuenta = () => { let c = 0, t = 0; for (const b of cubos.values()) { c += b.p.length / 3; t += b.i.length / 3 } return { vertices: c, triangulos: t, oclu: oclu.length, luces: luces.length } }
  // orden fijo de materiales para guardar y leer la luz en un solo archivo
  const empaca = o => { let c = 0; for (const m of cubos.keys()) c += o[m].length; const u = new Uint8Array(c); c = 0; for (const m of cubos.keys()) { u.set(o[m], c); c += o[m].length } return u }
  const desempaca = u => { let c = 0; const o = {}; for (const [m, b] of cubos) { o[m] = u.subarray(c, c += b.p.length); } if (c !== u.length) return null; return o }
  return { T, V, mat, pon, caja, plano, cil, torno, bola, tubo, cojin, luz, hornea, mallas, cuenta, empaca, desempaca, cubos, oclu, luces, cajas }
}
// material con la luz ya calculada; brilla: reflejo suave del entorno; pulso: uniforme para encender y apagar
export function materialLuz32(T, { color = 0xffffff, map = null, env = null, brilla = 0, lado, alfa = 0, transp = false, extra = '' } = {}) {
  const m = new T.MeshBasicMaterial({ color, map, vertexColors: true, side: lado ?? T.FrontSide, alphaTest: alfa, transparent: transp })
  if (env) { m.envMap = env; m.combine = T.AddOperation; m.reflectivity = brilla }
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec3 luz32;varying vec3 vL32;void main() {vL32=luz32;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vL32;void main() {').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vL32*vL32*4.;' + extra) }
  m.customProgramCacheKey = () => 'luz32' + extra; return m }
// pelaje por capas: sirve para el peluche y la alfombra
export function pelo32(T, g, { color = 0xff5fae, capas = 10, largo = .05, dens = 60, luzA = null, sobre = [1, .75, .9] } = {}) {
  const G = new T.Group(), n = 128, d = new Uint8Array(n * n * 4), r = azar32(3); for (let i = 0; i < n * n; i++) { const a = r() * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = a; d[i * 4 + 3] = 255 } const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true
  for (let i = 0; i < capas; i++) { const h = i / (capas - 1), m = new T.MeshBasicMaterial({ color }); m.onBeforeCompile = s => { s.uniforms.rui = { value: t }; s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec3 luz32;varying vec3 vL32,vN32,vW32;varying vec2 vU32;void main() {vL32=luz32;vU32=uv;vN32=normalize(mat3(modelMatrix)*normal);').replace('#include <begin_vertex>', `vec3 transformed=position+normal*${(h * largo).toFixed(5)}+vec3(sin(position.y*31.+position.x*17.),-1.2,cos(position.x*23.+position.z*19.))*${(h * h * largo * .35).toFixed(5)};vW32=(modelMatrix*vec4(transformed,1.)).xyz;`); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vL32,vN32,vW32;varying vec2 vU32;uniform sampler2D rui;void main() {').replace('#include <color_fragment>', `float q32=texture2D(rui,vU32*${dens.toFixed(1)}/128.*8.).r;${i ? `if(q32<${(.25 + h * .62).toFixed(3)})discard;` : ''}float ro32=pow(1.-abs(dot(normalize(vN32),normalize(cameraPosition-vW32))),2.);diffuseColor.rgb*=vL32*vL32*4.*(${(.35 + .75 * h).toFixed(3)}+.5*q32*${h.toFixed(3)});diffuseColor.rgb+=vL32*vL32*vec3(${sobre})*ro32*${(h * .9).toFixed(3)};`) }; m.customProgramCacheKey = () => 'pelo32' + i + '_' + largo + '_' + dens; const o = new T.Mesh(g, m); o.matrixAutoUpdate = false; if (i) o.userData.sombra = 1; G.add(o) }
  return G }
