// Órbita 32: Saturno como referente en el cielo de Ciudad 32.
// Archivo aparte: no cambia nada de lo aprobado. Se activa con saturno32(T, scene).
// T = three.js, scene = escena del juego. Devuelve el grupo, o null si ya existe.
export function saturno32(T, scene, opciones = {}) {
  if (scene.getObjectByName('saturno32')) return null;
  const { distancia = 1800, tamano = 120, alto = 520, azimut = 2.4 } = opciones;
  const grupo = new T.Group(); grupo.name = 'saturno32';

  // Planeta: bandas suaves pintadas en un canvas (sin descargas).
  const c = document.createElement('canvas'); c.width = 8; c.height = 256;
  const x = c.getContext('2d');
  for (let y = 0; y < 256; y++) {
    const b = Math.sin(y * 0.11) * 0.5 + Math.sin(y * 0.37) * 0.25;
    const l = 196 + b * 22; x.fillStyle = `rgb(${l | 0},${(l * 0.86) | 0},${(l * 0.62) | 0})`;
    x.fillRect(0, y, 8, 1);
  }
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const planeta = new T.Mesh(new T.SphereGeometry(tamano, 48, 32),
    new T.MeshBasicMaterial({ map: tex, fog: false }));

  // Anillos con huecos (división de Cassini) y algo de transparencia.
  const r = document.createElement('canvas'); r.width = 256; r.height = 4;
  const rx = r.getContext('2d');
  for (let i = 0; i < 256; i++) {
    const t = i / 255, hueco = t > 0.62 && t < 0.67 ? 0.08 : 1;
    const a = (0.35 + 0.45 * Math.abs(Math.sin(t * 40))) * hueco * (t < 0.04 || t > 0.97 ? 0 : 1);
    rx.fillStyle = `rgba(214,196,160,${a.toFixed(3)})`; rx.fillRect(i, 0, 1, 4);
  }
  const rtex = new T.CanvasTexture(r); rtex.colorSpace = T.SRGBColorSpace;
  const geo = new T.RingGeometry(tamano * 1.25, tamano * 2.3, 128, 1);
  const pos = geo.attributes.position, uv = geo.attributes.uv, v = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    uv.setXY(i, (v.length() - tamano * 1.25) / (tamano * 1.05), 0.5);
  }
  const anillos = new T.Mesh(geo, new T.MeshBasicMaterial({
    map: rtex, transparent: true, side: T.DoubleSide, depthWrite: false, fog: false }));
  anillos.rotation.x = -Math.PI / 2 + 0.45;

  grupo.add(planeta, anillos);
  grupo.rotation.z = 0.35;
  grupo.position.set(Math.cos(azimut) * distancia, alto, Math.sin(azimut) * distancia);
  grupo.renderOrder = -1;
  scene.add(grupo);

  // Sigue a la cámara para que quede siempre en el cielo, como un astro.
  grupo.userData.seguir = camara => {
    grupo.position.set(camara.position.x + Math.cos(azimut) * distancia, alto,
                       camara.position.z + Math.sin(azimut) * distancia);
  };
  return grupo;
}
