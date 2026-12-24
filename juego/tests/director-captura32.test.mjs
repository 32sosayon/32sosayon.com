import {capturarRGB32} from '../director-captura32.mjs';
function pruebaCaptura32(fn){
 const assert=(v)=>{if(!v)throw Error("prueba captura")};let n=0;const ok=v=>{assert(v);n++};
 const T={Vector4:class{},WebGLRenderTarget:class{dispose(){this.disposed=true}}},cam={aspect:2,clone(){return{...this,position:{toArray:()=>[1,2,3]},quaternion:{toArray:()=>[0,0,0,1]},fov:58,near:.08,far:260,updateProjectionMatrix(){this.updated=true}}}},S={},start={id:"main"};
 let texture=null,thrown=false;const R={target:start,getRenderTarget(){return this.target},getViewport(v){v.x=10;return v},getScissor(v){v.x=12;return v},getScissorTest(){return true},setRenderTarget(t){this.target=t;if(t!==start)texture=t},setViewport(){},setScissor(){},setScissorTest(){},clear(){},render(s,c){if(thrown)throw Error("render fail");ok(s===S&&c.updated&&c.aspect===1)},readRenderTargetPixels(t,x,y,w,h,buf){buf[0]=11;buf[(h-1)*w*4]=99}};
 const base={T,R,S,cam,permitido:true,ancho:64,alto:64};const p=fn(base);ok(p.rgba[0]===99&&p.rgba[(64-1)*64*4]===11);ok(p.camara.pos.join()==="1,2,3");ok(R.target===start&&texture.disposed&&cam.aspect===2);
 for(const item of [{permitido:false},{ancho:10000},{alto:1}]){let rejected=false;try{fn({...base,...item})}catch{rejected=true}ok(rejected)}
 thrown=true;let failed=false;try{fn(base)}catch{failed=true}ok(failed&&R.target===start&&texture.disposed);
 return n;
}
console.log(pruebaCaptura32(capturarRGB32)+' pruebas de captura con mocks');
