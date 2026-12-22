import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const source=await readFile(new URL('./index.html',import.meta.url),'utf8');
const corrupt=source.replace(/(const payload=')([A-Za-z0-9+/])/,(_,p,v)=>p+(v==='A'?'B':'A'));
assert.notEqual(source,corrupt);
const server=createServer((req,res)=>{
 if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return;}
 if(req.url==='/'||req.url==='/damaged'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(req.url==='/'?source:corrupt);return}
 res.writeHead(404);res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,acceptDownloads:true});
 const page=await context.newPage();const external=[],errors=[];
 page.on('request',r=>{if(!r.url().startsWith(origin)&&!r.url().startsWith('blob:'))external.push(r.url());});
 page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(origin);
 const button=page.locator('#download-apk');
 await button.waitFor();
 await page.waitForFunction(()=>document.querySelector('#download-apk').getAttribute('aria-disabled')==='false');
 const promise=page.waitForEvent('download');
 await button.click();
 const dl=await promise;
 assert.equal(dl.suggestedFilename(),'IA32-Android-0.4-debug.apk');
 const bytes=await readFile(await dl.path());
 assert.equal(bytes.length,25190);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'9b09dc5724635af6da308de7e8d42aa8369f3b2db724fe8ef555fc41514be3f3');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.goto(origin+'/damaged');
 await page.waitForFunction(()=>document.querySelector('#download-status').textContent.includes('No se pudo verificar'));
 assert.equal(await page.locator('#download-apk').getAttribute('href'),null);
 assert.equal(await page.locator('#download-apk').getAttribute('aria-disabled'),'true');
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 console.log('Chromium mobile: explicit download exact SHA, corrupt blocked, no network external, no page error, no overflow');
 await context.close();
}finally{await browser.close();await new Promise(r=>server.close(r))}
