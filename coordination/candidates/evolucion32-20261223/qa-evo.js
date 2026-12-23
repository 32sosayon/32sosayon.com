(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),out=[];
const q=window.__pk32;if(!q||!q.evo32){document.title='QA sin-gancho';return}
const e=q.evo32,st=e.estado,tecla=(c,t)=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}));
const pulsa=async c=>{tecla(c,'keydown');await w(80);tecla(c,'keyup');await w(200)};
// carga corriendo
const p0=q.J.pos.clone();q.mira.y=Math.PI;st.pulso=0;tecla('KeyW','keydown');tecla('ShiftLeft','keydown');let v0=0;const t0=performance.now();while(performance.now()-t0<5000){await w(40);q.mira.y=Math.PI;v0=Math.max(v0,Math.hypot(q.J.vel.x,q.J.vel.z))}
tecla('KeyW','keyup');tecla('ShiftLeft','keyup');out.push('carga='+st.pulso.toFixed(1)+',vBase='+v0.toFixed(2));await w(400);
// sin pulso lleno no cambia
await pulsa('KeyH');out.push('sinLleno='+e.forma);
// lleno: H sube
st.pulso=100;await pulsa('KeyH');out.push('H='+e.forma+':'+e.nombre);
// velocidad en forma 1
q.J.pos.copy(p0);q.J.vel.set(0,0,0);tecla('KeyW','keydown');tecla('ShiftLeft','keydown');let v1=0;const t1=performance.now();while(performance.now()-t1<4000){await w(40);q.mira.y=Math.PI;v1=Math.max(v1,Math.hypot(q.J.vel.x,q.J.vel.z))}
tecla('KeyW','keyup');tecla('ShiftLeft','keyup');out.push('vForma1='+v1.toFixed(2));await w(300);
// onda
const pa=st.pulso;await pulsa('KeyC');out.push('onda='+st.ondas+',gasto='+(pa-st.pulso).toFixed(1));
// táctil: tres toques en la mitad derecha
st.pulso=100;for(let i=0;i<3;i++){dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',clientX:innerWidth*.75,clientY:innerHeight*.5,bubbles:true}));await w(120)}
out.push('tresToques='+e.forma+':'+e.nombre);
st.pulso=100;await pulsa('KeyH');out.push('H='+e.forma+':'+e.nombre);
await w(1500);document.title='QAFOTO '+e.nombre;await w(1200);
// en la última, H vuelve a base; y el gasto vacía la forma
st.pulso=100;await pulsa('KeyH');out.push('vuelve='+e.forma);
st.pulso=100;await pulsa('KeyH');st.pulso=1.5;await w(3500);out.push('gastaYVuelve='+e.forma);
document.title='QA '+out.join(' | ')})()
