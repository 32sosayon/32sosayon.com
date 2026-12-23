// Candidato visual fauna/vegetación. 4 pruebas deterministas y sintaxis, no FPS/WebGL.
// Base vida.js 246cef06e9809b2d6e451cfa32fefe3ebe465ccd; real.js d4bdbb39947bd1a89e21044bfcdca41f463281a8.
// Hook vida: importar 4 funciones. Exponer vegetacion:(c)=>vegetacion32(NUM,real.nombre,c.k,c.ar).
// En bucle aves: const nv=cupoAves32(NUM,real.nombre,NV,{dentro,intenso:no,luz:cielo.u.uDi.value}),pv=perfilVida(NUM,real.nombre);aves.count=nv;
// Cambiar loop NV a nv, D.scale.setScalar(1.25) a D.scale.set(...escalaAve32(pv,i)); solo needsUpdate si nv y visible nv>0.
// Hook real.js: const arbres=vida.vegetacion?.(c)??c.ar; filtrar las variantes sobre arbres, mantener mallas existentes.
const norm = x => String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const roots = { '32':'costa', '27':'urbano', '509':'lluvia' };
const destinos = [
 ['costa',['la costanera','el muelle','valparaiso, el plan']],
 ['urbano',['santiago, alameda','avenida juanita','los angeles, downtown','tokio, shinjuku']],
 ['lluvia',['bajo la lluvia','seul, gangnam','hong kong, mong kok','osaka, dotonbori']]
];
const perfiles = {
 costa:{arboles:19,aves:14,road:[0,2,1],parque:[2,0,0,1],s:.88},
 urbano:{arboles:15,aves:8,road:[1,0,1],parque:[0,1,2,0],s:.83},
 lluvia:{arboles:23,aves:10,road:[1,0,2],parque:[0,1,1,2],s:1.04}
};
export function perfilVida(num,zona) {
 const key=destinos.find(([,labels])=>labels.includes(norm(zona)))?.[0] || (Object.hasOwn(roots,num)?roots[num]:'urbano');
 return key;
}
function hash(input){
 let h=2166136261; for(let i=0;i<input.length;i++){h=Math.imul(h^input.charCodeAt(i),16777619);} return h>>>0;
}
export function vegetacion32(num,zona,sector,base){
 const p=perfiles[perfilVida(num,zona)], used=new Set(), candidates=[];
 for(const a of base){
  if(!Array.isArray(a)||![a[0],a[1],a[2],a[3]].every(Number.isFinite)||a[2]<=0) continue;
  const id=Math.round(a[0]*100)+':'+Math.round(a[1]*100);
  if(used.has(id))continue;
  used.add(id);
  const h=hash([num,norm(zona),sector,id].join('|'));
  candidates.push({a,id,h});
 }
 candidates.sort((a,b)=>a.h-b.h||(a.id<b.id?-1:1));
 return candidates.slice(0,p.arboles).map(({a,h})=>{
  const pool=a[5]?p.road:p.parque;
  return [a[0],a[1],Math.max(.50,Math.min(1.70,a[2]*p.s*(.86+((h>>>8)%31)*.01))),a[3],pool[(h>>>18)%pool.length],a[5]];
 });
}
export function cupoAves32(num,zona,allocated,{dentro,intenso,luz}){
 if(dentro||intenso||!Number.isFinite(luz)||luz<=.15||!Number.isFinite(allocated))return 0;
 return Math.max(0,Math.min(perfiles[perfilVida(num,zona)].aves,Math.floor(allocated)));
}
export function escalaAve32(perfil,i){
 const a=(i%3)/2;
 return perfil==='costa'?[1.27+a*.21,.92,1.08+a*.17]:
 perfil==='lluvia'?[.83+a*.22,.83,.90+a*.13]:[.64+a*.26,.74,.78+a*.14];
}
