/* Same-origin crossover acceptance: real keyboard, real rAF, real navigation.
   No state setters, test query, localStorage writes or renderer substitutes. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {localFile,installProbe,specs}=require('./mobile-qa.cjs');
const origin='http://127.0.0.1:8765';
const routes={'/senal-27/':'signal','/ruta-fn/':'fn'};
const ids=['rrcv00mMTlc','cAyEMwBxXKE','gz2aaO_aH34'];
const S='ia32.artist.signal27.v1',P='ia32.artist.signal27.progress.v1',F='ia32.artist.rutafn.v1';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const keys={arrowleft:'ArrowLeft',arrowright:'ArrowRight',arrowup:'ArrowUp',arrowdown:'ArrowDown'};
async function state(page,game){return page.evaluate(specs[game].state)}
async function wait(page,game,predicate,label,timeout=5000){
 const deadline=Date.now()+timeout;let s;
 do{
  s=await state(page,game);
  if(s&&(s.failed||s.phase==='error'))throw Error(label+': runtime failed '+JSON.stringify(s));
  if(s&&predicate(s))return s;
  await sleep(25);
 }while(Date.now()<deadline);
 throw Error(label+': '+JSON.stringify(s));
}
async function storage(page){
 return page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,JSON.parse(localStorage.getItem(k))])));
}
async function validateGL(page,game){
 const id=specs[game].canvas.slice(1);
 await page.waitForFunction(id=>window.__artistQaGLProof(id).records.some(x=>x.realWebGL2&&x.draws>0),id,{timeout:8000});
 const proof=await page.evaluate(id=>window.__artistQaGLProof(id),id);
 assert.deepEqual(proof.failures,[]);
 assert(!proof.records.some(x=>x.kind==='2d'||x.kind==='webgl'));
 assert(proof.records.some(x=>x.realWebGL2&&!x.lost&&x.draws>0));
}
async function signalReady(page,done=[]){
 const ready=await wait(page,'signal',s=>s.ready===true&&s.webgl===true,'Signal ready',12000);
 assert.deepEqual(ready.completed,done);
 assert.deepEqual(ready.checkpoints.map(c=>c.id),ids);
 assert(ready.paused,'reload must not start gameplay silently');
 await validateGL(page,'signal');
 return ready;
}
async function startSignal(page){
 await page.locator('#start').click({timeout:4000});
 await wait(page,'signal',s=>!s.paused&&!s.held.length,'Signal started');
}
async function reach(page,marker,index){
 await page.keyboard.down('w');
 let reached;
 try {
  reached=await wait(page,'signal',s=>Math.hypot(s.position.x-marker.x,s.position.z-marker.z)<1.85,
   'walk to marker '+index+' via W',index===0?12000:30000);
 }finally{await page.keyboard.up('w')}
 await wait(page,'signal',s=>!s.held.length&&!s.moving,'W release');
 return reached.position;
}
async function mission(page,marker,index){
 const pos=await reach(page,marker,index);
 assert(!(await page.locator('#portal').isVisible()),'portal before all signals');
 await page.keyboard.press('e');
 await wait(page,'signal',s=>s.active===marker.id,'E at marker '+index);
 let hits=0;
 for(let i=0;i<9;i++){
  const b=await wait(page,'signal',s=>s.completed.includes(marker.id)||s.active===marker.id&&s.pulseOpen&&keys[s.expected],
    'rhythm prompt '+index,5000);
  if(b.completed.includes(marker.id))break;
  await page.keyboard.press(keys[b.expected]);hits++;
  await wait(page,'signal',s=>s.completed.includes(marker.id)||s.expected!==b.expected||s.beatIndex!==b.beatIndex,
    'rhythm accepted '+index,3000);
 }
 const done=await wait(page,'signal',s=>s.completed.includes(marker.id),'mission '+index+' completed');
 assert.deepEqual(done.completed,ids.slice(0,index+1));assert.equal(done.active,null);
 assert.equal(hits,4,'each mission has four rhythm hits');
 const saved=await storage(page);assert.deepEqual(saved[P],ids.slice(0,index+1));
 if(index<2)assert.equal(saved[S],undefined,'early completion record');
 return {id:marker.id,hits,position:pos};
}
async function clickNatural(page,selector,to){
 const loc=page.locator(selector);assert(await loc.isVisible(),'natural portal unavailable');
 const href=await loc.getAttribute('href');assert.equal(new URL(href,page.url()).href,origin+to);
 await Promise.all([page.waitForURL(origin+to,{waitUntil:'domcontentloaded',timeout:10000}),loc.click({timeout:4000})]);
 assert.equal(new URL(page.url()).search,'','test-mode query prohibited');
}
async function main(){
 const args=process.argv.slice(2);if(args.length!==2)throw Error('Usage: node crossover-qa.cjs signal-root fn-root');
 const roots={signal:path.resolve(args[0]),fn:path.resolve(args[1])};
 for(const r of Object.values(roots))assert(fs.existsSync(path.join(r,'index.html')));
 const {chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH||chromium.executablePath();
 if(!fs.existsSync(executablePath))throw Error('Chromium executable unavailable; no install attempted');
 const flags=['--disable-dev-shm-usage','--disable-background-networking','--disable-component-update','--no-first-run'];
 if(process.env.IA32_SWIFTSHADER==='1')flags.push('--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader');
 const out=path.resolve(__dirname,'artifacts');fs.mkdirSync(out,{recursive:true});
 const report={actualWebGL2:true,actualInputs:true,noTestMode:true,missions:[],softwareGLRequested:process.env.IA32_SWIFTSHADER==='1',status:'incomplete'};
 const hard=setTimeout(()=>{report.status='deadline';fs.writeFileSync(path.join(out,'crossover-report.json'),JSON.stringify(report,null,2));process.exit(1)},115000);
 let browser;
 try{
  browser=await chromium.launch({executablePath,headless:true,args:flags});
  const context=await browser.newContext({viewport:{width:360,height:800},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const unexpected=[],pageErrors=[],httpErrors=[],consoleErrors=[];
  await context.routeWebSocket('**/*',ws=>{unexpected.push('websocket:'+ws.url());ws.close()});
  await context.route('**/*',async route=>{
   try{
    const req=route.request(),u=new URL(req.url());
    if(req.method()!=='GET'||u.origin!==origin||u.search)throw Error('not permitted');
    if(u.pathname==='/favicon.ico'){await route.fulfill({status:204,body:''});return}
    const prefix=Object.keys(routes).find(p=>u.pathname.startsWith(p));
    if(!prefix)throw Error('route unknown');
    const file=localFile(roots[routes[prefix]],prefix,req.url());
    await route.fulfill({status:200,path:file.file,contentType:file.type});
   }catch(e){unexpected.push(route.request().url()+': '+e.message);await route.abort()}
  });
  const page=await context.newPage();page.setDefaultTimeout(5000);
  await page.addInitScript(installProbe,{denyWebGL:false});
  page.on('pageerror',e=>pageErrors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text())});
  page.on('response',r=>{if(r.status()>=400)httpErrors.push(r.status()+': '+r.url())});
  await page.goto(origin+'/senal-27/',{waitUntil:'domcontentloaded'});
  const initial=await signalReady(page);assert.deepEqual(await storage(page),{});
  assert(!(await page.locator('#portal').isVisible()));
  await startSignal(page);
  report.missions.push(await mission(page,initial.checkpoints[0],0));
  // Reload partial progress on the actual route; no injection or fresh state.
  await page.reload({waitUntil:'domcontentloaded'});
  const resumed=await signalReady(page,ids.slice(0,1));
  assert(!(await page.locator('#portal').isVisible()));
  await startSignal(page);
  for(let i=1;i<3;i++) report.missions.push(await mission(page,resumed.checkpoints[i],i));
  const done=await storage(page);
  assert.deepEqual(done[S],{schema:'ia32.artist.complete.v1',completed:true});
  assert.deepEqual(done[P],ids);assert.equal(done[F],undefined);
  // The third marker is within 10m of exit, but walk naturally if necessary.
  if(!await page.locator('#portal').isVisible()){
   await page.keyboard.down('w');try{await page.locator('#portal').waitFor({state:'visible',timeout:6000})}finally{await page.keyboard.up('w')}
  }
  await clickNatural(page,'#portal','/ruta-fn/');
  await wait(page,'fn',s=>s.renderer==='webgl2'&&s.phase==='ready','FN real ready',12000);
  assert.equal(await page.evaluate(()=>typeof window.RutaFN.stepForTest),'undefined');
  await validateGL(page,'fn');assert.deepEqual(await storage(page),done);
  assert(!(await page.locator('#portal').isVisible()));
  await page.locator('#start').click();
  await page.keyboard.down('w');
  let approach;
  try{
   approach=await wait(page,'fn',s=>s.phase==='playing'&&s.checkpoints===3&&s.pos.z>=37.6,'real W drive through three checkpoints',20000);
  }finally{await page.keyboard.up('w')}
  await page.keyboard.down('s');let won;
  try{won=await wait(page,'fn',s=>s.phase==='won','real S braking at finish',10000)}finally{await page.keyboard.up('s')}
  assert.equal(won.checkpoints,3);assert.equal(won.glError,0);
  const saved=await storage(page);
  assert.deepEqual(saved[S],done[S]);assert.deepEqual(saved[P],done[P]);
  assert.equal(saved[F].schema,'ia32.artist.rutafn.v1');
  assert.deepEqual(saved[F].completion,{schema:'ia32.artist.complete.v1',completed:true});
  assert(Number.isSafeInteger(saved[F].bestMs)&&saved[F].bestMs>0);
  report.fn={approach:approach.pos,completed:won.checkpoints,bestMs:saved[F].bestMs,collisions:won.collisions};
  await clickNatural(page,'#portal-link','/senal-27/');
  await signalReady(page,ids);assert.deepEqual(await storage(page),saved);
  // Reset one game's progress. The other record remains untouched.
  await page.locator('#reset').click();
  await wait(page,'signal',s=>s.completed.length===0&&s.active===null,'Signal reset');
  const reset=await storage(page);assert.equal(reset[S],undefined);assert.equal(reset[P],undefined);
  assert.deepEqual(reset[F],saved[F]);
  await page.reload({waitUntil:'domcontentloaded'});await signalReady(page);
  assert.deepEqual(await storage(page),reset);
  assert.deepEqual(unexpected,[]);assert.deepEqual(pageErrors,[]);assert.deepEqual(httpErrors,[]);assert.deepEqual(consoleErrors,[]);
  report.status='pass';report.navigation=['/senal-27/','/ruta-fn/','/senal-27/'];report.partialReload=true;report.resetIsolation=true;
  report.unexpected=unexpected;report.pageErrors=pageErrors;report.httpErrors=httpErrors;report.consoleErrors=consoleErrors;
  console.log('PASS crossover real WebGL2: 3 signal missions, actual FN drive/brake, both links, persistence, isolated reset');
 }finally{
  clearTimeout(hard);if(browser)await browser.close();
  fs.writeFileSync(path.join(out,'crossover-report.json'),JSON.stringify(report,null,2));
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
