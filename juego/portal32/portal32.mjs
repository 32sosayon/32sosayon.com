// Deformación geométrica VFX reversible, no modifica física ni representa una tecnología física.
export function deformarEspacioVisual32({p,centro=[0,0,0],radio=10,intensidad=1}){
 const v=x=>Array.isArray(x)&&x.length===3&&x.every(n=>Number.isFinite(n)&&Math.abs(n)<=100000);
 if(!v(p)||!v(centro)||!Number.isFinite(radio)||radio<=0||radio>1000||!Number.isFinite(intensidad)||Math.abs(intensidad)>Math.PI)throw Error("parámetros visuales inválidos");
 let x=p[0]-centro[0],z=p[2]-centro[2],r=Math.hypot(x,z);
 if(r>=radio||r<1e-12||intensidad===0)return [...p];
 const t=intensidad*(1-r/radio)**2,c=Math.cos(t),s=Math.sin(t);
 return [centro[0]+c*x-s*z,p[1],centro[2]+s*x+c*z];
}
