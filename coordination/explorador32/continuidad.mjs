// QA-only: route planning on actual authored floor triangles and collision footprints.
// No source/game changes, no teleport, no new authored geometry.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
export function config(id,folder,game){
 const h=fs.readFileSync(folder+'/index.html','utf8'),s=h.slice(h.indexOf('window.CFG=')),ctx={window:{}};vm.runInNewContext(s.slice(0,s.indexOf('</script>')),ctx);const c=ctx.window.CFG;
 const lug=game.match(/const LUG = CFG\.lugares \|\| (\{.*\})\n/)[1],box=game.match(/const caja = CFG\.cajas \|\| (\[\[.*\]\])\n/)[1];
 return {id:String(id),lugares:c.lugares||vm.runInNewContext('('+lug+')'),cajas:c.cajas||vm.runInNewContext('('+box+')'),cosas:c.cosas||[],parte:c.parte||'bencinera',cpos:c.cpos||[3.1,0,-9.2],cdir:c.cdir??2.75,panorama:c.intro,anchoX:[-60,60]};
}
export function pisos(json,bin){
 const v=new DataView(bin.buffer,bin.byteOffset,bin.byteLength),tri=[],porMaterial={};
 for(const e of json.mallas){if(!e.suelo||/^linea/i.test(e.m))continue;
  assert.equal(e.t%3,0);const pos=i=>[v.getFloat32(e.p+i*12,true),v.getFloat32(e.p+i*12+4,true),v.getFloat32(e.p+i*12+8,true)];
  for(let i=0;i<e.t;i+=3){const xyz=[0,1,2].map(k=>pos(v.getUint32(e.i+(i+k)*4,true)));const p=xyz.map(a=>[a[0],a[2]]);if(Math.abs((p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0]))<1e-8)continue;tri.push({p,m:e.m,y:xyz.map(a=>a[1]),minX:Math.min(...p.map(a=>a[0])),maxX:Math.max(...p.map(a=>a[0])),minZ:Math.min(...p.map(a=>a[1])),maxZ:Math.max(...p.map(a=>a[1]))});porMaterial[e.m]=(porMaterial[e.m]||0)+1}
 }
 assert(tri.length>0,'no authored floor');
 const bounds={minX:Math.min(...tri.map(a=>a.minX)),maxX:Math.max(...tri.map(a=>a.maxX)),minZ:Math.min(...tri.map(a=>a.minZ)),maxZ:Math.max(...tri.map(a=>a.maxZ))};
 return {tri,bounds,porMaterial};
}
function pointTri(x,z,t){if(x<t.minX-1e-6||x>t.maxX+1e-6||z<t.minZ-1e-6||z>t.maxZ+1e-6)return false;const [a,b,c]=t.p,d=(u,v)=>(v[0]-u[0])*(z-u[1])-(v[1]-u[1])*(x-u[0]),q=[d(a,b),d(b,c),d(c,a)];return Math.min(...q)>=-1e-6||Math.max(...q)<=1e-6}
export function planner(floor,cajas,auto,{radio=.38,step=.25}={}){
 const b=floor.bounds,loX=Math.max(-60,b.minX),hiX=Math.min(60,b.maxX),loZ=b.minZ,hiZ=b.maxZ;
 const N=Math.floor((hiX-loX)/step)+1,M=Math.floor((hiZ-loZ)/step)+1;assert(N*M<250000);
 const memo=new Map(),at=(i,j)=>[loX+i*step,loZ+j*step],key=(i,j)=>j*N+i;
 const suelo=(x,z)=>floor.tri.some(t=>pointTri(x,z,t));
 // Only bridge a measured sub-foot mesh seam: support on both opposite sides, total gap <= .225m.
 // This is a QA allowance for actual controller which has flat altitude; not fabricated floor geometry.
 const seam=(x,z)=>{if(suelo(x,z))return false;for(const [dx,dz] of [[1,0],[0,1]]){let A=0,B=0;for(let d=.015;d<=.225;d+=.015){if(!A&&suelo(x+dx*d,z+dz*d))A=d;if(!B&&suelo(x-dx*d,z-dz*d))B=d;if(A&&B)break}if(A&&B&&A+B<=.225+1e-9)return true}return false};
 const libre=(x,z)=>x>=loX&&x<=hiX&&z>=loZ&&z<=hiZ&&(suelo(x,z)||seam(x,z))&&!cajas.some(([a,b,c,d])=>{const u=Math.max(a,Math.min(c,x)),v=Math.max(b,Math.min(d,z));return Math.hypot(x-u,z-v)<radio})&&(!auto||Math.hypot(x-auto[0],z-auto[2])>=1.9);
 const valid=(i,j)=>{if(i<0||i>=N||j<0||j>=M)return false;const k=key(i,j);if(!memo.has(k))memo.set(k,libre(...at(i,j)));return memo.get(k)};
 const rect=(p,q)=>{const n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/.15);for(let i=0;i<=n;i++){const t=n?i/n:0;if(!libre(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t))return false;}return true};
 const nearest=(p,max)=>{const [i,j]=[Math.round((p[0]-loX)/step),Math.round((p[1]-loZ)/step)];let best=null,D=Infinity;for(let a=i-Math.ceil(max/step);a<=i+Math.ceil(max/step);a++)for(let b=j-Math.ceil(max/step);b<=j+Math.ceil(max/step);b++)if(valid(a,b)){const q=at(a,b),d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<=max&&d<D){best=[a,b];D=d}}return best};
 // A* via simple binary heap. Goal within radius target on free floor (car centre can't be reached on foot).
 function route(from,to,goal=1.6){
  const s=nearest(from,.8);if(!s)return null;let start=at(...s);if(!rect(from,start)&&Math.hypot(from[0]-start[0],from[1]-start[1])>.15)return null;
  const G=new Map(),P=new Map(),heap=[],H=(i,j)=>Math.max(0,Math.hypot(at(i,j)[0]-to[0],at(i,j)[1]-to[1])-goal),push=n=>{let i=heap.push(n)-1;while(i){let p=(i-1)>>1;if(heap[p].f<=n.f)break;heap[i]=heap[p];i=p}heap[i]=n},pop=()=>{const h=heap[0],n=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++;if(heap[j].f>=n.f)break;heap[i]=heap[j];i=j}heap[i]=n}return h};
  const sk=key(...s);G.set(sk,0);push({i:s[0],j:s[1],f:H(...s),g:0});let end=null;
  while(heap.length){const {i,j,g}=pop(),k=key(i,j);if(g!==G.get(k))continue;const p=at(i,j);if(Math.hypot(p[0]-to[0],p[1]-to[1])<=goal){end=k;break}
   for(const di of [-1,0,1])for(const dj of [-1,0,1]){if((!di&&!dj)||!valid(i+di,j+dj))continue;const q=at(i+di,j+dj);if(!rect(p,q))continue;const nk=key(i+di,j+dj),ng=g+Math.hypot(di,dj)*step;if(ng<(G.get(nk)??Infinity)){G.set(nk,ng);P.set(nk,k);push({i:i+di,j:j+dj,g:ng,f:ng+H(i+di,j+dj)})}}
  }
  if(end===null)return null;let raw=[];for(let k=end;k!==undefined;k=P.get(k))raw.push(at(k%N,Math.floor(k/N)));raw.reverse();raw.unshift(from);
  const out=[raw[0]];let i=0;while(i<raw.length-1){let j=raw.length-1;while(j>i+1&&!rect(raw[i],raw[j]))j--;out.push(raw[j]);i=j}
  let distancia=0;for(let i=1;i<out.length;i++)distancia+=Math.hypot(out[i][0]-out[i-1][0],out[i][1]-out[i-1][1]);
  let seams=0;for(let i=1;i<out.length;i++){const a=out[i-1],b=out[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.05);for(let j=0;j<=n;j++){const t=n?j/n:0;if(seam(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))seams++}}
  return{puntos:out,distancia,visitados:G.size,goal,seams};
 }
 return {route,libre,rect,seam,suelo,bounds:{loX,hiX,loZ,hiZ}};
}
export function auditStatic(id,folder,game,bin){
 const cfg=config(id,folder,game),j=JSON.parse(fs.readFileSync(folder+'/mundo.json','utf8')),floor=pisos(j,bin),obst=[...cfg.cajas,...cfg.cosas.filter(c=>c.t==='puerta').map(c=>[c.p[0],c.p[1]-.1,c.p[0]+c.w,c.p[1]+.1])],p=planner(floor,obst,cfg.cpos);
 const initial=cfg.lugares[cfg.parte]||Object.values(cfg.lugares).find(l=>!l.auto),from=[initial.j[0],initial.j[1]],anchors=Object.entries(cfg.lugares).map(([k,l])=>({k,n:l.n,auto:!!l.auto,x:l.j[0],z:l.j[1]}));
 const rutas=anchors.map(a=>({k:a.k,route:p.route(from,[a.x,a.z],a.auto?2.5:1.2)}));
 const all=planner(floor,cfg.cajas,cfg.cpos),puertas=cfg.cosas.filter(c=>c.t==='puerta').map(c=>({p:c.p,w:c.w,rutaCerrada:p.route(from,[c.p[0]+c.w/2,c.p[1]],1.3)}));
 return {cfg,floor,rutas,puertas,conPuertasAbiertas:puertas.length?anchors.map(a=>({k:a.k,route:all.route(from,[a.x,a.z],a.auto?2.5:1.2)})):rutas,anchors,from};
}
