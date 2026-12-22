using System;
using System.Collections.Generic;
using System.Linq;
namespace Motor32.Performance {
 public enum BudgetAction32{Hold,LowerTriangles,LowerResolution,RaiseTriangles,RaiseResolution}
 public sealed class GovernorSettings32{
  public double TargetMs=1000.0/30,SlowRatio=1.12,FastRatio=.80,Alpha=.10,TriangleDown=.15,TriangleUp=.05,ResolutionDown=.10,ResolutionUp=.05,MinResolution=.50,MaxResolution=1;
  public int Window=60,MinSamples=30,SlowConfirm=15,FastConfirm=120,Cooldown=90,TileJump=2,MinTriangles=5000,MaxTriangles=80000;
  internal GovernorSettings32 Copy(){return (GovernorSettings32)MemberwiseClone();}
 }
 public sealed class FrameSample32{public double? CpuMs,GpuMs;public int TriangleBudget,ActiveTiles,ForcedTotal,NearForced;public long NearPreferredTriangles;public double Resolution;}
 public sealed class BudgetDecision32{public BudgetAction32 Action;public string Reason="";public int TriangleBudget,ActiveTiles,ForcedTotal,NearForced;public long NearPreferredTriangles;public bool NearWarning;public double Resolution;public double? P90Ms,SmoothedMs,GpuP90Ms;}
 public sealed class FrameBudgetGovernor32{
  readonly GovernorSettings32 c;readonly Queue<Measurement> window=new Queue<Measurement>();
  struct Measurement{public double Max;public double? Gpu;public bool Both;}
  double ema=Double.NaN,lastResolution;int slow,fast,cooldown,lastBudget,lastTiles;bool initialized;
  static bool F(double x){return !Double.IsNaN(x)&&!Double.IsInfinity(x);}static bool Known(double? x){return x.HasValue&&F(x.Value)&&x.Value>0;}static bool Ratio(double x){return F(x)&&x>0&&x<1;}
  public FrameBudgetGovernor32(GovernorSettings32 settings=null){c=(settings??new GovernorSettings32()).Copy();if(!F(c.TargetMs)||c.TargetMs<=0||!F(c.SlowRatio)||c.SlowRatio<=1||!Ratio(c.FastRatio)||!Ratio(c.Alpha)||!Ratio(c.TriangleDown)||!Ratio(c.TriangleUp)||!Ratio(c.ResolutionDown)||!Ratio(c.ResolutionUp)||!F(c.MinResolution)||!F(c.MaxResolution)||c.MinResolution<=0||c.MaxResolution<c.MinResolution||c.MaxResolution>1||c.Window<3||c.Window>600||c.MinSamples<3||c.MinSamples>c.Window||c.SlowConfirm<1||c.FastConfirm<1||c.Cooldown<0||c.TileJump<1||c.MinTriangles<1||c.MaxTriangles<c.MinTriangles)throw new ArgumentException("Invalid governor settings");}
  static double Percentile(IEnumerable<double> data,double p){var a=data.OrderBy(x=>x).ToArray();return a[Math.Max(0,(int)Math.Ceiling(a.Length*p)-1)];}
  void ResetHistory(){window.Clear();ema=Double.NaN;slow=fast=0;}
  void Remember(BudgetDecision32 d){lastBudget=d.TriangleBudget;lastResolution=d.Resolution;lastTiles=d.ActiveTiles;initialized=true;}
  BudgetDecision32 Change(BudgetDecision32 d,BudgetAction32 a,string reason){d.Action=a;d.Reason=reason;d.NearWarning=d.NearForced>0||d.TriangleBudget<d.NearPreferredTriangles;ResetHistory();cooldown=c.Cooldown;Remember(d);return d;}
  int Raise(int v){return (int)Math.Min(c.MaxTriangles,Math.Max((long)v+1,(long)Math.Ceiling(v*(1+c.TriangleUp))));}
  public BudgetDecision32 Step(FrameSample32 f){
   if(f==null||f.TriangleBudget<c.MinTriangles||f.TriangleBudget>c.MaxTriangles||!F(f.Resolution)||f.Resolution<c.MinResolution-1e-8||f.Resolution>c.MaxResolution+1e-8||f.ActiveTiles<0||f.ForcedTotal<0||f.NearForced<0||f.NearForced>f.ForcedTotal||f.NearPreferredTriangles<0)throw new ArgumentException("Invalid frame telemetry");
   var d=new BudgetDecision32{Action=BudgetAction32.Hold,TriangleBudget=f.TriangleBudget,Resolution=Math.Max(c.MinResolution,Math.Min(c.MaxResolution,f.Resolution)),ActiveTiles=f.ActiveTiles,ForcedTotal=f.ForcedTotal,NearForced=f.NearForced,NearPreferredTriangles=f.NearPreferredTriangles,NearWarning=f.NearForced>0||f.TriangleBudget<f.NearPreferredTriangles};
   if(cooldown>0)cooldown--;
   if(initialized&&(lastBudget!=f.TriangleBudget||Math.Abs(lastResolution-f.Resolution)>1e-5||Math.Abs((long)lastTiles-f.ActiveTiles)>=c.TileJump)){ResetHistory();cooldown=c.Cooldown;}
   Remember(d);bool cpu=Known(f.CpuMs),gpu=Known(f.GpuMs);if(!cpu&&!gpu){ResetHistory();d.Reason="unknown-frame-time";return d;}
   double max=cpu&&gpu?Math.Max(f.CpuMs.Value,f.GpuMs.Value):cpu?f.CpuMs.Value:f.GpuMs.Value;window.Enqueue(new Measurement{Max=max,Gpu=gpu?f.GpuMs:null,Both=cpu&&gpu});if(window.Count>c.Window)window.Dequeue();ema=F(ema)?ema+(max-ema)*c.Alpha:max;
   d.P90Ms=Percentile(window.Select(x=>x.Max),.90);d.SmoothedMs=ema;var gd=window.Where(x=>x.Gpu.HasValue).Select(x=>x.Gpu.Value).ToArray();if(gd.Length>0)d.GpuP90Ms=Percentile(gd,.90);
   if(window.Count<c.MinSamples){d.Reason="warming";return d;}
   double high=c.TargetMs*c.SlowRatio,low=c.TargetMs*c.FastRatio;bool isSlow=d.P90Ms.Value>high&&ema>high;bool isFast=window.All(x=>x.Both)&&d.P90Ms.Value<low&&ema<low;slow=isSlow?Math.Min(c.SlowConfirm,slow+1):0;fast=isFast?Math.Min(c.FastConfirm,fast+1):0;
   if(cooldown>0){d.Reason="cooldown";return d;}
   int floor=(int)Math.Min(c.MaxTriangles,Math.Max(c.MinTriangles,f.NearPreferredTriangles));
   if(slow>=c.SlowConfirm){
    if(f.TriangleBudget>floor){d.TriangleBudget=Math.Max(floor,Math.Min(f.TriangleBudget-1,(int)Math.Floor(f.TriangleBudget*(1-c.TriangleDown))));return Change(d,BudgetAction32.LowerTriangles,"sustained-slow-triangles-first");}
    bool gpuMeasured=gd.Length>=c.MinSamples&&gd.Length>=window.Count*.8&&d.GpuP90Ms.Value>high&&gd.Count(v=>v>high)>=Math.Ceiling(gd.Length*.75);
    if(gpuMeasured&&d.Resolution>c.MinResolution+1e-8){d.Resolution=Math.Max(c.MinResolution,d.Resolution-c.ResolutionDown);return Change(d,BudgetAction32.LowerResolution,"sustained-gpu-at-triangle-floor");}
    d.Reason=gpuMeasured?"gpu-at-minimum":"cpu-or-unknown-gpu-at-triangle-floor";return d;
   }
   if(fast>=c.FastConfirm){
    if((f.NearForced>0||f.TriangleBudget<f.NearPreferredTriangles)&&f.TriangleBudget<c.MaxTriangles){d.TriangleBudget=Raise(f.TriangleBudget);return Change(d,BudgetAction32.RaiseTriangles,"recover-near-quality");}
    if(d.Resolution<c.MaxResolution-1e-8){d.Resolution=Math.Min(c.MaxResolution,d.Resolution+c.ResolutionUp);return Change(d,BudgetAction32.RaiseResolution,"slow-resolution-recovery");}
    if(f.ForcedTotal>0&&f.TriangleBudget<c.MaxTriangles){d.TriangleBudget=Raise(f.TriangleBudget);return Change(d,BudgetAction32.RaiseTriangles,"measured-quality-pressure");}
    d.Reason="headroom-no-quality-pressure";return d;
   }
   d.Reason="stable-or-unconfirmed";return d;
  }
 }
}