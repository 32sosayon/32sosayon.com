using System;
using System.Linq;
using UnityEngine;
using Motor32.Lod;
namespace Motor32.Performance {
 public interface IRenderScaleProvider32 { bool TryRead(out double actualScale); bool TrySet(double requestedScale); }
 [DefaultExecutionOrder(400)]
 public sealed class FrameBudgetTelemetry32:MonoBehaviour {
  [SerializeField] ApprovedLodBudget32 lod;
  [SerializeField] Motor32.WorldStreamingBridge world;
  [SerializeField] MonoBehaviour renderScaleProvider;
  [SerializeField] bool applyAutomatically=false;
  readonly FrameTiming[] buffer=new FrameTiming[1];
  FrameBudgetGovernor32 governor;
  ulong lastTimestamp;int settle,missingFrames;
  int? originalBudget,lastWrittenBudget;int originalReserve;
  double? originalScale,lastWrittenScale;IRenderScaleProvider32 ownedProvider;
  public double? CpuActiveMs{get;private set;}
  public double? GpuMs{get;private set;}
  public double? ObservedScale{get;private set;}
  public int? ActiveTiles{get;private set;}
  public long? ManagedTriangles{get;private set;}
  public int? NearForced {get {return lod==null||lod.LastResult==null?(int?)null:lod.LastResult.NearBudgetCulled.Length+lod.LastResult.NearBudgetDegraded.Length;}}
  public BudgetDecision32 Recommendation{get;private set;}
  public string Status{get;private set;}
  static bool F(double x){return !Double.IsNaN(x)&&!Double.IsInfinity(x);}
  static double? Positive(double x){return F(x)&&x>0?(double?)x:null;}
  static double? MaxKnown(double? a,double? b){return a.HasValue&&b.HasValue?Math.Max(a.Value,b.Value):a??b;}
  static bool Similar(double a,double b){return Math.Abs(a-b)<.0001;}
  IRenderScaleProvider32 Provider{get{return renderScaleProvider as IRenderScaleProvider32;}}
  void Reset(){governor=new FrameBudgetGovernor32();Recommendation=null;settle=8;}
  void OnEnable(){lastTimestamp=0;Reset();}
  bool ReadScale(out double value){value=0;var p=Provider;if(renderScaleProvider!=null){return p!=null&&p.TryRead(out value)&&F(value)&&value>=.5&&value<=1;}var cam=lod==null?null:lod.View;if(cam==null||cam.pixelWidth<1||cam.pixelHeight<1||cam.scaledPixelWidth<1||cam.scaledPixelHeight<1)return false;double sx=(double)cam.scaledPixelWidth/cam.pixelWidth,sy=(double)cam.scaledPixelHeight/cam.pixelHeight;if(Math.Abs(sx-sy)>.02)return false;value=Math.Max(sx,sy);return F(value)&&value>=.5&&value<=1;}
  bool Sample(){CpuActiveMs=null;GpuMs=null;try{if(!FrameTimingManager.IsFeatureEnabled())return false;FrameTimingManager.CaptureFrameTimings();if(FrameTimingManager.GetLatestTimings(1,buffer)==0)return false;var f=buffer[0];if(f.frameStartTimestamp==0||f.frameStartTimestamp<=lastTimestamp)return false;lastTimestamp=f.frameStartTimestamp;
   // Total CPU includes VSync/present waits, so only active threads enter governor. GPU==0 is unsupported/unknown.
   CpuActiveMs=MaxKnown(Positive(f.cpuMainThreadFrameTime),Positive(f.cpuRenderThreadFrameTime));GpuMs=Positive(f.gpuFrameTime);return CpuActiveMs.HasValue||GpuMs.HasValue;
  }catch{return false;}}
  void Release(){try{if(lod!=null&&originalBudget.HasValue&&lastWrittenBudget.HasValue)lod.RestoreManagedBudget(lastWrittenBudget.Value,originalBudget.Value,originalReserve);}catch{}finally{originalBudget=null;lastWrittenBudget=null;}try{double current;if(ownedProvider!=null&&originalScale.HasValue&&lastWrittenScale.HasValue&&ownedProvider.TryRead(out current)&&Similar(current,lastWrittenScale.Value))ownedProvider.TrySet(originalScale.Value);}catch{}finally{originalScale=null;lastWrittenScale=null;ownedProvider=null;}}
  void OnDisable(){Release();Reset();CpuActiveMs=null;GpuMs=null;ObservedScale=null;ActiveTiles=null;ManagedTriangles=null;Status="disabled";}
  void OnDestroy(){Release();}
  void LateUpdate(){try{
   if(!applyAutomatically&&(originalBudget.HasValue||originalScale.HasValue)){Release();Reset();}
   bool fresh=Sample();missingFrames=fresh?0:Math.Min(12,missingFrames+1);ManagedTriangles=lod==null?null:lod.ManagedTriangles;ActiveTiles=world!=null&&world.CityId!=null?(int?)world.LiveCount:null;double scale;ObservedScale=ReadScale(out scale)?(double?)scale:null;
   if(lod==null||lod.LastResult==null||!ManagedTriangles.HasValue||!ActiveTiles.HasValue||!ObservedScale.HasValue){Recommendation=null;Status="incomplete-telemetry";Reset();return;}
   // External changes revoke ownership for that setting, never restore over user edits.
   if(lastWrittenBudget.HasValue&&(lod.ManagedBudget!=lastWrittenBudget.Value||lod.ReservedOtherTriangles!=originalReserve)){originalBudget=null;lastWrittenBudget=null;Reset();}
   if(lastWrittenScale.HasValue&&(Provider!=ownedProvider||!Similar(scale,lastWrittenScale.Value))){originalScale=null;lastWrittenScale=null;ownedProvider=null;Reset();}
   if(settle>0){settle--;Recommendation=null;Status="settling-delayed-timings";return;}
   if(!fresh){if(missingFrames==12)Reset();Recommendation=null;Status="unknown-or-no-new-timing";return;}
   var result=lod.LastResult;int forced=result.Decisions.Count(x=>x.BudgetForced),near=result.NearBudgetCulled.Length+result.NearBudgetDegraded.Length;
   var d=governor.Step(new FrameSample32{CpuMs=CpuActiveMs,GpuMs=GpuMs,TriangleBudget=lod.ManagedBudget,Resolution=scale,ActiveTiles=ActiveTiles.Value,ForcedTotal=forced,NearForced=near,NearPreferredTriangles=lod.ManagedNearPreferred});Recommendation=d;Status=d.Reason;
   if(!applyAutomatically||d.Action==BudgetAction32.Hold)return;
   if(d.Action==BudgetAction32.LowerTriangles||d.Action==BudgetAction32.RaiseTriangles){int old=lod.ManagedBudget;if(!lod.ApplyRecommendedManagedBudget(d.TriangleBudget)){Status="triangle-apply-rejected";Reset();return;}if(!originalBudget.HasValue){originalBudget=old;originalReserve=lod.ReservedOtherTriangles;}lastWrittenBudget=d.TriangleBudget;settle=8;return;}
   var p=Provider;if(p==null){Status="scale-provider-required";Reset();return;}
   // Provider must be atomic on failure and report committed scale synchronously.
   if(!p.TrySet(d.Resolution)){Status="scale-apply-rejected";Reset();return;}double actual;if(!p.TryRead(out actual)||!F(actual)||!Similar(actual,d.Resolution)){p.TrySet(scale);Status="scale-readback-mismatch";Reset();return;}
   if(!originalScale.HasValue){originalScale=scale;ownedProvider=p;}lastWrittenScale=actual;settle=8;
  }catch(Exception e){Release();Reset();Status="telemetry-fallback:"+e.GetType().Name;}}
 }
}
