import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
function fixture(file,failImport=false){
 const html=fs.readFileSync(new URL(file,import.meta.url),'utf8');
 const script=html.slice(html.indexOf('  const verModelo='),html.indexOf('  const listen='));
 assert.ok(script.includes("v.addEventListener('error'"));
 let handle,active;
 const button={disabled:false,addEventListener(_name,fn){handle=fn}};
 const status={textContent:''};
 const host={replaceChildren(x){active=x}};
 const nodes={ '#ver-coleccionable':button,'#estado-coleccionable':status,'.visor3d':host };
 const scope={document:{querySelector:k=>nodes[k],createElement:()=>{const handlers=new Map();return {setAttribute(){},addEventListener(k,f){handlers.set(k,f)},emit(k){handlers.get(k)?.()}}}}, mockImport:async()=>{if(failImport)throw Error('offline')}};
 vm.runInNewContext(script.replace(/await import\([^)]*\)/,'await mockImport()'),scope);
 return {button,status,click:()=>handle(),view:()=>active};
}
test('reproduces disabled button on old GLB error',async()=>{const f=fixture('./base.html');await f.click();f.view().emit('error');assert.equal(f.button.disabled,true);});
test('GLB error enables retry; next load succeeds',async()=>{const f=fixture('./index.html');await f.click();const old=f.view();assert.equal(f.button.disabled,true);old.emit('error');assert.equal(f.button.disabled,false);assert.match(f.status.textContent,/Reintenta/);await f.click();assert.notEqual(f.view(),old);old.emit('load');assert.match(f.status.textContent,/Cargando/);f.view().emit('load');assert.match(f.status.textContent,/Arrastra/);});
test('module error leaves download fallback and retry',async()=>{const f=fixture('./index.html',true);await f.click();assert.equal(f.button.disabled,false);assert.match(f.status.textContent,/descargar/);});
test('successful viewer stays mounted; stale events do not change result',async()=>{const f=fixture('./index.html');await f.click();f.view().emit('load');f.view().emit('error');assert.equal(f.button.disabled,true);assert.match(f.status.textContent,/Arrastra/);});
