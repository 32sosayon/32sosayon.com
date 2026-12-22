
const CTRL=['accelerate','brake','left','right'];
const CHECKS=[-16,10,32],START=-44,FINISH=40;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function center(z){let t=clamp((z+48)/96,0,1);return -6.24-5.856*(3*t*t-2*t*t*t)}
function basis(z){let t=clamp((z+48)/96,0,1),d=-5.856*(6*t-6*t*t)/96,h=Math.hypot(d,1);return {tx:d/h,tz:1/h,rx:1/h,rz:-d/h}}
function position(z,lane){let b=basis(z);return {x:center(z)+b.rx*lane,z:z+b.rz*lane}}
function initial(){return {phase:'ready',z:START,lane:0,lateral:0,speed:0,heading:0,checkpoints:0,elapsed:0,collisions:0,stopped:0,hitCooldown:0}}
function obb(box){let a=box.yaw_deg*Math.PI/180;return {x:box.center_xyz[0],z:box.center_xyz[2],rx:Math.cos(a),rz:-Math.sin(a),tx:Math.sin(a),tz:Math.cos(a),hx:box.size_xyz[0]/2,hz:box.size_xyz[2]/2}}
function blocked(z,lane,yaw,boxes){
 let p=position(z,lane),rx=Math.cos(yaw),rz=-Math.sin(yaw),tx=Math.sin(yaw),tz=Math.cos(yaw),hx=1.214,hz=1.950;
 for(let o of boxes){let dx=p.x-o.x,dz=p.z-o.z;if(Math.abs(dz)>8||Math.abs(dx)>8)continue;let separate=false;for(let [x,y]of [[rx,rz],[tx,tz],[o.rx,o.rz],[o.tx,o.tz]]){let d=Math.abs(dx*x+dz*y),a=hx*Math.abs(rx*x+rz*y)+hz*Math.abs(tx*x+tz*y),b=o.hx*Math.abs(o.rx*x+o.rz*y)+o.hz*Math.abs(o.tx*x+o.tz*y);if(d>a+b+.01){separate=true;break}}if(!separate)return true}
 // Also protect road edge with all four oriented corners, including the mirror envelope.
 for(let i of [-1,1])for(let j of [-1,1]){let x=p.x+i*hx*rx+j*hz*tx,q=p.z+i*hx*rz+j*hz*tz,B=basis(q);if(Math.abs((x-center(q))*B.rx)>2.47)return true}
 return false
}
function step(s,raw,dt,boxes){
 if(s.phase!=='playing'||!Number.isFinite(dt)||dt<=0||dt>1/60+1e-6)return;
 let I=Object.fromEntries(CTRL.map(k=>[k,raw?.[k]===true]));s.elapsed+=dt;s.hitCooldown=Math.max(0,s.hitCooldown-dt);
 // Arcade wet-road guidance: longitudinal path follows the authored curve, steering moves lateral offset.
 let throttle=I.accelerate&&!I.brake,steer=Number(I.right)-Number(I.left),v=s.speed;
 v=clamp(v+(I.brake?-(v>0?9.2:0):throttle?3.6:-.56-0.06*v)*dt,0,12);
 let grip=I.brake?6.8:3.7,desired=steer*(.46+Math.min(v*.17,1.72));
 let lateral=s.lateral+(desired-s.lateral)*Math.min(1,dt*grip),nl=s.lane+lateral*dt,nz=Math.min(45,s.z+v*dt);
 let b=basis(nz),yaw=Math.atan2(b.tx,b.tz)+clamp(Math.atan2(lateral,Math.max(v,2)),-.36,.36);
 if(blocked(nz,nl,yaw,boxes)){
   if(s.hitCooldown===0&&(s.speed>.6||Math.abs(s.lateral)>.5)){s.collisions++;s.hitCooldown=.40;}
   // Auto-brake, avoid tunnelling; steer inward to escape blocked curb.
   v=Math.max(0,v-10*dt);lateral=0;nz=s.z;nl=s.lane;yaw=Math.atan2(basis(nz).tx,basis(nz).tz);
 }else{
   s.z=nz;s.lane=nl;
 }
 if(s.z>=45&&v>0){if(v>1&&!I.brake&&s.hitCooldown===0){s.collisions++;s.hitCooldown=.4}v=0;s.lateral=0}
 s.speed=v;s.lateral=lateral;s.heading=yaw;
 while(s.checkpoints<CHECKS.length&&s.z>=CHECKS[s.checkpoints])s.checkpoints++;
 if(s.checkpoints===CHECKS.length&&s.z>=FINISH&&v<.4&&I.brake)s.stopped+=dt;else s.stopped=0;
 if(s.stopped>=.6)s.phase='won';
}
function move(s,input,seconds,boxes){let n=Math.min(1200,Math.ceil(seconds*60));if(!Number.isFinite(n)||n<1)return;let dt=Math.min(1/60,seconds/n);for(let i=0;i<n;i++)step(s,input,dt,boxes)}

function glb64(src){let raw=atob(src),u=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)u[i]=raw.charCodeAt(i);return u}
const ident=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function mul(A,B){let C=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)C[c*4+r]=A[r]*B[c*4]+A[4+r]*B[c*4+1]+A[8+r]*B[c*4+2]+A[12+r]*B[c*4+3];return C}
function trs(t=[0,0,0],q=[0,0,0,1],s=[1,1,1]){let [x,y,z,w]=q,[a,b,c]=s;return new Float32Array([(1-2*y*y-2*z*z)*a,2*(x*y+w*z)*a,2*(x*z-w*y)*a,0,2*(x*y-w*z)*b,(1-2*x*x-2*z*z)*b,2*(y*z+w*x)*b,0,2*(x*z+w*y)*c,2*(y*z-w*x)*c,(1-2*x*x-2*y*y)*c,0,t[0],t[1],t[2],1])}
function model(t,yaw=0,scale=1){let s=Array.isArray(scale)?scale:[scale,scale,scale];return trs(t,[0,Math.sin(yaw/2),0,Math.cos(yaw/2)],s)}
function norm(v){let l=Math.hypot(...v)||1;return v.map(x=>x/l)}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function dot(a,b){return a.reduce((n,v,i)=>n+v*b[i],0)}
function look(eye,target){let z=norm(eye.map((v,i)=>v-target[i])),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function persp(a){let f=1/Math.tan(57*Math.PI/360),near=.08,far=130;return new Float32Array([f/a,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0])}
function parseGLB(bytes){
 let d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=d.getUint32(12,true),bin=28+n;
 if(bytes.length<28||bytes.length>3e6||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==bytes.length||d.getUint32(16,true)!==0x4e4f534a||d.getUint32(20+n,true)+bin!==bytes.length||d.getUint32(24+n,true)!==0x004e4942)throw Error('GLB local inválido');
 let g=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+n)));
 if(g.buffers?.length!==1||g.buffers[0].uri||g.skins?.length||g.animations?.length)throw Error('Perfil GLB estático');
 function range(i){let v=g.bufferViews[i];if(!v||v.buffer!==0)throw Error('bufferView');let o=bin+(v.byteOffset||0),e=o+v.byteLength;if(o<bin||e>bytes.length||e<o)throw Error('rango');return [o,e,v]}
 function read(i,type){let a=g.accessors[i];if(!a||a.type!==type||a.sparse||!Number.isInteger(a.count)||a.count<1||a.count>200000)throw Error('accesor');
 let [o,e,v]=range(a.bufferView),w={5121:1,5123:2,5125:4,5126:4}[a.componentType],k=type==='VEC3'?3:type==='VEC2'?2:1;
 if(!w||(type!=='SCALAR'&&a.componentType!==5126)||(type==='SCALAR'&&a.componentType===5126))throw Error('tipo');
 o+=a.byteOffset||0;let stride=v.byteStride||w*k;if(o<bin||stride<w*k||o+(a.count-1)*stride+w*k>e)throw Error('rango accesor');
 let out=type==='SCALAR'?new Uint32Array(a.count):new Float32Array(a.count*k),method={5121:'getUint8',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType];
 for(let j=0;j<a.count;j++)for(let l=0;l<k;l++){let z=d[method](o+j*stride+l*w,true);if(!Number.isFinite(z))throw Error('dato no finito');out[j*k+l]=z}return out}
 let parts=[],seen=new Set(),tri=0;
 function node(i,parent){if(seen.has(i))throw Error('jerarquía');seen.add(i);let N=g.nodes[i],m=mul(parent,N.matrix?new Float32Array(N.matrix):trs(N.translation,N.rotation,N.scale));
 if(N.mesh!==undefined){for(let p of g.meshes[N.mesh].primitives){if((p.mode??4)!==4)throw Error('triángulos');let pos=read(p.attributes.POSITION,'VEC3'),nor=read(p.attributes.NORMAL,'VEC3'),uv=p.attributes.TEXCOORD_0!==undefined?read(p.attributes.TEXCOORD_0,'VEC2'):new Float32Array(pos.length/3*2),idx=read(p.indices,'SCALAR');if(pos.length!==nor.length||uv.length/2!==pos.length/3||idx.length%3||idx.some(v=>v>=pos.length/3))throw Error('malla');tri+=idx.length/3;
 let mat=g.materials?.[p.material]||{},f=mat.pbrMetallicRoughness||{},img=f.baseColorTexture===undefined?-1:g.textures[f.baseColorTexture.index].source;
 let base=(f.baseColorFactor||[1,1,1,1]).slice(0,3),em=(mat.emissiveFactor||[0,0,0]).map(v=>v*(mat.extensions?.KHR_materials_emissive_strength?.emissiveStrength||1));
 parts.push({pos,nor,uv,idx,m,base,em,metal:f.metallicFactor??0,rough:f.roughnessFactor??1,img})}}
 for(let c of N.children||[])node(c,m)}
 for(let i of g.scenes[g.scene??0].nodes)node(i,ident());
 if(tri<1||tri>20000||parts.length>100)throw Error('presupuesto GLB');
 let imgs=(g.images||[]).map(x=>{if(x.uri||x.mimeType!=='image/png')throw Error('imagen externa');let [o,e]=range(x.bufferView);return bytes.subarray(o,e)});
 return {parts,imgs,tri};
}
const VS='#version 300 es\nlayout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec2 uv;uniform mat4 M,VP;out vec3 W,N;out vec2 U;void main(){vec4 w=M*vec4(p,1.);W=w.xyz;N=mat3(M)*n;U=uv;gl_Position=VP*w;}';
const FS='#version 300 es\nprecision highp float;in vec3 W,N;in vec2 U;uniform vec3 base,emit,eye;uniform float rough,metal;uniform sampler2D tex;out vec4 C;void main(){vec3 b=base*texture(tex,U).rgb;vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;vec3 v=normalize(eye-W);vec3 c=b*vec3(.28,.12,.13)+b*.10;for(int i=0;i<8;i++){float z=-42.+float(i)*12.;float t=clamp((z+48.)/96.,0.,1.);float x=-6.24-5.856*(3.*t*t-2.*t*t*t)+(mod(float(i),2.)<.5?2.70:-2.70);vec3 L=vec3(x,2.92,z)-W;float d=max(dot(L,L),.15);vec3 l=normalize(L);float nl=max(dot(n,l),0.);vec3 h=normalize(l+v);float sp=pow(max(dot(n,h),0.),mix(72.,5.,rough));c+=vec3(1.,.045,.07)*(b*nl*(1.-metal*.35)+mix(vec3(.065),b,metal)*sp*(1.-rough)*.9)*14./(d+1.2);}float key=max(dot(n,normalize(vec3(-.38,.75,-.5))),0.);c+=b*key*.19+emit;float fog=1.-exp(-length(eye-W)*.019);c=mix(c,vec3(.042,.007,.017),fog);c=c/(1.+c);C=vec4(pow(max(c,vec3(0.)),vec3(1./2.2)),1.);}';
async function initRenderer(canvas,assets){
 let gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,powerPreference:'low-power',preserveDrawingBuffer:new URLSearchParams(location.search).get('test')==='1'});
 if(!gl)throw Error('WebGL2 no disponible; se requiere un navegador con 3D.');
 function shader(kind,src){let s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('Shader: '+gl.getShaderInfoLog(s));return s}
 let prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,VS));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error('Programa 3D');
 gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);let u=Object.fromEntries(['M','VP','base','emit','eye','rough','metal','tex'].map(x=>[x,gl.getUniformLocation(prog,x)]));
 function texCreate(img){let t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);if(img)gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,img);else gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);return t}
 const white=texCreate(null);
 function upload(part,tex){let va=gl.createVertexArray();gl.bindVertexArray(va);for(let [i,arr,k] of [[0,part.pos,3],[1,part.nor,3],[2,part.uv,2]]){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,k,gl.FLOAT,false,0,0)}let index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,part.idx,gl.STATIC_DRAW);gl.bindVertexArray(null);return {...part,va,count:part.idx.length,tex}}
 async function load(asset){let p=parseGLB(glb64(asset)),textures=[];for(let bytes of p.imgs){let image=await createImageBitmap(new Blob([bytes],{type:'image/png'}));textures.push(texCreate(image));image.close()}return {parts:p.parts.map(x=>upload(x,textures[x.img]||white)),tri:p.tri,textures:textures.length}}
 const route=await load(assets.route),car=await load(assets.car),mirror=await load(assets.mirror);
 if(route.tri!==4622||car.tri!==308||mirror.tri!==1708||route.textures!==4)throw Error('Assets del candidato no coinciden');
 let boxPos=[],boxNor=[],boxUV=[],boxIdx=[];
 for(let [N,P] of [[[1,0,0],[[.5,-.5,-.5],[.5,-.5,.5],[.5,.5,.5],[.5,.5,-.5]]],[[-1,0,0],[[-.5,-.5,.5],[-.5,-.5,-.5],[-.5,.5,-.5],[-.5,.5,.5]]],[[0,1,0],[[-.5,.5,-.5],[.5,.5,-.5],[.5,.5,.5],[-.5,.5,.5]]],[[0,-1,0],[[-.5,-.5,.5],[.5,-.5,.5],[.5,-.5,-.5],[-.5,-.5,-.5]]],[[0,0,1],[[.5,-.5,.5],[-.5,-.5,.5],[-.5,.5,.5],[.5,.5,.5]]],[[0,0,-1],[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5]]]]){let b=boxPos.length/3;for(let Q of P){boxPos.push(...Q);boxNor.push(...N);boxUV.push(0,0)}boxIdx.push(b,b+1,b+2,b,b+2,b+3)}
 let marker=upload({pos:new Float32Array(boxPos),nor:new Float32Array(boxNor),uv:new Float32Array(boxUV),idx:new Uint32Array(boxIdx),m:ident(),base:[.75,.36,.04],emit:[.8,.25,.025],rough:.5,metal:0},white);
 function draw(p,M,em=null){gl.bindVertexArray(p.va);gl.uniformMatrix4fv(u.M,false,M);gl.uniform3fv(u.base,p.base);gl.uniform3fv(u.emit,em||p.em);gl.uniform1f(u.rough,p.rough);gl.uniform1f(u.metal,p.metal);gl.bindTexture(gl.TEXTURE_2D,p.tex);gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_INT,0)}
 let glError=gl.getError();if(glError!==0)throw Error('GPU no disponible ('+glError+')');
 function frame(s){
 if(gl.isContextLost())throw Error('Contexto 3D perdido');
 let W=canvas.clientWidth,H=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,1.25,1280/Math.max(W,1),800/Math.max(H,1));let w=Math.max(1,Math.floor(W*dpr)),h=Math.max(1,Math.floor(H*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 let p=position(s.z,s.lane),b=basis(s.z),eye=[p.x-b.tx*7.1-b.rx*.48,2.9,p.z-b.tz*7.1-b.rz*.48],target=[p.x+b.tx*4.0,.95,p.z+b.tz*4.0],VP=mul(persp(w/h),look(eye,target));
 gl.viewport(0,0,w,h);gl.clearColor(.106,.027,.055,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(prog);gl.uniformMatrix4fv(u.VP,false,VP);gl.uniform3fv(u.eye,eye);gl.uniform1i(u.tex,0);gl.activeTexture(gl.TEXTURE0);
 for(let q of route.parts)draw(q,q.m);
 let cm=model([p.x,0,p.z],s.heading);for(let q of car.parts)draw(q,mul(cm,q.m));
 let mm=mul(cm,model([-.96,.85,.2],.22,.13));for(let q of mirror.parts)draw(q,mul(mm,q.m));
 for(let j=0;j<CHECKS.length;j++){let z=CHECKS[j],b=basis(z),y=Math.atan2(b.tx,b.tz),e=j<s.checkpoints?[.02,.35,.09]:[.9,.28,.02];for(let off of [-2.40,2.40]){let a=position(z,off);draw(marker,model([a.x,.48,a.z],y,[.065,.95,.065]),e)}}
 let pFin=position(43,0);draw(marker,model([pFin.x,.012,pFin.z],Math.atan2(basis(43).tx,basis(43).tz),[4.5,.018,.13]),[.1,.55,.13]);
 gl.bindVertexArray(null);glError=gl.getError();if(glError!==0)throw Error('WebGL '+glError);
 }
 return {frame,evidence:()=>({renderer:'webgl2',triangles:route.tri+car.tri+mirror.tri,staticTriangles:route.tri,vehicleTriangles:car.tri,mirrorTriangles:mirror.tri,textures:route.textures,glError})};
}

const $=id=>document.getElementById(id),canvas=$('game'),test=new URLSearchParams(location.search).get('test')==='1',storageKey='ia32.artist.rutafn.v1';
let sim=initial(),renderer=null,boxes=[],keys=new Set(),pointers=new Map(),acc=0,last=0,drawn=0,completeIssued=false,dirty=true;
function input(){let ans=Object.fromEntries(CTRL.map(k=>[k,false]));const map={KeyW:'accelerate',ArrowUp:'accelerate',KeyS:'brake',ArrowDown:'brake',Space:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};for(let k of keys)if(map[k])ans[map[k]]=true;for(let v of pointers.values())ans[v]=true;return ans}
function state(){let p=position(sim.z,sim.lane),e=renderer?.evidence()||{renderer:null,triangles:0,glError:null};return {phase:sim.phase,status:sim.phase,pos:{x:p.x,z:p.z},speed:sim.speed,velocity:sim.speed,heading:sim.heading,lane:sim.lane,elapsed:sim.elapsed,collisions:sim.collisions,checkpoints:sim.checkpoints,checkpointTotal:CHECKS.length,progress:clamp((sim.z-START)/(45-START),0,1),pressed:input(),...e}}
function prior(){try{let s=JSON.parse(localStorage.getItem(storageKey)||'null');if(s?.schema==='ia32.artist.rutafn.v1'&&s?.completion?.schema==='ia32.artist.complete.v1'&&s.completion.completed===true&&Number.isSafeInteger(s.bestMs)&&s.bestMs>=0)return s.bestMs}catch{}return null}
function completed(){if(completeIssued||sim.phase!=='won')return;completeIssued=true;if(test)return;let ms=Math.round(sim.elapsed*1000),old=prior(),detail=Object.freeze({schema:'ia32.artist.complete.v1',completed:true});try{localStorage.setItem(storageKey,JSON.stringify({schema:'ia32.artist.rutafn.v1',completion:detail,bestMs:old===null?ms:Math.min(old,ms)}))}catch{}window.dispatchEvent(new CustomEvent('rutafn-completed',{detail}));}
function update(){let s=state();$('status').textContent=({ready:renderer?'Motor listo · acelera':'Cargando geometría 3D',playing:s.checkpoints===3?'Frena en la zona de encuentro':'Cruza los puntos de control',paused:'Pausa · entrada liberada',won:'Llegaste al punto de encuentro',error:'La vista 3D no está disponible'})[s.phase];
 $('speed').textContent=Math.round(s.speed*3.6)+' km/h';$('checkpoints').textContent=s.checkpoints+' / '+s.checkpointTotal;$('progress').value=s.progress*100;$('clock').textContent=s.elapsed.toFixed(1)+' s';$('contacts').textContent=s.collisions+' contactos';$('start').disabled=!renderer||s.phase!=='ready';$('pause').disabled=!renderer||!['playing','paused'].includes(s.phase);$('pause').textContent=s.phase==='paused'?'Reanudar':'Pausa';$('reset').disabled=!renderer;$('portal').hidden=s.phase!=='won';$('touch').classList.toggle('inactive',s.phase!=='playing');for(let b of document.querySelectorAll('[data-control]')){b.disabled=s.phase!=='playing';b.classList.toggle('held',s.pressed[b.dataset.control])}completed();let old=prior();$('record').textContent=old===null?'Primera ruta':'Mejor: '+(old/1000).toFixed(1)+' s'}
function clearInputs(){keys.clear();pointers.clear()}
function error(e){sim.phase='error';clearInputs();$('error').hidden=false;$('error').textContent=String(e?.message??e).slice(0,220);renderer=null;dirty=false;update()}
function draw(){if(!renderer)return;try{renderer.frame(sim);dirty=false;update()}catch(e){error(e)}}
function start(){if(renderer&&sim.phase==='ready'){sim.phase='playing';sim.heading=Math.atan2(basis(sim.z).tx,basis(sim.z).tz);clearInputs();acc=0;dirty=true;draw()}}
function pause(){if(sim.phase==='playing'){sim.phase='paused';clearInputs();acc=0;dirty=true;draw();return true}if(sim.phase==='paused'){sim.phase='playing';clearInputs();acc=0;dirty=true;draw();return true}return false}
function reset(){if(!renderer)return false;sim=initial();clearInputs();completeIssued=false;acc=0;dirty=true;draw();return true}
$('start').addEventListener('click',start);$('pause').addEventListener('click',pause);$('reset').addEventListener('click',reset);
const validCodes=new Set(['KeyW','ArrowUp','KeyS','ArrowDown','Space','KeyA','ArrowLeft','KeyD','ArrowRight']);
window.addEventListener('keydown',e=>{if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(!e.repeat)pause();return}if(!validCodes.has(e.code))return;e.preventDefault();if(sim.phase==='playing'){keys.add(e.code);update()}});
window.addEventListener('keyup',e=>{if(validCodes.has(e.code)){e.preventDefault();keys.delete(e.code);update()}});
for(let b of document.querySelectorAll('[data-control]')){
 b.addEventListener('pointerdown',e=>{e.preventDefault();if(sim.phase!=='playing')return;try{b.setPointerCapture(e.pointerId)}catch{}pointers.set(e.pointerId,b.dataset.control);update()});
 for(let name of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(name,e=>{pointers.delete(e.pointerId);update()});
 b.addEventListener('contextmenu',e=>e.preventDefault());
}
function quiet(){clearInputs();if(sim.phase==='playing'){sim.phase='paused';acc=0;dirty=true;draw()}else update()}
window.addEventListener('blur',quiet);document.addEventListener('visibilitychange',()=>{if(document.hidden)quiet()});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();error(new Error('Contexto 3D perdido. Recarga para volver a probar.'))});
window.addEventListener('resize',()=>{dirty=true;if(test)draw()});
function loop(now){let dt=last?Math.min(.1,Math.max(0,(now-last)/1000)):0;last=now;if(sim.phase==='playing'){acc+=dt;let I=input(),steps=0;while(acc>=1/60&&steps<6){step(sim,I,1/60,boxes);acc-=1/60;steps++}if(steps)dirty=true}
 if(dirty&&(now-drawn>31||sim.phase!=='playing')){drawn=now;draw()}requestAnimationFrame(loop)}
window.RutaFN=Object.freeze({state,pause,reset,...(test?{stepForTest(seconds,controls){if(!renderer||!Number.isFinite(seconds)||seconds<=0||seconds>10)return false;if(controls!==undefined&&(!controls||typeof controls!=='object'||Object.keys(controls).some(k=>!CTRL.includes(k)||typeof controls[k]!=='boolean')))return false;move(sim,controls??input(),seconds,boxes);draw();return true}}:{})});
(async()=>{try{boxes=ASSETS.collisions.solid_proxies.map(obb);if(boxes.length!==118)throw Error('Colisiones locales inválidas');renderer=await initRenderer(canvas,ASSETS);sim.heading=Math.atan2(basis(sim.z).tx,basis(sim.z).tz);draw();if(!test)requestAnimationFrame(loop)}catch(e){error(e)}})();
