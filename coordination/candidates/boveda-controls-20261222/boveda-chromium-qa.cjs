const {chromium}=require('playwright'), assert=require('node:assert/strict'), fs=require('node:fs');const paths=process.argv.slice(2);assert.equal(paths.length,4);
const [a,b,c,d]=paths.map(p=>fs.readFileSync(p,'utf8')),originals=[a,c],patches=[b,d];
const base='http://127.0.0.1:8765/boveda/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||chromium.executablePath(),headless:true,args:['--disable-dev-shm-usage','--disable-background-networking']});
 try{
  for(let i=0;i<2;i++)for(const [label,html] of [['original',originals[i]],['candidate',patches[i]]]){
   const ctx=await browser.newContext({viewport:{width:1024,height:768},hasTouch:true});
   try{
    const page=await ctx.newPage();const errors=[];page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',route=>route.request().url()===base?route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html}):route.abort());
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>1;});
    await page.goto(base);await page.locator('#view').waitFor();
    const cdp=await ctx.newCDPSession(page);
    const button=page.locator('[data-key="w"]');await button.scrollIntoViewIfNeeded();
    const bb=await button.boundingBox();assert(bb);
    const touch={x:Math.round(bb.x+bb.width/2),y:Math.round(bb.y+bb.height/2),id:0};
    const send=(type,points=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
    const state=()=>page.evaluate(()=>({z:st.z,x:st.x,held:keys.has('w'),artist:slug}));
    const frame=()=>page.evaluate(()=>{step(.05);render(100);return {x:st.x,z:st.z,held:keys.has('w')};});
    const start=await state();
    await page.keyboard.down('w');assert.equal((await state()).held,true);
    await send('touchStart',[touch]);assert.equal((await state()).held,true);await send('touchEnd',[]);
    const leftHeld=(await state()).held,advanced=await frame();
    if(label==='original'){
     assert.equal(leftHeld,false);assert.equal(advanced.z,start.z);await page.keyboard.up('w');console.log(start.artist,label,'reproduced: release touch stopped keyboard');
    } else {
     assert.equal(leftHeld,true);assert(advanced.z>start.z);await page.keyboard.up('w');assert.equal((await state()).held,false);
     const before=await state();await send('touchStart',[touch]);await page.keyboard.down('w');await page.keyboard.up('w');assert.equal((await state()).held,true);
     const moved=await frame();assert(moved.z>before.z);await send('touchEnd');assert.equal((await state()).held,false);
     await page.keyboard.down('w');await page.keyboard.down('ArrowUp');await page.keyboard.up('w');assert.equal((await state()).held,true);await page.keyboard.up('ArrowUp');assert.equal((await state()).held,false);
     await send('touchStart',[touch]);await send('touchCancel');assert.equal((await state()).held,false);
     await page.keyboard.down('w');await page.evaluate(()=>window.dispatchEvent(new Event('blur')));assert.equal((await state()).held,false);await page.keyboard.up('w');
     await page.keyboard.down('w');await page.locator('#home').click();const home=await state();assert.equal(home.z,-2);assert.equal(home.x,0);assert.equal(home.held,false);await page.keyboard.up('w');
     const pixel=await page.locator('#view').evaluate(cv=>{const c=cv.getContext('2d');const p=c.getImageData(0,0,1,1).data;return{canvas:cv.width+'x'+cv.height,rgba:[...p],opaque:p[3]===255};});assert(pixel.opaque);
     assert.equal(errors.length,0,errors.join('; '));
     await page.locator('#view').screenshot({path:start.artist+'-boveda-candidato.png'});
     console.log(start.artist,label,'passed real Chromium input and Canvas2D render',pixel);
    }
   }finally{await ctx.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});