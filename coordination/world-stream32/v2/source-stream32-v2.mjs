// Pure authored-sector streaming coordinator. No renderer, network, fake geometry or OSM.
const finite=Number.isFinite,copy=x=>JSON.parse(JSON.stringify(x)),pt=p=>Array.isArray(p)&&p.length===2&&p.every(finite),box=b=>Array.isArray(b)&&b.length===4&&b.every(finite)&&b[0]<b[2]&&b[1]<b[3];
const inside=(p,b,eps=0)=>p[0]>=b[0]-eps&&p[0]<=b[2]+eps&&p[1]>=b[1]-eps&&p[1]<=b[3]+eps;
const dist=(p,b)=>Math.hypot(Math.max(b[0]-p[0],0,p[0]-b[2]),Math.max(b[1]-p[1],0,p[1]-b[3]));
const deepFreeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(deepFreeze);Object.freeze(o)}return o};
const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),validId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(s);
function num(n){return Number.isSafeInteger(n)&&n>0}
function verified(g){return g?.verifiedBytes===true&&typeof g.binaryBlob==='string'&&/^[0-9a-f]{40}$/.test(g.binaryBlob)&&typeof g.descriptorBlob==='string'&&/^[0-9a-f]{40}$/.test(g.descriptorBlob)}
export function validateEdition(e){
 if(!e||e.geometryOrigin!=='game-local'||!Array.isArray(e.sectors)||!e.sectors.length||e.sectors.length>512)throw Error('authored local manifest required');
 const sectors=new Map(),links=new Map();
 for(const raw of e.sectors){
  const s=copy(raw);if(!validId(s.id)||sectors.has(s.id)||!box(s.bounds)||!verified(s.geometry)||!Array.isArray(s.links)||!Array.isArray(s.lods)||!s.lods.length)throw Error('invalid sector');
  const ids=new Set();for(const l of s.lods){if(!Number.isInteger(l.level)||l.level<0||ids.has(l.level)||!num(l.bytes)||!num(l.triangles))throw Error('invalid LOD');ids.add(l.level);if(l.level!==0&&(!verified(l.geometry)||l.collisionVerified!==true||l.geometry.bytes!==l.bytes||l.geometry.triangles!==l.triangles))throw Error('unverified LOD geometry/collision')}
  s.lods.sort((a,b)=>a.level-b.level);if(s.lods[0].level!==0)throw Error('missing original mesh');for(let i=1;i<s.lods.length;i++)if(s.lods[i].bytes>s.lods[i-1].bytes||s.lods[i].triangles>s.lods[i-1].triangles)throw Error('non-reducing LOD');
  if(s.lods[0].bytes!==s.geometry.bytes||s.lods[0].triangles!==s.geometry.triangles)throw Error('original geometry cost mismatch');
  sectors.set(s.id,deepFreeze(s));links.set(s.id,new Map());
 }
 for(const [id,s] of sectors)for(const d of s.links){
  const dst=sectors.get(d.to),reverse=dst?.links.find(x=>x.id===d.reverseId);
  if(!validId(d.id)||links.get(id).has(d.id)||!dst||d.to===id||!reverse||reverse.to!==id||reverse.reverseId!==d.id||d.traversable!==true||reverse.traversable!==true||d.collisionVerified!==true||reverse.collisionVerified!==true||!pt(d.at)||!pt(reverse.at)||!inside(d.at,s.bounds,.25)||!inside(reverse.at,dst.bounds,.25)||len(d.at,reverse.at)>.5)throw Error('invalid/unverified reciprocal door');
  links.get(id).set(d.id,d)
 }
 return {sectors,links};
}
export function routeAuthored(edition,from,to){
 const {sectors,links}=validateEdition(edition);if(!sectors.has(from)||!sectors.has(to))return null;
 const q=[[from]],seen=new Set([from]);while(q.length){const r=q.shift(),id=r.at(-1);if(id===to)return r;for(const x of links.get(id).values())if(!seen.has(x.to)){seen.add(x.to);q.push([...r,x.to])}}return null
}
const costs=a=>[...a].reduce((z,x)=>({bytes:z.bytes+x.lod.bytes,triangles:z.triangles+x.lod.triangles,count:z.count+1}),{bytes:0,triangles:0,count:0});
const within=(c,b)=>c.bytes<=b.maxBytes&&c.triangles<=b.maxTriangles&&c.count<=b.maxActive;
function progressJSON(v,depth=0,seen=new Set()){if(depth>20)throw Error('progress too deep');if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&finite(v))return v;if(!v||typeof v!=='object'||seen.has(v)||!Array.isArray(v)&&Object.getPrototypeOf(v)!==Object.prototype)throw Error('progress must be finite JSON');seen.add(v);const out=Array.isArray(v)?v.map(x=>progressJSON(x,depth+1,seen)):Object.fromEntries(Object.entries(v).map(([k,x])=>{if(['__proto__','constructor','prototype'].includes(k))throw Error('unsafe progress key');return[k,progressJSON(x,depth+1,seen)]}));seen.delete(v);return out}
function snapshot(current,p,progress){if(!pt(p))throw Error('invalid local position');const s={current,position:p.slice(),progress:progressJSON(progress)};if(JSON.stringify(s).length>32768)throw Error('progress snapshot too large');return s}
export function createSectorStreamer(edition,adapter,opts={}){
 const {sectors,links}=validateEdition(edition),cfg={maxBytes:24*1024*1024,maxTriangles:150000,maxActive:4,prefetchDistance:96,nearDistance:24,hysteresis:12,...opts};
 if(!['load','verify','swap','dispose','canCross'].every(k=>typeof adapter?.[k]==='function')||!num(cfg.maxBytes)||!num(cfg.maxTriangles)||!num(cfg.maxActive)||!finite(cfg.prefetchDistance)||!finite(cfg.nearDistance)||cfg.prefetchDistance<cfg.nearDistance||cfg.nearDistance<0||!finite(cfg.hysteresis)||cfg.hysteresis<0)throw Error('invalid adapter/budget');
 let active=new Map(),current=null,saved=null,epoch=0,ctrl=null,closed=false,cleanupPending=false,pending=Promise.resolve();
 function currentState(){return {current,active:[...active.entries()].map(([id,x])=>({id,level:x.lod.level})),cost:costs(active.values()),cleanupPending,snapshot:saved?copy(saved):null}}
 function reachable(from){const q=[from],seen=new Set(q);while(q.length){const id=q.shift();for(const d of links.get(id).values())if(!seen.has(d.to)){seen.add(d.to);q.push(d.to)}}return seen}
 function plan(pos,from=current){
  if(!pt(pos)||!sectors.has(from))throw Error('invalid current sector/position');const s=sectors.get(from);if(!inside(pos,s.bounds,.5))throw Error('position outside current sector; cross a verified door first');
  const reach=reachable(from),required=[s,...[...sectors.values()].filter(x=>x.resident&&x.id!==from)];
  const opt=[...sectors.values()].filter(x=>!required.includes(x)&&reach.has(x.id)&&dist(pos,x.bounds)<=cfg.prefetchDistance+(active.has(x.id)?cfg.hysteresis:0)).sort((a,b)=>dist(pos,a.bounds)-dist(pos,b.bounds)||a.id.localeCompare(b.id));
  const selected=[],skipped=[];
  for(const sec of [...required,...opt]){
   const d=dist(pos,sec.bounds),lods=sec.lods,near=required.includes(sec)||d<=cfg.nearDistance;
   // Far sector chooses a real coarse LOD only if exported and verified, otherwise original.
   const candidates=required.includes(sec)?[lods[0]]:near?lods:lods.slice().reverse();const lod=candidates.find(l=>within(costs([...selected,{lod:l}]),cfg));
   if(!lod){if(required.includes(sec))throw Error('mandatory sector exceeds budget');skipped.push(sec.id);continue}
   selected.push({sector:sec,lod})
  }
  return {selected,skipped,cost:costs(selected)}
 }
 async function stage(pos,progress,from,nextEpoch,c){
  if(closed||cleanupPending||c.signal.aborted||nextEpoch!==epoch)return {ok:false,reason:'superseded/closed/cleanup pending',...currentState()};let target,nextSnapshot;try{target=plan(pos,from);nextSnapshot=snapshot(from,pos,progress)}catch(e){return{ok:false,reason:e.message,...currentState()}}
  const staged=new Map(),keep=new Map();try{
   for(const x of target.selected){
    const id=x.sector.id,old=active.get(id);if(old&&old.lod.level===x.lod.level){keep.set(id,old);continue}
    // Temporary load budget includes old handles; no eviction before successful atomic swap.
    const temp=costs([...active.values(),...staged.values(),x]);if(!within(temp,cfg)){
      // maxActive counts physical mesh handles, including old+new LOD during a swap.
      // Mandatory sectors may never be reported successfully degraded.
      if(id===from||x.sector.resident)throw Error('staging budget cannot hold mandatory mesh');
      if(old){keep.set(id,old);target.skipped.push(id);continue}
      target.skipped.push(id);continue;
    }
    if(c.signal.aborted||nextEpoch!==epoch)throw Error('superseded');
    const handle=await adapter.load(x.sector,x.lod,{signal:c.signal});
    if(handle==null)throw Error('missing mesh handle');
    staged.set(id,{...x,handle});if(c.signal.aborted||nextEpoch!==epoch)throw Error('superseded');
    if(await adapter.verify(handle,x.sector,x.lod)!==true)throw Error('mesh or collision validation failed');
   }
   if(c.signal.aborted||nextEpoch!==epoch)throw Error('superseded');
   const next=new Map([...keep,...staged]);if(!next.has(from)||next.get(from).lod.level!==0||[...sectors.values()].some(s=>s.resident&&next.get(s.id)?.lod.level!==0))throw Error('mandatory original mesh absent');if(!within(costs(next.values()),cfg))throw Error('final budget exceeded');
   const removed=[...active].filter(([id,x])=>next.get(id)!==x).map(([,x])=>x.handle),added=[...staged.values()].map(x=>x.handle);
   // swap must be synchronous and transactional: false/throw leaves previous render/collision attached.
   const ok=adapter.swap({add:added,remove:removed,keep:[...keep.values()].map(x=>x.handle)});
   if(ok!==true)throw Error('atomic swap rejected');active=next;current=from;saved=nextSnapshot;
   for(const h of removed)try{adapter.dispose(h)}catch{cleanupPending=true}return{ok:true,skipped:[...new Set(target.skipped)],...currentState()};
  }catch(e){for(const x of staged.values())try{adapter.dispose(x.handle)}catch{cleanupPending=true}return{ok:false,reason:e.message,...currentState()}}
 }
 function queue(pos,progress,from){let q;try{q=snapshot(from,pos,progress)}catch(e){return Promise.resolve({ok:false,reason:e.message,...currentState()})}const job=++epoch;ctrl?.abort();const c=new AbortController();ctrl=c;const task=pending.catch(()=>{}).then(()=>stage(q.position,q.progress,from,job,c));pending=task;return task}
 async function init(id,pos,progress={}){if(current!==null)return{ok:false,reason:'already initialized',...currentState()};return queue(pos,progress,id)}
 async function update(pos,progress){if(current===null)return{ok:false,reason:'not initialized',...currentState()};return queue(pos,progress,current)}
 function cross(doorId,pos,progress){
  if(closed||cleanupPending||!current||!pt(pos))return{ok:false,reason:'invalid crossing',...currentState()};
  const d=links.get(current).get(doorId),reverse=d&&links.get(d.to).get(d.reverseId);if(!d||!reverse||active.get(d.to)?.lod.level!==0||len(pos,reverse.at)>.8||!inside(pos,sectors.get(d.to).bounds,.25))return{ok:false,reason:'door blocked/not loaded',...currentState()};
  // Adapter must prove actual physical crossing; no teleport, no coordinate rewrite.
  let next;try{if(adapter.canCross({from:current,to:d.to,door:d,position:pos.slice()})!==true)return{ok:false,reason:'physical crossing not verified',...currentState()};next=snapshot(d.to,pos,progress)}catch{return{ok:false,reason:'invalid crossing snapshot',...currentState()}};
  ctrl?.abort();epoch++;current=d.to;saved=next;return{ok:true,...currentState()};
 }
 function cancel(){ctrl?.abort();epoch++;return currentState()}
 function close(){cancel();closed=true;return currentState()} // explicit renderer may separately release loaded scene; do not detach current unexpectedly.
 return Object.freeze({init,update,cross,plan,cancel,close,state:currentState})
}
