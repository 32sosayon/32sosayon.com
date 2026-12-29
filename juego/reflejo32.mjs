// La matriz y la textura deben proceder del mismo pase completado.
export function crearReflejo32(){
  let valido=false,instante=0,real=false,x,y,z,a,b,c,d,fov,aspect,zoom
  function invalidar(){valido=false}
  function reutilizar(t,cam,mundo,economico){
    if(!economico||!valido||mundo!==real||t<=instante||t-instante>55)return false
    if(cam.fov!==fov||cam.aspect!==aspect||cam.zoom!==zoom)return false
    const p=cam.position,r=cam.quaternion
    const dx=x-p.x,dy=y-p.y,dz=z-p.z
    if(dx*dx+dy*dy+dz*dz>.0004)return false
    // Hasta 0,15 grados. q y -q representan la misma rotación.
    if(!(Math.abs(a*r.x+b*r.y+c*r.z+d*r.w)>=.99999915))return false
    valido=false // nunca saltar dos actualizaciones consecutivas
    return true
  }
  function confirmar(t,cam,mundo){
    instante=t;real=mundo
    const p=cam.position,r=cam.quaternion
    x=p.x;y=p.y;z=p.z;a=r.x;b=r.y;c=r.z;d=r.w
    fov=cam.fov;aspect=cam.aspect;zoom=cam.zoom
    valido=true
  }
  return {invalidar,reutilizar,confirmar}
}
