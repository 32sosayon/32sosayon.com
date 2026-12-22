import {readFileSync} from 'node:fs';
function extract(name){const html=readFileSync(new URL(name,import.meta.url),'utf8');const a=html.indexOf('  const verModelo='),b=html.indexOf('  const listen=',a);if(a<0||b<=a)throw Error('Missing viewer code');return html.slice(a,b);}
const patch=extract('index.html'),oldCode=extract('../artistas-27-timeout-local/base.html');
const tests=await (async()=>{
function fixture(code){
 let click,view; let timerCounter=0,clock=0;
 const pending=[],timers=new Map();
 const button={disabled:false,addEventListener(_e,fn){click=fn}},status={textContent:''};
 const host={replaceChildren(x){view=x}};
 const doc={querySelector(k){return {'#ver-coleccionable':button,'#estado-coleccionable':status,'.visor3d':host}[k]},createElement(){const handlers=new Map();return {setAttribute(){},addEventListener(k,f){handlers.set(k,f)},emit(k){handlers.get(k)?.()}}}};
 new Function('document','fakeImport','setTimeout','clearTimeout','performance',code.replace(/await import\([^)]*\)/,'await fakeImport()'))(doc,()=>new Promise((ok,reject)=>pending.push({ok,reject})),fn=>{const k=++timerCounter;timers.set(k,fn);return k},k=>timers.delete(k),{now:()=>clock});
 return {button,status,pending,advance:n=>{clock+=n},timers,click:()=>click(),view:()=>view,timeout(){const cb=timers.values().next().value;if(!cb)throw Error('missing deadline');cb()}};
}
const assert=(v,name)=>{if(!v)throw Error(name)};
const tests=[];
const run=async(name,fn)=>{await fn();tests.push(name)};
await run('hung module times out; late completion cannot mount',async()=>{const f=fixture(patch),p=f.click();f.timeout();assert(!f.button.disabled,'no retry');f.pending[0].ok();await p;assert(!f.view(),'stale import mounted')});
await run('hung GLB removed; ignores stale load and succeeds on retry',async()=>{const f=fixture(patch);const p=f.click();f.pending[0].ok();await p;const old=f.view();f.timeout();assert(!f.view()&&!f.button.disabled,'no cleanup');const p2=f.click();f.pending[1].ok();await p2;old.emit('load');assert(f.status.textContent.includes('Cargando'),'stale status');f.view().emit('load');assert(f.status.textContent.includes('Arrastra')&&!f.timers.size,'not settled')});
await run('import rejection clears deadline and allows retry',async()=>{const f=fixture(patch),p=f.click();f.pending[0].reject(Error());await p;assert(!f.button.disabled&&!f.timers.size,'not settled')});
await run('Model error frees old viewer and allows retry',async()=>{const f=fixture(patch),p=f.click();f.pending[0].ok();await p;f.view().emit('error');assert(!f.button.disabled&&!f.view()&&!f.timers.size,'not settled')});
await run('rapid duplicate click opens one load',async()=>{const f=fixture(patch),p=f.click();await f.click();assert(f.pending.length===1,'duplicate');f.pending[0].ok();await p;});
await run('prior candidate has no timeout on pending import',async()=>{const f=fixture(oldCode);f.click();assert(f.button.disabled&&!f.timers.size,'baseline changed');});
await run('phase telemetry uses local monotonic clock',async()=>{
 const f=fixture(patch),p=f.click();f.advance(40);f.pending[0].ok();await p;f.advance(20);f.view().emit('load');
 assert(f.status.textContent.includes('Intento: 60 ms.')&&f.status.textContent.includes('Visor: 40 ms; modelo: 20 ms.'),'invalid telemetry');
});
await run('asset budget is verified against existing owned GLB',async()=>{
 const b=readFileSync(new URL('../artistas-preview/27gunssosa/Coleccionable-32.glb',import.meta.url));
 const g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
 const count=g.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+g.accessors[p.indices??p.attributes.POSITION].count,0);
 assert(count/3===1936&&Math.round(b.length/1024)===138&&!g.images?.length,'asset stats mismatch');
 assert(patch.includes("'shadow-intensity':'0'")&&!patch.includes('auto-rotate'),'unexpected render policy');
});
return tests;
})();for(const name of tests)console.log("OK "+name);
