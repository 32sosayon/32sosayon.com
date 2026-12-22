using System;
using Motor32.LaFnn;
using Sosayon.Signal27;
public static class Program {
 static int n;
 static void Check(bool ok,string name){if(!ok)throw new Exception("FAIL: "+name);n++;Console.WriteLine("OK: "+name);}
 static double C(double v,double a,double b){return Math.Max(a,Math.Min(b,v));}
 static bool Near(double a,double b){return Math.Abs(a-b)<1e-8;}
 static void Drive(FnRuta32 g,Func<bool> stop){for(int i=0;i<10000&&!stop();i++){var h=g.NextHazard;double target=h.HasValue?(h.Value.X>=0?-2.7:2.7):0;g.Tick(FnRuta32.FixedStep,C((target-g.X)*1.3,-1,1),g.Speed<11?1:0);}}
 static void Main(){
 var a=new Signal27Run();Check(a.Pulse(2,1250)==PulseResult.RelayLit && a.Pulse(0,2000)==PulseResult.RelayLit && a.Pulse(1,2500)==PulseResult.ShowLive && a.Won,"27 relays any order");
 Check(a.Pulse(1,2600)==PulseResult.Ignored,"27 finish frozen");
 a=new Signal27Run();Check(a.Pulse(1,300)==PulseResult.EarlyOrLate&&a.Pulse(1,500)==PulseResult.RelayLit&&a.Pulse(1,500)==PulseResult.Ignored&&a.Mistakes==1,"27 retry no duplicate");
 Check(new Signal27Run().Pulse(0,1780)==PulseResult.EarlyOrLate&&new Signal27Run(true).Pulse(0,1780)==PulseResult.RelayLit&&new Signal27Run().DistanceToPulseMs(0,1998)==2,"27 wide and wrap");
 a=new Signal27Run();a.Tick(500);Check(a.Pulse(0,0)==PulseResult.Ignored&&a.Pulse(1,45000)==PulseResult.TimedOut&&a.Expired&&a.Pulse(2,45250)==PulseResult.Ignored,"27 monotonic deadline");
 a=new Signal27Run();a.Tick(45000);Check(a.Expired&&!a.Won,"27 deadline without input");
 var g=new FnRuta32();for(int i=0;i<60;i++)g.Tick(FnRuta32.FixedStep,1,0);Check(g.X==0&&g.Z==0,"FN steering at rest");Drive(g,()=>g.Finished);Check(g.Finished&&g.Sector==4&&g.Z==360,"FN route finish");Check(g.Impacts==0&&g.PassedHazards==8,"FN clean all eight obstacles");Check(g.Committed==1200&&g.Pending==0&&g.Elapsed>=30&&g.Elapsed<=40,"FN clean score duration");double time=g.Elapsed;g.Tick(.25,1,1);Check(g.Elapsed==time&&Array.IndexOf(g.DrainCues(),RouteCue.Finish)>=0&&g.DrainCues().Length==0,"FN finish freeze and cue once");
 var b=new FnRuta32();for(int i=0;i<1000&&b.Z<85;i++)b.Tick(FnRuta32.FixedStep,0,1);Check(b.Impacts>0,"FN center route collision");time=b.Elapsed;b.SetPaused(true);b.Tick(.25,1,1);Check(b.Elapsed==time&&!b.RetrySector(),"FN pause freeze");b.SetPaused(false);Drive(b,()=>b.Sector>=1&&b.Pending>0);var committed=b.Committed;var hits=b.Impacts;time=b.Elapsed;Check(b.RetrySector()&&b.Z==90&&b.Committed==committed&&b.Pending==0&&b.PassedHazards==2,"FN checkpoint no farming");Check(b.Impacts==hits&&b.Elapsed==time&&b.Retries==1,"FN retry retains time and impacts");Drive(b,()=>b.Finished);Check(b.Finished,"FN retry recoverable");
 var p=new FnRuta32();var q=new FnRuta32();for(int i=0;i<120;i++)p.Tick(1.0/60,1,1);for(int i=0;i<60;i++)q.Tick(1.0/30,1,1);Check(Near(p.X,q.X)&&Near(p.Z,q.Z)&&Near(p.Speed,q.Speed)&&Math.Abs(p.X)<=3.2,"FN fixed time partition");bool threw=false;try{p.Tick(double.NaN,0,0);}catch(ArgumentOutOfRangeException){threw=true;}Check(threw,"FN nonfinite rejected");p.Reset();Check(p.Z==0&&p.Points==0&&p.Impacts==0,"FN fresh reset");Console.WriteLine($"{n}/{n} checks");}
}