using System;
using UnityEngine;
using Motor32;
namespace Motor32.LaFnn {
 public sealed class FnSectorVisualHook:MonoBehaviour,ISectorVisualHook {
  [SerializeField] string fnCityId="lafnn509";
  [SerializeField] FnVisualMotifs32 motifs;
  [SerializeField] Material groundPbr;
  [SerializeField,Range(.5f,3)]float motifScale=1.4f;
  static bool Same(string a,string b){return String.Equals(a,b,StringComparison.Ordinal);}
  static void RemoveOwned(GameObject o){if(o==null)return;o.SetActive(false);if(Application.isPlaying)Destroy(o);else DestroyImmediate(o);}
  public void Build(GameObject sectorRoot,WorldStreamingGrid grid,Cell cell,TileBounds bounds,Point center,DistrictSpec district){
   if(grid==null)throw new ArgumentNullException(nameof(grid));if(!Same(grid.CityId,fnCityId))return;
   if(sectorRoot==null)throw new ArgumentNullException(nameof(sectorRoot));if(groundPbr==null)throw new InvalidOperationException("FN ground material missing");
   if(sectorRoot.transform.Find("FN_Visuals")!=null)throw new InvalidOperationException("FN tile visuals already built");
   var owned=new GameObject("FN_Visuals");owned.transform.SetParent(sectorRoot.transform,false);
   Mesh mesh=null;bool ownedMesh=false;
   try{
    float x0=(float)(bounds.MinX-center.X),x1=(float)(bounds.MaxX-center.X),z0=(float)(bounds.MinZ-center.Z),z1=(float)(bounds.MaxZ-center.Z);const float y=-.02f;
    if(x1<=x0||z1<=z0)throw new InvalidOperationException("Invalid FN bounds");
    var floor=new GameObject("FN_Ground");floor.transform.SetParent(owned.transform,false);
    mesh=new Mesh{name="FN tile terrain " + cell};mesh.vertices=new[]{new Vector3(x0,y,z0),new Vector3(x0,y,z1),new Vector3(x1,y,z1),new Vector3(x1,y,z0)};
    mesh.triangles=new[]{0,1,2,0,2,3};mesh.uv=new[]{new Vector2((float)(bounds.MinX/4),(float)(bounds.MinZ/4)),new Vector2((float)(bounds.MinX/4),(float)(bounds.MaxZ/4)),new Vector2((float)(bounds.MaxX/4),(float)(bounds.MaxZ/4)),new Vector2((float)(bounds.MaxX/4),(float)(bounds.MinZ/4))};
    mesh.RecalculateNormals();mesh.RecalculateTangents();mesh.RecalculateBounds();floor.AddComponent<MeshFilter>().sharedMesh=mesh;floor.AddComponent<FnMotifMeshOwner32>().Own(mesh);ownedMesh=true;floor.AddComponent<MeshRenderer>().sharedMaterial=groundPbr;
    var collider=floor.AddComponent<BoxCollider>();collider.center=new Vector3((x0+x1)*.5f,y-.10f,(z0+z1)*.5f);collider.size=new Vector3(x1-x0,.20f,z1-z0);collider.isTrigger=false;collider.enabled=true;
   }catch{if(mesh!=null&&!ownedMesh){if(Application.isPlaying)Destroy(mesh);else DestroyImmediate(mesh);}RemoveOwned(owned);throw;}
  }
  public void BuildMarker(GameObject marker,MissionAnchor anchor){
   if(anchor==null)return;
   if(marker==null)throw new ArgumentNullException(nameof(marker));var data=marker.GetComponent<WorldMissionMarker>();if(data==null)throw new InvalidOperationException("Missing WorldMissionMarker");
   if(!Same(data.CityId,fnCityId)||data.SharedLandmark)return;
   if(!Same(data.MissionId,anchor.Id)||!Same(data.DistrictName,anchor.DistrictName))throw new InvalidOperationException("Anchor metadata mismatch");
   if(motifs==null)throw new InvalidOperationException("Assign FN motif builder");if(marker.transform.Find("FN_Motif")!=null)throw new InvalidOperationException("FN marker already built");
   var owned=new GameObject("FN_Motif");owned.transform.SetParent(marker.transform,false);
   try{var visual=motifs.BuildFor(anchor.Id,owned.transform,motifScale);if(visual==null)throw new InvalidOperationException("FN motif builder returned null");}
   catch{RemoveOwned(owned);throw;}
  }
 }
}
