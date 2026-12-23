(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),out=[];
const q=window.__pk32;if(!q){document.title='QA sin-gancho';return}
const tecla=(c,t)=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c==='ShiftLeft'?'Shift':c===' '?' ':c,bubbles:true}));
const p0=q.J.pos.clone();const pk=q.parkour32;
const reset=ang=>{q.J.pos.copy(p0);q.J.vel.set(0,0,0);q.J.alt=0;q.J.vy=0;q.mira.y=ang};
const dist=(ang)=>{const f=[-Math.sin(ang),-Math.cos(ang)];return (q.J.pos.x-p0.x)*f[0]+(q.J.pos.z-p0.z)*f[1]};
const mantener=async(ang,ms,cada)=>{let a=0;const t0=performance.now();while(performance.now()-t0<ms){await w(40);a=Math.max(a,q.J.alt||0);q.mira.y=ang;if(cada)await cada()}return a};
const corrida=async(ang,corre,ms)=>{reset(ang);tecla('KeyW','keydown');if(corre)tecla('ShiftLeft','keydown');const a=await mantener(ang,ms);tecla('KeyW','keyup');tecla('ShiftLeft','keyup');await w(500);return {d:dist(ang),a}};
const libres=[];for(const a of [Math.PI,0,Math.PI/2,-Math.PI/2]){const r=await corrida(a,true,5000);if(r.d>7.6)libres.push(a)}
if(libres.length<2){document.title='QA caminos-libres='+libres.length;return}const ang=libres[0],ang2=libres[1];out.push('libres='+libres.length);
const f=[-Math.sin(ang),-Math.cos(ang)],caja=(dd,h,g)=>{const cx=p0.x+f[0]*dd,cz=p0.z+f[1]*dd,hx=Math.abs(f[0])>.5?g:1,hz=Math.abs(f[0])>.5?1:g;return [cx-hx,cz-hz,cx+hx,cz+hz,h]};
pk.agregar(caja(4.8,.8,.2));
let s0=pk.saltos,c=await corrida(ang,false,14000);out.push('camina:d='+c.d.toFixed(2)+',saltos='+(pk.saltos-s0));
s0=pk.saltos;c=await corrida(ang,true,6000);out.push('corre:d='+c.d.toFixed(2)+',saltos='+(pk.saltos-s0)+',alto='+c.a.toFixed(2));
// tacto emulado: palanca táctil empujada al tope (corre) por eventos de puntero reales sobre #pal
const tac=document.getElementById('tac'),pal=document.getElementById('pal');tac.hidden=false;tac.style.display='block';pal.setPointerCapture=()=>{};
reset(ang);s0=pk.saltos;const r=pal.getBoundingClientRect();pal.dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,clientX:r.left+60,clientY:r.top+8,bubbles:true}));
const at=await mantener(ang,6000);pal.dispatchEvent(new PointerEvent('pointerup',{pointerId:7,bubbles:true}));await w(500);
out.push('tacto:d='+dist(ang).toFixed(2)+',saltos='+(pk.saltos-s0)+',alto='+at.toFixed(2));tac.style.display='';
// muro de 1,8 m en otro camino libre: corriendo choca; saltando contra él, trepa
{const g=[-Math.sin(ang2),-Math.cos(ang2)],cx=p0.x+g[0]*4.8,cz=p0.z+g[1]*4.8,hx=Math.abs(g[0])>.5?.25:1,hz=Math.abs(g[0])>.5?1:.25;pk.agregar([cx-hx,cz-hz,cx+hx,cz+hz,1.8]);
reset(ang2);tecla('KeyW','keydown');tecla('ShiftLeft','keydown');await mantener(ang2,5000);
const dChoca=dist(ang2);let t0=pk.trepadas;
tecla('Space','keydown');await w(60);tecla('Space','keyup');const at2=await mantener(ang2,4000);tecla('KeyW','keyup');tecla('ShiftLeft','keyup');await w(500);
out.push('muro:choca='+dChoca.toFixed(2)+',trepadas='+(pk.trepadas-t0)+',alto='+at2.toFixed(2)+',pasa='+(dist(ang2)>5.1));}
// caída fuerte en movimiento: rueda y sigue
reset(ang);q.J.pos.x-=f[0]*1;q.J.pos.z-=f[1]*1;let r0=pk.rodadas;tecla('KeyW','keydown');await w(400);q.J.alt=3;q.J.vy=-8;await mantener(ang,2500);tecla('KeyW','keyup');await w(300);
out.push('caida:rodadas='+(pk.rodadas-r0));
document.title='QA '+out.join(' | ')})()
