import {chromium} from 'playwright';import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import crypto from 'node:crypto';
import {auditStatic,planner} from './continuidad.mjs';
import {explore} from './explorador.mjs';
const root=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]);fs.mkdirSync(out,{recursive:true});
const ids=['27','509','32'],sources=new Map(),audits=new Map(),hash=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const names={'27':['cf34366d522a67876a6345427cbe487de36487f2','357adca72d8a7065929b5efb0b089e6e50ecaafa'],'509':['9d6b1f20d850519c855b8cb2d245cfc30b93cc66','9ff432c4c309b0684de12b3e31fa9254b27e5221'],'32':['781de6378b5c269e37bf98b8382a954fea19fb10','9346aac5045c3efb697d63ae35cf81df7cf410a4']};
for(const id of ids){const f=path.join(root,id,'juego'),g=fs.readFileSync(f+'/juego.js','utf8'),bin=fs.readFileSync(f+'/mundo.bin'),json=fs.readFileSync(f+'/mundo.json');assert.equal(hash(g),'2827090355984bd437f1f3da65e98b01b678d494');assert.equal(hash(json),names[id][0]);assert.equal(hash(bin),names[id][1]);const a='function bucle(t) { requestAnimationFrame(bucle);';assert.equal(g.split(a).length,2);sources.set(id,g.replace(a,'function bucle(t) { if(window.__qaManualContinuidad)return;requestAnimationFrame(bucle);'));const audit=auditStatic(id,f,g,bin);audits.set(id,audit);const staticResult={id,bounds:audit.floor.bounds,materials:audit.floor.porMaterial,anchors:audit.anchors,rutas:audit.rutas,doors:audit.puertas,open:audit.conPuertasAbiertas};fs.writeFileSync(path.join(out,id+'-static.json'),JSON.stringify(staticResult,null,2));console.log('AUTHORED STATIC '+JSON.stringify(staticResult))}
if(process.argv.includes('--prepare-only'))process.exit(0)
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.glb':'model/gltf-binary','.bin':'application/octet-stream','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{try{let p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname));if(!p.startsWith(root+path.sep))throw 0;if(fs.statSync(p).isDirectory())p=path.join(p,'index.html');if(!fs.statSync(p).isFile())throw 0;res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res)}catch{res.writeHead(404);res.end('missing')}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,b=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),results=[];
try{for(const id of ids){
 const p=await b.newPage({viewport:{width:800,height:450},deviceScaleFactor:1,reducedMotion:'reduce'}),errors=[],audit=audits.get(id),walks=[];
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|WebGLProgram/i.test(m.text()))errors.push(m.text())});
 await p.route('**/*',r=>{const u=r.request().url();if(u===origin+'/'+id+'/juego/juego.js')return r.fulfill({status:200,contentType:'text/javascript',body:sources.get(id)});return u.startsWith(origin+'/')||u.startsWith('blob:')||u.startsWith('data:')?r.continue():r.abort()});
 const state=()=>p.evaluate(()=>({J:J.pos.toArray(),C:C.pos.toArray(),Cdir:C.dir,Cv:C.v,sec:!!J.sec,auto:J.enAuto,modo:estado().modo,es:estado().enEsp,sup:MU.SUP,real:!!realM()?.activo,dynamic:pr.cosas?.cajas||[]}));
 const walkTo=async (to,goal,label)=>{
  const before=await state(),from=[before.J[0],before.J[2]],boxes=[...audit.cfg.cajas,...before.dynamic],nav=planner(audit.floor,boxes,before.C),route=nav.route(from,to,goal);
  if(!route)throw Error('No geometric route '+id+' '+label+' '+JSON.stringify({from,to,goal}));
  const direct=nav.rect(from,to),checks=planner(audit.floor,boxes,null,{radio:.30,step:.25});let total=0,maxStep=0,points=0,offFloor=0,insideObstacles=0;
  for(const target of route.puntos.slice(1)){
   await p.keyboard.down('w');const step=await p.evaluate(target=>{let samples=[],distance=0,maxStep=0,old=J.pos.toArray();const error=()=>Math.hypot(J.pos.x-target[0],J.pos.z-target[1]);const initial=error(),limit=Math.min(4000,Math.max(500,Math.ceil(initial/.045)+100));let prior=initial,reason='budget';for(let i=0;i<limit;i++){const dx=target[0]-J.pos.x,dz=target[1]-J.pos.z;if(error()<.14){reason='arrival';break}M32.mira.y=Math.atan2(-dx,-dz);avanza(.05);const now=J.pos.toArray(),d=Math.hypot(now[0]-old[0],now[2]-old[2]);distance+=d;maxStep=Math.max(maxStep,d);old=now;samples.push([now[0],now[2]]);if((i+1)%40===0){const e=error();if(e>.35&&prior-e<.2){reason='stalled';break}prior=e}}return {samples,distance,maxStep,error:error(),reason,initial,limit}},target);
   await p.keyboard.up('w');await p.evaluate(()=>{for(let i=0;i<5;i++)avanza(.025)});
   total+=step.distance;maxStep=Math.max(maxStep,step.maxStep);points+=step.samples.length;
   for(const [x,z] of step.samples){if(!checks.suelo(x,z)&&!checks.seam(x,z))offFloor++;if(!checks.libre(x,z))insideObstacles++}
   if(step.error>.35)throw Error('Actual movement '+step.reason+' '+id+' '+label+' '+JSON.stringify({target,error:step.error,initial:step.initial,limit:step.limit,steps:step.samples.length,route,step:step.samples.slice(-4)}));
  }
  const after=await state(),err=Math.hypot(after.J[0]-to[0],after.J[2]-to[1]);
  const record={label,from,to,goal,planned:route.distancia,seamSamplesPlanned:route.seams,directClear:direct,actualDistance:total,maxStep,points,offFloor,insideObstacles,arrival:after.J,error:err};walks.push(record);fs.writeFileSync(path.join(out,id+'-walks.json'),JSON.stringify(walks,null,2));
  assert(after.modo==='juego'&&!after.auto&&!after.es&&!after.sup&&!after.real);assert(err<=goal+.45&&maxStep<.6&&offFloor===0&&insideObstacles===0,JSON.stringify(record));return record;
 };
 try{
 await p.goto(origin+'/'+id+'/juego/',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.listo===1||window.listo===-1,null,{timeout:150000});assert.equal(await p.evaluate(()=>window.listo),1);
 if(await p.evaluate(()=>estado().modo==='entrada'))throw Error('default startup incorrectly cinematic');
 await p.waitForFunction(()=>estado().modo==='juego'&&!!M32.sis,null,{timeout:30000});await p.evaluate(()=>window.__qaManualContinuidad=true);
 const start=await state();assert(Math.hypot(start.J[0]-audit.from[0],start.J[2]-audit.from[1])<.75&&!start.auto&&!start.real);
 // Optional deterministic exploratory coverage BEFORE authored anchor tests, from actual spawn, on existing colliders.
 const scan=explore(audit.floor,[...audit.cfg.cajas,...start.dynamic],start.C,[start.J[0],start.J[2]],{budget:4,doors:audit.cfg.cosas.filter(c=>c.t==='puerta')});
 fs.writeFileSync(path.join(out,id+'-exploration-plan.json'),JSON.stringify(scan,null,2));
 assert(scan.start&&scan.routes.length>0,'no sampled route from actual spawn');
 for(const target of scan.routes){await walkTo(target.target,.4,'explore '+target.label+' '+target.target.join(','));}
 await walkTo([start.J[0],start.J[2]],.4,'explore return to actual spawn');
 // Every exploratory leg used real W and avanza; checks errors, obstacles, off-floor, max movement and return.
 // Traverse every authored anchor from the default spawn, never invoking ir(), cuadro(), teleport or changing J/C positions.
 const order=id==='32'?['juego','pariseo','matas','escenario','muelle']:audit.anchors.filter(x=>Math.hypot(x.x-start.J[0],x.z-start.J[2])>.75).map(x=>x.k);
 for(const key of order){
  const a=audit.anchors.find(x=>x.k===key);
  if(id==='32'&&key==='juego'){
   const door=audit.cfg.cosas.find(x=>x.t==='puerta');const before=await state();assert(before.dynamic.length>0);
   await walkTo([door.p[0]+door.w/2,door.p[1]+.65],.28,'puerta Tu Juego');
   const near=await p.evaluate(()=>pr.cosas.cerca(J.pos)?.texto?.());assert.equal(near,'abrir la puerta');await p.keyboard.press('e');await p.evaluate(()=>{for(let i=0;i<5;i++)avanza(.05)});assert((await state()).dynamic.length<before.dynamic.length);
  }
  await walkTo([a.x,a.z],a.auto?2.5:1.2,a.k);
 }
 // Existing parked car: approach continuously; exercise real entry/input if there is a safe straight three-metre segment.
 const s=await state();await walkTo([s.C[0],s.C[2]],2.45,'auto estacionado');
 await p.keyboard.press('e');await p.evaluate(()=>{for(let i=0;i<90;i++)avanza(.05)});const seated=await state();
 let drive={entered:seated.auto,safeSegment:false};
 if(seated.auto){
  const q=planner(audit.floor,[...audit.cfg.cajas,...seated.dynamic],null,{radio:1.28}),from=[seated.C[0],seated.C[2]],dir=seated.Cdir;
  let chosen=null;for(const sign of [1,-1])for(const d of [3,2,1.5]){const to=[from[0]+Math.sin(dir)*d*sign,from[1]+Math.cos(dir)*d*sign];if(!chosen&&q.rect(from,to))chosen={sign,d,to}}
  if(chosen){const key=chosen.sign>0?'w':'s';await p.keyboard.down(key);const moved=await p.evaluate(d=>{let maxStep=0,old=C.pos.toArray(),samples=[];for(let i=0;i<60;i++){avanza(.05);const a=C.pos.toArray();maxStep=Math.max(maxStep,Math.hypot(a[0]-old[0],a[2]-old[2]));samples.push([a[0],a[2]]);old=a;if(samples.length&&Math.hypot(a[0]-samples[0][0],a[2]-samples[0][1])>=d*.65)break}return{maxStep,samples}},chosen.d);await p.keyboard.up(key);await p.keyboard.down('Space');await p.evaluate(()=>{for(let i=0;i<8;i++)avanza(.025)});await p.keyboard.up('Space');
   const after=await state(),distance=Math.hypot(after.C[0]-seated.C[0],after.C[2]-seated.C[2]);drive={entered:true,safeSegment:true,distance,maxStep:moved.maxStep,chosen,arrival:after.C};assert(distance>.5&&moved.maxStep<.75&&after.auto);
  }
 }
 const result={id,start,walks,drive,bounds:audit.floor.bounds,tri:jCount(audit.floor.tri),errors,scope:'Actual authored floor mesh + collision paths; steering yaw only, actual WASD/E/Space inputs; no teleport. Short driving check not full city route.'};fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify(result,null,2));results.push(result);assert.deepEqual(errors,[]);assert(walks.length>=audit.anchors.length-1);assert(walks.some(x=>x.actualDistance>5));console.log('CONTINUIDAD PASS '+JSON.stringify(result));
 }catch(e){fs.writeFileSync(path.join(out,id+'-failure.json'),JSON.stringify({id,error:String(e),walks,errors,state:await state().catch(()=>null)},null,2));throw e}finally{await p.close()}
}}finally{await b.close();server.close()}
fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
const jCount=a=>a.length;
