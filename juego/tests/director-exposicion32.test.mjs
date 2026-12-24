import {previsualizarRGB32} from '../director-captura32.mjs';
function pruebasExpo32(fn){
 let n=0;const ok=x=>{if(!x)throw Error("prueba exposición");n++};const a=new Uint8Array([0,8,32,127,255,64,1,255]);const b=fn(a);
 ok(a[1]===8&&a[2]===32);ok(b[0]===0&&b[3]===127&&b[7]===255);ok(b[1]>a[1]&&b[2]>a[2]);ok(b[4]<=255&&b[4]>b[5]&&b[5]>b[6]);ok(fn(a,3.8)[1]>fn(a,1)[1]);ok(fn(a)!==a);
 for(const [arr,e] of [[a,0],[a,5],[a,NaN],[new Uint8Array(3),2],[new Uint8Array(230400*4+4),2]]){let err=false;try{fn(arr,e)}catch{err=true}ok(err)}
 return n;
}
console.log(pruebasExpo32(previsualizarRGB32)+' pruebas de exposición aprobadas');
