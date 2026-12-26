import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as touch from '../juego/touch32.mjs';

// Ejecutar los manejadores del juego sin inicializar WebGL ni cargar el mapa.
const fuente=readFileSync(new URL('../juego/juego.js',import.meta.url),'utf8');
const inicio=fuente.indexOf('let par32=null,tap32=null');
const fin=fuente.indexOf('const sinHud32=',inicio);
assert.ok(inicio>=0 && fin>inicio);
function simular({vuela=false,enAuto=false}={}){
  const movimientos=[],toque={x:0,y:0};
  let saltos=0, registrar;
  const entorno={...touch,arr:null,J:{enAuto},TR:{vuela},sis:{abierto:false},
    modo:'juego',cv:{setPointerCapture(){}},innerWidth:400,toque,
    cl:(x,a,b)=>Math.max(a,Math.min(b,x)),clearTimeout,setTimeout:()=>1,
    mover:(x,y)=>movimientos.push([x,y]),saltar:()=>saltos++,
    addEventListener:(tipo,fn)=>{if(tipo==='pointermove')registrar=fn}};
  const api=runInNewContext(fuente.slice(inicio,fin)+';({dedo,mirarDedo32,terminaTouch32})',entorno);
  function enviar(tipo,t,x,y,id=1){
    const e={type:tipo,timeStamp:t,clientX:x,clientY:y,pointerId:id};
    if(tipo==='pointerdown')api.dedo(e);
    else if(tipo==='pointermove'){
      if(entorno.arr?.id===id)api.mirarDedo32(e);
      registrar(e);
    }else api.terminaTouch32(e);
  }
  return {enviar,movimientos,toque,saltos:()=>saltos};
}

for(const t of [180,210,255,328])test('Salto en movimiento a '+t+' ms',()=>{
  const {enviar,movimientos,toque,saltos}=simular();
  enviar('pointerdown',0,60,400,2);
  enviar('pointermove',30,60,338,2);
  enviar('pointerdown',50,300,400);
  enviar('pointermove',50+t,302,318);
  enviar('pointerup',51+t,302,318);
  assert.equal(saltos(),1);
  assert.equal(movimientos.length,0);
  assert.equal(toque.y,-1);
  enviar('pointerup',500,60,338,2);
  assert.equal(toque.y,0);
});
for(const [nombre,op,t,x] of [['límite',{},330,300],['auto',{enAuto:true},150,300],['diagonal',{},130,380]]){
  test('Cámara libre en '+nombre,()=>{
    const {enviar,movimientos,saltos}=simular(op);
    enviar('pointerdown',0,300,400);
    enviar('pointermove',t,x,310);
    enviar('pointerup',t+1,x,310);
    assert.equal(movimientos.length,1);
    assert.equal(saltos(),0);
  });
}
for(const dir of [-1,1])test('Vuelo vertical '+dir,()=>{
  const {enviar,movimientos,toque}=simular({vuela:true});
  enviar('pointerdown',0,300,400);
  enviar('pointermove',260,300,400-dir*100);
  enviar('pointerup',290,300,400-dir*100);
  assert.equal(toque.v,dir);
  assert.equal(movimientos.length,0);
});
test('Cancelar no salta',()=>{
  const {enviar,saltos}=simular();
  enviar('pointerdown',0,300,400);
  enviar('pointermove',150,300,310);
  enviar('pointercancel',160,300,310);
  assert.equal(saltos(),0);
});

for(const vuela of [false,true])test('Segundo dedo izquierdo no activa '+(vuela?'vuelo':'salto'),()=>{
  const {enviar,toque,saltos}=simular({vuela});
  enviar('pointerdown',0,60,400,2);
  enviar('pointermove',30,60,338,2);
  enviar('pointerdown',50,110,400);
  enviar('pointermove',150,110,300);
  enviar('pointerup',180,110,300);
  assert.equal(saltos(),0);
  assert.equal(toque.v??0,0);
  assert.equal(toque.y,-1);
});
test('El dedo de acción derecho conserva el salto con marcha y cámara',()=>{
  const {enviar,toque,saltos}=simular();
  enviar('pointerdown',0,60,400,2);
  enviar('pointermove',30,60,338,2);
  enviar('pointerdown',50,300,400);
  enviar('pointermove',80,340,400);
  enviar('pointerdown',100,220,400,3);
  enviar('pointerup',220,220,300,3);
  assert.equal(saltos(),1);
  assert.equal(toque.y,-1);
});

for(const [dy,ms,vuela] of [[-45,180,false],[-70,210,false],[-92,345,false],[55,170,true]]){
  test('Recupera giro reservado al soltar '+dy+' px en '+ms+' ms',()=>{
    const {enviar,movimientos,saltos,toque}=simular({vuela});
    enviar('pointerdown',0,300,400);
    enviar('pointermove',110,301,400+dy);
    enviar('pointerup',ms,301,400+dy);
    assert.deepEqual(movimientos,[[1,dy]]);
    assert.equal(saltos(),0);
    assert.equal(toque.v??0,0);
  });
}
for(const tipo of ['pointercancel','lostpointercapture'])test('Sin giro al recibir '+tipo,()=>{
  const {enviar,movimientos}=simular();
  enviar('pointerdown',0,300,400);
  enviar('pointermove',110,300,355);
  enviar(tipo,130,300,355);
  assert.equal(movimientos.length,0);
});
