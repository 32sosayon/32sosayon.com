// Candidato animación 32SOSAYON, 6/6 pruebas de lógica y hook; no WebGL.
// Base juego.js SHA256 8b560d0e8104caa93dacac557c986b03c0fe60fa22a5f545917b8c8f18a6f854.
// Antes de aplicar, verificar hash. Importar crearImpulso y poseImpulso desde este módulo.
// Antes de "let tiro = false;": const impulso32=crearImpulso();
// function atacarVisual32(){const puno=!crimen.arma;const hecho=crimen.ataca();if(hecho&&puno&&!J.alt&&modo==='juego')impulso32.pulso();return hecho;}
// Cambiar solo las 3 llamadas crimen.ataca() DESPUÉS de let tiro = false; por atacarVisual32().
// Antes de "J.alt = 0; if (J.vy < -7)" añadir "if (J.vy < -1.2) impulso32.contacto(J.vy);"
// Después de andar(dt, ...(se || [])); y antes de for (const k:
// const p32=impulso32.paso(dt,J.alt||0,J.vy||0,!!sube,!!(se||J.enAuto||J.sec||J.silla||sis?.abierto||modo!=='juego'&&!sube));
// if(J.obj.children[0])poseImpulso(p32,gira,J.obj.children[0]);
// Preservar lógica de daño, cooldown y controles. Falta comprobar pose en movimiento en la partida real.
const limit=(v,max=1)=>Math.max(0,Math.min(max,Number.isFinite(v)?v:0));
const smooth=(x)=>{x=limit(x);return x*x*(3-2*x)};
const P=[.31,.33,.43];
export function crearImpulso(){
 let tick=0, golpe=-10, combo=-1, tos=-10, aterriza=-10, fuerza=0;
 const pose={tipo:'suelo',salto:0,caida:0,vuelo:0,impacto:0,puno:0,lado:1,paso:0};
 function pulso(){combo=tick-golpe<.84?(combo+1)%3:0; golpe=tick;}
 function contacto(vy){fuerza=limit((-vy-1.2)/5.4); if(fuerza>0)aterriza=tick;}
 function paso(dt,alt,vy,volando,bloqueado){
  tick+=limit(dt,.05);
  if(bloqueado){golpe=aterriza=-10;combo=-1;tos=-10;}
  if(volando&&!bloqueado){if(tos<0)tos=tick;}else tos=-10;
  pose.vuelo=tos>=0?smooth((tick-tos)/.42):0;
  pose.salto=!bloqueado&&!volando&&alt>.012?smooth(vy/3.6):0;
  pose.caida=!bloqueado&&!volando&&alt>.012?smooth(-vy/3.8):0;
  const u=(tick-golpe)/(P[combo]||1), i=(tick-aterriza)/.30;
  pose.impacto=!volando&&alt<.012?fuerza*smooth(i/.20)*(1-smooth((i-.20)/.80)):0;
  pose.puno=!volando&&alt<.012&&u>=0&&u<1?smooth(u/.32)*(1-smooth((u-.32)/.68)):0;
  pose.lado=combo===1?-1:1;pose.paso=combo;
  pose.tipo=volando&&!bloqueado?'vuelo':pose.caida?'caida':pose.salto?'salto':pose.impacto?'aterrizaje':pose.puno?'golpe':'suelo';
  return pose;
 }
 return {pulso,contacto,paso};
}
export function poseImpulso(p,gira,root){
 const a=p.salto,c=p.caida,f=p.vuelo,i=p.impacto,h=p.puno;
 if(!(a||c||f||i||h))return;
 root.position.y-=.075*i;
 gira('Spine',1,0,0,-.10*a+.11*c+.19*i+.24*f);
 for(const n of ['Left','Right']){
  const l=n==='Left'?1:-1;
  gira(n+'UpLeg',1,0,0,.13*c-.17*i+.12*f);
  gira(n+'Leg',1,0,0,-.11*c+.32*i-.09*f);
  gira(n+'Arm',0,0,1,l*(.24*c+.15*f));
  gira(n+'Arm',1,0,0,-.13*a+.28*f);
 }
 if(h){
  const n=p.lado>0?'Right':'Left';
  gira('Spine1',0,1,0,p.lado*h*(p.paso===2?.48:.32));
  gira(n+'Arm',1,0,0,-h*(p.paso===2?1.22:1.05));
  gira(n+'ForeArm',1,0,0,-.16*h);
 }
}
