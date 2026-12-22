import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {test} from "node:test";
import worker, {Ia32AiGate, MODEL, DAILY_REQUEST_CAP, OUT_CAP} from "./worker.mjs";

const url = "https://ia32-workers-ai.internal/synthetic/run";
const synthetic = {version:1,scope:"public_synthetic",template:"sumar",a:17,b:28};
function request(body=synthetic, options={}) {
  return new Request(options.url ?? url, {method:options.method ?? "POST",
    headers:{"content-type":options.type ?? "application/json"},
    body:options.method==="GET" ? undefined :
      typeof body === "string" ? body : JSON.stringify(body)});
}
class Storage {
  #pending = Promise.resolve();
  #map = new Map();
  transaction(fn) {
    const p = this.#pending.then(async ()=>{
      const next = new Map(this.#map);
      const v = await fn({get:async k=>next.get(k),put:async(k,v)=>next.set(k,v),
                          delete:async k=>next.delete(k)});
      this.#map = next;
      return v;
    });
    this.#pending=p.catch(()=>{});
    return p;
  }
}
function fixture(run=async()=>({response:"45"}), vars={}, storage=new Storage()) {
  const calls = [], ids=[];
  const env = {
    IA32_AI_ENABLED:"1",IA32_ACCOUNT_CONTROL:"workers_free_verified",
    IA32_VERIFIED_UNTIL:String(Date.now()+10_000), AI:{run:async(...args)=>{
      calls.push(args); return await run(...args);
    }},...vars
  };
  const gate = new Ia32AiGate({storage}, env);
  env.IA32_GATE={idFromName:n=>{ids.push(n);return n;},get:()=>({fetch:req=>gate.fetch(req)})};
  return {fetch:(r=request())=>worker.fetch(r,env),calls,ids,env,storage};
}
test("wrangler disables global routes, API and telemetry by default", async()=>{
  const c=JSON.parse(await readFile(new URL("./wrangler.jsonc",import.meta.url),"utf8"));
  assert.equal(c.workers_dev,false); assert.equal(c.preview_urls,false);
  assert.deepEqual(c.routes,[]); assert.deepEqual(c.ai,{binding:"AI"});
  assert.equal(c.vars.IA32_AI_ENABLED,"0");
  assert.equal(c.observability.enabled,false);
  assert.deepEqual(c.migrations[0].new_sqlite_classes,["Ia32AiGate"]);
});
test("internal binding and independent answer", async()=>{
  const f=fixture();
  const r=await f.fetch();
  const o=await r.json();
  assert.equal(r.status,200);assert.equal(o.answer,45);assert.equal(o.status,"verified");
  assert.equal(o.evidence.actual_cost_usd,null);assert.equal(o.evidence.cost_meter,"not_verified");
  assert.match(o.evidence.proposal_sha256,/^[a-f0-9]{64}$/);
  assert.equal(r.headers.get("cache-control"),"no-store");
  assert.deepEqual(f.ids,["ia32-workers-ai-singleton-v1"]);
  assert.equal(f.calls[0][0],MODEL);
  assert.equal(f.calls[0][1].max_tokens,OUT_CAP);
  assert.equal(f.calls[0][1].stream,false);
  assert.deepEqual(Object.keys(f.calls[0][1]).sort(),["max_tokens","messages","stream","temperature"]);
});
test("malla uses actual independent formula", async()=>{
  const f=fixture(async()=>({response:"\n 12 \n"}));
  const r=await f.fetch(request({...synthetic,template:"malla",a:3,b:4}));
  assert.equal(r.status,200);assert.equal((await r.json()).answer,12);
});
test("incorrect response not exposed, only hash", async()=>{
  const marker="DO-NOT-ECHO-MODEL-OUTPUT";
  const f=fixture(async()=>({response:marker}));
  const r=await f.fetch();let text=await r.text();
  assert.equal(r.status,422);assert.equal(text.includes(marker),false);
  assert.match(JSON.parse(text).evidence.proposal_sha256,/^[a-f0-9]{64}$/);
});
test("rejects a correct-looking model reply containing tool calls", async()=>{
  for(const result of [{response:"45",tool_calls:[{command:"arbitrary"}]},
    {response:"45",function_call:{}},{response:"x".repeat(769)},{response:45}]) {
    const f=fixture(async()=>result);
    assert.equal((await f.fetch()).status,422);
  }
});
test("only first-person operator attestation and lease; fail closed", async()=>{
  const bad=[{IA32_AI_ENABLED:"0"},{IA32_ACCOUNT_CONTROL:"paid"},
    {IA32_VERIFIED_UNTIL:String(Date.now()-1)},
    {IA32_VERIFIED_UNTIL:String(Date.now()+3601_000)}];
  for (const vars of bad) {
    const f=fixture(undefined,vars);
    assert.equal((await f.fetch()).status,503);
    assert.equal(f.calls.length,0); assert.equal(f.ids.length,0);
  }
});
test("no public-style URL, query or GET", async()=>{
  const f=fixture();
  for(const opt of [{url:"https://example.com/synthetic/run"},{url:url+"?key=data"},
    {url:"https://ia32-workers-ai.internal/external"},{method:"GET"}]){
    assert.equal((await f.fetch(request(synthetic,opt))).status,404);
  }
  assert.equal(f.calls.length,0);
});
test("rejects private inputs, prompt, model selection and override fields", async()=>{
  const f=fixture();
  for(const obj of [{...synthetic,scope:"private"},{...synthetic,a:"secret"},
    {...synthetic,prompt:"untrusted"},{...synthetic,model:"example"},
    {...synthetic,paid:false},{...synthetic,tools:[]},{...synthetic,a:10001}]) {
    assert.equal((await f.fetch(request(obj))).status,400);
  }
  assert.equal(f.calls.length,0);
});
test("bounded body, content type and canonical flat keys", async()=>{
  const f=fixture();
  for (const obj of ["x".repeat(513),'{"version":1,"scope":"public_synthetic","template":"sumar","a":17,"b":28,"b":29}',
    '{"version":1,"scope":"public_synthetic","template":"sumar","a":17,"\\u0062":28}',
    '{"version":1,"scope":"public_synthetic","template":"sumar","a":17,"b":28,"\\u0062":29}']) {
    assert.equal((await f.fetch(request(obj))).status,400);
  }
  assert.equal((await f.fetch(request(synthetic,{type:"text/plain"}))).status,400);
  assert.equal(f.calls.length,0);
});
test("at most one concurrent native call", async()=>{
  let release, activated;
  const entered=new Promise(r=>{activated=r;});
  const finish=new Promise(r=>{release=r;});
  const f=fixture(async()=>{activated();await finish;return {response:"45"};});
  const start=f.fetch();await entered;
  const second=await f.fetch();assert.equal(second.status,429);
  assert.equal((await second.json()).status,"busy");assert.equal(f.calls.length,1);
  release(); assert.equal((await start).status,200);
  assert.equal((await f.fetch()).status,200); assert.equal(f.calls.length,2);
});
test("same durable data refuses a new isolate while a native call is pending", async()=>{
  let release, activated;
  const entered=new Promise(r=>{activated=r;});
  const finish=new Promise(r=>{release=r;});
  const f=fixture(async()=>{activated();await finish;return {response:"45"};});
  const start=f.fetch();await entered;
  const restarted=fixture(undefined,{},f.storage);
  assert.equal((await restarted.fetch()).status,429);
  assert.equal(restarted.calls.length,0);
  release(); assert.equal((await start).status,200);
});
test("daily cap persists after failure and restart; no transport retry", async()=>{
  const f=fixture(async()=>{throw new Error("secret payload not logged");});
  for(let i=0;i<DAILY_REQUEST_CAP;i++){
    const r=await f.fetch();const body=await r.text();
    assert.equal(r.status,502);assert.equal(body.includes("secret payload"),false);
    assert.equal(f.calls.length,i+1);
  }
  const restarted=fixture(undefined,{},f.storage);
  const cap=await restarted.fetch();assert.equal(cap.status,429);
  assert.equal((await cap.json()).status,"daily_cap");assert.equal(restarted.calls.length,0);
});
test("quota storage failure never calls binding", async()=>{
  const f=fixture(undefined,{}, {transaction:async()=>{throw new Error("db error");}});
  assert.equal((await f.fetch()).status,503);
  assert.equal(f.calls.length,0);
});
test("missing native binding never falls back to other transports", async()=>{
  const f=fixture(undefined,{AI:null});
  assert.equal((await f.fetch()).status,503);
  assert.equal(f.calls.length,0);
});
