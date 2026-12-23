// dmt32.js · Modo DMT de Ciudad 32 (17 dic 2026). Reemplaza al modo viaje (viaje32). Solo three.js r159 (global T), sin red ni archivos.
// Idea: no se pinta nada encima de la pantalla. La ciudad real cambia por dentro: los materiales del juego aprenden un patrón
// fractal y una retícula hexagonal en sus propias paredes y calles, los edificios respiran, el mundo se curva hacia arriba
// y gira en espiral alrededor tuyo, y al final el cielo se abre a un hiperespacio calculado (templo fractal con seres).
// Juego: cruza las puertas de geometría sagrada que aparecen sobre la calle. Cada una baja un nivel de profundidad (0 a 10);
// si dejas de cruzarlas, vuelves despacio a la realidad. En 10 entras 25 s al hiperespacio.
// Teclas: Y prende/apaga, U sonido (zumbido binaural suave, parte apagado hasta que tocas). ?dmt=0 lo quita.
// Seguridad visual: sin destellos (todo cambia a menos de 1 vez por segundo); con "reducir movimiento" no hay giro y el resto es suave.
function dmt32(T, scene, camera, op = {}) {
  const o = Object.assign({ cerca: null, raiz: (typeof document !== 'undefined' ? document.body : null), alto: 3.2, radioPaso: 4.6, hud: true }, op);
  const suave = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const guardado = (() => { try { return JSON.parse(localStorage.getItem('ciudad32-dmt') || '{}'); } catch (e) { return {}; } })();
  const s = { activo: guardado.activo !== false, sonido: !!guardado.sonido, prof: 0, reloj: 0, brecha: 0, pulso: 0, t: 0, record: guardado.record || 0, brechas: guardado.brechas || 0, fase: -1, ultimo: 0,
    dmt: 0, resp: 0, curva: 0, giro: 0, domo: 0 };
  const guardar = () => { try { localStorage.setItem('ciudad32-dmt', JSON.stringify({ activo: s.activo, sonido: s.sonido, record: s.record, brechas: s.brechas })); } catch (e) {} };
  const U = { uDMT: { value: 0 }, uCurva: { value: 0 }, uGiro: { value: 0 }, uResp: { value: 0 }, uTiempo: { value: 0 }, uBrecha: { value: 0 }, uCam: { value: new T.Vector3() } };

  // 1 · La ciudad misma: se parchan los materiales del juego (encadenando lo que ya tuvieran).
  const DECL = 'uniform float uDMT,uCurva,uGiro,uResp,uTiempo,uBrecha;uniform vec3 uCam;varying vec3 vW32;\n';
  const VERT = `#include <project_vertex>
{vec4 w32=vec4(transformed,1.);
#ifdef USE_BATCHING
w32=batchingMatrix*w32;
#endif
#ifdef USE_INSTANCING
w32=instanceMatrix*w32;
#endif
w32=modelMatrix*w32;vW32=w32.xyz;
if(uDMT>.001){
 vec2 d=w32.xz-uCam.xz;float r=length(d);float hy=smoothstep(2.,26.,w32.y);
 w32.xz+=d/max(r,.5)*sin(uTiempo*.55+r*.07+w32.y*.12)*hy*uResp*(.25+w32.y*.025);
 w32.y+=max(w32.y-1.5,0.)*uResp*.06*sin(uTiempo*.43+w32.x*.05+w32.z*.04);
 w32.y+=uCurva*r*r*.0016;
 float a=uGiro*r*.006*(.7+.3*sin(uTiempo*.12)),ca=cos(a),sa=sin(a);d=w32.xz-uCam.xz;
 w32.xz=uCam.xz+vec2(ca*d.x-sa*d.y,sa*d.x+ca*d.y);
 gl_Position=projectionMatrix*viewMatrix*w32;
}}`;
  const FRAG = `if(uDMT>.001){
 vec3 nW=normalize(cross(dFdx(vW32),dFdy(vW32)));vec3 an=abs(nW);
 vec2 q=an.y>max(an.x,an.z)?vW32.xz:(an.x>an.z?vW32.zy:vW32.xy);q*=.16;
 vec2 p=q;float acc=0.,tt=uTiempo*.05;
 for(int i=0;i<5;i++){p=abs(p)-.55;float c=cos(.85+tt),s=sin(.85+tt);p=mat2(c,-s,s,c)*p*1.38;acc+=exp(-abs(p.x)*3.5)+exp(-abs(p.y)*6.)*.5;}
 vec2 h=q*2.4+vec2(tt*.7,0.),r2=vec2(1.,1.7320508),ha=mod(h,r2)-r2*.5,hb=mod(h-r2*.5,r2)-r2*.5,g=dot(ha,ha)<dot(hb,hb)?ha:hb;
 float hex=max(abs(g.x)*.8660254+abs(g.y)*.5,abs(g.y)),borde=smoothstep(.05,0.,abs(hex-.43))*(.5+.5*sin(uTiempo*.4+length(vW32.xz-uCam.xz)*.08));
 float ph=dot(vW32,vec3(.011,.019,.015))+acc*.09-uTiempo*.04;
 vec3 pal=.5+.5*cos(6.2831853*(ph+vec3(0.,.33,.67)));
 float k=uDMT*uDMT;
 gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*(.55+.9*pal),.5*uDMT);
 gl_FragColor.rgb+=pal*(acc*.08+borde*.7)*k*(.5+.5*uBrecha);
}
#include <tonemapping_fragment>`;
  const parchados = new WeakSet(), propios = new WeakSet();
  const apto = (m) => m && (m.isMeshStandardMaterial || m.isMeshBasicMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial) && !m.isShaderMaterial && m.fog !== false && !(m.userData && m.userData.sinDMT);
  const parchar = (m) => {
    if (parchados.has(m) || propios.has(m) || !apto(m)) return; parchados.add(m);
    const previo = m.onBeforeCompile, clave = m.customProgramCacheKey;
    m.onBeforeCompile = function (sh, r) {
      if (previo) previo.call(this, sh, r);
      if (!sh.vertexShader.includes('#include <project_vertex>') || !sh.fragmentShader.includes('#include <tonemapping_fragment>')) return;
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + DECL).replace('#include <project_vertex>', VERT);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + DECL).replace('#include <tonemapping_fragment>', FRAG);
    };
    m.customProgramCacheKey = function () { return (clave ? clave.call(this) : '') + '|dmt32v1'; };
    m.needsUpdate = true;
  };
  // Las piezas grandes y planas (suelo, calles, muros largos) tienen pocos vértices: para que se curven bien se parten en
  // triángulos de 10 m como máximo (copia propia de la geometría; la original no se toca). Una sola vez por geometría.
  const afinadas = new Map(), LADO = 10, TOPE = 90000;
  const afinar = (geo) => {
    if (afinadas.has(geo)) return afinadas.get(geo);
    let res = null;
    try {
      const pos = geo.attributes.position; if (!geo.boundingSphere) geo.computeBoundingSphere();
      if (pos && pos.itemSize === 3 && geo.boundingSphere && geo.boundingSphere.radius > 18 && !geo.morphAttributes.position && pos.count < 20000) {
        const g0 = geo.index ? geo.toNonIndexed() : geo, nombres = Object.keys(g0.attributes).filter(n => !g0.attributes[n].isInterleavedBufferAttribute);
        const at = nombres.map(n => g0.attributes[n]), P = g0.attributes.position, sal = at.map(() => []);
        const grupos = (g0.groups && g0.groups.length ? g0.groups : [{ start: 0, count: P.count, materialIndex: 0 }]).map(gr => ({ start: gr.start, count: gr.count, materialIndex: gr.materialIndex }));
        let tris = 0; const nuevos = [];
        const lee = (a, i) => { const v = []; for (let k = 0; k < a.itemSize; k++) v.push(a.array[i * a.itemSize + k]); return v; };
        const mezcla = (u, v) => u.map((x, k) => (x + v[k]) / 2);
        const largo2 = (u, v) => (u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2 + (u[2] - v[2]) ** 2;
        const partir = (A, B, C, prof) => { // A,B,C: [atributos...] por vértice; posición = índice de 'position'
          const ip = nombres.indexOf('position'), a = A[ip], b = B[ip], c = C[ip];
          const ab = largo2(a, b), bc = largo2(b, c), ca = largo2(c, a), m = Math.max(ab, bc, ca);
          if (m <= LADO * LADO || prof > 14 || tris > TOPE) { [A, B, C].forEach(V => V.forEach((v, k) => sal[k].push(...v))); tris++; return; }
          const M = (X, Y) => X.map((v, k) => mezcla(v, Y[k]));
          if (m === ab) { const D = M(A, B); partir(A, D, C, prof + 1); partir(D, B, C, prof + 1); }
          else if (m === bc) { const D = M(B, C); partir(A, B, D, prof + 1); partir(A, D, C, prof + 1); }
          else { const D = M(C, A); partir(A, B, D, prof + 1); partir(D, B, C, prof + 1); }
        };
        for (const gr of grupos) {
          const ini = tris; const fin = Math.min(P.count, gr.start + gr.count);
          for (let i = gr.start; i + 2 < fin; i += 3) { const V = [i, i + 1, i + 2].map(j => at.map(a => lee(a, j))); partir(V[0], V[1], V[2], 0); }
          nuevos.push({ start: ini * 3, count: (tris - ini) * 3, materialIndex: gr.materialIndex });
        }
        if (tris * 3 > P.count && tris <= TOPE) {
          res = new T.BufferGeometry();
          nombres.forEach((n, k) => { const a = at[k]; const Arr = a.array.constructor; res.setAttribute(n, new T.BufferAttribute(new Arr(sal[k]), a.itemSize, a.normalized)); });
          if (g0.groups && g0.groups.length) nuevos.forEach(gr => res.addGroup(gr.start, gr.count, gr.materialIndex));
          res.computeBoundingSphere(); res.computeBoundingBox();
        }
        if (g0 !== geo) g0.dispose();
      }
    } catch (e) { res = null; }
    afinadas.set(geo, res); return res;
  };
  const grupo = new T.Group(); grupo.name = 'dmt32';
  const revisar = () => scene.traverse(ob => {
    if (!ob.isMesh || ob.isSprite || ob.isSkinnedMesh || ob.renderOrder < 0 || (ob.userData && ob.userData.sinDMT)) return;
    let p = ob; while (p) { if (p === grupo) return; p = p.parent; }
    const ms = Array.isArray(ob.material) ? ob.material : [ob.material];
    if (!ob.isInstancedMesh && !ob.userData.dmt32Afinada && ms.some(apto)) { ob.userData.dmt32Afinada = true; const g = afinar(ob.geometry); if (g) ob.geometry = g; }
    ms.forEach(parchar);
  });

  // 2 · Puertas de geometría sagrada (hexagrama + anillo), sobre la calle.
  const mats = [], puertas = [];
  const geoTri = new T.TorusGeometry(2.7, .09, 6, 3), geoAni = new T.TorusGeometry(3.25, .06, 6, 72), geoNucleo = new T.IcosahedronGeometry(.42, 1);
  for (let i = 0; i < 3; i++) {
    const m = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false });
    m.userData.sinDMT = true; propios.add(m); mats.push(m);
    const g = new T.Group(), a = new T.Mesh(geoTri, m), b = new T.Mesh(geoTri, m), c = new T.Mesh(geoAni, m), n = new T.Mesh(geoNucleo, m);
    a.rotation.z = Math.PI / 2; b.rotation.z = -Math.PI / 2; g.add(a, b, c, n); g.userData = { a, b, c, n, m, fase: i * 2.1 };
    g.traverse(x => { x.userData.sinDMT = true; x.frustumCulled = false; }); grupo.add(g); puertas.push(g);
  }
  const colocar = (g, px, pz, yaw, dist) => {
    const fx = Math.sin(yaw), fz = Math.cos(yaw); let tx = px + fx * dist, tz = pz + fz * dist, dir = yaw;
    if (o.cerca) { try { const c = o.cerca(tx, tz); if (c && isFinite(c.x) && isFinite(c.z) && c.dist < 30) { tx = c.x; tz = c.z; if (isFinite(c.dir)) dir = c.dir; } } catch (e) {} }
    g.position.set(tx, o.alto, tz); g.rotation.set(0, dir, 0); g.userData.vivo = true;
  };

  // 3 · Hiperespacio: cúpula calculada (templo fractal plegado y seres que flotan), tapa el cielo durante la brecha.
  const radioDomo = Math.min(180, (camera.far || 230) * 0.78);
  const domoM = new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, depthTest: true, fog: false, toneMapped: false,
    uniforms: { uT: U.uTiempo, uA: { value: 0 }, uB: U.uBrecha },
    vertexShader: 'varying vec3 vD;void main(){vD=(modelMatrix*vec4(position,0.)).xyz;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uT,uA,uB;varying vec3 vD;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float mapa(vec3 p,out float ser){
 p.z+=uT*1.1;vec3 q=p;float e=1.;
 for(int i=0;i<5;i++){q=abs(q)-vec3(1.25,1.7,1.05);q.xy*=rot(.62+uT*.025);q.xz*=rot(.41);e*=1.42;q*=1.42;}
 float templo=(length(q.xz)-.55)/e;
 vec3 b=p-vec3(0.,1.5,0.);b.xz=mod(b.xz,10.)-5.;b.y-=sin(uT*.35+p.x*.3)*.8;
 float ojo=length(b)-.55-.08*sin(atan(b.z,b.x)*6.+uT*.5);
 float halo=length(vec2(length(b.xz)-1.3,b.y))-.05;
 ser=step(min(ojo,halo),templo);return min(templo,min(ojo,halo));
}
void main(){
 vec3 rd=normalize(vD);float t=1.2,g=0.,ser=0.,sr=0.,hit=0.;
 for(int i=0;i<56;i++){float d=mapa(rd*t,ser);g+=.006/(.03+abs(d)*abs(d)*12.);if(d<.003){sr=ser;hit=1.;break;}t+=max(d*.85,.01);if(t>40.)break;}
 vec3 P=rd*t;float sd;vec2 e=vec2(.004,-.004);
 vec3 n=normalize(e.xyy*mapa(P+e.xyy,sd)+e.yyx*mapa(P+e.yyx,sd)+e.yxy*mapa(P+e.yxy,sd)+e.xxx*mapa(P+e.xxx,sd));
 vec3 pal=.5+.5*cos(6.2831853*(dot(P,vec3(.05,.07,.04))+uT*.03+vec3(0.,.33,.67)));
 vec3 pal2=.5+.5*cos(6.2831853*(t*.03-uT*.02+vec3(.6,.1,.8)));
 float luz=.35+.65*max(dot(n,normalize(vec3(.3,.8,-.5))),0.),borde=pow(1.-max(dot(n,-rd),0.),3.);
 vec3 templo=pal*luz*1.3+pal2*borde*1.6;
 vec3 ser32=vec3(1.,.82,.5)*(.6+.8*borde)+pal2*.6;
 vec3 c=hit>.5?mix(templo,ser32,sr)*exp(-t*.035):pal2*.22;
 c+=pal2*g*.12;
 gl_FragColor=vec4(min(c,vec3(2.5)),uA);
}` });
  propios.add(domoM); domoM.userData.sinDMT = true;
  const domo = new T.Mesh(new T.SphereGeometry(radioDomo, 48, 24), domoM); domo.frustumCulled = false; domo.renderOrder = 50; domo.visible = false; domo.userData.sinDMT = true;
  grupo.add(domo); scene.add(grupo);

  // 4 · Interfaz (arriba al centro: no choca con la barra de abajo del juego).
  const FASES = ['Realidad', 'Despertar', 'Despertar', 'Geometría viva', 'Geometría viva', 'Respiración', 'Curvatura', 'Curvatura', 'Umbral', 'Umbral', 'Hiperespacio'];
  let hud = null, txt = null, boton = null, aviso = null, avisoT = 0;
  if (o.hud && o.raiz) {
    hud = document.createElement('div'); Object.assign(hud.style, { position: 'fixed', top: '8px', left: '50%', transform: 'translateX(-50%)', zIndex: 30, display: 'flex', gap: '8px', alignItems: 'center', font: '600 12px system-ui,sans-serif', color: '#fff', textShadow: '0 1px 3px #000', whiteSpace: 'nowrap' });
    txt = document.createElement('span'); boton = document.createElement('button'); boton.type = 'button';
    Object.assign(boton.style, { font: '600 11px system-ui,sans-serif', padding: '4px 9px', borderRadius: '14px', border: '1px solid rgba(255,255,255,.45)', background: 'rgba(25,8,45,.55)', color: '#fff', cursor: 'pointer' });
    boton.onclick = () => alternar(); hud.append(txt, boton);
    aviso = document.createElement('div'); Object.assign(aviso.style, { position: 'fixed', top: '30%', left: '50%', transform: 'translate(-50%,-50%)', zIndex: 30, pointerEvents: 'none', font: '700 26px system-ui,sans-serif', letterSpacing: '.12em', color: '#fff', textShadow: '0 0 22px #b7f,0 0 4px #000', opacity: 0, transition: 'opacity .9s' });
    o.raiz.append(hud, aviso);
  }
  const avisar = (t) => { if (!aviso) return; aviso.textContent = t; aviso.style.opacity = 1; avisoT = 2.4; };
  const pintar = () => { if (!txt) return; txt.textContent = s.activo ? `DMT 32 · Profundidad ${s.prof}/10 · ${FASES[s.prof]}${s.brecha > 0 ? ' ' + Math.ceil(s.brecha) + ' s' : ''} · récord ${s.record}` : 'DMT 32 apagado (Y)'; boton.textContent = s.activo ? 'Volver a la realidad' : 'Entrar'; };

  // 5 · Sonido: zumbido binaural muy bajo (izquierda 98 Hz, derecha 98 Hz + pulso theta que sube con la profundidad).
  let audio = null;
  const crearAudio = () => {
    if (audio || !s.sonido) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { const ctx = new AC(), master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      const voz = (f, pan, tipo, vol) => { const os = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(); os.type = tipo; os.frequency.value = f; g.gain.value = vol; p.pan.value = pan; os.connect(g).connect(p).connect(master); os.start(); return os; };
      const izq = voz(98, -1, 'sine', .6), der = voz(102, 1, 'sine', .6); voz(147, 0, 'triangle', .12); voz(49, 0, 'sine', .3);
      audio = { ctx, master, der }; } catch (e) { audio = null; }
  };
  const gesto = () => { if (s.sonido) { crearAudio(); if (audio && audio.ctx.state === 'suspended') audio.ctx.resume(); } };
  const tecla = (e) => {
    const tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || (e.target && e.target.isContentEditable)) return;
    if (e.code === 'KeyY') alternar(); else if (e.code === 'KeyU') { s.sonido = !s.sonido; guardar(); if (s.sonido) gesto(); avisar(s.sonido ? 'Sonido DMT' : 'Sin sonido'); }
  };
  if (typeof addEventListener === 'function') { addEventListener('keydown', tecla); addEventListener('pointerdown', gesto); addEventListener('keydown', gesto); }
  function alternar() { s.activo = !s.activo; if (!s.activo) { s.prof = 0; s.brecha = 0; } guardar(); pintar(); avisar(s.activo ? 'DMT 32' : 'Realidad'); if (o.raiz && document.activeElement === boton) boton.blur(); }

  // 6 · Niebla teñida (se respeta la que ponga el juego en cada cuadro).
  const nieblaBase = new T.Color(), nieblaPuesta = new T.Color(), tinte = new T.Color(); let hayBase = false;
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const psico = { dmt: 0, aber: 0, t: 0, curva: 0, onda: 0 };
  let proxRevision = 0, iniciadas = false;
  const api = {
    estado: s, uniforms: U, grupo, psico, puertas, domo,
    revisar,
    forzar(n, brecha) { s.prof = Math.max(0, Math.min(10, n | 0)); s.reloj = 14; if (brecha) { s.brecha = 25; s.prof = 10; } pintar(); },
    paso(px, pz, yaw, dtFijo) {
      const ahora = performance.now(); let dt = dtFijo != null ? dtFijo : (s.ultimo ? (ahora - s.ultimo) / 1000 : 0); s.ultimo = ahora; dt = Math.min(Math.max(dt, 0), dtFijo != null ? 1 : .1);
      s.t += dt; U.uTiempo.value = s.t; U.uCam.value.set(px, 0, pz);
      if (s.t >= proxRevision) { proxRevision = s.t + 1.5; revisar(); }
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      if (!iniciadas) { iniciadas = true; puertas.forEach((g, i) => colocar(g, px, pz, yaw, 38 + i * 36)); }
      if (s.activo) {
        let lejos = 0; puertas.forEach(g => { const dx = g.position.x - px, dz = g.position.z - pz; lejos = Math.max(lejos, dx * fx + dz * fz); });
        for (const g of puertas) {
          const dx = g.position.x - px, dz = g.position.z - pz, d = Math.hypot(dx, dz), ade = dx * fx + dz * fz;
          if (d < o.radioPaso) {
            if (s.brecha <= 0) { s.prof = Math.min(10, s.prof + 1); s.reloj = 14; s.pulso = 1; if (s.prof > s.record) { s.record = s.prof; guardar(); }
              if (s.prof >= 10) { s.brecha = 25; s.brechas++; guardar(); avisar('HIPERESPACIO'); } else avisar(FASES[s.prof]); }
            colocar(g, px, pz, yaw, Math.max(lejos, 40) + 34); lejos += 34;
          } else if (ade < -12 || d > 170) { colocar(g, px, pz, yaw, Math.max(lejos, 40) + 34); lejos += 34; }
        }
        if (s.brecha > 0) { s.brecha -= dt; if (s.brecha <= 0) { s.brecha = 0; s.prof = 4; s.reloj = 14; avisar('Regreso'); } }
        else { s.reloj -= dt; if (s.reloj <= 0 && s.prof > 0) { s.prof--; s.reloj = 4; } }
      }
      const br = s.brecha > 0 ? 1 : 0, P = s.activo ? s.prof : 0, mov = suave ? .35 : 1;
      const obj = { dmt: br ? 1 : Math.min(1, P / 7), resp: (br ? 1 : sm(2, 6, P)) * mov, curva: (br ? 2 : sm(5, 9, P) * .9) * (suave ? .5 : 1), giro: suave ? 0 : (br ? 1.1 : sm(6, 10, P) * .5), domo: br ? 1 : sm(7, 10, P) * .35 };
      const k = 1 - Math.exp(-dt * .7);
      for (const n in obj) s[n] += (obj[n] - s[n]) * k;
      s.pulso = Math.max(0, s.pulso - dt * .6);
      U.uDMT.value = s.dmt; U.uResp.value = s.resp; U.uCurva.value = s.curva; U.uGiro.value = s.giro; U.uBrecha.value += ((br ? 1 : 0) - U.uBrecha.value) * k;
      // Puertas
      const vis = s.activo;
      puertas.forEach((g, i) => {
        g.visible = vis; if (!vis) return; const u = g.userData, d = Math.hypot(g.position.x - px, g.position.z - pz);
        u.a.rotation.z = Math.PI / 2 + s.t * .35 * mov; u.b.rotation.z = -Math.PI / 2 - s.t * .35 * mov; u.n.rotation.set(s.t * .4, s.t * .3, 0);
        u.c.scale.setScalar(1 + .05 * Math.sin(s.t * 1.3 + u.fase) * mov);
        const h = (s.t * .03 + i * .21 + s.prof * .07) % 1; u.m.color.setHSL(h, .85, .6).multiplyScalar(2.2 + 1.5 * s.pulso);
        u.m.opacity = Math.min(1, sm(165, 70, d) * (1 - sm(3, .5, d)) * 1.1);
      });
      // Cúpula
      domoM.uniforms.uA.value = s.domo; domo.visible = s.domo > .01; domo.position.set(camera.position.x, camera.position.y, camera.position.z);
      // Niebla
      if (scene.fog && scene.fog.color) {
        if (!hayBase || !scene.fog.color.equals(nieblaPuesta)) { nieblaBase.copy(scene.fog.color); hayBase = true; }
        tinte.setHSL((s.t * .02) % 1, .7, .35); scene.fog.color.copy(nieblaBase).lerp(tinte, s.dmt * .55); nieblaPuesta.copy(scene.fog.color);
      }
      // Sonido
      if (audio) { const v = s.sonido && s.activo ? .012 + .04 * s.dmt : 0; audio.master.gain.setTargetAtTime(v, audio.ctx.currentTime, .8); audio.der.frequency.setTargetAtTime(98 + 4 + s.prof * .35, audio.ctx.currentTime, 1.5); }
      // Interfaz
      if (avisoT > 0) { avisoT -= dt; if (avisoT <= 0 && aviso) aviso.style.opacity = 0; }
      const f = s.activo ? s.prof : -1; if (f !== s.fase || br) { s.fase = f; pintar(); }
      psico.dmt = s.dmt; psico.aber = .0035 * s.dmt * mov; psico.t = s.t; psico.curva = s.curva; psico.onda = suave ? 0 : s.dmt * .5;
      return psico;
    },
    dispose() { if (typeof removeEventListener === 'function') { removeEventListener('keydown', tecla); removeEventListener('pointerdown', gesto); removeEventListener('keydown', gesto); }
      scene.remove(grupo); [geoTri, geoAni, geoNucleo, domo.geometry].forEach(g => g.dispose()); mats.forEach(m => m.dispose()); domoM.dispose(); if (hud) hud.remove(); if (aviso) aviso.remove(); if (audio) audio.ctx.close(); }
  };
  revisar(); pintar();
  return api;
}
if (typeof window !== 'undefined') window.dmt32 = dmt32;
