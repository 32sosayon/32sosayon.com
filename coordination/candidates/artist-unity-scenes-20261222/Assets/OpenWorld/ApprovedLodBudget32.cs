using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
namespace Motor32.Lod {
[DefaultExecutionOrder(300)]
public sealed class ApprovedLodBudget32:MonoBehaviour {
 [Serializable] public sealed class Asset {public string Id;public Renderer[] Levels;public float Error1200=-1,Error400=-1;}
 [SerializeField] Camera view;
 [SerializeField] bool manageRenderers=false,protectNearOriginal=false;
 [SerializeField] int triangleBudget=90000,reservedOtherTriangles=10000;
 [SerializeField] Asset[] authored=Array.Empty<Asset>();
 sealed class Entry{public Asset Source;public Renderer[] R;public bool[] Prior;public LodLevel[] Levels;public int Previous=-2;}
 readonly Dictionary<string,Entry> entries=new Dictionary<string,Entry>(StringComparer.Ordinal);
 bool initialized,owned,warned;
 public int TriangleBudget{get{return triangleBudget;}}
 public int ReservedOtherTriangles{get{return reservedOtherTriangles;}}
 public int ManagedBudget{get{return Math.Max(0,triangleBudget-reservedOtherTriangles);}}
 public Camera View{get{return view;}}
 public LodResult LastResult{get;private set;}
 public long ManagedNearPreferred{get;private set;}
 public long? ManagedTriangles{get;private set;}
 public bool IsManaging{get{return manageRenderers&&isActiveAndEnabled;}}
 public bool ApplyRecommendedManagedBudget(int managed){if(!IsManaging||managed<1||reservedOtherTriangles<0||managed>Int32.MaxValue-reservedOtherTriangles)return false;triangleBudget=managed+reservedOtherTriangles;return true;}
 public bool RestoreManagedBudget(int expected,int original,int reserve){if(ManagedBudget!=expected||reservedOtherTriangles!=reserve||original<1||original>Int32.MaxValue-reserve)return false;triangleBudget=original+reserve;return true;}
 static Mesh MeshOf(Renderer r){var sk=r as SkinnedMeshRenderer;if(sk!=null)return sk.sharedMesh;var f=r.GetComponent<MeshFilter>();return f==null?null:f.sharedMesh;}
 static int Tris(Renderer r){var m=MeshOf(r);if(m==null||m.subMeshCount<1)throw new ArgumentException("Missing mesh");long n=0;for(int i=0;i<m.subMeshCount;i++){if(m.GetTopology(i)!=MeshTopology.Triangles||m.GetIndexCount(i)%3!=0)throw new ArgumentException("Not triangle topology");n+=m.GetIndexCount(i)/3;}return checked((int)n);}
 static double Err(float v){if(v==-1)return Double.PositiveInfinity;if(float.IsNaN(v)||float.IsInfinity(v)||v<0)throw new ArgumentException("Invalid error bound");return v;}
 public bool Register(Asset a){if(a==null||String.IsNullOrWhiteSpace(a.Id)||entries.ContainsKey(a.Id)||a.Levels==null||a.Levels.Length!=3)return false;var r=(Renderer[])a.Levels.Clone();if(r.Any(x=>x==null)||r.Distinct().Count()!=3||r.Any(x=>x.GetComponentInParent<LODGroup>()!=null)||entries.Values.Any(e=>e.R.Any(x=>r.Contains(x))))return false;try {var n=r.Select(Tris).ToArray();if(n[0]!=5408||n[1]!=1200||n[2]!=400)return false;double e1=Err(a.Error1200),e2=Err(a.Error400);if(e1>e2)return false;entries.Add(a.Id,new Entry{Source=a,R=r,Levels=new[]{new LodLevel(n[0],0),new LodLevel(n[1],e1),new LodLevel(n[2],e2)}});return true;}catch{return false;}}
 static void Restore(Entry e){if(e.Prior!=null)for(int i=0;i<3;i++)if(e.R[i]!=null)e.R[i].forceRenderingOff=e.Prior[i];e.Prior=null;e.Previous=-2;}
 public bool Unregister(string id){Entry e;if(!entries.TryGetValue(id,out e))return false;Restore(e);entries.Remove(id);Invalidate();return true;}
 void Invalidate(){LastResult=null;ManagedTriangles=null;ManagedNearPreferred=0;}
 void RestoreAll(){foreach(var e in entries.Values)Restore(e);owned=false;Invalidate();}
 void OnDisable(){RestoreAll();}
 void OnDestroy(){RestoreAll();}
 void LateUpdate(){if(!initialized){initialized=true;foreach(var a in authored??Array.Empty<Asset>())if(!Register(a)){Debug.LogWarning("Invalid/duplicate LOD asset registration",this);}}if(!IsManaging){if(owned)RestoreAll();return;}try{
  if(view==null||!view.isActiveAndEnabled||view.orthographic||view.pixelHeight<=0||triangleBudget<1||reservedOtherTriangles<0||reservedOtherTriangles>triangleBudget)throw new InvalidOperationException("Perspective camera and valid budget required");
  foreach(var id in entries.Where(p=>p.Value.R.Any(x=>x==null)).Select(p=>p.Key).ToArray())Unregister(id);
  var planes=GeometryUtility.CalculateFrustumPlanes(view);double focal=LodPolicy32.Focal(view.pixelHeight,view.fieldOfView);var samples=new List<LodSample>();
  foreach(var kv in entries){var e=kv.Value;if(e.R.Any(x=>!x.enabled||!x.gameObject.activeInHierarchy)){Restore(e);continue;}if(e.Prior==null)e.Prior=e.R.Select(x=>x.forceRenderingOff).ToArray();owned=true;Bounds b=e.R[0].bounds;var p=view.worldToCameraMatrix.MultiplyPoint(b.center);double z=Math.Max(0,-p.z);double radius=b.extents.magnitude;if(radius<=0)throw new InvalidOperationException("Empty bounds");
   // Conservative Frobenius scale upper bound for local-space geometric error; protects under nonuniform transforms/shear.
   Matrix4x4 m=e.R[0].localToWorldMatrix;double scale=Math.Sqrt(m.GetColumn(0).sqrMagnitude+m.GetColumn(1).sqrMagnitude+m.GetColumn(2).sqrMagnitude);
   var l=e.Levels.Select(x=>new LodLevel(x.Triangles,x.ErrorMetres*scale)).ToArray();samples.Add(new LodSample{Id=kv.Key,InFrustum=GeometryUtility.TestPlanesAABB(planes,b),Distance=z,Radius=radius,FocalPixels=focal,NearClip=view.nearClipPlane,Previous=e.Previous,Levels=l});}
  var s=new LodSettings{ProtectNearOriginal=protectNearOriginal,ReserveFades=false};var result=LodPolicy32.Select(samples,ManagedBudget,s);long actual=0,near=0;
  foreach(var d in result.Decisions){var e=entries[d.Id];for(int i=0;i<3;i++)e.R[i].forceRenderingOff=i!=d.Selected;e.Previous=d.Selected;if(d.Selected>=0){var r=e.R[d.Selected];if(r.enabled&&r.gameObject.activeInHierarchy&&!r.forceRenderingOff)actual+=Tris(r);}if(d.Near&&d.Desired>=0)near+=e.Levels[d.Desired].Triangles;}
  if(actual!=result.SelectedTriangles)throw new InvalidOperationException("Managed triangle count changed");LastResult=result;ManagedTriangles=actual;ManagedNearPreferred=near;warned=false;
 }catch(Exception e){RestoreAll();if(!warned){warned=true;Debug.LogWarning("LOD fallback (original renderer states restored): "+e.Message,this);}}}
}
}
