import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {deflateSync} from 'node:zlib';

const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const root=resolve(process.argv[2]??'../motor32-imagen-glb-local');
const assets=new Map([['/','index.html'],['/ui.css','ui.css'],['/ui.mjs','ui.mjs'],['/archivos.mjs','archivos.mjs']]);
const mime={html:'text/html',css:'text/css',mjs:'text/javascript'};
const server=createServer(async(r,s)=>{
 const path=assets.get(r.url);
 if(r.method!=='GET'||!path){s.writeHead(404).end();return;}
 try{s.writeHead(200,{'content-type':mime[path.split('.').at(-1)]}).end(await readFile(resolve(root,path)));}
 catch{s.end();}
});
const word=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b;};
function crc(b){let n=-1;for(const x of b){n^=x;for(let i=0;i<8;i++)n=(n>>>1)^(-(n&1)&0xedb88320);}return (~n)>>>0;}
function chunk(tag,payload){
 const v=Buffer.concat([Buffer.from(tag),payload]);return Buffer.concat([word(payload.length),v,word(crc(v))]);
}
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
 chunk('IHDR',Buffer.concat([word(1),word(1),Buffer.from([8,2,0,0,0])])),
 chunk('IDAT',deflateSync(Buffer.from([0,72,202,175]))),chunk('IEND',Buffer.alloc(0))]);
function glb(){
 const model={asset:{version:'2.0'},buffers:[{byteLength:36}],bufferViews:[{buffer:0,byteLength:36}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3'}],meshes:[{primitives:[{attributes:{POSITION:0}}]}]};
 const raw=Buffer.from(JSON.stringify(model)),js=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]);
 const v=Buffer.alloc(36);[0,0,0,1,0,0,0,1,0].forEach((x,i)=>v.writeFloatLE(x,i*4));
 const h=Buffer.alloc(20),b=Buffer.alloc(8);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(28+js.length+v.length,8);
 h.writeUInt32LE(js.length,12);h.write('JSON',16);b.writeUInt32LE(v.length);b.write('BIN\0',4);
 return Buffer.concat([h,js,b,v]);
}
const model=glb();
let browser;
try {
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,chromiumSandbox:false,args:['--disable-gpu','--disable-background-networking']});
 const ctx=await browser.newContext({viewport:{width:360,height:800},deviceScaleFactor:1,acceptDownloads:true,serviceWorkers:'block'});
 const off=[];await ctx.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===origin?route.continue():(off.push(u.origin),route.abort());});
 const page=await ctx.newPage();page.setDefaultTimeout(4700);page.setDefaultNavigationTimeout(4700);
 const errors=[];page.on('pageerror',ex=>errors.push(ex.message));
 async function textContains(selector,expected){await page.waitForFunction(([s,t])=>document.querySelector(s)?.textContent.includes(t),[selector,expected]);}
 async function visible(selector){await page.locator(selector).waitFor({state:'visible'});}
 async function choose(selector,name,mimeType,buffer){await page.locator(selector).setInputFiles({name,mimeType,buffer});}
 await page.goto(origin+'/');await textContains('#engine','Sin motor conectado');
 assert.ok(await page.locator('#motor').isDisabled());assert.ok(await page.locator('#save').isHidden());
 assert.equal(await page.evaluate(()=>({valid:innerWidth===360&&document.documentElement.scrollWidth<=360}).valid),true);
 await choose('#image','prueba.png','image/png',png);await visible('#photo');await textContains('#image-status','Referencia lista');
 assert.equal(await page.locator('#photo').evaluate(x=>x.naturalWidth),1);
 await choose('#image','grande.png','image/png',Buffer.alloc(10*1024*1024+1));await textContains('#image-status','supera 10 MB');
 assert.ok(await page.locator('#photo').isHidden());assert.ok(await page.locator('#save').isHidden());
 await choose('#glb','roto.glb','model/gltf-binary',model.subarray(0,-1));await textContains('#model-status','inválida');
 assert.ok(await page.locator('#preview').isHidden());
 await choose('#glb','propio.glb','model/gltf-binary',model);await visible('#preview');await textContains('#model-status','3 puntos mostrados');
 await page.locator('#right').click();await visible('#save');
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#save').click()]);
 assert.equal(download.suggestedFilename(),'modelo-local.glb');
 assert.deepEqual(await readFile(await download.path()),model);
 await page.locator('#glb').setInputFiles([]);assert.ok(await page.locator('#preview').isHidden());assert.ok(await page.locator('#save').isHidden());
 assert.ok(await page.locator('#motor').isDisabled());await textContains('#engine','Sin motor conectado');
 assert.deepEqual(off,[]);assert.deepEqual(errors,[]);
 console.log('Chromium: 360px, PNG y límites, GLB corrupto, giro, descarga idéntica, limpiar, motor offline y cero solicitudes externas.');
}finally{await browser?.close();server.close();}

