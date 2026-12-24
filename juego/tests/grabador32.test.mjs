import {crearGrabador32} from '../grabador32.mjs';
async function pruebasGrabador32(f){
 let n=0,takes=0,stops=0,events=[];const ok=x=>{if(!x)throw Error("test grabador "+n);n++};
 class B{constructor(parts){this.size=parts.reduce((s,p)=>s+(p.size??p.length??0),0)}}
 let canvas={captureStream(){takes++;return{getVideoTracks:()=>[{stop(){stops++}}]}}},M=class{constructor(t){this.tracks=t}},R=class{constructor(){this.mimeType="video/webm";this.state="inactive"}start(){this.state="recording"}stop(){this.state="inactive";this.ondataavailable({data:new B(["abc"])});this.onstop()}};
 let g=f({canvas,MediaRecorderCtor:R,MediaStreamCtor:M,BlobCtor:B,limiteSeg:2,notificar:x=>events.push(x)});ok(takes===0&&!g.estado().grabando);let a=g.iniciar();ok(takes===1&&g.estado().grabando);let threw=false;try{g.iniciar()}catch{threw=true}ok(threw);let r=await a.detener();ok(r.bytes===3&&r.blob.size===3&&!r.audio);ok(stops===1&&!g.estado().grabando);ok(events.includes("Clip listo"));threw=false;try{g.iniciar({fps:120})}catch{threw=true}ok(threw);threw=false;try{g.iniciar({audioElemento:{currentSrc:"https://ejemplo.org/x.mp3"},autorizado:true})}catch{threw=true}ok(threw);return n
}
console.log(await pruebasGrabador32(crearGrabador32)+' pruebas de grabación con mocks aprobadas');
