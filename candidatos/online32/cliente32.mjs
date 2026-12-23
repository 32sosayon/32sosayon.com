// Cliente local candidato, 10 checks incluidos reconexión; backend no publicado.
// Activación voluntaria solo puerto inicial a pie: cargado&&!REAL&&!enEsp&&modo==='juego'&&!J.enAuto&&!J.sec&&!J.silla&&!sis?.abierto&&!sube.
// NUM de CFG. En bucle tras paso(dt), online.paso(t,{x:J.pos.x,y:J.pos.y,z:J.pos.z,dir:Math.atan2(Math.sin(J.dir),Math.cos(J.dir)),anim:J.alt>.03?'jump':Math.hypot(J.vel.x,J.vel.z)>3?'run':Math.hypot(J.vel.x,J.vel.z)>.08?'walk':'idle'},permitido).
// Mostrar avatares/markers remotos sin colisión; render y autenticación de cuenta pendientes. No enviar localización real.
export function cliente32({origin=location.origin,endpoint='/online32',fetcher=fetch,mostrar=()=>{},estado=()=>{}}={}){
 const url=new URL(endpoint,origin);
 if(url.origin!==origin||url.pathname!=='/online32'||url.search||url.hash)throw Error('Endpoint local requerido');
 let session=null,ciclo=0,seq=0,last=0,busy=false,fallo=0;
 async function llamar(b,t){
  const r=await fetcher(url,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
   headers:{'Content-Type':'application/json',...(t?{Authorization:'Bearer '+t}:{})},
   body:JSON.stringify(b),signal:AbortSignal.timeout(1800)});
  return {status:r.status,q:await r.json()};
 }
 async function salir(){
  const anterior=session;session=null;ciclo++;busy=false;fallo=0;mostrar([]);estado('Desconectado');
  if(anterior)try{await llamar({op:'leave'},anterior.token)}catch{}
 }
 async function entrar(world,inv='',permitido=false){
  if(!permitido||session||busy)return false;
  busy=true;const c=++ciclo;estado('Conectando');
  try{const {status,q}=await llamar({op:'join',world,inv});
   if(status!==200||!q.token)throw Error('Sala no disponible');
   if(c!==ciclo){void llamar({op:'leave'},q.token).catch(()=>{});return false}
   session=q;seq=0;last=0;fallo=0;estado('Sala privada');return true
  }catch{if(c===ciclo)estado('No conectado');return false}
  finally{if(c===ciclo)busy=false}
 }
 async function paso(t,local,permitido){
  if(!permitido){if(session||busy)await salir();return}
  if(!session||busy||!Number.isFinite(t)||t-last<250)return;
  last=t;busy=true;const c=ciclo;
  try{
   const {status,q}=await llamar({op:'step',seq:seq++,
    x:local.x,y:local.y,z:local.z,dir:local.dir,anim:local.anim},session.token);
   if(c!==ciclo)return;
   if(status===401||status===422){await salir();return}
   if(status!==200)throw Error('Sin actualización');
   fallo=0;
   const peers=Array.isArray(q.jugadores)?q.jugadores.filter(p=>p&&typeof p.id==='string'&&p.id.length<=64&&[p.x,p.y,p.z,p.dir].every(Number.isFinite)).slice(0,5):[];
   mostrar(peers);estado('Sala privada');
  }catch{if(c===ciclo){mostrar([]);fallo++;estado('Reconectando');if(fallo>=8)await salir()}}
  finally{if(c===ciclo)busy=false}
 }
 return {entrar,salir,paso,get invitacion(){return session?.inv??null}};
}
