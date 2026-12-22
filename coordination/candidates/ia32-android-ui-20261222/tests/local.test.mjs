import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localWorkspace,localKey} from '../app/src/main/assets/ui.mjs';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test('no persiste sin opt-in',()=>{const s=store(), w=localWorkspace(s);w.addMessage('hola');assert.equal(s.getItem(localKey),null)});
test('recarga recupera notas y borradores locales',()=>{
 const s=store(),w=localWorkspace(s);w.enable(true);
 w.addMessage('nota');w.addTask('borrador');const r=localWorkspace(s).snapshot();
 assert.deepEqual(r.chat,['nota']);assert.deepEqual(r.tasks,[{id:1,text:'borrador',archived:false}]);
});
test('borrador se archiva sin inventar ejecución',()=>{
 const s=store(),w=localWorkspace(s);w.enable(true);w.addTask('hacer algo');assert.equal(w.archive(1),true);
 const w2=localWorkspace(s);assert.equal(w2.snapshot().tasks[0].archived,true);assert.equal(w2.archive(1),false);
});
test('desactivar elimina la copia de la sesión anterior',()=>{
 const s=store(),w=localWorkspace(s);w.enable(true);w.addMessage('hola');assert.equal(w.enable(false),true);
 assert.equal(s.getItem(localKey),null);assert.deepEqual(w.snapshot().chat,['hola']);
 assert.deepEqual(localWorkspace(s).snapshot().chat,[]);
});
test('borrado explícito elide datos de memoria y disco',()=>{
 const s=store(),w=localWorkspace(s);w.enable(true);w.addTask('b');w.addMessage('a');
 assert.equal(w.clear(),true);assert.equal(s.getItem(localKey),null);assert.deepEqual(w.snapshot().tasks,[]);
});
test('fallo de guardado no se anuncia como exitoso',()=>{
 const w=localWorkspace({getItem(){return null},setItem(){throw 0}});
 assert.equal(w.enable(true),false);assert.match(w.snapshot().status,/No se pudo guardar/);
});
test('fallo de borrado no se anuncia como exitoso',()=>{
 const w=localWorkspace({removeItem(){throw 0}});w.addMessage('a');assert.equal(w.clear(),false);
 assert.deepEqual(w.snapshot().chat,['a']);assert.match(w.snapshot().status,/No se pudo borrar/);
});
test('rechaza texto vacío, demasiado grande y controles',()=>{
 const w=localWorkspace();for(const x of ['', 'a'.repeat(601),'hola\u001b'])assert.equal(w.addMessage(x),false);
 for(let i=0;i<16;i++)assert.equal(w.addMessage('nota '+i),true);
 assert.equal(w.addMessage('otra'),false);
});
test('texto HTML queda literal y snapshot no altera estado',()=>{
 const w=localWorkspace();w.addTask('<img src=x onerror=x()>');let q=w.snapshot();
 assert.equal(q.tasks[0].text,'<img src=x onerror=x()>');q.tasks[0].text='b';
 assert.match(w.snapshot().tasks[0].text,/^<img/);
});
test('registro malformado no ejecuta ni se restaura',()=>{
 const s=store();s.setItem(localKey,'{');let w=localWorkspace(s);
 assert.deepEqual(w.snapshot().chat,[]);assert.equal(w.snapshot().enabled,false);
});
