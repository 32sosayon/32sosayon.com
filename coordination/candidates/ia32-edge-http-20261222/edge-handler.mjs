// IA32 Edge HTTP candidate. Pure handler; injected auth and DB adapters.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const jwt = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const id = /^[A-Za-z0-9_-]{8,64}$/;
const tasks = new Set(["verify_assets","validate_configuration","check_project_health"]);
const states = new Set(["queued","leased","passed","failed"]);
const routes = Object.freeze({
  "/submit": ["operator", ["id","task"]],
  "/state": ["operator", ["id"]],
  "/claim": ["worker", []],
  "/finish": ["worker", ["id","token","ok"]],
  "/pulse": ["worker", ["state"]],
});
const MAX_BODY = 4096;
class HttpError extends Error { constructor(status) { super(String(status)); this.status=status; } }
function required(condition, status) { if (!condition) throw new HttpError(status); }
function parseFlat(text) {
  // JSON objects of strings/booleans only; rejects duplicate *decoded* keys.
  let i=0;
  const ws=()=>{while(i<text.length && /[ \t\r\n]/.test(text[i]))i++;};
  function string() {
    required(text[i]==='"',400); const start=i++;
    while(i<text.length) {
      const c=text[i++];
      if(c==="\\") { required(i<text.length,400); i++; continue; }
      if(c==='"') { try{return JSON.parse(text.slice(start,i));}catch{throw new HttpError(400);} }
    }
    throw new HttpError(400);
  }
  ws();required(text[i++]==="{",400);ws();const obj=Object.create(null);
  if(text[i]==="}") {i++;ws();required(i===text.length,400);return obj;}
  while(i<text.length) {
    const key=string();required(!Object.hasOwn(obj,key),400);ws();required(text[i++]===":",400);ws();
    if(text[i]==='"') obj[key]=string();
    else if(text.startsWith("true",i)){obj[key]=true;i+=4;}
    else if(text.startsWith("false",i)){obj[key]=false;i+=5;}
    else throw new HttpError(400);
    ws();if(text[i]==="}"){i++;ws();required(i===text.length,400);return obj;}
    required(text[i++]===",",400);ws();
  }
  throw new HttpError(400);
}
async function boundedBody(req) {
  required(/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get("content-type")??""),415);
  const contentLength=req.headers.get("content-length");
  if(contentLength!==null) {
    required(/^\d{1,12}$/.test(contentLength),400);required(Number(contentLength)<=MAX_BODY,413);
  }
  required(req.body!==null,400);
  const reader=req.body.getReader();const chunks=[];let size=0;
  try {
    for (;;) {
      const {value,done}=await reader.read();if(done)break;
      required(value instanceof Uint8Array,400);size+=value.byteLength;
      if(size>MAX_BODY) { void reader.cancel().catch(()=>{});throw new HttpError(413); }
      chunks.push(value);
    }
    if(contentLength!==null)required(Number(contentLength)===size,400);
  } catch(e){if(e instanceof HttpError)throw e;throw new HttpError(400);}
  finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
  let decoded;try{decoded=new TextDecoder("utf-8",{fatal:true}).decode(bytes);}catch{throw new HttpError(400);}
  return parseFlat(decoded);
}
function validateBody(path, body, keys) {
  required(Object.keys(body).length===keys.length && keys.every(k=>Object.hasOwn(body,k)),400);
  if(Object.hasOwn(body,"id"))required(typeof body.id==="string"&&id.test(body.id),400);
  if(path==="/submit")required(typeof body.task==="string"&&tasks.has(body.task),400);
  if(path==="/finish")required(typeof body.token==="string"&&uuid.test(body.token)&&typeof body.ok==="boolean",400);
  if(path==="/pulse")required(body.state==="ready"||body.state==="busy",400);
}
function checkedAllowlist(values) {
  if(!Array.isArray(values)||!values.length||!values.every(v=>typeof v==="string"&&uuid.test(v)))throw new Error("IA32 allowlist unavailable");
  const set=new Set(values);if(set.size!==values.length)throw new Error("IA32 duplicate allowlist");
  return set;
}
function configOf(c) {
  if(!c||typeof c.auth?.verify!=="function"||!c.operator||!c.worker||c.operator===c.worker)throw new Error("IA32 dependencies unavailable");
  if(typeof c.operator.submit!=="function"||typeof c.operator.state!=="function"||typeof c.worker.claim!=="function"||typeof c.worker.finish!=="function"||typeof c.worker.pulse!=="function")throw new Error("IA32 fixed DB methods unavailable");
  const ops=checkedAllowlist(c.operators),workers=checkedAllowlist(c.workers);
  if([...ops].some(v=>workers.has(v)))throw new Error("IA32 allowlist overlap");
  if(typeof c.expectedIssuer!=="string"||!/^https:\/\/[^/]+\/auth\/v1$/.test(c.expectedIssuer))throw new Error("IA32 issuer unavailable");
  if(!Array.isArray(c.allowedOrigins)||c.allowedOrigins.some(o=>{try{return typeof o!=="string"||new URL(o).origin!==o||!o.startsWith("https://");}catch{return true;}}))throw new Error("IA32 origins invalid");
  if(typeof c.basePath!=="string"||!/^\/[A-Za-z0-9_-]+$/.test(c.basePath))throw new Error("IA32 base path invalid");
  return {...c,ops,workers,origins:new Set(c.allowedOrigins),now:typeof c.now==="function"?c.now:()=>Date.now()};
}
function response(status, data, origin) {
  const headers=new Headers({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Vary":"Origin"});
  if(origin)headers.set("Access-Control-Allow-Origin",origin);
  if(data===null)return new Response(null,{status,headers});
  headers.set("Content-Type","application/json; charset=utf-8");
  return new Response(JSON.stringify(data),{status,headers});
}
function mapStatus(value, expected,origin) {
  if(value==="rate_limited")return response(429,{error:"rate_limited"},origin);
  if(value==="conflict"||value==="stale_or_invalid")return response(409,{error:"conflict"},origin);
  if(value==="not_found")return response(404,{error:"not_found"},origin);
  if(value==="invalid")return response(400,{error:"invalid"},origin);
  if(!expected.has(value))throw new HttpError(503);
  return response(200,{status:value},origin);
}
function validIdentity(v,c) {
  const u=v?.user,q=v?.claims,now=Math.floor(c.now()/1000);
  if(!u||!q||typeof u.id!=="string"||!uuid.test(u.id)||u.is_anonymous===true||q.is_anonymous===true||
     q.sub!==u.id||q.iss!==c.expectedIssuer||q.aud!=="authenticated"||q.role!=="authenticated"||
     !Number.isSafeInteger(q.exp)||q.exp<=now)return null;
  return u.id;
}
function claimResult(value,origin) {
  if(value==="rate_limited")return response(429,{error:"rate_limited"},origin);
  if(value===null)return response(204,null,origin);
  if(!value||typeof value.id!=="string"||!id.test(value.id)||!tasks.has(value.task)||(typeof value.token!=="string"||!uuid.test(value.token))||
     typeof value.expires_at!=="string"||!Number.isFinite(Date.parse(value.expires_at)))throw new HttpError(503);
  return response(200,{id:value.id,task:value.task,token:value.token,expires_at:value.expires_at},origin);
}
export function createHandler(config) {
  const c=configOf(config);
  return async(req)=>{
    let origin=null;
    try {
      const sentOrigin=req.headers.get("origin");
      if(sentOrigin!==null){required(c.origins.has(sentOrigin),403);origin=sentOrigin;}
      const url=new URL(req.url);
      const path=url.pathname.startsWith(c.basePath+"/")?url.pathname.slice(c.basePath.length):"";
      required(url.search===""&&Object.hasOwn(routes,path),404);
      if(req.method==="OPTIONS"){
        required(origin!==null&&req.headers.get("access-control-request-method")==="POST",403);
        const h=(req.headers.get("access-control-request-headers")??"").toLowerCase().split(",").map(x=>x.trim()).filter(Boolean);
        required(h.every(x=>["authorization","content-type","apikey"].includes(x)),403);
        const headers=new Headers({"Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST","Access-Control-Allow-Headers":"authorization, content-type, apikey"});
        return new Response(null,{status:204,headers});
      }
      required(req.method==="POST",405);
      const authorization=req.headers.get("authorization")??"";
      required(authorization.length<=8192&&authorization.startsWith("Bearer "),401);
      const token=authorization.slice(7);required(jwt.test(token),401);
      let v;try{v=await c.auth.verify(token);}catch{throw new HttpError(401);}
      const actor=validIdentity(v,c);required(actor!==null,401);
      const [kind,keys]=routes[path];
      required((kind==="operator"?c.ops:c.workers).has(actor),403);
      const body=await boundedBody(req);validateBody(path,body,keys);
      switch(path) {
        case "/submit":return mapStatus(await c.operator.submit(actor,body.id,body.task),states,origin);
        case "/state":return mapStatus(await c.operator.state(actor,body.id),states,origin);
        case "/claim":return claimResult(await c.worker.claim(actor),origin);
        case "/finish":return mapStatus(await c.worker.finish(actor,body.id,body.token,body.ok),new Set(["completed"]),origin);
        case "/pulse":return mapStatus(await c.worker.pulse(actor,body.state),new Set(["ok"]),origin);
      }
      throw new HttpError(404);
    } catch(e) {
      const status=e instanceof HttpError?e.status:503;
      const errors={400:"invalid",401:"unauthorized",403:"forbidden",404:"not_found",405:"method",409:"conflict",413:"too_large",415:"unsupported_media",429:"rate_limited",503:"unavailable"};
      return response(status,{error:errors[status]??"unavailable"},origin);
    }
  };
}
