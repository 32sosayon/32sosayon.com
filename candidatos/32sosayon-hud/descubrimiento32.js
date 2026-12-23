// Candidato descubrimiento del puerto. 13 pruebas de lógica; no WebGL.
// Solo usa coordenadas y nombres reales de LUG, sin modificar escenas ni controles.
// Integración: importar crearDescubrimiento; tras const LUG inicializar
// let stDesc; try{stDesc=window.localStorage}catch{}; const desc=crearDescubrimiento(LUG,{id:NUM,storage:stDesc,avisar:(...a)=>aviso(...a)});
// En bucle tras paso(dt) o antes de dibuja(), fuera de QA window.avanza:
// desc.paso(dt,J.enAuto?C.pos:J.pos,cargado&&!REAL&&!enEsp&&modo==='juego'&&!sis?.abierto&&!document.hidden)
// API teléfono: vistos:()=>desc.lista(); etiquetar Mi puerto con estado visitado sin bloquear destinos.
export function crearDescubrimiento(lugares,{id='32',storage,avisar=()=>{}}={}){
  const puntos=new Map(Object.entries(lugares||{}).flatMap(([k,l])=>
    /^[a-z][a-z0-9_-]{0,39}$/i.test(k)&&typeof l?.n==='string'&&l.n&&Array.isArray(l.j)&&l.j.slice(0,2).length===2&&l.j.slice(0,2).every(Number.isFinite)
      ?[[k,{k,n:l.n,x:l.j[0],z:l.j[1]}]]:[]
  ));
  const key='motor32.puntos.v1.'+String(id).replace(/[^a-z0-9_-]/gi,'').slice(0,32);
  const vistos=new Set();
  try{const p=JSON.parse(storage?.getItem(key)||'[]');if(Array.isArray(p))for(const k of p.slice(0,100))if(puntos.has(k))vistos.add(k)}catch{}
  let actual=null,tiempo=0;
  return {
    lista:()=>[...puntos.values()].map(({k,n})=>({k,n,visto:vistos.has(k)})),
    paso(dt,pos,activo){
      if(!activo||!Number.isFinite(dt)||dt<=0||!Number.isFinite(pos?.x)||!Number.isFinite(pos?.z)||!Number.isFinite(pos?.y)||Math.abs(pos.y)>3){actual=null;tiempo=0;return false}
      let punto=null,mejor=2.25**2;
      for(const p of puntos.values()){const d=(p.x-pos.x)**2+(p.z-pos.z)**2;if(d<mejor){punto=p;mejor=d}}
      if(!punto||vistos.has(punto.k)){actual=null;tiempo=0;return false}
      if(punto.k!==actual){actual=punto.k;tiempo=0}
      tiempo+=Math.min(dt,.1);
      if(tiempo<.75)return false;
      vistos.add(punto.k);actual=null;tiempo=0;
      try{storage?.setItem(key,JSON.stringify([...vistos]))}catch{}
      avisar('Lugar descubierto · '+punto.n,4);
      return true;
    }
  };
}
