using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
namespace Motor32 {
public sealed class ArtistWorldBootstrap:MonoBehaviour {
 [Serializable] sealed class Manifest {public CityDto[] cities;}
 [Serializable] sealed class CityDto {public string cityId;public DistrictDto[] districts;}
 [Serializable] sealed class DistrictDto {public string name,style;public int x,z;public string[] ids;}
 sealed class Expected {public readonly string Name;public readonly Cell Center;public readonly string[] Ids;public Expected(string n,int x,int z,string list){Name=n;Center=new Cell(x,z);Ids=list.Split(' ');}}
 static readonly Expected[] E27={new Expected("calle_inicio",-14,-10,"rrcv00mMTlc"),
new Expected("estacion",-4,-12,"a64HCsF4-V0 cAyEMwBxXKE"),
new Expected("galeria",8,-8,"KAoPNMaJowE OjTW5J1Z4y4 T3paWqQocfg XzELbjPYtyo b-7_zJf8slw b88Md27c_Zg"),
new Expected("taller",2,10,"6mInL0mc1wU 7hjmKHeyMnM Ojhx0FXB4tE W7GKwV4sj5w"),
new Expected("entrada_show",15,10,"V6EoCOzdzpQ gz2aaO_aH34 iDgqrrilGio oOiogyXzDAo")};
 static readonly Expected[] EFN={new Expected("barrio_rojo",-18,-18,"6rE374t4N7A EZvnBQ1mYVM _JHPaLNV9VY kGvC3Q3Q7fQ znQZgGILgd0"),
new Expected("cabina_nocturna",-8,-18,"R1Muc-F6bxg UJWhZvGrWWs lRsYx3mymGE"),
new Expected("club_magenta",4,-18,"8A6kyb_rg5o RWZuW_2hPlI VyDeNUaGnXE W-3TfOp4sGk XsdElHlaKCc gDDx0LgKbms h8nSJYuI2e0 iKqxeh79DGM"),
new Expected("galeria_escarlata",16,-18,"AG9wpR-H_SA BbrkDuW65qA JWoAlVIVl_g O-vhmHMKsgY d2dhVzGSIoU nd0sn4jtGNY siIeTfYEHYo"),
new Expected("corredor_gris",18,-4,"3jyzEPkpFSM DiFFSb80etE"),
new Expected("distrito_azul",18,10,"1BlKIydpZ3g 2ddWT0u0UUo jpADICRFNII qH4wNnCFbuA zKjI-jEQ_aQ"),
new Expected("pasaje_lima",6,18,"Z0QO5ZEougg xf2l8fv8Vic"),
new Expected("mirador_cosmico",-8,18,"4vJjf-_j_0E I3pnbGnQuJI V3JOlCOJN3Y lBX_Obw5WUs"),
new Expected("avenida_dorada",-20,10,"3qvhAQ1f7wg SHaE9Z3YEf0 ujj5YGZs-kc")};
 [SerializeField] TextAsset normalizedCatalog;[SerializeField] WorldStreamingBridge bridge;[SerializeField] bool startWithQaWalker;[SerializeField] double startX=48,startZ=48;
 readonly Dictionary<string,Dictionary<string,MissionAnchor>> catalog=new Dictionary<string,Dictionary<string,MissionAnchor>>(StringComparer.Ordinal);
 Point absolute;bool ready;GameObject qaActor;
 public WorldStreamingBridge Bridge{get{return bridge;}}public Point CurrentPosition{get{return absolute;}}public bool Ready{get{return ready;}}
 public event Action<string,string> MissionRequested;
 public event Action<string,Point> CityTransferred;
 static WorldStreamingGrid Make(CityDto dto,Expected[] expected,int count){
  if(dto==null||dto.districts==null||dto.districts.Length!=expected.Length)throw new ArgumentException("Invalid district count");
  var specs=new List<DistrictSpec>();var seen=new HashSet<string>(StringComparer.Ordinal);
  foreach(var e in expected){var matches=dto.districts.Where(d=>d!=null&&d.name==e.Name).ToArray();if(matches.Length!=1)throw new ArgumentException("Missing or duplicated authored zone");var d=matches[0];
   if(d.x!=e.Center.X||d.z!=e.Center.Z||d.style!=e.Name||d.ids==null||d.ids.Length!=e.Ids.Length||!new HashSet<string>(d.ids,StringComparer.Ordinal).SetEquals(e.Ids)||d.ids.Any(id=>!seen.Add(id)))throw new ArgumentException("Authored district mismatch");
   specs.Add(new DistrictSpec(d.name,d.style,e.Center,d.ids));
  }var grid=new WorldStreamingGrid(dto.cityId,specs);if(grid.Anchors.Count!=count||seen.Count!=count)throw new ArgumentException("Mission count mismatch");return grid;
 }
 void Start(){try{
  if(normalizedCatalog==null||bridge==null||normalizedCatalog.text.Length>65536)throw new ArgumentException("Missing world manifest or bridge");
  var data=JsonUtility.FromJson<Manifest>(normalizedCatalog.text);if(data==null||data.cities==null||data.cities.Length!=2)throw new ArgumentException("Invalid city manifest");
  var a=Make(data.cities.Single(x=>x!=null&&x.cityId=="27gunssosa"),E27,17);var b=Make(data.cities.Single(x=>x!=null&&x.cityId=="lafnn509"),EFN,39);
  if(a.Anchors.Concat(b.Anchors).Select(x=>x.Id).Distinct(StringComparer.Ordinal).Count()!=56)throw new ArgumentException("Expected 56 distinct publication IDs");
  if(!WorldStreamingGrid.Contains(new Point(startX,startZ)))throw new ArgumentException("Invalid spawn");
  if((bridge.transform.position).sqrMagnitude>1e-8f||Vector3.Distance(bridge.transform.lossyScale,Vector3.one)>1e-5f||Quaternion.Angle(bridge.transform.rotation,Quaternion.identity)>.01f)throw new ArgumentException("Bridge root must have identity world transform");
  catalog.Clear();catalog.Add(a.CityId,a.Anchors.ToDictionary(x=>x.Id,StringComparer.Ordinal));catalog.Add(b.CityId,b.Anchors.ToDictionary(x=>x.Id,StringComparer.Ordinal));
  bridge.Initialize(a,b);ready=true;if(!SetWorldPose(new Point(startX,startZ)))throw new InvalidOperationException("Spawn rejected");
  if(startWithQaWalker)TryCreateQaActor();
 }catch(Exception e){ready=false;Debug.LogError("Artist world bootstrap stopped: "+e.Message);enabled=false;}}
 public bool SetWorldPose(Point p){if(!ready||!WorldStreamingGrid.Contains(p))return false;Point old=absolute;absolute=p;if(bridge.SetWorldPosition(p))return true;absolute=old;return false;}
 public bool BeginTransfer(bool interacted){return ready&&bridge.IsLoaded(WorldStreamingGrid.CellAt(absolute))&&bridge.BeginCityTransfer(interacted);}
 public void CancelTransfer(){if(ready)bridge.CancelCityTransfer();}
 public bool CommitTransfer(out Point destination){destination=default(Point);if(!ready||!bridge.CommitCityTransfer(out destination))return false;absolute=destination;if(CityTransferred!=null)CityTransferred(bridge.CityId,destination);return true;}
 public bool TryTransfer(bool interacted,out Point destination){destination=default(Point);return BeginTransfer(interacted)&&CommitTransfer(out destination);}
 public bool TryRequestNearestMission(bool interacted){if(!ready||!interacted)return false;WorldMissionMarker marker;return bridge.TryGetMarkerInCell(absolute,out marker)&&TryRequestMission(marker,true);}
 public bool TryRequestMission(WorldMissionMarker marker,bool interacted){if(!ready||!interacted||marker==null||!marker.isActiveAndEnabled||marker.SharedLandmark||marker.CityId!=bridge.CityId||string.IsNullOrEmpty(marker.MissionId))return false;
  MissionAnchor a;if(!catalog[marker.CityId].TryGetValue(marker.MissionId,out a)||!bridge.IsLoaded(a.Cell))return false;double x=absolute.X-a.Position.X,z=absolute.Z-a.Position.Z;
  if(x*x+z*z>1.35*1.35||MissionRequested==null)return false;MissionRequested(marker.CityId,a.Id);return true;
 }
 public static bool IsVerifiedCollaborationId(string id){return id=="b-7_zJf8slw"||id=="OjTW5J1Z4y4"||id=="1BlKIydpZ3g"||id=="Z0QO5ZEougg";}
 void TryCreateQaActor(){
  if(FindObjectsOfType<Camera>().Any(c=>c.enabled)||FindObjectsOfType<CharacterController>().Length>0){Debug.LogWarning("QA actor skipped: existing camera/controller");return;}
  qaActor=new GameObject("ArtistWorld_QA_Actor");var cc=qaActor.AddComponent<CharacterController>();cc.height=1.8f;cc.radius=.3f;cc.center=Vector3.zero;cc.stepOffset=.25f;
  var camGo=new GameObject("QA_Camera");camGo.transform.SetParent(qaActor.transform,false);camGo.transform.localPosition=new Vector3(0,.65f,0);var cam=camGo.AddComponent<Camera>();cam.nearClipPlane=.05f;cam.farClipPlane=350f;
  qaActor.AddComponent<ArtistWorldQaWalker>().Setup(this,cc,cam);
 }
 void OnDestroy(){if(qaActor!=null)Destroy(qaActor);}
}
}
