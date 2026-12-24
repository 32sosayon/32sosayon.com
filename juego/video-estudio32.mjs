import {crearGrabador32} from './grabador32.mjs';
const $=id=>document.getElementById(id);
export function instalarEstudioVideo32(){
 const b=$('video32-abrir'),d=$('video32-dialogo'),f=$('video32-fuente'),p=$('video32-permiso'),modo=$('video32-usar-audio'),start=$('video32-iniciar'),close=$('video32-cerrar'),barra=$('video32-barra'),stop=$('video32-detener'),estado=$('video32-estado'),descarga=$('video32-descarga');
 if(!b||!d||!f||!p||!modo||!start||!close||!barra||!stop||!estado||!descarga)return;
 let rec=null,origen=null,url=null,audio=null,iniciando=false;
 const limpiarAudio=()=>{if(audio){audio.pause();audio.removeAttribute('src');audio.load();audio=null}if(origen){URL.revokeObjectURL(origen);origen=null}};
 const cerrar=()=>{if(iniciando)return;if(d.open&&typeof d.close==='function')d.close();else d.removeAttribute('open');b.focus()};
 const mostrar=()=>{if(!d.open&&typeof d.showModal==='function')d.showModal();else d.setAttribute('open','')};
 b.onclick=mostrar;close.onclick=cerrar;d.addEventListener('cancel',e=>{if(iniciando)e.preventDefault()});
 stop.onclick=()=>{stop.disabled=true;rec?.detener("usuario")};
 start.onclick=async()=>{
  if(iniciando||rec?.estado().grabando)return;
  const canvas=document.querySelector('body > canvas');
  if(window.listo!==1||!canvas||typeof canvas.captureStream!=='function'){estado.textContent='El juego debe estar cargado y el navegador debe admitir captura.';return}
  iniciando=true;start.disabled=true;estado.textContent='Preparando clip local…';
  try{
   if(modo.checked){
    const file=f.files?.[0];if(!file||!p.checked||file.size<1||file.size>150*1024*1024||!/\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(file.name))throw Error('Selecciona un audio autorizado de tu dispositivo.');
    origen=URL.createObjectURL(file);audio=new Audio(origen);audio.preload='auto';audio.volume=.8;await audio.play();
    if(typeof audio.captureStream!=='function')throw Error('Este navegador no captura el audio seleccionado. Elige clip silencioso si quieres continuar.');
   }
   rec=crearGrabador32({canvas,limiteSeg:30});const job=rec.iniciar({fps:24,audioElemento:audio,autorizado:p.checked});
   barra.hidden=false;stop.disabled=false;estado.textContent='Grabando localmente · máximo 30 s';iniciando=false;cerrar();$('seg32')?.click();
   job.resultado.then(r=>{if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(r.blob);descarga.href=url;descarga.download='Motor32-clip-'+Date.now()+'.webm';descarga.hidden=false;estado.textContent='Clip listo · '+(r.bytes/1024/1024).toFixed(2)+' MB';mostrar()}).catch(e=>{estado.textContent=String(e.message||'La captura falló');mostrar()}).finally(()=>{barra.hidden=true;start.disabled=false;limpiarAudio();rec=null});
  }catch(e){estado.textContent=String(e.message||'No se pudo grabar');limpiarAudio();rec=null;start.disabled=false;barra.hidden=true}finally{iniciando=false}
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&rec?.estado().grabando)rec.detener('oculto')});
 window.addEventListener('pagehide',()=>{rec?.detener('salida');if(url)URL.revokeObjectURL(url);limpiarAudio()},{once:true});
}
