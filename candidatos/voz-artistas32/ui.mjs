import {grabadora} from './voz.mjs';
const el=(id)=>document.getElementById(id);
const audio=document.querySelector('audio');
let playing=null, url=null;
function render(s){
  const ready=s.phase==='ready', busy=!['idle','error'].includes(s.phase);
  el('artist').disabled=el('own').disabled=busy;
  el('start').disabled=busy;
  el('status').textContent=s.error||({asking:'Esperando tu permiso…',recording:'🔴 Grabando ahora.',stopping:'Preparando el audio…',ready:'Grabación lista para escuchar.'}[s.phase]||'Micrófono apagado.');
  el('stop').hidden=s.phase!=='recording';
  el('clear').hidden=!busy;
  el('preview').hidden=!ready;
  if(playing!==s.take){
    playing=s.take;
    audio.pause();audio.removeAttribute('src');audio.load();
    el('download').removeAttribute('href');
    if(url)URL.revokeObjectURL(url);
    url=playing?URL.createObjectURL(playing.blob):null;
    el('allow').checked=false;
    if(url){
      audio.src=url;
      el('download').href=url;
      const type=playing.blob.type.split(';')[0];
      const ext=({'audio/webm':'webm','audio/ogg':'ogg','audio/mp4':'m4a','audio/wav':'wav','video/mp4':'mp4','video/webm':'webm'})[type]||'audio';
      el('download').download='radio32-'+playing.artist+'.'+ext;
    }
  }
  el('allow').disabled=Boolean(s.approval);
  el('confirm').disabled=Boolean(s.approval)||!el('allow').checked;
  el('revoke').hidden=!s.approval;
  el('consent').textContent=s.approval?'Autorización local activa para esta toma. No se generó una voz.':'Sin autorización de síntesis.';
}
const controller=grabadora({media:navigator.mediaDevices,Recorder:window.MediaRecorder,secure:window.isSecureContext,onChange:render});
el('start').addEventListener('click',()=>{if(!el('artist').value||!el('own').checked){el('status').textContent='Elige tu perfil y confirma que es tu propia voz.';return;}controller.start(el('artist').value,true);});
el('stop').addEventListener('click',controller.stop);
el('clear').addEventListener('click',controller.clear);
el('allow').addEventListener('change',()=>render(controller.snapshot()));
el('confirm').addEventListener('click',()=>{const s=controller.snapshot();controller.authorize(s.artist,s.take?.id,el('allow').checked);});
el('revoke').addEventListener('click',()=>{el('allow').checked=false;controller.revoke();});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&['asking','recording','stopping'].includes(controller.snapshot().phase))controller.clear();
});
window.addEventListener('pagehide',controller.clear);
render(controller.snapshot());
