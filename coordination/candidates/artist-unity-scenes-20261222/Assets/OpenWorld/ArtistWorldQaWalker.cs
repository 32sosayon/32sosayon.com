using System;
using UnityEngine;
namespace Motor32 {
public sealed class ArtistWorldQaWalker:MonoBehaviour {
 ArtistWorldBootstrap host;CharacterController controller;Vector2 move;float yawInput,yaw;bool manualPaused,systemPaused,focused=true;
 public void Setup(ArtistWorldBootstrap h,CharacterController cc,Camera cam){host=h;controller=cc;host.Bridge.OriginChanged+=Rebase;host.CityTransferred+=Transferred;Sync();}
 static bool Finite(float v){return !float.IsNaN(v)&&!float.IsInfinity(v);}
 public void SetInput(Vector2 planar,float turn){if(manualPaused||systemPaused||!focused||!Finite(planar.x)||!Finite(planar.y)||!Finite(turn)){move=Vector2.zero;yawInput=0;return;}move=Vector2.ClampMagnitude(planar,1);yawInput=Mathf.Clamp(turn,-1,1);}
 public void SetPaused(bool pause){manualPaused=pause;move=Vector2.zero;yawInput=0;}
 void OnApplicationFocus(bool state){focused=state;move=Vector2.zero;yawInput=0;}
 void OnApplicationPause(bool state){systemPaused=state;move=Vector2.zero;yawInput=0;}
 void Rebase(Point oldOrigin,Point newOrigin){Sync();}
 void Transferred(string city,Point destination){move=Vector2.zero;yawInput=0;Sync();}
 public void Sync(){if(host==null||controller==null)return;Point p=host.CurrentPosition,o=host.Bridge.Origin;controller.enabled=false;transform.position=new Vector3((float)(p.X-o.X),1f,(float)(p.Z-o.Z));controller.enabled=true;}
 void Update(){
  if(host==null||controller==null||manualPaused||systemPaused||!focused||Time.timeScale<=0f)return;
  Vector2 stepMove=move;float stepTurn=yawInput;
  #if ENABLE_LEGACY_INPUT_MANAGER
  Vector2 keyMove=new Vector2((Input.GetKey(KeyCode.D)?1:0)-(Input.GetKey(KeyCode.A)?1:0),(Input.GetKey(KeyCode.W)?1:0)-(Input.GetKey(KeyCode.S)?1:0));
  float keyTurn=(Input.GetKey(KeyCode.RightArrow)?1:0)-(Input.GetKey(KeyCode.LeftArrow)?1:0);
  if(keyMove.sqrMagnitude>0)stepMove=Vector2.ClampMagnitude(keyMove,1);if(Mathf.Abs(keyTurn)>0)stepTurn=keyTurn;
  if(Input.GetKeyDown(KeyCode.E)){Point dest;if(host.TryTransfer(true,out dest)){Sync();return;}if(host.TryRequestNearestMission(true))return;}
  #endif
  Point p=host.CurrentPosition;if(!host.Bridge.IsLoaded(WorldStreamingGrid.CellAt(p)))return;
  float dt=Mathf.Min(Time.unscaledDeltaTime,.05f);if(!Finite(dt)||dt<=0)return;if(!Finite(yaw))yaw=0;yaw=Mathf.Repeat(yaw+stepTurn*108.862f*dt,360f);transform.rotation=Quaternion.Euler(0,yaw,0);
  Vector3 delta=transform.TransformDirection(new Vector3(stepMove.x,0,stepMove.y))*4.4f*dt;
  double x=Math.Max(-3000,Math.Min(2999.999,p.X+delta.x)),z=Math.Max(-3000,Math.Min(2999.999,p.Z+delta.z));
  Point target=new Point(x,z);if(!host.Bridge.IsLoaded(WorldStreamingGrid.CellAt(target)))return;
  Vector3 before=transform.position;controller.Move(new Vector3((float)(x-p.X),0,(float)(z-p.Z)));Vector3 actual=transform.position-before;
  Point next=new Point(p.X+actual.x,p.Z+actual.z);if(!WorldStreamingGrid.Contains(next)||!host.Bridge.IsLoaded(WorldStreamingGrid.CellAt(next))||!host.SetWorldPose(next))Sync();
 }
 void OnDestroy(){if(host!=null){host.CityTransferred-=Transferred;if(host.Bridge!=null)host.Bridge.OriginChanged-=Rebase;}}
}
}
