// Candidato interiores, 30 aserciones con Three simulado, no WebGL.
// real.js base d4bdbb39947bd1a89e21044bfcdca41f463281a8: integrar elegibilidad al abrir/cerca/piso,
// validar muebles por grupo antes de instanciar, transición de planta atómica, cerrar cancela ascensor,
// corregir rayos paralelos de shader fachada usando t=1e5 para denominador casi cero y t=max(0,min).
// No abre todos los edificios ni reconstruye interiores privados reales. Validar recorrido, FPS y GLSL.
export const TOPE_MUEBLES32=360;
const fin=v=>Number.isFinite(v);
const cruz=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const punto=p=>Array.isArray(p)&&p.length>=2&&fin(p[0])&&fin(p[1]);
function dentro(r,x,z){let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if(r[i][1]>z!==r[j][1]>z&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;return c}
function toca(a,b,c,d){
 const x=cruz(a,b,c),y=cruz(a,b,d),z=cruz(c,d,a),w=cruz(c,d,b);
 return x*y<=0&&z*w<=0&&Math.min(a[0],b[0])<=Math.max(c[0],d[0])&&Math.min(c[0],d[0])<=Math.max(a[0],b[0])&&Math.min(a[1],b[1])<=Math.max(c[1],d[1])&&Math.min(c[1],d[1])<=Math.max(a[1],b[1]);
}
const cache=new WeakMap();
export function interiorElegible32(B){
 if(!B||typeof B!=='object')return false;
 if(cache.has(B))return cache.get(B);
 const r=B.r,n=r?.length,pu=B.pu;
 let ok=Array.isArray(r)&&n>=3&&n<=128&&r.every(punto)&&Array.isArray(B.hu)&&B.hu.length===0&&B.y0===0&&Number.isInteger(B.n)&&B.n>=1&&B.n<=120&&Number.isInteger(pu)&&pu>=0&&pu<n&&fin(B.du)&&fin(B.cx)&&fin(B.cz);
 if(ok){
  let a=0;for(let i=0;i<n;i++){const p=r[i],q=r[(i+1)%n];if(dist(p,q)<.05){ok=false;break}a+=p[0]*q[1]-p[1]*q[0]}
  const l=dist(r[pu],r[(pu+1)%n]);
  ok=ok&&a/2>=16&&a/2<=3500&&l>=2.2&&B.du>=.75&&B.du<=l-.75;
 }
 if(ok)for(let i=0;i<n&&ok;i++)for(let j=i+1;j<n;j++){
  if(j===i+1||i===0&&j===n-1)continue;
  if(toca(r[i],r[(i+1)%n],r[j],r[(j+1)%n])){ok=false;break}
 }
 cache.set(B,!!ok);return !!ok;
}
function rectDentro(r,a){
 const [x0,z0,x1,z1]=a,v=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
 if(!v.every(p=>dentro(r,...p)))return false;
 for(let i=0;i<r.length;i++)for(let j=0;j<4;j++)if(toca(r[i],r[(i+1)%r.length],v[j],v[(j+1)%4]))return false;
 return true;
}
const solapa=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]&&a[4]<b[5]&&a[5]>b[4];
export function grupoMuebles32(r,puertas,x,z,partes,ocupados=[],usados=0){
 if(!Array.isArray(r)||r.length<3||r.length>128||!r.every(punto)||!Array.isArray(puertas)||!puertas.every(punto)||!fin(x)||!fin(z)||!Array.isArray(partes)||partes.length<1||partes.length>96||!Number.isInteger(usados)||usados<0||usados+partes.length>TOPE_MUEBLES32)return null;
 const nuevas=[];
 for(const p of partes){
  if(!Array.isArray(p)||p.length<7||!p.slice(0,6).every(fin))return null;
  const [dx,y,dz,w,h,d,col,ch]=p;
  if(!(w>0&&h>0&&d>0&&y>=0&&y+h<=2.8&&Array.isArray(col)&&col.length===3&&col.every(fin)))return null;
  const a=[x+dx-w/2,z+dz-d/2,x+dx+w/2,z+dz+d/2,y,y+h];
  if(!a.every(fin)||!rectDentro(r,a))return null;
  if(puertas.some(v=>a[0]<v[0]+.75&&a[2]>v[0]-.75&&a[1]<v[1]+.9&&a[3]>v[1]-.9))return null;
  if(ch!==0){if(ocupados.some(b=>solapa(a,b)))return null;nuevas.push(a)}
 }
 return nuevas;
}
export function rayoHabitacion32(o,d,b){
 if(!Array.isArray(o)||!Array.isArray(d)||!Array.isArray(b)||o.length!==3||d.length!==3||b.length!==3||![...o,...d,...b].every(fin)||b.some(k=>k<=0))return null;
 const O=[o[0],Math.max(-b[1]+.001,Math.min(b[1]-.001,o[1])),o[2]];
 const D=[d[0],d[1],Math.max(d[2],.05)];
 const ts=[0,1].map(i=>Math.abs(D[i])<1e-4?1e5:(Math.sign(D[i])*b[i]-O[i])/D[i]);ts.push(b[2]/D[2]);
 const t=Math.max(0,Math.min(...ts));return {t,cara:ts.indexOf(Math.min(...ts)),h:O.map((v,i)=>v+D[i]*t)};
}
