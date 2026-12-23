// Candidato HUD espacial + hangar; 17 pruebas simuladas. Base espacio.js f822f5e… y juego.js 369548f…
// esp.cuerpos.pos y esp.est.ojo están en km. El perfil tiene velocidad nominal, no medida.
// En evento sube, antes de sube=null, hangar.encuentro(q.como); no eliminar accesos existentes.
// Montar details #nav, seleccionar opciones disponibles, actualizar telemetría ~5 Hz solo espacio.
// Mostrar referencia ideal sin aceleración y ETA de transición del juego por separado; >c es ficción.
// No cambia la nave real, físicas o viaje; todavía no hay nave pilotable.
export const C_KM_S=299792.458, AU_KM=149597870.7, LY_KM=C_KM_S*31557600;
export const NAVES=Object.freeze([
  Object.freeze({id:'observador',nombre:'Observador',c:.002,capacidad:'Telemetría'}),
  Object.freeze({id:'sonda',nombre:'Sonda Umbral',c:.02,capacidad:'Navegación de larga distancia'}),
  Object.freeze({id:'salto',nombre:'Salto 32',c:8,capacidad:'Salto ficticio'})
]);
export function medidaNave(km){
  if(!Number.isFinite(km)||km<0)return null;
  return km>=LY_KM?{v:km/LY_KM,u:'años luz'}:km>=AU_KM?{v:km/AU_KM,u:'UA'}:{v:km,u:'km'};
}
export function crearHangar(storage){
  const key='motor32.hangar.v1';
  let desbloqueado=false,eleccion=NAVES[0];
  try{const q=JSON.parse(storage?.getItem(key)||'{}');desbloqueado=q?.encuentro===true;if(desbloqueado)eleccion=NAVES.find(n=>n.id===q?.nave)||NAVES[0]}catch{}
  const guardar=()=>{try{storage?.setItem(key,JSON.stringify({encuentro:desbloqueado,nave:eleccion.id}))}catch{}};
  return {
    get nave(){return eleccion},get desbloqueado(){return desbloqueado},
    opciones:()=>NAVES.map((n,i)=>({...n,disponible:i===0||desbloqueado})),
    encuentro(causa){if(causa!=='ovni'||desbloqueado)return false;desbloqueado=true;guardar();return true},
    seleccionar(id){const n=NAVES.find(n=>n.id===id);if(!n||n!==NAVES[0]&&!desbloqueado)return false;eleccion=n;guardar();return true}
  };
}
export function telemetriaNave({enEsp,esp,nave}={}){
  if(!enEsp||!esp||!nave||!Number.isFinite(nave.c)||nave.c<=0)return null;
  const destino=esp.est?.foco,o=esp.cuerpos?.[destino],ojo=esp.est?.ojo;
  const km=ojo&&o?.pos?Math.hypot(o.pos.x-ojo.x,o.pos.y-ojo.y,o.pos.z-ojo.z):NaN;
  const distancia=medidaNave(km),descenso=esp.bajar,viaje=esp.est?.viaje;
  const activa=descenso||viaje, restante=descenso?descenso.dura-descenso.t:viaje?7.5-viaje.t:null;
  const estado=descenso?(restante<=0?'Esperando terreno':'Descenso'):viaje?'Traslado visual':'Exploración';
  const velocidadKmS=nave.c*C_KM_S, ficcion=nave.c>1;
  return {destino,distancia,estado,velocidadKmS,ficcion,referenciaS:distancia&&!ficcion?km/velocidadKmS:null,etaJuegoS:activa&&Number.isFinite(restante)?Math.max(0,restante):null};
}

// Calcula velocidad media solicitada para un tiempo elegido; viajes >c son ficción.
export function velocidadPara(km,segundos){
  if(!Number.isFinite(km)||km<0||!Number.isFinite(segundos)||segundos<=0)return null;
  const kmS=km/segundos,vecesC=kmS/C_KM_S;
  if(!Number.isFinite(kmS)||!Number.isFinite(vecesC))return null;
  return {kmS,vecesC,segundos,ficcion:vecesC>=1};
}
