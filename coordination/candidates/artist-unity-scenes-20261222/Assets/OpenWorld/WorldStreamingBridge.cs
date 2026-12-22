using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
namespace Motor32 {
public interface ISectorVisualHook {
 void Build(GameObject sectorRoot,WorldStreamingGrid grid,Cell cell,TileBounds bounds,Point center,DistrictSpec district);
 void BuildMarker(GameObject marker,MissionAnchor anchor);
}
public sealed class WorldMissionMarker:MonoBehaviour {
 public string CityId, MissionId, DistrictName; public bool SharedLandmark;
}
public sealed class WorldStreamingBridge:MonoBehaviour {
 [SerializeField] bool high;
 [SerializeField] Material roadMaterial;
 [SerializeField] MonoBehaviour visualHook;
 sealed class LiveTile { public GameObject Root; public Mesh Road; public Point Center; }
 readonly Dictionary<Cell,LiveTile> live=new Dictionary<Cell,LiveTile>();
 readonly HashSet<Cell> failed=new HashSet<Cell>();
 readonly Dictionary<string,Dictionary<Cell,MissionAnchor>> anchors=new Dictionary<string,Dictionary<Cell,MissionAnchor>>(StringComparer.Ordinal);
 CityTransition transition;Point player,origin;bool positioned;
 public event Action<Point,Point> OriginChanged;
 public event Action<string,Cell,Exception> BuildFailed;
 public Point Origin{get{return origin;}} public int LiveCount{get{return live.Count;}}
 public bool IsLoaded(Cell c){LiveTile t;return live.TryGetValue(c,out t)&&t.Root!=null&&t.Root.activeInHierarchy;}
 public bool TryGetMarkerInCell(Point p,out WorldMissionMarker marker){marker=null;if(!WorldStreamingGrid.Contains(p))return false;LiveTile tile;if(!live.TryGetValue(WorldStreamingGrid.CellAt(p),out tile)||tile.Root==null||!tile.Root.activeInHierarchy)return false;marker=tile.Root.GetComponentsInChildren<WorldMissionMarker>(false).FirstOrDefault(m=>m!=null&&!m.SharedLandmark&&m.isActiveAndEnabled);return marker!=null;}
 public string CityId{get{return transition==null?null:transition.Current.CityId;}}
 public void Initialize(WorldStreamingGrid g27,WorldStreamingGrid fn){
  if(g27==null||fn==null||g27.CityId==fn.CityId||g27.Anchors.Count!=17||fn.Anchors.Count!=39)throw new ArgumentException("Expected exact 17/39 authored missions");
  if((transform.lossyScale-Vector3.one).sqrMagnitude>1e-6f||Quaternion.Angle(transform.rotation,Quaternion.identity)>.001f)throw new InvalidOperationException("Bridge requires metric, unrotated root");
  var map27=IndexAnchors(g27);var mapFn=IndexAnchors(fn);Clear();anchors.Clear();anchors.Add(g27.CityId,map27);anchors.Add(fn.CityId,mapFn);
  transition=new CityTransition(g27,fn);positioned=false;origin=default(Point);
 }
 static Dictionary<Cell,MissionAnchor> IndexAnchors(WorldStreamingGrid g){
  var m=new Dictionary<Cell,MissionAnchor>();var ids=new HashSet<string>(StringComparer.Ordinal);
  foreach(var a in g.Anchors){if(a==null||!ids.Add(a.Id)||!WorldStreamingGrid.Contains(a.Cell)||!WorldStreamingGrid.Contains(a.Position)||!WorldStreamingGrid.CellAt(a.Position).Equals(a.Cell)||a.Cell.Equals(WorldStreamingGrid.LandmarkCell)||m.ContainsKey(a.Cell))throw new ArgumentException("Invalid authored anchor");m.Add(a.Cell,a);}return m;
 }
 public bool SetWorldPosition(Point p){if(transition==null||!WorldStreamingGrid.Contains(p))return false;player=p;if(!positioned){positioned=true;Rebase(WorldStreamingGrid.CenterOf(WorldStreamingGrid.CellAt(p)));}return true;}
 public void SetHighProfile(bool enabled){high=enabled;}
 public bool BeginCityTransfer(bool interacted){return positioned&&transition!=null&&transition.BeginAtLandmark(player,interacted);}
 public void CancelCityTransfer(){if(transition!=null)transition.Cancel();}
 public bool CommitCityTransfer(out Point destination){
  destination=default(Point);if(!positioned||transition==null||!transition.TryCommit(player,out destination))return false;
  Clear();player=destination;Rebase(WorldStreamingGrid.CenterOf(WorldStreamingGrid.CellAt(destination)));return true;
 }
 void LateUpdate(){if(positioned&&transition!=null)Tick();}
 void Tick(){
  int cap=high?36:12,budget=high?2:1;var g=transition.Current;
  if(Math.Abs(player.X-origin.X)>192||Math.Abs(player.Z-origin.Z)>192)Rebase(WorldStreamingGrid.CenterOf(WorldStreamingGrid.CellAt(player)));
  var desired=g.Active(player,high,live.Keys);var set=new HashSet<Cell>(desired);
  if(desired.Count>cap||set.Count!=desired.Count||desired.Any(c=>!WorldStreamingGrid.Contains(c)))throw new InvalidOperationException("Grid returned invalid active set");
  foreach(var c in live.Keys.Where(c=>!set.Contains(c)).ToArray())Remove(c);
  failed.RemoveWhere(c=>!set.Contains(c));
  foreach(var c in desired){if(budget==0||live.Count>=cap)break;if(live.ContainsKey(c)||failed.Contains(c))continue;budget--;
   try {live.Add(c,Build(g,c));}catch(Exception e){failed.Add(c);if(BuildFailed!=null)BuildFailed(g.CityId,c,e);else Debug.LogError("Sector build failed: "+c);}
  }
 }
 public void RetryFailed(){failed.Clear();}
 void Rebase(Point next){Point old=origin;origin=next;foreach(var t in live.Values)Place(t);if(OriginChanged!=null)OriginChanged(old,next);}
 void Place(LiveTile t){t.Root.transform.localPosition=new Vector3((float)(t.Center.X-origin.X),0,(float)(t.Center.Z-origin.Z));}
 Vector3 Local(Point world,Point center,float y){return new Vector3((float)(world.X-center.X),y,(float)(world.Z-center.Z));}
 LiveTile Build(WorldStreamingGrid g,Cell c){
  var tile=new LiveTile{Root=new GameObject("Sector_"+g.CityId+"_"+c),Center=WorldStreamingGrid.CenterOf(c)};
  tile.Root.SetActive(false);tile.Root.transform.SetParent(transform,false);Place(tile);
  try{
   var bounds=WorldStreamingGrid.Clip(c);var district=g.DistrictAt(c);var hook=visualHook as ISectorVisualHook;
   if(visualHook!=null&&hook==null)throw new InvalidOperationException("Visual hook must implement ISectorVisualHook");
   if(hook!=null)hook.Build(tile.Root,g,c,bounds,tile.Center,district);
   if(roadMaterial!=null){tile.Road=CreateRoadMesh(g,c,tile.Center);var road=new GameObject("RoadGeometry");road.transform.SetParent(tile.Root.transform,false);road.AddComponent<MeshFilter>().sharedMesh=tile.Road;road.AddComponent<MeshRenderer>().sharedMaterial=roadMaterial;}
   MissionAnchor a;if(anchors[g.CityId].TryGetValue(c,out a))Marker(tile,g,a,hook);
   if(c.Equals(WorldStreamingGrid.LandmarkCell))Marker(tile,g,null,hook);
   tile.Root.SetActive(true);return tile;
  }catch{DestroyTile(tile);throw;}
 }
 void Marker(LiveTile tile,WorldStreamingGrid g,MissionAnchor a,ISectorVisualHook hook){
  bool landmark=a==null;string id=landmark?"pulso-intercity-01":a.Id;Point p=landmark?WorldStreamingGrid.LandmarkPosition:a.Position;
  var marker=new GameObject("Marker_"+id);marker.transform.SetParent(tile.Root.transform,false);marker.transform.localPosition=Local(p,tile.Center,0);
  var data=marker.AddComponent<WorldMissionMarker>();data.CityId=g.CityId;data.MissionId=id;data.SharedLandmark=landmark;data.DistrictName=landmark?g.DistrictAt(WorldStreamingGrid.LandmarkCell).Name:a.DistrictName;
  if(hook!=null)hook.BuildMarker(marker,a);
 }
 Mesh CreateRoadMesh(WorldStreamingGrid g,Cell c,Point center){
  const float w=2f,y=.02f;var v=new List<Vector3>();var triangles=new List<int>();var uv=new List<Vector2>();
  Quad(v,triangles,uv,new Vector3(-w,y,-w),new Vector3(w,y,-w),new Vector3(w,y,w),new Vector3(-w,y,w),center);
  foreach(Edge edge in new[]{Edge.West,Edge.East,Edge.South,Edge.North}){
   Point? p=g.RoadEndpoint(c,edge);if(!p.HasValue)continue;Vector3 e=Local(p.Value,center,y);bool vertical=edge==Edge.West||edge==Edge.East;
   Vector3 h=vertical?new Vector3(edge==Edge.West?-w:w,y,0):new Vector3(0,y,edge==Edge.South?-w:w);
   Vector3 t=vertical?new Vector3(0,0,w):new Vector3(w,0,0);
   Quad(v,triangles,uv,e-t,e+t,h+t,h-t,center);
  }
  var mesh=new Mesh{name="SectorRoad"};mesh.SetVertices(v);mesh.SetTriangles(triangles,0);mesh.SetUVs(0,uv);mesh.RecalculateNormals();mesh.RecalculateBounds();return mesh;
 }
 static void Quad(List<Vector3> v,List<int> tri,List<Vector2> uv,Vector3 a,Vector3 b,Vector3 c,Vector3 d,Point center){
  int i=v.Count;v.Add(a);v.Add(b);v.Add(c);v.Add(d);foreach(var p in new[]{a,b,c,d})uv.Add(new Vector2((float)((center.X+p.x)/4),(float)((center.Z+p.z)/4)));
  if(Vector3.Cross(b-a,c-a).y>=0){tri.AddRange(new[]{i,i+1,i+2,i,i+2,i+3});}else{tri.AddRange(new[]{i,i+2,i+1,i,i+3,i+2});}
 }
 void Remove(Cell c){var tile=live[c];live.Remove(c);DestroyTile(tile);}
 void DestroyTile(LiveTile tile){if(tile.Root!=null){tile.Root.SetActive(false);Destroy(tile.Root);}if(tile.Road!=null)Destroy(tile.Road);}
 void Clear(){foreach(var tile in live.Values)DestroyTile(tile);live.Clear();failed.Clear();}
 void OnDisable(){Clear();if(transition!=null)transition.Cancel();}
 void OnDestroy(){Clear();}
}
}
