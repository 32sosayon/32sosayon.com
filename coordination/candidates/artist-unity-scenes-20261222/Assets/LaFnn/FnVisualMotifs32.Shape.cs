using System;
using UnityEngine;
namespace Motor32.LaFnn {
 public sealed partial class FnVisualMotifs32 {
  static void Shape(string motif,FnMotifMesh32[] g){
   Vector3 V(float x,float y,float z=0){return new Vector3(x,y,z);}
   void B(int k,float x,float y,float z,float w,float h,float d,float roll=0){g[k].Box(V(x,y,z),V(w,h,d),Quaternion.Euler(0,0,roll));}
   void E(int k,float x,float y,float z,float rx,float ry,float rz){g[k].Ellipsoid(V(x,y,z),V(rx,ry,rz));}
   void R(int k,float x,float y,float z,float rx,float ry,float t=.035f){g[k].Ring(V(x,y,z),rx,ry,t);}
   void L(int k,Vector3 a,Vector3 b,float width=.06f){g[k].Beam(a,b,width,width);}
   void Frame(int k,float x,float y,float z,float w,float h){L(k,V(x-w,y-h,z),V(x+w,y-h,z));L(k,V(x+w,y-h,z),V(x+w,y+h,z));L(k,V(x+w,y+h,z),V(x-w,y+h,z));L(k,V(x-w,y+h,z),V(x-w,y-h,z));}
   void Triangle(int k,float x,float y,float z,float r){L(k,V(x-r,y-r*.72f,z),V(x,y+r,z),.085f);L(k,V(x,y+r,z),V(x+r,y-r*.72f,z),.085f);L(k,V(x+r,y-r*.72f,z),V(x-r,y-r*.72f,z),.085f);}
   void Car(bool lights){E(0,0,.63f,0,.83f,.31f,.43f);E(1,0,.99f,-.06f,.49f,.25f,.34f);for(int side=-1;side<=1;side+=2){E(2,side*.66f,.42f,.23f,.19f,.22f,.13f);E(2,side*.66f,.42f,-.28f,.19f,.22f,.13f);if(lights)E(2,side*.52f,.72f,.39f,.15f,.09f,.045f);}}
   void Radial(int k,float y,float r,int n){for(int i=0;i<n;i++){float a=2*Mathf.PI*i/n;L(k,V(Mathf.Cos(a)*.18f,y+Mathf.Sin(a)*.18f,0),V(Mathf.Cos(a)*r,y+Mathf.Sin(a)*r,0),.045f);}}
   B(0,0,.10f,0,1.75f,.2f,1.2f);
   switch(motif){
    case "mirror":L(0,V(-.48f,.25f,0),V(-.2f,.78f,0),.18f);E(0,.15f,1.05f,0,.8f,.42f,.18f);E(2,.15f,1.05f,.15f,.72f,.34f,.04f);R(1,.15f,1.05f,.19f,.73f,.35f,.045f);break;
    case "car":Car(true);break;
    case "headlights":Car(true);for(int i=-1;i<=1;i+=2)L(1,V(i*.52f,.72f,.45f),V(i*.85f,.44f,.92f),.045f);break;
    case "cabin":B(0,0,.48f,0,1.5f,.35f,.8f);for(int i=-1;i<=1;i+=2){E(1,i*.39f,.72f,.05f,.31f,.16f,.36f);E(1,i*.39f,1.02f,-.16f,.31f,.42f,.15f);E(2,i*.39f,1.42f,-.16f,.19f,.14f,.13f);}Frame(2,0,1.28f,-.38f,.75f,.48f);break;
    case "house":B(0,0,.86f,0,1.3f,1.3f,.75f);B(1,-.35f,1.65f,0,.82f,.10f,.87f,-24);B(1,.35f,1.65f,0,.82f,.10f,.87f,24);Frame(2,.27f,1.05f,.40f,.23f,.24f);B(2,.27f,1.05f,.39f,.39f,.02f);break;
    case "warm":for(int i=-2;i<=2;i++)L(0,V(i*.25f,.25f,0),V(i*.25f,1.85f,0),.10f);for(int i=0;i<3;i++)E(i%2+1,(i-1)*.4f,1.16f,.2f,.21f,.18f,.15f);break;
    case "lamp":L(0,V(0,.2f,0),V(0,1.9f,0),.11f);L(0,V(0,1.88f,0),V(.42f,1.77f,0),.09f);E(1,.42f,1.72f,0,.23f,.14f,.23f);R(2,.42f,1.72f,.03f,.28f,.17f);break;
    case "chrome":R(1,-.21f,1.18f,.02f,.57f,.30f,.075f);R(2,.23f,1.47f,-.08f,.55f,.31f,.05f);for(int i=-1;i<=1;i++)L(0,V(i*.34f,.35f,0),V(i*.34f+.25f,.85f,0),.10f);break;
    case "pair":for(int i=-1;i<=1;i+=2){E(0,i*.36f,.80f,0,.28f,.58f,.20f);E(1,i*.36f,1.48f,0,.23f,.25f,.21f);}Frame(2,0,1.16f,-.25f,.77f,.76f);break;
    case "paper":for(int i=0;i<5;i++)B(i%2+1,(i%2==0?-.35f:.35f),.6f+i*.26f,(i-2)*.09f,.55f,.34f,.025f,i*13-25);break;
    case "disco":E(1,0,1.28f,0,.65f,.65f,.65f);for(int i=0;i<3;i++)R(2,0,1.28f,0,.73f-i*.15f,.73f-i*.15f,.025f);break;
    case "bokeh":E(1,-.46f,.95f,0,.33f,.33f,.23f);E(2,.32f,1.48f,-.1f,.39f,.39f,.23f);E(1,.54f,.61f,.03f,.19f,.19f,.13f);break;
    case "crystal":for(int i=-1;i<=1;i++){E(i==0?1:2,i*.43f,1.05f+Mathf.Abs(i)*.18f,0,.23f,.68f,.23f);R(0,i*.43f,.58f,0,.28f,.12f,.035f);}break;
    case "flare":Frame(0,0,1.05f,0,.58f,.83f);Radial(1,1.12f,.62f,8);E(2,0,1.12f,.13f,.20f,.20f,.12f);break;
    case "panel":B(0,0,1.05f,0,1.45f,1.55f,.17f);for(int i=0;i<3;i++)B(i%2+1,0,.65f+i*.36f,.12f,1.05f,.17f,.04f,-18+i*14);break;
    case "screen":E(0,0,1.08f,0,.58f,.83f,.16f);B(2,0,1.08f,.15f,.79f,1.19f,.04f);for(int i=0;i<3;i++)B(1,-.12f,.83f+i*.22f,.19f,.39f,.07f,.015f);break;
    case "triangle":Triangle(1,0,1.14f,.10f,.73f);Triangle(2,0,1.13f,-.07f,.46f);break;
    case "lines":for(int i=-2;i<=2;i++)L(i%2==0?1:2,V(-.72f,.35f+(i+2)*.25f,0),V(.72f,1.95f-(i+2)*.25f,.08f),.07f);break;
    case "speaker":for(int i=-1;i<=1;i+=2){B(0,i*.43f,1,0,.72f,1.38f,.53f);R(1,i*.43f,1.15f,.30f,.25f,.25f,.04f);R(2,i*.43f,.62f,.30f,.18f,.18f,.03f);}break;
    case "scanline":B(0,0,1.05f,0,1.45f,1.55f,.14f);for(int i=0;i<9;i++)B(i%3==0?2:1,0,.36f+i*.17f,.10f,1.35f,.035f,.02f);break;
    case "frame":Frame(1,-.12f,1.08f,0,.63f,.72f);Frame(2,.17f,1.17f,.1f,.44f,.54f);break;
    case "skyline":for(int i=0;i<5;i++){float h=.33f+(i%3)*.37f;B(i%2,(-2+i)*.27f,.2f+h*.5f,0,.22f,h,.32f);}for(int i=0;i<3;i++)L(2,V((i-1)*.53f,.2f,-.2f),V((i-1)*.53f,1.95f,-.2f),.055f);break;
    case "lens":R(0,0,1.1f,0,.70f,.70f,.15f);R(1,0,1.1f,.14f,.59f,.59f,.045f);E(2,0,1.1f,.10f,.46f,.46f,.09f);break;
    case "glitch":for(int i=0;i<9;i++)B(i%3,((i%3)-1)*.22f,.38f+i*.17f,0,.68f+(i%2)*.46f,.08f,.09f);break;
    case "portal":R(1,0,1.14f,0,.72f,.88f,.095f);R(2,0,1.14f,.13f,.56f,.70f,.035f);Radial(0,1.14f,.45f,6);break;
    case "moon":E(2,0,1.35f,0,.67f,.67f,.30f);for(int i=-1;i<=1;i++)E(1,i*.45f,.65f,.22f,.40f,.17f,.19f);break;
    case "cards":for(int i=-1;i<=1;i++){B(1,i*.40f,1.08f,i*.03f,.65f,1,.06f,i*18);Frame(2,i*.40f,1.08f,.06f,.24f,.38f);}break;
    case "toy":E(0,0,.82f,0,.43f,.48f,.27f);E(1,0,1.43f,0,.39f,.36f,.25f);for(int i=-1;i<=1;i+=2){E(2,i*.31f,1.72f,0,.17f,.17f,.13f);E(1,i*.42f,.94f,0,.18f,.29f,.15f);E(1,i*.27f,.35f,.05f,.19f,.18f,.22f);}break;
    case "planet":E(0,0,1.15f,0,.68f,.68f,.40f);R(2,0,1.15f,0,.79f,.79f,.025f);Vector3[] q={V(-.20f,1.54f,.36f),V(.12f,1.55f,.36f),V(.28f,1.34f,.36f),V(.07f,1.13f,.36f),V(.00f,.78f,.36f),V(-.14f,1.12f,.36f),V(-.28f,1.37f,.36f)};for(int i=0;i<q.Length;i++)L(1,q[i],q[(i+1)%q.Length],.06f);break;
    case "maze":for(int i=0;i<5;i++)B(i%2+1,(i%2==0?-.37f:.37f),.53f+i*.12f,(i-2)*.16f,1.05f,.19f,.16f);break;
    case "rays":Radial(1,1.14f,.75f,10);E(2,0,1.14f,0,.25f,.25f,.13f);break;
    default:throw new ArgumentException("Unsupported motif: "+motif);
   }
  }
 }
}
