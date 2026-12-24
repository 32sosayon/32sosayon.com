// Tecla virtual silenciosa: ensayo de manipulación, unidades SI, parámetros ilustrativos.
export const TECLA32=Object.freeze({masa:.035,k:95,c:.8,recorrido:.009,fuerzaMax:2.0,dt:.001});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function pasoTecla32(estado,fuerza,p=TECLA32){
 if(!estado||![estado.x,estado.v,fuerza,p.masa,p.k,p.c,p.recorrido,p.fuerzaMax,p.dt].every(Number.isFinite)||p.masa<=0||p.k<=0||p.c<0||p.recorrido<=0||p.fuerzaMax<=0||p.dt<=0||p.dt>.002||estado.x<0||estado.x>p.recorrido)throw Error('parámetro de contacto inválido');
 if(fuerza<0||fuerza>p.fuerzaMax)throw Error('límite de fuerza de simulación');
 const a=(fuerza-p.k*estado.x-p.c*estado.v)/p.masa;
 let v=estado.v+a*p.dt,x=estado.x+v*p.dt;
 if(x<0){x=0;v=Math.max(0,v)}if(x>p.recorrido){x=p.recorrido;v=Math.min(0,v)}
 return {x,v,energia:.5*p.k*x*x+.5*p.masa*v*v,simulacion:true};
}
export function ensayoTecla32({fuerza=.65,pasos=1500}={}){
 if(!Number.isInteger(pasos)||pasos<1||pasos>5000)throw Error('presupuesto de pasos');
 let s={x:0,v:0},maximo=0,energiaMax=0,datos=[];
 for(let i=0;i<pasos;i++){const f=i<pasos*.5?fuerza:0;s=pasoTecla32(s,f);maximo=Math.max(maximo,s.x);energiaMax=Math.max(energiaMax,s.energia);if(i%10===0)datos.push({t:i*TECLA32.dt,x:s.x,energia:s.energia,fuerza:f})}
 return {estado:s,maximo,energiaMax,datos,simulacion:true,sinAudio:true};
}