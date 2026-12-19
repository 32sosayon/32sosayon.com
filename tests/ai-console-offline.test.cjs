const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','src','ai-console.js'),'utf8').split('const root = buildUI();')[0];
async function check(auto){
  let changes=0; const messages={append(){}};
  const button={textContent:'Piloto ON',click(){changes++;this.textContent='Piloto OFF';}};
  const sandbox={ localStorage:{getItem(k){return k==='32ai_auto_apply_v1'&&!auto?'0':null}}, fetch:async()=>{throw Error('offline')},
    document:{getElementById(id){return id==='autopilot-btn'?button:null},createElement(){return {append(){}}}} };
  vm.createContext(sandbox);vm.runInContext(src,sandbox);
  const root={classList:{remove(){}}};
  await sandbox.handlePrompt('desactiva el piloto', messages, root);
  assert.equal(changes,auto?1:0);assert.equal(sandbox.localFallback('piloto desactiva')[0].value,false);
  assert.equal(sandbox.localFallback('activa el piloto')[0].value,true);
  assert.equal(sandbox.localFallback('no activa el piloto').length,0);
  assert.equal(sandbox.localFallback('piloto: activa o desactiva').length,0);
}
Promise.all([check(false),check(true)]).catch(e=>{console.error(e); process.exitCode=1});
