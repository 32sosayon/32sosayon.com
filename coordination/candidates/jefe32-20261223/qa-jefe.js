(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),out=[];
const q=window.__pk32;if(!q||!q.jefe32||!q.evo32){document.title='QA sin-gancho';return}
const e=q.evo32,st=e.estado,j=q.jefe32,js=j.estado,g=j.grupo,J=q.J,tecla=(c,t)=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}));
const pulsa=async c=>{tecla(c,'keydown');await w(80);tecla(c,'keyup');await w(200)};
const dist=()=>Math.hypot(g.position.x-J.pos.x,g.position.z-J.pos.z);
// dirección de carrera (para la embestida y la foto)
const p0=J.pos.clone();q.mira.y=Math.PI;tecla('KeyW','keydown');tecla('ShiftLeft','keydown');const t0=performance.now();while(performance.now()-t0<1500){await w(40);q.mira.y=Math.PI}
tecla('KeyW','keyup');tecla('ShiftLeft','keyup');await w(500);const dx=J.pos.x-p0.x,dz=J.pos.z-p0.z,dl=Math.hypot(dx,dz)||1,ux=dx/dl,uz=dz/dl;J.pos.copy(p0);J.vel.set(0,0,0);
// 1) aparece al subir de forma
st.pulso=100;await pulsa('KeyH');await w(300);out.push('aparece='+j.vivo+':'+js.ultimo+',d='+dist().toFixed(1));
// 2) se acerca y dispara; las esferas pegan
const d0=dist();{const t=performance.now();while(performance.now()-t<30000&&!(js.impactos&&js.disparos>=2&&d0-dist()>3))await w(200)}out.push('acerca='+(d0-dist()).toFixed(1)+',disparos='+js.disparos+',impactos='+js.impactos);
// 3) onda hacia el jefe
st.pulso=100;J.dir=Math.atan2(g.position.x-J.pos.x,g.position.z-J.pos.z);const v0=js.vida;await pulsa('KeyC');await w(1500);out.push('onda='+js.por.onda+',vida='+v0.toFixed(0)+'>'+js.vida.toFixed(0));
// 4) golpe cercano
g.position.set(J.pos.x+ux*1.5,g.position.y,J.pos.z+uz*1.5);const v1=js.vida;await pulsa('KeyV');out.push('golpe='+js.por.golpe+',vida='+v1.toFixed(0)+'>'+js.vida.toFixed(0));
// 5) embestida corriendo
J.vel.set(0,0,0);g.position.set(J.pos.x+ux*3.2,g.position.y,J.pos.z+uz*3.2);js.espera=9;q.mira.y=Math.PI;tecla('KeyW','keydown');tecla('ShiftLeft','keydown');const t2=performance.now();while(performance.now()-t2<2500&&!js.por.embestida){await w(30);q.mira.y=Math.PI}
tecla('KeyW','keyup');tecla('ShiftLeft','keyup');out.push('embestida='+js.por.embestida);await w(400);
// 6) fases
j.danar(200);out.push('fase2='+js.fase+':'+js.ultimo);j.danar(200);out.push('fase3='+js.fase+':'+js.ultimo);
J.vel.set(0,0,0);g.position.set(J.pos.x+ux*5,g.position.y,J.pos.z+uz*5);js.espera=9;await w(1800);document.title='QAFOTO '+js.ultimo;await w(1500);
// 7) derrota
j.danar(300);{const t=performance.now();while(performance.now()-t<20000&&j.vivo)await w(200)}out.push('derrota='+js.derrotas+',vivo='+j.vivo);
// 8) J lo llama y lo retira
await pulsa('KeyJ');const a=j.vivo;await pulsa('KeyJ');out.push('J='+a+'/'+j.vivo);
// 9) táctil: mantener en la mitad derecha lanza la onda
if(!e.forma){st.pulso=100;e.subir()}st.pulso=100;const o0=st.ondas;const x=innerWidth*.75,y=innerHeight*.5;dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',pointerId:7,clientX:x,clientY:y,bubbles:true}));await w(650);dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',pointerId:7,clientX:x,clientY:y,bubbles:true}));await w(200);out.push('mantener='+(st.ondas-o0));
document.title='QA '+out.join(' | ')})()
