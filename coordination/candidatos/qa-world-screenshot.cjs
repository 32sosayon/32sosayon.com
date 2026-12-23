'use strict';
// QA-only local served copies. The candidate artifacts remain identical and untouched.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=process.argv[2]||'/tmp/classicqa',art=process.argv[3]||'/tmp/classic-artifact';
const base=process.argv[4]||'http://127.0.0.1:8957';
const a='  R.render(e ? esp.S : S, e ? esp.cam : cam);';
for(const id of ['32','27','509']){
 const file=path.join(root,id,'juego','juego-clasico.js');
 const original=fs.readFileSync(file,'utf8');
 assert.equal(original.split(a).length,2,'main render anchor');
 fs.writeFileSync(file,original.replace(a,a+`
  window.__m32worldQA={triangles:R.info.render.triangles,calls:R.info.render.calls,space:e,webgl2:R.capabilities.isWebGL2,mode:modo,frame:(window.__m32worldQA?.frame||0)+1};
 `));
}
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const id of ['32','27','509']){
  const page=await browser.newPage({viewport:{width:960,height:540},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(id,'pageerror',e.message)});page.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|program.*link|WebGL/i.test(m.text()))errors.push(m.text().slice(0,300));});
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
  const result=await page.evaluate(()=>({world:window.__m32worldQA,game:window.estado(),artist:window.CFG.num}));
  assert.equal(result.world.mode,'juego');assert(!result.world.space);assert(result.world.triangles>100);assert(result.world.calls>3);
  console.log('3D WORLD BEFORE SCREENSHOT',id,JSON.stringify({intro,result,delta,errors}));
  // Browser screenshot of actually presented canvas; no synchronous WebGL readback.
  const png=await page.locator('canvas').first().screenshot({path:path.join(art,id,'world-gameplay.png'),timeout:45000,animations:'disabled'});
  result.framebuffer=await page.evaluate(async data=>{
    const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
    const c=document.createElement('canvas');c.width=c.height=16;const ctx=c.getContext('2d');
    ctx.drawImage(img,0,0,16,16);const pixels=ctx.getImageData(0,0,16,16).data;
    const colors=new Set(),rgb=[];
    for(let i=0;i<pixels.length;i+=4){const p=Array.from(pixels.slice(i,i+3));colors.add(p.join(','));rgb.push(...p);}
    return {source:'canvas screenshot',colors:colors.size,range:Math.max(...rgb)-Math.min(...rgb),width:img.width,height:img.height};
  },png.toString('base64'));
  assert(result.framebuffer.colors>8&&result.framebuffer.range>20,'nonuniform actual canvas screenshot');assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(art,id,'world-qa.json'),JSON.stringify({id,intro,result,delta,errors,physicalPS4:false},null,2));
  console.log('3D WORLD PASS',id,JSON.stringify({intro,result,delta,errors,physicalPS4:false}));
  await page.close();
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
