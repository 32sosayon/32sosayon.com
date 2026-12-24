import assert from 'node:assert/strict';
import test from 'node:test';
import {marcoTelefono32,crearTelefonoMano32} from '../telefono-mano32.mjs';
test('marco con vista válida mantiene relación',()=>{ const k=marcoTelefono32({left:0,top:0,width:720,height:1280});assert.ok(k);assert.ok(k.alto>k.ancho);});
test('marco inválido retorna null',()=>{for(const r of [null,{left:0,top:0,width:0,height:700},{left:0,top:0,width:800,height:NaN}])assert.equal(marcoTelefono32(r),null);});
test('vista inválida elimina clase previa y conserva fallback sin tocar cámara',()=>{
 class V{clone(){return new V()}} class Q{clone(){return new Q()}} class G{constructor(){this.visible=false}add(){}}
 class Mesh{constructor(){this.position={set(){}};this.rotation={}}}
 const T={Group:G,Mesh,BoxGeometry:class{},MeshStandardMaterial:class{},PlaneGeometry:class{},MeshBasicMaterial:class{},CylinderGeometry:class{},Vector3:V,Quaternion:Q,Matrix4:class{}};
 let g;const J={h:{RightHand:{},RightHandIndex1:{},RightHandMiddle1:{},RightHandPinky1:{}},obj:{add(x){g=x}}};
 const phone=crearTelefonoMano32(T,J),classes=new Set(['manoTelefono32']);
 const panel={hidden:false,classList:{contains:x=>classes.has(x),remove:x=>classes.delete(x)},ownerDocument:{createElement(){return {}},head:{append(){}},addEventListener(){},defaultView:{addEventListener(){}}},addEventListener(){}};
 phone.vincular(panel);g.visible=true;
 for(const r of [null,undefined,{left:0,top:0,width:0,height:700},{left:0,top:0,width:NaN,height:700}]){classes.add('manoTelefono32');assert.equal(phone.vista(null,r,()=>{throw Error('no debe dibujar')}),false);assert.equal(classes.has('manoTelefono32'),false);}
});
