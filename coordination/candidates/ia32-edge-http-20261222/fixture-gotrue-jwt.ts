import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { createHandler } from "./edge-handler.mjs";
import { createAdapters } from "./edge-adapters.mjs";
const endpoint = Deno.env.get("IA32_AUTH_FIXTURE_ENDPOINT");
const secret = Deno.env.get("IA32_FIXTURE_JWT_SECRET");
if (!endpoint || !secret || !/^[0-9a-f]{64}$/.test(secret)) throw new Error("fixture config missing");
const target = new URL(endpoint);
const bytes = target.hostname.split(".").map(Number);
const privateIP = bytes.length===4 && bytes.every(x=>Number.isInteger(x)&&x>=0&&x<=255) && (bytes[0]===10 || (bytes[0]===172&&bytes[1]>=16&&bytes[1]<=31) || (bytes[0]===192&&bytes[1]===168));
if (!privateIP || target.protocol!=="http:" || target.port!=="9999" || target.pathname!=="/" || target.username || target.password || target.search || target.hash) throw new Error("fixture endpoint must be isolated Docker IP");
const virtual = "https://ia32-fixture.invalid";
const issuer = virtual + "/auth/v1";
const enc = new TextEncoder();
function assert(ok: unknown, label: string): asserts ok { if (!ok) throw new Error(label); }
function b64(x: Uint8Array): string { return btoa(String.fromCharCode(...x)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/, ""); }
function decode<T>(x: string): T { const s=x.replaceAll("-","+").replaceAll("_","/"); return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0)))) as T; }
const hmac = await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
async function sign(claims: Record<string, unknown>, header: Record<string, unknown> = {alg:"HS256",typ:"JWT"}) {
  assert(header.alg==="HS256","expected HS256 fixture");
  const body=b64(enc.encode(JSON.stringify(header)))+"."+b64(enc.encode(JSON.stringify(claims)));
  return body+"."+b64(new Uint8Array(await crypto.subtle.sign("HMAC",hmac,enc.encode(body))));
}
const now = Math.floor(Date.now()/1000);
const anonJWT = await sign({iss:issuer,role:"anon",iat:now,exp:now+3600});
const adminJWT = await sign({iss:issuer,role:"service_role",iat:now,exp:now+3600});
const authCalls: string[]=[];
function routeFetch(admin=false): typeof fetch {
  return async(input,init)=>{
    const req=new Request(input,init), u=new URL(req.url);
    assert(u.origin===virtual,"unexpected fixture SDK origin");
    const allowed=admin?new Set(["/auth/v1/admin/users"]):new Set(["/auth/v1/token","/auth/v1/user","/auth/v1/.well-known/jwks.json"]);
    assert(allowed.has(u.pathname),"unexpected fixture Auth pathname");
    authCalls.push(u.pathname);
    const mapped=new URL(u.pathname.slice("/auth/v1".length)+u.search,target);
    const body=req.method==="GET"||req.method==="HEAD"?undefined:await req.arrayBuffer();
    return fetch(mapped,{method:req.method,headers:req.headers,body,redirect:"error"});
  };
}
const authOpts={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false};
const admin = createClient(virtual,adminJWT,{auth:authOpts,global:{fetch:routeFetch(true)}});
const client = createClient(virtual,anonJWT,{auth:authOpts,global:{fetch:routeFetch()}});
const password="fixture-only-Long-Password-123!";
async function user(name:string) {
  const email=name+"@ia32.example.test";
  const made=await admin.auth.admin.createUser({email,password,email_confirm:true});
  assert(!made.error&&made.data?.user?.id,"fixture admin create user failed");
  const logged=await client.auth.signInWithPassword({email,password});
  assert(!logged.error&&logged.data?.session?.access_token&&logged.data.user?.id===made.data.user.id,"fixture sign-in failed");
  return {id:made.data.user.id,token:logged.data.session.access_token};
}
const operator=await user("operator"),worker=await user("worker"),outsider=await user("outsider");
assert(new Set([operator.id,worker.id,outsider.id]).size===3,"fixture users overlap");
const ref="abcdefghijklmnopqrst", opRole="ia32_edge_operator",workerRole="ia32_edge_worker";
const opDsn=`postgresql://${opRole}.${ref}:fixture-only@aws-0-sa-east-1.pooler.supabase.com:6543/postgres`;
const workerDsn=`postgresql://${workerRole}.${ref}:fixture-only@aws-0-sa-east-1.pooler.supabase.com:6543/postgres`;
const sqlCalls: Array<{dsn:string;query:string;args:unknown[]}> = [];
const adapters=createAdapters({url:`https://${ref}.supabase.co`,operatorDsn:opDsn,workerDsn},(dsn:string,settings:Record<string,unknown>)=>{
  assert(dsn===opDsn||dsn===workerDsn,"unexpected mocked DB role");
  assert(settings.max===1&&settings.prepare===false,"unexpected mocked DB settings");
  return {unsafe:async(query:string,args:unknown[])=>{
    sqlCalls.push({dsn,query,args});
    if(dsn===opDsn&&query.includes(".job_state("))return [{status:"queued"}];
    if(dsn===workerDsn&&query.includes(".pulse_worker("))return [{status:"ok"}];
    throw new Error("unexpected mocked SQL");
  }};
},client);
const handler=createHandler({...adapters,operators:[operator.id],workers:[worker.id],expectedIssuer:issuer,allowedOrigins:[],basePath:"/ia32-queue"});
function req(path:string,token:string|undefined,body:string){const headers=new Headers({"content-type":"application/json"});if(token)headers.set("authorization","Bearer "+token);return new Request(virtual+"/ia32-queue"+path,{method:"POST",headers,body});}
async function rejected(label:string,token:string|undefined,status:number,path="/state",body='{"id":"fixturejwt01"}'){
  const before=sqlCalls.length;
  const r=await handler(req(path,token,body));
  assert(r.status===status,label+" unexpected status "+r.status);
  assert(sqlCalls.length===before,label+" touched SQL");
  console.log(label+" rejected before SQL");
}
const direct=await adapters.auth.verify(operator.token);
assert(direct?.user?.id===operator.id&&direct?.claims?.sub===operator.id&&direct.claims.iss===issuer&&direct.claims.aud==="authenticated"&&direct.claims.role==="authenticated","real getUser/getClaims valid identity failed");
const validOperatorRes=await handler(req("/state",operator.token,'{"id":"fixturejwt01"}'));
assert(validOperatorRes.status===200&&Number(sqlCalls.length)===1&&sqlCalls[0].dsn===opDsn&&sqlCalls[0].args[0]===operator.id,"valid operator not isolated");
const validWorkerRes=await handler(req("/pulse",worker.token,'{"state":"ready"}'));
assert(validWorkerRes.status===200&&Number(sqlCalls.length)===2&&sqlCalls[1].dsn===workerDsn&&sqlCalls[1].args[0]===worker.id,"valid worker not isolated");
console.log("Real GoTrue-issued JWT passed getUser/getClaims and correct role/actor mapping");
const [h,p,sig]=operator.token.split(".");
const header=decode<Record<string,unknown>>(h),claims=decode<Record<string,unknown>>(p);
assert(header.alg==="HS256","fixture expected GoTrue HS256");
const tampered=h+"."+p+"."+(sig[0]==="A"?"B":"A")+sig.slice(1);
const altered=await client.auth.getUser(tampered), alteredClaims=await client.auth.getClaims(tampered);
assert(altered.error||!altered.data?.user,"actual GoTrue accepted altered signature");
assert(alteredClaims.error||!alteredClaims.data?.claims,"actual getClaims accepted altered signature");
await rejected("missing token",undefined,401);
await rejected("altered signature",tampered,401);
await rejected("expired JWT",await sign({...claims,iat:now-120,exp:now-60},header),401);
await rejected("other issuer",await sign({...claims,iss:"https://wrong-issuer.invalid/auth/v1"},header),401);
await rejected("other audience",await sign({...claims,aud:"wrong-audience"},header),401);
await rejected("wrong role",await sign({...claims,role:"service_role"},header),401);
await rejected("nonexistent Auth subject",await sign({...claims,sub:"00000000-0000-4000-8000-000000000099"},header),401);
await rejected("real valid but nonallowlisted user",outsider.token,403);
await rejected("operator cannot pulse",operator.token,403,"/pulse",'{"state":"ready"}');
await rejected("worker cannot query operator",worker.token,403);
assert(authCalls.includes("/auth/v1/user")&&authCalls.includes("/auth/v1/token")&&authCalls.includes("/auth/v1/admin/users"),"missing real Auth path calls");
assert(Number(sqlCalls.length)===2,"negative Auth tests touched SQL");
console.log("Real GoTrue HS256 Auth and handler negatives passed; SQL was mocked; no gateway/JWKS asymmetric integration claimed");
