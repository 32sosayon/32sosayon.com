// Distancia cercana, transición por velocidad y movimiento reducido. No cambia físicas.
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
export function encuadre32({aspecto,velocidad=0,auto=false,reducido=false}={}){
 if(!Number.isFinite(aspecto)||aspecto<=0||!Number.isFinite(velocidad))throw Error('Encuadre inválido');
 const vertical=aspecto<.85,v=cl(velocidad,0,12);
 if(auto)return {distancia:vertical?7:5.3,altura:1.35,lado:0};
 return {distancia:(vertical?2.48:1.84)+(reducido?0:.38*v/12),altura:vertical?1.40:1.47,lado:vertical?.16:.32};
}
const perfiles={
 '32':{nombre:'Siete mareas',tonos:[.77,.55,.92,.64,.08,.48,.81],radio:8.5,onda:1.7,ramas:12,espiral:1.4,orbe:2.7,alza:5},
 '27':{nombre:'Pulso GS',tonos:[.06,.12,.01,.57,.10,.02,.63],radio:9,onda:.5,ramas:8,espiral:.45,orbe:2.1,alza:1.5},
 '509':{nombre:'Noche LF',tonos:[.65,.52,.80,.60,.90,.55,.72],radio:7.6,onda:.8,ramas:10,espiral:.7,orbe:2.35,alza:2.5}
};
export function perfilConcierto32(id){ const p=perfiles[String(id)];if(!p)throw Error('Artista no reconocido');return {...p,tonos:[...p.tonos]};}
