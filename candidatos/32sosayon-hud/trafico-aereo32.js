// Candidato tráfico aéreo visual, 18 pruebas de lógica; sin WebGL.
// Reusa AV en vida.js blob 246cef06e9809b2d6e451cfa32fefe3ebe465ccd, cap 1.
// Importar crearVueloAmbiente; junto a av: const vuelo32=crearVueloAmbiente(NUM).
// reiniciar: vuelo32.reiniciar(); av.visible=false.
// En bloque avión de vida.paso: q=vuelo32.paso(dt,p,real.nombre,cielo.est.to,interiorReal).
// Comprobar parámetro interior de firma real; si q: av.position.set(q.x,q.y,q.z); av.rotation.y=q.a; w.es.visible=q.estela.
// Mantener iluminación existente. Solo modo REAL; no instanciar vida en puerto/espacio.
const PERFIL=Object.freeze({
  '32':Object.freeze({cada:72,alt:155,v:63,a:.95}),
  '27':Object.freeze({cada:89,alt:186,v:70,a:2.35}),
  '509':Object.freeze({cada:81,alt:173,v:66,a:4.55})
});
const finito=(p)=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
function tono(s){let n=0;for(const c of String(s).slice(0,80))n=(n*31+c.charCodeAt(0))>>>0;return n/2**32}
export function pasoAereo({num,sector='',t,origen,foco,tormenta=0,interior=false}={}){
  const f=PERFIL[num];
  if(!f||!Number.isFinite(t)||t<0||!finito(origen)||!finito(foco)||interior||!(tormenta<.5))return null;
  const ciclo=Math.floor(t/f.cada),edad=t%f.cada;
  const h=tono(sector+'|'+ciclo),a=f.a+(h-.5)*.45;
  const d=(edad-9)*f.v,l=(h-.5)*116;
  if(edad>=18)return null;
  const x=origen.x+Math.sin(a)*d+Math.cos(a)*l,z=origen.z+Math.cos(a)*d-Math.sin(a)*l,y=f.alt+h*25;
  const distancia=Math.hypot(x-foco.x,z-foco.z,y-(Number.isFinite(foco.y)?foco.y:0));
  if(distancia>740)return null;
  return {x,y,z,a,estela:distancia<340};
}
export function crearVueloAmbiente(num){
  let t=0,origen=null,sector='';
  return {
    reiniciar(){t=0;origen=null;sector=''},
    paso(dt,p,area,tormenta,interior){
      if(!finito(p)||!Number.isFinite(dt)||dt<=0)return null;
      const nombre=String(area||'').slice(0,80);
      if(!origen||sector!==nombre){origen={x:p.x,z:p.z};sector=nombre;t=0}
      t+=Math.min(dt,.1);
      return pasoAereo({num,sector,t,origen,foco:p,tormenta,interior});
    }
  };
}
