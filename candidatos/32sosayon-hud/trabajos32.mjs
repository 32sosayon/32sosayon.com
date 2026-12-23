// Candidato trabajos por artista, 5 tests de ruta, guardado y repetición; no modelos de objetos/cinemática integrados.
// Tras LUG: const trabajos32=crearTrabajos32({num:NUM,lugares:LUG,store:localStorage,onGana:id=>aviso('Equipo de misión desbloqueado',4)});
// situacion32() obtiene J.enAuto?C.pos:J.pos, modo auto/pie, local !REAL&&!enEsp, jugando modo juego sin sis/estado silla.
// Tras física trabajos32?.paso(situacion32(),dt); antes de teletransporte reiniciarTrayecto(). Panel llamar tomar/entregar.
// Cine opcional al ganar con elección y no movimiento reducido usando LUG[puntos[1]], sin ir() ni teletransportar.
const defs={
 '27':{nombre:'Entrega de sesión',lugares:['bencinera','hotel'],metros:8,modo:'pie',objeto:'grabador-alameda',etiqueta:'Grabador Alameda'},
 '509':{nombre:'Toma nocturna 509',lugares:['ruta','lluvia'],metros:9,modo:'auto',objeto:'filtro-lluvia509',etiqueta:'Filtro Lluvia 509'},
 '32':{nombre:'Prueba de sonido',lugares:['muelle','escenario'],metros:10,modo:'pie',objeto:'credencial-muelle32',etiqueta:'Credencial Muelle 32'}
};
const alcance=5;
function leer(raw,d){
 if(!raw||typeof raw!=='object')return {ganado:false};
 return {ganado:raw.version===1&&raw.ganado===d.objeto};
}
export function crearTrabajos32({num,lugares,store,onGana=()=>{}}){
 if(!Object.hasOwn(defs,num))return null;
 const d=defs[num], puntos=d.lugares.map(k=>lugares?.[k]?.j);
 if(puntos.some(p=>!p||!Number.isFinite(p[0])||!Number.isFinite(p[1])))return null;
 const key='trabajos32.v1:'+num;
 let save={ganado:false}, etapa=0, caminados=0, previo=null;
 try{save=leer(JSON.parse(store.getItem(key)),d);}catch{}
 const cerca=(p,i)=>Math.hypot(p.x-puntos[i][0],p.z-puntos[i][1])<=alcance;
 const valido=p=>p&&p.local===true&&p.jugando===true&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.modo===d.modo;
 const estado=()=>({etapa:save.ganado?2:etapa,metros:Math.min(d.metros,caminados),objetivo:etapa===0?d.lugares[0]:d.lugares[1],ganado:save.ganado?d.objeto:null});
 function tomar(p){
  if(save.ganado||etapa||!valido(p)||!cerca(p,0))return false;
  etapa=1;caminados=0;previo={x:p.x,z:p.z};return true;
 }
 function paso(p,dt){
  if(etapa!==1||save.ganado)return;
  if(!valido(p)||!(dt>0&&dt<=.1)){previo=null;return;}
  if(previo){const d=Math.hypot(p.x-previo.x,p.z-previo.z);if(d<=.12+dt*(p.modo==='auto'?45:7))caminados+=d;}
  previo={x:p.x,z:p.z};
 }
 function entregar(p){
  if(save.ganado||etapa!==1||!valido(p)||!cerca(p,1)||caminados<d.metros)return false;
  try{const s=leer(JSON.parse(store.getItem(key)),d);if(s.ganado){save=s;etapa=2;return false;}store.setItem(key,JSON.stringify({version:1,ganado:d.objeto}));}catch{return false;}
  save={ganado:true};etapa=2;previo=null;onGana(d.objeto);return true;
 }
 function reiniciarTrayecto(){if(!save.ganado){etapa=0;caminados=0;previo=null;}}
 return {nombre:d.nombre,modo:d.modo,objeto:d.etiqueta,meta:d.metros,puntos:d.lugares.slice(),estado,tomar,paso,entregar,reiniciarTrayecto};
}
