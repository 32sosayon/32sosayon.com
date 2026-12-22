using System.Collections.Generic;
using UnityEngine;
namespace Motor32.LaFnn {
 internal sealed class FnMotifMesh32 {
  readonly List<Vector3> v=new List<Vector3>();readonly List<Vector2> uv=new List<Vector2>();readonly List<int> tri=new List<int>();
  public int Triangles{get{return tri.Count/3;}}
  void Q(Vector3 a,Vector3 b,Vector3 c,Vector3 d){int n=v.Count;v.Add(a);v.Add(b);v.Add(c);v.Add(d);uv.Add(Vector2.zero);uv.Add(Vector2.up);uv.Add(Vector2.one);uv.Add(Vector2.right);tri.Add(n);tri.Add(n+1);tri.Add(n+2);tri.Add(n);tri.Add(n+2);tri.Add(n+3);}
  public void Box(Vector3 c,Vector3 size,Quaternion r){Vector3 h=size*.5f;Vector3[] p={new Vector3(-h.x,-h.y,-h.z),new Vector3(h.x,-h.y,-h.z),new Vector3(h.x,h.y,-h.z),new Vector3(-h.x,h.y,-h.z),new Vector3(-h.x,-h.y,h.z),new Vector3(h.x,-h.y,h.z),new Vector3(h.x,h.y,h.z),new Vector3(-h.x,h.y,h.z)};for(int i=0;i<8;i++)p[i]=c+r*p[i];Q(p[0],p[3],p[2],p[1]);Q(p[4],p[5],p[6],p[7]);Q(p[0],p[4],p[7],p[3]);Q(p[1],p[2],p[6],p[5]);Q(p[3],p[7],p[6],p[2]);Q(p[0],p[1],p[5],p[4]);}
  public void Beam(Vector3 a,Vector3 b,float width,float depth){var d=b-a;if(d.sqrMagnitude<.00001f)return;Box((a+b)*.5f,new Vector3(width,d.magnitude,depth),Quaternion.FromToRotation(Vector3.up,d));}
  public void Ellipsoid(Vector3 c,Vector3 r,int rings=8,int sides=12){int start=v.Count,w=sides+1;for(int i=0;i<=rings;i++){float p=Mathf.PI*i/rings;for(int j=0;j<=sides;j++){float t=2*Mathf.PI*j/sides;v.Add(c+new Vector3(r.x*Mathf.Sin(p)*Mathf.Cos(t),r.y*Mathf.Cos(p),r.z*Mathf.Sin(p)*Mathf.Sin(t)));uv.Add(new Vector2((float)j/sides,1f-(float)i/rings));}}for(int i=0;i<rings;i++)for(int j=0;j<sides;j++){int a=start+i*w+j,b=a+1,l=a+w,d=l+1;if(i>0){tri.Add(a);tri.Add(b);tri.Add(l);}if(i<rings-1){tri.Add(b);tri.Add(d);tri.Add(l);}}}
  public void Ring(Vector3 c,float rx,float ry,float tube,int sides=20,int cross=6){int start=v.Count,w=cross+1;for(int i=0;i<=sides;i++){float u=2*Mathf.PI*i/sides;for(int j=0;j<=cross;j++){float t=2*Mathf.PI*j/cross;v.Add(c+new Vector3((rx+tube*Mathf.Cos(t))*Mathf.Cos(u),(ry+tube*Mathf.Cos(t))*Mathf.Sin(u),tube*Mathf.Sin(t)));uv.Add(new Vector2((float)i/sides,(float)j/cross));}}for(int i=0;i<sides;i++)for(int j=0;j<cross;j++){int a=start+i*w+j,b=a+1,l=a+w,d=l+1;tri.Add(a);tri.Add(l);tri.Add(b);tri.Add(b);tri.Add(l);tri.Add(d);}}
  public Mesh Build(string name){var m=new Mesh{name=name};m.SetVertices(v);m.SetUVs(0,uv);m.SetTriangles(tri,0);m.RecalculateNormals();m.RecalculateTangents();m.RecalculateBounds();return m;}
 }
 internal sealed class FnMotifMeshOwner32:MonoBehaviour {
  Mesh mesh;public void Own(Mesh m){mesh=m;}void OnDestroy(){if(mesh==null)return;if(Application.isPlaying)Destroy(mesh);else DestroyImmediate(mesh);}
 }
}
