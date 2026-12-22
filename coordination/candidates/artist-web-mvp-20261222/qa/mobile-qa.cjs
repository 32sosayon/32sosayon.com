/* Real Chromium QA harness for the two original artist WebGL2 vertical slices.
 * Transport is Playwright route.fulfill only. No listener, external fetch,
 * renderer replacement, teleports, or browser/browser-binary installation.
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const ORIGIN = 'http://127.0.0.1:8765';
const WIDTH=360, HEIGHT=800;
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const TYPES={'.html':'text/html; charset=utf-8','.mjs':'application/javascript; charset=utf-8',
 '.js':'application/javascript; charset=utf-8','.json':'application/json; charset=utf-8',
 '.css':'text/css; charset=utf-8','.glb':'model/gltf-binary','.gltf':'model/gltf+json',
 '.bin':'application/octet-stream','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg',
 '.webp':'image/webp','.woff2':'font/woff2','.svg':'image/svg+xml'};
function localFile(root,prefix,rawUrl) {
 const u=new URL(rawUrl);
 if(u.origin!==ORIGIN||u.hash||u.username||u.password)throw Error('external URL');
 let pathname;
 try{pathname=decodeURIComponent(u.pathname)}catch{throw Error('invalid encoding')}
 if(!pathname.startsWith(prefix))throw Error('unexpected path');
 const rel=pathname.slice(prefix.length)||'index.html';
 const parts=rel.split('/');
 if(parts.some(x=>!x||x==='.'||x==='..'||!/^[A-Za-z0-9_.-]+$/.test(x)))throw Error('unsafe asset path');
 // Search parameters only identify test mode on the entry document.
 if(u.search&&!(rel==='index.html'&&u.search==='?test=1'))throw Error('unexpected search');
 const base=fs.realpathSync(root), file=fs.realpathSync(path.resolve(base,...parts));
 if(!file.startsWith(base+path.sep)||!fs.statSync(file).isFile()||!TYPES[path.extname(file).toLowerCase()])
  throw Error('asset not allowed');
 return {file,type:TYPES[path.extname(file).toLowerCase()]};
}
function pngPixels(buffer) {
 // Strict small PNG decoder for screenshot statistics, dependencies only Node.
 const signature='89504e470d0a1a0a';
 assert.equal(buffer.subarray(0,8).toString('hex'),signature);
 let at=8,w,h,type,depth,compression,filter,interlace,idat=[];
 while(at+12<=buffer.length){
  const n=buffer.readUInt32BE(at),tag=buffer.toString('ascii',at+4,at+8);
  assert(at+12+n<=buffer.length,'PNG truncated chunk');
  const p=buffer.subarray(at+8,at+8+n);at+=12+n;
  if(tag==='IHDR'){w=p.readUInt32BE(0);h=p.readUInt32BE(4);depth=p[8];type=p[9];compression=p[10];filter=p[11];interlace=p[12]}
  if(tag==='IDAT')idat.push(p);
  if(tag==='IEND')break;
 }
 assert(w>0&&h>0&&w*h<=4_000_000&&depth===8&&compression===0&&filter===0&&interlace===0,'unsupported screenshot PNG');
 const channels={0:1,2:3,4:2,6:4}[type];assert(channels,'unsupported screenshot channels');
 const stride=w*channels, raw=zlib.inflateSync(Buffer.concat(idat),{maxOutputLength:(stride+1)*h});
 assert.equal(raw.length,(stride+1)*h);
 let prev=Buffer.alloc(stride),curr=Buffer.alloc(stride);
 const colors=new Set();let opaque=0,sampled=0;
 function paeth(a,b,c){const p=a+b-c,da=Math.abs(p-a),db=Math.abs(p-b),dc=Math.abs(p-c);return da<=db&&da<=dc?a:db<=dc?b:c}
 for(let y=0;y<h;y++){
  const f=raw[y*(stride+1)], off=y*(stride+1)+1;assert(f<=4);
  for(let i=0;i<stride;i++){
   const a=i>=channels?curr[i-channels]:0,b=prev[i],c=i>=channels?prev[i-channels]:0;
   curr[i]=(raw[off+i]+[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][f])&255;
  }
  for(let x=0;x<w;x+=Math.max(1,Math.floor(w/100))){
   if(y%Math.max(1,Math.floor(h/100)))continue;
   const i=x*channels, r=curr[i],g=channels>=3?curr[i+1]:r,b=channels>=3?curr[i+2]:r;
   const a=channels===4?curr[i+3]:channels===2?curr[i+1]:255;
   sampled++;if(a>=250)opaque++;
   colors.add((r>>3)*1024+(g>>3)*32+(b>>3));
  }
  [prev,curr]=[curr,prev];
 }
 return {width:w,height:h,quantizedColors:colors.size,opaqueFraction:opaque/sampled};
}
function installProbe({denyWebGL=false}={}) {
 const old=HTMLCanvasElement.prototype.getContext;
 const records=[];const byContext=new WeakMap();
 const failures=[];
 HTMLCanvasElement.prototype.getContext=function(kind,...args){
  const token=String(kind).toLowerCase();
  if(denyWebGL&&['webgl2','webgl','experimental-webgl'].includes(token)){
   records.push({canvas:this,kind:token,context:null,denied:true,draws:0});
   return null;
  }
  const context=Reflect.apply(old,this,[kind,...args]);
  if(!context||byContext.has(context))return context;
  const rec={canvas:this,kind:token,context,denied:false,draws:0};
  byContext.set(context,rec);records.push(rec);
  if(token==='webgl2'){
   for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements']){
    const native=context[name];
    if(typeof native!=='function')continue;
    try{
     Object.defineProperty(context,name,{configurable:true,writable:true,value:function(...call){
      const result=Reflect.apply(native,this,call);rec.draws++;return result;
     }});
    } catch(e){failures.push(name+':'+String(e))}
   }
  }
  return context;
 };
 Object.defineProperty(window,'__artistQaGLProof',{value:id=>({
  failures:[...failures],
  records:records.filter(r=>r.canvas.id===id).map(r=>{
   const real=!!r.context&&typeof WebGL2RenderingContext==='function'&&r.context instanceof WebGL2RenderingContext;
   return {kind:r.kind,denied:r.denied,realWebGL2:real,draws:r.draws,
    lost:real?r.context.isContextLost():null,version:real?r.context.getParameter(r.context.VERSION):null};
  })
 })});
}
const specs={
 signal:{name:'senal27',prefix:'/signal27/',root:path.resolve(__dirname,'../signal27-web-mvp-local'),
  canvas:'#view',pad:'[data-key="w"]',state:()=>window.signal27QA?.getState?.()??null,
  ready:s=>s.ready===true&&s.webgl===true&&!s.failed,
  pressed:s=>s.held?.includes('w')===true, clear:s=>s.held?.length===0&&s.moving===false,
  pos:s=>[s.position.x,s.position.y,s.position.z],paused:s=>s.paused===true,
  failure:s=>!!s.failed,reset:s=>s.completed?.length===0&&!s.active},
 fn:{name:'ruta-fn',prefix:'/lafnn/',root:path.resolve(__dirname,'../lafnn-route96-web-local'),
  canvas:'#game',pad:'[data-control="accelerate"]',state:()=>window.RutaFN?.state?.()??null,
  ready:s=>s.renderer==='webgl2'&&s.phase==='ready',
  pressed:s=>s.pressed?.accelerate===true,clear:s=>s.pressed&&Object.values(s.pressed).every(x=>x===false),
  pos:s=>[s.pos.x,s.pos.z],paused:s=>s.phase==='paused',
  failure:s=>s.phase==='error',reset:s=>s.checkpoints===0&&s.phase==='ready'}
};
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function validPosition(p){assert(Array.isArray(p)&&p.length>=2&&p.every(Number.isFinite),'posición no finita');return p;}
async function readState(page,spec) {
 const s=await page.evaluate(spec.state);
 assert(s&&typeof s==='object','hook no disponible');
 return s;
}
async function waitState(page,spec,predicate,label,ms=5000) {
 const end=Date.now()+ms;
 let s;
 while(Date.now()<end){
  s=await page.evaluate(spec.state);
  if(s&&predicate(s))return s;
  await sleep(40);
 }
 throw Error(label+': '+JSON.stringify(s));
}
async function padPoint(page,spec){
 const loc=page.locator(spec.pad);
 await loc.scrollIntoViewIfNeeded();
 const bb=await loc.boundingBox();assert(bb&&bb.width>0&&bb.height>0,'control táctil no visible');
 const x=Math.round(bb.x+bb.width/2), y=Math.round(bb.y+bb.height/2);
 assert(x>=0&&x<WIDTH&&y>=0&&y<HEIGHT,'control táctil fuera viewport');
 return {x,y,id:0,radiusX:7,radiusY:7,force:1};
}
async function inputQA(page,context,spec){
 const cdp=await context.newCDPSession(page);
 const touch=(type,points=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 const stepFn=async(sec=.12)=>{if(spec.name==='ruta-fn')await page.evaluate(t=>window.RutaFN.stepForTest(t),sec)};
 const p=await padPoint(page,spec);
 await page.keyboard.down('w');
 await waitState(page,spec,spec.pressed,'keyboard press');
 await touch('touchStart',[p]);
 await waitState(page,spec,spec.pressed,'keyboard+touch press');
 await touch('touchEnd');
 const held=await waitState(page,spec,spec.pressed,'touch release must not cancel keyboard');
 const start=validPosition(spec.pos(held));
 await stepFn(.5);
 if(spec.name==='senal27')await sleep(250);
 const moved=await readState(page,spec);
 assert(distance(start,validPosition(spec.pos(moved)))>.01,'pressed movement missing');
 await page.keyboard.up('w');
 await waitState(page,spec,s=>!spec.pressed(s),'keyboard release');
 if(spec.name==='ruta-fn'){
  await page.keyboard.down('w');await page.keyboard.down('ArrowUp');await page.keyboard.up('w');
  await waitState(page,spec,spec.pressed,'alias release must not cancel remaining key');
  await page.keyboard.up('ArrowUp');
  await waitState(page,spec,s=>!spec.pressed(s),'alias final release');
 }
 await touch('touchStart',[p]);
 await waitState(page,spec,spec.pressed,'touch press');
 await page.keyboard.down('w');await page.keyboard.up('w');
 await waitState(page,spec,spec.pressed,'keyboard release must not cancel touch');
 await touch('touchCancel');
 await waitState(page,spec,s=>spec.clear(s),'touch cancellation clears held input');
 // The event itself is synthetic; real keyboard/touch before it, so tests cleanup handler explicitly.
 await page.keyboard.down('w');
 await waitState(page,spec,spec.pressed,'keyboard before blur');
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
 const blurred=await waitState(page,spec,s=>spec.clear(s),'blur handler clears held input');
 await page.keyboard.up('w');
 // Both real vertical slices intentionally pause on blur, not just release keys.
 assert(spec.paused(blurred),'blur must protect gameplay by pausing');
 await page.locator('#pause').click();
 await waitState(page,spec,s=>!spec.paused(s)&&spec.clear(s),'explicit resume after blur');
 await page.keyboard.down('w');
 await waitState(page,spec,spec.pressed,'keyboard before pause');
 await page.locator('#pause').click();
 const stopped=await waitState(page,spec,s=>spec.paused(s)&&spec.clear(s),'pause clears inputs');
 const before=validPosition(spec.pos(stopped));
 await stepFn(.5);await sleep(250);
 const after=await readState(page,spec);
 assert(distance(before,validPosition(spec.pos(after)))<1e-6,'movement while paused');
 if(typeof stopped.elapsed==='number'&&typeof after.elapsed==='number')assert.equal(after.elapsed,stopped.elapsed,'elapsed while paused');
 await page.keyboard.up('w');
 await page.locator('#pause').click();
 await waitState(page,spec,s=>!spec.paused(s)&&spec.clear(s),'resume must not revive pressed inputs');
 assert(spec.clear(await readState(page,spec)),'stuck after resume');
 await cdp.detach();
 return {keyboard:true,touch:true,overlap:true,touchCancel:true,blurHandler:true,pause:true};
}
async function signalMission(page,spec) {
 await page.locator('#reset').click();
 const initial=await waitState(page,spec,spec.reset,'reset before mission');
 // Start if the reset returns to paused/ready.
 if(initial.paused)await page.locator('#start').click();
 await waitState(page,spec,s=>!spec.paused(s)&&spec.clear(s),'start mission');
 const spawn=await readState(page,spec);
 assert(Array.isArray(spawn.checkpoints)&&spawn.checkpoints.length>=1,'missing markers');
 const marker=spawn.checkpoints[0];
 assert(Number.isFinite(marker.x)&&Number.isFinite(marker.z)&&typeof marker.id==='string','invalid marker');
 await page.keyboard.down('w');
 try {
  await waitState(page,spec,s=>Math.hypot(s.position.x-marker.x,s.position.z-marker.z)<1.9,
   'reach first checkpoint by actual keyboard',12000);
 } finally {await page.keyboard.up('w')}
 await waitState(page,spec,s=>spec.clear(s),'released at checkpoint');
 await page.keyboard.press('e');
 const active=await waitState(page,spec,s=>s.active===marker.id,'interact near first checkpoint');
 assert.equal(active.completed.length,0);
 let hits=0,completed=false;
 for(let i=0;i<12;i++){
  const s=await waitState(page,spec,s=>s.completed.includes(marker.id)||s.active===marker.id&&s.pulseOpen&&typeof s.expected==='string',
   'rhythm prompt or completion',6000);
  if(s.completed.includes(marker.id)){completed=true;break}
  const keys={arrowleft:'ArrowLeft',arrowright:'ArrowRight',arrowup:'ArrowUp',arrowdown:'ArrowDown'};
  assert(keys[s.expected],'unknown rhythm key');
  await page.keyboard.press(keys[s.expected]);hits++;
  // Do not immediately repeat the same key while its prior pulse is still open.
  await waitState(page,spec,n=>n.completed.includes(marker.id)||!n.pulseOpen||n.expected!==s.expected||n.beatIndex!==s.beatIndex,
   'rhythm step consumed',3000);
 }
 assert(completed|| (await readState(page,spec)).completed.includes(marker.id),'first mission never completed');
 const after=await readState(page,spec);assert(after.completed.includes(marker.id),'checkpoint not recorded');
 await page.locator('#reset').click();
 await waitState(page,spec,s=>spec.reset(s)&&spec.clear(s),'reset clears mission and controls');
 return {checkpoint:marker.id,rhythmHits:hits,reset:true};
}
async function fnMission(page,spec){
 await page.locator('#reset').click();
 await waitState(page,spec,spec.reset,'reset before route');
 await page.locator('#start').click();
 await waitState(page,spec,s=>s.phase==='playing','route start');
 const start=await readState(page,spec);assert.equal(start.checkpointTotal,3);
 await page.keyboard.down('w');
 let route;
 try {
  route=await page.evaluate(()=>{
   let previous=0,sequence=[],seconds=0;
   while(seconds<120){
    const dt=previous===3?.25:1;
    window.RutaFN.stepForTest(dt);seconds+=dt;
    const s=window.RutaFN.state();
    if(s.checkpoints<previous||s.checkpoints>previous+1)throw Error('checkpoint skipped/regressed');
    if(s.checkpoints>previous){previous=s.checkpoints;sequence.push(previous)}
    // Third checkpoint is z=32, finish is z>=40. Drive to braking point (~38),
    // not brake immediately at checkpoint 3 and stop short of authored finish.
    if((s.checkpoints===3&&s.pos.z>=37.8)||s.phase==='won'||s.phase==='error')return {sequence,state:s,seconds};
   }
   return {sequence,state:window.RutaFN.state(),seconds};
  });
 } finally {await page.keyboard.up('w')}
 assert.deepEqual(route.sequence,[1,2,3],'route did not collect all checkpoints in order');
 let end=await readState(page,spec);
 if(end.phase!=='won'){
  await page.keyboard.down('s');
  try{
   end=await page.evaluate(()=>{
    for(let i=0;i<60;i++){
     window.RutaFN.stepForTest(.5);
     const s=window.RutaFN.state();if(s.phase==='won'||s.phase==='error')return s;
    }
    return window.RutaFN.state();
   });
  }finally{await page.keyboard.up('s')}
 }
 assert.equal(end.phase,'won','route did not finish by braking');
 assert.equal(end.checkpoints,3);
 assert(await page.locator('#portal').isVisible(),'won route did not expose encounter portal');
 assert.equal(await page.locator('#portal-link').getAttribute('href'),'../senal-27/','unexpected portal target');
 await page.locator('#reset').click();
 await waitState(page,spec,s=>spec.reset(s)&&spec.clear(s),'reset clears route/inputs');
 return {checkpoints:route.sequence,simulatedSecondsToThird:route.seconds,won:true,portalVisible:true,reset:true};
}
async function browserCase(browser,spec,output,denyWebGL=false){
 const context=await browser.newContext({viewport:{width:WIDTH,height:HEIGHT},deviceScaleFactor:1,
  isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const failed=[],consoleErrors=[],external=[],httpErrors=[],served=[];
 try{
  assert(typeof context.routeWebSocket==='function','Playwright too old: websocket network blocking required');
  await context.routeWebSocket('**/*',ws=>{external.push('websocket:'+ws.url());ws.close()});
  await context.route('**/*',async route=>{
   const req=route.request(),url=req.url();
   try {
    const parsed=new URL(url);
    if(parsed.origin===ORIGIN&&parsed.pathname==='/favicon.ico'){await route.fulfill({status:204,body:''});return}
    if(req.method()!=='GET'){external.push(req.method()+':'+url);await route.abort();return}
    const file=localFile(spec.root,spec.prefix,url);
    served.push(parsed.pathname);
    await route.fulfill({status:200,path:file.file,contentType:file.type});
   }catch(e){external.push(url+': '+e.message);await route.abort()}
  });
  const page=await context.newPage();
  page.on('pageerror',e=>failed.push(e.message));
  page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text())});
  page.on('response',r=>{if(r.status()>=400)httpErrors.push(r.status()+': '+r.url())});
  await page.addInitScript(installProbe,{denyWebGL});
  await page.goto(ORIGIN+spec.prefix+'index.html'+(spec.name==='ruta-fn'?'?test=1':''),{waitUntil:'domcontentloaded'});
  const canvas=page.locator(spec.canvas);
  await canvas.waitFor({state:denyWebGL?'attached':'visible',timeout:8000});
  const viewport=await page.evaluate(()=>({width:window.innerWidth,height:window.innerHeight,
    scrollWidth:document.documentElement.scrollWidth,ratio:window.devicePixelRatio}));
  assert(Math.abs(viewport.width-WIDTH)<=1&&Math.abs(viewport.height-HEIGHT)<=1&&viewport.ratio===1,
    'actual CSS viewport is not 360x800 DPR1: '+JSON.stringify(viewport));
  assert(viewport.scrollWidth<=viewport.width+1,'mobile horizontal overflow');
  const id=spec.canvas.slice(1);
  const glProof=()=>page.evaluate(i=>window.__artistQaGLProof(i),id);
  let result;
  if(denyWebGL){
   const s=await waitState(page,spec,spec.failure,'explicit WebGL2 unavailable',8000);
   const proof=await glProof();
   assert(proof.records.some(r=>r.denied&&r.kind==='webgl2'),'app did not attempt WebGL2');
   assert(!proof.records.some(r=>r.realWebGL2||r.kind==='2d'),'silent fallback to canvas2d');
   const status=await page.locator('#status,#error').allTextContents();
   assert(/webgl|3d|gráfic|incompatib/i.test(status.join(' ')),'fallback message not explicit');
   result={syntheticUnavailable:true,phase:s.phase??null,message:status.join(' ').trim()};
  }else{
   await waitState(page,spec,spec.ready,'game ready real WebGL2',12000);
   await page.locator('#start').click();
   await waitState(page,spec,s=>!spec.paused(s)&&spec.clear(s),'started');
   if(spec.name==='ruta-fn')await page.evaluate(()=>window.RutaFN.stepForTest(.1));
   await page.waitForFunction(i=>window.__artistQaGLProof(i).records.some(r=>r.realWebGL2&&r.draws>0),id,{timeout:8000});
   const proof=await glProof();assert.deepEqual(proof.failures,[]);
   assert(proof.records.some(r=>r.kind==='webgl2'&&r.realWebGL2&&!r.lost&&r.draws>0&&/WebGL 2/i.test(r.version)),'real WebGL2 proof missing');
   assert(!proof.records.some(r=>r.kind==='2d'||r.kind==='webgl'),'wrong renderer');
   const shot=await canvas.screenshot({timeout:8000});
   const pixels=pngPixels(shot);
   assert(pixels.quantizedColors>8&&pixels.opaqueFraction>.95,'blank/undrawn canvas');
   if(output)fs.writeFileSync(path.join(output,spec.name+'-360x800.png'),shot);
   const controls=await inputQA(page,context,spec);
   const mission=spec.name==='senal27'?await signalMission(page,spec):await fnMission(page,spec);
   const end=await readState(page,spec);
   if(spec.name==='ruta-fn')assert(end.glError===0||end.glError==null,'GL error state');
   result={webgl:proof,pixels,screenshotSha256:crypto.createHash('sha256').update(shot).digest('hex'),controls,mission};
  }
  assert.deepEqual(failed,[],'page errors');
  // The synthetic unavailable test may deliberately log a caught WebGL error.
  if(denyWebGL)assert(consoleErrors.every(t=>/webgl|graphics/i.test(t)),'unexpected console error in fallback');
  else assert.deepEqual(consoleErrors,[],'console errors');
  assert.deepEqual(httpErrors,[],'HTTP errors');assert.deepEqual(external,[],'unexpected network/asset');
  return {...result,viewport,served,consoleErrors,pageErrors:failed,externalRequests:external};
 }finally{await context.close()}
}
async function main(){
 const args=process.argv.slice(2),only=args[0]==='signal'||args[0]==='fn'?args.shift():null;
 if(args.length>2)throw Error('Usage: node mobile-qa.cjs [signal|fn] [signal-root or fn-root] [fn-root]');
 if(only&&args[0])specs[only].root=path.resolve(args[0]);
 if(!only&&args[0])specs.signal.root=path.resolve(args[0]);
 if(!only&&args[1])specs.fn.root=path.resolve(args[1]);
 const configs=only?[specs[only]]:Object.values(specs);
 for(const s of configs)if(!fs.existsSync(path.join(s.root,'index.html')))throw Error('candidate not materialized: '+s.root);
 const {chromium}=require('playwright');
 const browserPath=process.env.CHROMIUM_PATH||chromium.executablePath();
 if(!fs.existsSync(browserPath))throw Error('Chromium executable unavailable; no installation attempted');
 const argsBrowser=['--disable-dev-shm-usage','--disable-background-networking','--disable-component-update','--no-first-run'];
 // Explicit option labels software GL in report; never masquerade as real mobile hardware.
 if(process.env.IA32_SWIFTSHADER==='1')argsBrowser.push('--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader');
 const browser=await chromium.launch({executablePath:browserPath,headless:true,args:argsBrowser});
 const out=path.resolve(__dirname,'artifacts');fs.mkdirSync(out,{recursive:true});
 const report={softwareGLRequested:process.env.IA32_SWIFTSHADER==='1',cases:{}};
 try{
  for(const s of configs){
   report.cases[s.name]={};
   report.cases[s.name].actual=await browserCase(browser,s,out,false);
   report.cases[s.name].unavailable=await browserCase(browser,s,null,true);
   console.log(s.name,'PASS actual Chromium WebGL2 + controls/mission + explicit unavailable');
  }
 }finally{await browser.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2))}
}
module.exports={localFile,pngPixels,installProbe,specs};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
