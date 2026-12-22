import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from './worker.mjs';
const O='operator'.padEnd(40,'x'), A='agent'.padEnd(40,'x');
const task={task:'verify_assets'}, id='job_test1';
function fixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 const DB={prepare(q){return{bind(...args){return{first:async()=>sql.prepare(q).get(...args),run:async()=>sql.prepare(q).run(...args)}}}}};
 const env={DB,OPERATOR_TOKEN:O,AGENT_TOKEN:A};
 return {sql,env,call:(path,{method='GET',token=O,data,key,raw,mime='application/json'}={})=>worker.fetch(new Request('https://example.test'+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(key?{'Idempotency-Key':key}:{}),'Content-Type':mime},body:raw??(data?JSON.stringify(data):undefined)}),env)};
}
test('public health reveals minimal state',async()=>{const r=await worker.fetch(new Request('https://example.test/health'),{});assert.deepEqual(await r.json(),{ok:true});assert.equal(r.headers.get('cache-control'),'no-store');});
test('default denied with no credentials',async()=>assert.equal((await worker.fetch(new Request('https://example.test/jobs'),{})).status,503));
test('reject same role secrets',async()=>{const f=fixture();f.env.AGENT_TOKEN=O;assert.equal((await f.call('/agent/state')).status,503);});
test('invalid bearer rejected',async()=>assert.equal((await fixture().call('/agent/state',{token:'bad'})).status,401));
test('agent cannot submit',async()=>assert.equal((await fixture().call('/jobs',{method:'POST',token:A,data:task,key:id})).status,401));
test('operator cannot heartbeat',async()=>assert.equal((await fixture().call('/agent/heartbeat',{method:'POST',data:{state:'ready'}})).status,401));
test('valid submit and get',async()=>{const f=fixture();assert.equal((await f.call('/jobs',{method:'POST',data:task,key:id})).status,201);const job=await (await f.call('/jobs/'+id)).json();assert.deepEqual(Object.keys(job),['id','task','status','created']);assert.equal(job.status,'queued');});
test('same idempotency replay, one row',async()=>{const f=fixture();const send=()=>f.call('/jobs',{method:'POST',data:task,key:id});assert.equal((await send()).status,201);assert.equal((await send()).status,200);assert.equal(f.sql.prepare('SELECT count(*) n FROM jobs').get().n,1);});
test('idempotency key cannot change task',async()=>{const f=fixture();const send=data=>f.call('/jobs',{method:'POST',data,key:id});await send(task);assert.equal((await send({task:'check_project_health'})).status,409);});
test('invalid enum and added command rejected',async()=>{const f=fixture();assert.equal((await f.call('/jobs',{method:'POST',data:{task:'shell'},key:id})).status,400);assert.equal((await f.call('/jobs',{method:'POST',data:{...task,cmd:'echo'},key:id})).status,400);});
test('JSON malformed, spoofed MIME, and oversized stream rejected',async()=>{const f=fixture();const send=opts=>f.call('/jobs',{method:'POST',key:id,...opts});assert.equal((await send({raw:'{'})).status,400);assert.equal((await send({data:task,mime:'text/plain'})).status,415);assert.equal((await send({raw:' '.repeat(1025)})).status,413);});
test('missing heartbeat is offline; fresh and stale',async()=>{const f=fixture();const state=async()=>await (await f.call('/agent/state')).json();assert.deepEqual(await state(),{availability:'offline'});assert.equal((await f.call('/agent/heartbeat',{method:'POST',token:A,data:{state:'busy'}})).status,200);assert.deepEqual(await state(),{availability:'fresh',state:'busy'});f.sql.prepare('UPDATE heartbeat SET seen=?').run(Date.now()-121000);assert.deepEqual(await state(),{availability:'stale'});});
test('rate caps in D1 and resets by UTC day',async()=>{const f=fixture();const role='operator';const add=f.sql.prepare('INSERT INTO rate VALUES(?,?,250)');add.run(role,Math.floor(Date.now()/86400000));assert.equal((await f.call('/agent/state')).status,429);f.sql.exec('UPDATE rate SET day=day-1');assert.equal((await f.call('/agent/state')).status,200);});
test('queue bounded; replay works while full',async()=>{const f=fixture();const insert=f.sql.prepare("INSERT INTO jobs VALUES(?,'verify_assets','queued',1)");for(let i=0;i<1000;i++)insert.run('job_i'+String(i).padStart(4,'0'));assert.equal((await f.call('/jobs',{method:'POST',data:task,key:id})).status,429);assert.equal((await f.call('/jobs',{method:'POST',data:task,key:'job_i0000'})).status,200);});
test('no claim/execute endpoint',async()=>assert.equal((await fixture().call('/agent/claim',{method:'POST',data:{},token:A})).status,401));
