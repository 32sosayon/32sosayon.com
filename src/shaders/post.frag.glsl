#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uScene;
uniform sampler2D uHistory;
uniform float uHistoryValid;
uniform vec2 uResolution;
uniform float uTime;
uniform float uTrip;
uniform float uBoost;
uniform float uExposure;
uniform float uQuality;

float sat(float x){return clamp(x,0.0,1.0);}

float hash12(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*0.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}

vec3 aces(vec3 x){
  const float a=2.51;
  const float b=0.03;
  const float c=2.43;
  const float d=0.59;
  const float e=0.14;
  return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.0,1.0);
}

vec2 tripUv(vec2 uv){
  vec2 p=uv*2.0-1.0;
  float r=length(p);
  float a=atan(p.y,p.x);

  float t=uTrip*uTrip;
  float breathing=sin(uTime*0.78+r*5.5)*0.006*t;
  float spiral=sin(a*6.0-r*7.0+uTime*0.34)*0.004*t;
  p *= 1.0 + breathing + spiral;

  float edge=smoothstep(0.24,1.12,r);
  p += vec2(
    sin(p.y*8.0+uTime*0.31),
    cos(p.x*7.0-uTime*0.27)
  )*0.0045*t*edge;

  return p*0.5+0.5;
}

vec3 sceneSample(vec2 uv){
  return texture(uScene,clamp(uv,vec2(0.001),vec2(0.999))).rgb;
}

vec3 chromatic(vec2 uv){
  vec2 p=uv-0.5;
  float r=length(p);
  float strength=(0.00035+uTrip*uTrip*0.0038+uBoost*0.0012)*smoothstep(0.15,0.9,r);
  vec2 dir=normalize(p+vec2(1e-5));
  float rr=sceneSample(uv+dir*strength).r;
  float gg=sceneSample(uv).g;
  float bb=sceneSample(uv-dir*strength).b;
  return vec3(rr,gg,bb);
}

vec3 bloom(vec2 uv,vec3 base){
  vec2 px=1.0/uResolution;
  float radius=mix(1.5,3.3,uQuality);
  vec3 b=vec3(0.0);

  b+=sceneSample(uv+vec2( radius,0.0)*px);
  b+=sceneSample(uv+vec2(-radius,0.0)*px);
  b+=sceneSample(uv+vec2(0.0, radius)*px);
  b+=sceneSample(uv+vec2(0.0,-radius)*px);
  b+=sceneSample(uv+vec2( radius, radius)*px*0.72);
  b+=sceneSample(uv+vec2(-radius, radius)*px*0.72);
  b+=sceneSample(uv+vec2( radius,-radius)*px*0.72);
  b+=sceneSample(uv+vec2(-radius,-radius)*px*0.72);
  b*=0.125;

  float lum=max(max(b.r,b.g),b.b);
  vec3 bright=max(b-vec3(0.72),vec3(0.0));
  float gain=0.16+uTrip*0.12+uBoost*0.06;
  return base+bright*gain*(0.8+lum*0.22);
}

vec3 perceptualColor(vec3 c,vec2 uv){
  float t=uTrip;
  if(t<0.01) return c;

  float l=dot(c,vec3(0.2126,0.7152,0.0722));
  vec3 neutral=vec3(l);
  float saturation=1.0+t*0.28;
  c=mix(neutral,c,saturation);

  vec2 p=uv*2.0-1.0;
  float ang=atan(p.y,p.x);
  float pulse=0.5+0.5*sin(uTime*0.52+length(p)*4.0);
  vec3 tint=0.5+0.5*cos(6.2831853*(vec3(0.0,0.33,0.67)+ang*0.08+uTime*0.012));
  c=mix(c,c*(0.76+0.48*tint),smoothstep(0.38,0.96,t)*0.18*pulse);

  return c;
}

void main(){
  vec2 uv=tripUv(vUv);
  vec3 col=chromatic(uv);
  col=bloom(uv,col);

  float exposure=uExposure*(1.0-uBoost*0.04);
  col*=exposure;
  col=perceptualColor(col,uv);

  vec2 p=vUv*2.0-1.0;
  float r2=dot(p,p);
  float vignette=1.0-0.17*r2;
  vignette*=1.0-uTrip*0.045*r2;
  col*=vignette;

  float grain=(hash12(gl_FragCoord.xy+fract(uTime)*719.0)-0.5);
  col+=grain*(0.008+uTrip*0.004)*(1.0-smoothstep(0.0,1.0,uQuality)*0.35);

  if(uTrip>0.68){
    float ring=sin(length(p)*34.0-uTime*2.4);
    float gate=smoothstep(0.82,0.98,abs(ring));
    vec3 ir=0.5+0.5*cos(6.2831853*(vec3(0.0,0.33,0.67)+length(p)*0.31-uTime*0.018));
    col+=ir*gate*smoothstep(0.68,1.0,uTrip)*0.025;
  }

  col=aces(max(col,vec3(0.0)));
  col=pow(col,vec3(1.0/2.2));

  // Temporal persistence only emerges once perception is deeply altered.
  // History is already tone-mapped LDR, so blend happens after filmic conversion.
  float trail=smoothstep(0.52,0.98,uTrip)*(0.035+0.19*uTrip)+uBoost*0.02;
  vec2 drift=vec2(
    sin(uTime*0.23+vUv.y*4.0),
    cos(uTime*0.19+vUv.x*3.0)
  )*0.0018*uTrip;
  vec3 history=texture(uHistory,clamp(vUv+drift,vec2(0.001),vec2(0.999))).rgb;
  col=mix(col,history,clamp(trail*uHistoryValid,0.0,0.24));

  fragColor=vec4(col,1.0);
}
