// Candidato eventos ficticios. 27 aserciones simuladas; sin collider/spawn validado, ni publicación.
// Pasar LUG real y validar punto/colisión autorizados. Paso aéreo solo evento ficticio de avión confirmado; no coord inventada.
// 1 evento activo, cooldown y vencimiento; recompensas contador, no dinero.
const PUNTOS=Object.freeze({
  '32':Object.freeze({paquete:'muelle',encargo:'pariseo',averia:'matas',concierto:'escenario'}),
  '27':Object.freeze({paquete:'bencinera',encargo:'hotel',averia:'auto'}),
  '509':Object.freeze({paquete:'ruta',encargo:'motel',averia:'lluvia',concierto:'callejon'})
});
const texto={paquete:'Paquete de misión',encargo:'Encargo del barrio',averia:'Avería de utilería',concierto:'Concierto improvisado'};
export function eventosBarrio({artista,semilla=0,lugares,validar=()=>false,storage}={}){
  const id=String(artista), puntos=Object.hasOwn(PUNTOS,id)?PUNTOS[id]:{}, key='motor32.eventos.v1.'+id;
  let reloj=0,disponibleEn=35,activo=null,seq=0,completados=0;
  const entero=v=>Number.isSafeInteger(v)&&v>=0&&v<1e9?v:0;
  try{const c=JSON.parse(storage?.getItem(key)||'{}');seq=entero(c?.seq);completados=entero(c?.completados)}catch{}
  const guardar=()=>{try{storage?.setItem(key,JSON.stringify({seq,completados}))}catch{}};
  const visible=()=>activo?{...activo}:null;
  function valido(tipo,punto){
    const l=lugares?.[punto];
    if(!l||!Array.isArray(l.j)||!Number.isFinite(l.j[0])||!Number.isFinite(l.j[1]))return false;
    try{return validar({artista:id,tipo,punto,x:l.j[0],z:l.j[1]})===true}catch{return false}
  }
  function terminar(){activo=null;disponibleEn=reloj+35}
  return {
    get progreso(){return completados},get estado(){return visible()},
    paso(dt,{jugando=false,areaPropia=false,pasoAereo=false}={}){
      if(!jugando||!areaPropia||!Number.isFinite(dt)||dt<=0)return visible();
      reloj+=Math.min(dt,.1);
      if(activo&&reloj>=activo.expira)terminar();
      if(activo||reloj<disponibleEn||seq>=999999999)return visible();
      const opciones=Object.entries(puntos).filter(([t,p])=>(t!=='paquete'||pasoAereo===true)&&valido(t,p));
      if(!opciones.length){disponibleEn=reloj+8;return null}
      seq++;guardar();
      const r=(Math.imul((Number(semilla)>>>0)^seq,2654435761)>>>0)%opciones.length;
      const [tipo,punto]=opciones[r];
      activo={id:id+':'+seq,tipo,punto,titulo:texto[tipo],fase:'ofrecido',expira:reloj+70};
      return visible();
    },
    aceptar(evento){if(!activo||activo.id!==evento||activo.fase!=='ofrecido')return false;activo.fase='aceptado';return true},
    ignorar(evento){if(!activo||activo.id!==evento)return false;terminar();return true},
    completar(evento,pos){
      if(!activo||activo.id!==evento||activo.fase!=='aceptado'||!Number.isFinite(pos?.x)||!Number.isFinite(pos?.y)||!Number.isFinite(pos?.z)||Math.abs(pos.y)>3||!valido(activo.tipo,activo.punto))return false;
      const l=lugares[activo.punto];
      if(Math.hypot(pos.x-l.j[0],pos.z-l.j[1])>2.25)return false;
      terminar();completados=Math.min(999999999,completados+1);guardar();return true;
    },
    salir(){if(activo)terminar()}
  };
}
