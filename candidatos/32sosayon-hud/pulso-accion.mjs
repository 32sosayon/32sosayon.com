// Candidato postura y enfoque visual, 5 grupos de pruebas. No time-scale físico ni cambio hitbox.
// Rebase manual sobre última fuente. Importar crearPulsoAccion32; junto a let tiro declarar:
// const pulsoAccion32=crearPulsoAccion32(), reducido32=matchMedia('(prefers-reduced-motion: reduce)');
// const aPie32=()=>modo==='juego'&&!enEsp&&!J.enAuto&&!J.sec&&!J.silla&&!sis?.abierto&&!sube;
// const entradaPulso32=(accion)=>accion==='postura'?pulsoAccion32.cambiarAgachado(aPie32()):pulsoAccion32.activarFoco(aPie32(),reducido32.matches);
// KeyB/KeyZ sin repeat y aPie32, no en INPUT/TEXTAREA/SELECT, llama entradaPulso32.
// Al inicio paso(dt): const vis32=pulsoAccion32.paso(dt,{ok:aPie32(),suelo:!(J.alt>.015),reducido:reducido32.matches});
// Después andar: if(vis32.pose>.002&&J.obj.children[0]){const q=vis32.pose;gira('Spine',1,0,0,.16*q);for(const lado of ['Left','Right']){gira(lado+'UpLeg',1,0,0,-.25*q);gira(lado+'Leg',1,0,0,.42*q);}J.obj.children[0].position.y-=.19*q;}
// Cámara pie -0.21*pose; amplitud vaivén * (1-.7*vis32.foco); FOV 56+vel-5*vis32.foco;
// Botones táctiles separados Agacharse/Enfoque dentro contenedor activo sin interceptar joystick; verificar layout.
// Reconciliar con candidatos impulso/cámara; no acumular poses sin pruebas.
export function crearPulsoAccion32(){
 let abajo=false,pose=0,energia=1,resta=0,espera=0,mezcla=0;
 const resultado={pose:0,energia:1,foco:0,agachado:false};
 return {
  cambiarAgachado(ok){if(!ok)return false;abajo=!abajo;return true;},
  activarFoco(ok,reducido){if(!ok||reducido||espera>0||resta>0||energia<.6)return false;resta=1.2;energia-=.6;espera=2.5;return true;},
  paso(dt,{ok,suelo,reducido}){
   const k=Number.isFinite(dt)?Math.max(0,Math.min(.05,dt)):0;
   if(!ok){abajo=false;resta=0;pose=0;mezcla=0;}
   if(reducido){resta=0;mezcla=0;}
   if(resta<=0)energia=Math.min(1,energia+.18*k);
   resta=Math.max(0,resta-k);espera=Math.max(0,espera-k);
   const destino=ok&&suelo&&abajo?1:0;
   pose+=(destino-pose)*(1-Math.exp(-14*k));
   if(!reducido)mezcla+=((resta>0?Math.min(1,resta/.22):0)-mezcla)*(1-Math.exp(-11*k));
   resultado.pose=pose;resultado.energia=energia;resultado.agachado=!!destino;resultado.foco=mezcla;
   return resultado;
  }
 };
}
