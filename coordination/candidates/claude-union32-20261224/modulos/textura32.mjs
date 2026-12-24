// textura32: relieve sacado de la misma foto de cada material, variación grande para que no se note la repetición
// y suciedad al pie de los muros. No agrega imágenes. v = nombre del varying con la posición del mundo.
export function textura32(x, v, tC, muro) {
  if (!x.fragmentShader.includes('varying vec3 ' + v)) return
  x.uniforms.tC = tC
  if (!/uniform sampler2D [^;]*\btC\b/.test(x.fragmentShader)) x.fragmentShader = x.fragmentShader.replace('void main() {', 'uniform sampler2D tC;void main() {')
  x.fragmentShader = x.fragmentShader.replace('#include <alphamap_fragment>', `
  {vec3 P=${v},px=dFdx(P),py=dFdy(P),N=normalize(cross(px,py)),W=vec3(.3,.59,.11);
  float h=dot(texture2D(map,vMapUv).rgb,W),hx=dot(texture2D(map,vMapUv+dFdx(vMapUv)).rgb,W)-h,hy=dot(texture2D(map,vMapUv+dFdy(vMapUv)).rgb,W)-h;
  vec3 r1=cross(py,N),r2=cross(N,px);float de=dot(px,r1);
  vec3 b=normalize(abs(de)*N-sign(de)*(hx*r1+hy*r2)*${muro ? '.11' : '.07'}+N*1e-9);
  diffuseColor.rgb*=1.+clamp(dot(b-N,vec3(.38,.68,.62))*1.15,-.38,.42)*smoothstep(26.,5.,distance(cameraPosition,P));
  float g=texture2D(tC,P.xz*.031+P.y*.037).r,s=texture2D(tC,vec2(P.x+P.z,P.y)*.21).r;
  diffuseColor.rgb*=mix(.8,1.14,g);${muro ? 'if(abs(N.y)<.5)diffuseColor.rgb*=1.-smoothstep(1.1,0.,P.y)*(.12+.4*s)*step(-.2,P.y);' : ''}}
  #include <alphamap_fragment>`)
}
