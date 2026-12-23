// Sala privada candidata: 15 aserciones core + 7 HTTP loopback; no hosting ni identidad real.
// Solo puerto local, sin conversaciones, economía ni persistencia de usuarios. No publicar hasta auth/HTTPS/rate/privacidad.
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
export function salas32({token,ahora=Date.now,maxSalas=30,maxJug=6}={}){
 const salas=new Map(), sesiones=new Map(), mundos=new Set(['32','27','509']);
 if(typeof token!=='function')throw Error('Generador seguro requerido');
 function borrar(p){sesiones.delete(p.t);p.s.j.delete(p.id);if(!p.s.j.size)salas.delete(p.s.inv)}
 function limpia(n){for(const p of sesiones.values())if(n-p.visto>15000)borrar(p)}
 const error=(status)=>({status});
 const estado=p=>({id:p.id,x:p.x,y:p.y,z:p.z,dir:p.dir,anim:p.anim});
 function entrada(b,t){
  const n=ahora();limpia(n);
  if(!b||typeof b!=='object'||Array.isArray(b))return error(400);
  if(b.op==='join'){
   if(!mundos.has(b.world)||typeof b.inv!=='string'||b.inv.length>64)return error(400);
   let s=b.inv?salas.get(b.inv):null;
   if(b.inv&&(!s||s.world!==b.world))return error(404);
   if(!s){if(salas.size>=maxSalas)return error(503);s={inv:token(),world:b.world,j:new Map()};salas.set(s.inv,s)}
   if(s.j.size>=maxJug)return error(409);
   const p={s,t:token(),id:token(),seq:-1,visto:n,last:n-150,move:n,x:null,y:0,z:0,dir:0,anim:'idle'};
   s.j.set(p.id,p);sesiones.set(p.t,p);
   return {status:200,id:p.id,token:p.t,inv:s.inv};
  }
  const p=sesiones.get(t);
  if(!p)return error(401);
  if(b.op==='leave'){borrar(p);return {status:200}}
  if(b.op!=='step'||!Number.isSafeInteger(b.seq)||b.seq<=p.seq ||
      ![b.x,b.y,b.z,b.dir].every(Number.isFinite)||Math.abs(b.x)>200||Math.abs(b.z)>200||
      Math.abs(b.y)>20||Math.abs(b.dir)>Math.PI+.001||!['idle','walk','run','jump'].includes(b.anim))return error(400);
  if(n-p.last<150)return error(429);
  p.last=n;
  if(p.x!==null){
   const dt=Math.max(.15,Math.min(.75,(n-p.move)/1000));
   if(Math.hypot(b.x-p.x,b.z-p.z)>6.0*dt + .05 || Math.abs(b.y-p.y)>10*dt+.1)return error(422);
  }
  Object.assign(p,{x:b.x,y:b.y,z:b.z,dir:b.dir,anim:b.anim,seq:b.seq,visto:n,move:n});
  return {status:200,jugadores:[...p.s.j.values()].filter(q=>q!==p&&q.x!==null&&n-q.visto<=2000).map(estado)};
 }
 return {entrada};
}
export function servidor32(permitido,op={}){
 const s=salas32({token:()=>randomBytes(24).toString('hex'),...op});
 const tasas=new Map();let limiteGlobal={n:0,t:0};
 const servidor=createServer({requestTimeout:2500,headersTimeout:2500,maxHeaderSize:4096},(req,res)=>{
  const enviar=(status,q={})=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(q))};
  if(req.method!=='POST'||req.url!=='/online32'||req.headers.origin!==permitido()||
     req.headers['content-type']!=='application/json'){enviar(403);return}
  const n=Date.now(),ip=req.socket.remoteAddress;
  if(n-limiteGlobal.t>=1000)limiteGlobal={t:n,n:0};
  if(++limiteGlobal.n>160){enviar(429);return}
  for(const [k,v] of tasas)if(n-v.t>=1000)tasas.delete(k);
  if(!tasas.has(ip)){if(tasas.size>=64){enviar(429);return}tasas.set(ip,{n:0,t:n})}
  if(++tasas.get(ip).n>40){enviar(429);return}
  let size=0,chunks=[];
  req.on('data',c=>{size+=c.length;if(size>512){enviar(413);req.destroy()}else chunks.push(c)});
  req.on('end',()=>{if(res.writableEnded)return;try{
   const t=String(req.headers.authorization||'').match(/^Bearer ([a-f0-9]{48})$/)?.[1];
   const {status,...q}=s.entrada(JSON.parse(Buffer.concat(chunks).toString()),t);enviar(status,q)
  }catch{enviar(400)}});
  req.on('error',()=>{if(!res.writableEnded)enviar(400)});
 });
 servidor.maxConnections=64;return servidor;
}
