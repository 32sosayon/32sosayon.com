// Motor de portada 32: escena nocturna con reflejos, neón y lluvia. WebGL2, sin librerías.
const CAB = `#version 300 es
precision highp float;precision highp int;`;
const RUIDO = `
float h1(float n){return fract(sin(n)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;
const NIEBLA = `
uniform vec3 uOjo,uNiebla;uniform float uDens,uT;
vec3 niebla(vec3 c,vec3 w){float d=length(w-uOjo);float k=1.-exp(-d*uDens*(1.25-.6*smoothstep(0.,70.,w.y)));return mix(c,uNiebla,clamp(k,0.,1.));}`;
const NL = 10;

const V_CAJA = CAB + `
layout(location=0)in vec3 aV;layout(location=1)in vec3 aN;
layout(location=2)in vec3 iP;layout(location=3)in vec3 iS;layout(location=4)in vec3 iC;layout(location=5)in vec4 iX;
uniform mat4 uVP;uniform vec4 uM;uniform float uT;
out vec3 vW,vN,vC;out vec2 vU;flat out vec4 vX;flat out vec3 vS;
void main(){vec3 l=aV*iS;vec3 n=aN;
 if(iX.x>4.5&&iX.x<5.5){float k=aV.y+.5;l.x*=mix(1.,.76,k);l.z*=mix(1.,.62,k);n=normalize(n+vec3(0.,abs(n.y)<.5?.55:0.,0.));}
 if(iX.x>5.5&&iX.x<6.5){float k=cos(iX.z),j=sin(iX.z);l.yz=vec2(k*l.y-j*l.z,j*l.y+k*l.z);n.yz=vec2(k*n.y-j*n.z,j*n.y+k*n.z);}
 if(iX.x>8.5)l.y+=max(0.,sin(uT*7.4+iX.z*6.3))*.22;
 float c=cos(iX.w),s=sin(iX.w);l=vec3(c*l.x+s*l.z,l.y,-s*l.x+c*l.z);n=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);
 vec3 w=l+iP;c=cos(uM.w);s=sin(uM.w);w=vec3(c*w.x+s*w.z,w.y,-s*w.x+c*w.z)+uM.xyz;n=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);
 vW=w;vN=n;vC=iC;vX=iX;vS=iS;
 vU=abs(aN.x)>.5?vec2((aV.z+.5)*iS.z,(aV.y+.5)*iS.y):abs(aN.z)>.5?vec2((aV.x+.5)*iS.x,(aV.y+.5)*iS.y):vec2(aV.x*iS.x,aV.z*iS.z);
 gl_Position=uVP*vec4(w,1.);}`;
// iX: tipo (7 pintura con reflejo, 8 vidrio, 6 tajada de rueda, gira en r; 0 liso, 1 casa, 2 torre, 3 vitrina, 9 persona), brillo propio, semilla, giro
const F_CAJA = CAB + RUIDO + NIEBLA + `
in vec3 vW,vN,vC;in vec2 vU;flat in vec4 vX;flat in vec3 vS;out vec4 o;
uniform vec4 uLP[${NL}];uniform vec3 uLC[${NL}];uniform vec3 uAmb,uAmbS;uniform float uCorte;uniform vec2 uEsp;
// lo que refleja un auto: cielo, ventanas lejanas y, según el lugar, arcos de neón o un techo iluminado
vec3 espejo(vec3 r){vec3 e=uAmbS*mix(.35,2.4,smoothstep(-.15,.55,r.y));e+=vec3(1.,.75,.5)*.5*exp(-abs(r.y-.07)*16.)*step(.5,vn(vec2(atan(r.x,r.z)*14.,floor(r.y*30.))));
 if(uEsp.x>.0){float z=vW.z+r.z/max(r.y,.14)*4.2,b=pow(.5+.5*cos(z*1.2083),10.);e+=uEsp.x*b*smoothstep(.06,.3,r.y)*mix(vec3(2.6,.35,.9),vec3(.7,.6,2.8),step(0.,cos(z*.604)));}
 if(uEsp.y>.0){vec2 q=vW.xz+r.xz/max(r.y,.1)*5.6;float d=step(.18,r.y)*step(abs(q.x),14.7)*step(abs(q.y),6.2);vec2 g=abs(vec2(mod(q.x+4.5,9.)-4.5,abs(q.y)-3.));e+=uEsp.y*d*(vec3(.30,.34,.32)+vec3(2.6,3.,2.8)*step(g.x,1.6)*step(g.y,.85));}
 return e;}
void main(){if(vW.y<uCorte)discard;
 vec3 n=normalize(vN);vec3 col=vC;float tipo=vX.x;bool pared=abs(n.y)<.5;vec3 em=vC*vX.y;
 vec2 fw=fwidth(vU);
 if(pared&&tipo>.5&&tipo<1.5){float a=1.-smoothstep(.08,.3,fw.x);n=normalize(n+a*.35*sin(vU.x*21.)*vec3(n.z,0,-n.x));col*=.86+.2*vn(vU*vec2(.9,.35)+vX.z*9.);col*=.8+.2*smoothstep(0.,2.,vU.y);}
 else if(tipo<.5)col*=.86+.22*vn(vW.xz*.7+vW.y*.5);
 vec3 l=mix(uAmb,uAmbS,n.y*.5+.5);
 for(int i=0;i<${NL};i++){vec3 d=uLP[i].xyz-vW;float r=uLP[i].w;float q=dot(d,d);l+=uLC[i]*(max(dot(n,d)/sqrt(q+.01),0.)*.85+.15)/(1.+q/(r*r)*6.)*smoothstep(r*r*16.,0.,q);}
 vec3 c=col*l;if(tipo>.5&&tipo<2.5)c+=vC*vec3(1.,.66,.45)*(tipo<1.5?.13:.07)*(1.2-.75*smoothstep(0.,7.,vU.y))*float(pared);
 if(tipo>6.5&&tipo<8.5){vec3 V=normalize(vW-uOjo),r=reflect(V,n);float f=pow(1.-max(dot(-V,n),0.),4.),vid=step(7.5,tipo);vec3 s=espejo(r);for(int i=0;i<${NL};i++){vec3 d=uLP[i].xyz-vW;float q=dot(d,d),R=uLP[i].w;s+=uLC[i]*pow(max(dot(r,d/sqrt(q+.01)),0.),60.)*2.2/(1.+q/(R*R)*2.);}c=c*(1.-.5*f)+s*mix(.09+.75*f,.16+.8*f,vid);}
 if(pared&&tipo>.5&&tipo<3.5){
  float fam=tipo>1.5&&tipo<2.5?fract(vX.z*7.31):.5;vec2 cel=tipo<1.5?vec2(2.05,2.75):tipo<2.5?(fam<.3?vec2(4.6,3.4):fam<.62?vec2(1.7,3.1):fam<.82?vec2(1.15,3.6):vec2(2.6,2.7)):vec2(3.4,3.6);
  float ancho=abs(vN.x)>.5?vS.z:vS.x;float nx=max(1.,floor(ancho/cel.x));vec2 u=vec2(vU.x/ancho*nx,(vU.y-.35)/cel.y);vec2 id=floor(u),f=fract(u);
  vec2 m=tipo<1.5?vec2(.24,.23):tipo<2.5?(fam<.3?vec2(.02,.3):fam<.62?vec2(.13,.2):fam<.82?vec2(.27,.07):vec2(.2,.27)):vec2(.05,.1);vec2 e=fwidth(u)*.8;
  vec2 b=smoothstep(m-e,m+e,f)*(1.-smoothstep(1.-m-e,1.-m+e,f));float v=b.x*b.y;
  float hh=h2(id+vX.z*71.3+floor(vN.x*3.+vN.z*7.+.5)*3.1);float prende=tipo<1.5?step(.56,hh):tipo<2.5?step(.45+.42*fract(vX.z*3.7),hh):1.;
  prende*=step(1.2,vU.y+float(tipo>2.5)*9.)*step(vU.y,vS.y-.7);
  float h=h2(id*1.7+vX.z*13.);vec3 luz=h<.62?vec3(1.,.62,.27):h<.8?vec3(1.,.83,.58):h<.9?vec3(.45,.78,1.):vec3(1.,.36,.62);
  luz*=.45+.9*h2(id+3.3);luz*=.55+.6*f.y+.25*step(.5,h2(vec2(floor(f.x*5.),id.y+id.x*3.)));
  if(h>.965)luz*=.75+.5*vn(vec2(uT*3.,h*90.));
  float marco=(1.-smoothstep(.02,.05,abs(f.x-.5)))*(1.-smoothstep(.05,.3,fwidth(u.x)));luz*=1.-.7*marco;
  float lejos=smoothstep(.35,1.1,max(fwidth(u.x),fwidth(u.y)));
  vec3 vid=mix(vec3(.012,.016,.03)+.05*uAmbS,luz*1.55,prende);
  float cub=tipo<1.5?.1:tipo<2.5?.16:.6;c=mix(mix(c,vid,v),c+vec3(1.,.62,.36)*cub,lejos);}
 o=vec4(niebla(c+em,vW),1.);}`;

const V_CART = CAB + `
layout(location=0)in vec2 aQ;uniform mat4 uVP;uniform vec4 uP,uM;uniform vec3 uTam;out vec2 vU;out vec3 vW;
void main(){float c=cos(uP.w),s=sin(uP.w);vec3 l=vec3(aQ.x*uTam.x,aQ.y*uTam.y,0.);l=vec3(c*l.x+s*l.z,l.y,-s*l.x+c*l.z)+uP.xyz;
 c=cos(uM.w);s=sin(uM.w);vec3 w=vec3(c*l.x+s*l.z,l.y,-s*l.x+c*l.z)+uM.xyz;vW=w;vU=aQ+.5;gl_Position=uVP*vec4(w,1.);}`;
const F_CART = CAB + RUIDO + NIEBLA + `
in vec2 vU;in vec3 vW;out vec4 o;uniform sampler2D uTex;uniform vec4 uF;uniform float uCorte;
// uF: fuerza, modo (0 neón con alfa, 1 pantalla), parpadeo, semilla
void main(){if(vW.y<uCorte)discard;vec2 q=vec2(vU.x,1.-vU.y);float es=uF.y>.5?uF.z:0.;
 if(es>0.)q.x+=(vn(vec2(q.y*34.,uT*17.))-.5)*es*.5+step(.965,vn(vec2(q.y*7.,uT*5.)))*es*.2;
 vec4 t=texture(uTex,q);float k=uF.x;if(es>0.){float g=h2(floor(q*vec2(230.,130.))+floor(uT*24.));t.rgb=mix(t.rgb,vec3(g*.85,g*.95,g),smoothstep(0.,.8,es)*.93);t.rgb*=.8+.35*step(.5,fract(q.y*3.-uT*.6));}
 if(uF.z>0.&&uF.y<.5)k*=1.-uF.z*step(.93,vn(vec2(uT*2.1,uF.w)))*step(.4,vn(vec2(uT*31.,uF.w)));
 vec3 c=t.rgb;if(uF.y>.5){c=pow(c,vec3(1.9));vec2 b=smoothstep(vec2(0.),vec2(.012,.02),vU)*smoothstep(vec2(0.),vec2(.012,.02),1.-vU);c*=b.x*b.y*(.94+.06*sin(vU.y*900.));o=vec4(niebla(c*k,vW),1.);}
 else{c=pow(c,vec3(2.1));float d=length(vW-uOjo);o=vec4(c*k*exp(-d*uDens*.6),t.a);}}`;

const V_HALO = CAB + `
layout(location=0)in vec2 aQ;layout(location=1)in vec4 iP;layout(location=2)in vec4 iC;
uniform mat4 uVP;uniform vec3 uDer,uArr;uniform vec4 uM;uniform float uT,uSuelo;out vec2 vQ;out vec4 vC;out vec3 vW;
void main(){float c=cos(uM.w),s=sin(uM.w);vec3 p=vec3(c*iP.x+s*iP.z,iP.y,-s*iP.x+c*iP.z)+uM.xyz;vec3 w=p+(uDer*aQ.x+uArr*aQ.y)*iP.w*2.;vQ=aQ*2.;vC=iC;vW=p;
 if(iC.a>0.)vC.rgb*=.15+.85*pow(.5+.5*sin(uT*iC.a*6.283),6.);gl_Position=uVP*vec4(w,1.);}`;
const F_HALO = CAB + NIEBLA + `
in vec2 vQ;in vec4 vC;in vec3 vW;out vec4 o;void main(){float r=length(vQ);if(r>1.)discard;float a=pow(1.-r,3.)*.5+smoothstep(.12,.0,r)*2.2;float d=length(vW-uOjo);o=vec4(vC.rgb*a*exp(-d*uDens*.55),1.);}`;

const V_HAZ = CAB + `
layout(location=0)in vec2 aQ;layout(location=1)in vec4 iA;layout(location=2)in vec4 iB;layout(location=3)in vec4 iC;
uniform mat4 uVP;uniform vec3 uOjo;uniform float uT;out vec2 vQ;out vec3 vC;
void main(){vec3 a=iA.xyz,d=iB.xyz;
 if(iC.a>50.){float g=uT*.7;d=vec3(sin(g)*length(d),d.y,cos(g)*length(d));}
 else if(iC.a>0.){float g=sin(uT*.55+iC.a)*.42,h=sin(uT*.37+iC.a*2.)*.3;d=vec3(d.x*cos(g)-d.y*sin(g),d.x*sin(g)+d.y*cos(g),d.z+length(d)*h);}
 float t=aQ.y+.5;vec3 p=a+d*t;vec3 lado=normalize(cross(d,uOjo-p));p+=lado*aQ.x*2.*mix(iA.w,iB.w,t);vQ=vec2(aQ.x*2.,t);vC=iC.rgb;gl_Position=uVP*vec4(p,1.);}`;
const F_HAZ = CAB + `in vec2 vQ;in vec3 vC;out vec4 o;void main(){float a=pow(1.-abs(vQ.x),1.7)*pow(1.-vQ.y,1.6)*smoothstep(0.,.03,vQ.y);o=vec4(vC*a,1.);}`;

const V_CIELO = CAB + `layout(location=0)in vec2 aQ;out vec2 vP;void main(){vP=aQ*2.;gl_Position=vec4(vP,.99999,1.);}`;
const F_CIELO = CAB + RUIDO + `
in vec2 vP;out vec4 o;uniform mat4 uInv;uniform vec3 uArriba,uHoriz,uCiudad;uniform vec4 uLuna;uniform float uT,uCerros,uEstr;
void main(){vec4 a=uInv*vec4(vP,-1.,1.),b=uInv*vec4(vP,1.,1.);vec3 d=normalize(b.xyz/b.w-a.xyz/a.w);d.y=abs(d.y);
 vec3 c=mix(uHoriz,uArriba,pow(smoothstep(-.02,.62,d.y),.62));
 vec2 q=d.xz/(d.y+.16);float n=fbm(q*1.15+vec2(uT*.012,0.));float nu=smoothstep(.42,.85,n);
 vec2 e=d.xz/(1.+d.y)*170.;vec2 id=floor(e);float s=h2(id);vec2 f=fract(e)-.5;c+=uEstr*step(.985,s)*smoothstep(.22,.0,length(f))*(.6+.4*sin(uT*2.+s*900.))*smoothstep(.05,.3,d.y)*(1.-nu)*1.2;
 vec3 ld=normalize(uLuna.xyz);float m=dot(d,ld);c+=vec3(.9,.86,1.)*(smoothstep(.99982,.99987,m)*1.25*(.62+.6*fbm(d.xy*150.))+pow(max(m,0.),900.)*.16+pow(max(m,0.),30.)*.045)*uLuna.w;
 c=mix(c,uCiudad*(.35+.65*n)*(1.1-d.y),nu*.62*smoothstep(1.,.0,d.y));
 if(uCerros>0.){float az=atan(d.x,-d.z);float al=uCerros*(.05+.075*fbm(vec2(az*3.1+4.,1.))+.02*fbm(vec2(az*17.,3.)));float dentro=smoothstep(al+.0012,al-.0012,d.y);vec3 cc=uHoriz*.42;vec2 g=vec2(az*150.,d.y*190.);float w=h2(floor(g));vec2 gf=fract(g)-.5;cc+=step(.86,w)*smoothstep(.34,.05,length(gf))*mix(vec3(1.,.6,.28),vec3(.7,.85,1.),step(.965,w))*(.9*smoothstep(al,al*.25,d.y)+.12);c=mix(c,cc,dentro);}
 o=vec4(c,1.);}`;

const V_PISO = CAB + `layout(location=0)in vec2 aQ;uniform mat4 uVP;uniform vec3 uOjo;out vec3 vW;void main(){vW=vec3(aQ.x*1600.+uOjo.x,0.,aQ.y*1600.+uOjo.z);gl_Position=uVP*vec4(vW,1.);}`;
const F_PISO = CAB + RUIDO + NIEBLA + `
in vec3 vW;out vec4 o;uniform sampler2D uRef;uniform vec2 uRes;uniform float uModo;uniform vec3 uAgua,uAmbS,uCar;uniform vec4 uLP[${NL}];uniform vec3 uLC[${NL}];
float ola(vec2 p){return vn(p*.22+uT*vec2(.16,.1))*1.3+vn(p*.6-uT*vec2(.13,.24))*.6+vn(p*1.7+uT*vec2(.5,.2))*.22;}
void main(){vec3 v=uOjo-vW;float d=length(v);v/=d;vec2 uv=gl_FragCoord.xy/uRes;
 if(uModo<.5){float e=.12+d*.004;vec2 p=vW.xz;float a=ola(p);vec2 g=vec2(ola(p+vec2(e,0.))-a,ola(p+vec2(0.,e))-a)/e;g*=1./(1.+d*.012);
  vec3 n=normalize(vec3(-g.x*.34,1.,-g.y*.34));vec2 of=vec2(n.x*.10,n.z*.22)*(.35+.65*smoothstep(0.,60.,d));vec3 r=vec3(0.);
  for(int i=0;i<5;i++){float k=(float(i)-2.)*.011;r+=texture(uRef,clamp(uv+of+vec2(k*.12,k*2.),.002,.998)).rgb;}r*=.2;
  float fr=.05+.95*pow(1.-max(dot(n,v),0.),4.);vec3 c=mix(uAgua*(.7+.5*a),r*1.05,clamp(fr*1.15+.1,0.,1.));o=vec4(niebla(c,vW),1.);}
 else{vec2 p=vW.xz;float gr=vn(p*9.)*.5+vn(p*31.)*.5;float ch=smoothstep(.42,.66,fbm(p*vec2(.16,.07)+3.));float bo=smoothstep(uCar.x+.2,uCar.x-.1,abs(p.x));
  vec3 col=vec3(.030,.031,.037)*(.65+.7*gr);float a=1.-smoothstep(.05,.6,fwidth(p.x)*3.);
  float lin=0.;float x=abs(p.x);lin+=smoothstep(.09,.06,abs(x-uCar.x+.35));float t=step(fract(p.y/9.),.42);lin+=t*smoothstep(.085,.055,x);col=mix(col,vec3(.62,.6,.56)*(.6+.5*gr),clamp(lin,0.,1.)*.8*bo);
  vec3 l=uAmbS*.7;for(int i=0;i<${NL};i++){vec3 q=uLP[i].xyz-vW;float r=uLP[i].w;float z=dot(q,q);l+=uLC[i]*max(q.y/sqrt(z+.01),.12)/(1.+z/(r*r)*6.)*smoothstep(r*r*16.,0.,z);}
  col*=l*2.2;float g1=vn(p*3.+uT*.2),an=0.;vec2 rp=p*1.6;vec2 ri=floor(rp);float h=h2(ri);float fa=fract(uT*1.3+h);float rr=length(fract(rp)-.5);an=uCar.y*smoothstep(.05,.0,abs(rr-fa*.45))*(1.-fa)*ch;
  float rug=mix(.062,.02,ch);vec2 of=vec2((vn(p*6.)-.5)*mix(.010,.005,ch)+(g1-.5)*.004*ch+an*.012,0.);vec3 r=vec3(0.);
  for(int i=0;i<7;i++){float k=(float(i)-3.)*rug;r+=texture(uRef,clamp(uv+of+vec2((gr-.5)*rug*.5,k),.002,.998)).rgb;}r/=7.;
  float fr=mix(.05,.24,ch)+mix(.34,.60,ch)*pow(1.-max(v.y,0.),3.);o=vec4(niebla(col+r*fr*uCar.z+an*.05,vW),1.);}}`;

const V_LLUVIA = CAB + `layout(location=0)in vec2 aQ;layout(location=1)in vec4 iP;uniform mat4 uVP;uniform vec3 uOjo;uniform float uT,uVel;out float vA;
void main(){vec3 b=vec3(46.,26.,46.);vec3 p=iP.xyz*b;p.y-=uT*(24.+iP.w*9.);p.x+=uT*2.;p.z+=uVel;p=mod(p-uOjo,b)-b*.5+uOjo;vec3 v=p-uOjo;float d=length(v);vec3 la=normalize(cross(vec3(.08,1.,0.),v));
 vec3 w=p+la*aQ.x*(.012+.0011*d)+vec3(.08,1.,0.)*aQ.y*(.55+iP.w*.5);vA=smoothstep(1.,4.,d)*smoothstep(23.,10.,d)*(.4+.6*iP.w)*step(0.,p.y);gl_Position=uVP*vec4(w,1.);}`;
const F_LLUVIA = CAB + `in float vA;out vec4 o;uniform vec3 uCol;void main(){o=vec4(uCol*vA,1.);}`;

const V_PLENO = CAB + `layout(location=0)in vec2 aQ;out vec2 vU;void main(){vU=aQ+.5;gl_Position=vec4(aQ*2.,0.,1.);}`;
const F_BAJA = CAB + `in vec2 vU;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uUmb;void main(){vec3 c=texture(uTex,vU).rgb*4.;c+=texture(uTex,vU+uPx).rgb+texture(uTex,vU-uPx).rgb+texture(uTex,vU+vec2(uPx.x,-uPx.y)).rgb+texture(uTex,vU-vec2(uPx.x,-uPx.y)).rgb;c/=8.;if(uUmb>0.){float m=max(c.r,max(c.g,c.b));c=min(c*smoothstep(uUmb,uUmb*2.2,m),vec3(6.));}o=vec4(c,1.);}`;
const F_SUBE = CAB + `in vec2 vU;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uK;void main(){vec3 c=vec3(0.);c+=texture(uTex,vU+uPx*vec2(-2,0)).rgb+texture(uTex,vU+uPx*vec2(2,0)).rgb+texture(uTex,vU+uPx*vec2(0,2)).rgb+texture(uTex,vU+uPx*vec2(0,-2)).rgb;c+=2.*(texture(uTex,vU+uPx*vec2(-1,1)).rgb+texture(uTex,vU+uPx).rgb+texture(uTex,vU-uPx).rgb+texture(uTex,vU+uPx*vec2(1,-1)).rgb);o=vec4(c/12.*uK,1.);}`;
const F_FIN = CAB + RUIDO + `in vec2 vU;out vec4 o;uniform sampler2D uTex,uBlo;uniform float uT,uExp;uniform vec3 uTinte;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 q=vU-.5;vec2 ab=q*dot(q,q)*.006;vec3 c=vec3(texture(uTex,vU+ab).r,texture(uTex,vU).g,texture(uTex,vU-ab).b);c+=texture(uBlo,vU).rgb;c*=uExp*uTinte;c=aces(c);c=pow(c,vec3(1./2.2));c*=1.-dot(q,q)*.5;c+=(h2(vU*vec2(917.,613.)+fract(uT)*17.)-.5)*.028;o=vec4(c,1.);}`;

// --- matrices ---
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function inversa(m) { const r = new Float32Array(16), a = m; const s = [a[0]*a[5]-a[1]*a[4],a[0]*a[6]-a[2]*a[4],a[0]*a[7]-a[3]*a[4],a[1]*a[6]-a[2]*a[5],a[1]*a[7]-a[3]*a[5],a[2]*a[7]-a[3]*a[6]], c = [a[8]*a[13]-a[9]*a[12],a[8]*a[14]-a[10]*a[12],a[8]*a[15]-a[11]*a[12],a[9]*a[14]-a[10]*a[13],a[9]*a[15]-a[11]*a[13],a[10]*a[15]-a[11]*a[14]]; const d = 1/(s[0]*c[5]-s[1]*c[4]+s[2]*c[3]+s[3]*c[2]-s[4]*c[1]+s[5]*c[0]);
  r[0]=(a[5]*c[5]-a[6]*c[4]+a[7]*c[3])*d;r[1]=(-a[1]*c[5]+a[2]*c[4]-a[3]*c[3])*d;r[2]=(a[13]*s[5]-a[14]*s[4]+a[15]*s[3])*d;r[3]=(-a[9]*s[5]+a[10]*s[4]-a[11]*s[3])*d;r[4]=(-a[4]*c[5]+a[6]*c[2]-a[7]*c[1])*d;r[5]=(a[0]*c[5]-a[2]*c[2]+a[3]*c[1])*d;r[6]=(-a[12]*s[5]+a[14]*s[2]-a[15]*s[1])*d;r[7]=(a[8]*s[5]-a[10]*s[2]+a[11]*s[1])*d;r[8]=(a[4]*c[4]-a[5]*c[2]+a[7]*c[0])*d;r[9]=(-a[0]*c[4]+a[1]*c[2]-a[3]*c[0])*d;r[10]=(a[12]*s[4]-a[13]*s[2]+a[15]*s[0])*d;r[11]=(-a[8]*s[4]+a[9]*s[2]-a[11]*s[0])*d;r[12]=(-a[4]*c[3]+a[5]*c[1]-a[6]*c[0])*d;r[13]=(a[0]*c[3]-a[1]*c[1]+a[2]*c[0])*d;r[14]=(-a[12]*s[3]+a[13]*s[1]-a[14]*s[0])*d;r[15]=(a[8]*s[3]-a[9]*s[1]+a[10]*s[0])*d;return r; }

// rueda redonda: seis tajadas que forman un polígono de doce lados
export const rueda = (x, y, z, ancho, radio, c) => Array.from({ length: 6 }, (_, i) => ({ p: [x, y, z], s: [ancho + i * .002, radio * 1.932, radio * .5176], c, t: 6, r: i * Math.PI / 6 }));
export const azar = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export function crearMundo(canvas, E, { calidad = 1 } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
  const FI = hdr ? gl.RGBA16F : gl.RGBA8, FT = hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); p[t] = x; } gl.linkProgram(p); return p; };
  const P = { caja: prog(V_CAJA, F_CAJA), cart: prog(V_CART, F_CART), halo: prog(V_HALO, F_HALO), haz: prog(V_HAZ, F_HAZ), cielo: prog(V_CIELO, F_CIELO), piso: prog(V_PISO, F_PISO), lluvia: prog(V_LLUVIA, F_LLUVIA), baja: prog(V_PLENO, F_BAJA), sube: prog(V_PLENO, F_SUBE), fin: prog(V_PLENO, F_FIN) };
  for (const k in P) { const p = P[k]; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('mundo32', k, gl.getShaderInfoLog(p[gl.VERTEX_SHADER]), gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]), gl.getProgramInfoLog(p)); return null; } const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } p.u = u; }
  const buf = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };
  const cubo = []; for (const [n, a, b] of [[[1,0,0],[0,1,0],[0,0,1]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[0,0,1],[1,0,0]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[0,1,0],[1,0,0]]]) for (const [i, j] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) { for (let k = 0; k < 3; k++) cubo.push((n[k] + a[k] * i + b[k] * j) / 2); cubo.push(...n); }
  const bCubo = buf(new Float32Array(cubo)), bCara = buf(new Float32Array([-.5,-.5,.5,-.5,-.5,.5,.5,.5]));
  const vao = (base, tams, inst, itams) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); let l = 0; const pon = (b, ts, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); const st = ts.reduce((a, c) => a + c) * 4; let o = 0; for (const t of ts) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, t, gl.FLOAT, false, st, o); gl.vertexAttribDivisor(l, d); o += t * 4; l++; } }; pon(base, tams, 0); if (inst) pon(inst, itams, 1); gl.bindVertexArray(null); return v; };
  const vCara = vao(bCara, [2]);
  const grupo = g => { const r = { mov: g.mov, m: [0, 0, 0, 0] };
    const c = g.cajas || []; if (c.length) { const d = new Float32Array(c.length * 13); c.forEach((x, i) => d.set([...x.p, ...x.s, ...x.c, x.t || 0, x.e || 0, x.r ?? (i * .618 % 1), x.g || 0], i * 13)); r.cajas = [vao(bCubo, [3, 3], buf(d), [3, 3, 3, 4]), c.length]; }
    r.mallas = (g.mallas || []).map(x => [vao(buf(x.v), [3, 3], buf(new Float32Array([...x.p, ...x.s, ...x.c, x.t || 0, x.e || 0, 0, 0])), [3, 3, 3, 4]), x.v.length / 6]);
    const h = g.halos || []; if (h.length) { const d = new Float32Array(h.length * 8); h.forEach((x, i) => d.set([...x.p, x.r, ...x.c, x.b || 0], i * 8)); r.halos = [vao(bCara, [2], buf(d), [4, 4]), h.length]; }
    const z = g.haces || []; if (z.length) { const d = new Float32Array(z.length * 12); z.forEach((x, i) => d.set([...x.p, x.w0, ...x.d, x.w1, ...x.c, x.m || 0], i * 12)); r.haces = [vao(bCara, [2], buf(d), [4, 4, 4]), z.length]; }
    r.carteles = (g.carteles || []).map(cartel); return r; };
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  function subir(t, img) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); sucio = true; }
  let sucio = true;
  function cartel(c) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 22, 40, c.pantalla ? 255 : 0])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); const r = { ...c, tex: t, imagen(src) { if (typeof src === 'string') { const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async'; r.pide = src; i.onload = () => r.pide === src && subir(t, i); i.src = src; } else subir(t, src); } }; c.ref = r; if (c.img) r.imagen(c.img); return r; }
  const G = [grupo(E), ...(E.grupos || []).map(grupo)];
  const nLl = Math.round((E.lluvia || 0) * calidad); let vLl; if (nLl) { const d = new Float32Array(nLl * 4), z = azar(9); for (let i = 0; i < d.length; i++) d[i] = z(); vLl = vao(bCara, [2], buf(d), [4]); }

  // --- destinos ---
  let W = 0, H = 0, D = {};
  const texd = (w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, FI, w, h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const prof = (o, m) => { o.p = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, o.p); m ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, m, gl.DEPTH_COMPONENT24, o.w, o.h) : gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, o.w, o.h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, o.p); return o; };
  function soltar() { for (const k in D) for (const o of [].concat(D[k])) { if (o.t) gl.deleteTexture(o.t); if (o.c) gl.deleteRenderbuffer(o.c); if (o.p) gl.deleteRenderbuffer(o.p); gl.deleteFramebuffer(o.f); } D = {}; }
  let escala = calidad;
  function medir() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight, r = Math.min(devicePixelRatio || 1, 1.6) * escala; const lim = Math.min(1, 1920 / Math.max(cw * r, 1));
    const w = Math.max(2, Math.round(cw * r * lim)), h = Math.max(2, Math.round(ch * r * lim)); if (w === W && h === H) return; W = w; H = h; canvas.width = w; canvas.height = h; soltar();
    const ms = Math.min(escala < .75 ? 2 : 4, Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, FI, gl.SAMPLES) || [0])));
    if (ms > 1) { const o = { w, h }; o.f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); o.c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, o.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, FI, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, o.c); prof(o, ms); D.ms = o; D.esc = texd(w, h); } else D.esc = prof(texd(w, h));
    const k = Math.min(.5, 760 / w); D.ref = prof(texd(Math.max(2, w * k | 0), Math.max(2, h * k | 0)));
    D.blo = []; for (let i = 1; i <= 5; i++) D.blo.push(texd(Math.max(2, w >> i), Math.max(2, h >> i))); sucio = true;
  }
  const cam = { p: [0, 5, 60], m: [0, 5, 0], ancho: 40, fov: 42, cx: 0, cy: 0 };
  let vp, vpR;
  function camara() {
    const as = W / H, f = norm([cam.m[0] - cam.p[0], cam.m[1] - cam.p[1], cam.m[2] - cam.p[2]]), dist = Math.hypot(cam.m[0] - cam.p[0], cam.m[1] - cam.p[1], cam.m[2] - cam.p[2]);
    const util = cam.util || 1, tb = Math.tan(cam.fov * Math.PI / 360), ta = cam.ancho / 2 / dist / (as * util); const t = Math.min(Math.max(tb, ta), 1.75);
    const n = .3, fr = 1500, r = norm(cruz(f, [0, 1, 0])), u = cruz(r, f);
    const V = e => { const q = [r, u].map(a => e ? [a[0], -a[1], a[2]] : a), z = e ? [f[0], -f[1], f[2]] : f, o = e ? [cam.p[0], -cam.p[1], cam.p[2]] : cam.p; return new Float32Array([q[0][0], q[1][0], -z[0], 0, q[0][1], q[1][1], -z[1], 0, q[0][2], q[1][2], -z[2], 0, -punto(q[0], o), -punto(q[1], o), punto(z, o), 1]); };
    const Pm = new Float32Array([1 / (t * as), 0, 0, 0, 0, 1 / t, 0, 0, -cam.cx, -cam.cy, -(fr + n) / (fr - n), -1, 0, 0, -2 * fr * n / (fr - n), 0]);
    vp = mul(Pm, V(0)); const M = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); vpR = mul(vp, M); cam.r = r; cam.u = u; cam.f = f;
  }
  const proyectar = p => { const m = vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return { x: ((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5) * canvas.clientWidth, y: (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5) * canvas.clientHeight, w }; };
  const col = E.cielo; let LP = new Float32Array(NL * 4), LC = new Float32Array(NL * 3);
  function luces(t) { const L = (E.luces || []).concat(...G.slice(1).map((g, i) => ((E.grupos[i].luces) || []).map(l => ({ ...l, p: [l.p[0] + g.m[0], l.p[1] + g.m[1], l.p[2] + g.m[2]] })))); const c = [cam.p[0] + cam.f[0] * 18, cam.p[1], cam.p[2] + cam.f[2] * 18]; const s = L.map(l => [Math.hypot(l.p[0] - c[0], l.p[1] - c[1], l.p[2] - c[2]) - l.r * 2.5, l]).sort((a, b) => a[0] - b[0]).slice(0, NL); LP.fill(0); LC.fill(0); s.forEach(([, l], i) => { LP.set([...l.p, l.r], i * 4); LC.set(l.c, i * 3); }); for (let i = s.length; i < NL; i++) LP[i * 4 + 3] = 1; }
  function comun(p, m, t) { gl.useProgram(p); const u = p.u; if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, m); if (u.uOjo) gl.uniform3fv(u.uOjo, cam.p); if (u.uNiebla) gl.uniform3fv(u.uNiebla, col.niebla); if (u.uDens) gl.uniform1f(u.uDens, col.densidad); if (u.uT) gl.uniform1f(u.uT, t); if (u.uM) gl.uniform4f(u.uM, 0, 0, 0, 0); if (u.uLP) { gl.uniform4fv(u.uLP, LP); gl.uniform3fv(u.uLC, LC); } if (u.uAmb) gl.uniform3fv(u.uAmb, col.ambiente); if (u.uAmbS) gl.uniform3fv(u.uAmbS, col.ambienteAlto); return u; }
  function escena(m, t, ref) {
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    let u = comun(P.caja, m, t); gl.uniform2f(u.uEsp, ...(E.espejo || [0, 0])); gl.uniform1f(u.uCorte, ref ? 0 : -50); for (const g of G) if (g.cajas) { gl.uniform4fv(u.uM, g.m); gl.bindVertexArray(g.cajas[0]); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, g.cajas[1]); for (const [v, n] of g.mallas) { gl.bindVertexArray(v); gl.drawArraysInstanced(gl.TRIANGLES, 0, n, 1); } }
    u = comun(P.cart, m, t); gl.uniform1f(u.uCorte, ref ? 0 : -50); gl.bindVertexArray(vCara); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uTex, 0);
    const dib = (g, c) => { gl.uniform4fv(u.uM, g.m); gl.uniform4f(u.uP, ...c.p, c.g || 0); gl.uniform3f(u.uTam, c.w, c.h, 0); gl.uniform4f(u.uF, c.k ?? 1, c.pantalla ? 1 : 0, c.pantalla ? c.estatica || 0 : c.falla || 0, c.p[0] * .37); gl.bindTexture(gl.TEXTURE_2D, c.tex); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    for (const g of G) for (const c of g.carteles) if (c.pantalla) dib(g, c);
    if (!ref) { u = comun(P.piso, m, t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, D.ref.t); gl.uniform1i(u.uRef, 0); gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uModo, E.piso.tipo === 'agua' ? 0 : 1); gl.uniform3fv(u.uAgua, E.piso.color || [.01, .02, .04]); gl.uniform3f(u.uCar, E.piso.media || 6, E.lluvia ? 1 : 0, E.piso.reflejo ?? 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.depthFunc(gl.LEQUAL); gl.depthMask(false); u = comun(P.cielo, m, t); gl.uniformMatrix4fv(u.uInv, false, inversa(m)); gl.uniform3fv(u.uArriba, col.arriba); gl.uniform3fv(u.uHoriz, col.horizonte); gl.uniform3fv(u.uCiudad, col.nube); gl.uniform4fv(u.uLuna, col.luna); gl.uniform1f(u.uCerros, col.cerros || 0); gl.uniform1f(u.uEstr, col.estrellas ?? 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND); u = comun(P.cart, m, t); gl.uniform1f(u.uCorte, ref ? 0 : -50); gl.uniform1i(u.uTex, 0); gl.blendFunc(gl.ONE, gl.ONE); for (const g of G) for (const c of g.carteles) if (!c.pantalla) dib(g, c);
    gl.blendFunc(gl.ONE, gl.ONE); u = comun(P.halo, m, t); gl.uniform3fv(u.uDer, cam.r); gl.uniform3fv(u.uArr, cam.u); for (const g of G) if (g.halos) { gl.uniform4fv(u.uM, g.m); gl.bindVertexArray(g.halos[0]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.halos[1]); }
    comun(P.haz, m, t); for (const g of G) if (g.haces) { gl.bindVertexArray(g.haces[0]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.haces[1]); }
    if (vLl && !ref) { u = comun(P.lluvia, m, t); gl.uniform3fv(u.uCol, E.colorLluvia || [.1, .11, .15]); gl.uniform1f(u.uVel, E.avanceLluvia || 0); gl.bindVertexArray(vLl); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nLl); }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.depthFunc(gl.LESS);
  }
  const pleno = (p, d, t, px, k) => { gl.bindFramebuffer(gl.FRAMEBUFFER, d ? d.f : null); gl.viewport(0, 0, d ? d.w : W, d ? d.h : H); gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u.uTex, 0); if (px) gl.uniform2f(p.u.uPx, ...px); if (p.u.uUmb) gl.uniform1f(p.u.uUmb, k || 0); if (p.u.uK) gl.uniform1f(p.u.uK, k ?? 1); };
  function cuadro(t) {
    medir(); if (cam.p[1] < .5) cam.p[1] = .5; camara(); for (const g of G) if (g.mov) g.m = g.mov(t); luces(t); gl.bindVertexArray(vCara);
    gl.bindFramebuffer(gl.FRAMEBUFFER, D.ref.f); gl.viewport(0, 0, D.ref.w, D.ref.h); escena(vpR, t, true);
    const o = D.ms || D.esc; gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.viewport(0, 0, W, H); escena(vp, t, false);
    if (D.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, D.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, D.esc.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(vCara); let s = D.esc; D.blo.forEach((b, i) => { pleno(P.baja, b, s.t, [.5 / b.w, .5 / b.h], i ? 0 : (E.umbral || .75)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); s = b; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = D.blo.length - 1; i > 0; i--) { pleno(P.sube, D.blo[i - 1], D.blo[i].t, [.5 / D.blo[i].w, .5 / D.blo[i].h], .85); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.disable(gl.BLEND);
    pleno(P.fin, null, D.esc.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, D.blo[0].t); gl.uniform1i(P.fin.u.uBlo, 1); gl.uniform1f(P.fin.u.uT, t); gl.uniform1f(P.fin.u.uExp, E.exposicion || 1.1); gl.uniform3fv(P.fin.u.uTinte, E.tinte || [1, 1, 1]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.activeTexture(gl.TEXTURE0); sucio = false;
  }
  return { cam, cuadro, proyectar, gl, get sucio() { return sucio; }, get escala() { return escala; }, set escala(v) { escala = v; } };
}

// Letrero de neón dibujado en un lienzo: tubo claro con brillo de color.
export function neon(texto, { fuente = '700 200px system-ui', color = '#ff5b8f', centro = '#fff', grosor = 5, relleno = null, alto = 256, aire = 60 } = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = fuente; const w = Math.ceil(x.measureText(texto).width) + aire * 2; c.width = w; c.height = alto;
  x.font = fuente; x.textBaseline = 'middle'; x.textAlign = 'center'; x.lineJoin = 'round'; x.fillStyle = '#000'; x.fillRect(0, 0, w, alto); const cx = w / 2, cy = alto * .52;
  if (relleno) { x.fillStyle = relleno; x.fillText(texto, cx, cy); }
  x.shadowColor = color; x.strokeStyle = color; for (const [b, g] of [[34, grosor * 1.6], [14, grosor * 1.5]]) { x.shadowBlur = b; x.lineWidth = g; x.strokeText(texto, cx, cy); } x.shadowBlur = 0; x.strokeStyle = centro; x.lineWidth = grosor * .55; x.strokeText(texto, cx, cy); return c;
}

// Recorrido: la posición de lectura mueve la cámara entre paradas.
export function recorrido(mundo, paradas, { alCuadro, alFallar, util = () => ({}) } = {}) {
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches; let meta = 0, p = 0, mx = 0, my = 0, sx = 0, sy = 0, vivo = true, ant = 0, t = 40, lentos = 0, n = 0, suma = 0;
  const sua = x => x * x * (3 - 2 * x), mez = (a, b, k) => a + (b - a) * k;
  function poner(q, tt) { q = Math.max(0, Math.min(paradas.length - 1, q)); const i = Math.min(paradas.length - 2, Math.floor(q)), k = sua(q - i), a = paradas[i], b = paradas[i + 1], c = mundo.cam, arco = Math.sin(k * Math.PI);
    for (let j = 0; j < 3; j++) { c.p[j] = mez(a.p[j], b.p[j], k); c.m[j] = mez(a.m[j], b.m[j], k); } c.p[1] += arco * (b.arco?.[0] || 0); c.p[2] += arco * (b.arco?.[1] || 0); c.ancho = mez(a.ancho, b.ancho, k); const u = util(q); c.cx = u.cx || 0; c.cy = u.cy || 0; c.util = u.util || 1;
    const d = Math.hypot(c.m[0] - c.p[0], c.m[2] - c.p[2]); if (!quieto) { c.p[0] += (sx + Math.sin(tt * .21) * .25) * d * .02; c.p[1] += (-sy + Math.sin(tt * .17) * .25) * d * .012; } }
  function paso(ahora) { if (!vivo) return; requestAnimationFrame(paso); if (document.hidden || mundo.pausa) { ant = 0; return; } const dt = ant ? Math.min(.1, (ahora - ant) / 1000) : .016; if (ant && ahora - ant < 14) return; ant = ahora;
    if (quieto) { if (p === meta && !mundo.sucio && n > 3) return; p = meta; n++; } else { t += dt; p += (meta - p) * (1 - Math.exp(-dt * 5)); sx += (mx - sx) * dt * 2.5; sy += (my - sy) * dt * 2.5; n++; if (n > 20) { suma += dt; lentos++; if (lentos === 24) { const m = suma / 24; if (m > .03) { if (mundo.escala > .45) { mundo.escala = Math.max(.45, mundo.escala * (m > .06 ? .62 : .82)); n = 12; } else if (m > .095) { vivo = false; alFallar?.(); return; } } suma = lentos = 0; } } }
    poner(p, t); mundo.cuadro(t); alCuadro?.(p, t); }
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  return { ir(q) { meta = q; }, saltar(q) { meta = p = q; }, empezar() { requestAnimationFrame(paso); }, parar() { vivo = false; }, fijo(q, tt) { vivo = false; p = q; poner(q, tt); mundo.cuadro(tt); alCuadro?.(q, tt); } };
}

// Arco de neón en un lienzo, para túneles y portales.
export function arco(color = '#ff2f75', centro = '#ffe3ee') { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1024; c.height = 560; x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 560); x.lineCap = 'round'; const t = () => { x.beginPath(); x.moveTo(72, 556); x.lineTo(72, 500); x.arc(512, 500, 440, Math.PI, 0); x.lineTo(952, 556); x.stroke(); }; x.shadowColor = x.strokeStyle = color; for (const [b, w] of [[60, 15], [24, 13]]) { x.shadowBlur = b; x.lineWidth = w; t(); } x.shadowBlur = 0; x.strokeStyle = centro; x.lineWidth = 6; t(); return c; }

// Luces de fiesta: aparecen solas del 1 de diciembre al 6 de enero y se van sin tocar nada. ?fiesta las muestra para probar.
export const enFiestas = () => { const d = new Date(), m = d.getMonth(), n = d.getDate(); return m === 11 || (m === 0 && n <= 6) || new URLSearchParams(location.search).has('fiesta'); };
// Cada tramo es [desde, hasta, cuántas, caída, tamaño]. Los cuatro colores se turnan para apagarse un momento.
export function guirnaldas(tramos) {
  if (!enFiestas()) return []; const C = [[3, .25, .18], [.22, 2.3, .6], [2.6, 1.6, .3], [.35, .95, 3]], g = C.map(() => []); let k = 0;
  for (const [a, b, n, caida, r = .34] of tramos) for (let i = 0; i < n; i++) { const u = i / (n - 1); g[k++ % 4].push({ p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * caida, a[2] + (b[2] - a[2]) * u], r, c: C[(k - 1) % 4] }); }
  return g.map((halos, i) => ({ halos, mov: t => [0, (t * .55 + i) % 4 < .5 ? -500 : 0, 0, 0] }));
}
