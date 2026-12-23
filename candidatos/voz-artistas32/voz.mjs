// Candidato local: seis pruebas Node (micrófono simulado), no síntesis, no subida, no backend.
// No conserva audio tras recarga; la aprobación de la toma no verifica identidad ni autoriza publicación.
export const ARTISTAS = Object.freeze(['32sosayon','27gunssosa','LaFnn509']);
export const ALCANCE = 'comentarios de radio de este juego; sin publicar, compartir ni transferir';
export function grabadora({media,Recorder,secure,onChange=()=>{},maxMs=90000,timer=setTimeout,
  cancelTimer=clearTimeout}={}) {
  let phase='idle', artist=null, take=null, approval=null, error='', serial=0, stream, rec, alarm;
  const snapshot=()=>({phase,artist,take,approval,error});
  const emit=()=>onChange(snapshot());
  function release(){
    if(alarm!==undefined){cancelTimer(alarm);alarm=undefined;}
    stream?.getTracks().forEach(t=>t.stop());
    stream=undefined;rec=undefined;
  }
  function clear(){
    serial++;
    const old=rec;
    if(old && old.state!=='inactive') try{old.stop()}catch{}
    release();take=approval=null;error='';phase='idle';emit();
  }
  function fail(message){clear();error=message;phase='error';emit();}
  async function start(id, ownVoice) {
    if(!ARTISTAS.includes(id)||ownVoice!==true||!['idle','error'].includes(phase))return false;
    if(!secure||typeof media?.getUserMedia!=='function'||typeof Recorder!=='function'){
      fail('No hay grabación disponible. Usa un navegador compatible con HTTPS o localhost.');return false;
    }
    artist=id;error='';phase='asking';const token=++serial;emit();
    try{
      const incoming=await media.getUserMedia({audio:true,video:false});
      if(token!==serial){incoming.getTracks().forEach(t=>t.stop());return false;}
      stream=incoming;
      rec=new Recorder(stream);
      const chunks=[];
      rec.addEventListener('dataavailable',(event)=>{if(token===serial&&event.data?.size) chunks.push(event.data);});
      rec.addEventListener('error',()=>{if(token===serial)fail('No se pudo completar la grabación.');});
      rec.addEventListener('stop',()=>{
        if(token!==serial)return;
        const type=rec.mimeType||chunks[0]?.type;
        const blob=new Blob(chunks,{type});
        release();
        if(!blob.size){fail('No se obtuvo audio. Comprueba el micrófono y vuelve a intentar.');return;}
        take=Object.freeze({id:token,artist,blob});phase='ready';emit();
      });
      rec.start();phase='recording';alarm=timer(stop,maxMs);emit();return true;
    }catch(e){
      if(token===serial)fail(e?.name==='NotAllowedError'?'Permiso de micrófono denegado. No se grabó nada.':'Micrófono no disponible; no se guardó audio.');
      return false;
    }
  }
  function stop(){
    if(phase!=='recording'||!rec)return false;
    phase='stopping';emit();
    try{if(rec.state!=='inactive')rec.stop();return true;}
    catch{fail('No se pudo detener la grabación correctamente.');return false;}
  }
  function authorize(id, takeId, explicit){
    if(phase!=='ready'||!take||take.artist!==id||take.id!==takeId||explicit!==true||approval)return false;
    approval=Object.freeze({artist:id,takeId,scope:ALCANCE,createdAt:new Date().toISOString()});
    emit();return true;
  }
  function revoke(){approval=null;emit();}
  return {snapshot,start,stop,clear,authorize,revoke};
}
