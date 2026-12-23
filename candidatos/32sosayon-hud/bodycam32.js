// Candidato bodycam de render visual (16 pruebas simuladas), opt-in; no combate, no puntería ni física.
// Base juego.js 6acd4a599d417d7c96651cc277a010ac2fb7b342. Importar crearBodycamRender tras cam.
// AJ.bodycam=false, AJ.bodycamPeso='normal', AJ.optica=false. d ibu ja(dt=.016) y bucle llama dibuja(dt).
// Antes del único R.render: body32.actualizar({dt,activo:AJ.bodycam===true,elegible:cargado&&!REAL&&!e&&modo==='juego'&&!cine&&!sube&&!J.enAuto&&!J.sec&&!J.silla&&!sis?.abierto,reducido:matchMedia('(prefers-reduced-motion: reduce)').matches,peso:AJ.bodycamPeso,vel:Math.hypot(J.vel.x,J.vel.z),fase:J.fase,pos:J.pos,aspect:cam.aspect});
// Ocultar avatar solo para pass visual, try/finally restaura; usar b.cam sin modificar cam principal. Reducido desactiva sway.
// Falta validar colisiones/encuadre, no expandir a combate ni interiores automáticamente.
const PESO=Object.freeze({ligero:.72,normal:1,denso:1.24});
const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
const fin=(x,d)=>Number.isFinite(x)?x:d;
export function pasoBodycam(mezcla,{dt=0,activo=false,elegible=false,reducido=false,peso='normal',fase=0,vel=0,aspect=1}={}){
  if(!elegible)return {mezcla:0,subida:0,lado:0,roll:0,fov:58};
  const previa=cl(fin(mezcla,0),0,1),d=cl(fin(dt,0),0,.05),dest=activo?1:0;
  let m=reducido?dest:previa+(dest-previa)*(1-Math.exp(-d*12));
  if(Math.abs(m-dest)<.003)m=dest;
  const p=Object.hasOwn(PESO,peso)?PESO[peso]:1,t=fin(fase,0),v=cl(fin(vel,0)/4,0,1);
  const a=reducido?0:m*p*(.20+.80*v);
  return {mezcla:m,subida:Math.sin(t*2)*.014*a,lado:Math.sin(t)*.010*a,roll:Math.cos(t)*.008*a,fov:aspect<1?61:69};
}
export function crearBodycamRender(principal){
  const cam=principal.clone(false); let m=0;
  return {
    actualizar(o){
      const a=pasoBodycam(m,o);m=a.mezcla;
      const p=o?.pos;
      if(!m||!Number.isFinite(p?.x)||!Number.isFinite(p?.y)||!Number.isFinite(p?.z))return {cam:principal,ocultarAvatar:false};
      cam.copy(principal,false);
      const y=p.y+1.58,finY=Number.isFinite(o.techo)?Math.min(y,o.techo-.12):y;
      if(finY<p.y+.50){m=0;return {cam:principal,ocultarAvatar:false}}
      cam.position.set(principal.position.x+(p.x-principal.position.x)*m,principal.position.y+(finY-principal.position.y)*m+a.subida,principal.position.z+(p.z-principal.position.z)*m);
      cam.translateX(a.lado);cam.rotateZ(a.roll);
      cam.fov=principal.fov+(a.fov-principal.fov)*m;
      cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
      return {cam,ocultarAvatar:m>.55};
    }
  };
}
