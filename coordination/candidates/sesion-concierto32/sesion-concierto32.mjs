// Session layer only: does not render, fetch, play or replace concert-clock32/puente/UI.
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,100}$/.test(x)
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b
const clean=(s,n=100)=>typeof s==='string'?s.trim().slice(0,n):''
export function crearSesionConcierto32({ahora=()=>Date.now(),avisados=[],notificaciones=false,autoJoin=false}={}){
 let agenda=[],activo=null,offset=0,incertidumbre=null,mediaArmada=false,autoVistos=new Set()
 const vistos=new Set(Array.isArray(avisados)?avisados.filter(idOk).slice(-128):[])
 function recordar(set,id){set.add(id);while(set.size>128)set.delete(set.values().next().value)}
 const reloj=()=>ahora()+offset
 function setReloj({serverMs,sendMs,recvMs}={}){
  if(!int(serverMs,0,9e15)||!int(sendMs,0,9e15)||!int(recvMs,sendMs,9e15)||recvMs-sendMs>2000||Math.abs(recvMs-ahora())>5000)return false
  const o=serverMs-(sendMs+recvMs)/2;if(Math.abs(o)>86400000)return false;offset=o;incertidumbre=(recvMs-sendMs)/2;return true
 }
 function programa(items){
  if(!Array.isArray(items)||items.length>64)throw TypeError('agenda')
  const ids=new Set()
  const next=items.map(s=>{
   if(!s||!idOk(s.id)||ids.has(s.id)||!int(s.startMs,0,9e15-86400000)||!int(s.durationMs,1000,86400000)||!Array.isArray(s.tracks)||s.tracks.length>128)throw TypeError('show')
   ids.add(s.id);let last=0;const trIds=new Set()
   const tracks=s.tracks.map(t=>{
    if(!t||!idOk(t.id)||trIds.has(t.id)||!int(t.atMs,last,s.durationMs-1)||!int(t.durationMs,1,s.durationMs-t.atMs))throw TypeError('track')
    trIds.add(t.id);last=t.atMs+t.durationMs
    const src=t.media&&t.media.authorized===true&&['stream','video'].includes(t.media.kind)&&idOk(t.media.id)?Object.freeze({kind:t.media.kind,id:t.media.id}):null
    return Object.freeze({id:t.id,title:clean(t.title),atMs:t.atMs,durationMs:t.durationMs,media:src})
   })
   return Object.freeze({id:s.id,artist:clean(s.artist),startMs:s.startMs,durationMs:s.durationMs,tracks:Object.freeze(tracks)})
  }).sort((a,b)=>a.startMs-b.startMs||a.id.localeCompare(b.id))
  agenda=next;return agenda.length
 }
 const buscar=id=>agenda.find(s=>s.id===id)
 const vivo=(s,t)=>!!s&&t>=s.startMs&&t<s.startMs+s.durationMs
 function vista(id=activo){
  const s=buscar(id),t=reloj();if(!vivo(s,t))return null
  const showMs=Math.floor(t-s.startMs),track=s.tracks.find(x=>showMs>=x.atMs&&showMs<x.atMs+x.durationMs)
  return Object.freeze({id:s.id,artist:s.artist,showMs,trackId:track?.id??null,title:track?.title??'',songMs:track?showMs-track.atMs:null,media:track?.media??null,mediaArmada:activo===id&&mediaArmada,clock:incertidumbre===null?'local-no-verificado':'servidor-muestreado',incertidumbreMs:incertidumbre})
 }
 function tick(){
  if(activo&&!vista(activo)){activo=null;mediaArmada=false}
  const t=reloj(),avisos=[]
  if(notificaciones)for(const s of agenda){if(vivo(s,t)&&!vistos.has(s.id)){recordar(vistos,s.id);avisos.push(Object.freeze({id:s.id,artist:s.artist,tipo:'concierto-en-vivo',autoJoin:!!autoJoin}))}}
  let autoJoinId=null;if(autoJoin&&!activo){const s=agenda.find(s=>vivo(s,t)&&!autoVistos.has(s.id));if(s){recordar(autoVistos,s.id);autoJoinId=s.id}}
  return Object.freeze({avisos:Object.freeze(avisos),sesion:vista(),vistos:Object.freeze([...vistos]),autoJoinId})
 }
 function unir(id,{origen='manual',interaccion=false}={}){
  const v=vista(id);if(!v)return {ok:false,motivo:'fuera de horario'}
  if(origen==='auto'&&!autoJoin||origen==='manual'&&interaccion!==true||!['manual','auto'].includes(origen))return {ok:false,motivo:'sin consentimiento'}
  const ya=activo===id;if(!ya){activo=id;mediaArmada=false}
  recordar(vistos,id);recordar(autoVistos,id);return {ok:true,ya,sesion:vista(),mediaArmada}
 }
 function habilitarMedia(interaccion){if(interaccion!==true||!vista()?.media)return false;mediaArmada=true;return true}
 function salir(){if(activo)recordar(autoVistos,activo);activo=null;mediaArmada=false}
 function preferencias(p={}){if(typeof p.notificaciones==='boolean')notificaciones=p.notificaciones;if(typeof p.autoJoin==='boolean')autoJoin=p.autoJoin}
 return Object.freeze({programa,setReloj,tick,vista,unir,habilitarMedia,salir,preferencias})
}
