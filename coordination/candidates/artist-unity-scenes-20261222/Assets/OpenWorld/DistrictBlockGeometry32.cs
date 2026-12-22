using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
namespace Motor32 {
[Serializable] public sealed class DistrictBlockStyle32 {
 public string districtStyle;public Material facade,window,roof;
 [Range(1,20)] public int minFloors=2,maxFloors=5;
 [Range(2.5f,5f)] public float floorHeight=3f;
 [Range(1.5f,4f)] public float windowSpacing=2.4f;
 [Range(.4f,1.6f)] public float windowWidth=1f,windowHeight=1.1f;
 public bool simpleCollider;
}
public struct DistrictBlockResult32 {public int Buildings,Triangles,DrawSlots,Rejected;}
public sealed class DistrictBlockMeshOwner32:MonoBehaviour {
 public Mesh Owned;void OnDestroy(){if(Owned!=null)Destroy(Owned);}
}
public static class DistrictBlockGeometry32 {
 const float RoadClearance=4.5f; // arm half-width 2m + 2.5m clear buffer
 struct Parcel { public float X0,X1,Z0,Z1,Y,Height;public int Floors; }
 struct Box2 {public float X0,X1,Z0,Z1;public Box2(float a,float b,float c,float d){X0=a;X1=b;Z0=c;Z1=d;}}
 struct Segment {public Vector2 A,B;public Segment(Vector2 a,Vector2 b){A=a;B=b;}}
 static bool Finite(float v){return !float.IsNaN(v)&&!float.IsInfinity(v);}
 static uint Hash(string text){unchecked{uint h=2166136261;foreach(char c in text){h=(h^(byte)c)*16777619;h=(h^(byte)(c>>8))*16777619;}return h;}}
 static bool Axis(float a,float d,float lo,float hi,ref float t0,ref float t1){if(Mathf.Abs(d)<.000001f)return a>=lo&&a<=hi;float l=(lo-a)/d,h=(hi-a)/d;if(l>h){float temp=l;l=h;h=temp;}t0=Mathf.Max(t0,l);t1=Mathf.Min(t1,h);return t0<=t1;}
 static bool Crosses(Segment s,Box2 b){float t0=0,t1=1;var d=s.B-s.A;return Axis(s.A.x,d.x,b.X0-RoadClearance,b.X1+RoadClearance,ref t0,ref t1)&&Axis(s.A.y,d.y,b.Z0-RoadClearance,b.Z1+RoadClearance,ref t0,ref t1);}
 static bool InCircle(Box2 b,Vector2 p,float r){float x=Mathf.Clamp(p.x,b.X0,b.X1)-p.x,z=Mathf.Clamp(p.y,b.Z0,b.Z1)-p.y;return x*x+z*z<=r*r;}
 static Vector2 Local(Point p,Point center){return new Vector2((float)(p.X-center.X),(float)(p.Z-center.Z));}
 sealed class Buffer {
  public readonly List<Vector3> V=new List<Vector3>(),N=new List<Vector3>();public readonly List<Vector2> UV=new List<Vector2>();
  public readonly List<int>[] T={new List<int>(),new List<int>(),new List<int>()};public int Triangles;
  public bool Quad(Vector3 a,Vector3 b,Vector3 c,Vector3 d,Vector3 normal,int slot,int limit){if(Triangles+2>limit)return false;int i=V.Count;V.Add(a);V.Add(b);V.Add(c);V.Add(d);for(int j=0;j<4;j++)N.Add(normal);UV.AddRange(new[]{Vector2.zero,Vector2.right,Vector2.one,Vector2.up});
   if(Vector3.Dot(Vector3.Cross(b-a,c-a),normal)>=0)T[slot].AddRange(new[]{i,i+1,i+2,i,i+2,i+3});else T[slot].AddRange(new[]{i,i+2,i+1,i,i+3,i+2});Triangles+=2;return true;
  }
 }
 static void Shell(Buffer q,Parcel p,int roofSlot,int limit){float x=p.X0,X=p.X1,z=p.Z0,Z=p.Z1,y=p.Y,Y=y+p.Height;
  q.Quad(new Vector3(x,y,z),new Vector3(X,y,z),new Vector3(X,Y,z),new Vector3(x,Y,z),Vector3.back,0,limit);
  q.Quad(new Vector3(X,y,Z),new Vector3(x,y,Z),new Vector3(x,Y,Z),new Vector3(X,Y,Z),Vector3.forward,0,limit);
  q.Quad(new Vector3(x,y,Z),new Vector3(x,y,z),new Vector3(x,Y,z),new Vector3(x,Y,Z),Vector3.left,0,limit);
  q.Quad(new Vector3(X,y,z),new Vector3(X,y,Z),new Vector3(X,Y,Z),new Vector3(X,Y,z),Vector3.right,0,limit);
  q.Quad(new Vector3(x,Y,z),new Vector3(X,Y,z),new Vector3(X,Y,Z),new Vector3(x,Y,Z),Vector3.up,roofSlot,limit);
 }
 static void Windows(Buffer q,Parcel p,DistrictBlockStyle32 s,bool low,int limit){if(s.window==null)return;
  int floorStep=low?2:1;for(int side=0;side<4;side++){
   bool alongX=side<2;float span=alongX?p.X1-p.X0:p.Z1-p.Z0;
   int cols=Mathf.Clamp(Mathf.FloorToInt(span/s.windowSpacing),0,low?3:6);if(cols==0)continue;
   float actual=span/(cols+1),halfW=Mathf.Min(s.windowWidth*.5f,actual*.35f),halfH=Mathf.Min(s.windowHeight*.5f,s.floorHeight*.32f);
   if(halfW<.15f||halfH<.15f)continue;
   Vector3 normal=side==0?Vector3.back:side==1?Vector3.forward:side==2?Vector3.left:Vector3.right;
   Vector3 tangent=alongX?Vector3.right:Vector3.forward;
   for(int floor=0;floor<p.Floors;floor+=floorStep)for(int col=1;col<=cols;col++){
    if(q.Triangles+2>limit)return;float y=p.Y+(floor+.58f)*s.floorHeight;
    Vector3 mid=side==0?new Vector3(p.X0+col*actual,y,p.Z0):side==1?new Vector3(p.X0+col*actual,y,p.Z1):side==2?new Vector3(p.X0,y,p.Z0+col*actual):new Vector3(p.X1,y,p.Z0+col*actual);
    mid+=normal*.015f;Vector3 u=tangent*halfW,v=Vector3.up*halfH;q.Quad(mid-u-v,mid+u-v,mid+u+v,mid-u+v,normal,1,limit);
   }
  }
 }
 public static DistrictBlockResult32 Build(GameObject tile,WorldStreamingGrid grid,Cell cell,DistrictBlockStyle32 style,bool low,int triangleBudget,Func<Point,float> groundHeight=null){
  if(tile==null||grid==null||style==null||style.facade==null||style.districtStyle!=grid.DistrictAt(cell).Style)throw new ArgumentException("Missing exact district visual configuration");
  if(style.minFloors<1||style.maxFloors<style.minFloors||style.maxFloors>20||!Finite(style.floorHeight)||style.floorHeight<2.5f||style.floorHeight>5f||!Finite(style.windowSpacing)||style.windowSpacing<1.5f||style.windowSpacing>4f||!Finite(style.windowWidth)||!Finite(style.windowHeight)||style.windowWidth<.4f||style.windowHeight<.4f||style.windowWidth>1.6f||style.windowHeight>1.6f)throw new ArgumentException("Invalid district geometry limits");
  if(triangleBudget<0||triangleBudget>20000)throw new ArgumentOutOfRangeException(nameof(triangleBudget));
  var result=new DistrictBlockResult32();int max=Mathf.Min(low?4:8,triangleBudget/10);if(max==0)return result;
  if(tile.transform.Find("DistrictBlocks32")!=null)throw new InvalidOperationException("Tile already built");
  var bounds=WorldStreamingGrid.Clip(cell);Point center=WorldStreamingGrid.CenterOf(cell);Vector2 lo=Local(new Point(bounds.MinX,bounds.MinZ),center),hi=Local(new Point(bounds.MaxX,bounds.MaxZ),center);
  var arms=new List<Segment>();foreach(Edge edge in new[]{Edge.West,Edge.East,Edge.South,Edge.North}){Point? endpoint=grid.RoadEndpoint(cell,edge);if(endpoint.HasValue)arms.Add(new Segment(Vector2.zero,Local(endpoint.Value,center)));}
  var reserved=new List<Vector2>();foreach(var a in grid.Anchors)if(a.Cell.Equals(cell))reserved.Add(Local(a.Position,center));bool landmark=cell.Equals(WorldStreamingGrid.LandmarkCell);
  float sx=(hi.x-lo.x-4)/4f,sz=(hi.y-lo.y-4)/4f;var parcels=new List<Parcel>();
  var culture=System.Globalization.CultureInfo.InvariantCulture;
  string seed=string.Format(culture,"{0}/{1}/{2}",grid.CityId,cell.X,cell.Z);
  foreach(int k in Enumerable.Range(0,16).OrderBy(i=>Hash(seed+"/"+i.ToString(culture))).ThenBy(i=>i)){
   if(parcels.Count>=max)break;float cx=lo.x+2+(k%4+.5f)*sx,cz=lo.y+2+(k/4+.5f)*sz;
   float hx=sx*.36f,hz=sz*.36f;var box=new Box2(cx-hx,cx+hx,cz-hz,cz+hz);
   if(hx<1.5f||hz<1.5f||box.X0<lo.x+2||box.X1>hi.x-2||box.Z0<lo.y+2||box.Z1>hi.y-2||InCircle(box,Vector2.zero,4.5f)||arms.Any(a=>Crosses(a,box))||reserved.Any(p=>InCircle(box,p,10f))||(landmark&&InCircle(box,Local(WorldStreamingGrid.LandmarkPosition,center),14f))){result.Rejected++;continue;}
   float y=groundHeight==null?0f:groundHeight(new Point(center.X+cx,center.Z+cz));if(!Finite(y)||Mathf.Abs(y)>1000){result.Rejected++;continue;}
   int floors=style.minFloors+(int)(Hash(seed+"/h/"+k.ToString(culture))%(uint)(style.maxFloors-style.minFloors+1));parcels.Add(new Parcel{X0=box.X0,X1=box.X1,Z0=box.Z0,Z1=box.Z1,Y=y,Floors=floors,Height=floors*style.floorHeight});
  }
  if(parcels.Count==0)return result;
  var q=new Buffer();int roofSlot=style.roof==null?0:2;foreach(var p in parcels)Shell(q,p,roofSlot,triangleBudget);foreach(var p in parcels)Windows(q,p,style,low,triangleBudget);
  GameObject go=null;Mesh mesh=null;DistrictBlockMeshOwner32 owner=null;
  try{
   go=new GameObject("DistrictBlocks32");go.SetActive(false);go.transform.SetParent(tile.transform,false);owner=go.AddComponent<DistrictBlockMeshOwner32>();
   mesh=new Mesh{name="DistrictBlocks32_Merged"};owner.Owned=mesh;mesh.SetVertices(q.V);mesh.SetNormals(q.N);mesh.SetUVs(0,q.UV);var activeSlots=Enumerable.Range(0,3).Where(i=>q.T[i].Count>0).ToArray();mesh.subMeshCount=activeSlots.Length;
   Material[] supplied={style.facade,style.window,style.roof};for(int i=0;i<activeSlots.Length;i++)mesh.SetTriangles(q.T[activeSlots[i]],i);mesh.RecalculateBounds();
   go.AddComponent<MeshFilter>().sharedMesh=mesh;go.AddComponent<MeshRenderer>().sharedMaterials=activeSlots.Select(i=>supplied[i]).ToArray();
   if(style.simpleCollider)foreach(var p in parcels){var obstacle=new GameObject("BuildingBox");obstacle.transform.SetParent(go.transform,false);var box=obstacle.AddComponent<BoxCollider>();box.center=new Vector3((p.X0+p.X1)*.5f,p.Y+p.Height*.5f,(p.Z0+p.Z1)*.5f);box.size=new Vector3(p.X1-p.X0,p.Height,p.Z1-p.Z0);}
   result.Buildings=parcels.Count;result.Triangles=q.Triangles;result.DrawSlots=activeSlots.Length;go.SetActive(true);return result;
  }catch{
   if(owner!=null)owner.Owned=null;
   if(mesh!=null)UnityEngine.Object.Destroy(mesh);
   if(go!=null){go.SetActive(false);UnityEngine.Object.Destroy(go);}throw;
  }
 }
}
}
