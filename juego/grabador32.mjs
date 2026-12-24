// Captura manual del canvas y, si se selecciona, audio local autorizado. Sin red ni grabación de micrófono.
export function crearGrabador32({canvas,MediaRecorderCtor=globalThis.MediaRecorder,MediaStreamCtor=globalThis.MediaStream,BlobCtor=globalThis.Blob,limiteSeg=30,maxBytes=50*1024*1024,notificar=()=>{}}){
 if(!canvas||typeof canvas.captureStream!=="function"||typeof MediaRecorderCtor!=="function"||typeof MediaStreamCtor!=="function"||typeof BlobCtor!=="function"||!Number.isInteger(limiteSeg)||limiteSeg<1||limiteSeg>60||!Number.isSafeInteger(maxBytes)||maxBytes<1024||maxBytes>100*1024*1024)throw Error("Grabador no disponible");
 let actual=null;
 function iniciar({fps=24,audioElemento=null,autorizado=false}={}){
  if(actual)throw Error("Ya hay una grabación");if(![12,24,30].includes(fps))throw Error("FPS fuera de presupuesto");
  if(audioElemento&&(!autorizado||typeof audioElemento.captureStream!=="function"||typeof audioElemento.currentSrc!=="string"||!audioElemento.currentSrc.startsWith("blob:")))throw Error("Audio local autorizado requerido");
  let tracks=[],rec,temporizador,bytes=0,partes=[],motivo="usuario",fallo=null,resolve,reject;
  const resultado=new Promise((a,b)=>{resolve=a;reject=b});resultado.catch(()=>{});
  function cerrar(){clearTimeout(temporizador);for(const t of tracks)try{t.stop()}catch{};try{audioElemento?.pause()}catch{}}
  function fin(){if(actual?.rec!==rec)return;actual=null;cerrar();if(fallo){reject(fallo);notificar("Grabación fallida");return}if(!partes.length){reject(Error("No se capturaron datos"));notificar("Sin datos");return}const blob=new BlobCtor(partes,{type:rec.mimeType||"video/webm"});resolve({blob,bytes,duracionLimiteSeg:limiteSeg,motivo,audio:!!audioElemento});notificar("Clip listo")}
  function detener(razon="usuario"){motivo=razon;if(rec?.state!=="inactive"){try{rec.stop()}catch(e){fallo=e;fin()}}return resultado}
  try{tracks=[...canvas.captureStream(fps).getVideoTracks()];if(tracks.length!==1)throw Error("No hay pista de video válida");
   if(audioElemento){const aud=audioElemento.captureStream().getAudioTracks();tracks.push(...aud);if(aud.length!==1)throw Error("No se pudo capturar el audio local")}
   const stream=new MediaStreamCtor(tracks),opts=MediaRecorderCtor.isTypeSupported?.("video/webm;codecs=vp8,opus")?{mimeType:"video/webm;codecs=vp8,opus",videoBitsPerSecond:2500000,audioBitsPerSecond:128000}:{videoBitsPerSecond:2500000};
   rec=new MediaRecorderCtor(stream,opts);rec.ondataavailable=e=>{if(!e.data||e.data.size<=0)return;if(bytes+e.data.size>maxBytes){fallo=Error("Se excedió el tamaño máximo");detener("limite_bytes");return}bytes+=e.data.size;partes.push(e.data)};rec.onstop=fin;rec.onerror=()=>{fallo=Error("Error de grabación");if(rec.state!=="inactive")detener("error");else fin()};
   actual={rec,resultado,detener};rec.start(1000);temporizador=setTimeout(()=>detener("limite_tiempo"),limiteSeg*1000);notificar("Grabando");return {resultado,detener}
  }catch(e){actual=null;cerrar();reject(e);throw e}
 }
 return {iniciar,detener:razon=>actual?actual.detener(razon):null,estado:()=>({grabando:!!actual,limiteSeg,maxBytes})};
}
