// node --test tests/telefono32-gestos.test.mjs (Node 22.7+)
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../juego/lib/three.module.min.js';
import {crearTelefonoMano32} from '../juego/telefono-mano32.mjs';

function escenario() {
  const obj = new T.Group(), h = {};
  for (const [nombre, xyz] of Object.entries({
    RightHand:[0,0,0], RightHandMiddle1:[0,.08,0],
    RightHandIndex1:[.03,.08,0], RightHandPinky1:[-.03,.08,0],
    LeftArm:[-.3,.1,0], LeftForeArm:[-.25,-.15,0],
    LeftHand:[-.1,0,.06], LeftHandIndex1:[-.05,.02,.06]
  })) {
    const hueso = h[nombre] = new T.Bone();
    hueso.position.set(...xyz);
    obj.add(hueso);
  }
  const clases = new Set();
  const panel = Object.assign(new EventTarget(), {
    ownerDocument: Object.assign(new EventTarget(), {
      defaultView:new EventTarget(), createElement:()=>({}), head:{append(){}}
    }),
    style:{setProperty(){}},
    classList:{add:x=>clases.add(x), remove:x=>clases.delete(x), contains:x=>clases.has(x)},
    getBoundingClientRect:()=>({left:0,top:0,width:180,height:360})
  });
  const tel = crearTelefonoMano32(T,{obj,h});
  tel.vincular(panel);
  assert.equal(tel.actualizar(true),true);
  const cam = new T.PerspectiveCamera(68,1.6,.1,300);
  cam.position.set(1,2,3);
  cam.rotation.y = .4;
  function vista(width=390, dibujar=()=>{}) {
    return tel.vista(cam,{left:0,top:0,width,height:800},dibujar);
  }
  assert.equal(vista(),true);
  function pulsar(pointerId=1) {
    panel.dispatchEvent(Object.assign(new Event('pointerdown'),{
      pointerId,button:0,clientX:90,clientY:180
    }));
  }
  function mueve() {
    let llamadas=0;
    tel.tocar(1/60,()=>llamadas++,()=>{});
    return llamadas>0;
  }
  return {vista,pulsar,mueve,cam,tel,clases};
}

test('Al encoger y volver en el mismo fotograma se descarta el gesto anterior',()=>{
  const {vista,pulsar,mueve,clases}=escenario();
  pulsar();
  assert.ok(mueve());
  assert.equal(vista(170),false);
  assert.ok(!clases.has('manoTelefono32'));
  assert.ok(vista());
  assert.equal(mueve(),false);
  pulsar(2);
  assert.ok(mueve());
});

test('Un toque en el panel alternativo no se reproduce al volver al 3D',()=>{
  const {vista,pulsar,mueve}=escenario();
  assert.equal(vista(170),false);
  pulsar();
  assert.ok(vista());
  assert.equal(mueve(),false);
});

test('Cerrar durante el toque permite reabrir sin arrastrar la mano',()=>{
  const {tel,vista,pulsar,mueve}=escenario();
  pulsar();
  assert.ok(mueve());
  tel.cerrarVista();
  assert.ok(vista());
  assert.equal(mueve(),false);
});

test('Un fallo de renderizado restaura la cámara de juego',()=>{
  const {cam,vista}=escenario();
  const estado=()=>[...cam.position,...cam.quaternion,cam.fov,cam.aspect,
    cam.near,cam.zoom,...cam.projectionMatrix.elements];
  const inicial=estado();
  assert.throws(()=>vista(390,()=>{
    assert.notDeepEqual(estado(),inicial);
    throw new Error('fallo simulado');
  }),/fallo simulado/);
  assert.deepEqual(estado(),inicial);
});
