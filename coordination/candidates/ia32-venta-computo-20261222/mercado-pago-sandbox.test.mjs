import test from 'node:test';
import assert from 'node:assert/strict';
import {crearAdaptadorSoloSandbox as create} from './mercado-pago-sandbox.mjs';
const uuid='6ee8e981-865f-4e07-9a23-482e339aa011', r={id:'orden_001',unidades:2,totalCLP:500,moneda:'CLP',estado:'reservada',vence:1000,simulacion:true};
const p='ORDTST01KS5AJ6HTK2HRQ3XJ3C2JCKP9', o={id:p,external_reference:r.id,status:'processed',status_detail:'accredited',currency:'CLP',total_amount:'500',total_paid_amount:'500.00'};
const cfg={now:10,monedaVendedor:'CLP'};
function fixture(){const a=create();assert.equal(a.preparar(r,{uuid,...cfg}).ok,true);assert.equal(a.vincularIdSintetico(r.id,p),true);return a}
test('documented fragment and retry',()=>{const a=create();const first=a.preparar(r,{uuid,...cfg});assert.deepEqual(first.campos,{type:'online',processing_mode:'manual',total_amount:'500',external_reference:r.id});assert.equal(first.enviar,false);assert.deepEqual(first,a.preparar(r,{uuid,...cfg}));});
test('no repurpose key or change units',()=>{const a=fixture();for(const params of [{...r,id:'orden_002'},{...r,unidades:3}])assert.equal(a.preparar(params,{uuid,...cfg}).error,'conflicto_idempotencia');});
test('cannot prepare expired or non-simulated order',()=>{const a=create();assert.equal(a.preparar(r,{uuid,now:1000}).ok,false);assert.equal(a.preparar({...r,simulacion:false},{uuid,...cfg}).ok,false);});
test('no body trust',()=>assert.equal(fixture().conciliar(r,o,cfg).error,'sin_consulta_sintetica'));
test('sandbox approval is proposal only; replay not new',()=>{const a=fixture();const run=()=>a.conciliar(r,a.fichaGetSintetica(o),cfg);assert.deepEqual(run(),{estado:'propuesta_sandbox',activarComputo:false,orden:p,reserva:r.id});assert.deepEqual(run(),{estado:'propuesta_duplicada',activarComputo:false});});
for(const [name,override,error] of [
 ['wrong id',{id:'ORDTST00000009'},'orden_no_coincide'],
 ['wrong external ref',{external_reference:'orden_002'},'orden_no_coincide'],
 ['wrong currency',{currency:'USD'},'moneda_no_verificada'],
 ['underpaid',{total_paid_amount:'499'},'monto_no_coincide'],
 ['configured sum changed',{total_amount:'501'},'monto_no_coincide'],
 ['fractional peso',{total_paid_amount:'500.05'},'monto_no_coincide'],
 ['numeric amount type',{total_paid_amount:500},'monto_no_coincide'],
 ['pending status',{status:'in_process'},'estado_no_acreditado'],
 ['refunded status',{status:'refunded'},'estado_no_acreditado'],
 ['partial refund detail',{status_detail:'partially_refunded'},'estado_no_acreditado'],
 ['refund present',{total_refunded_amount:'1'},'reembolso_o_dato_invalido'],
]){
 test(name,()=>{const a=fixture();assert.deepEqual(a.conciliar(r,a.fichaGetSintetica({...o,...override}),cfg),{estado:'revision',error,activarComputo:false});});
}
test('known seller CLP required even if order has no currency',()=>{const a=fixture();const {currency,...no}=o;const x=a.fichaGetSintetica(no);assert.equal(a.conciliar(r,x,{now:100}).error,'moneda_no_verificada');assert.equal(a.conciliar(r,x,cfg).estado,'propuesta_sandbox');});
test('paid after reserve expiry or cancel cannot fulfill',()=>{const a=fixture(),x=a.fichaGetSintetica(o);assert.equal(a.conciliar(r,x,{...cfg,now:1000}).error,'reserva_no_vigente');assert.equal(a.conciliar({...r,estado:'cancelada'},x,cfg).error,'reserva_no_vigente');});
test('a refund after proposal is still flagged for review',()=>{const a=fixture();a.conciliar(r,a.fichaGetSintetica(o),cfg);assert.equal(a.conciliar(r,a.fichaGetSintetica({...o,status:'refunded'}),cfg).estado,'revision');});
