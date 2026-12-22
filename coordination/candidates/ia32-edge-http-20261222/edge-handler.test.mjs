import {test} from "node:test";
import assert from "node:assert/strict";
const OP="00000000-0000-4000-8000-000000000001",WORK="00000000-0000-4000-8000-000000000002",OTHER="00000000-0000-4000-8000-000000000003",TOKEN="00000000-0000-4000-8000-000000000005";
const issuer="https://fixture.example/auth/v1",origin="https://owner.example", now=1700000000000;
function fixture(overrides={}) {
 const log=[];
 const identity=(actor)=>({user:{id:actor,is_anonymous:false},claims:{sub:actor,iss:issuer,aud:"authenticated",role:"authenticated",exp:1700000010}});
 const auth={verify:async(token)=>{
   if(token==="good.op.jwt")return identity(OP);
   if(token==="good.worker.jwt")return identity(WORK);
   if(token==="good.other.jwt")return identity(OTHER);
   if(token==="expired.op.jwt"){let x=identity(OP);x.claims.exp=1700000000;return x;}
   if(token==="wrong.issuer.jwt"){let x=identity(OP);x.claims.iss="https://evil.example";return x;}
   if(token==="wrong.aud.jwt"){let x=identity(OP);x.claims.aud="other";return x;}
   if(token==="wrong.role.jwt"){let x=identity(OP);x.claims.role="service_role";return x;}
   if(token==="mismatch.sub.jwt"){let x=identity(OP);x.claims.sub=WORK;return x;}
   if(token==="anonymous.op.jwt"){let x=identity(OP);x.user.is_anonymous=true;return x;}
   throw new Error("private auth service detail");
 }};
 const operator={submit:async(...a)=>{log.push(["submit",...a]);return "queued";},state:async(...a)=>{log.push(["state",...a]);return "queued";}};
 const worker={claim:async(...a)=>{log.push(["claim",...a]);return {id:"fixture0001",task:"verify_assets",token:TOKEN,expires_at:"2026-12-22T12:01:30.000Z",private:"never return"};},finish:async(...a)=>{log.push(["finish",...a]);return "completed";},pulse:async(...a)=>{log.push(["pulse",...a]);return "ok";}};
 const config={auth,operator,worker,operators:[OP],workers:[WORK],expectedIssuer:issuer,allowedOrigins:[origin],basePath:"/queue",now:()=>now,...overrides};
 return {log,handler:createHandler(config),config};
}
function req(path,body="{}",token="good.op.jwt", init={}) {
 const headers=new Headers({"content-type":"application/json",...(token===null?{}:{authorization:"Bearer "+token}),...(init.headers??{})});
 const method=init.method??"POST";
 return new Request("https://fixture.example/queue"+path,{...init,method,headers,...(["GET","HEAD","OPTIONS"].includes(method)?{}:{body})});
}
async function reject(path,body,token,status, init={}) {
 const f=fixture();const r=await f.handler(req(path,body,token,init));assert.equal(r.status,status);assert.equal(f.log.length,0);
 return r;
}
test("submit and state use verified operator identity only",async()=>{const f=fixture();assert.equal((await f.handler(req("/submit",'{"id":"fixture0001","task":"verify_assets"}'))).status,200);await f.handler(req("/state",'{"id":"fixture0001"}'));assert.deepEqual(f.log,[["submit",OP,"fixture0001","verify_assets"],["state",OP,"fixture0001"]]);});
test("worker claims and strips private DB fields",async()=>{const f=fixture();let r=await f.handler(req("/claim","{}","good.worker.jwt"));assert.equal(r.status,200);assert.deepEqual(Object.keys(await r.json()),["id","task","token","expires_at"]);assert.deepEqual(f.log,[["claim",WORK]]);});
test("finish and pulse fixed parameters",async()=>{const f=fixture();let r=await f.handler(req("/finish",JSON.stringify({id:"fixture0001",token:TOKEN,ok:true}),"good.worker.jwt"));assert.equal(r.status,200);r=await f.handler(req("/pulse",'{"state":"ready"}',"good.worker.jwt"));assert.equal(r.status,200);assert.deepEqual(f.log,[["finish",WORK,"fixture0001",TOKEN,true],["pulse",WORK,"ready"]]);});
for(const tok of [null,"malformed","bad.sig.jwt","expired.op.jwt","wrong.issuer.jwt","wrong.aud.jwt","wrong.role.jwt","mismatch.sub.jwt","anonymous.op.jwt"])test("reject auth "+tok,()=>reject("/state",'{"id":"fixture0001"}',tok,401));
test("no raw authentication error",async()=>{const r=await reject("/state",'{"id":"fixture0001"}',"bad.sig.jwt",401);assert.deepEqual(await r.json(),{error:"unauthorized"});});
test("valid outsider forbidden",()=>reject("/state",'{"id":"fixture0001"}',"good.other.jwt",403));
test("operator cannot claim",()=>reject("/claim","{}","good.op.jwt",403));
test("worker cannot submit",()=>reject("/submit",'{"id":"fixture0001","task":"verify_assets"}',"good.worker.jwt",403));
for(const body of ['{"id":"fixture0001","task":"execute_command"}','{"id":"fixture0001","task":"verify_assets","actor":"bad"}','{"id":"fixture0001","task":"verify_assets","role":"worker"}','{"id":"fixture0001","task":"verify_assets","task":"verify_assets"}','{"id":"fixture0001","task":"verify_assets","\\u0074ask":"verify_assets"}','{"id":"fixture0001","task":{"x":"a"}}','{"id":"fixture0001","task":"verify_assets",}','{"id":"x","task":"verify_assets"}'])test("reject strict payload "+body,()=>reject("/submit",body,"good.op.jwt",400));
test("bad lease token and wrong ok type",async()=>{await reject("/finish",'{"id":"fixture0001","token":"fake","ok":true}',"good.worker.jwt",400);await reject("/finish",JSON.stringify({id:"fixture0001",token:TOKEN,ok:"true"}),"good.worker.jwt",400);});
test("unknown route/method/query",async()=>{await reject("/unknown","{}","good.op.jwt",404);await reject("/state?x=1","{}","good.op.jwt",404);await reject("/state","{}","good.op.jwt",405,{method:"GET"});});
test("reject foreign origin",()=>reject("/state",'{"id":"fixture0001"}',"good.op.jwt",403,{headers:{origin:"https://evil.example"}}));
test("private CORS preflight",async()=>{const f=fixture();const r=await f.handler(req("/state","{}",null,{method:"OPTIONS",headers:{origin,"access-control-request-method":"POST","access-control-request-headers":"authorization, content-type"}}));assert.equal(r.status,204);assert.equal(r.headers.get("access-control-allow-origin"),origin);assert.equal(f.log.length,0);});
test("oversized by header, streaming and lying length",async()=>{await reject("/state"," ".repeat(4097),"good.op.jwt",413);await reject("/state","{}","good.op.jwt",413,{headers:{"content-length":"4097"}});await reject("/state"," ".repeat(4097),"good.op.jwt",413,{headers:{"content-length":"2"}});await reject("/state",'{"id":"fixture0001"}',"good.op.jwt",400,{headers:{"content-length":"2"}});});
test("actual malformed UTF8/media type",async()=>{await reject("/state",new Uint8Array([0xff]),"good.op.jwt",400);await reject("/state","{}","good.op.jwt",415,{headers:{"content-type":"text/plain"}});});
test("config fails closed",()=>{assert.throws(()=>fixture({operators:[]}));assert.throws(()=>fixture({operators:[WORK]}));assert.throws(()=>fixture({worker:null}));assert.throws(()=>fixture({expectedIssuer:"http://bad"}));assert.throws(()=>fixture({allowedOrigins:["*"]}));const f=fixture();assert.throws(()=>createHandler({...f.config,operator:f.config.worker,worker:f.config.worker}));});
test("DB errors sanitized",async()=>{const f=fixture({operator:{submit:async()=>{throw new Error("postgres://user:SECRET");},state:async()=>{throw new Error("SECRET");}}});const r=await f.handler(req("/state",'{"id":"fixture0001"}'));assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:"unavailable"});});
test("DB quota and conflict mapped",async()=>{const f=fixture({operator:{submit:async()=>"conflict",state:async()=>"rate_limited"}});assert.equal((await f.handler(req("/state",'{"id":"fixture0001"}'))).status,429);assert.equal((await f.handler(req("/submit",'{"id":"fixture0001","task":"verify_assets"}'))).status,409);});
test("claim quota/empty",async()=>{for(const [result,status] of [["rate_limited",429],[null,204],[{id:"fixture0001",task:"execute",token:TOKEN,expires_at:new Date().toISOString()},503]]){const f=fixture({worker:{claim:async()=>result,finish:async()=>"completed",pulse:async()=>"ok"}});assert.equal((await f.handler(req("/claim","{}","good.worker.jwt"))).status,status);}});
