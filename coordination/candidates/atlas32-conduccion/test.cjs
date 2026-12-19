const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
for(const [file,patched] of [['/mandos-hora48/atlas.html',false],['/atlas-mando-23/index.html',true]]) {
const ctx=await browser.newContext({...devices['Pixel 7 landscape'],viewport:{width:820,height:440}});
const p=await ctx.newPage(); p.on('pageerror',e=>console.log('pageerror',e.message));
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,330))});
await ctx.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:8767/')?route.continue():route.abort());
await p.goto('http://127.0.0.1:8767'+file,{waitUntil:'domcontentloaded'});
await p.locator('#offline32').click();
await p.waitForSelector('canvas[data-fase-auto]',{timeout:22000}).catch(async e=>{console.log((await p.locator('body').innerText()).slice(-1800));throw e;});
await p.keyboard.down('ArrowUp');
const b=await p.locator('#tactil [data-key="ArrowUp"]').boundingBox();assert(b);
const c=await ctx.newCDPSession(p),t={x:b.x+b.width/2,y:b.y+b.height/2,id:3};
await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[t]});
await p.waitForFunction(()=>document.querySelector('canvas[data-fase-auto]').dataset.faseAuto==='acelera');
await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
await p.waitForFunction(expected=>document.querySelector('canvas[data-fase-auto]').dataset.faseAuto===expected,patched?'acelera':'libre');
await p.keyboard.up('ArrowUp');
await p.waitForFunction(()=>document.querySelector('canvas[data-fase-auto]').dataset.faseAuto==='libre');
if(patched) {
const t2={...t,id:4,x:t.x+3};
await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[t]});
await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[t,t2]});
await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[t2]});
await p.waitForFunction(()=>document.querySelector('canvas[data-fase-auto]').dataset.faseAuto==='acelera');
await p.screenshot({path:'atlas-mando-23/Atlas32-Mando-Android.png',timeout:12000});
await c.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
await p.waitForFunction(()=>document.querySelector('canvas[data-fase-auto]').dataset.faseAuto==='libre');
}
console.log(patched?'PASS candidate mixed & multitouch':'REPRODUCED release interrupts keyboard');
await ctx.close();
}
const desktop=await browser.newContext({viewport:{width:860,height:520}});
const tab=await desktop.newPage();
await tab.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8767/')?r.continue():r.abort());
await tab.goto('http://127.0.0.1:8767/atlas-mando-23/index.html',{waitUntil:'domcontentloaded'});
await tab.locator('#offline32').click();
await tab.waitForSelector('canvas[data-fase-auto]',{timeout:25000});
await tab.keyboard.down('ArrowUp');
await tab.waitForFunction(()=>document.querySelector('canvas[data-fase-auto]').dataset.faseAuto==='acelera');
await tab.keyboard.up('ArrowUp');
await tab.waitForFunction(()=>document.querySelector('canvas[data-fase-auto]').dataset.faseAuto==='libre');
await desktop.close();
console.log('PASS candidate desktop keyboard');
} finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
