// Candidato cámaras vehículo; 3 pruebas lógica, no WebGL / Acer.
// Importar {camaraAuto32} de este módulo; junto a cp/cm: const vistaAuto32=camaraAuto32(); let antesAuto32=false;
// Al inicio paso(dt): let datoAuto32=null; if(antesAuto32&&!J.enAuto)vistaAuto32.salir(); antesAuto32=J.enAuto;
// Después de rama modo==='ropero', antes de else { const di = ... }: else if(J.enAuto){datoAuto32=vistaAuto32.paso(dt,C,mira,cp,cm,v2,choca,REAL?real.techo(foco):Infinity)}
// Multiplicar am por datoAuto32?.am??1 y roll por datoAuto32?.rol??1; objetivo FOV auto por datoAuto32?.fov ?? 60+vel*.7.
// KeyC en vehículo, modo juego, !repeat, después de guardas de ropero/sistema; botón táctil equivalente. No cambiar cámara a pie.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const geom=[[5.4,1.65,3.6,56,6],[0,1.22,4.8,66,10],[8.2,2.8,4.8,61,5]];
export function camaraAuto32(){
 let vista=0,interior=0;
 const o={fov:56,am:1,rol:1,interior:0};
 const q={x:0,y:0,z:0}, d={x:0,y:0,z:0}, l={x:0,y:0,z:0};
 function siguiente(){vista=(vista+1)%3;return vista;}
 function paso(dt,C,mira,cp,cm,tmp,colision,techo){
  const k=Number.isFinite(dt)?clamp(dt,0,.05):0, cockpit=vista===1, [di,h,av,fov,rapidez]=geom[vista];
  const {x,y,z}=C.pos, velocidad=clamp(Math.abs(C.v),0,24);
  const py=clamp(mira.p,-.65,.58), dx=Math.sin(mira.y)*Math.cos(py), dz=Math.cos(mira.y)*Math.cos(py);
  const ang=mira.y-(C.dir+Math.PI), yaw=cockpit?C.dir+clamp(Math.atan2(Math.sin(ang),Math.cos(ang)),-1.18,1.18)+Math.PI:mira.y;
  const tope=Number.isFinite(techo)?techo:y+12;
  q.x=x; q.z=z; q.y=Math.min(tope,y+h);
  if(cockpit){d.x=x+Math.sin(C.dir)*.10+Math.cos(C.dir)*.29;d.z=z+Math.cos(C.dir)*.10-Math.sin(C.dir)*.29;d.y=q.y;}
  else {d.x=x+dx*(di+velocidad*.028); d.z=z+dz*(di+velocidad*.028);d.y=clamp(y+h+Math.sin(py)*di,y+.35,Math.max(y+.35,tope));}
  const despejar=(p)=>{
   const ax=p.x, ay=p.y, az=p.z;
   if(Math.abs(ax-x)+Math.abs(az-z)<.005)return;
   for(let i=1;i<=10;i++){
    const t=i/10, px=mix(x,ax,t), pz=mix(z,az,t);
    tmp.set(px,mix(q.y,ay,t),pz);
    colision(tmp,.20,true);
    if(Math.abs(tmp.x-px)+Math.abs(tmp.z-pz)>.001){
     const u=(i-1)/10;
     p.x=mix(x,ax,u);p.y=mix(q.y,ay,u);p.z=mix(z,az,u);
     break;
    }
   }
  };
  despejar(d);
  cp.x=mix(cp.x,d.x,1-Math.exp(-rapidez*k));cp.y=mix(cp.y,d.y,1-Math.exp(-rapidez*k));cp.z=mix(cp.z,d.z,1-Math.exp(-rapidez*k));
  despejar(cp);
  l.x=d.x-Math.sin(yaw)*av; l.z=d.z-Math.cos(yaw)*av; l.y=d.y-Math.sin(py)*av-.04;
  const b=1-Math.exp(-12*k); cm.x=mix(cm.x,l.x,b);cm.y=mix(cm.y,l.y,b);cm.z=mix(cm.z,l.z,b);
  interior=mix(interior,cockpit?1:0,1-Math.exp(-10*k));
  o.interior=interior;o.am=1-.83*interior;o.rol=1-.92*interior;o.fov=fov+velocidad*(cockpit?.06:.18);return o;
 }
 function salir(){interior=0;vista=0;}
 return {paso,salir,siguiente,get vista(){return vista;}};
}
