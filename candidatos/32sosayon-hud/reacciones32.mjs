// Candidato reacciones del avatar, 5 pruebas y sintaxis. No WebGL; no modificar salud, física, combate.
// Rebase manual. Importar reacciones32 y brilloPiel32. Tras prepararRopa(p.scene): piel32=rp.mat.Piel;pielSeca32=piel32?.roughness.
// Instanciar reaccion32 y temporales vector/quaternion; en andar tras combo antes de h0 invocar reaccionAvatar32(dt,v,sent,mano,air).
// Gating: modo juego, !enEsp, !document.hidden, !sis?.abierto,!J.enAuto,!J.sec,!J.silla,!sent,!mano,!air,!sube,!crimen?.preso,!TR.vuela,J.pos.y>=-.5.
// pelea Boolean(J.pu||tiro), búsqueda crimen?.est, armado Boolean(crimen?.arma).
// Aplicar brilloPiel32(pielSeca32,q.esfuerzo) a roughness Piel solo si diferencia >.001.
// Respira: gira('Spine1',1,0,0,q.respira); mira: gira('Neck',0,1,0,q.mira).
// Gesto: aproxima sien con apunta('RightArm','RightForeArm',-.8,.18,.61,q.mano), calcular dirección Head+offset local(-.105,.105,.09) desde RightForeArm en marco inverso J.obj; apunta('RightForeArm','RightHand',dx,dy,dz,q.mano); gira('Neck',0,0,1,-.10*q.mano).
// En ramas galaxia reset step(dt,false,0,false,0) y roughness. Mano/sien y brillo requieren validación visual real.
const unit=x=>Math.max(0,Math.min(1,x));
export function reacciones32(){
 const s={esfuerzo:0,mano:0,respira:0,mira:0,idle:0,fase:0,acabaPelea:0};let quiet=0;
 function step(dt,enabled,v,pelea,busqueda,armado=false){
  if(!Number.isFinite(dt)||dt<=0)return s;
  dt=Math.min(dt,.05);v=Number.isFinite(v)?v:0;
  if(!enabled){quiet=0;s.idle=s.fase=s.mano=s.respira=s.mira=s.esfuerzo=s.acabaPelea=0;return s;}
  if(pelea)s.acabaPelea=1.8;else s.acabaPelea=Math.max(0,s.acabaPelea-dt);
  const alerta=(Number.isFinite(busqueda)&&busqueda>=1)||s.acabaPelea>0;
  const carga=unit((v-3.5)/2.5);
  s.esfuerzo=unit(s.esfuerzo+dt*(carga*.16+(pelea ? .18 : 0)-(carga>0||pelea?0:.065)));
  s.fase+=dt;
  if(v>.18||pelea||alerta||armado){s.idle=0;quiet=0;s.mano=0;}
  else{
   s.idle+=dt;
   if(s.idle>=7.2){quiet+=dt;s.mano=quiet>=1.45?0:Math.sin(Math.PI*quiet/1.45)**2;if(quiet>=1.45){quiet=0;s.idle=0;}}
  }
  s.respira=!pelea&&!armado&&v<2 ? .036*s.esfuerzo*Math.sin(s.fase*5.4) : 0;
  s.mira=!pelea&&!armado&&alerta&&v<1 ? .17*Math.sin(s.fase*2.35) : 0;
  return s;
 }
 return {step};
}
export function brilloPiel32(base,esfuerzo){
 if(!Number.isFinite(base))return base;
 return Math.max(Math.min(base,.24),base-.15*unit(Number.isFinite(esfuerzo)?esfuerzo:0));
}
