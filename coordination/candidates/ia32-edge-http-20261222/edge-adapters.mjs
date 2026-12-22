// Pure adapter configuration and fixed parameterized SQL. No network at import time.
const refPattern=/^[a-z0-9]{20}$/;
export function validateDsn(dsn,projectRef,role) {
  if(typeof dsn!=="string"||!refPattern.test(projectRef)||!["ia32_edge_operator","ia32_edge_worker"].includes(role))throw new Error("IA32 DB config invalid");
  if(!/^postgresql:\/\/[a-z0-9._-]+:[^@/?#\\\s]+@[a-z0-9.-]+:\d+\/postgres$/.test(dsn))throw new Error("IA32 DB config invalid");
  let u;try{u=new URL(dsn);decodeURIComponent(u.password);}catch{throw new Error("IA32 DB config invalid");}
  let username;try{username=decodeURIComponent(u.username);}catch{throw new Error("IA32 DB config invalid");}
  const direct=u.hostname==="db."+projectRef+".supabase.co"&&u.port==="5432"&&username===role;
  const pooler=/^[a-z0-9-]+\.pooler\.supabase\.com$/.test(u.hostname)&&u.port==="6543"&&username===role+"."+projectRef;
  if(u.protocol!=="postgresql:"||(!direct&&!pooler)||!u.password||u.pathname!=="/postgres"||u.search||u.hash)throw new Error("IA32 DB config invalid");
  return dsn;
}
export function readEdgeConfig(get) {
  const ref=get("IA32_PROJECT_REF"), url="https://"+ref+".supabase.co", pub=get("IA32_SUPABASE_PUBLISHABLE_KEY");
  if(!refPattern.test(ref??"")||typeof pub!=="string"||!pub.startsWith("sb_publishable_"))throw new Error("IA32 Auth config invalid");
  function list(name,optional=false) {
    const raw=get(name);if(optional&&raw==null)return [];
    try{const value=JSON.parse(raw);if(!Array.isArray(value))throw Error();return value;}catch{throw new Error("IA32 list config invalid");}
  }
  const operatorDsn=validateDsn(get("IA32_OP_DB_URL"),ref,"ia32_edge_operator");
  const workerDsn=validateDsn(get("IA32_WORKER_DB_URL"),ref,"ia32_edge_worker");
  if(operatorDsn===workerDsn)throw new Error("IA32 roles overlap");
  return {url,pub,operatorDsn,workerDsn,operators:list("IA32_ALLOWED_OPERATORS"),workers:list("IA32_ALLOWED_WORKERS"),allowedOrigins:list("IA32_ALLOWED_ORIGINS",true),expectedIssuer:url+"/auth/v1",basePath:"/ia32-queue"};
}
const queries=Object.freeze({
 submit:"SELECT ia32_private.submit_job($1::uuid,$2::text,$3::text) AS status",
 state:"SELECT ia32_private.job_state($1::uuid,$2::text) AS status",
 claim:"SELECT id,task,token,expires_at FROM ia32_private.claim_job($1::uuid)",
 finish:"SELECT ia32_private.finish_job($1::uuid,$2::text,$3::uuid,$4::boolean) AS status",
 pulse:"SELECT ia32_private.pulse_worker($1::uuid,$2::text) AS status",
});
function oneAtATime(sql) {
 let busy=false;
 return async(name,args)=>{
  if(busy)throw new Error("IA32 DB busy");
  busy=true;
  try {if(!Object.hasOwn(queries,name))throw Error("IA32 SQL invalid");return await sql.unsafe(queries[name],args);}
  finally{busy=false;}
 };
}
function status(rows) {
 if(!Array.isArray(rows)||rows.length!==1||typeof rows[0].status!=="string")throw Error("IA32 DB result invalid");
 return rows[0].status;
}
export function createAdapters(config,connect,authClient) {
 if(typeof connect!=="function"||typeof authClient?.auth?.getUser!=="function"||typeof authClient?.auth?.getClaims!=="function")throw new Error("IA32 adapter unavailable");
 const ref=new URL(config.url).hostname.split(".")[0];
 validateDsn(config.operatorDsn,ref,"ia32_edge_operator");validateDsn(config.workerDsn,ref,"ia32_edge_worker");
 // No admin URL/secret fallback. Serialized client usage avoids transaction-pooler pipelining.
 const settings=()=>({max:1,prepare:false,ssl:{rejectUnauthorized:true},connect_timeout:5,idle_timeout:20,debug:false});
 const opSql=connect(config.operatorDsn,settings()), workerSql=connect(config.workerDsn,settings());
 if(opSql===workerSql||typeof opSql?.unsafe!=="function"||typeof workerSql?.unsafe!=="function")throw new Error("IA32 role adapter invalid");
 const op=oneAtATime(opSql), worker=oneAtATime(workerSql);
 return {
  auth:{verify:async(token)=>{
    const u=await authClient.auth.getUser(token);
    if(u.error||!u.data?.user)return null;
    const q=await authClient.auth.getClaims(token);
    if(q.error||!q.data?.claims)return null;
    return {user:u.data.user,claims:q.data.claims};
  }},
  operator:{
    submit:async(actor,id,task)=>status(await op("submit",[actor,id,task])),
    state:async(actor,id)=>status(await op("state",[actor,id])),
  },
  worker:{
    claim:async(actor)=>{
      let rows;try{rows=await worker("claim",[actor]);}catch(e){if(e?.code==="P0001"&&e?.message==="rate_limited")return "rate_limited";throw e;}
      if(!Array.isArray(rows)||rows.length>1)throw Error("IA32 DB result invalid");
      if(rows.length===0)return null;
      const r=rows[0];return {id:r.id,task:r.task,token:r.token,expires_at:r.expires_at instanceof Date?r.expires_at.toISOString():r.expires_at};
    },
    finish:async(actor,id,token,ok)=>status(await worker("finish",[actor,id,token,ok])),
    pulse:async(actor,state)=>status(await worker("pulse",[actor,state])),
  },
 };
}
