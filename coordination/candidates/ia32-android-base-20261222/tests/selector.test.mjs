import {test} from 'node:test';
import assert from 'node:assert/strict';
import {selectModel,models,singleEngine} from '../app/src/main/assets/selector.mjs';
const MiB=1024**2;
const a=(id,peak,extra={})=>({id,mode:'text',installed:true,integrityVerified:true,
    runtimeVerified:true,fileBytes:300*MiB,peakRamBytes:peak*MiB,peakProvenance:'measured_on_device',...extra});
const d={mode:'text',availableBytes:2048*MiB,totalBytes:4096*MiB,androidThresholdBytes:160*MiB,lowMemory:false};
const small=a('lfm25-350m',600), larger=a('gemma3-1b',1200);
test('lists five distinct candidate families',()=>assert.equal(new Set(models.map(m=>m.id)).size,5));
test('single lowest measured RAM recommendation',()=>assert.equal(selectModel({...d,artifacts:[larger,small]}).selected.id,small.id));
test('preference applies within safe budget',()=>assert.equal(selectModel({...d,artifacts:[larger,small],preferredId:larger.id}).selected.id,larger.id));
test('file size not equated with peak RAM',()=>assert.equal(selectModel({...d,artifacts:[a(larger.id,1800,{fileBytes:MiB})]}).selected,null));
test('Android low-memory flag takes priority',()=>assert.equal(selectModel({...d,artifacts:[small],lowMemory:true}).state,'device_low_memory'));
test('unavailable telemetry blocks',()=>assert.equal(selectModel({...d,availableBytes:null}).state,'device_memory_unknown'));
test('Android threshold preserved',()=>assert.equal(selectModel({...d,androidThresholdBytes:1600*MiB,artifacts:[small]}).selected,null));
test('missing benchmark means no recommendation',()=>assert.equal(selectModel({...d,artifacts:[{...small,peakProvenance:'estimate'}]}).selected,null));
test('integrity, install, runtime and modality are scoped',()=>{
 for(const key of ['installed','integrityVerified','runtimeVerified'])assert.equal(selectModel({...d,artifacts:[{...small,[key]:false}]}).selected,null);
 assert.equal(selectModel({...d,mode:'vision',artifacts:[{...small,mode:'vision',visionAssetVerified:true}]}).selected,null);
});
test('vision needs per-mode measurements and vision assets',()=>{
 const x=a('smolvlm-500m',780,{mode:'vision'});
 assert.equal(selectModel({...d,mode:'vision',artifacts:[x]}).selected,null);
 assert.equal(selectModel({...d,mode:'vision',artifacts:[{...x,visionAssetVerified:true}]}).selected.id,x.id);
});
test('duplicated variant closes gate',()=>assert.equal(selectModel({...d,artifacts:[small,small]}).selected,null));
test('release current engine first',()=>assert.equal(selectModel({...d,runningModelId:small.id}).state,'release_current_first'));
test('single lease blocks concurrent load, fail closed on lost confirmation',()=>{
 const engine=singleEngine();
 const s=selectModel({...d,artifacts:[small]});
 const lease=engine.acquire(s);assert.equal(engine.runningModelId,small.id);
 assert.equal(engine.acquire(s),null); assert.equal(engine.release({...lease},true),false);
 assert.equal(engine.release(lease,false),false); assert.equal(engine.acquire(s),null);
 assert.equal(engine.release(lease,true),true); assert.notEqual(engine.acquire(s),null);
});
