import * as T from 'three';
import {blank,loadProfile,record,generate,ideas,sites} from './routes.mjs';
const $=s=>document.getElementById(s), stage=$('stage'), storeKey='bahia-viva32-profile-v1';
const labels={explorar:'Cartografía una señal',foto:'Encuadra una postal',restaurar:'Reactiva un jardín'};
const btn={explorar:'Registrar señal',foto:'Guardar postal',restaurar:'Restaurar'};
const instructions={explorar:'Acércate a la baliza y registra su señal.',foto:'Acércate y guarda una foto de la bahía.',restaurar:'Acércate a la baliza y enciende su jardín.'};
let profile=blank();try{profile=loadProfile(localStorage.getItem(storeKey))}catch{}
const save=()=>{try{localStorage.setItem(storeKey,JSON.stringify(profile));return true}catch{return false}};
let route,seed=0, active=false, done=false, x=0,z=2, heading=Math.PI, speed=0, last=performance.now(), keys=new Set();
const motion=matchMedia('(prefers-reduced-motion:reduce)'), simple=new URLSearchParams(location.search).get('modo')==='mapa';
let sky, renderer, scene, cam, luma, marker, sun, hemi, sea, glass, wind, map, lost=false, limit=0;
const obstacle=[], gardens=[], color=new T.Color(), point=new T.Vector3(), chase=new T.Vector3();
const cap=(v,a,b)=>Math.max(a,Math.min(v,b));
const theme={
 gold:{sky:0xb4adb4,fog:0xb4adb4,water:0x2c706a,sun:0xffc17d,ex:1.16,light:2.9,skyLight:0xe1eeff,lamp:1.4},
 rain:{sky:0x547982,fog:0x547982,water:0x175f61,sun:0x9ce0df,ex:1.14,light:1.0,skyLight:0xbce6ff,lamp:2.2},
 night:{sky:0x18253e,fog:0x263653,water:0x103647,sun:0x799bff,ex:1.15,light:1.1,skyLight:0xadc9ff,lamp:3}
};
const r=(i)=>{let n=Math.sin(i*113.921+3.47)*43758.5453;return n-Math.floor(n)};
const tidy=()=>{keys.clear();speed=0};
const canAct=()=>active&&!done&&Math.hypot(x-route.site.x,z-route.site.z)<8;
function choose(input='',initial=false){
 route=generate(input,$('weather').value,profile,seed++);
 if(initial) route={kind:'explorar',climate:profile.weather,site:sites[0],source:'ruta de bienvenida'};
 done=false;profile.weather=route.climate;applyWeather();hud();
}
function applyWeather(){
 if(!renderer||lost)return;
 const v=theme[route.climate];scene.background.set(v.sky);scene.fog.color.set(v.fog);
 scene.fog.near=route.climate==='rain'?38:56;scene.fog.far=route.climate==='rain'?135:224;
 sea.color.set(v.water);sun.color.set(v.sun);sun.intensity=v.light;hemi.color.set(v.skyLight);
 hemi.intensity=route.climate==='night'?1.02:1.64;glass.emissiveIntensity=v.lamp;renderer.toneMappingExposure=v.ex;
 sky.uniforms.uHorizon.value.set(v.sky);sky.uniforms.uZenith.value.set(route.climate==='gold'?0x517eac:route.climate==='rain'?0x284f63:0x0b2144);sky.uniforms.uSun.value.set(route.climate==='gold'?0xffb573:route.climate==='rain'?0xa0c8cd:0xb8caff);sky.uniforms.uGlow.value=route.climate==='rain'?.12:.64;wind.visible=route.climate==='rain'&&!motion.matches;marker.position.set(route.site.x,0,route.site.z);
}
function hud(){
 $('district').textContent=(route.site.band==='costa'?'COSTA':'BARRIO')+' / '+route.site.name.toUpperCase();
 $('goal').textContent=done?'Ruta completada':labels[route.kind];
 $('detail').textContent=done?'Sigue explorando o crea otra ruta desde Mi mundo.':instructions[route.kind];
 $('act').textContent=btn[route.kind];$('act').disabled=!canAct();
}
function direction(){const a=Math.atan2(route.site.x-x,route.site.z-z)-heading;return ['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(a/(Math.PI/4))+8)%8]}
function distance(){
 const d=Math.round(Math.hypot(x-route.site.x,z-route.site.z));
 const t=done?'Exploración libre':d<8?'En la zona · puedes actuar':direction()+' '+d+' m de la baliza';
 if($('distance').textContent!==t)$('distance').textContent=t;
 $('act').disabled=!canAct();
}
function paintMap(){
 const c=map.getContext('2d'), w=map.width,h=map.height,s=Math.min(w,h)/218;
 c.setTransform(s,0,0,s,w/2,h*.52);c.fillStyle='#153b43';c.fillRect(-w/s,-h/s,w*2/s,h*2/s);
 c.fillStyle=route.climate==='night'?'#192b37':'#36564e';c.fillRect(-104,-60,208,164);
 c.strokeStyle='#627575';c.lineWidth=7;c.beginPath();
 for(const n of [-80,-40,0,40,80]){c.moveTo(n,-60);c.lineTo(n,99);c.moveTo(-96,n);c.lineTo(96,n)}
 c.stroke();c.fillStyle='#253f44';for(const b of obstacle)c.fillRect(b[0],b[2],b[1]-b[0],b[3]-b[2]); 
 for(const s of sites){c.fillStyle=s===route.site?'#fce399':'#90d4c2';c.beginPath();c.arc(s.x,s.z,s===route.site?3:1.3,0,Math.PI*2);c.fill()}
 c.save();c.translate(x,z);c.rotate(-heading);c.fillStyle='#e8fff6';c.beginPath();c.moveTo(0,4);c.lineTo(-2.7,-2.4);c.lineTo(2.7,-2.4);c.fill();c.restore();c.setTransform(1,0,0,1,0,0);
}
function fallback(){
 lost=true;if(!map){map=document.createElement('canvas');map.setAttribute('aria-label','Mapa interactivo de respaldo');stage.replaceChildren(map)}
 resize();
}
function resize(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;if(lost){map.width=w;map.height=h;return}
 renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
function buildLayout(){
 for(let i=0;i<5;i++)for(let j=0;j<4;j++){
  if(i===4||j===3&&i===2)continue;
  const cx=i*40-60,cz=j*40-20;
  for(let k=0;k<3;k++){
   const bx=cx+(k%2)*13-6.5,bz=cz+Math.floor(k/2)*14-7;
   const bw=8+r(i*47+j*13+k)*4,bd=9+r(i*17+j*27+k+153)*3;
   obstacle.push([bx-bw/2,bx+bw/2,bz-bd/2,bz+bd/2,7+r(i*11+j*45+k+554)*15]);
  }
 }
}
function build(){
 renderer=new T.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
 renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<720?1:1.35));renderer.toneMapping=T.ACESFilmicToneMapping;
 stage.append(renderer.domElement);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()});
 scene=new T.Scene();scene.background=new T.Color();scene.fog=new T.Fog(0xb4adb4,50,220);
 cam=new T.PerspectiveCamera(58,1,.2,360);
 sky=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{uHorizon:{value:new T.Color()},uZenith:{value:new T.Color()},uSun:{value:new T.Color()},uGlow:{value:0}},vertexShader:'varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
 varying vec3 d;uniform vec3 uHorizon,uZenith,uSun;uniform float uGlow;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){vec3 q=normalize(d);float a=max(q.y,0.);vec3 c=mix(uHorizon,uZenith,smoothstep(-.02,.65,q.y));vec3 sun=normalize(vec3(-.48,.077,-.87));float k=max(dot(q,sun),0.);
 c=mix(c,uSun,pow(k,12.)*uGlow*(1.-a)); c+=uSun*2.6*smoothstep(.99962,.99987,k)*uGlow;
 vec2 uv=q.xz/(a+.09);float w=n(uv*vec2(2.1,4.))+n(uv*vec2(7.8,9.))*.37+n(uv*vec2(13.5,22.))*.11;
 float clouds=smoothstep(.66,1.07,w)*smoothstep(.009,.13,a)*(1.-smoothstep(.57,.95,a));
 c=mix(c,mix(uHorizon*.57,uSun*.68,pow(k,2.)),clouds*.75);gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const dome=new T.Mesh(new T.SphereGeometry(270,32,16),sky);dome.renderOrder=-100;scene.add(dome);

 hemi=new T.HemisphereLight(0xd0e6fb,0x6e6352,1.3);scene.add(hemi);
 sun=new T.DirectionalLight(0xffcb8a,3);sun.position.set(-60,42,-70);scene.add(sun);
 const tex=(name,repeatX=1,repeatY=1)=>{const t=new T.TextureLoader().load('./'+name+'.webp');t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeatX,repeatY);t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t};
 const mat=(c,p={})=>new T.MeshStandardMaterial({color:c,roughness:.76,...p});
 const pavement=mat(0x748079,{map:tex('terrain',22,23)}), road=mat(0x929da6,{map:tex('asphalt',1,20),roughness:.67}), side=mat(0xaeb9b1), trim=mat(0x252e34), lane=mat(0xe1d0a5,{emissive:0x262014});
 const crossRoad=mat(0x929da6,{map:tex('asphalt',20,1),roughness:.67});
 const facade=mat(0xd6d8d0,{map:tex('facade'),roughness:.78});
 glass=mat(0x496e7c,{emissive:0x574333,roughness:.30});
 sea=mat(0x2c706a,{metalness:.28,roughness:.38});
 const box=new T.BoxGeometry(), orb=new T.SphereGeometry(1,16,12);
 const groups=new Map();
 function push(m,...vals){if(!groups.has(m))groups.set(m,[]);groups.get(m).push(vals)}
 function mesh(g,m,px,py,pz,sx,sy,sz,parent=scene){const q=new T.Mesh(g,m);q.position.set(px,py,pz);q.scale.set(sx,sy,sz);parent.add(q);return q}
 mesh(box,pavement,0,-.23,20,198,.4,160);mesh(box,sea,0,-1.5,-122,700,1,160);
 push(side,0,.12,-58,192,.30,6);push(trim,0,.52,-61,192,.7,.22);
 const foam=mat(0x82b1b0,{roughness:.5});for(let i=0;i<85;i++){const a=i*17+40;push(foam,(i*27%274)-137,-.97,-63-r(a)*113,3+r(a+1)*11,.02,.1+r(a+17)*.11)}
 for(const n of [-80,-40,0,40,80]){
  push(road,n,.008,20,9,.025,155);
  push(crossRoad,0,.025,n< -60?-51:n,192,.028,8);
  for(let t=-3;t<=3;t++){push(lane,t*1.03,.054,n+5.2,.55,.018,2.2);if(n>=-40)push(lane,n-5.2,.055,t*1.03,2.2,.018,.55)}
  for(const s of [-1,1])push(side,n+s*5.3,.06,20,1.6,.13,155);
  for(let i=0;i<26;i++){push(lane,n,.037,95-i*5.7,.13,.018,2.55);if(n>=-40)push(lane,90-i*7,.047,n,3,.015,.13)}
 }
 const altFacade=mat(0x979f9b,{map:facade.map}), lightFacade=mat(0xffcf9b,{map:facade.map});
 for(const [a,b,c,d,h] of obstacle){
  const bx=(a+b)/2,bz=(c+d)/2,w=b-a,q=d-c;
  const wall=[facade,altFacade,lightFacade][Math.floor(r(a+127)*3)];push(wall,bx,h*.5,bz,w,h,q);if(h>13){push(wall,bx+.25,h+.87,bz-.31,w*.64,1.74,q*.57);push(trim,bx+.25,h+1.79,bz-.31,w*.65,.13,q*.59);}push(trim,bx,h,bz,w+.26,.26,q+.26);push(trim,bx,.34,bz,w+.08,.68,q+.08);
  const levels=Math.floor(h/2.75);
  for(let f=1;f<=levels;f++){for(const s of [-1,1]){if(r(f+h)>.27){push(glass,bx-.17*w,f*2.5,bz+s*(q/2+.03),w*.19,.53,.04);push(glass,bx+.18*w,f*2.5,bz+s*(q/2+.03),w*.21,.53,.04)}}}
 }
 const leaves=mat(0x456d46,{map:tex('terrain',2,2)}),leaves2=mat(0x638050,{map:leaves.map}), trunk=mat(0x564439);
 for(let i=0;i<44;i++){const xx=i<24?i*8-94:((i%5)*40-74),zz=i<24?-54:((i-24)*9%130-37);push(trunk,xx,1.25,zz,.22,2.5,.22);
 for(let j=0;j<4;j++){const a=j*Math.PI*.5+i;mesh(orb,j===1?leaves2:leaves,xx+Math.cos(a)*.78,2.9+r(i+j)*.8+(j===2?.52:0),zz+Math.sin(a)*.78,.83+r(i+j+32)*.57,.82+r(i+j+51)*.48,.87)}}
 for(let i=0;i<31;i++){const xx=i*6-90;push(trim,xx,1.7,-56,.14,3.4,.14);push(glass,xx,.0+3.43,-56,.67,.15,.28)}
 for(const [m,num] of groups){const batch=new T.InstancedMesh(box,m,num.length),dummy=new T.Object3D();num.forEach(([a,b,c,d,e,f],i)=>{dummy.position.set(a,b,c);dummy.scale.set(d,e,f);dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix)});scene.add(batch)}
 const body=mat(0xacc7cc,{metalness:.55,roughness:.26});
 const glow=new T.MeshBasicMaterial({color:0x83ffde}), amber=new T.MeshBasicMaterial({color:0xffe0a1});
 luma=new T.Group();scene.add(luma);mesh(orb,body,0,0,0,.68,.27,.8,luma);mesh(orb,glow,0,0,-.70,.28,.055,.09,luma);
 for(const sign of [-1,1]){mesh(orb,body,sign*.75,-.04,0,.47,.11,.36,luma);mesh(orb,glow,sign*.9,-.105,0,.22,.04,.19,luma)}
 marker=new T.Group();scene.add(marker);const ring=mesh(new T.TorusGeometry(3.6,.045,6,48),amber,0,.19,0,1,1,1,marker);ring.rotation.x=Math.PI/2;
 mesh(new T.CylinderGeometry(.035,.035,7,8),new T.MeshBasicMaterial({color:0xbadcc3,transparent:true,opacity:.6}),0,3.5,0,1,1,1,marker);
 const rain=new Float32Array(120*6);for(let i=0;i<120;i++){const a=r(i)*100-50,b=r(i+900)*40,c=r(i+400)*100-50;rain.set([a,b,c,a+.14,b-.6,c],i*6)}
 const rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(rain,3));wind=new T.LineSegments(rg,new T.LineBasicMaterial({color:0xabdce2,transparent:true,opacity:.33}));scene.add(wind);
}
function render(now,dt){
 if(lost){paintMap();return}
 const wave=motion.matches?0:Math.sin(now*.003)*.16;
 luma.position.set(x,1.55+wave,z);luma.rotation.y=heading;
 point.set(x+Math.sin(heading)*8,1.35,z+Math.cos(heading)*8);
 chase.set(x-Math.sin(heading)*8,5.0,z-Math.cos(heading)*8);
 if(dt)cam.position.lerp(chase,1-Math.exp(-dt*8));else cam.position.copy(chase);
 cam.lookAt(point);wind.position.set(x, -((now*.01)%9), z);
 renderer.render(scene,cam);
}
function step(now){
 requestAnimationFrame(step);let dt=Math.min(.06,(now-last)/1000);last=now;
 if(document.hidden||!active||$('studio').open)return;
 if(keys.has('left'))heading+=dt*1.8;
 if(keys.has('right'))heading-=dt*1.8;
 const thrust=keys.has('up')?15:keys.has('down')?-7:0;speed+=(thrust-speed)*(1-Math.exp(-dt*5));
 const fx=cap(x+Math.sin(heading)*speed*dt,-92,92),fz=cap(z+Math.cos(heading)*speed*dt,-57,93);
 const free=(a,b)=>!obstacle.some(([left,right,min,max])=>a>=left-.85&&a<=right+.85&&b>=min-.85&&b<=max+.85);
 if(free(fx,z))x=fx;if(free(x,fz))z=fz;
 if(now-limit>100){distance();limit=now}render(now,dt);
}
function complete(){
 if(!canAct())return;
 done=true;record(profile,route.kind);save();syncProfile();hud();distance();
 if(route.kind==='restaurar'&&!lost){
  const plant=new T.Mesh(new T.IcosahedronGeometry(.65,1),new T.MeshBasicMaterial({color:0x9af5b7,wireframe:true}));
  const {x:a,z:b}=route.site;plant.position.set(a,1.0,b);scene.add(plant);gardens.push(plant);
  if(gardens.length>12){const p=gardens.shift();scene.remove(p);p.geometry.dispose();p.material.dispose()}
 }
 if(route.kind==='foto'){
  render(performance.now(),0);
  const canvas=lost?map:renderer.domElement;
  canvas.toBlob(blob=>{if(!blob){$('detail').textContent='No se pudo guardar la postal en este navegador.';return}
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='bahia-viva32-postal.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),15000)},'image/png');
 }
}
const keyMap={w:'up',ArrowUp:'up',s:'down',ArrowDown:'down',a:'left',ArrowLeft:'left',d:'right',ArrowRight:'right'};
addEventListener('keydown',e=>{if(!active||$('studio').open||e.altKey||e.metaKey||e.ctrlKey)return;const k=keyMap[e.key]||keyMap[e.key.toLowerCase()];if(k){e.preventDefault();keys.add(k)}if(e.key.toLowerCase()==='e'&&!e.repeat)complete()});
addEventListener('keyup',e=>{keys.delete(keyMap[e.key]||keyMap[e.key.toLowerCase()])});
for(const b of document.querySelectorAll('[data-key]')){
 const k=b.dataset.key;b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(k)};for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>keys.delete(k));
}
addEventListener('blur',tidy);document.addEventListener('visibilitychange',tidy);
addEventListener('resize',()=>{resize();render(performance.now(),0)});
function syncProfile(){const total=Object.values(profile.scores).reduce((a,b)=>a+b,0);$('profile').textContent=profile.enabled?'Perfil local · '+total+' rutas completadas para recomendaciones.':'Perfil desactivado. No se registran preferencias de juego.'}
$('open').onclick=()=>{tidy();$('weather').value=route.climate;$('adapt').checked=profile.enabled;$('settingsStatus').textContent='';syncProfile();$('studio').showModal()};
$('preferences').onsubmit=e=>{if(!e.submitter){e.preventDefault();$('apply').click()}};
$('adapt').onchange=()=>{profile.enabled=$('adapt').checked;if(!profile.enabled)profile.scores=blank().scores;save();syncProfile()};
$('reset').onclick=()=>{profile=blank();$('adapt').checked=false;$('prompt').value='';$('weather').value='gold';$('settingsStatus').textContent='Perfil eliminado.';try{localStorage.removeItem(storeKey)}catch{}syncProfile()};
$('apply').onclick=()=>{const value=$('prompt').value;choose(value);save();$('studio').close();if(active){$('detail').textContent=value.trim()&&!route.recognized?'No reconocí el pedido. Prueba «fotos», «explorar» o «restaurar». '+instructions[route.kind]:instructions[route.kind]+' Ruta según '+route.source+'.';distance()}render(performance.now(),0)};
$('act').onclick=complete;
$('start').onclick=()=>{active=true;$('welcome').hidden=true;for(const id of ['mission','pad','tip'])$(id).hidden=false;hud();distance();tidy();last=performance.now()};
buildLayout();if(simple)fallback();else try{build();resize()}catch{fallback()}
choose('',true);render(performance.now(),0);
$('start').textContent=lost?'Explorar con mapa 2D':'Explorar la bahía';$('start').disabled=false;
requestAnimationFrame(step);
