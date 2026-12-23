// Opt-in-only visual approximation. Never selects a sign from color, generic material name or shape.
const LIMIT=.60,PI=Math.PI,cos=d=>Math.cos(d*PI/180),clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const validVec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)&&v.every(x=>Math.abs(x)<=1e6);
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len=v=>Math.hypot(...v),unit=v=>{const d=len(v);return d>1e-4?v.map(x=>x/d):null};
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const PROFILE32=Object.freeze({maxGain:LIMIT,distanceReference:12,rangeStart:55,rangeEnd:85,entranceWide:75,entranceNarrow:15,observationWide:8,observationNarrow:1,beamWide:35,beamNarrow:8});
// Registry entries come only from manually confirmed original sign face with authored mask and explicit ID.
// Current real registry is empty on all editions. Do not infer from 'rojo', 'linea', 'panel', etc.
export function eligibleSign32(mesh,registry){
 if(!mesh||typeof mesh.id!=='string'||mesh.semantic!=='traffic-sign-retro-face'||mesh.authored!==true||typeof mesh.maskId!=='string'||!mesh.maskId||!Array.isArray(registry))return false;
 return registry.some(s=>s&&s.id===mesh.id&&s.semantic===mesh.semantic&&s.maskId===mesh.maskId&&s.verified===true)
}
export function retroFactor32({point,normal,lamp,view,beamDir,mask,night,intensity,visible}={}){
 if(visible!==true||![point,normal,lamp,view,beamDir].every(validVec)||![mask,night,intensity].every(Number.isFinite))return 0;
 const toL=sub(lamp,point),toV=sub(view,point),d=len(toL),l=unit(toL),v=unit(toV),n=unit(normal),b=unit(beamDir);
 if(!l||!v||!n||!b||d>=PROFILE32.rangeEnd)return 0;
 const entrance=dot(n,l),observer=dot(n,v),aim=-dot(b,l);
 if(entrance<=0||observer<=0||aim<=0)return 0; // one-sided face; no glow behind sign or lamp
 const entry=smooth(cos(75),cos(15),entrance),ret=smooth(cos(8),cos(1),dot(l,v)),cone=smooth(cos(35),cos(8),aim);
 const fade=1-smooth(55,85,d),dist=1/(1+(d/12)**2);
 return clamp(LIMIT*clamp(mask)*clamp(night)*clamp(intensity)*entry*ret*cone*fade*dist,0,LIMIT)
}
// GLSL ES 1.00 common subset; same approximation, no texture or extra light draw.
// Host must sanitize finite uniforms and supply sign-only mask and explicit visibility.
export const GLSL_RETRO32=`
float retroFactor32(vec3 p, vec3 n, vec3 lamp, vec3 eye, vec3 beam,
                    float mask, float night, float intensity, float visible){
 if(visible<0.5) return 0.0;
 vec3 a=lamp-p,b=eye-p;
 float d=length(a),e=length(b),nn=length(n),bb=length(beam);
 if(d<=0.0001||e<=0.0001||nn<=0.0001||bb<=0.0001||d>=85.0) return 0.0;
 vec3 L=a/d,V=b/e,N=n/nn,B=beam/bb;
 float entry=dot(N,L),front=dot(N,V),aim=-dot(B,L);
 if(entry<=0.0||front<=0.0||aim<=0.0) return 0.0;
 return clamp(0.60*clamp(mask,0.0,1.0)*clamp(night,0.0,1.0)*clamp(intensity,0.0,1.0)
   *smoothstep(0.2588190451,0.9659258263,entry)
   *smoothstep(0.9902680687,0.9998476952,dot(L,V))
   *smoothstep(0.8191520443,0.9902680687,aim)
   *(1.0-smoothstep(55.0,85.0,d))/(1.0+d*d/144.0),0.0,0.60);
}
`;
// Apply to diffuse color of verified sign face only: original RGB is preserved at zero.
export function gainColor32(rgb,factor){if(!validVec(rgb)||!Number.isFinite(factor))return rgb;return rgb.map(v=>v*(1+clamp(factor,0,LIMIT)))}
