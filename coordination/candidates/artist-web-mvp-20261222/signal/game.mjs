const $=s=>document.querySelector(s),canvas=$('#view'),status=$('#status'),cue=$('#cue'),portal=$('#portal');
const GSH='f2f0c042a91deac9ed083fbe98c98d09c76beb652d4a8a8f515ec770578d2cca',MSH='fb94e8377d4461619f13b88f01bb687dff5e310430661d353da8676debdd9426';
const KEY='ia32.artist.signal27.v1',PART='ia32.artist.signal27.progress.v1',CROSS='ia32.artist.crossover.v1';
const defs=[{id:'rrcv00mMTlc',name:'LO K SIENTE · Señal aérea',at:6,color:[1,.61,.12],seq:['arrowleft','arrowup','arrowright','arrowdown']},{id:'cAyEMwBxXKE',name:'PELOXO · Pulso de luz',at:23,color:[.2,.92,.57],seq:['arrowup','arrowleft','arrowdown','arrowright']},{id:'gz2aaO_aH34',name:'KARRO · Eco violeta',at:47,color:[.71,.32,1],seq:['arrowright','arrowdown','arrowleft','arrowup']}];
const arrows=['arrowleft','arrowright','arrowup','arrowdown'],symbols={arrowleft:'←',arrowright:'→',arrowup:'↑',arrowdown:'↓'};
let gl=null,ready=false,webgl=false,failed=null,paused=true,active=null,beatIndex=0,beatAge=0,misses=0,completed=[],checkpoints=[],path=[],solids=[],floors=[],frames=0,drawCalls=0,triangles=0,assetTriangles=0,moving=false,lastTick=0,lastFrameDraw=0,dirty=true,model=[],marker=null,shader,uni={},white=null,ac=null,drag=null;
let pos={x:0,y:.16,z:0},yaw=-Math.atan(.158),pitch=0;const keyboard=new Set(),touch=new Map();
const held=()=>new Set([...keyboard,...touch.values()]);const pulseOpen=()=>active!==null&&beatAge%1.1<.86;
function getJSON(key){try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}}
function put(key,val){try{localStorage.setItem(key,JSON.stringify(val))}catch{}}
function remove(key){try{localStorage.removeItem(key)}catch{}}
function loadProgress(){const p=getJSON(PART);completed=Array.isArray(p)?defs.filter(d=>p.includes(d.id)).map(d=>d.id):[];const done=getJSON(KEY);if(done?.schema==='ia32.artist.complete.v1'&&done.completed===true)completed=defs.map(d=>d.id);if(completed.length===3&&!done?.completed)completed=[];}
function persist(){put(PART,completed);if(completed.length===3){const state={schema:'ia32.artist.complete.v1',completed:true};put(KEY,state);window.dispatchEvent(new CustomEvent('signal27-completed',{detail:state}));}}
function stopInput(){keyboard.clear();touch.clear();drag=null;moving=false}
function fail(reason){ready=false;paused=true;failed=String(reason);stopInput();$('#error').hidden=false;$('#error').textContent='No se pudo iniciar WebGL2 real: '+failed+'. No se reemplaza por 3D simulado.';$('#start').disabled=$('#pause').disabled=$('#reset').disabled=true;status.textContent='Escena no disponible';}
function pause(v){if(!ready)return;paused=v;stopInput();dirty=true;updateHUD()}
function sound(freq=500,vol=.04){try{if(!ac)ac=new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.frequency.value=freq;o.type='sine';g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.10);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+.12)}catch{}}
function audioGesture(){try{if(!ac)ac=new (window.AudioContext||window.webkitAudioContext)();ac.resume()?.catch(()=>{})}catch{}}
function nearMission(){return checkpoints.find(c=>!completed.includes(c.id)&&Math.hypot(pos.x-c.x,pos.z-c.z)<2.6)||null}
function interact(){if(!ready||paused||active)return;const c=nearMission();if(!c){status.textContent='Camina hasta una baliza luminosa a menos de 2,6m.';return}active=c;beatIndex=0;beatAge=0;stopInput();sound(550);updateHUD()}
function tap(k){if(!active||paused||!arrows.includes(k))return;if(k!==active.seq[beatIndex]||!pulseOpen()){misses++;sound(160,.03);return}beatIndex++;beatAge=0;sound(470+beatIndex*90);if(beatIndex===active.seq.length){completed.push(active.id);active=null;beatIndex=0;stopInput();persist();sound(800);updateHUD()}}
function reset(){if(!ready)return;phase=bob=0;stance=0;stamina=1;tired=false;completed=[];active=null;misses=beatIndex=beatAge=0;remove(KEY);remove(PART);pos={...path[0]};yaw=-Math.atan(.158);pitch=0;stopInput();dirty=true;updateHUD()}
function keyOf(k){return k===' '?'space':k.toLowerCase()}
const allowed=new Set(['w','a','s','d','e','space','shift','c',...arrows]);
function action(k){if(!ready||paused)return;if(k==='e'||k==='space'){interact();return}if(active&&arrows.includes(k))tap(k)}
window.addEventListener('keydown',e=>{if(e.target?.closest?.('dialog,input,textarea,[contenteditable]'))return;const k=keyOf(e.key);if(!allowed.has(k))return;e.preventDefault();if(!ready||paused||e.repeat)return;keyboard.add(k);action(k)});
window.addEventListener('keyup',e=>{if(e.target?.closest?.('dialog,input,textarea,[contenteditable]'))return;const k=keyOf(e.key);if(allowed.has(k)){keyboard.delete(k);e.preventDefault()}});
for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',e=>{e.preventDefault();if(!ready||paused)return;try{b.setPointerCapture(e.pointerId)}catch{};touch.set(e.pointerId,b.dataset.key);audioGesture();action(b.dataset.key)});for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,e=>{touch.delete(e.pointerId)})}
canvas.addEventListener('pointerdown',e=>{if(!ready||paused)return;canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY}});canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId||paused)return;yaw+=(e.clientX-drag.x)*.005;pitch=Math.max(-.68,Math.min(.68,pitch-(e.clientY-drag.y)*.004));drag.x=e.clientX;drag.y=e.clientY});for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(drag?.id===e.pointerId)drag=null});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('contexto gráfico perdido')});window.addEventListener('blur',()=>pause(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)});window.addEventListener('resize',()=>{dirty=true});
$('#start').onclick=()=>{audioGesture();pause(false)};$('#pause').onclick=()=>pause(!paused);$('#reset').onclick=reset;portal.textContent='Continuar a Ruta FN →';
function inPoly(x,z,p){let a=true,b=true;for(let i=0;i<p.length;i++){const u=p[i],v=p[(i+1)%p.length],c=(v.x-u.x)*(z-u.z)-(v.z-u.z)*(x-u.x);a&&=c>=-1e-7;b&&=c<=1e-7}return a||b}
function distPoly(x,z,p){if(inPoly(x,z,p))return 0;let d=Infinity;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));d=Math.min(d,Math.hypot(x-a.x-t*dx,z-a.z-t*dz))}return d}
function floorAt(x,z){let h=-Infinity;for(const p of floors)if(inPoly(x,z,p))h=Math.max(h,p[0].y);return h}
function canStep(x,z){if(Math.abs(x)>47.5||Math.abs(z)>47.5||solids.some(p=>distPoly(x,z,p)<.35))return false;const y=floorAt(x,z);if(!Number.isFinite(y)||Math.abs(y-pos.y)>.25)return false;pos={x,y,z};return true}
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
let phase=0,bob=0;
function recover(dt){
 stamina=Math.min(1,stamina+dt*.15);
 if(stamina>=.3-1e-9)tired=false;
}
let stance=0, stamina=1, tired=false;
function step(dt){moving=false;if(paused)return;const blend=1-Math.exp(-15*dt);bob*=1-blend;if(active){recover(dt);const prev=Math.floor(beatAge/1.1);beatAge+=dt;if(Math.floor(beatAge/1.1)!==prev)sound(420,.02);return}const k=held(),turn=Number(k.has('arrowright'))-Number(k.has('arrowleft'));yaw+=turn*1.65*dt;const f=Number(k.has('w')||k.has('arrowup'))-Number(k.has('s')||k.has('arrowdown'));const side=Number(k.has('d'))-Number(k.has('a'));const length=Math.hypot(f,side);const low=k.has('c');
stance+=(Number(low)-stance)*(1-Math.exp(-12*dt));
const sprint=!low&&!tired&&f>0&&k.has('shift');
if(!sprint)recover(dt);
if(!length)return;
const speed=low?1.85:sprint?6.3:4;
const dx=(Math.sin(yaw)*f+Math.cos(yaw)*side)/length*speed*dt,dz=(-Math.cos(yaw)*f+Math.sin(yaw)*side)/length*speed*dt;const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.1));const before={...pos};for(let i=0;i<n;i++){const sx=dx/n,sz=dz/n;if(!canStep(pos.x+sx,pos.z+sz)){canStep(pos.x+sx,pos.z);canStep(pos.x,pos.z+sz)}}moving=Math.hypot(pos.x-before.x,pos.z-before.z)>1e-6;
if(!moving){if(sprint)recover(dt);return}
if(sprint){
 stamina-=dt/6;
 if(stamina<1e-9){stamina=0;tired=true}
}
if(!reducedMotion.matches){
 phase=(phase+Math.hypot(pos.x-before.x,pos.z-before.z)*(sprint?3.4:4.5))%(2*Math.PI);
 bob+=blend*Math.sin(phase)*(low? .007:sprint? .026:.014);
}}
function updateHUD(){if(!ready)return;$('#start').disabled=!paused;$('#pause').disabled=false;$('#pause').textContent=paused?'Continuar':'Pausa';$('#reset').disabled=false;const near=nearMission();let msg=paused?'Pausa · Entrar para continuar.':active?active.name+' · '+(beatIndex+1)+'/4 · acierta la flecha mientras brilla.':near?'E para activar '+near.name:completed.length===3?'Tres señales recuperadas. Salida hacia Ruta FN al final de la calle.':'Sigue las balizas de luz · '+completed.length+'/3 · WASD / arrastra para mirar';status.textContent=msg;cue.textContent=active?(pulseOpen()?'● ':'○ ')+symbols[active.seq[beatIndex]]:'E · Señal / ← → gira';cue.style.opacity=active&&!pulseOpen()?'.4':'1';portal.hidden=!(completed.length===3&&Math.hypot(pos.x-path.at(-1).x,pos.z-path.at(-1).z)<10);const list=$('#missions');list.replaceChildren(...checkpoints.map(c=>{const li=document.createElement('li');li.textContent=(completed.includes(c.id)?'✓ ':'○ ')+c.name+' · '+Math.round(Math.hypot(pos.x-c.x,pos.z-c.z))+'m';li.className=completed.includes(c.id)?'done':'';return li}))}
window.signal27QA=Object.freeze({getState:()=>({ready,webgl,paused,failed,completed:[...completed],active:active?.id??null,expected:active?.seq[beatIndex]??null,pulseOpen:pulseOpen(),beatIndex,misses,position:{...pos},yaw,moving,stance,stamina,held:[...held()],keyboard:[...keyboard],touch:[...touch.values()],checkpoints:checkpoints.map(({id,x,y,z})=>({id,x,y,z})),drawCalls,triangles,assetTriangles,frames,crossover:getJSON(CROSS)})});
const ID=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function mul(a,b){const c=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)c[i*4+j]+=a[k*4+j]*b[i*4+k];return c}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
function look(e,d){const z=d.map(x=>-x),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1])}
function perspective(a){const f=1/Math.tan(65*Math.PI/360),n=.07,z=130;return new Float32Array([f/a,0,0,0,0,f,0,0,0,0,(z+n)/(n-z),-1,0,0,2*z*n/(n-z),0])}
function transform(n){if(n.matrix)return new Float32Array(n.matrix);const [x,y,z,w]=n.rotation||[0,0,0,1],s=n.scale||[1,1,1],t=n.translation||[0,0,0];return new Float32Array([(1-2*(y*y+z*z))*s[0],2*(x*y+w*z)*s[0],2*(x*z-w*y)*s[0],0,2*(x*y-w*z)*s[1],(1-2*(x*x+z*z))*s[1],2*(y*z+w*x)*s[1],0,2*(x*z+w*y)*s[2],2*(y*z-w*x)*s[2],(1-2*(x*x+y*y))*s[2],0,...t,1])}
function compile(type,src){const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh}
function setupShader(){shader=gl.createProgram();gl.attachShader(shader,compile(gl.VERTEX_SHADER,`#version 300 es
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNorm;layout(location=2) in vec2 aUV;uniform mat4 uModel,uVP;out vec3 vP,vN;out vec2 vUV;void main(){vec4 p=uModel*vec4(aPos,1.);vP=p.xyz;vN=normalize(transpose(inverse(mat3(uModel)))*aNorm);vUV=aUV;gl_Position=uVP*p;}`));gl.attachShader(shader,compile(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;in vec3 vP,vN;in vec2 vUV;uniform sampler2D uTex;uniform vec3 uBase,uEmit,uEye;out vec4 frag;float dampPatch(vec2 p){
 vec2 cell=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 vec4 h=fract(dot(cell,vec2(.1031,.11369))+vec4(0.,.1031,.11369,.21679));
 h=h*(h+33.33);
 h=fract(h*(h+h));
 return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
vec3 lamp(float z,vec3 N,vec3 V,vec3 base,float wet){
 float x=3.7+mix(8.16,23.328,clamp((z+48.)/96.,0.,1.));
 vec3 delta=vec3(x,5.9,z)-vP;
 float r2=max(dot(delta,delta),.0001);
 vec3 L=delta*inversesqrt(r2);
 float nl=max(dot(N,L),0.);
 float edge=1.-smoothstep(10.,16.,abs(delta.z));
 float spec=0.;
 if(wet>0. && nl>0.){
  float rv=max(dot(reflect(-L,N),V),0.);
  spec=wet*pow(rv,24.)/(1.+.035*r2);
 }
 return vec3(1.,.65,.34)*edge*(base*(nl*4.3+0.32*(1.-abs(N.y))*(1.-smoothstep(.15,2.7,vP.y)))/(1.+.13*r2)+spec);
}
void main(){
 vec3 N=normalize(vN),V=normalize(uEye-vP);
 vec3 base=texture(uTex,vUV).rgb*uBase;
 float grazing=1.-clamp(dot(N,V),0.,1.);
 float wet=smoothstep(.85,.97,N.y)*(1.-smoothstep(.7,1.,vP.y))*(.12+.88*grazing*grazing);
 if(wet>0.){
  vec2 q=vP.xz*vec2(.72,1.15);
  float mask=smoothstep(.29,.74,dampPatch(q)*.76+dampPatch(q*3.7)*.24);
  mask=mix(mask,.45,smoothstep(14.,32.,distance(vP,uEye)));
  base*=1.-.29*mask;
  wet*=mix(.22,1.65,mask);
 }
 float z=clamp(floor((vP.z+38.)/16.)*16.-38.,-38.,26.);
 // Warm ground bounce and cool skylight in linear RGB.
 vec3 ambient=mix(vec3(.115,.087,.072),vec3(.24,.29,.34),clamp(.5+.5*N.y,0.,1.));
 vec3 c=base*ambient+uEmit+lamp(z,N,V,base,wet)+lamp(z+16.,N,V,base,wet);
c=pow(c/(c+vec3(.64)),vec3(1./2.2));float rangeM=max(length(uEye-vP)-3.,0.);
 float density=mix(.016,.009,smoothstep(.3,7.,vP.y));
 float fog=1.-exp(-density*rangeM);frag=vec4(mix(c,vec3(.031,.043,.061),fog),1.);}`));gl.linkProgram(shader);if(!gl.getProgramParameter(shader,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(shader));gl.useProgram(shader);for(const key of ['uModel','uVP','uTex','uBase','uEmit','uEye'])uni[key]=gl.getUniformLocation(shader,key);gl.uniform1i(uni.uTex,0);white=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,white);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE)}
async function checked(url,hash){const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error(url+' HTTP '+r.status);const a=await r.arrayBuffer();if(!crypto.subtle)throw Error('se requiere localhost HTTP o HTTPS seguro para verificar SHA256');const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',a))].map(x=>x.toString(16).padStart(2,'0')).join('');if(h!==hash)throw Error('SHA256 no coincide: '+url);return a}
function attrib(data,n,loc){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,0,0)}
function vao(pos,nor,uv,ix){const v=gl.createVertexArray();gl.bindVertexArray(v);attrib(pos,3,0);attrib(nor,3,1);attrib(uv,2,2);let type=0;if(ix){const b=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);type=ix instanceof Uint16Array?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT}gl.bindVertexArray(null);return{vao:v,count:ix?.length??pos.length/3,type}}
async function parseGLB(buf){const dv=new DataView(buf);if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==buf.byteLength)throw Error('GLB header');const n=dv.getUint32(12,true);if(dv.getUint32(16,true)!==0x4e4f534a)throw Error('GLB JSON');const j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,n)));const bin=20+n+8;if(dv.getUint32(20+n+4,true)!==0x004e4942||bin+dv.getUint32(20+n,true)>buf.byteLength)throw Error('GLB buffer');const textures=new Map();function access(i){const a=j.accessors[i],v=j.bufferViews[a.bufferView];if(v.byteStride||a.sparse||v.buffer!==0)throw Error('unsupported accessor');const dim={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];const T={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];if(!dim||!T)throw Error('component');return new T(buf,bin+(v.byteOffset||0)+(a.byteOffset||0),a.count*dim)}async function tex(i){if(i===undefined)return white;if(textures.has(i))return textures.get(i);const src=j.images[j.textures[i].source],v=j.bufferViews[src.bufferView];const bmp=await createImageBitmap(new Blob([new Uint8Array(buf,bin+(v.byteOffset||0),v.byteLength)],{type:src.mimeType}),{colorSpaceConversion:'none'});const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,bmp);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.generateMipmap(gl.TEXTURE_2D);bmp.close();textures.set(i,t);return t}const mats=[];for(const m of j.materials){const p=m.pbrMetallicRoughness||{};mats.push({base:(p.baseColorFactor||[1,1,1]).slice(0,3),emit:(m.emissiveFactor||[0,0,0]).map(v=>v*(m.extensions?.KHR_materials_emissive_strength?.emissiveStrength??1)),tex:await tex(p.baseColorTexture?.index)})}const cache=new Map();function visit(i,parent){const nd=j.nodes[i],matrix=mul(parent,transform(nd));if(nd.mesh!==undefined){for(const p of j.meshes[nd.mesh].primitives){if((p.mode??4)!==4)throw Error('not triangles');const key=JSON.stringify([p.attributes,p.indices]);let geom=cache.get(key);if(!geom){geom=vao(access(p.attributes.POSITION),access(p.attributes.NORMAL),access(p.attributes.TEXCOORD_0),p.indices===undefined?null:access(p.indices));cache.set(key,geom)}model.push({geom,matrix,mat:mats[p.material]});assetTriangles+=geom.count/3}}for(const c of nd.children||[])visit(c,matrix)}for(const i of j.scenes[j.scene??0].nodes)visit(i,ID);if(model.length!==14||assetTriangles!==6376)throw Error('geometría original no coincide: '+model.length+'/'+assetTriangles)}
function makeMarker(){const p=[],n=[],u=[];const faces=[[[1,0,0],[[1,0,-1],[1,0,1],[1,2,1],[1,2,-1]]],[[-1,0,0],[[-1,0,1],[-1,0,-1],[-1,2,-1],[-1,2,1]]],[[0,0,1],[[1,0,1],[-1,0,1],[-1,2,1],[1,2,1]]],[[0,0,-1],[[-1,0,-1],[1,0,-1],[1,2,-1],[-1,2,-1]]],[[0,1,0],[[-1,2,-1],[1,2,-1],[1,2,1],[-1,2,1]]],[[0,-1,0],[[-1,0,1],[1,0,1],[1,0,-1],[-1,0,-1]]]];for(const [normal,vs] of faces)for(const i of [0,1,2,0,2,3]){p.push(...vs[i]);n.push(...normal);u.push(0,0)}return vao(new Float32Array(p),new Float32Array(n),new Float32Array(u),null)}
function resize(){const d=Math.min(devicePixelRatio||1,1.5),scale=Math.min(d,1280/Math.max(1,canvas.clientWidth),720/Math.max(1,canvas.clientHeight));const w=Math.max(1,Math.round(canvas.clientWidth*scale)),h=Math.max(1,Math.round(canvas.clientHeight*scale));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h)}
function drawObj(g,m,mat){gl.uniformMatrix4fv(uni.uModel,false,m);gl.uniform3fv(uni.uBase,mat.base);gl.uniform3fv(uni.uEmit,mat.emit);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,mat.tex);gl.bindVertexArray(g.vao);if(g.type)gl.drawElements(gl.TRIANGLES,g.count,g.type,0);else gl.drawArrays(gl.TRIANGLES,0,g.count);drawCalls++;triangles+=g.count/3}
function draw(){resize();gl.clearColor(.031,.043,.061,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(shader);const eye=[pos.x,pos.y+1.70-.62*stance+(reducedMotion.matches?0:bob),pos.z],d=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];gl.uniformMatrix4fv(uni.uVP,false,mul(perspective(canvas.width/canvas.height),look(eye,d)));gl.uniform3fv(uni.uEye,eye);drawCalls=triangles=0;for(const o of model)drawObj(o.geom,o.matrix,o.mat);for(const c of checkpoints){const done=completed.includes(c.id);const emit=done?[.04,.32,.10]:c.color.map(x=>x*.8);drawObj(marker,transform({translation:[c.x+.23,c.y,c.z],scale:[.16,.64,.16]}),{base:done?[.04,.12,.05]:c.color,emit,tex:white})}frames++}
function loop(t){if(!ready)return;if(t-lastFrameDraw<30){requestAnimationFrame(loop);return}const dt=Math.min(.065,Math.max(0,(t-(lastTick||t))/1000));lastTick=t;lastFrameDraw=t;step(dt);if(!paused||dirty){draw();dirty=false;if(frames%3===0||paused)updateHUD();if(frames%120===0&&gl.getError()!==gl.NO_ERROR){fail('error al dibujar');return}}requestAnimationFrame(loop)}
async function init(){try{gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'low-power',preserveDrawingBuffer:false});if(!gl)throw Error('WebGL2 no compatible');setupShader();const [raw,manifest]=await Promise.all([checked('tile.glb',GSH),checked('manifest.json',MSH)]);const m=JSON.parse(new TextDecoder().decode(manifest));if(m.schema!=='motor32.signal27.anchor96.v1'||m.asset_hash!==GSH||m.mission_id!=='rrcv00mMTlc'||m.path?.length!==51)throw Error('manifest inválido');path=m.path;solids=m.proxies.filter(x=>x.kind==='solid').map(x=>x.vertices.slice(0,4));floors=m.proxies.filter(x=>x.kind==='ground').map(x=>x.vertices);checkpoints=defs.map(d=>({...d,...path[d.at]}));pos={...path[0]};loadProgress();await parseGLB(raw);marker=makeMarker();draw();const e=gl.getError();if(e!==gl.NO_ERROR)throw Error('Error WebGL2 '+e);webgl=ready=true;paused=true;updateHUD();requestAnimationFrame(loop)}catch(e){fail(e?.message??e)}}
function clear27(a,b){
 const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.1));
 let h=a.y;
 for(let i=1;i<=n;i++){
  const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;
  if(Math.abs(x)>47.5||Math.abs(z)>47.5||solids.some(poly=>distPoly(x,z,poly)<.35))return false;
  const y=floorAt(x,z);
  if(!Number.isFinite(y)||Math.abs(y-h)>.25)return false;
  h=y;
 }
 return true;
}
function route27(p,target){
 if(clear27(p,target))return [p,target];
 const options=path.map((q,i)=>({q,i,d:Math.hypot(q.x-p.x,q.z-p.z)}))
  .filter(o=>o.d>.25).sort((a,b)=>a.d-b.d);
 for(const {q,i} of options.slice(0,8)){
  if(!clear27(p,q))continue;
  const route=[p,q],dir=Math.sign(target.at-i);
  for(let j=i;j!==target.at;){
   const next=path[j+=dir];
   if(!next||!clear27(route.at(-1),next))break;
   route.push(next);
  }
  if(route.at(-1)===path[target.at]){
   while(route.length>2&&clear27(p,route[2]))route.splice(1,1);
   return route;
  }
 }
 return [];
}
function advise27(p,angle,points,done){
 let target=null,meters=Infinity;
 for(const c of points){
  if(done.includes(c.id))continue;
  const d=Math.hypot(c.x-p.x,c.z-p.z);
  if(d<meters){target=c;meters=d}
 }
 if(!target)return 'Barrio completo. Sigue a Ruta FN desde la portada del juego.';
 if(meters<2.6)return target.name+' · Activa la señal con E.';
 const route=route27(p,target);
 if(!route.length)return target.name+' · Paso bloqueado. Vuelve a la línea gris y consulta de nuevo.';
 const next=route[1];
 meters=0;
 for(let i=1;i<route.length;i++)meters+=Math.hypot(route[i].x-route[i-1].x,route[i].z-route[i-1].z);
 const a=Math.atan2(next.x-p.x,p.z-next.z)-angle;
 const turn=Math.atan2(Math.sin(a),Math.cos(a));
 const tip=Math.abs(turn)>2.6?'Da media vuelta':Math.abs(turn)<.35?'Mira al frente':turn>0?'Gira a la derecha':'Gira a la izquierda';
 return target.name+' · '+Math.ceil(meters)+' m por la ruta. '+tip+'.';
}
const phone=document.createElement('dialog'),openMap=document.createElement('button');
phone.style.cssText='margin:auto;background:#091018;color:#ffe1ae;border:1px solid #a88255;border-radius:16px;padding:14px;width:min(340px,86vw);max-height:86vh;overflow:auto;pointer-events:auto';
phone.innerHTML='<button type="button">Cerrar mapa</button><h2>27 · Radio Madrugá</h2><form><label>Pregunta por la ruta, el ritmo o tu energía<input maxlength="120" autocomplete="off" style="display:block;width:95%;font-size:16px;padding:6px"></label><button type="submit">Consultar</button></form><p role="status"></p><canvas width="320" height="320" style="display:block;width:100%;height:auto;position:static" aria-label="Ruta y señales del barrio"></canvas><small>Blanco · tú / Gris · recuperada / Color · pendiente</small>';
function radio27(raw){
 const q=raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 if(/energ|cans|corr|aguant|resisten/.test(q))return 'Energía '+Math.round(stamina*100)+' %. '+(tired?'Camina hasta recuperar el 30 %.':'Avanza con Shift o Correr. Camina para recuperar energía.');
 if(/agach|bajar|postura/.test(q))return 'Mantén C o Bajar para agacharte. Suelta para levantarte.';
 if(/ritmo|pulso|flecha|compas|beat/.test(q))return active?'Al continuar, pulsa '+symbols[active.seq[beatIndex]]+' cuando brille el pulso. Paso '+(beatIndex+1)+' de 4.':'Acércate a una baliza y pulsa E. Sigue las cuatro flechas al ritmo del pulso.';
 if(/cuant|falt|progres|pendiente/.test(q))return 'Señales recuperadas: '+completed.length+' de 3. '+checkpoints.filter(c=>!completed.includes(c.id)).map(c=>c.name).join(' · ');
 if(/ruta|donde|senal|mapa|voy|lleg|mision|sigu|baliza/.test(q))return active?'Termina el pulso de '+active.name+' antes de seguir.':advise27(pos,yaw,checkpoints,completed);
 return 'Radio Madrugá · Guía local. Prueba «¿Dónde voy?», «¿Qué flecha sigue?» o «¿Cuánta energía tengo?»';
}
const ask27=phone.querySelector('input');
phone.querySelector('form').onsubmit=e=>{
 e.preventDefault();
 phone.querySelector('p').textContent=radio27(ask27.value);
 ask27.value='';ask27.blur();
};
phone.addEventListener('close',()=>{ask27.value='';stopInput()});
openMap.textContent='Mapa 27';
if(typeof phone.showModal==='function'){
 document.body.append(phone);$('#buttons').append(openMap);
}
phone.querySelector('button').onclick=()=>phone.close();
openMap.onclick=()=>{
 if(!ready||phone.open)return;
 pause(true);
 phone.querySelector('p').textContent=active?'Pulso en curso. Cierra y pulsa Continuar para seguir el ritmo.':advise27(pos,yaw,checkpoints,completed);
 phone.showModal();
 const ctx=phone.querySelector('canvas').getContext('2d');if(!ctx)return;
 ctx.fillStyle='#101d29';ctx.fillRect(0,0,320,320);
 const xy=p=>[160+3*p.x,160+3*p.z];
 ctx.beginPath();path.forEach((p,i)=>i?ctx.lineTo(...xy(p)):ctx.moveTo(...xy(p)));
 ctx.strokeStyle='#586977';ctx.lineWidth=5;ctx.stroke();
 const pending=checkpoints.filter(c=>!completed.includes(c.id)).sort((a,b)=>Math.hypot(a.x-pos.x,a.z-pos.z)-Math.hypot(b.x-pos.x,b.z-pos.z));
 if(pending.length&&!active){
  const line=route27(pos,pending[0]);
  ctx.beginPath();line.forEach((q,i)=>i?ctx.lineTo(...xy(q)):ctx.moveTo(...xy(q)));
  ctx.strokeStyle='#69ffdc';ctx.lineWidth=3;ctx.stroke();
 }
 for(const c of checkpoints){
  ctx.fillStyle=completed.includes(c.id)?'#78818a':'rgb('+c.color.map(v=>Math.round(v*255)).join(',')+')';
  ctx.beginPath();ctx.arc(...xy(c),7,0,Math.PI*2);ctx.fill();
 }
 ctx.save();ctx.translate(...xy(pos));ctx.rotate(yaw);ctx.fillStyle='white';ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(-6,6);ctx.lineTo(6,6);ctx.fill();ctx.restore();
};
init();
