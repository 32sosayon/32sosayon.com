import {test} from 'node:test';
import assert from 'node:assert/strict';
import {viewModel} from '../app/src/main/assets/ui.mjs';
const m=1024**2;
const mem={totalBytes:4096*m,availableBytes:1300*m,lowMemory:false,androidThresholdBytes:220*m};
test('telemetría se muestra sin simular candidato',()=>{
 const r=viewModel('text',mem);
 assert.equal(r.memoryLabel,'1300 MiB disponibles de 4096 MiB totales.');
 assert.equal(r.result.state,'no_verified_candidate');
});
test('visión no muestra modelos exclusivamente de texto',()=>{
 const r=viewModel('vision',mem);
 assert.equal(r.names.length,3);
 assert.equal(r.result.selected,null);
});
test('falta de muestra y memoria baja son estados distintos',()=>{
 assert.equal(viewModel('text',null).result.state,'device_memory_unknown');
 assert.equal(viewModel('text',{...mem,lowMemory:true}).result.state,'device_low_memory');
});
