const TASKS=new Set(['verify_assets','validate_configuration','check_project_health']);
const ID=/^[A-Za-z0-9_-]{8,64}$/;
const DAY=86400000;
function secret(a,b){
 if(typeof a!=='string'||typeof b!=='string'||b.length<32||a.length!==b.length||a.length>128)return false;
 let result=0;for(let i=0;i<b.length;i++)result|=a.charCodeAt(i)^b.charCodeAt(i);return result===0;
}
const out=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function json(req){
 if(req.headers.get('Content-Type')?.split(';')[0].toLowerCase()!=='application/json')throw 415;
 if(Number(req.headers.get('Content-Length'))>1024)throw 413;
 const reader=req.body?.getReader();if(!reader)throw 400;
 const text=new TextDecoder('utf-8',{fatal:true});let data='',n=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;n+=value.length;if(n>1024){await reader.cancel();throw 413;}data+=text.decode(value,{stream:true});}return JSON.parse(data+text.decode());}
 catch(e){throw e===413?413:400;}finally{reader.releaseLock();}
}
const one=(obj,key)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===1&&typeof obj[key]==='string';
export default {async fetch(req,env){
 const {pathname}=new URL(req.url), method=req.method;
 if(pathname==='/health'&&method==='GET')return out(200,{ok:true});
 const role=pathname==='/agent/heartbeat'?'agent':'operator';
 const {OPERATOR_TOKEN:o,AGENT_TOKEN:a,DB:db}=env;
 if(typeof o!=='string'||typeof a!=='string'||o.length<32||o.length>128||a.length<32||a.length>128||secret(o,a)||!db)return out(503,{error:'disabled'});
 const auth=req.headers.get('Authorization')||'';
 if(!auth.startsWith('Bearer ')||!secret(auth.slice(7),role==='agent'?a:o))return out(401,{error:'unauthorized'});
 const now=Date.now(), limit=role==='agent'?1440:250;
 try{
  const quota=await db.prepare('INSERT INTO rate(role,day,n) VALUES(?,?,1) ON CONFLICT(role) DO UPDATE SET day=excluded.day,n=CASE WHEN rate.day=excluded.day THEN rate.n+1 ELSE 1 END WHERE rate.day<>excluded.day OR rate.n<? RETURNING n').bind(role,Math.floor(now/DAY),limit).first();
  if(!quota)return out(429,{error:'daily_limit'});
  if(pathname==='/agent/heartbeat'&&method==='POST'){
   const data=await json(req);if(!one(data,'state')||!['ready','busy'].includes(data.state))return out(400,{error:'bad_state'});
   await db.prepare('INSERT INTO heartbeat(id,state,seen) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state,seen=excluded.seen WHERE excluded.seen>=heartbeat.seen').bind(data.state,now).run();
   return out(200,{accepted:true});
  }
  if(pathname==='/agent/state'&&method==='GET'){
   const row=await db.prepare('SELECT state,seen FROM heartbeat WHERE id=?').bind(1).first();
   return out(200,!row?{availability:'offline'}:now-row.seen>120000?{availability:'stale'}:{availability:'fresh',state:row.state});
  }
  if(pathname==='/jobs'&&method==='POST'){
   const id=req.headers.get('Idempotency-Key')||'', data=await json(req);
   if(!ID.test(id)||!one(data,'task')||!TASKS.has(data.task))return out(400,{error:'bad_job'});
   const made=await db.prepare("INSERT INTO jobs(id,task,status,created) SELECT ?,?,'queued',? WHERE (SELECT count(*) FROM jobs)<1000 ON CONFLICT(id) DO NOTHING RETURNING id").bind(id,data.task,now).first();
   const job=await db.prepare('SELECT id,task,status,created FROM jobs WHERE id=?').bind(id).first();
   if(!job)return out(429,{error:'queue_full'});
   if(job.task!==data.task)return out(409,{error:'idempotency_conflict'});
   return out(made?201:200,job);
  }
  const m=/^\/jobs\/([A-Za-z0-9_-]{8,64})$/.exec(pathname);
  if(m&&method==='GET'){
   const job=await db.prepare('SELECT id,task,status,created FROM jobs WHERE id=?').bind(m[1]).first();
   return job?out(200,job):out(404,{error:'not_found'});
  }
  return out(404,{error:'not_found'});
 }catch(e){const code=[400,413,415].includes(e)?e:503;return out(code,{error:code===503?'unavailable':'invalid_request'});}
}};
