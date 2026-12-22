import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,webcrypto} from 'node:crypto';
import {resolveObjectURL} from 'node:buffer';
import vm from 'node:vm';
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const source=readFileSync(new URL('../ia32-apk04-delivery/IA32-Android-0.4-debug.apk',import.meta.url));
const sha='9b09dc5724635af6da308de7e8d42aa8369f3b2db724fe8ef555fc41514be3f3';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const payload=script.match(/const payload='([^']+)'/)[1];
const style=html.match(/<style>([\s\S]*?)<\/style>/)[1];
const turn=()=>new Promise(resolve=>setImmediate(resolve));

function fixture(js=script,crypto=webcrypto) {
 const attrs={'aria-disabled':'true'};
 let click=null,autoClicks=0,blobs=0;
 const button={tabIndex:-1,href:undefined,
  addEventListener(name,handler){assert.equal(name,'click');click=handler},
  click(){autoClicks++},
  setAttribute(k,v){attrs[k]=v},removeAttribute(k){if(k==='href')delete this.href;delete attrs[k]}};
 const status={textContent:'Comprobando'};
 const url={createObjectURL(blob){blobs++;return URL.createObjectURL(blob)}};
 vm.runInNewContext(js,{
  document:{getElementById:id=>id==='download-apk'?button:status},
  crypto,atob,Uint8Array,Blob,URL:url
 });
 return {button,status,attrs,click:()=>{let blocked=false;click({preventDefault(){blocked=true}});return blocked},
  bl:()=>blobs,auto:()=>autoClicks,dispose(){if(button.href)URL.revokeObjectURL(button.href)}};
}
test('embedded APK exactly equals source hash and size',()=>{
 assert.equal(hash(source),sha);assert.equal(source.length,25190);
 assert.deepEqual(Buffer.from(payload,'base64'),source);
});
test('CSP pins script and style; no network or private URLs',()=>{
 for(const [kind,part] of [['script',script],['style',style]]){
  assert.ok(html.includes(kind+'-src \'sha256-'+createHash('sha256').update(part).digest('base64')+'\''));
 }
 assert.match(html,/connect-src 'none'/);
 assert.doesNotMatch(script,/\bfetch\b|XMLHttpRequest|WebSocket|navigator\.sendBeacon|\.click\(/);
 assert.doesNotMatch(html,/drive\.google|sandbox:|\/workspace\//);
 assert.match(html,/href="\.\.\/"/);
 assert.match(html,/download="IA32-Android-0\.4-debug\.apk"/);
});
test('click before digest blocked; click after digest yields checked real blob',async()=>{
 let complete;
 const delayed={subtle:{digest:(type,bytes)=>new Promise(resolve=>{complete=()=>resolve(webcrypto.subtle.digest(type,bytes))})}};
 const f=fixture(script,delayed);
 try{
  assert.equal(f.click(),true);assert.equal(f.bl(),0);assert.equal(f.auto(),0);
  complete();
  for(let i=0;i<50&&!f.button.href;i++)await turn();
  assert.equal(f.attrs['aria-disabled'],'false');assert.equal(f.bl(),1);assert.equal(f.auto(),0);
  const blob=resolveObjectURL(f.button.href);assert.equal(blob.type,'application/vnd.android.package-archive');
  assert.equal(blob.size,25190);assert.equal(hash(Buffer.from(await blob.arrayBuffer())),sha);
  assert.equal(f.click(),false);assert.match(f.status.textContent,/solicitada/);
  assert.equal(f.auto(),0); // browser default link, not script-triggered click
 }finally{f.dispose()}
});
test('corrupted payload rejected without blob',async()=>{
 const bad=script.replace(payload,(payload[0]==='A'?'B':'A')+payload.slice(1));
 const f=fixture(bad);
 try{
  for(let i=0;i<50&&!f.status.textContent.includes('No se pudo');i++)await turn();
  assert.equal(f.button.href,undefined);assert.equal(f.attrs['aria-disabled'],'true');
  assert.equal(f.click(),true);assert.equal(f.bl(),0);
 }finally{f.dispose()}
});
test('missing verification API fail closed',()=>{
 const f=fixture(script,{});
 assert.equal(f.button.href,undefined);assert.equal(f.click(),true);assert.equal(f.bl(),0);
 assert.match(f.status.textContent,/No se pudo verificar/);
});
