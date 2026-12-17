#version 300 es
precision highp float;
precision highp sampler3D;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamForward;
uniform float uFov;
uniform float uSpeed;
uniform float uBoost;
uniform float uTrip;
uniform float uResonance;
uniform float uGalaxySeed;
uniform float uQuality;

uniform sampler3D uNoise3D;

uniform vec4 uEntities[4];
uniform vec4 uEntityMeta[4];

uniform vec4 uPortals[6];
uniform vec4 uPortalMeta[6];
uniform vec4 uOrbs[10];
uniform vec4 uShots[6];

uniform vec4 uBlackHole;
uniform vec4 uBlackHoleMeta;

uniform vec3 uPulseOrigin;
uniform float uPulseRadius;
uniform float uPulseAlpha;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;
const float SEA_LEVEL = 42.0;
const float CLOUD_MIN = 760.0;
const float CLOUD_MAX = 3600.0;

float sat(float x){ return clamp(x,0.0,1.0); }

float hash12(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3,p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash13(vec3 p3){
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3,p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

float noise2(vec2 p){
  vec2 i=floor(p);
  vec2 f=fract(p);
  vec2 u=f*f*(3.0-2.0*f);
  float a=hash12(i);
  float b=hash12(i+vec2(1.0,0.0));
  float c=hash12(i+vec2(0.0,1.0));
  float d=hash12(i+vec2(1.0,1.0));
  return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);
}

float fbm2(vec2 p){
  float s=0.0;
  float a=0.5;
  mat2 m=mat2(0.80,-0.60,0.60,0.80);
  for(int i=0;i<5;i++){
    s += noise2(p)*a;
    p = m*p*2.03 + vec2(11.7,27.1);
    a *= 0.5;
  }
  return s;
}

mat2 rot(float a){
  float c=cos(a),s=sin(a);
  return mat2(c,-s,s,c);
}

vec3 spectral(float t){
  vec3 a=vec3(0.52,0.50,0.54);
  vec3 b=vec3(0.48,0.46,0.46);
  vec3 c=vec3(1.0);
  vec3 d=vec3(0.02,0.28,0.62);
  return a + b*cos(TAU*(c*t+d));
}

vec3 sunDirForAltitude(float alt){
  float h=smoothstep(1800.0,6500.0,alt);
  return normalize(vec3(0.42,0.30+0.25*h,-0.86));
}

float terrainHeight(vec2 xz){
  vec2 p=xz*0.00072+vec2(uGalaxySeed*8.71,uGalaxySeed*4.93);
  float sum=0.0;
  float amp=1.0;
  float norm=0.0;
  mat2 m=mat2(0.82,-0.57,0.57,0.82);

  for(int i=0;i<5;i++){
    float n=noise2(p);
    float ridge=1.0-abs(n*2.0-1.0);
    sum += mix(n,ridge*ridge,0.52)*amp;
    norm += amp;
    p=m*p*2.03+vec2(13.1,7.7);
    amp*=0.49;
  }

  float h=sum/max(norm,0.001);
  float continental=fbm2(xz*0.000115+uGalaxySeed*0.41);
  float macro=(h-0.49)*520.0+62.0;
  macro += (continental-0.5)*160.0;
  return macro;
}

vec3 terrainNormal(vec2 xz,float t){
  float e=clamp(t*0.0018,0.45,5.0);
  float l=terrainHeight(xz-vec2(e,0.0));
  float r=terrainHeight(xz+vec2(e,0.0));
  float d=terrainHeight(xz-vec2(0.0,e));
  float u=terrainHeight(xz+vec2(0.0,e));
  return normalize(vec3(l-r,2.0*e,d-u));
}

vec3 waterNormal(vec2 xz,float t){
  float fade=exp(-t*0.00055);
  vec2 p1=xz*0.075+vec2(uTime*0.32,-uTime*0.23);
  vec2 p2=xz*0.19+vec2(-uTime*0.51,uTime*0.39);
  float e=0.28;
  float dx=(noise2(p1+vec2(e,0.0))-noise2(p1-vec2(e,0.0)))*0.52;
  dx+=(noise2(p2+vec2(e,0.0))-noise2(p2-vec2(e,0.0)))*0.32;
  float dz=(noise2(p1+vec2(0.0,e))-noise2(p1-vec2(0.0,e)))*0.52;
  dz+=(noise2(p2+vec2(0.0,e))-noise2(p2-vec2(0.0,e)))*0.32;
  return normalize(vec3(-dx*0.38*fade,1.0,-dz*0.38*fade));
}

vec3 tripWarpDirection(vec3 rd){
  float t=uTrip*uTrip;
  if(t<0.001) return rd;

  float a=atan(rd.z,rd.x);
  float p=asin(clamp(rd.y,-1.0,1.0));
  float w1=sin(a*3.0 + uTime*0.31 + sin(p*5.0))*0.006;
  float w2=sin(p*7.0 - uTime*0.19 + cos(a*4.0))*0.005;
  float breathing=sin(uTime*0.72 + p*2.0)*0.0035;
  vec3 curl=normalize(cross(rd,vec3(0.17,1.0,0.11)));
  vec3 lift=normalize(cross(curl,rd));
  return normalize(rd + curl*(w1+breathing)*t*12.0 + lift*w2*t*10.0);
}

vec3 renderSky(vec3 ro,vec3 rd,float alt){
  float space=smoothstep(3700.0,10000.0,alt);
  vec3 sunDir=sunDirForAltitude(alt);
  float mu=max(0.0,dot(rd,sunDir));

  float horizon=pow(1.0-sat(abs(rd.y)),4.4);
  vec3 zenith=mix(vec3(0.095,0.27,0.61),vec3(0.006,0.012,0.035),space);
  vec3 horizonCol=mix(vec3(0.64,0.74,0.82),vec3(0.22,0.10,0.11),space*0.75);
  horizonCol=mix(horizonCol,vec3(0.95,0.60,0.38),pow(mu,2.0)*(1.0-space));
  vec3 sky=mix(zenith,horizonCol,horizon);

  float mie=pow(mu,18.0);
  float disc=smoothstep(0.99945,0.99982,mu);
  sky += vec3(1.0,0.87,0.70)*mie*0.42*(1.0-space);
  sky += vec3(1.0,0.97,0.90)*disc*5.2*(1.0-space*0.65);

  if(space>0.01 || rd.y>0.08){
    float starVis=mix(0.08,1.0,space);
    vec3 star=vec3(0.0);
    for(int layer=0;layer<3;layer++){
      float scale=115.0+float(layer)*132.0;
      vec3 p=rd*scale+ro*(0.00009+float(layer)*0.00004)+uGalaxySeed*5.1;
      vec3 id=floor(p);
      vec3 f=fract(p)-0.5;
      float rnd=hash13(id+float(layer)*17.0);
      if(rnd>0.972){
        float d=length(f);
        float b=smoothstep(0.26,0.012,d)*(rnd-0.97)*36.0;
        float tw=0.88+0.12*sin(uTime*(1.7+rnd*3.0)+rnd*40.0);
        vec3 sc=mix(vec3(0.70,0.84,1.0),vec3(1.0,0.82,0.63),fract(rnd*31.0));
        star += sc*b*tw;
      }
    }

    vec3 g=rd;
    g.xy=rot(0.38+uGalaxySeed*0.71)*g.xy;
    g.yz=rot(0.27+uGalaxySeed*0.33)*g.yz;
    float band=exp(-abs(g.y)*6.6);
    float dust=noise2(vec2(atan(g.z,g.x)*4.0,g.y*17.0)+uGalaxySeed);
    vec3 milky=mix(vec3(0.08,0.15,0.31),vec3(0.50,0.28,0.22),dust);
    sky += (star + milky*band*(0.22+0.38*dust))*starVis;
  }

  float trip=uTrip;
  if(trip>0.04){
    float theta=atan(rd.z,rd.x);
    float phi=acos(clamp(rd.y,-1.0,1.0));
    float folds=abs(sin(theta*6.0 + sin(phi*5.0-uTime*0.24)));
    float lattice=pow(1.0-folds,8.0);
    float neural=pow(max(0.0,sin(phi*13.0+theta*4.0-uTime*0.8)),18.0);
    vec3 c=spectral(theta*0.11+phi*0.08+uTime*0.018+uGalaxySeed*0.17);
    float reveal=smoothstep(0.28,0.92,trip);
    sky += c*(lattice*0.18+neural*0.11)*reveal;
  }

  return sky;
}

float cloudDensity(vec3 p){
  float hf=sat((p.y-CLOUD_MIN)/(CLOUD_MAX-CLOUD_MIN));
  vec3 q=p*0.00034;
  q.xz += vec2(uTime*0.0035,-uTime*0.0022);
  vec4 n1=texture(uNoise3D,q);
  vec4 n2=texture(uNoise3D,q*2.65+vec3(0.21,-uTime*0.003,0.37));

  float base=n1.r*0.50+n1.b*0.34+n1.g*0.16;
  float bottom=smoothstep(0.02,0.17,hf);
  float top=1.0-smoothstep(0.62,0.99,hf);
  float shape=bottom*top;

  float d=base*shape-0.255;
  d -= (1.0-(n2.g*0.55+n2.a*0.45))*0.13;
  return max(0.0,d*3.0);
}

float hg(float c,float g){
  float g2=g*g;
  return (1.0-g2)/(4.0*PI*pow(max(0.035,1.0+g2-2.0*g*c),1.5));
}

vec4 raymarchClouds(vec3 ro,vec3 rd,float maxT,float alt,float dither){
  float t0=0.0;
  float t1=maxT;

  if(abs(rd.y)<0.0001){
    if(ro.y<CLOUD_MIN || ro.y>CLOUD_MAX) return vec4(0.0);
  }else{
    float a=(CLOUD_MIN-ro.y)/rd.y;
    float b=(CLOUD_MAX-ro.y)/rd.y;
    t0=max(0.0,min(a,b));
    t1=min(maxT,max(a,b));
  }

  if(t1<=t0) return vec4(0.0);

  float span=min(t1-t0,5600.0);
  int limit=int(mix(12.0,30.0,uQuality));
  float stepLen=span/float(max(limit,1));
  float t=t0+dither*stepLen;
  vec3 sunDir=sunDirForAltitude(alt);
  float phase=mix(hg(dot(rd,sunDir),0.62),hg(dot(rd,sunDir),-0.18),0.27);
  vec3 accum=vec3(0.0);
  float trans=1.0;

  for(int i=0;i<30;i++){
    if(i>=limit || t>t1 || trans<0.025) break;
    vec3 p=ro+rd*t;
    float d=cloudDensity(p);

    if(d>0.003){
      float lightD=cloudDensity(p+sunDir*250.0);
      float shadow=exp(-lightD*1.55);
      float powder=1.0-exp(-d*1.65);
      float hf=sat((p.y-CLOUD_MIN)/(CLOUD_MAX-CLOUD_MIN));
      vec3 ambient=mix(vec3(0.25,0.31,0.42),vec3(0.56,0.68,0.83),hf);
      vec3 sunCol=vec3(1.0,0.88,0.72)*(0.44+phase*1.55)*shadow;
      vec3 scatter=ambient*0.65+sunCol*(0.72+powder*0.68);

      if(uTrip>0.15){
        vec3 ir=spectral(hf*0.35+d*0.21+uTime*0.02);
        scatter=mix(scatter,scatter*0.72+ir*0.58,smoothstep(0.25,0.9,uTrip)*0.22);
      }

      float a=1.0-exp(-d*stepLen*0.0025);
      accum += trans*scatter*a;
      trans *= 1.0-a;
    }
    t += stepLen;
  }

  float fade=exp(-t0*0.00008);
  return vec4(accum*fade,(1.0-trans)*fade);
}

bool traceTerrain(vec3 ro,vec3 rd,float maxT,out float hitT){
  hitT=maxT;
  if(ro.y>2200.0 && rd.y>0.02) return false;

  int limit=int(mix(36.0,72.0,uQuality));
  float t=2.0;
  for(int i=0;i<72;i++){
    if(i>=limit || t>maxT) break;
    vec3 p=ro+rd*t;
    float h=terrainHeight(p.xz);
    float d=p.y-h;
    if(d<0.30){
      hitT=t;
      return true;
    }
    t += max(0.9,d*0.44+t*0.0032);
  }
  return false;
}

float terrainShadow(vec3 p,vec3 sunDir){
  float t=5.0;
  float res=1.0;
  int limit=int(mix(5.0,10.0,uQuality));
  for(int i=0;i<10;i++){
    if(i>=limit) break;
    vec3 q=p+sunDir*t;
    float d=q.y-terrainHeight(q.xz);
    if(d<0.0) return 0.14;
    res=min(res,7.0*d/max(t,1.0));
    t += max(8.0,d*0.65);
  }
  return clamp(res,0.14,1.0);
}

vec3 shadeSurface(vec3 ro,vec3 rd,float alt,float dither,out float surfaceT){
  float terrainT=5200.0;
  bool terrainHit=traceTerrain(ro,rd,terrainT,terrainT);

  float waterT=1e9;
  bool waterHit=false;
  if(ro.y>SEA_LEVEL && rd.y<-0.001){
    float t=(SEA_LEVEL-ro.y)/rd.y;
    if(t>0.5 && t<5200.0){
      waterHit=true;
      waterT=t;
    }
  }

  surfaceT=5200.0;
  if(!terrainHit && !waterHit) return vec3(-1.0);

  vec3 sunDir=sunDirForAltitude(alt);
  vec3 fogCol=mix(vec3(0.62,0.72,0.79),vec3(0.03,0.045,0.075),smoothstep(1800.0,7000.0,alt));

  if(waterHit && (!terrainHit || waterT<terrainT)){
    surfaceT=waterT;
    vec3 p=ro+rd*waterT;
    vec3 n=waterNormal(p.xz,waterT);
    float NoV=max(0.0,dot(n,-rd));
    float fresnel=0.02+0.98*pow(1.0-NoV,5.0);

    vec3 r=reflect(rd,n);
    vec3 reflected=renderSky(p,r,SEA_LEVEL);
    vec4 rc=raymarchClouds(p+n*0.3,r,3600.0,SEA_LEVEL,dither);
    reflected=reflected*(1.0-rc.a)+rc.rgb;

    float sunSpec=pow(max(0.0,dot(r,sunDir)),220.0)*5.8;
    reflected += vec3(1.0,0.91,0.76)*sunSpec;

    float depth=max(0.0,SEA_LEVEL-terrainHeight(p.xz));
    vec3 body=mix(vec3(0.045,0.24,0.27),vec3(0.009,0.035,0.09),smoothstep(0.0,60.0,depth));
    vec3 col=mix(body,reflected,clamp(fresnel*1.18,0.07,0.97));

    float foamBand=1.0-smoothstep(0.6,7.0,depth);
    float foamNoise=noise2(p.xz*0.10+vec2(uTime*0.07,-uTime*0.045));
    float slope=sat(length(n.xz)*5.5);
    float foam=foamBand*smoothstep(0.48,0.72,foamNoise)*(0.34+0.66*slope);
    col=mix(col,vec3(0.84,0.90,0.88),foam*0.70);

    float fog=1.0-exp(-waterT*0.00029);
    return mix(col,fogCol,fog);
  }

  surfaceT=terrainT;
  vec3 p=ro+rd*terrainT;
  vec3 n=terrainNormal(p.xz,terrainT);
  float slope=1.0-sat(n.y);
  float h=p.y;

  float broad=noise2(p.xz*0.016);
  float mid=noise2(p.xz*0.10);
  float fine=noise2(p.xz*0.58);

  vec3 sand=vec3(0.48,0.42,0.33);
  vec3 grass=vec3(0.105,0.18,0.085);
  vec3 rock=vec3(0.22,0.21,0.205);
  vec3 snow=vec3(0.84,0.88,0.92);

  vec3 albedo=grass*mix(0.76,1.10,broad);
  albedo=mix(sand,albedo,smoothstep(SEA_LEVEL+2.0,SEA_LEVEL+17.0,h));
  albedo=mix(albedo,rock*mix(0.72,1.20,mid),smoothstep(0.20,0.48,slope));
  float snowMask=smoothstep(235.0,325.0,h)*(1.0-smoothstep(0.30,0.58,slope));
  albedo=mix(albedo,snow,snowMask);
  albedo *= mix(0.93,1.06,fine*(1.0-smoothstep(700.0,2800.0,terrainT)));

  float sh=terrainShadow(p+n*0.7,sunDir);
  float NoL=max(0.0,dot(n,sunDir));
  vec3 sunLight=vec3(1.0,0.91,0.78)*2.0*NoL*sh;
  vec3 skyAmb=mix(vec3(0.10,0.12,0.15),vec3(0.32,0.45,0.65),n.y*0.5+0.5)*0.58;

  float wet=(1.0-smoothstep(SEA_LEVEL+5.0,SEA_LEVEL+27.0,h))*(1.0-snowMask);
  float rough=clamp(0.88-wet*0.48-snowMask*0.18+slope*0.10,0.25,0.95);
  vec3 halfDir=normalize(sunDir-rd);
  float specPower=mix(16.0,110.0,1.0-rough);
  float spec=pow(max(0.0,dot(n,halfDir)),specPower)*(1.0-rough)*sh;

  vec3 col=albedo*(sunLight+skyAmb);
  col += vec3(1.0,0.92,0.80)*spec*(0.18+wet*1.35+snowMask*0.3);

  float fog=1.0-exp(-terrainT*0.00028);
  return mix(col,fogCol,fog);
}

float sdSphere(vec3 p,float r){
  return length(p)-r;
}

float sdEllipsoid(vec3 p,vec3 r){
  float k0=length(p/r);
  float k1=length(p/(r*r));
  return k0*(k0-1.0)/max(k1,0.0001);
}

float sdCapsule(vec3 p,vec3 a,vec3 b,float r){
  vec3 pa=p-a;
  vec3 ba=b-a;
  float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);
  return length(pa-ba*h)-r;
}

float smin(float a,float b,float k){
  float h=max(k-abs(a-b),0.0)/k;
  return min(a,b)-h*h*k*0.25;
}

vec2 mapEntity(vec3 p,float radius,float type,float seed,float wake){
  vec3 q=p/radius;
  float time=uTime*(0.32+0.28*wake)+seed;
  q.xz=rot(sin(time*0.37)*0.20)*q.xz;
  q.xy=rot(cos(time*0.29)*0.13)*q.xy;

  float d=1e4;
  float mat=0.0;

  if(type<0.5){
    vec3 w=q;
    w.x += sin(w.y*8.0+time)*0.045;
    w.z += cos(w.y*7.0-time*0.8)*0.04;
    float body=sdEllipsoid(w,vec3(0.38,0.62,0.34));
    float crown=sdSphere(w-vec3(0.0,0.52,0.0),0.24);
    float lobes=sdSphere(vec3(abs(w.x)-0.36,w.y-0.18,w.z),0.22);
    d=smin(body,crown,0.16);
    d=smin(d,lobes,0.12);
    d += sin((w.x+w.y+w.z)*18.0+time*2.0)*0.013;
    mat=0.0;
  }else if(type<1.5){
    vec3 w=q;
    float body=sdEllipsoid(w,vec3(0.22,0.68,0.21));
    float wing1=sdEllipsoid(w-vec3(0.34,0.05,0),vec3(0.42,0.16,0.06));
    float wing2=sdEllipsoid(w+vec3(0.34,-0.02,0),vec3(0.42,0.16,0.06));
    float head=sdSphere(w-vec3(0,0.63,0.02),0.19);
    d=smin(body,head,0.10);
    d=smin(d,min(wing1,wing2),0.10);
    d += sin(w.y*23.0+time*2.8)*0.009;
    mat=1.0;
  }else if(type<2.5){
    vec3 w=q;
    float core=sdSphere(w,0.30);
    float limbs=1e4;
    for(int i=0;i<6;i++){
      float a=float(i)*TAU/6.0+time*0.16;
      vec3 dir=vec3(cos(a),0.18*sin(time+float(i)),sin(a));
      float c=sdCapsule(w,dir*0.22,dir*0.72,0.075);
      limbs=min(limbs,c);
    }
    float halo=abs(length(w.xz)-0.52)-0.045;
    halo=max(halo,abs(w.y)-0.08);
    d=smin(core,limbs,0.11);
    d=min(d,halo);
    d += sin(length(w)*31.0-time*2.1)*0.010;
    mat=2.0;
  }else{
    vec3 w=q;
    float shell=abs(sdEllipsoid(w,vec3(0.48,0.58,0.44)))-0.065;
    float aperture=length(w.xz)-0.20;
    float throat=max(aperture,abs(w.y)-0.38);
    float tendril=1e4;
    for(int i=0;i<4;i++){
      float a=float(i)*PI*0.5+time*0.12;
      vec3 a0=vec3(cos(a),-0.18,sin(a))*0.28;
      vec3 b0=vec3(cos(a+0.35),-0.78,sin(a+0.35))*0.46;
      tendril=min(tendril,sdCapsule(w,a0,b0,0.06));
    }
    d=min(shell,tendril);
    d=max(d,-throat);
    d += sin((w.x-w.z)*21.0+w.y*17.0+time)*0.011;
    mat=3.0;
  }

  return vec2(d*radius,mat);
}

vec3 entityNormal(vec3 p,float radius,float type,float seed,float wake){
  float e=max(0.35,radius*0.0035);
  vec2 h=vec2(e,0.0);
  return normalize(vec3(
    mapEntity(p+h.xyy,radius,type,seed,wake).x-mapEntity(p-h.xyy,radius,type,seed,wake).x,
    mapEntity(p+h.yxy,radius,type,seed,wake).x-mapEntity(p-h.yxy,radius,type,seed,wake).x,
    mapEntity(p+h.yyx,radius,type,seed,wake).x-mapEntity(p-h.yyx,radius,type,seed,wake).x
  ));
}

vec4 renderEntities(vec3 ro,vec3 rd,float maxT,out float hitT){
  hitT=maxT;
  vec3 col=vec3(0.0);
  float alpha=0.0;

  for(int i=0;i<4;i++){
    vec4 meta=uEntityMeta[i];
    if(meta.w<0.05) continue;

    vec4 e=uEntities[i];
    vec3 center=e.xyz;
    float radius=e.w;

    vec3 oc=ro-center;
    float b=dot(oc,rd);
    float c=dot(oc,oc)-radius*radius*2.25;
    float h=b*b-c;
    if(h<0.0) continue;
    h=sqrt(h);

    float t=max(0.5,-b-h);
    float tEnd=min(hitT,-b+h);
    if(t>tEnd) continue;

    bool hit=false;
    float matId=0.0;
    float minD=1e6;
    int limit=int(mix(20.0,40.0,uQuality));

    for(int s=0;s<40;s++){
      if(s>=limit || t>tEnd) break;
      vec3 lp=ro+rd*t-center;
      vec2 r=mapEntity(lp,radius,meta.x,meta.y,meta.z);
      minD=min(minD,r.x);
      if(r.x<max(0.65,radius*0.0032)){
        hit=true;
        matId=r.y;
        break;
      }
      t += max(r.x*0.78,0.55);
    }

    float aura=exp(-max(0.0,minD)/(radius*0.17));
    vec3 auraCol=spectral(meta.y*0.13+uTime*0.015+matId*0.11);

    if(hit && t<hitT){
      hitT=t;
      vec3 lp=ro+rd*t-center;
      vec3 n=entityNormal(lp,radius,meta.x,meta.y,meta.z);
      vec3 light=normalize(vec3(0.45,0.78,-0.35));
      float diff=max(0.08,dot(n,light));
      float fres=pow(1.0-max(0.0,dot(n,-rd)),3.0);
      float pulse=0.5+0.5*sin(uTime*1.7+meta.y*6.0+dot(lp,n)*0.012);

      vec3 skin;
      if(matId<0.5) skin=mix(vec3(0.13,0.16,0.17),vec3(0.60,0.74,0.68),pulse*0.45);
      else if(matId<1.5) skin=mix(vec3(0.12,0.09,0.14),vec3(0.52,0.31,0.63),pulse*0.5);
      else if(matId<2.5) skin=mix(vec3(0.15,0.17,0.20),vec3(0.42,0.72,0.85),pulse*0.55);
      else skin=mix(vec3(0.045,0.035,0.055),vec3(0.30,0.10,0.34),pulse*0.42);

      vec3 sub=spectral(meta.y*0.19+dot(n,vec3(.3,.7,.2))*0.12)*fres*(0.34+0.76*uTrip);
      vec3 emit=auraCol*meta.z*(0.18+0.45*pulse);
      col=skin*(0.42+diff*0.95)+sub+emit;
      alpha=1.0;
    }else if(aura>0.015 && hitT>=maxT-0.01){
      col += auraCol*aura*(0.08+0.22*uTrip)*(0.6+meta.z);
      alpha=max(alpha,aura*0.18);
    }
  }

  return vec4(col,clamp(alpha,0.0,1.0));
}

vec4 blackHole(vec3 ro,inout vec3 rd){
  if(uBlackHoleMeta.z<0.05) return vec4(0.0);

  vec3 center=uBlackHole.xyz;
  float rs=uBlackHole.w;
  vec3 to=center-ro;
  float t=dot(to,rd);
  if(t<0.0) return vec4(0.0);

  vec3 closest=ro+rd*t;
  vec3 offset=closest-center;
  float b=length(offset);
  if(b>rs*9.0) return vec4(0.0);

  vec3 bend=normalize(center-closest);
  float strength=(rs*rs*1.3)/max(rs*rs*0.62,b*b);
  rd=normalize(rd+bend*clamp(strength,0.0,1.25));

  float photon=rs*1.48;
  float horizon=smoothstep(photon*1.05,photon*0.90,b);
  float ring=exp(-abs(b-photon)/(rs*0.11));

  vec3 diskNormal=normalize(vec3(0.23,0.93,-0.28));
  float denom=dot(rd,diskNormal);
  vec3 disk=vec3(0.0);

  if(abs(denom)>0.002){
    float td=dot(center-ro,diskNormal)/denom;
    if(td>0.0){
      vec3 hit=ro+rd*td-center;
      float r=length(hit);
      if(r>photon*0.95 && r<rs*6.2){
        vec3 t1=normalize(cross(diskNormal,vec3(0.0,0.0,1.0)));
        vec3 t2=cross(diskNormal,t1);
        float x=dot(hit,t1),y=dot(hit,t2);
        float ang=atan(y,x)+rs*3.0/max(r,rs)-uTime*(0.7+uBlackHoleMeta.x);
        float plasma=texture(uNoise3D,vec3(cos(ang),sin(ang),uTime*0.03)*r*0.002).r;
        float radial=smoothstep(photon,rs*2.0,r)*smoothstep(rs*6.2,rs*2.5,r);
        vec3 vel=normalize(-t1*sin(atan(y,x))+t2*cos(atan(y,x)));
        float dop=clamp(1.0+dot(vel,-rd)*0.55,0.45,1.7);
        vec3 hot=mix(vec3(1.0,0.22,0.045),vec3(1.0,0.90,0.72),plasma);
        hot=mix(hot,vec3(0.62,0.84,1.0),sat((dop-1.12)*1.8));
        disk=hot*radial*(0.75+plasma*1.7)*dop*1.65;
      }
    }
  }

  vec3 arc=mix(vec3(1.0,0.48,0.12),vec3(0.70,0.88,1.0),uBlackHoleMeta.x)*ring*(1.2+uBlackHoleMeta.x);
  vec3 nova=vec3(0.0);
  if(uBlackHoleMeta.y>0.01){
    float wave=exp(-b/(rs*(2.3+uBlackHoleMeta.y*7.5)));
    nova=mix(vec3(0.50,0.88,1.0),vec3(1.0,0.94,0.80),wave)*wave*uBlackHoleMeta.y*4.2;
  }

  return vec4(disk+arc+nova,horizon);
}

vec3 gameplayGlow(vec3 ro,vec3 rd,float maxT){
  vec3 glow=vec3(0.0);

  for(int i=0;i<6;i++){
    vec4 p=uPortals[i];
    vec4 m=uPortalMeta[i];
    if(abs(m.w)<0.01) continue;
    vec3 n=normalize(m.xyz);
    float denom=dot(rd,n);
    if(abs(denom)>0.001){
      float t=dot(p.xyz-ro,n)/denom;
      if(t>0.5 && t<maxT){
        vec3 hp=ro+rd*t;
        float d=abs(length(hp-p.xyz)-p.w);
        float core=exp(-d*0.16);
        float halo=exp(-d*0.032);
        vec3 c=mix(vec3(0.28,0.88,1.0),spectral(float(i)*0.11+uTime*0.02),uTrip*0.55);
        glow += c*(core*1.6+halo*0.22)*exp(-t*0.00045);
      }
    }
  }

  for(int i=0;i<10;i++){
    vec4 o=uOrbs[i];
    if(o.w<=0.0) continue;
    vec3 oc=o.xyz-ro;
    float t=dot(oc,rd);
    if(t>0.5 && t<maxT){
      float d=sqrt(max(0.0,dot(oc,oc)-t*t));
      if(d<o.w*4.0){
        float core=smoothstep(o.w*1.1,o.w*0.1,d);
        float halo=exp(-d/max(1.0,o.w*0.8));
        glow += mix(vec3(1.0,0.80,0.38),spectral(float(i)*0.09),uTrip*0.45)*(core*1.8+halo*0.55);
      }
    }
  }

  for(int i=0;i<6;i++){
    vec4 s=uShots[i];
    if(s.w<=0.0) continue;
    vec3 oc=s.xyz-ro;
    float t=dot(oc,rd);
    if(t>0.2 && t<maxT){
      float d=sqrt(max(0.0,dot(oc,oc)-t*t));
      float halo=exp(-d/max(1.0,s.w*0.95));
      glow += vec3(0.42,0.92,1.0)*halo*2.1;
    }
  }

  return glow;
}

vec3 tripMist(vec3 ro,vec3 rd,float maxT,float dither){
  float amount=smoothstep(0.42,0.98,uTrip);
  if(amount<=0.001) return vec3(0.0);

  vec3 acc=vec3(0.0);
  float t=120.0+dither*160.0;
  for(int i=0;i<7;i++){
    if(t>maxT) break;
    vec3 p=ro+rd*t;
    vec3 q=p*0.00024+vec3(uGalaxySeed*0.23,-uTime*0.002,0.0);
    vec4 n=texture(uNoise3D,q);
    float filament=pow(sat(n.r*0.72+n.b*0.42-0.44),2.0);
    vec3 c=spectral(n.g*0.8+t*0.00025+uTime*0.018);
    acc += c*filament*amount*0.075;
    t*=1.62;
  }
  return acc;
}

void main(){
  vec2 ndc=gl_FragCoord.xy/uResolution*2.0-1.0;
  float aspect=uResolution.x/max(1.0,uResolution.y);
  vec2 screen=vec2(ndc.x*aspect,ndc.y);

  float fovScale=tan(radians(uFov)*0.5);
  vec3 rd=normalize(uCamForward+uCamRight*screen.x*fovScale+uCamUp*screen.y*fovScale);
  rd=tripWarpDirection(rd);

  float dither=hash12(gl_FragCoord.xy+fract(uTime)*173.0);
  float alt=uCamPos.y;

  vec3 lensed=rd;
  vec4 bh=blackHole(uCamPos,lensed);

  vec3 col=renderSky(uCamPos,lensed,alt);
  col=col*(1.0-bh.a)+bh.rgb;

  float entityMax=6500.0;
  float entityT=entityMax;
  vec4 ent=renderEntities(uCamPos,rd,entityMax,entityT);

  float surfaceT=5200.0;
  vec3 surface=shadeSurface(uCamPos,rd,alt,dither,surfaceT);
  bool surfaceHit=surface.r>=0.0;
  bool entityHit=ent.a>0.98 && entityT<entityMax;
  bool surfaceFront=surfaceHit && (!entityHit || surfaceT<entityT);

  if(surfaceFront){
    col=surface;
  }else if(entityHit){
    col=ent.rgb;
  }else{
    col=mix(col,ent.rgb,ent.a);
  }

  float maxObj=surfaceHit?min(surfaceT,entityT):entityT;

  vec4 clouds=raymarchClouds(uCamPos,rd,maxObj,alt,dither);
  col=col*(1.0-clouds.a)+clouds.rgb;

  col += gameplayGlow(uCamPos,rd,maxObj);
  col += tripMist(uCamPos,rd,maxObj,dither);

  if(uPulseAlpha>0.01){
    vec3 oc=uCamPos-uPulseOrigin;
    float b=dot(oc,rd);
    float c=dot(oc,oc)-uPulseRadius*uPulseRadius;
    float h=b*b-c;
    if(h>0.0){
      h=sqrt(h);
      float t=-b-h;
      if(t<0.0) t=-b+h;
      if(t>0.0 && t<maxObj){
        vec3 p=uCamPos+rd*t;
        vec3 n=normalize(p-uPulseOrigin);
        float rim=pow(1.0-abs(dot(n,rd)),2.0);
        vec3 pc=mix(vec3(0.36,0.90,1.0),spectral(uTime*0.08+n.y*0.2),uTrip);
        col += pc*(0.18+rim*1.25)*uPulseAlpha;
      }
    }
  }

  float aerial=1.0-exp(-max(0.0,min(maxObj,5000.0))*0.000035*(1.0-smoothstep(3500.0,9000.0,alt)));
  vec3 haze=mix(vec3(0.54,0.66,0.75),vec3(0.06,0.08,0.12),smoothstep(1800.0,6000.0,alt));
  col=mix(col,haze,aerial*0.32);

  if(uBoost>0.02){
    float r=length(screen);
    float a=atan(screen.y,screen.x);
    float streak=pow(max(0.0,sin(a*46.0+floor(uTime*20.0)*1.73)),12.0);
    col += vec3(0.52,0.88,1.0)*streak*smoothstep(0.35,1.25,r)*uBoost*0.34;
  }

  fragColor=vec4(max(col,vec3(0.0)),1.0);
}
