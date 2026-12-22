import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localWorkspace,localKey,parseBackup,backupSchema} from '../app/src/main/assets/ui.mjs';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
function source(){const w=localWorkspace();w.addMessage('primer mensaje');w.addTask('encargo');w.archive(1);return w}
test('portable backup only notes and drafts, no state or IDs',()=>{
 const w=source();const raw=w.exportBackup();
 assert.deepEqual(parseBackup(raw),{schema:backupSchema,chat:['primer mensaje'],tasks:[{text:'encargo',archived:true}]});
 assert.equal(Object.keys(JSON.parse(raw)).sort().join(','),'chat,schema,tasks');
});
test('preview does not mutate data, confirmation additive with new IDs',()=>{
 const w=localWorkspace();w.addMessage('previo');w.addTask('previo');
 const before=w.snapshot();const p=w.previewRestore(source().exportBackup());
 assert.deepEqual(w.snapshot().chat,before.chat);assert.deepEqual(w.snapshot().tasks,before.tasks);
 assert.deepEqual(p.messages,['primer mensaje']);assert.deepEqual(p.drafts,[{text:'encargo',archived:true}]);
 p.messages[0]='alteración';p.drafts[0].text='alteración';
 assert.equal(w.confirmRestore(),true);
 const after=w.snapshot();assert.deepEqual(after.chat,['previo','primer mensaje']);
 assert.deepEqual(after.tasks,[{id:1,text:'previo',archived:false},{id:2,text:'encargo',archived:true}]);
 assert.equal(after.enabled,false);assert.equal(w.confirmRestore(),false);
});
test('repeated restore idempotent by multiplicities, preserve repeat notes/drafts',()=>{
 const w=localWorkspace(),incoming=localWorkspace();
 w.addMessage('igual');w.addTask('igual');incoming.addMessage('igual');incoming.addMessage('igual');incoming.addTask('igual');incoming.addTask('igual');
 const p=w.previewRestore(incoming.exportBackup());assert.equal(p.skippedMessages,1);assert.equal(p.skippedDrafts,1);
 assert.equal(w.confirmRestore(),true);assert.equal(w.snapshot().chat.length,2);assert.equal(w.snapshot().tasks.length,2);
 const again=w.previewRestore(incoming.exportBackup());assert.equal(again.messages.length,0);assert.equal(again.drafts.length,0);
 assert.equal(w.confirmRestore(),true);assert.equal(w.snapshot().tasks.length,2);
});
test('same text archived/unarchived remains separate, existing never overwritten',()=>{
 const w=localWorkspace(),inbound=localWorkspace();w.addTask('encargo');inbound.addTask('encargo');inbound.archive(1);
 const p=w.previewRestore(inbound.exportBackup());assert.deepEqual(p.drafts,[{text:'encargo',archived:true}]);
 w.confirmRestore();assert.deepEqual(w.snapshot().tasks,[{id:1,text:'encargo',archived:false},{id:2,text:'encargo',archived:true}]);
});
test('cancel and stale preview do not modify workspace',()=>{
 const w=localWorkspace();w.previewRestore(source().exportBackup());w.cancelRestore();assert.equal(w.confirmRestore(),false);
 w.previewRestore(source().exportBackup());w.addTask('nuevo');assert.equal(w.confirmRestore(),false);
 assert.deepEqual(w.snapshot().chat,[]);assert.deepEqual(w.snapshot().tasks,[{id:1,text:'nuevo',archived:false}]);
});
test('rejected oversized or partly invalid backup leaves both collections unchanged',()=>{
 const w=localWorkspace();w.addTask('anterior');
 const raw=JSON.stringify({schema:backupSchema,chat:['válido'],tasks:[{text:'no',archived:'false'}]});
 assert.equal(w.previewRestore(raw),null);assert.equal(w.confirmRestore(),false);
 assert.equal(w.previewRestore('x'.repeat(131073)),null);
 assert.equal(w.previewRestore('汉'.repeat(50000)),null); // bytes > cap even if char count fits
 assert.deepEqual(w.snapshot().chat,[]);assert.equal(w.snapshot().tasks.length,1);
});
test('strict canonical schema: duplicate/extra keys, invalid types/controls',()=>{
 const canonical=source().exportBackup();
 const bad=[canonical+' ',canonical.replace('"schema":','"schema":"other","schema":'),
  JSON.stringify({...JSON.parse(canonical),enabled:true}), JSON.stringify({schema:backupSchema,chat:['hola\u001b'],tasks:[]}),
  JSON.stringify({schema:backupSchema,chat:['a'.repeat(601)],tasks:[]}),
  JSON.stringify({schema:backupSchema,chat:Array(17).fill('a'),tasks:[]}),
  JSON.stringify({schema:backupSchema,chat:['hola'],tasks:[{text:'pedido',archived:false,execute:true}]})];
 for(const raw of bad)assert.equal(parseBackup(raw),null,raw.slice(0,60));
});
test('all-or-nothing capacity preserves current records',()=>{
 const w=localWorkspace();for(let i=0;i<16;i++)w.addMessage('nota '+i);
 assert.equal(w.previewRestore(source().exportBackup()),null);assert.equal(w.confirmRestore(),false);
 assert.equal(w.snapshot().chat.length,16);assert.deepEqual(w.snapshot().tasks,[]);
});
test('persistent restore commits before changing memory; opt-in preserved',()=>{
 const s=store(),w=localWorkspace(s);w.enable(true);w.addMessage('anterior');
 const before=s.getItem(localKey);w.previewRestore(source().exportBackup());assert.equal(s.getItem(localKey),before);
 assert.equal(w.confirmRestore(),true);assert.deepEqual(localWorkspace(s).snapshot().chat,['anterior','primer mensaje']);
 assert.equal(localWorkspace(s).snapshot().tasks[0].archived,true);
 const other=localWorkspace(s);assert.equal(other.snapshot().enabled,true);
});
test('unpersisted backup session does not auto-enable storage',()=>{
 const s=store(),w=localWorkspace(s);w.previewRestore(source().exportBackup());w.confirmRestore();
 assert.equal(s.getItem(localKey),null);assert.equal(w.snapshot().enabled,false);
 assert.deepEqual(localWorkspace(s).snapshot().chat,[]);
});
test('persist write failure and intervening external mutation never overwrite existing storage',()=>{
 const s=store(),w=localWorkspace(s);w.enable(true);w.addMessage('primero');const raw=s.getItem(localKey);
 w.previewRestore(source().exportBackup());const set=s.setItem;s.setItem=()=>{throw Error('quota')};
 assert.equal(w.confirmRestore(),false);assert.equal(s.getItem(localKey),raw);assert.deepEqual(w.snapshot().chat,['primero']);
 s.setItem=set;w.previewRestore(source().exportBackup());s.setItem(localKey,'external-change');
 assert.equal(w.confirmRestore(),false);assert.equal(s.getItem(localKey),'external-change');
});
test('raw markup and unicode are data, never commands',()=>{
 const s=localWorkspace(),w=localWorkspace();s.addMessage('<img src=x onerror=x()> 💬');s.addTask('línea\u2028dos');
 assert.ok(w.previewRestore(s.exportBackup()));w.confirmRestore();
 assert.ok(w.snapshot().chat[0].startsWith('<img'));assert.equal(w.snapshot().tasks[0].text,'línea\u2028dos');
});
