// Captura manual RGB acotada. Sin red ni grabación continua.
export function capturarRGB32({T,R,S,cam,permitido,ancho=640,alto=360,exposicion=2.7}){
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
    return {ancho,alto,rgba,previewRGBA:previsualizarRGB32(rgba,exposicion),exposicion,camara:{pos:c.position.toArray(),rot:c.quaternion.toArray(),fov:c.fov,near:c.near,far:c.far},estado:"captura_rgb_local"};
  }finally{
    try{R.setRenderTarget(anterior);R.setViewport(vp);R.setScissor(sc);R.setScissorTest(st)}finally{target.dispose()}
  }
}

export function previsualizarRGB32(rgba,exposicion=2.7){
 if(!(rgba instanceof Uint8Array)||rgba.length%4||rgba.length<4||rgba.length>230400*4||typeof exposicion!=="number"||!Number.isFinite(exposicion)||exposicion<.25||exposicion>4)throw Error("entrada de exposición inválida");
 const lut=new Uint8Array(256);
 for(let i=0;i<256;i++){const x=i/255*exposicion,aces=Math.min(1,Math.max(0,x*(2.51*x+.03)/(x*(2.43*x+.59)+.14)));lut[i]=Math.round(Math.pow(aces,1/2.2)*255)}
 const salida=new Uint8Array(rgba.length);
 for(let i=0;i<rgba.length;i+=4){salida[i]=lut[rgba[i]];salida[i+1]=lut[rgba[i+1]];salida[i+2]=lut[rgba[i+2]];salida[i+3]=rgba[i+3]}
 return salida;
}
