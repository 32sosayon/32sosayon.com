// Homografía de UI: DOM nativo proyectado sobre el plano del prop. No rasteriza apps ni sintetiza eventos.
const RATIO=.059/.117;
export function tallaPantalla32(r){
 if(!r||![r.left,r.top,r.width,r.height].every(Number.isFinite)||r.width<180||r.height<330)return null;
 const w=Math.floor(Math.min(220,(r.width-24)/1.04,(r.height-24)*RATIO/1.04));
 if(w<150)return null;return {w,h:Math.round(w/RATIO),escala:1.03}
}
const cruz=(a,b,c)=>(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);
export function proyectarPixel32(m,u,v){const q=m[3]*u+m[7]*v+m[15];if(!Number.isFinite(q)||q<.15)return null;return {x:(m[0]*u+m[4]*v+m[12])/q,y:(m[1]*u+m[5]*v+m[13])/q}}
export function pixelPantalla32(m,x,y,w,h){const a=m[0]-x*m[3],b=m[4]-x*m[7],c=x*m[15]-m[12],d=m[1]-y*m[3],e=m[5]-y*m[7],f=y*m[15]-m[13],den=a*e-b*d;if(!Number.isFinite(den)||Math.abs(den)<1e-6)return null;const u=(c*e-b*f)/den,v=(a*f-c*d)/den;return [u,v].every(Number.isFinite)&&u>=-.001&&v>=-.001&&u<=w+.001&&v<=h+.001?{u,v}:null}
export function matrizPantalla32(p,t,r){
 if(!Array.isArray(p)||p.length!==4||!t||!r||![t.w,t.h,r.left,r.top,r.width,r.height].every(Number.isFinite)||t.w<150||t.h<295||p.some(q=>!q||![q.x,q.y].every(Number.isFinite)||q.x<r.left+2||q.y<r.top+2||q.x>r.left+r.width-2||q.y>r.top+r.height-2))return null;
 if(p.some((a,i)=>cruz(a,p[(i+1)%4],p[(i+2)%4])<1))return null;
 const [a,b,c,d]=p,dx1=b.x-c.x,dx2=d.x-c.x,dx3=a.x-b.x+c.x-d.x,dy1=b.y-c.y,dy2=d.y-c.y,dy3=a.y-b.y+c.y-d.y,den=dx1*dy2-dx2*dy1;
 let g=0,h=0;if(Math.abs(dx3)+Math.abs(dy3)>1e-6){if(Math.abs(den)<1e-6)return null;g=(dx3*dy2-dx2*dy3)/den;h=(dx1*dy3-dx3*dy1)/den}
 if([1,1+g,1+h,1+g+h].some(q=>!Number.isFinite(q)||q<.2||q>5))return null;
 const m=[(b.x-a.x+g*b.x)/t.w,(b.y-a.y+g*b.y)/t.w,0,g/t.w,(d.x-a.x+h*d.x)/t.h,(d.y-a.y+h*d.y)/t.h,0,h/t.h,0,0,1,0,a.x,a.y,0,1];
 // Escala métrica mínima (sesgo o perspectiva excesivos -> overlay accesible).
 for(const [u,v] of [[0,0],[t.w,0],[t.w,t.h],[0,t.h],[t.w/2,t.h/2]]){
  const q=m[3]*u+m[7]*v+1,o=proyectarPixel32(m,u,v);if(!o)return null;
  const A=(m[0]-o.x*m[3])/q,B=(m[4]-o.x*m[7])/q,C=(m[1]-o.y*m[3])/q,D=(m[5]-o.y*m[7])/q;
  const suma=A*A+B*B+C*C+D*D,det=A*D-B*C,smin=Math.sqrt(Math.max(0,(suma-Math.sqrt(Math.max(0,suma*suma-4*det*det)))/2));
  if(!Number.isFinite(smin)||smin<1.001)return null
 }
 return m;
}
