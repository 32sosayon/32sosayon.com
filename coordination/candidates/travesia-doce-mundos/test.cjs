const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=__dirname;
const src=fs.readFileSync(path.join(root,'candidate/travesia.js'),'utf8').split('const $=id')[0];
const model={};vm.runInNewContext(src+';this.ids=worldIds;this.p=partner',model);
for(const id of model.ids){
 const got=new Set();
 for(let slot=0;slot<11;slot++){
  const p=model.p(id,slot*3600000);
  assert.notEqual(p.id,id);assert.equal(model.p(p.id,slot*3600000).id,id);
  got.add(p.id);
 }
 assert.equal(got.size,11);
}
console.log('PASS 12 mundos: enlaces simétricos, todos emparejan con todos');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const ctx=await b.newContext({...devices['Pixel 7'],reducedMotion:'reduce'}), page=await ctx.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const rootURL='http://127.0.0.1:8769';
 const paths={
 '/jugar/travesia-pares32/':'candidate/index.html','/jugar/travesia-pares32/travesia.js':'candidate/travesia.js','/jugar/travesia-pares32/travesia.css':'candidate/travesia.css',
 '/jugar/fractura-nocturna32/':'base/fractura-nocturna32.html','/jugar/fractura-nocturna32/avenida.webp':'base/avenida.webp',
 '/jugar/bahia-viva32/':'base/bahia-viva32.html','/jugar/bahia-viva32/app.js':'base/bahia-app.js',
 '/jugar/bahia-viva32/asphalt.webp':'base/asphalt.webp','/jugar/bahia-viva32/facade.webp':'base/facade.webp','/jugar/bahia-viva32/terrain.webp':'base/terrain.webp',
 };
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url()),f=paths[u.pathname];if(!f||u.origin!==rootURL)return r.abort();await r.fulfill({path:path.join(root,f)});});
 await page.clock.install({time:new Date(3*3600000+100000)});
 await page.goto(rootURL+'/jugar/travesia-pares32/');
 await page.locator('[data-world=fractura]').waitFor();
 assert.equal(await page.locator('.ficha-par').count(),12);assert.equal(await page.locator('iframe').count(),0);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
 await page.locator('#preferir-mapa').check();
 await page.screenshot({path:path.join(root,'Travesia32-Doce-Mundos-Android.png')});
 await page.locator('[data-world=fractura]').tap();
 const f=page.frameLocator('iframe');
 await f.locator('#play').tap();
 await page.clock.runFor(1900);
 assert.equal(await f.locator('#cores').innerText(),'1/7');
 for(const [i,taps] of [['2/7',['#right']],['3/7',['#left']]]){
  for(const k of taps)await f.locator(k).tap();await page.clock.runFor(1515);
  assert.equal(await f.locator('#cores').innerText(),i);
 }
 await page.clock.runFor(500);
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('32.ecos.v1')||'{}').points===10);
 await page.locator('#eco-open').tap();
 await page.locator('#route-go').waitFor();
 assert.match(await page.locator('#route-go').innerText(),/Bahía Viva/);
 await page.screenshot({path:path.join(root,'Travesia32-Eco-Compartido-Android.png')});
 await page.locator('#route-go').tap();
 await page.waitForURL(/mundo=bahia/);
 assert.equal(await page.locator('iframe').count(),1);
 assert.match(await page.locator('iframe').getAttribute('src'),/modo=mapa/);
 await f.getByRole('button',{name:'Explorar con mapa 2D'}).tap();
 await page.clock.runFor(650);
 const box=await f.getByRole('button',{name:'Avanzar'}).boundingBox();
 const c=await ctx.newCDPSession(page);
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+20,y:box.y+20}]});
 let inZone=false;
 for(let step=0;step<30;step++){
  await page.clock.runFor(145);
  if((await f.locator('#distance').innerText()).includes('En la zona')){inZone=true;break;}
 }
 assert.ok(inZone,await f.locator('#distance').innerText());
 await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await f.getByRole('button',{name:'Registrar señal'}).tap();
 await f.getByText('Ruta completada',{exact:true}).waitFor({timeout:8000});
 await page.clock.runFor(1000);
 console.log('bahia',await f.locator('#goal').innerText(),await page.evaluate(()=>[localStorage.getItem('32.ecos.v1'),localStorage.getItem('32.travesia.rutas.v2'),Date.now()]));
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('32.ecos.v1')||'{}').points===38);
 await page.reload();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('32.ecos.v1')).points),38);
 assert.deepEqual(errors,[]);
 console.log('PASS Android emulado, juego real Fractura → Bahía → bono de 38 ecos persistente');
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
