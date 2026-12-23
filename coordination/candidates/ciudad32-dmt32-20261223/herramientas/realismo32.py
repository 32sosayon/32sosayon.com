#!/usr/bin/env python3
"""Realismo 32: luz de entorno (IBL), sombras, vidrio, noche y calidad automática para /jugar/index.html.

Uso:  python3 realismo32.py index.html
Escribe index.realismo32.html al lado (no toca el original) y actualiza el hash
CSP del script editado, porque la página solo deja correr scripts con hash conocido.
"""
import base64, hashlib, re, sys
from pathlib import Path

BLOQUE = r"""
// Realismo 32: luz de entorno (IBL). Los materiales PBR reflejan cielo y suelo en vez de verse planos.
const hemi32=scene.children.find(o=>o.isHemisphereLight),INTENSIDAD_ENTORNO32=.6;
let pmrem32=null,entornoRT32=null,entornoRaf32=0,entornoArgs32=null,nieblaPanorama32=null;
// Niebla del mismo color que el horizonte del panorama: el fondo y la ciudad se funden sin corte.
function horizonte32(tex){try{const im=tex.image,c=document.createElement('canvas');c.width=64;c.height=32;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,64,32);const d=x.getImageData(0,14,64,4).data;let r=0,g=0,b=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2];}const n=d.length/4;return new T.Color().setRGB(r/n/255,g/n/255,b/n/255,T.SRGBColorSpace);}catch{return null;}}
function luzEntorno32(mapa,color,factor=1){
 if(!renovado)return;
 if(!pmrem32)pmrem32=new T.PMREMGenerator(gl);
 const s=new T.Scene(),g=new T.SphereGeometry(50,48,24);let m;
 if(mapa){m=new T.MeshBasicMaterial({map:mapa,side:T.BackSide});}
 else{
  const p=g.attributes.position,c=[],alto=new T.Color(color??0xdfe9f2),hor=new T.Color(0xc6b39a),suelo=new T.Color(0x6f6456),t=new T.Color();
  if(color)hor.copy(color).lerp(suelo,.25);
  for(let i=0;i<p.count;i++){const y=p.getY(i)/50;if(y>=0)t.copy(hor).lerp(alto,Math.pow(y,.6));else t.copy(hor).lerp(suelo,Math.min(1,-y*3));c.push(t.r,t.g,t.b);}
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));m=new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide});
 }
 m.color.setScalar(INTENSIDAD_ENTORNO32*factor);
 const malla=new T.Mesh(g,m);if(mapa)malla.scale.x=-1;s.add(malla);
 const rt=pmrem32.fromScene(s,0,.1,100);
 if(entornoRT32)entornoRT32.dispose();entornoRT32=rt;scene.environment=rt.texture;
 g.dispose();m.dispose();canvas.dataset.entorno32=mapa?'panorama':'cielo';
}
function entornoPendiente32(mapa,color,factor){
 entornoArgs32=[mapa,color,factor];
 if(!entornoRaf32)entornoRaf32=requestAnimationFrame(()=>{entornoRaf32=0;luzEntorno32(...entornoArgs32);});
}
if(renovado){luzEntorno32(null,null,1);hemi32.intensity*=.55;}
// Ruido suave compartido (sin texturas): variación de color y manchas de lluvia en fachadas, nubes.
const RUIDO32='float h32(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat vn32(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h32(i),h32(i+vec2(1.0,0.0)),f.x),mix(h32(i+vec2(0.0,1.0)),h32(i+vec2(1.0)),f.x),f.y);}\n';
// Sombra de contacto: oscurece el primer par de metros de cada muro, donde la luz real llega menos.
const conAo32=new WeakSet();
function aoBase32(m){
 if(!m||conAo32.has(m))return;conAo32.add(m);
 const antes=m.onBeforeCompile,llave=m.customProgramCacheKey;
 m.onBeforeCompile=function(sh,r){
  antes.call(this,sh,r);
  if(!sh.vertexShader.includes('#include <begin_vertex>')||!sh.fragmentShader.includes('#include <color_fragment>'))return;
  sh.vertexShader='varying float vAlto32;\nvarying vec3 vMundo32;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vec4 aoP32=vec4(transformed,1.0);\n #ifdef USE_INSTANCING\n aoP32=instanceMatrix*aoP32;\n #endif\n vec4 aoW32=modelMatrix*aoP32;vAlto32=aoW32.y;vMundo32=aoW32.xyz;');
  sh.fragmentShader='varying float vAlto32;\nvarying vec3 vMundo32;\n'+RUIDO32+sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=mix(0.58,1.0,smoothstep(0.0,2.6,vAlto32));\n float g32=vn32(vMundo32.xz*.045);\n diffuseColor.rgb*=(0.9+0.2*g32)*mix(vec3(0.97,1.0,1.03),vec3(1.03,1.0,0.95),g32);\n float s32=vn32(vec2((vMundo32.x+vMundo32.z)*1.7,vMundo32.y*.12));\n diffuseColor.rgb*=1.0-0.11*smoothstep(0.55,1.0,s32);');
 };
 m.customProgramCacheKey=function(){return llave.call(this)+'|ao32b';};
 m.needsUpdate=true;
}
// Viñeta suave sobre la imagen (CSS: no cuesta nada a la tarjeta gráfica).
let vineta32=null;
if(renovado&&canvas.parentElement){const v=vineta32=document.createElement('div');v.setAttribute('aria-hidden','true');
 Object.assign(v.style,{position:'absolute',inset:'0',pointerEvents:'none',background:'radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 58%,rgba(10,8,6,.30) 100%)'});
 if(getComputedStyle(canvas.parentElement).position==='static')canvas.parentElement.style.position='relative';
 canvas.parentElement.appendChild(v);canvas.dataset.vineta32='si';}
// Modo foto (tecla P; Esc para salir): oculta toda la interfaz y deja solo la imagen. No cambia el juego.
if(renovado){
 let foto32=null;
 const alternarFoto32=()=>{
  if(foto32){for(const [el,v] of foto32)el.style.visibility=v;foto32=null;canvas.dataset.foto32='';return;}
  foto32=[];const cadena=new Set();for(let e=canvas;e;e=e.parentElement)cadena.add(e);
  for(const e of cadena){const padre=e.parentElement;if(!padre)continue;
   for(const h of padre.children)if(!cadena.has(h)&&h!==vineta32&&!/^(SCRIPT|TEMPLATE|STYLE|LINK|META)$/.test(h.tagName)){foto32.push([h,h.style.visibility]);h.style.visibility='hidden';}}
  canvas.dataset.foto32='si';
  canvas.addEventListener?.('pointerup',()=>{if(foto32)alternarFoto32();},{once:true});
 };
 // Botón «Foto» junto al de calidad, para celular. En modo foto, tocar la imagen vuelve a mostrar todo.
 const modoBtn32=document.getElementById('modo');
 if(modoBtn32&&typeof modoBtn32.after==='function'){const b=document.createElement('button');b.type='button';b.id='foto32';b.textContent='Foto';b.title='Modo foto (P)';b.onclick=e=>{e.stopPropagation?.();setTimeout(alternarFoto32,0);};modoBtn32.after(b);}
 addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||!(e.code==='KeyP'||e.code==='Escape'&&foto32))return;
  if(e.target instanceof Element&&e.target.closest('input,select,textarea,[contenteditable]:not([contenteditable=false])'))return;
  alternarFoto32();
 });
}
// Nubes: un plano lejano que sigue a la cámara; ruido suave que se mueve con el viento y toma el color del sol (rojizo al amanecer y atardecer).
if(renovado){
 const u={uT:{value:0},uSol:{value:new T.Color()},uCielo:{value:new T.Color()},uA:{value:1}};
 const nm=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,fog:false,
  vertexShader:'varying vec3 vW32;void main(){vec4 w=modelMatrix*vec4(position,1.0);vW32=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;gl_Position.z=gl_Position.w*0.99995;}',
  fragmentShader:'uniform float uT,uA;uniform vec3 uSol,uCielo;varying vec3 vW32;\n'+RUIDO32+'void main(){vec2 p=vW32.xz*.0024+vec2(uT*.004,uT*.0015);float n=.5*vn32(p)+.3*vn32(p*2.03+7.1)+.2*vn32(p*4.01+3.7);float c=smoothstep(.46,.78,n);float d=length(vW32.xz-cameraPosition.xz);float a=c*(1.0-smoothstep(900.0,2700.0,d))*uA*.85;if(a<.004)discard;vec3 col=uCielo*.62+uSol*(.45+.55*smoothstep(.5,.9,n));col=mix(col,uCielo,smoothstep(250.0,2400.0,d)*.7);gl_FragColor=vec4(pow(max(col,0.0),vec3(1.0/2.2)),a);}'});
 const nubes32=new T.Mesh(new T.PlaneGeometry(6000,6000),nm);nubes32.name='Nubes 32';
 nubes32.rotation.x=-Math.PI/2;nubes32.frustumCulled=false;nubes32.renderOrder=-2;
 nubes32.onBeforeRender=(r,s,cam)=>{
  nubes32.position.set(cam.position.x,170,cam.position.z);nubes32.updateMatrixWorld();
  let pano=false;try{pano=!!panorama32&&s.background===panorama32;}catch{}
  u.uA.value=pano?0:1;u.uT.value=performance.now()/1000;
  u.uSol.value.copy(sun.color).multiplyScalar(.06+.5*Math.min(1,sun.intensity/2.3));
  if(s.fog)u.uCielo.value.copy(s.fog.color);
 };
 scene.add(nubes32);canvas.dataset.nubes32='si';
 // Calidad baja (botón o automática): sin nubes y sombra más chica, lo que más cuesta en celulares.
 canvas.addEventListener?.('calidad32',()=>{
  const baja=canvas.dataset.calidad32==='baja';nubes32.visible=!baja;
  const lado=baja?768:(matchMedia('(pointer:fine)').matches?2048:1024);
  if(sun.shadow.mapSize.x!==lado){sun.shadow.mapSize.set(lado,lado);sun.shadow.map?.dispose();sun.shadow.map=null;if(gl.shadowMap)gl.shadowMap.needsUpdate=true;}
 });
}
// Medidor de cuadros por segundo: siempre en data-fps32; visible en pantalla con ?fps=1 en la dirección.
if(renovado){
 let n32=0,t32=performance.now(),caja32=null;
 if(new URLSearchParams(location.search).has('fps')&&canvas.parentElement){caja32=document.createElement('div');Object.assign(caja32.style,{position:'absolute',left:'8px',top:'8px',padding:'2px 6px',font:'12px monospace',color:'#fff',background:'rgba(0,0,0,.55)',borderRadius:'4px',pointerEvents:'none',zIndex:'9'});canvas.parentElement.appendChild(caja32);}
 const medir32=t=>{n32++;if(t-t32>=1000){const f=Math.round(n32*1000/(t-t32));canvas.dataset.fps32=String(f);const d32=gl.info&&gl.info.render?gl.info.render.calls:0;canvas.dataset.dibujos32=String(d32);if(caja32)caja32.textContent=f+' cps · '+d32+' dibujos · calidad '+(canvas.dataset.calidad32||'?');n32=0;t32=t;}requestAnimationFrame(medir32);};
 requestAnimationFrame(medir32);
}
"""

FAROLES = r"""
// Realismo 32 · faroles y charcos baratos (sin luces reales: 5 dibujos por sector, no uno por farol).
// adornar32(lista) sirve para el sector inicial y para cada sector vecino que se carga después.
const adornar32=(()=>{
 if(!renovado)return ()=>null;
 const azar32=i=>{const v=Math.sin(i*127.1+311.7)*43758.5453;return v-Math.floor(v);};
 const brillo32=document.createElement('canvas');brillo32.width=brillo32.height=64;{
  const g=brillo32.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
  r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.35,'rgba(255,255,255,.45)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);}
 const texBrillo32=new T.CanvasTexture(brillo32);texBrillo32.colorSpace=T.SRGBColorSpace;
 // Materiales y formas compartidos: un sector nuevo no compila shaders otra vez.
 const matPoste=new T.MeshStandardMaterial({color:0x34383c,metalness:.7,roughness:.45}),
  matCabeza=new T.MeshStandardMaterial({color:0x2a2c2e,emissive:0xffc27a,emissiveIntensity:.05,roughness:.6}),
  matHalo=new T.PointsMaterial({map:texBrillo32,color:0xffb768,size:2.6,sizeAttenuation:true,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,fog:true}),
  matPiso=new T.MeshBasicMaterial({map:texBrillo32,color:0xffa75a,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-4}),
  matCharco=new T.MeshStandardMaterial({color:0x15191d,roughness:.05,metalness:0,envMapIntensity:1.8,polygonOffset:true,polygonOffsetFactor:-2});
 const geoPoste=new T.CylinderGeometry(.06,.09,5.4,6),geoCabeza=new T.BoxGeometry(.28,.12,.62),geoPiso=new T.PlaneGeometry(9,9).rotateX(-Math.PI/2),geoCharco=new T.CircleGeometry(1,24).rotateX(-Math.PI/2);
 // Árboles de vereda: tronco y copa instanciados (2 dibujos por sector), con tono y tamaño variados.
 const matTronco=new T.MeshStandardMaterial({color:0x4a3a2c,roughness:.95}),matCopa=new T.MeshStandardMaterial({color:0xffffff,roughness:.88,flatShading:true});
 const geoTronco=new T.CylinderGeometry(.11,.17,2.8,5),geoCopa=new T.IcosahedronGeometry(1.55,1);
 const verdes32=[0x4f6b3a,0x5d7a40,0x3f5d33,0x6b7d45,0x56703f].map(c=>new T.Color(c));
 const compartidas=new Set([geoPoste,geoCabeza,geoPiso,geoCharco,geoTronco,geoCopa]);
 let nocheAnterior=-1;
 const actualizarNoche32=()=>{const k=Math.max(0,Math.min(1,1-sun.intensity/1.2));if(Math.abs(k-nocheAnterior)<.004)return;nocheAnterior=k;
  matCabeza.emissiveIntensity=.05+3.2*k;matHalo.opacity=k;matPiso.opacity=.42*k;matHalo.visible=matPiso.visible=k>.04;};
 const m4=new T.Matrix4(),q4=new T.Quaternion(),e4=new T.Euler(),v4=new T.Vector3(),s4=new T.Vector3();
 let semilla=0;
 const fn=lista=>{
  const faroles32=[],charcos32=[],arboles32=[];let paso32=0,pasoA32=0;
  for(const c of lista){
   const dx=(c.b[0]-c.a[0])/c.d,dz=(c.b[1]-c.a[1])/c.d,nx=-dz,nz=dx;
   if(c.w>=6)for(let t=8;t<c.d&&faroles32.length<360;t+=28){const lado=(paso32++%2)?1:-1,o=c.w/2+1.1;faroles32.push([c.a[0]+dx*t+nx*o*lado,c.a[1]+dz*t+nz*o*lado,lado,dx,dz]);}
   if(c.w>=5)for(let t=22;t<c.d-4&&arboles32.length<400;t+=28){const lado=(pasoA32++%2)?-1:1,o=c.w/2+1.7,k=semilla+arboles32.length*13+t;arboles32.push([c.a[0]+dx*t+nx*o*lado,c.a[1]+dz*t+nz*o*lado,.8+azar32(k)*.45,azar32(k+5)]);}
   if(c.w>=4)for(let t=6;t<c.d&&charcos32.length<160;t+=40){const k=semilla+charcos32.length*7+faroles32.length+t;if(azar32(k)<.35){const lat=(azar32(k+1)-.5)*c.w*.6;charcos32.push([c.a[0]+dx*t+nx*lat,c.a[1]+dz*t+nz*lat,Math.atan2(dx,dz),.9+azar32(k+2)*1.8,.5+azar32(k+3)*.7]);}}
  }
  semilla+=997;
  if(!faroles32.length&&!charcos32.length&&!arboles32.length)return null;
  const grupo=new T.Group();grupo.name='adorno32';
  if(faroles32.length){
   const n=faroles32.length,poste=new T.InstancedMesh(geoPoste,matPoste,n),cabeza=new T.InstancedMesh(geoCabeza,matCabeza,n),piso=new T.InstancedMesh(geoPiso,matPiso,n),pos=new Float32Array(n*3);
   faroles32.forEach(([px,pz,lado,dx,dz],i)=>{
    m4.makeTranslation(px,2.7,pz);poste.setMatrixAt(i,m4);
    const hx=px+dz*lado*.45,hz=pz-dx*lado*.45;
    m4.compose(v4.set(hx,5.35,hz),q4.setFromEuler(e4.set(0,Math.atan2(-dz,dx),0)),s4.set(1,1,1));cabeza.setMatrixAt(i,m4);
    m4.makeTranslation(hx,.07,hz);piso.setMatrixAt(i,m4);
    pos.set([hx,5.22,hz],i*3);
   });
   const halo=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)),matHalo);
   for(const o of [poste,cabeza,piso]){o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere?.();}
   halo.geometry.computeBoundingSphere();piso.renderOrder=halo.renderOrder=2;
   poste.onBeforeRender=actualizarNoche32;
   grupo.add(poste,cabeza,halo,piso);grupo.userData.faroles=n;
  }
  if(charcos32.length){
   const ch=new T.InstancedMesh(geoCharco,matCharco,charcos32.length);
   charcos32.forEach(([px,pz,ang,a,b],i)=>{m4.compose(v4.set(px,.055,pz),q4.setFromEuler(e4.set(0,ang,0)),s4.set(b,1,a));ch.setMatrixAt(i,m4);});
   ch.instanceMatrix.needsUpdate=true;ch.computeBoundingSphere?.();ch.receiveShadow=true;grupo.add(ch);grupo.userData.charcos=charcos32.length;
  }
  if(arboles32.length){
   const n=arboles32.length,tronco=new T.InstancedMesh(geoTronco,matTronco,n),copa=new T.InstancedMesh(geoCopa,matCopa,n);
   arboles32.forEach(([px,pz,e,r],i)=>{
    m4.compose(v4.set(px,1.4*e,pz),q4.identity(),s4.set(e,e,e));tronco.setMatrixAt(i,m4);
    m4.compose(v4.set(px,(2.8+1.1)*e,pz),q4.setFromEuler(e4.set(0,r*6.28,0)),s4.set(e*(1+.25*r),e*(.9+.3*(1-r)),e*(1.1-.2*r)));copa.setMatrixAt(i,m4);
    copa.setColorAt(i,verdes32[Math.floor(r*verdes32.length)%verdes32.length]);
   });
   for(const o of [tronco,copa]){o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere?.();o.castShadow=o.receiveShadow=true;}
   copa.instanceColor.needsUpdate=true;grupo.add(tronco,copa);grupo.userData.arboles=n;
  }
  scene.add(grupo);return grupo;
 };
 fn.retirar=g=>{if(!g)return;scene.remove(g);g.traverse(o=>{if(o.geometry&&!compartidas.has(o.geometry))o.geometry.dispose();o.dispose?.();});};
 return fn;
})();
{const g=adornar32(calles);if(g){canvas.dataset.faroles32=String(g.userData.faroles||0);canvas.dataset.charcos32=String(g.userData.charcos||0);canvas.dataset.arboles32=String(g.userData.arboles||0);}}
"""

# (ancla exacta, texto nuevo). Cada ancla debe aparecer una sola vez en el archivo.
OPCIONALES = [
    # Calles nítidas a lo lejos: filtrado anisótropo en las texturas PBR de asfalto y fachada.
    ("t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.needsUpdate=true;resolve(t);",
     "t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=Math.min(8,gl.capabilities.getMaxAnisotropy());t.needsUpdate=true;resolve(t);"),
]

CAMBIOS = [
    ("const sun=new T.DirectionalLight(0xffe0af,2.3);sun.position.set(-50,65,-30);scene.add(sun);\n",
     "const sun=new T.DirectionalLight(0xffe0af,2.3);sun.position.set(-50,65,-30);scene.add(sun);\n" + BLOQUE.lstrip("\n")),
    ("if(selector&&selector.value==='3d')scene.background=panorama32;\n",
     "if(selector&&selector.value==='3d')scene.background=panorama32;\n nieblaPanorama32=horizonte32(textura);\n if(!selector||selector.value==='3d'){entornoPendiente32(panorama32);if(nieblaPanorama32)scene.fog.color.copy(nieblaPanorama32);}\n"),
    ("sun.shadow.mapSize.set(renovado?1024:768,renovado?1024:768);",
     "const sombra32=renovado?(matchMedia('(pointer:fine)').matches?2048:1024):768;sun.shadow.mapSize.set(sombra32,sombra32);"),
    ("scene.background=panorama32||base.fondo;scene.fog.color.copy(base.niebla);",
     "scene.background=panorama32||base.fondo;scene.fog.color.copy(nieblaPanorama32||base.niebla);"),
    ("hemi.intensity=base.hemi;hemi.color.copy(base.hemColor);hemi.groundColor.copy(base.ground);\n   canvas.dataset.variante='';",
     "hemi.intensity=base.hemi;hemi.color.copy(base.hemColor);hemi.groundColor.copy(base.ground);\n   if(panorama32)entornoPendiente32(panorama32);else entornoPendiente32(null,null,1);\n   canvas.dataset.variante='';"),
    ("  hemi.groundColor.copy(base.ground);\n  canvas.dataset.variante=m==='5d'",
     "  hemi.groundColor.copy(base.ground);\n  entornoPendiente32(null,cielo,.2+.8*mezcla);\n  canvas.dataset.variante=m==='5d'"),
    # Ronda 3 · Vidrio: reflejo más nítido del entorno (solo vista renovada).
    ("alVidrio.roughness=.85;alVidrio.roughnessMap=relieve;",
     "alVidrio.roughness=renovado?.45:.85;alVidrio.envMapIntensity=renovado?1.3:1;alVidrio.roughnessMap=relieve;"),
    # Ronda 3 · Noche: ventanas encendidas (luz cálida en ~4 de cada 10 paños) cuando baja el sol.
    ("const luzVidrio32={value:1};",
     "const luzVidrio32={value:1},nocheVidrio32={value:0};"),
    ("shader.uniforms.luzVidrio32=luzVidrio32;",
     "shader.uniforms.luzVidrio32=luzVidrio32;shader.uniforms.nocheVidrio32=nocheVidrio32;"),
    ("shader.fragmentShader=`uniform float luzVidrio32;\n",
     "shader.fragmentShader=`uniform float luzVidrio32;\nuniform float nocheVidrio32;\n"),
    ("totalEmissiveRadiance*=mix(0.16,1.0,luzVidrio32)*(0.54+2.2*fresnelVidrio32);\n",
     "totalEmissiveRadiance*=mix(0.16,1.0,luzVidrio32)*(0.54+2.2*fresnelVidrio32);\n"
     "      float panoVidrio32=step(0.58,fract(sin(dot(floor(vEmissiveMapUv*vec2(7.0,11.0)),vec2(12.9898,78.233)))*43758.5453));\n"
     "      totalEmissiveRadiance+=vec3(1.0,0.74,0.46)*nocheVidrio32*panoVidrio32*(1.0-fresnelVidrio32)*0.85;\n"),
    ("alVidrio.customProgramCacheKey=()=> 'qfront-vidrio-optico-v1';",
     "alVidrio.customProgramCacheKey=()=> 'qfront-vidrio-optico-v2';"),
    ("luzVidrio32.value=Math.max(0,Math.min(1,sun.intensity/2.3));",
     "luzVidrio32.value=Math.max(0,Math.min(1,sun.intensity/2.3));nocheVidrio32.value=renovado?Math.max(0,Math.min(1,1-sun.intensity/1.2)):0;"),
    # Ronda 3 · Calidad automática: si el modo Detalle va lento varios segundos, pasa solo a TV ligero.
    # Puente IA32: el lienzo dice la calidad actual para que el panel pulse #modo solo si hace falta.
    ("function resize(){const scale=tv?",
     "function resize(){if(canvas.dataset.calidad32!==(tv?'baja':'alta')){canvas.dataset.calidad32=tv?'baja':'alta';canvas.dispatchEvent?.(new Event('calidad32'));}const scale=tv?"),
    ("let limite32=384000,lentas32=0;",
     "let limite32=384000,lentas32=0,lentasAlto32=0,cuadrosAlto32=0,calidadManual32=false;"),
    ("$('#modo').onclick=()=>{tv=!tv;",
     "$('#modo').onclick=()=>{calidadManual32=true;tv=!tv;"),
    (" if(tv&&last&&now-last<500&&limite32>259200){\n",
     " if(!tv&&!calidadManual32&&last&&now-last<500&&++cuadrosAlto32>240){\n"
     "  lentasAlto32=now-last>34?lentasAlto32+1:Math.max(0,lentasAlto32-1);\n"
     "  if(lentasAlto32>=40){tv=true;calidadManual32=true;$('#modo').textContent='TV ligero';$('#modo').setAttribute('aria-pressed','true');canvas.dataset.calidadAuto32='tv';resize();}\n"
     " }\n"
     " if(tv&&last&&now-last<500&&limite32>259200){\n"),
    # Ronda 4 · Faroles (poste + cabeza + halo + mancha de luz en el piso) y charcos que reflejan el cielo.
    ("calle32.receiveShadow=tierra.receiveShadow=true;scene.add(calle32);\n",
     "calle32.receiveShadow=tierra.receiveShadow=true;scene.add(calle32);\n" + FAROLES.lstrip("\n")),
    # Ronda 5 · Faroles y charcos también en los sectores vecinos (y se liberan al retirarlos).
    ("calles.push(...lineas);scene.add(malla);\n",
     "calles.push(...lineas);scene.add(malla);const adorno32=adornar32(lineas);\n"),
    ("vecinos32.set(k,{malla,ids,cx:centro[0],cz:centro[1]});",
     "vecinos32.set(k,{malla,ids,cx:centro[0],cz:centro[1],adorno32});"),
    ("scene.remove(v.malla);v.malla.geometry.dispose();\n",
     "scene.remove(v.malla);v.malla.geometry.dispose();adornar32.retirar?.(v.adorno32);\n"),
    # Ronda 5 · Sombra de contacto barata: la base de cada muro se oscurece (como la oclusión ambiental real).
    ("const edificio=new T.Mesh(g,renovado?[techo32,cercaInicio?estuco32:muroOSM32(f)]:muro);",
     "const edificio=new T.Mesh(g,renovado?[techo32,cercaInicio?estuco32:muroOSM32(f)]:muro);if(renovado)aoBase32(edificio.material[1]);"),
    # Ronda 6: pintura con barniz y vidrio del auto pulido; amanecer y atardecer más vivos.
    ("const pintura=new T.MeshStandardMaterial({color:0x31586a,roughness:.32,metalness:.29});",
     "const pintura=(typeof renovado!=='undefined'&&renovado)?new T.MeshPhysicalMaterial({color:0x31586a,roughness:.3,metalness:.35,clearcoat:1,clearcoatRoughness:.06}):new T.MeshStandardMaterial({color:0x31586a,roughness:.32,metalness:.29});"),
    ("const vidrio=new T.MeshStandardMaterial({color:0x283740,roughness:.22,metalness:.17,side:T.DoubleSide});",
     "const vidrio=new T.MeshStandardMaterial({color:0x283740,roughness:(typeof renovado!=='undefined'&&renovado)?.07:.22,metalness:.17,side:T.DoubleSide});"),
    ("cielo.lerp(new T.Color(0xe2a58b),ocaso*.46);",
     "cielo.lerp(new T.Color(0xe2a58b),ocaso*.46);if(renovado)cielo.lerp(new T.Color(0xf0875a),ocaso*.2);"),
    ("sun.color.copy(base.solColor).lerp(new T.Color(0xf49565),ocaso*.65);",
     "sun.color.copy(base.solColor).lerp(new T.Color(0xf49565),ocaso*.65);if(renovado)sun.color.lerp(new T.Color(0xff6f3a),ocaso*.3);"),
    # Ronda 9: unir edificios por celda (menos llamadas de dibujo).
    ('function indiceVisible32(T,escena,tam=64){\n',
     "function indiceVisible32(T,escena,tam=64,unir=false){\n // Realismo 32: une los edificios de una celda completa en una malla por juego de materiales (menos llamadas de dibujo).\n function unirGrupo32(g){\n  const cubetas=new Map();\n  for(const m of g.nodo.children){\n   const geo=m.geometry,at=geo&&geo.attributes,mats=m.material;\n   const ok=m.isMesh&&at&&!geo.index&&Array.isArray(mats)&&geo.groups.length>0&&!Object.keys(geo.userData||{}).length\n    &&at.position&&at.normal&&at.uv&&Object.keys(at).length===3&&!at.position.isInterleavedBufferAttribute\n    &&at.position.itemSize===3&&at.normal.itemSize===3&&at.uv.itemSize===2\n    &&m.position.x===0&&m.position.y===0&&m.position.z===0&&m.rotation.x===0&&m.rotation.y===0&&m.rotation.z===0\n    &&m.scale.x===1&&m.scale.y===1&&m.scale.z===1;\n   if(!ok)continue;\n   const k=mats.map(x=>x.uuid).join('|')+'|'+m.castShadow+m.receiveShadow;\n   let c=cubetas.get(k);if(!c){c={mats,mallas:[]};cubetas.set(k,c);}c.mallas.push(m);\n  }\n  for(const c of cubetas.values()){\n   if(c.mallas.length<2)continue;\n   const porIndice=c.mats.map(()=>[]);let total=0;\n   for(const m of c.mallas){const gg=m.geometry,cuenta=gg.attributes.position.count;\n    for(const gr of gg.groups){const n=Math.min(gr.count,cuenta-gr.start);\n     if(gr.materialIndex<porIndice.length&&n>0){porIndice[gr.materialIndex].push([gg,gr.start,n]);total+=n;}}}\n   const pos=new Float32Array(total*3),nor=new Float32Array(total*3),uv=new Float32Array(total*2),geo=new T.BufferGeometry();\n   let v=0;\n   porIndice.forEach((lista,mi)=>{const ini=v;\n    for(const [gg,s,n] of lista){const a=gg.attributes;\n     pos.set(a.position.array.subarray(s*3,(s+n)*3),v*3);nor.set(a.normal.array.subarray(s*3,(s+n)*3),v*3);uv.set(a.uv.array.subarray(s*2,(s+n)*2),v*2);v+=n;}\n    if(v>ini)geo.addGroup(ini,v-ini,mi);});\n   geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(nor,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2));\n   geo.computeBoundingBox();geo.computeBoundingSphere();\n   const u=new T.Mesh(geo,c.mats);u.castShadow=c.mallas[0].castShadow;u.receiveShadow=c.mallas[0].receiveShadow;u.userData.unidos32=c.mallas.reduce((t,m)=>t+(m.userData.unidos32||1),0);\n   for(const m of c.mallas){g.nodo.remove(m);m.geometry.dispose();}\n   g.nodo.add(u);\n  }\n  g.unido=true;\n }\n"),
    ('  g.recetas.push(fabricar);\n }',
     '  g.recetas.push(fabricar);g.unido=false;\n }'),
    ('  if(!g.nodo)return 0;\n  const n=g.nodo.children.length;',
     '  if(!g.nodo)return 0;\n  const n=g.hechas||0;g.hechas=0;g.unido=false;'),
    ('   else if(g.nodo)actual+=g.nodo.children.length;',
     '   else if(g.nodo)actual+=g.hechas||0;'),
    ('    while(nuevas>0&&actual<techo&&g.nodo.children.length<g.recetas.length){\n     g.nodo.add(g.recetas[g.nodo.children.length]());--nuevas;++actual;\n    }',
     '    while(nuevas>0&&actual<techo&&(g.hechas||0)<g.recetas.length){\n     g.nodo.add(g.recetas[g.hechas||0]());g.hechas=(g.hechas||0)+1;--nuevas;++actual;\n    }\n    if(unir&&!g.unido&&g.hechas===g.recetas.length)unirGrupo32(g);'),
    ('const sectoresVisible32=indiceVisible32(T,scene);',
     'const sectoresVisible32=indiceVisible32(T,scene,64,renovado);'),
    # Ronda 11 · Parque Juan Pablo II con su borde real (OSM 2026-12-06): pasto solo donde está el parque.
    ('tierra.rotation.x=-Math.PI/2;tierra.position.y=-.02;scene.add(tierra);\n',
     "tierra.rotation.x=-Math.PI/2;tierra.position.y=-.02;scene.add(tierra);\n(()=>{\n // Parque Juan Pablo II (Bajos de Mena): borde real sacado de OpenStreetMap (calles y casas que lo rodean, consulta 2026-12-06).\n // Borde este = Avenida Juanita, sur = La Lecheria, norte = donde terminan Estacion Sierra Nevada y las casas de Pasaje Estacion Yumbel.\n // El oeste sigue mas alla del sector cargado. Caminos internos, arboles y estatua no estaban en los datos abiertos: no se inventan.\n const o=data&&data.origin,s=data&&data.scale;if(!o||!Number.isFinite(s))return;\n const borde=[[-33.622887,-70.612763],[-33.624030,-70.612726],[-33.625038,-70.612688],[-33.625263,-70.612666],[-33.625774,-70.616525],[-33.622887,-70.616525]];\n const pts=borde.map(([la,lo])=>[(lo-o[1])*s,(o[0]-la)*111110]);\n if(Math.hypot(pts[0][0],pts[0][1])>2500)return;\n const forma=new T.Shape(pts.map(([x,z])=>new T.Vector2(x,-z)));\n const g=new T.ShapeGeometry(forma);g.rotateX(-Math.PI/2);\n const pasto=ruido('#6c8546');pasto.repeat.set(1/6,1/6);\n const m=new T.MeshStandardMaterial({color:0xb7c99a,map:pasto,roughness:.96,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});\n const parque=new T.Mesh(g,m);parque.position.y=-.012;parque.receiveShadow=true;parque.name='parque-jp2-real';scene.add(parque);\n canvas.dataset.parqueReal32='osm-2026-12-06';\n})();\n"),
    # Ronda 12 · Sol real: en la vista con hora, el sol sale, sube y se pone donde y cuando lo hace en Santiago hoy.
    ('  const mezcla=Math.max(0,Math.sin((h-6)*Math.PI/12));\n  const ocaso=Math.max(0,1-Math.min(Math.abs(h-6),Math.abs(h-18))/2.5);\n',
     "  // Sol real: posicion del sol en Santiago para la fecha de hoy y la hora elegida (formulas de la NOAA).\n  const sol32=(()=>{\n   const ahora=new Date();let off=-3;\n   try{const z=new Intl.DateTimeFormat('en-US',{timeZone:'America/Santiago',timeZoneName:'shortOffset'}).formatToParts(ahora).find(p=>p.type==='timeZoneName').value;const k=/GMT([+-]\\d+)/.exec(z);if(k)off=Number(k[1]);}catch(e){}\n   const y=ahora.getUTCFullYear(),dia=Math.floor((Date.UTC(y,ahora.getUTCMonth(),ahora.getUTCDate())-Date.UTC(y,0,1))/864e5)+1;\n   const hu=h-off,g=2*Math.PI/365*(dia-1+(hu-12)/24),c=Math.cos,s=Math.sin;\n   const eq=229.18*(.000075+.001868*c(g)-.032077*s(g)-.014615*c(2*g)-.040849*s(2*g));\n   const de=.006918-.399912*c(g)+.070257*s(g)-.006758*c(2*g)+.000907*s(2*g)-.002697*c(3*g)+.00148*s(3*g);\n   const o=data&&data.origin,lat=(o?o[0]:-33.625)*Math.PI/180,lon=o?o[1]:-70.613;\n   const ha=((hu*60+eq+4*lon)/4-180)*Math.PI/180;\n   const el=Math.asin(s(lat)*s(de)+c(lat)*c(de)*c(ha));\n   return {el,az:Math.atan2(s(ha),c(ha)*s(lat)-Math.tan(de)*c(lat))+Math.PI};\n  })();\n  const mezcla=Math.max(0,Math.min(1,(Math.sin(sol32.el)+.05)/.55));\n  const ocaso=Math.max(0,1-Math.abs(sol32.el*180/Math.PI-1)/8);\n"),
    ('const a=(h-6)*Math.PI/12;sun.position.set(-60*Math.cos(a),12+55*mezcla,-28);',
     "sun.position.set(70*Math.sin(sol32.az)*Math.cos(sol32.el),Math.max(2.5,70*Math.sin(sol32.el)),-70*Math.cos(sol32.az)*Math.cos(sol32.el));canvas.dataset.solReal32=(sol32.el*180/Math.PI).toFixed(1)+','+(sol32.az*180/Math.PI).toFixed(1);"),
    ("'Hora simulada · no corresponde a una observación histórica.'",
     "'Sol real de Santiago para hoy a esa hora · cielo simulado.'"),
]

# Ronda 13 (16 dic 2026) · Parque Juan Pablo II: suelo fino (pasto, tierra, piedrecillas) y oclusion ambiental suave,
# niebla mas ligera (empieza a 120 m), sombras estables en un cuadro mas grande, volante y camara suaves.
# Exposicion: ya era fija (ACES, 1.08) y nada la cambia en el juego; no se toca.
_PARQUE_NUEVO = "const g=new T.ShapeGeometry(forma);g.rotateX(-Math.PI/2);\n // Ronda 13: suelo del parque hecho en la tarjeta grafica (pasto fino, tierra gastada, piedrecillas). Sin pasto gigante ni texturas nuevas que descargar.\n // Oclusion ambiental suave junto a las construcciones que tocan el parque: solo apaga la luz del cielo, no la del sol.\n const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),caja=[Math.min(...xs)-3,Math.min(...zs)-3,Math.max(...xs)+3,Math.max(...zs)+3],cajas=[];\n for(const [,p] of (data.buildings||[])){\n  if(!Array.isArray(p)||p.length<3)continue;\n  let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const q of p){a=Math.min(a,q[0]);b=Math.min(b,q[1]);c=Math.max(c,q[0]);d=Math.max(d,q[1]);}\n  if(c<caja[0]||a>caja[2]||d<caja[1]||b>caja[3]||c-a>80||d-b>80)continue;\n  cajas.push(new T.Vector4(a,b,c,d));\n }\n cajas.sort((u,v)=>(v.z-v.x)*(v.w-v.y)-(u.z-u.x)*(u.w-u.y));cajas.length=Math.min(cajas.length,32);\n const usadas=cajas.length;while(cajas.length<32)cajas.push(new T.Vector4(1e6,1e6,1e6,1e6));\n const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.95,metalness:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});\n m.onBeforeCompile=sh=>{\n  sh.uniforms.uCajas32={value:cajas};\n  sh.vertexShader='varying vec3 vSuelo32;\\n'+sh.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\\n vSuelo32=(modelMatrix*vec4(transformed,1.0)).xyz;');\n  sh.fragmentShader='varying vec3 vSuelo32;\\nuniform vec4 uCajas32[32];\\nfloat ph32(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\\nfloat pn32(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(ph32(i),ph32(i+vec2(1.0,0.0)),f.x),mix(ph32(i+vec2(0.0,1.0)),ph32(i+vec2(1.0)),f.x),f.y);}\\n'+sh.fragmentShader\n   .replace('#include <map_fragment>','#include <map_fragment>\\n vec2 q32=vSuelo32.xz;\\n float macro32=.6*pn32(q32*.03)+.4*pn32(q32*.09+7.3);\\n float gasto32=smoothstep(.58,.74,macro32);\\n float fino32=.5*pn32(q32*1.9)+.3*pn32(q32*5.1+3.1)+.2*pn32(q32*13.7+1.7);\\n vec3 pasto32=mix(vec3(.085,.12,.035),vec3(.15,.19,.06),fino32)*(.85+.3*pn32(q32*.45+11.0));\\n vec3 suelo32=mix(vec3(.19,.14,.085),vec3(.27,.21,.13),fino32);\\n vec2 celda32=fract(q32*2.5)-.5;\\n float piedra32=step(.9,ph32(floor(q32*2.5)))*(1.0-smoothstep(.16,.26,length(celda32)))*smoothstep(.3,.9,gasto32+.25*pn32(q32*.2));\\n diffuseColor.rgb=mix(mix(pasto32,suelo32,gasto32),vec3(.29,.28,.26)*(.8+.4*fino32),piedra32*.9);')\n   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\\n roughnessFactor=mix(roughnessFactor,.72,piedra32*.9);')\n   .replace('#include <aomap_fragment>','#include <aomap_fragment>\\n float ao32=1.0;\\n for(int i=0;i<32;i++){vec4 b=uCajas32[i];vec2 d=max(b.xy-q32,q32-b.zw);float e=length(max(d,0.0));ao32*=1.0-.42*exp(-e*e/2.2);}\\n reflectedLight.indirectDiffuse*=ao32;reflectedLight.indirectSpecular*=ao32;');\n };\n m.customProgramCacheKey=()=>'parque-jp2-v2';\n const parque=new T.Mesh(g,m);parque.position.y=-.012;parque.receiveShadow=true;parque.name='parque-jp2-real';scene.add(parque);\n canvas.dataset.parqueReal32='osm-2026-12-06';canvas.dataset.parqueAo32=String(usadas);"
_NIEBLA = ('scene.add(tierra);\n(()=>{', 'scene.add(tierra);\n// Niebla ligera: solo da profundidad, empieza mas lejos.\nif(renovado&&scene.fog&&scene.fog.isFog&&scene.fog.near<120)scene.fog.near=120;\n(()=>{')
def _ronda13(cambios):
    out = []
    for a, n in cambios:
        if a.startswith("tierra.rotation.x=-Math.PI/2;"):
            ini = "const g=new T.ShapeGeometry(forma);"; fin = "canvas.dataset.parqueReal32='osm-2026-12-06';"
            assert n.count(ini) == 1 and n.count(fin) == 1 and n.count(_NIEBLA[0]) == 1
            n = n[:n.index(ini)] + _PARQUE_NUEVO + n[n.index(fin) + len(fin):]
            n = n.replace(_NIEBLA[0], _NIEBLA[1], 1)
        out.append((a, n))
    return out + [('Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:.2,far:175});', '// Sombras: cuadro de 128 m (antes 96) para que no aparezcan de golpe al avanzar; el paso de 12 m sigue calzando con los pixeles del mapa de sombra, asi no tiemblan.\nObject.assign(sun.shadow.camera,{left:-64,right:64,top:64,bottom:-64,near:.2,far:175});sun.shadow.radius=2;'), ('const inclinacion=aporteGiro32(now,dt),turn=turnManual||inclinacion;', 'const inclinacion=aporteGiro32(now,dt),crudo32=turnManual||inclinacion;\n // Volante suave: el giro del teclado entra y sale en una fraccion de segundo, sin tirones.\n pasoAuto32.v32=(pasoAuto32.v32||0)+(crudo32-(pasoAuto32.v32||0))*(1-Math.exp(-dt*(crudo32===0?9:6)));\n const turn=Math.abs(pasoAuto32.v32)<.003?0:pasoAuto32.v32;'), ('const blend=1-Math.exp(-dt*8),dx=x-Math.sin(yaw)*7,dz=z-Math.cos(yaw)*7;', 'const blend=1-Math.exp(-dt*8);\n // Camara estable al girar: sigue el rumbo del auto con un leve retraso, sin latigazos.\n {const c=pasoAuto32.c32??yaw;let d=yaw-c;d=Math.atan2(Math.sin(d),Math.cos(d));pasoAuto32.c32=c+d*(1-Math.exp(-dt*5));}\n const yawCam32=pasoAuto32.c32,dx=x-Math.sin(yawCam32)*7,dz=z-Math.cos(yawCam32)*7;'), ('camera.lookAt(x+Math.sin(yaw)*4,1.2,z+Math.cos(yaw)*4);', 'camera.lookAt(x+Math.sin(yawCam32)*4,1.2,z+Math.cos(yawCam32)*4);'), ('function respawn(c){x=c.x;z=c.z;yaw=c.dir;speed=0;', 'function respawn(c){x=c.x;z=c.z;yaw=c.dir;speed=0;pasoAuto32.c32=c.dir;pasoAuto32.v32=0;')]
CAMBIOS = _ronda13(CAMBIOS)

# Ronda 14 (16 dic 2026) · Suelo de la ciudad sin repeticion visible (manchas de polvo, tierra y pasto seco por posicion).
CAMBIOS = CAMBIOS + [('tierra.material.color.setHex(0xbaad93);', "tierra.material.color.setHex(0xbaad93);\n// Ronda 14: suelo de la ciudad sin repeticion visible. Manchas grandes de polvo y tierra, y algunas zonas de pasto seco, segun la posicion real (sin texturas nuevas).\nif(renovado){const mt=tierra.material;mt.onBeforeCompile=sh=>{\n sh.vertexShader='varying vec3 vSuelo32;\\n'+sh.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\\n vSuelo32=(modelMatrix*vec4(transformed,1.0)).xyz;');\n sh.fragmentShader='varying vec3 vSuelo32;\\n'+RUIDO32+sh.fragmentShader\n  .replace('#include <map_fragment>','#include <map_fragment>\\n vec2 qs32=vSuelo32.xz;\\n float ms32=.55*vn32(qs32*.021)+.3*vn32(qs32*.067+4.1)+.15*vn32(qs32*.23+9.7);\\n diffuseColor.rgb*=.86+.26*ms32;\\n float verde32=smoothstep(.62,.8,vn32(qs32*.013+2.3));\\n diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.98,.74),verde32*.5);')\n  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\\n roughnessFactor=clamp(roughnessFactor*(.92+.16*ms32),.6,1.0);');\n};mt.customProgramCacheKey=()=>'suelo-ciudad32-v1';mt.needsUpdate=true;canvas.dataset.sueloCiudad32='v1';}")]

# Ronda 15 (16 dic 2026) · Orbita 32: Saturno con anillos en el cielo (modulo aparte saturno32.js, se copia tal cual sin "export").
# La camara del juego ve hasta 230 m, por eso va a 190 m con su tamano a escala (se ve igual de grande que a 1800 m).
_SATURNO = Path(__file__).with_name("saturno32.js").read_text(encoding="utf-8").replace("export function saturno32(", "function saturno32(", 1)
assert "function saturno32(" in _SATURNO and "export" not in _SATURNO and "fetch(" not in _SATURNO and "import " not in _SATURNO
CAMBIOS = CAMBIOS + [
    ("const foco32=new T.Group(),direccion32=new T.Vector3();",
     "const foco32=new T.Group(),direccion32=new T.Vector3();\n" + _SATURNO.strip() +
     "\nconst saturno32G=(()=>{try{const g=saturno32(T,scene,{distancia:190,alto:55,tamano:12.5});canvas.dataset.saturno32=g?'si':'no';return g;}catch(e){canvas.dataset.saturno32='error';return null;}})();"),
    ("canvas.dataset.camaraAmbiente=ambienteActivo32?'activa':'normal';",
     "saturno32G?.userData.seguir(camera);canvas.dataset.camaraAmbiente=ambienteActivo32?'activa':'normal';"),
]

# Ronda 16 (16 dic 2026) · Postproceso del laboratorio de realismo (post32.js, módulo aparte): oclusión de contacto,
# resplandor de luces fuertes, bordes suavizados, viñeta y grano suaves. Solo con visual renovado y calidad alta; ?post=0 lo apaga.
# Se autoapaga si el juego baja de ~22 cuadros por segundo. Las fotos y la repetición siguen con el render normal.
_POST = Path(__file__).with_name("post32.js").read_text(encoding="utf-8").replace("if (typeof window !== 'undefined') window.post32 = post32;", "")
assert "function post32(" in _POST and "fetch(" not in _POST and "import " not in _POST and "XMLHttpRequest" not in _POST
CAMBIOS = CAMBIOS + [
    ("gl.outputColorSpace=T.SRGBColorSpace;gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.08;",
     "gl.outputColorSpace=T.SRGBColorSpace;gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.08;\n" + _POST.strip() +
     "\nlet post32G=null,post32Listo32=false;const post32Pedido=renovado&&new URLSearchParams(location.search).get('post')!=='0';"),
    ("iluminar32();gl.render(scene,camera);",
     "iluminar32();if(post32Pedido&&!tv&&!post32Listo32){post32Listo32=true;try{post32G=post32(T,gl,scene,camera,{});}catch(e){post32G=null;}canvas.dataset.post32=post32G?'si':'no';}"
     "if(post32G&&post32G.activo&&!tv){try{post32G.render();canvas.dataset.post32=post32G.nivel;}catch(e){post32G.activo=false;canvas.dataset.post32='error';gl.setRenderTarget(null);gl.render(scene,camera);}}else gl.render(scene,camera);"),
]

# Ronda 17 (17 dic 2026) · Modo viaje (viaje32.js, módulo aparte): esferas de luz que recoger en la calle, combo y récord,
# entidades que flotan y "Brecha 32" con siete seguidas. Con el postproceso, la imagen entra en viaje psicodélico
# (caleidoscopio, color que respira, separación de color), todo lento (< 1 Hz) y suave con "reducir movimiento".
# Teclas: Y prende/apaga, U intensidad. ?viaje=0 lo quita.
# Además el juego ya no está en /jugar/index.html (ahora abre otro juego): la copia de prueba lee la versión Atlas
# que queda en /jugar/ (ciudad32-77e0f10007c78719.html). Ahí la sombra es fija (768) y la exposición no está puesta:
# esas dos anclas pasan a ser flexibles. En visual renovado parte en "Detalle alto" (sigue bajando sola si va lento).
# Ronda 18 (17 dic 2026) · Zyon pidió rehacerlo "de otro nivel": el modo viaje se quita entero y entra el modo DMT (dmt32.js).
# Ya no hay esferas ni caleidoscopio: la ciudad misma cambia (patrón fractal y retícula hexagonal en paredes y calles, edificios que
# respiran, mundo que se curva y gira, hiperespacio calculado en el cielo). Se juega cruzando puertas de geometría sagrada en la calle.
# El postproceso suma rayos de sol entre edificios (luz volumétrica) y pierde el caleidoscopio. Teclas: Y prende/apaga, U sonido. ?dmt=0 lo quita.
_DMT = Path(__file__).with_name("dmt32.js").read_text(encoding="utf-8").replace("if (typeof window !== 'undefined') window.dmt32 = dmt32;", "")
assert "function dmt32(" in _DMT and "fetch(" not in _DMT and "import " not in _DMT and "XMLHttpRequest" not in _DMT and "window.dmt32 =" not in _DMT
_EXPO_VIEJA = "gl.outputColorSpace=T.SRGBColorSpace;gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.08;"
_EXPO = "gl.outputColorSpace=T.SRGBColorSpace;gl.toneMapping=T.ACESFilmicToneMapping;"
_SOMBRA_VIEJA = "sun.shadow.mapSize.set(renovado?1024:768,renovado?1024:768);"
_DMT_BUCLE = ("if(dmt32Pedido&&!dmt32Listo){dmt32Listo=true;try{dmt32G=dmt32(T,scene,camera,{cerca:(a,b)=>{try{return cerca(a,b);}catch(e){return null;}}});}catch(e){dmt32G=null;}canvas.dataset.dmt32=dmt32G?'si':'no';}"
               "if(post32G&&!post32G.sol){try{post32G.sol=sun;}catch(e){}}"
               "if(dmt32G){try{const ps=dmt32G.paso(x,z,yaw);if(post32G)post32G.psico=ps;canvas.dataset.dmtProfundidad32=String(dmt32G.estado.prof);}catch(e){dmt32G=null;canvas.dataset.dmt32='error';}}")
def _ronda17(cambios):
    out, vistos = [], 0
    for a, n in cambios:
        if a == _SOMBRA_VIEJA:
            OPCIONALES.append((a, n)); OPCIONALES.append(("sun.shadow.mapSize.set(768,768);", n)); vistos += 1; continue
        if a == _EXPO_VIEJA:
            assert n.startswith(_EXPO_VIEJA)
            a, n = _EXPO, _EXPO + "gl.toneMappingExposure=1.08;" + n[len(_EXPO_VIEJA):] + "\n" + _DMT.strip() + \
                "\nlet dmt32G=null,dmt32Listo=false;const dmt32Pedido=renovado&&new URLSearchParams(location.search).get('dmt')!=='0';"
            vistos += 1
        elif a == "iluminar32();gl.render(scene,camera);":
            assert n.startswith("iluminar32();if(post32Pedido")
            n = "iluminar32();" + _DMT_BUCLE + n[len("iluminar32();"):]; vistos += 1
        out.append((a, n))
    assert vistos == 3, vistos
    return out
CAMBIOS = _ronda17(CAMBIOS)
OPCIONALES.append(("let x,z,yaw,speed=0,tv=true;",
                   "let x,z,yaw,speed=0,tv=!renovado;if(!tv){const b32=document.getElementById('modo');if(b32){b32.textContent='Detalle alto';b32.setAttribute('aria-pressed','false');}}"))

SCRIPT_RE = re.compile(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", re.S)

# Ronda 10: texturas fuera del HTML. Las 16 imágenes en base64 (4,2 MB) pasan a archivos
# que ya están en el servidor (atlas-prueba-32/), solo si el contenido coincide byte a byte
# con el nombre (sha256) o, si no, con el tamaño. Si no coincide, la textura queda dentro.
TEXTURAS = {
    "foto-2023-original": ("foto-2023-original.188627c20b69.jpg", 105888),
    "s32-asfalto-seco-color": ("s32-asfalto-seco-color.1d71a6cf9ba3.webp", 253378),
    "s32-asfalto-seco-normal": ("s32-asfalto-seco-normal.19f9bacfd637.webp", 280422),
    "s32-asfalto-seco-rough": ("s32-asfalto-seco-rough.406997a1e4a5.webp", 106214),
    "s32-asfalto-humedo-color": ("s32-asfalto-humedo-color.345834c5bdc8.webp", 183920),
    "s32-asfalto-humedo-normal": ("s32-asfalto-humedo-normal.cb61b587eaf2.webp", 204462),
    "s32-asfalto-humedo-rough": ("s32-asfalto-humedo-rough.20dbc590fa45.webp", 132886),
    "s32-fachada-ladrillo-color": ("s32-fachada-ladrillo-color.68cb2c0bf492.webp", 101400),
    "s32-fachada-ladrillo-normal": ("s32-fachada-ladrillo-normal.dcf071270006.webp", 61934),
    "s32-fachada-ladrillo-rough": ("s32-fachada-ladrillo-rough.a6f869a791d0.webp", 126768),
    "calle-a-color": ("calle-a-color.40ca99f97b3a.webp", 308908),
    "calle-a-normal": ("calle-a-normal.c05934b8916e.webp", 441608),
    "calle-a-rough": ("calle-a-rough.f23009e3517d.webp", 322718),
    "calle-b-color": ("calle-b-color.0726d6b7005c.webp", 264040),
    "calle-b-normal": ("calle-b-normal.7937c7037cf8.webp", 245126),
    "calle-b-rough": ("calle-b-rough.fcd23c4634d2.webp", 187200),
}
CARPETA_TEXTURAS = "./atlas-prueba-32/"

def externalizar(html: str, texturas=None, carpeta=None):
    texturas = TEXTURAS if texturas is None else texturas
    carpeta = CARPETA_TEXTURAS if carpeta is None else carpeta
    hechas, quedan = [], []
    for ident, (archivo, tam) in texturas.items():
        patron = re.compile(r'(<template id="' + re.escape(ident) + r'">)data:image/(?:webp|jpeg);base64,([A-Za-z0-9+/=]+)(</template>)')
        m = list(patron.finditer(html))
        if len(m) != 1:
            quedan.append((ident, "no está una vez")); continue
        datos = base64.b64decode(m[0].group(2))
        corto = archivo.rsplit(".", 2)[-2]
        h = hashlib.sha256(datos).hexdigest()
        if h.startswith(corto): prueba = "sha256"
        elif len(datos) == tam: prueba = "tamaño"
        else:
            quedan.append((ident, "contenido distinto")); continue
        html = html[:m[0].start()] + m[0].group(1) + carpeta + archivo + m[0].group(3) + html[m[0].end():]
        hechas.append((ident, len(m[0].group(2)), prueba))
    return html, hechas, quedan

def sha(txt: str) -> str:
    return "sha256-" + base64.b64encode(hashlib.sha256(txt.encode("utf-8")).digest()).decode()

def main(ruta: str) -> int:
    origen = Path(ruta)
    html = origen.read_text(encoding="utf-8")
    if "Realismo 32" in html:
        print("Ya tiene el parche Realismo 32. No hago nada."); return 1
    csp = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)"', html)
    if not csp:
        print("No encontré la CSP."); return 1
    scripts = list(SCRIPT_RE.finditer(html))
    for ancla, _ in CAMBIOS:
        n = html.count(ancla)
        if n != 1:
            print(f"Ancla encontrada {n} veces (debe ser 1): {ancla[:70]!r}"); return 1
    # El script a editar es el que contiene la primera ancla.
    objetivo = next((m for m in scripts if CAMBIOS[0][0] in m.group(1)), None)
    if not objetivo:
        print("No encontré el script principal."); return 1
    cuerpo = objetivo.group(1)
    hash_viejo = sha(cuerpo)
    if hash_viejo not in csp.group(1):
        print("El hash actual del script no está en la CSP; reviso antes de seguir."); return 1
    for ancla, nuevo in CAMBIOS:
        if ancla not in cuerpo:
            print(f"Ancla fuera del script principal: {ancla[:70]!r}"); return 1
        cuerpo = cuerpo.replace(ancla, nuevo, 1)
    extra = 0
    for ancla, nuevo in OPCIONALES:
        if html.count(ancla) == 1 and cuerpo.count(ancla) == 1:
            cuerpo = cuerpo.replace(ancla, nuevo, 1); extra += 1
        else:
            print(f"Opcional omitido (ancla no única): {ancla[:60]!r}")
    hash_nuevo = sha(cuerpo)
    inicio, fin = objetivo.span(1)
    html2 = html[:inicio] + cuerpo + html[fin:]
    html2 = html2.replace(hash_viejo, hash_nuevo, 1)
    # Puente IA32 (propuesta del panel IA32): script aparte al final, con su propio hash en la CSP.
    puente = Path(__file__).with_name("puente-ia32.html")
    if puente.exists():
        frag = puente.read_text(encoding="utf-8").strip()
        m = re.fullmatch(r"<script>(.*)</script>", frag, re.S)
        if not m or html2.count("</html>") != 1 or "ia32.puente.v1" in html2:
            print("Puente IA32 omitido (formato inesperado o ya puesto)."); 
        else:
            h = sha(m.group(1))
            html2 = html2.replace("</html>", frag + "</html>", 1)
            html2 = html2.replace("script-src ", "script-src '" + h + "' ", 1)
            print(f"  puente IA32 agregado con {h}")
    antes = len(html2.encode("utf-8"))
    html2, hechas, quedan = externalizar(html2)
    if hechas:
        print(f"  texturas fuera del HTML: {len(hechas)} ({sum(n for _, n, _ in hechas)/1048576:.2f} MB menos; pruebas: " + ", ".join(sorted({p for *_, p in hechas})) + ")")
    for ident, motivo in quedan:
        print(f"  textura {ident} queda dentro: {motivo}")
    print(f"  tamaño del HTML: {antes/1048576:.2f} MB -> {len(html2.encode('utf-8'))/1048576:.2f} MB")
    destino = origen.with_name(origen.stem + ".realismo32" + origen.suffix)
    destino.write_text(html2, encoding="utf-8")
    print(f"Listo: {destino}\n  hash viejo {hash_viejo}\n  hash nuevo {hash_nuevo}\n  cambios aplicados: {len(CAMBIOS)} + {extra} opcionales")
    return 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "index.html"))
