const { chromium, devices } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const run=promisify(execFile);
const networkCache=new Map();
async function relay(url){
 if(!networkCache.has(url))networkCache.set(url,(async()=>{
  const {stdout}=await run('curl',['-fsSL','--max-time','12','-w','\n%{content_type}',url],{encoding:'buffer',maxBuffer:15*1024*1024});
  const separator=stdout.lastIndexOf(10);
  return {body:stdout.subarray(0,separator),contentType:stdout.subarray(separator+1).toString()||'application/octet-stream'};
 })());
 return networkCache.get(url);
}
const root='https://32sosayon.com/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const [name,profile] of [['Escritorio',{viewport:{width:1340,height:860}}],['Android',devices['Pixel 7']]]){
   const page=await browser.newPage({...profile,ignoreHTTPSErrors:true});
   const launches=[],errors=[];
   page.on('request',r=>{if(r.url().startsWith(root+'jugar/'))launches.push(r.url())});
   page.on('pageerror',e=>{if(e.stack?.includes('pulso-explorar')||e.message.includes('showModal'))errors.push(e.message)});
   if(!process.env.PUBLICO)await page.route(root,r=>r.fulfill({path:path.join(__dirname,'salida/index.html'),contentType:'text/html;charset=utf-8'}));
   if(!process.env.PUBLICO)await page.route(root+'jugar/estudio-reinos32/',r=>r.fulfill({path:path.join(__dirname,'salida/jugar/estudio-reinos32/index.html'),contentType:'text/html;charset=utf-8'}));
   if(process.env.PUBLICO)await page.route('https://32sosayon.com/**',async r=>{
    if(r.request().method()!=='GET')return r.abort();
    try{await r.fulfill(await relay(r.request().url()))}catch{await r.abort()}
   });
   await page.goto(root,{waitUntil:'domcontentloaded',timeout:22000});
   const menu=page.getByRole('button',{name:'Explorar 32'});
   await menu.click({timeout:8000});
   const dialog=page.getByRole('dialog',{name:'¿Adónde vamos?'});assert.equal(await dialog.isVisible(),true);
   assert.equal(await dialog.locator('a:visible').count(),8);
   assert.equal(await page.evaluate(()=>{const r=document.querySelector('#explorar32').getBoundingClientRect();return r.width<=innerWidth&&r.height<=innerHeight}),true);
   assert.deepEqual(launches,[],'Ningún juego se debe precargar al abrir portada o catálogo');
   const search=dialog.getByRole('searchbox');await search.fill('genesis');
   assert.equal(await dialog.locator('a:visible').count(),1);
   assert.equal(await dialog.getByRole('link').getAttribute('href'),'/jugar/genesis32/');
   await search.fill('zzznada');assert.equal(await dialog.getByRole('status').isVisible(),true);
   await search.clear();
   await page.screenshot({path:path.join(__dirname,'Portada-32-'+name+'.jpg'),type:'jpeg',quality:86,timeout:7000,animations:'disabled'});
   await dialog.getByRole('button',{name:'Cerrar'}).click();
   assert.equal(await dialog.isVisible(),false);assert.equal(await menu.evaluate(el=>el===document.activeElement),true);
   await menu.click();await dialog.getByRole('link',{name:'Estudio de Reinos',exact:false}).click();
   await page.getByRole('heading',{name:'Estudio de Reinos',exact:true}).waitFor({timeout:8000});
   assert.deepEqual(errors,[]);
   console.log(name+': catálogo, búsqueda, cierre con retorno de foco y navegación al Estudio; sin cargar juegos de entrada.');
   await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
