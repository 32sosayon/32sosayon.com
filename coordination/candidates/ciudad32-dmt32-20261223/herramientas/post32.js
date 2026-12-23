// post32.js · Postproceso de Ciudad 32 (laboratorio de realismo, 16 dic 2026).
// Solo usa three.js r159 (el mismo del juego, global THREE / T). Sin red, sin texturas externas.
// Pasos: escena en HDR (media precisión) -> normal y distancia a media resolución -> oclusión ambiental (filtrada)
//        -> resplandor suave de luces fuertes (cadena de 5 niveles) -> suavizado de bordes (FXAA corto)
//        -> mapeo de tonos ACES y sRGB del propio renderer -> viñeta y grano muy suaves.
// Ronda 18 (17 dic): rayos de sol volumétricos entre edificios (api.sol = luz del sol) y efecto de cámara del modo DMT (api.psico de dmt32).
// Uso: const p=post32(T,gl,scene,camera,{...}); en el bucle: p ? p.render() : gl.render(scene,camera);
function post32(T, gl, scene, camera, op = {}) {
  const o = Object.assign({ aoRadio: 1.6, aoFuerza: 0.7, bloom: 0.05, umbral: 1.1, vineta: 0.22, grano: 0.012, fxaa: true, rayos: 0.42 }, op);
  if (!gl.capabilities || !gl.capabilities.isWebGL2) return null;
  const hdr = gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float');
  const tipo = hdr ? T.HalfFloatType : T.UnsignedByteType;
  const rt = new T.WebGLRenderTarget(4, 4, { type: tipo, depthBuffer: true });
  // Normal (vista) y distancia en un pase propio a media resolución: no depende de la precisión del búfer de profundidad.
  const tipoND = gl.extensions.has('EXT_color_buffer_float') ? T.FloatType : tipo;
  const rtND = new T.WebGLRenderTarget(4, 4, { type: tipoND, depthBuffer: true, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  const mND = new T.ShaderMaterial({ side: T.DoubleSide,
    vertexShader: '#include <common>\n#include <batching_pars_vertex>\n#include <morphtarget_pars_vertex>\n#include <skinning_pars_vertex>\nvarying vec3 vN32;varying float vZ32;\nvoid main(){\n#include <batching_vertex>\n#include <beginnormal_vertex>\n#include <morphnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <defaultnormal_vertex>\n#include <begin_vertex>\n#include <morphtarget_vertex>\n#include <skinning_vertex>\n#include <project_vertex>\nvN32=normalize(transformedNormal);vZ32=-mvPosition.z;}',
    fragmentShader: 'varying vec3 vN32;varying float vZ32;void main(){vec3 n=normalize(vN32);if(!gl_FrontFacing)n=-n;gl_FragColor=vec4(n,vZ32);}' });
  const plano = { type: T.UnsignedByteType, depthBuffer: false };
  const rtAO = new T.WebGLRenderTarget(4, 4, plano), rtAO2 = new T.WebGLRenderTarget(4, 4, plano);
  const rtR = new T.WebGLRenderTarget(4, 4, { type: tipo, depthBuffer: false });
  const NB = 5, rtB = [];
  for (let i = 0; i < NB; i++) rtB.push(new T.WebGLRenderTarget(4, 4, { type: tipo, depthBuffer: false }));
  const camO = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), escO = new T.Scene();
  const malla = new T.Mesh(new T.PlaneGeometry(2, 2)); malla.frustumCulled = false; escO.add(malla);
  const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const HASH = 'float h32p(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}\n';
  const mat = (u, fs, extra = {}) => new T.ShaderMaterial(Object.assign({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false }, extra));
  const POS = 'vec4 nd32(vec2 uv){return texture2D(tND,uv);}vec3 pv32(vec2 uv,float z){return vec3((uv*2.-1.)/vec2(uProj[0][0],uProj[1][1])*z,-z);}\n';

  // Oclusión tipo "Alchemy": solo oscurece donde hay geometría delante de la superficie (planos limpios quedan sin bandas).
  const mAO = mat({ tND: { value: rtND.texture }, uProj: { value: new T.Matrix4() }, uRadio: { value: o.aoRadio } },
    'uniform sampler2D tND;uniform mat4 uProj;uniform float uRadio;varying vec2 vUv;\n' + POS + HASH + `
void main(){
 vec4 c=nd32(vUv); if(c.a<=0.){gl_FragColor=vec4(1.);return;}
 float dist=c.a; vec3 P=pv32(vUv,dist), N=normalize(c.xyz);
 float a0=h32p(gl_FragCoord.xy)*6.2832,oc=0.;
 vec2 esc=vec2(uProj[0][0],uProj[1][1])*.5*uRadio/dist;
 float lim=min(1.,.12/max(esc.y,1e-4));
 for(int i=0;i<12;i++){
  float f=(float(i)+.5+h32p(gl_FragCoord.yx+float(i)))/13.,a=a0+float(i)*2.3999;
  vec2 u=vUv+vec2(cos(a),sin(a))*esc*f*lim;
  if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;
  float zq=nd32(u).a; if(zq<=0.)continue;
  vec3 v=pv32(u,zq)-P; float vv=dot(v,v);
  oc+=max(0.,dot(v,N)-.002*dist)/(vv+.02)*max(0.,1.-vv/(uRadio*uRadio));
 }
 float ao=clamp(1.-oc*uRadio*.2,0.,1.);
 ao=mix(ao*ao,1.,smoothstep(45.,120.,dist));
 gl_FragColor=vec4(vec3(ao),1.);
}`);
  const mFilt = mat({ tAO: { value: rtAO.texture }, tND: { value: rtND.texture }, uTexel: { value: new T.Vector2() } },
    `uniform sampler2D tAO,tND;uniform vec2 uTexel;varying vec2 vUv;
void main(){
 float zc=texture2D(tND,vUv).a,s=0.,w=0.;
 for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){
  vec2 u=vUv+vec2(float(x),float(y))*uTexel;
  float k=exp(-abs(texture2D(tND,u).a-zc)*4./max(zc*.02,.05));
  s+=texture2D(tAO,u).r*k;w+=k;
 }
 gl_FragColor=vec4(vec3(s/max(w,1e-4)),1.);
}`);
  const mPre = mat({ tCol: { value: rt.texture }, uTexel: { value: new T.Vector2() }, uUmbral: { value: o.umbral } },
    `uniform sampler2D tCol;uniform vec2 uTexel;uniform float uUmbral;varying vec2 vUv;
vec3 f(vec2 u){vec3 c=texture2D(tCol,u).rgb;c=min(c,vec3(30.));float b=max(c.r,max(c.g,c.b));float k=max(b-uUmbral,0.);k=k*k/(k+.5*uUmbral+1e-4);return c*k/max(b,1e-4);}
void main(){vec2 d=uTexel*.5;gl_FragColor=vec4((f(vUv+vec2(-d.x,-d.y))+f(vUv+vec2(d.x,-d.y))+f(vUv+vec2(-d.x,d.y))+f(vUv+d))*.25,1.);}`);
  const mBaja = mat({ tIn: { value: null }, uTexel: { value: new T.Vector2() } },
    `uniform sampler2D tIn;uniform vec2 uTexel;varying vec2 vUv;
void main(){vec2 d=uTexel;vec3 c=texture2D(tIn,vUv).rgb*4.+texture2D(tIn,vUv+vec2(-d.x,-d.y)).rgb+texture2D(tIn,vUv+vec2(d.x,-d.y)).rgb+texture2D(tIn,vUv+vec2(-d.x,d.y)).rgb+texture2D(tIn,vUv+d).rgb;gl_FragColor=vec4(c/8.,1.);}`);
  const mSube = mat({ tIn: { value: null }, uTexel: { value: new T.Vector2() } },
    `uniform sampler2D tIn;uniform vec2 uTexel;varying vec2 vUv;
void main(){vec2 d=uTexel;vec3 c=texture2D(tIn,vUv+vec2(-d.x*2.,0.)).rgb+texture2D(tIn,vUv+vec2(d.x*2.,0.)).rgb+texture2D(tIn,vUv+vec2(0.,-d.y*2.)).rgb+texture2D(tIn,vUv+vec2(0.,d.y*2.)).rgb
 +(texture2D(tIn,vUv+vec2(-d.x,d.y)).rgb+texture2D(tIn,vUv+d).rgb+texture2D(tIn,vUv-d).rgb+texture2D(tIn,vUv+vec2(d.x,-d.y)).rgb)*2.;gl_FragColor=vec4(c/12.,1.);}`,
    { transparent: true, blending: T.AdditiveBlending });
  // Rayos de sol: desde cada punto se camina hacia el sol en pantalla y se suma solo lo que es cielo (lejos o sin geometría).
  const mRayos = mat({ tCol: { value: rt.texture }, tND: { value: rtND.texture }, uSol: { value: new T.Vector2(.5, .8) }, uLejos: { value: 160 } },
    'uniform sampler2D tCol,tND;uniform vec2 uSol;uniform float uLejos;varying vec2 vUv;\n' + HASH + `
void main(){
 vec2 d=(vUv-uSol)*.92/36.,u=vUv-d*h32p(gl_FragCoord.xy);float dec=1.;vec3 s=vec3(0.);
 for(int i=0;i<36;i++){u-=d;vec2 c=clamp(u,0.,1.);float z=texture2D(tND,c).a;float cielo=(z<=0.||z>uLejos)?1.:0.;s+=min(texture2D(tCol,c).rgb,vec3(6.))*cielo*dec;dec*=.955;}
 gl_FragColor=vec4(s/36.,1.);
}`);
  const mFin = mat({ tCol: { value: rt.texture }, tAO: { value: rtAO2.texture }, tBloom: { value: rtB[0].texture }, uTexel: { value: new T.Vector2() },
    uAO: { value: o.aoFuerza }, uBloom: { value: o.bloom }, uVin: { value: o.vineta }, uGrano: { value: o.grano }, uT: { value: 0 }, uFxaa: { value: o.fxaa ? 1 : 0 },
    tRayos: { value: rtR.texture }, uRayos: { value: 0 }, uDmt: { value: 0 }, uAber: { value: 0 }, uOnda: { value: 0 }, uTiempo: { value: 0 } },
    'uniform sampler2D tCol,tAO,tBloom,tRayos;uniform vec2 uTexel;uniform float uAO,uBloom,uVin,uGrano,uT,uFxaa,uRayos,uDmt,uAber,uOnda,uTiempo;varying vec2 vUv;\n' + HASH + `
float lu(vec3 c){return dot(c/(1.+c),vec3(.299,.587,.114));}
vec3 fx(vec2 uv){
 vec3 c=texture2D(tCol,uv).rgb; if(uFxaa<.5)return c;
 float lN=lu(texture2D(tCol,uv+vec2(0.,uTexel.y)).rgb),lS=lu(texture2D(tCol,uv-vec2(0.,uTexel.y)).rgb),lE=lu(texture2D(tCol,uv+vec2(uTexel.x,0.)).rgb),lW=lu(texture2D(tCol,uv-vec2(uTexel.x,0.)).rgb),lM=lu(c);
 float mx=max(max(max(lN,lS),max(lE,lW)),lM),mn=min(min(min(lN,lS),min(lE,lW)),lM);
 if(mx-mn<max(.04,mx*.12))return c;
 vec2 dir=normalize(vec2(-(lN-lS),lE-lW)+1e-5)*uTexel;
 return (c*2.+texture2D(tCol,uv+dir*.6).rgb+texture2D(tCol,uv-dir*.6).rgb)*.25;
}
void main(){
 vec2 uv=vUv; vec3 c;
 if(uDmt>.001){
  // Modo DMT (dmt32): la imagen respira apenas (onda lenta) y el color se separa hacia los bordes. Sin caleidoscopio: lo psicodélico está en el mundo.
  float asp=uTexel.y/uTexel.x; vec2 p=(vUv-.5)*vec2(asp,1.); float r=length(p);
  uv+=p/max(r,1e-4)/vec2(asp,1.)*uOnda*.006*sin(r*11.-uTiempo*.9);
  c=fx(uv);
  if(uAber>0.){vec2 dd=(uv-.5)*uAber*(.3+r*1.4);c.r=texture2D(tCol,uv+dd).r;c.b=texture2D(tCol,uv-dd).b;}
 } else c=fx(uv);
 float ao=texture2D(tAO,uv).r; c*=mix(1.,ao,uAO);
 c+=texture2D(tBloom,uv).rgb*uBloom*(1.+1.2*uDmt);
 c+=texture2D(tRayos,uv).rgb*uRayos;
 vec2 d=vUv-.5; c*=1.-uVin*dot(d,d)*2.;
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 if(uDmt>.001){ // color que respira: giro de tono lento (más hacia los bordes) y más saturación
  float rr=length((vUv-.5)*vec2(uTexel.y/uTexel.x,1.)),an=uDmt*(.45+.35*sin(uTiempo*.13)+1.3*rr); vec3 k=vec3(.57735); float cs=cos(an),sn=sin(an);
  vec3 g=gl_FragColor.rgb*cs+cross(k,gl_FragColor.rgb)*sn+k*dot(k,gl_FragColor.rgb)*(1.-cs);
  float l=dot(g,vec3(.2126,.7152,.0722)); gl_FragColor.rgb=clamp(mix(vec3(l),g,1.+.45*uDmt),0.,1.);
 }
 gl_FragColor.rgb+=(h32p(gl_FragCoord.xy+fract(uT)*517.)-.5)*uGrano;
}`, { toneMapped: true });

  let W = 0, H = 0; const tam = new T.Vector2();
  function medir() {
    gl.getDrawingBufferSize(tam); if (tam.x === W && tam.y === H) return;
    W = tam.x; H = tam.y;
    rt.setSize(W, H); rtR.setSize(Math.max(1, W >> 1), Math.max(1, H >> 1));
    const w2 = Math.max(1, W >> 1), h2 = Math.max(1, H >> 1); rtAO.setSize(w2, h2); rtAO2.setSize(w2, h2); rtND.setSize(w2, h2);
    for (let i = 0; i < NB; i++) rtB[i].setSize(Math.max(1, W >> (i + 1)), Math.max(1, H >> (i + 1)));
    mFilt.uniforms.uTexel.value.set(1 / w2, 1 / h2); mFin.uniforms.uTexel.value.set(1 / W, 1 / H); mPre.uniforms.uTexel.value.set(1 / W, 1 / H);
  }
  const pasar = (m, destino) => { malla.material = m; gl.setRenderTarget(destino); gl.render(escO, camO); };
  const pasoND = () => {
    const ov = scene.overrideMaterial, fondo = scene.background, sa = gl.shadowMap.autoUpdate, cc = new T.Color(); gl.getClearColor(cc); const ca = gl.getClearAlpha();
    scene.overrideMaterial = mND; scene.background = null; gl.shadowMap.autoUpdate = false; gl.setClearColor(0x000000, 0);
    gl.setRenderTarget(rtND); gl.render(scene, camera);
    scene.overrideMaterial = ov; scene.background = fondo; gl.shadowMap.autoUpdate = sa; gl.setClearColor(cc, ca);
    mAO.uniforms.uProj.value.copy(camera.projectionMatrix); mAO.uniforms.uRadio.value = o.aoRadio;
  };
  const reloj = { t: 0 };
  // Autoajuste: si el juego va lento (más de 45 ms por cuadro) primero apaga la oclusión y después todo el postproceso.
  let ultimo = 0, media = 16, cuenta = 0;
  const vigilar = () => {
    const ahora = performance.now(), d = ahora - ultimo; ultimo = ahora;
    if (d > 0 && d < 250) { media += (d - media) * 0.05; cuenta++; }
    if (cuenta > 120 && media > 45) { cuenta = 0; media = 30; if (o.aoFuerza > 0) { o.aoFuerza = 0; api.nivel = 'sin-oclusion'; } else if (o.rayos > 0) { o.rayos = 0; api.nivel = 'sin-rayos'; } else { api.activo = false; api.nivel = 'apagado'; } }
  };
  // Posición del sol en pantalla e intensidad de los rayos (0 si el sol queda detrás o muy afuera, o es de noche).
  const vSol = new T.Vector3(), vObj = new T.Vector3(), vCam = new T.Vector3();
  const sacarRayos = () => {
    const sl = api.sol; if (!(o.rayos > 0) || !sl || !sl.isDirectionalLight) return 0;
    sl.getWorldPosition(vSol); (sl.target ? sl.target.getWorldPosition(vObj) : vObj.set(0, 0, 0)); vSol.sub(vObj).normalize();
    if (vSol.y < -.02) return 0;
    camera.getWorldPosition(vCam); vObj.copy(vCam).addScaledVector(vSol, 100).project(camera);
    camera.getWorldDirection(vCam); if (vCam.dot(vSol) <= .05) return 0;
    const fuera = Math.max(Math.abs(vObj.x), Math.abs(vObj.y)), k = 1 - Math.min(1, Math.max(0, (fuera - .9) / .9));
    mRayos.uniforms.uSol.value.set(vObj.x * .5 + .5, vObj.y * .5 + .5);
    return o.rayos * k * Math.min(1.3, sl.intensity / 2.3) * Math.min(1, (vSol.y + .02) * 6);
  };
  const api = {
    opciones: o, activo: true, nivel: 'completo', psico: null, sol: null,
    render() {
      if (o.auto !== false) vigilar();
      medir(); const ac = gl.autoClear, previo = gl.getRenderTarget(); gl.autoClear = true;
      gl.setRenderTarget(rt); gl.render(scene, camera);
      const ps = api.psico, curvo = ps && ps.curva > .05;
      const rayos = sacarRayos();
      const ao = o.aoFuerza > 0 && !curvo;
      if (ao || rayos > 0) pasoND();
      if (ao) { pasar(mAO, rtAO); pasar(mFilt, rtAO2); }
      if (rayos > 0) { mRayos.uniforms.uLejos.value = (camera.far || 230) * .7; pasar(mRayos, rtR); }
      if (o.bloom > 0) {
        mPre.uniforms.uUmbral.value = o.umbral; pasar(mPre, rtB[0]);
        for (let i = 1; i < NB; i++) { mBaja.uniforms.tIn.value = rtB[i - 1].texture; mBaja.uniforms.uTexel.value.set(1 / rtB[i - 1].width, 1 / rtB[i - 1].height); pasar(mBaja, rtB[i]); }
        gl.autoClear = false;
        for (let i = NB - 2; i >= 0; i--) { mSube.uniforms.tIn.value = rtB[i + 1].texture; mSube.uniforms.uTexel.value.set(1 / rtB[i + 1].width, 1 / rtB[i + 1].height); pasar(mSube, rtB[i]); }
        gl.autoClear = true;
      }
      const u = mFin.uniforms; u.uAO.value = ao ? o.aoFuerza : 0; u.uRayos.value = rayos; u.uBloom.value = o.bloom; u.uVin.value = o.vineta; u.uGrano.value = o.grano; u.uT.value = (reloj.t += 0.618);
      u.uDmt.value = ps ? ps.dmt : 0; u.uAber.value = ps ? ps.aber : 0; u.uOnda.value = ps ? ps.onda : 0; u.uTiempo.value = ps ? ps.t : 0;
      pasar(mFin, previo); gl.autoClear = ac;
    },
    verAO() { medir(); gl.setRenderTarget(rt); gl.render(scene, camera); pasoND(); pasar(mAO, rtAO); pasar(mFilt, rtAO2); const m = mat({ t: { value: rtAO2.texture } }, 'uniform sampler2D t;varying vec2 vUv;void main(){gl_FragColor=vec4(texture2D(t,vUv).rrr,1.);}'); pasar(m, null); },
    dispose() { [rt, rtND, rtAO, rtAO2, rtR, ...rtB].forEach(r => r.dispose()); [mND, mAO, mFilt, mPre, mBaja, mSube, mRayos, mFin].forEach(m => m.dispose()); malla.geometry.dispose(); }
  };
  return api;
}
if (typeof window !== 'undefined') window.post32 = post32;
