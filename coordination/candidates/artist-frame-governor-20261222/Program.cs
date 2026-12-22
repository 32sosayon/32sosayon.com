using System;using System.Collections.Generic;using System.Linq;using Motor32.Performance;
public static class Program{
 static int n;static void Check(bool x,string name){if(!x)throw new Exception("FAIL Governor: "+name);n++;Console.WriteLine("OK Governor "+name);}
 static FrameBudgetGovernor32 G(){return new FrameBudgetGovernor32(new GovernorSettings32{TargetMs=30,Window=20,MinSamples=12,SlowConfirm=3,FastConfirm=8,Cooldown=10,MinTriangles=1000,MaxTriangles=10000,MinResolution=.5,MaxResolution=1});}
 static FrameSample32 F(int budget=10000,double resolution=1){return new FrameSample32{TriangleBudget=budget,Resolution=resolution,ActiveTiles=9};}
 static BudgetDecision32 Step(FrameBudgetGovernor32 g,FrameSample32 f,double? cpu,double? gpu){f.CpuMs=cpu;f.GpuMs=gpu;var d=g.Step(f);f.TriangleBudget=d.TriangleBudget;f.Resolution=d.Resolution;return d;}
 static List<BudgetDecision32> Many(FrameBudgetGovernor32 g,FrameSample32 f,int count,double? cpu,double? gpu){var a=new List<BudgetDecision32>();for(int i=0;i<count;i++)a.Add(Step(g,f,cpu,gpu));return a;}
 static bool Holds(IEnumerable<BudgetDecision32> a){return a.All(d=>d.Action==BudgetAction32.Hold);}
 static bool Near(double a,double b){return Math.Abs(a-b)<1e-8;}
 public static void Main(){n=0;
  var g=G();var f=F();Check(Holds(Many(g,f,120,30,28))&&f.TriangleBudget==10000&&Near(f.Resolution,1),"stable target no adjustments");
  g=G();f=F();Many(g,f,20,30,28);var spike=Step(g,f,150,25);Check(spike.Action==BudgetAction32.Hold&&Holds(Many(g,f,40,30,28)),"one frame spike no panic");
  g=G();f=F();var down=Many(g,f,15,45,45);Check(down.Count(x=>x.Action==BudgetAction32.LowerTriangles)==1&&f.TriangleBudget==8500&&Near(f.Resolution,1),"sustained triangles first");
  g=G();f=F(1000,1);down=Many(g,f,15,20,50);Check(down.Count(x=>x.Action==BudgetAction32.LowerResolution)==1&&Near(f.Resolution,.9)&&f.TriangleBudget==1000,"GPU measured slow at minimum triangles");
  g=G();f=F(1000,1);bool cpuOnly=Holds(Many(g,f,60,50,20))&&Near(f.Resolution,1);g=G();f=F(1000,1);bool rare=true;for(int i=0;i<60;i++)rare&=Step(g,f,50,i%10==0?80:20).Action==BudgetAction32.Hold;Check(cpuOnly&&rare&&Near(f.Resolution,1),"CPU-only and rare GPU spikes no blind resolution cut");
  g=G();f=F(5000,.8);f.ForcedTotal=f.NearForced=1;var up=Many(g,f,19,15,15);bool triangles=up.Count(x=>x.Action==BudgetAction32.RaiseTriangles)==1&&f.TriangleBudget==5250&&Near(f.Resolution,.8);f.ForcedTotal=f.NearForced=0;var recovery=Many(g,f,19,15,15);Check(triangles&&recovery.Count(x=>x.Action==BudgetAction32.RaiseResolution)==1&&Near(f.Resolution,.85),"slow measured recovery prioritize near");
  g=G();f=F(5000,.8);f.ForcedTotal=1;Check(Holds(Many(g,f,60,null,null))&&Holds(Many(g,f,60,10,null))&&f.TriangleBudget==5000&&Near(f.Resolution,.8),"unknown and partial fast never raise");
  g=G();f=F();bool steady=true;for(int i=0;i<120;i++)steady&=Step(g,f,i%2==0?34:26,29).Action==BudgetAction32.Hold;Check(steady&&f.TriangleBudget==10000,"no oscillation around target");
  g=G();f=F();bool pre=Holds(Many(g,f,13,45,45));f.ActiveTiles=12;var tile=Step(g,f,45,45);f.TriangleBudget=9000;var manual=Step(g,f,45,45);Check(pre&&tile.Action==BudgetAction32.Hold&&manual.Action==BudgetAction32.Hold&&f.TriangleBudget==9000,"tile and manual reset history");
  g=G();f=F(6000,1);f.NearPreferredTriangles=5500;f.ForcedTotal=f.NearForced=1;var floor=Many(g,f,15,45,45);bool preserve=f.TriangleBudget==5500&&floor.Last().NearWarning;g=G();f=F(1000,.5);bool min=Holds(Many(g,f,60,60,60))&&f.TriangleBudget==1000&&Near(f.Resolution,.5);g=G();f=F();f.ForcedTotal=f.NearForced=1;bool max=Holds(Many(g,f,60,10,10))&&f.TriangleBudget==10000&&Near(f.Resolution,1);Check(preserve&&min&&max,"near floor warning and min/max");
  Console.WriteLine(n+"/"+n+" Governor checks");}
}