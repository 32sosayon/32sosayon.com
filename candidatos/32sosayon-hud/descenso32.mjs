// Candidato descenso geográfico: 17 tests matemáticos. Base espacio.js y juego/real vigentes; requiere rebase de NPC.
// Raycast desde rect(canvas), aceptar intersección positiva; aplicar quaternion inverso antes geo32.
// aterrizar: destino32 valida Tierra y lat dentro Mercator. Mantener lat/lon exactas al cargar, sin geolocalizar usuario.
// real.entrar: calle32(ce) proyección más cercana y rechazo si >80m; NO caer al origen sin mapa.
// tesX32 solo en URL tile, no envolver geometría/cache; coord devuelve lon32. Falta rollback transaccional si mapa anterior destruido.
// No prometer mapas reales de otros planetas.
export const lon32=x=>((x+180)%360+360)%360-180;
export function rayo32(o,d,c,r){if(![...o,...d,...c,r].every(Number.isFinite)||r<=0)return null;const a=d.reduce((s,x)=>s+x*x,0);if(a<1e-12)return null;const p=o.map((x,i)=>x-c[i]),b=p.reduce((s,x,i)=>s+x*d[i],0),q=p.reduce((s,x)=>s+x*x,0)-r*r,h=b*b-a*q;if(h<0)return null;const f=Math.sqrt(h),t=(-b-f)/a,u=(-b+f)/a,k=t>=0?t:u>=0?u:NaN;return Number.isFinite(k)?p.map((x,i)=>(x+k*d[i])/r):null}
export function geo32(n){if(!n.every(Number.isFinite)||Math.hypot(...n)<1e-12)return null;const l=Math.hypot(...n);return {lat:Math.asin(Math.max(-1,Math.min(1,n[1]/l)))*180/Math.PI,lon:Math.hypot(n[0],n[2])<1e-10?0:lon32(Math.atan2(-n[2],n[0])*180/Math.PI)}}
export function destino32(lat,lon){if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>84)return null;return Object.freeze({lat,lon:lon32(lon)})}
export function tesX32(x,k=16384){return ((x%k)+k)%k}
export function calle32(ce){let best=null,dist=Infinity;for(const c of ce)for(const [a,b,d,e,w] of c.ca){if(w<5)continue;const dx=d-a,dz=e-b,l=dx*dx+dz*dz;if(l<144)continue;const t=Math.max(0,Math.min(1,-(a*dx+b*dz)/l)),x=a+dx*t,z=b+dz*t,s=Math.hypot(x,z);if(s<dist){dist=s;best={x,z,dir:Math.atan2(dx,dz),ancho:w,desvio:s}}}return dist<=80?best:null}
