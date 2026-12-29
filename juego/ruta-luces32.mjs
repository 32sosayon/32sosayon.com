// Recorrido a pie por la explanada y el muelle de 32sosayon.
export const luces32=[[-12,-7],[-22,-5],[0,0],[0,16.5]]
export function recorrido32(){
  let tramo=0,tiempo=0,previo=null,ultimoX=0,ultimoZ=0
  return {
    get punto(){return luces32[tramo]},
    get tramo(){return tramo},
    get segundos(){return tiempo},
    paso(ms,x,z,activo){
      if(!activo||tramo>=luces32.length){previo=null;return false}
      // Si el jugador salió del recorrido en auto o cambió de zona, reiniciar al regresar.
      if(tramo&&((ultimoX-x)**2+(ultimoZ-z)**2>2.5**2)){
        tramo=0;tiempo=0;previo=null
      }
      ultimoX=x;ultimoZ=z
      if(tramo&&previo!==null)tiempo+=Math.max(0,ms-previo)/1000
      previo=ms
      const [a,b]=luces32[tramo]
      if((x-a)**2+(z-b)**2>1.35**2)return false
      tramo++
      return true
    }
  }
}
export function montarLuces32(T,scene,reducida){
  const ruta=recorrido32()
  const arco=new T.Mesh(new T.TorusGeometry(1.13,.047,8,52),
    new T.MeshBasicMaterial({color:0xafff59,toneMapped:false}))
  arco.material.color.multiplyScalar(3)
  arco.visible=false
  scene.add(arco)
  const box=document.createElement('div'),flecha=document.createElement('span'),info=document.createElement('span')
  box.style.cssText='position:fixed;top:calc(env(safe-area-inset-top) + 14px);left:50%;transform:translateX(-50%);z-index:7;color:#efffe0;background:#0d121ddd;border:1px solid #baff6960;padding:8px 14px;font:600 13px system-ui;border-radius:20px;pointer-events:none;white-space:nowrap;max-width:95vw'
  flecha.style.cssText='display:inline-block;color:#baff69;margin-right:10px;font-size:17px'
  flecha.textContent='↑';box.append(flecha,info);box.hidden=true;document.body.append(box)
  let fin=false,tick=-1
  const formato=s=>s.toFixed(1).replace('.',',')+' s'
  function terminar(){
    fin=true
    scene.remove(arco);arco.geometry.dispose();arco.material.dispose()
    flecha.remove()
    const key='motor32:32:luces:v1',s=ruta.segundos
    let texto='4/4 · Escenario · '+formato(s)
    try{
      const mejor=Number(localStorage.getItem(key))
      if(s>0&&(!(mejor>0)||mejor>s)){
        localStorage.setItem(key,String(s));texto+=' · Récord'
      }else if(mejor>0)texto+=' · Mejor '+formato(mejor)
    }catch{}
    info.textContent=texto
    setTimeout(()=>box.remove(),8500)
  }
  return {
    orientar(p){return Math.atan2(p.x-ruta.punto[0],p.z-ruta.punto[1])},
    paso(ms,p,yaw,activo){
      if(fin)return
      if(box.hidden===activo)box.hidden=!activo
      arco.visible=activo
      const anterior=ruta.tramo
      ruta.paso(ms,p.x,p.z,activo)
      const cambio=ruta.tramo!==anterior
      if(!activo)return
      if(!ruta.punto){terminar();return}
      const [x,z]=ruta.punto,dx=x-p.x,dz=z-p.z
      const ang=Math.atan2(dx,-dz)
      arco.position.set(x,1.24+(reducida.matches?0:.07*Math.sin(ms*.003)),z)
      arco.rotation.y=-ang
      if(cambio)arco.material.color.setHex([0xbaff69,0x57ecff,0xff80ec,0xffc357][ruta.tramo]).multiplyScalar(3)
      if(cambio||ms>=tick){
        tick=ms+80
        flecha.style.transform='rotate('+(ang+yaw)+'rad)'
        info.textContent='Luces '+ruta.tramo+'/4 · '+Math.ceil(Math.hypot(dx,dz))+' m · '+(ruta.tramo?formato(ruta.segundos):'Cruza el aro')
      }
    }
  }
}
