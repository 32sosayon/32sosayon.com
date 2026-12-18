const assert=require('node:assert/strict');
const { chromium,devices }=require(process.env.PLAYWRIGHT_PATH||'playwright');
const { pathToFileURL }=require('node:url');
const path=require('node:path');
const get= require('node:util').promisify(require('node:child_process').execFile);
const live=process.env.PUBLICO;
const url=live?'https://32sosayon.com/jugar/fractura-nocturna32/':pathToFileURL(path.join(__dirname,'index.html')).href;
async function net(page){if(!live)return;await page.route('https://32sosayon.com/jugar/fractura-nocturna32/**',async r=>{const a=r.request().url();if(a!==url&&a!==url+'avenida.webp')return r.abort();try{const {stdout}=await get('curl',['-fsSL','--max-time','12',a],{encoding:'buffer',maxBuffer:1048576});await r.fulfill({body:stdout,contentType:a.endsWith('.webp')?'image/webp':'text/html;charset=utf-8'})}catch{await r.abort()}})}
(async()=>{const browser=await chromium.launch({args:['--no-sandbox'],executablePath:process.env.CHROMIUM_PATH});
try{
 const d=await browser.newPage({viewport:{width:1360,height:880}});const errors=[];
 d.on('pageerror',e=>errors.push(e.message));
 await net(d); await d.goto(url);
 await d.evaluate(async()=>{const p=new Image();p.src='./avenida.webp';await p.decode()});
 await d.screenshot({path:path.join(__dirname,'Fractura-32-escritorio.jpg'),type:'jpeg',quality:88});
 const p=await browser.newPage({...devices['Pixel 7'],reducedMotion:'reduce'});
 p.on('pageerror',e=>errors.push(e.message));
 await net(p); await p.goto(url); await p.clock.install();
 const text=id=>p.locator(id).innerText();
 const run=ms=>p.clock.runFor(ms);
 const tap=id=>p.locator(id).tap();
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await tap('#play');await run(500);await tap('#pause');assert.equal(await text('#pause'),'Seguir');await run(2600);assert.equal(await text('#cores'),'0/7');await tap('#pause');
 // The movement is driven by the same controls as a real touch session.
 const prepared=[0,1,0,-1,0,1,-1];
 let lane=0;
 await run(1400);assert.equal(await text('#cores'),'1/7');
 for(let i=1;i<prepared.length;i++){
  const target=prepared[i];
  while(lane!==target){const dir=Math.sign(target-lane);await tap(dir===1?'#right':'#left');lane+=dir}
  await run(1515);
  assert.equal(await text('#cores'),(i+1)+'/7');
  if(i===3)await p.screenshot({path:path.join(__dirname,'Fractura-32-Android.jpg'),type:'jpeg',quality:88});
 }
 await tap('#pulse');assert.equal(await text('#title'),'Portal abierto');assert.equal(await p.evaluate(()=>Number(localStorage.getItem('fractura32-normal'))>0),true);
 await p.reload();assert.equal(await p.evaluate(()=>Number(localStorage.getItem('fractura32-normal'))>0),true);
 await p.locator('#mode').selectOption('abyss');assert.equal(await text('#cores'),'0/10');
 assert.deepEqual(errors,[]);
 console.log('Pasan: arte cargado, móvil sin desbordamiento, pausa, controles táctiles, siete núcleos, portal, persistencia y Abismo.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
