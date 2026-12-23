// Laboratorio de realismo · calle tipo Ciudad 32 (Santiago, tarde) hecha solo con three.js r159.
// Parámetros: ?modo=antes|despues|ao  &w=&h=  &cuadros=N (para medir)  &hora=tarde|noche
(function () {
  const T = THREE, Q = new URLSearchParams(location.search);
  const modo = Q.get('modo') || 'despues', W = +Q.get('w') || innerWidth, H = +Q.get('h') || innerHeight, N = +Q.get('cuadros') || 12;
  const noche = Q.get('hora') === 'noche';
  const gl = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  gl.setPixelRatio(1); gl.setSize(W, H); document.body.appendChild(gl.domElement);
  gl.outputColorSpace = T.SRGBColorSpace; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = noche ? 0.9 : 1.08;
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(); scene.fog = new T.Fog(noche ? 0x1a2030 : 0xc6b39a, 90, 205);
  const camera = new T.PerspectiveCamera(65, W / H, .08, 230); camera.position.set(-2.2, 1.7, 44); camera.lookAt(1.5, 5, -40);
  let sem = 32; const rnd = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
  const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
  // Cielo: degradado (sin fog) y luz de entorno hecha con el mismo cielo.
  const cieloMat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new T.Color(noche ? 0x05070f : 0x6f9fd6) }, b: { value: new T.Color(noche ? 0x1c2436 : 0xf1dcc0) } },
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 a,b;varying vec3 p;void main(){float y=normalize(p).y;gl_FragColor=vec4(mix(b,a,smoothstep(-.02,.55,y))*(y<0.?.55:1.),1.);\n#include <colorspace_fragment>\n}' });
  const cielo = new T.Mesh(new T.SphereGeometry(200, 32, 16), cieloMat); cielo.renderOrder = -2; cielo.onBeforeRender = (r, s, c) => { cielo.position.copy(c.position); cielo.updateMatrixWorld(); }; cielo.frustumCulled = false; scene.add(cielo);
  const pm = new T.PMREMGenerator(gl); const envEsc = new T.Scene(); envEsc.add(new T.Mesh(new T.SphereGeometry(10, 32, 16), cieloMat.clone()));
  scene.environment = pm.fromScene(envEsc, 0.04).texture; pm.dispose();
  // Luces como en el juego: sol cálido + hemisferio.
  const sol = new T.DirectionalLight(noche ? 0x8899cc : 0xffe0af, noche ? 0.25 : 2.3); sol.position.set(-50, 65, -30); if (Q.get('sol') === 'frente') sol.position.set(8, 16, -120); sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -64, right: 64, top: 64, bottom: -64, near: 1, far: 220 }); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.03; sol.shadow.radius = 2;
  sol.target.position.set(0, 0, 0); scene.add(sol, sol.target, new T.HemisphereLight(noche ? 0x334466 : 0xbcd2f0, noche ? 0x111111 : 0x6b5a45, noche ? 0.25 : 0.55));
  // Materiales
  const asfaltoT = lienzo(256, 256, (g, w, h) => { g.fillStyle = '#3c3d3f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = 45 + rnd() * 40 | 0; g.fillStyle = `rgb(${v},${v},${v + 2})`; g.fillRect(rnd() * w, rnd() * h, 1.4, 1.4); } });
  asfaltoT.repeat.set(4, 60); asfaltoT.colorSpace = T.SRGBColorSpace;
  const vereda = new T.MeshStandardMaterial({ color: 0xa89f92, roughness: .92 });
  const asfalto = new T.MeshStandardMaterial({ map: asfaltoT, roughness: .82, metalness: 0 });
  const piso = (w, d, m, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, .3, d), m); o.position.set(x, y - .15, z); o.receiveShadow = true; scene.add(o); return o; };
  piso(14, 300, asfalto, 0, 0, -60); piso(5, 300, vereda, -9.5, .16, -60); piso(5, 300, vereda, 9.5, .16, -60); piso(400, 400, new T.MeshStandardMaterial({ color: 0x8d8573, roughness: 1 }), 0, -.02, -60);
  const lineaM = new T.MeshStandardMaterial({ color: 0xe8e2d0, roughness: .6 });
  for (let z = 40; z > -200; z -= 9) { const l = new T.Mesh(new T.BoxGeometry(.16, .02, 4), lineaM); l.position.set(0, .01, z); scene.add(l); }
  // Fachadas: color + rugosidad por ventana (vidrio liso, muro áspero)
  const fachada = (tono, pisos, cols) => {
    const fondo = `hsl(${tono[0]},${tono[1]}%,${tono[2]}%)`; const cEm = document.createElement('canvas'); cEm.width = 256; cEm.height = 512; const em = cEm.getContext('2d');
    const col = lienzo(256, 512, (g, w, h) => { g.fillStyle = fondo; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * .05})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
      const pw = w / cols, ph = h / pisos; em.fillStyle = '#000'; em.fillRect(0, 0, w, h); for (let y = 0; y < pisos; y++) for (let x = 0; x < cols; x++) { const luz = noche && rnd() < .35; if (luz) { em.fillStyle = '#ffcf86'; em.fillRect(x * pw + pw * .18, y * ph + ph * .22, pw * .64, ph * .56); } g.fillStyle = luz ? '#ffcf86' : `rgb(${40 + rnd() * 25},${55 + rnd() * 25},${70 + rnd() * 30})`; g.fillRect(x * pw + pw * .18, y * ph + ph * .22, pw * .64, ph * .56); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x * pw + pw * .16, y * ph + ph * .78, pw * .68, ph * .05); } });
    col.colorSpace = T.SRGBColorSpace;
    const rug = lienzo(256, 512, (g, w, h) => { g.fillStyle = '#e0e0e0'; g.fillRect(0, 0, w, h); const pw = w / cols, ph = h / pisos; g.fillStyle = '#202020'; for (let y = 0; y < pisos; y++) for (let x = 0; x < cols; x++) g.fillRect(x * pw + pw * .18, y * ph + ph * .22, pw * .64, ph * .56); });
        const m = new T.MeshStandardMaterial({ map: col, roughnessMap: rug, roughness: 1, metalness: 0.05 });
    if (noche) { const te = new T.CanvasTexture(cEm); te.colorSpace = T.SRGBColorSpace; m.emissiveMap = te; m.emissive = new T.Color(0xffffff); m.emissiveIntensity = 1.6; }
    return m;
  };
  const tonos = [[30, 25, 62], [12, 30, 55], [200, 8, 60], [40, 18, 72], [0, 0, 70], [25, 35, 48], [210, 12, 45]];
  const techo = new T.MeshStandardMaterial({ color: 0x55504a, roughness: .95 });
  for (const lado of [-1, 1]) for (let z = 36; z > -190;) {
    const ancho = 10 + rnd() * 14, alto = 8 + rnd() * (rnd() < .2 ? 50 : 22), fondo = 14 + rnd() * 10;
    const pisos = Math.max(2, Math.round(alto / 3.2)), cols = Math.max(2, Math.round(ancho / 3));
    const fm = fachada(tonos[(rnd() * tonos.length) | 0], pisos, cols);
    const b = new T.Mesh(new T.BoxGeometry(fondo, alto, ancho), [fm, fm, techo, techo, fm, fm]);
    b.position.set(lado * (12 + fondo / 2), alto / 2, z - ancho / 2); b.castShadow = b.receiveShadow = true; scene.add(b);
    z -= ancho + (rnd() < .3 ? 3 : 0.2);
  }
  // Árboles, postes y autos
  const tronco = new T.MeshStandardMaterial({ color: 0x4a3a2a, roughness: .95 }), hoja = new T.MeshStandardMaterial({ color: 0x4f6b2e, roughness: .9 });
  const poste = new T.MeshStandardMaterial({ color: 0x2b2d30, roughness: .5, metalness: .7 });
  for (const lado of [-1, 1]) for (let z = 30; z > -170; z -= 16) {
    const x = lado * 8.6, tr = new T.Mesh(new T.CylinderGeometry(.14, .2, 3.2, 8), tronco); tr.position.set(x, 1.6, z + lado * 3); tr.castShadow = true; scene.add(tr);
    for (let k = 0; k < 4; k++) { const c = new T.Mesh(new T.IcosahedronGeometry(1.1 + rnd() * .7, 1), hoja); c.position.set(x + (rnd() - .5) * 1.6, 3.6 + rnd() * 1.4, z + lado * 3 + (rnd() - .5) * 1.6); c.castShadow = c.receiveShadow = true; scene.add(c); }
    const p = new T.Mesh(new T.CylinderGeometry(.07, .09, 6.5, 8), poste); p.position.set(lado * 7.4, 3.25, z - 6); p.castShadow = true; scene.add(p);
    const foco = new T.Mesh(new T.BoxGeometry(.5, .12, .25), new T.MeshStandardMaterial({ color: 0x222222, emissive: noche ? 0xffc977 : 0x000000, emissiveIntensity: 6 })); foco.position.set(lado * 6.9, 6.45, z - 6); scene.add(foco);
  }
  const colores = [0xb3201b, 0x1d3f7a, 0xd8d8d2, 0x111214, 0x6d6f73, 0x8a6b2f];
  for (let i = 0; i < 9; i++) {
    const m = new T.MeshPhysicalMaterial({ color: colores[i % colores.length], metalness: .55, roughness: .32, clearcoat: 1, clearcoatRoughness: .08 });
    const g = new T.Group(), cuerpo = new T.Mesh(new T.BoxGeometry(1.8, .75, 4.3), m); cuerpo.position.y = .62; const cab = new T.Mesh(new T.BoxGeometry(1.6, .6, 2.2), new T.MeshPhysicalMaterial({ color: 0x15191e, metalness: .2, roughness: .05, clearcoat: 1 })); cab.position.set(0, 1.25, -.2);
    g.add(cuerpo, cab); for (const [x, z] of [[-.85, 1.4], [.85, 1.4], [-.85, -1.4], [.85, -1.4]]) { const r = new T.Mesh(new T.CylinderGeometry(.34, .34, .24, 16), new T.MeshStandardMaterial({ color: 0x111111, roughness: .8 })); r.rotation.z = Math.PI / 2; r.position.set(x, .34, z); g.add(r); }
    g.traverse(o => { o.castShadow = o.receiveShadow = true; }); g.position.set((i % 2 ? 1 : -1) * (3.2 + rnd()), 0, 20 - i * 17 - rnd() * 5); scene.add(g);
  }
  scene.traverse(o => { if (o.material && !Array.isArray(o.material) && o.material.isMeshStandardMaterial) o.material.envMapIntensity = .45; if (Array.isArray(o.material)) o.material.forEach(m => m.envMapIntensity = .45); });
  // Render y medición
  let p = null; if (modo !== 'antes') p = post32(T, gl, scene, camera, { auto: false });
  const glc = gl.getContext(), px = new Uint8Array(4);
  // ?dmt=0..10: modo DMT (dmt32) con la profundidad forzada; 11 abre el hiperespacio. La cámara mira hacia -z (yaw = PI).
  if (p) p.sol = sol;
  const nd = Q.get('dmt'); let v = null;
  if (nd !== null && window.dmt32) {
    v = dmt32(T, scene, camera, { hud: false }); v.estado.activo = true; v.forzar(+nd, +nd > 10); v.estado.reloj = 1e9; if (+nd > 10) v.estado.brecha = 1e9;
    for (let i = 0; i < 40; i++) v.paso(camera.position.x, camera.position.z, Math.PI, .5);
    if (Q.get('soloDomo')) { scene.children.forEach(c => { if (c !== v.grupo) c.visible = false; }); scene.fog = null; }
    v.estado.t = +Q.get('t') || 37; v.paso(camera.position.x, camera.position.z, Math.PI, 0); if (p) p.psico = v.psico;
  }
  const cuadro = () => { if (modo === 'ao' && p) p.verAO(); else if (p) p.render(); else gl.render(scene, camera); glc.readPixels(0, 0, 1, 1, glc.RGBA, glc.UNSIGNED_BYTE, px); };
  try {
    cuadro(); cuadro();
    const t0 = performance.now(); for (let i = 0; i < N; i++) cuadro(); const ms = (performance.now() - t0) / N;
    cuadro(); document.title = 'listo ' + modo + ' ms=' + ms.toFixed(1) + ' post=' + (p ? 'si' : 'no') + (v ? ' dmt=' + v.psico.dmt.toFixed(2) + ' curva=' + v.psico.curva.toFixed(2) + ' prof=' + v.estado.prof : '') + (p ? ' nivel=' + p.nivel : '');
  } catch (e) { document.title = 'error ' + e.message; }
})();
