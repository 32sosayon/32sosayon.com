// Captura manual RGB acotada. Sin red ni grabación continua.
export function capturarRGB32({T,R,S,cam,permitido,ancho=640,alto=360}){
  if(permitido!==true)throw new Error("captura no habilitada");
  if(!Number.isInteger(ancho)||!Number.isInteger(alto)||ancho<64||alto<64||ancho>640||alto>640||ancho*alto>230400)throw new Error("resolución fuera de presupuesto");
  const c=cam.clone(),target=new T.WebGLRenderTarget(ancho,alto,{depthBuffer:true});
  let anterior=R.getRenderTarget(),vp=R.getViewport(new T.Vector4()),sc=R.getScissor(new T.Vector4()),st=R.getScissorTest();
  try{
    c.aspect=ancho/alto;c.updateProjectionMatrix();
    R.setRenderTarget(target);R.setViewport(0,0,ancho,alto);R.setScissorTest(false);R.clear(true,true,true);R.render(S,c);
    const raw=new Uint8Array(ancho*alto*4);R.readRenderTargetPixels(target,0,0,ancho,alto,raw);
    const rgba=new Uint8Array(raw.length),stride=ancho*4;
    for(let y=0;y<alto;y++)rgba.set(raw.subarray((alto-1-y)*stride,(alto-y)*stride),y*stride);
    return {ancho,alto,rgba,camara:{pos:c.position.toArray(),rot:c.quaternion.toArray(),fov:c.fov,near:c.near,far:c.far},estado:"captura_rgb_local"};
  }finally{
    try{R.setRenderTarget(anterior);R.setViewport(vp);R.setScissor(sc);R.setScissorTest(st)}finally{target.dispose()}
  }
}
