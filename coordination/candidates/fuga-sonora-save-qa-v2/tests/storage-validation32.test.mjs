import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const ts=readFileSync(new URL('../src/game/storage-validation32.ts',import.meta.url),'utf8');
const {sanearRegistro32:s, finalizacionValida32:v, esCurso32:c} = await import(
  'data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(ts)).toString('base64'));
const track='27g_lok_siente', foreign='lf_una23';
const zero={completed:false,bestTimeMs:null,bestFragments:0,bestScore:0,completions:0,unlockedTrackId:null};
const ok={completed:true,bestTimeMs:18500,bestFragments:10,bestScore:3200,completions:3,unlockedTrackId:track};
let n=0; const test=(name,fn)=>{fn();n++;console.log('OK',name);};
test('registro válido íntegro',()=>assert.deepEqual(s(ok,track),ok));
test('registro vacío conserva defaults',()=>assert.deepEqual(s(zero,track),zero));
test('null/string/array/number',()=>{for(const x of [null,undefined,[],42,'bad'])assert.deepEqual(s(x,track),zero);});
test('tipos falsos',()=>assert.deepEqual(s({completed:'false',bestTimeMs:'18500',bestFragments:'10',bestScore:'3200',completions:'3',unlockedTrackId:track},track),zero));
test('track cruzado no borra estadísticas válidas',()=>assert.deepEqual(s({...ok,unlockedTrackId:foreign},track),{...ok,unlockedTrackId:null}));
test('mismo artista curso distinto',()=>assert.equal(s({...ok,unlockedTrackId:'27g_peloxo'},track).unlockedTrackId,null));
test('completado incoherente',()=>{for(const x of [{...ok,completions:0},{...ok,bestTimeMs:null},{...ok,completed:false}]){assert.equal(s(x,track).completed,false);assert.equal(s(x,track).unlockedTrackId,null);}});
test('valores numéricos inválidos',()=>{for(const x of [NaN,Infinity,-1,-Infinity,{},'1',true,Number.MAX_SAFE_INTEGER+1])assert.deepEqual(s({completed:true,bestTimeMs:x,bestFragments:x,bestScore:x,completions:x,unlockedTrackId:track},track),zero);});
test('avances fraccionarios no admitidos',()=>{const a=s({...ok,bestFragments:2.5,bestScore:3.1,completions:1.1},track);assert.equal(a.bestFragments,0);assert.equal(a.bestScore,0);assert.equal(a.completions,0);assert.equal(a.completed,false);});
test('tiempo fraccional se normaliza',()=>assert.equal(s({...ok,bestTimeMs:18500.4},track).bestTimeMs,18500));
test('finalización válida',()=>assert.equal(v(18500,10,3200,track,track,3),true));
test('tiempo válido fraccional',()=>assert.equal(v(18500.5,0,0,track,track,0),true));
test('guardas tiempo',()=>{for(const x of [0,0.49,-1,NaN,Infinity,'18500',Number.MAX_SAFE_INTEGER+1])assert.equal(v(x,10,3200,track,track,3),false);});
test('guardas score/fragmentos',()=>{for(const x of [-1,NaN,Infinity,1.5,'3',Number.MAX_SAFE_INTEGER+1]){assert.equal(v(18500,x,3200,track,track,3),false);assert.equal(v(18500,10,x,track,track,3),false);}});
test('guardas track/contador',()=>{for(const x of [foreign,'',null,undefined])assert.equal(v(18500,10,3200,x,track,3),false);for(const x of [-1,NaN,'3',Number.MAX_SAFE_INTEGER])assert.equal(v(18500,10,3200,track,track,x),false);});
test('ids curso',()=>{for(const x of ['azoteas','tunel','panoramico'])assert(c(x));for(const x of ['constructor','__proto__','peloxo',null,0])assert(!c(x));});
test('sin mutación',()=>{const a=Object.freeze({...ok,unlockedTrackId:foreign});s(a,track);assert.equal(a.unlockedTrackId,foreign);});
console.log(n+'/17 pruebas del helper');

