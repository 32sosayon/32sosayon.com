// Candidato azotea sobre piso transaccional de interiores. 12 comprobaciones, no WebGL.
// En real.js importar, calcular salidas antes de aceptar azotea; si vacío, mantener planta anterior.
// A.salidas32 y aterrizaje32 validados; activar ascensor solo si salida existe y planta en [0,B.n].
// Usar aterrizaje32 en lugar de x+1.6 fijo; salidas dentro del techo y separadas del elevador/parapeto.
const fin=Number.isFinite;
function dentro(r,x,z){let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if(r[i][1]>z!==r[j][1]>z&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;return c}
function borde(r,x,z){let m=Infinity;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;m=Math.min(m,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t))}return m}
export function salidasAzotea32(B,asc){
 const r=B?.r;
 if(!Array.isArray(r)||r.length<3||r.length>128||!r.every(p=>Array.isArray(p)&&fin(p[0])&&fin(p[1]))||B.y0!==0||!Array.isArray(B.hu)||B.hu.length||!Number.isInteger(B.n)||B.n<1||!Array.isArray(asc)||!fin(asc[0])||!fin(asc[1])||!dentro(r,...asc))return [];
 const salida=[];
 for(const d of [1.65,2,2.35])for(let i=0;i<8;i++){
  const a=i*Math.PI/4,x=asc[0]+Math.cos(a)*d,z=asc[1]+Math.sin(a)*d;
  if(!dentro(r,x,z)||borde(r,x,z)<.45)continue;
  if(Math.hypot(Math.max(0,Math.abs(x-asc[0])-.85),Math.max(0,Math.abs(z-asc[1])-.85))<.4)continue;
  if(salida.some(p=>Math.hypot(x-p[0],z-p[1])<.8))continue;
  salida.push([x,z]);if(salida.length===4)return salida;
 }
 return salida;
}
