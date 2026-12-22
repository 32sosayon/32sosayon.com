import {test} from "node:test";
import assert from "node:assert/strict";
const ref="abcdefghijklmnopqrst", url="https://"+ref+".supabase.co";
const op="postgresql://ia32_edge_operator."+ref+":synthetic-only@fixture.pooler.supabase.com:6543/postgres";
const worker="postgresql://ia32_edge_worker."+ref+":synthetic-only@fixture.pooler.supabase.com:6543/postgres";
const actor="00000000-0000-4000-8000-000000000001";
const env={IA32_PROJECT_REF:ref,IA32_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fixture",IA32_OP_DB_URL:op,IA32_WORKER_DB_URL:worker,IA32_ALLOWED_OPERATORS:JSON.stringify([actor]),IA32_ALLOWED_WORKERS:JSON.stringify(["00000000-0000-4000-8000-000000000002"])};
function config(extra={}){const e={...env,...extra};return readEdgeConfig(k=>e[k]);}
function mocked(opts={}){
 const calls=[],connections=[];
 const connect=(dsn,setting)=>{connections.push([dsn,setting]);return {unsafe:async(q,args)=>{calls.push([dsn,q,args]);return opts.answer?opts.answer(q,args):[{status:"queued"}];}}};
 const authClient={auth:{getUser:async(t)=>{calls.push(["getUser",t]);return opts.invalid?{error:true}:{data:{user:{id:actor}}};},getClaims:async(t)=>{calls.push(["getClaims",t]);return {data:{claims:{sub:actor}}};}}};
 return {...createAdapters(config(),connect,authClient),calls,connections};
}
test("valid config and server-only explicit role URIs",()=>{assert.equal(config().operatorDsn,op);assert.equal(config().workerDsn,worker);assert.equal(config().expectedIssuer,url+"/auth/v1");});
test("reject admin, role swap, invalid host/port and billing-like extra options",()=>{for(const bad of [op.replace("ia32_edge_operator","postgres"),worker,op.replace("fixture.pooler.supabase.com","evil.example"),op.replace("6543","5432"),op+"?sslmode=disable",op.replace(":synthetic-only","")])assert.throws(()=>config({IA32_OP_DB_URL:bad}));assert.throws(()=>config({IA32_SUPABASE_PUBLISHABLE_KEY:"sb_secret_fixture"}));assert.throws(()=>config({IA32_WORKER_DB_URL:undefined}));});
test("dedicated pools one connection, TLS verified, no prepares",()=>{const f=mocked();assert.equal(f.connections.length,2);for(const [,_cfg] of f.connections){assert.equal(_cfg.max,1);assert.equal(_cfg.prepare,false);assert.equal(_cfg.ssl.rejectUnauthorized,true);}assert.equal(f.connections[0][0],op);assert.equal(f.connections[1][0],worker);});
test("auth adapter calls getUser and signed getClaims; fail closed on error",async()=>{const f=mocked();const v=await f.auth.verify("fake.jwt.token");assert.equal(v.user.id,actor);assert.deepEqual(f.calls,[["getUser","fake.jwt.token"],["getClaims","fake.jwt.token"]]);const bad=mocked({invalid:true});assert.equal(await bad.auth.verify("bad.jwt.token"),null);assert.equal(bad.calls.length,1);});
test("fixed SQL and positional actor/user args",async()=>{const f=mocked();await f.operator.submit(actor,"x');--","verify_assets");await f.worker.finish(actor,"abc","token",true);assert.equal(f.calls[0][0],op);assert.equal(f.calls[1][0],worker);assert.match(f.calls[0][1],/\$1::uuid,\$2::text,\$3::text/);assert.ok(!f.calls[0][1].includes("x');--"));assert.equal(f.calls[0][2][1],"x');--");});
test("claim normalizes known fields and maps cap",async()=>{let f=mocked({answer:()=>[{id:"abc",task:"verify_assets",token:"token",expires_at:new Date(0),hidden:"no"}]});assert.deepEqual(await f.worker.claim(actor),{id:"abc",task:"verify_assets",token:"token",expires_at:"1970-01-01T00:00:00.000Z"});f=mocked({answer:()=>{throw Object.assign(Error("rate_limited"),{code:"P0001"});}});assert.equal(await f.worker.claim(actor),"rate_limited");});
test("simultaneous role use fails quickly rather than pipeline",async()=>{let resolve;const gate=new Promise(r=>{resolve=r;});const f=mocked({answer:()=>gate});const first=f.operator.state(actor,"abc");await assert.rejects(()=>f.operator.state(actor,"abc"));resolve([{status:"queued"}]);assert.equal(await first,"queued");assert.equal(await f.operator.state(actor,"abc"),"queued");});

test("raw DSN must not enable driver multihost or parser ambiguity",()=>{
 for(const host of ["evil.example,aws-0-sa-east-1.pooler.supabase.com","evil.example%2Caws-0-sa-east-1.pooler.supabase.com","foo@aws-0-sa-east-1.pooler.supabase.com"]){
  const dsn="postgresql://ia32_edge_operator."+ref+":synthetic@"+host+":6543/postgres";
  assert.throws(()=>validateDsn(dsn,ref,"ia32_edge_operator"));
 }
 assert.throws(()=>validateDsn(op.replace("synthetic-only","bad%ZZ"),ref,"ia32_edge_operator"));
 assert.equal(validateDsn(op.replace("synthetic-only","synthetic%40encoded"),ref,"ia32_edge_operator"),op.replace("synthetic-only","synthetic%40encoded"));
 assert.equal(validateDsn("postgresql://ia32_edge_operator:password@db."+ref+".supabase.co:5432/postgres",ref,"ia32_edge_operator").includes("db."),true);
 const f=mocked();assert.equal(f.connections[0][1].debug,false);
});
