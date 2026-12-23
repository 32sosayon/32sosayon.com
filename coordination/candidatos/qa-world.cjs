'use strict';
// QA-only local served copies. The candidate artifacts remain identical and untouched.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=process.argv[2]||'/tmp/classicqa',art=process.argv[3]||'/tmp/classic-artifact';
const base=process.argv[4]||'http://127.0.0.1:8957';
const a='  R.render(e ? esp.S : S, e ? esp.cam : cam);';
const b='  pase(mF, null);';
for(const id of ['32','27','509']){
 const file=path.join(root,id,'juego','juego-clasico.js');
 const original=fs.readFileSync(file,'utf8');
 assert.equal(original.split(a).length,2,'main render anchor');
 assert.equal(original.split(b).length,2,'final pass anchor');
 fs.writeFileSync(file,original.replace(a,a+`
  window.__m32worldQA={triangles:R.info.render.triangles,calls:R.info.render.calls,space:e,webgl2:R.capabilities.isWebGL2,mode:modo,frame:(window.__m32worldQA?.frame||0)+1};
 `).replace(b,b+`
  if(window.__m32sampleQA){const gl=R.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,c=new Uint8Array(4),sample=[];
  for(let y=1;y<=8;y++)for(let x=1;x<=8;x++){gl.readPixels(Math.floor(x*w/9),Math.floor(y*h/9),1,1,gl.RGBA,gl.UNSIGNED_BYTE,c);sample.push(...c.slice(0,3));}
  window.__m32pixelQA={colors:new Set(Array.from({length:64},(_,i)=>sample.slice(i*3,i*3+3).join(','))).size,range:Math.max(...sample)-Math.min(...sample),width:w,height:h};
  window.__m32sampleQA=false;}
 `));
}
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const id of ['32','27','509']){
  const page=await browser.newPage({viewport:{width:960,height:540},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|program.*link|WebGL/i.test(m.text()))errors.push(m.text().slice(0,300));});
  await page.goto(base+'/'+id+'/juego/clasico3d.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.listo===1,{},{timeout:60000});
  await page.waitForFunction(()=>window.estado().modo==='intro'&&window.__m32worldQA?.triangles>100&&window.__m32worldQA.calls>3&&!window.__m32worldQA.space,{},{timeout:30000});
  const intro=await page.evaluate(()=>window.__m32worldQA);
  assert(intro.webgl2,'WebGL2 context');
  const entry=page.locator('#lug button:not(#portada-pausa32)').first();
  assert(await entry.isVisible(),'selection visible');assert(await entry.isEnabled(),'selection enabled');
  await entry.click();
  await page.waitForFunction(()=>window.estado().modo==='juego',{},{timeout:30000});
  const pos=()=>page.evaluate(()=>({player:window.J.pos.toArray(),car:window.C.pos.toArray(),auto:!!window.J.enAuto}));
  const old=await pos();
  let dest=old,delta=0;
  for(const key of ['w','s','a','d']){
   await page.keyboard.down(key);await page.waitForTimeout(1300);await page.keyboard.up(key);
   dest=await pos();
   const x=old.auto?old.car:old.player,y=old.auto?dest.car:dest.player;
   delta=Math.hypot(y[0]-x[0],y[2]-x[2]);if(delta>.08)break;
  }
  assert(delta>.08,'actual keyboard movement');
  await page.evaluate(()=>{window.__m32pixelQA=null;window.__m32sampleQA=true});
  await page.waitForFunction(()=>!!window.__m32pixelQA,{},{timeout:15000});
  const result=await page.evaluate(()=>({world:window.__m32worldQA,framebuffer:window.__m32pixelQA,game:window.estado(),artist:window.CFG.num}));
  assert.equal(result.world.mode,'juego');assert(!result.world.space);assert(result.world.triangles>100);assert(result.world.calls>3);
  assert(result.framebuffer.colors>8&&result.framebuffer.range>20,'nonuniform actual framebuffer');assert.deepEqual(errors,[]);
  await page.locator('canvas').first().screenshot({path:path.join(art,id,'world-gameplay.png'),timeout:30000,animations:'disabled'});
  fs.writeFileSync(path.join(art,id,'world-qa.json'),JSON.stringify({id,intro,result,delta,errors,physicalPS4:false},null,2));
  console.log('3D WORLD PASS',id,JSON.stringify({intro,result,delta,errors,physicalPS4:false}));
  await page.close();
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
