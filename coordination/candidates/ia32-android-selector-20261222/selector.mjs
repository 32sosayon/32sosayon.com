// No downloads, permissions, networking or inference. Byte counts refer to local artifacts.
const define=(id,name,caps)=>Object.freeze({id,name,capabilities:Object.freeze(caps)});
export const models=Object.freeze([
 define('lfm25-350m','LFM2.5-350M',['text']),
 define('gemma3-1b','Gemma 3 1B',['text']),
 define('qwen35-08b','Qwen3.5-0.8B',['text','vision']),
 define('lfm25-vl-450m','LFM2.5-VL-450M',['text','vision']),
 define('smolvlm-500m','SmolVLM 500M',['text','vision'])
]);
const mib=1024*1024;
const positive = Number.isSafeInteger;
const bytes=(n)=> positive(n)&&n>0;
const modalities=new Set(['text','vision']);

export function selectModel({mode,availableBytes,totalBytes,lowMemory,androidThresholdBytes,artifacts=[],preferredId=null,runningModelId=null}={}){
 if(!modalities.has(mode))return {state:'unknown_mode',selected:null};
 if(runningModelId!==null)return {state:'release_current_first',selected:null};
 if(!bytes(availableBytes)||!bytes(totalBytes)||availableBytes>totalBytes||
    typeof lowMemory!=='boolean'||!bytes(androidThresholdBytes)||androidThresholdBytes>totalBytes)
   return {state:'device_memory_unknown',selected:null};
 if(lowMemory)return {state:'device_low_memory',selected:null};
 // Heuristic safety reserve, not a tested hardware requirement.
 const reserveBytes=Math.max(512*mib,androidThresholdBytes,Math.ceil(totalBytes*.15));
 const budgetBytes=Math.max(0,availableBytes-reserveBytes);
 const rejected=[], eligible=[];
 const input=Array.isArray(artifacts)?artifacts:[];
 for(const model of models){
  if(!model.capabilities.includes(mode))continue;
  const matches=input.filter(p=>p?.id===model.id && p.mode===mode);
  const a=matches[0]; let reason;
  if(matches.length!==1 || !a || a.installed!==true || a.integrityVerified!==true || !bytes(a.fileBytes))reason='artifact_unverified';
  else if(a.runtimeVerified!==true || (mode==='vision' && a.visionAssetVerified!==true))reason='runtime_or_vision_unverified';
  else if(!bytes(a.peakRamBytes)||a.peakProvenance!=='measured_on_device')reason='ram_profile_unknown';
  else if(a.peakRamBytes>budgetBytes)reason='insufficient_ram_headroom';
  if(reason){rejected.push({id:model.id,reason});continue}
  eligible.push({id:model.id,name:model.name,mode,fileBytes:a.fileBytes,peakRamBytes:a.peakRamBytes});
 }
 eligible.sort((a,b)=>Number(b.id===preferredId)-Number(a.id===preferredId)||
          a.peakRamBytes-b.peakRamBytes||a.id.localeCompare(b.id,'en'));
 return {state:eligible.length?'candidate':'no_verified_candidate',selected:eligible[0]??null,
         availableBytes,reserveBytes,budgetBytes,rejected};
}

// A native runner may acquire ONE lease for a chosen profile before allocating.
// If release cannot be confirmed, keep the lease: avoid starting a second engine.
export function singleEngine(){
 let current=null;
 return Object.freeze({
  acquire(selection){
   if(current!==null||selection?.state!=='candidate'||!models.some(m=>m.id===selection.selected?.id))
     return null;
   const lease=Object.freeze({id:selection.selected.id});
   current=lease;
   return lease;
  },
  get runningModelId(){return current?.id??null},
  release(lease,unloaded){
   if(current===null||lease!==current||unloaded!==true)return false;
   current=null;return true;
  }
 });
}
