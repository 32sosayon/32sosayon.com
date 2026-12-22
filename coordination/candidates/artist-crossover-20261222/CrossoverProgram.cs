using System;
using Motor32.LaFnn;
using Sosayon.Signal27;
using Sosayon.Crossover;
public static class CrossoverProgram {
 static int n;static void Check(bool ok,string what){if(!ok)throw new Exception("FAIL: "+what);++n;Console.WriteLine("OK: "+what);}
 static void Drive(CrossoverRun g,double targetSpeed=11,bool steerAround=true){for(int i=0;i<10000&&!g.DriveFinished;i++){var h=g.NextHazard;double target=steerAround&&h.HasValue?(h.Value.X>=0?-2.7:2.7):0;double steer=Math.Max(-1,Math.Min(1,(target-g.PositionX)*1.3));g.Tick(FnRuta32.FixedStep,steer,g.Speed<targetSpeed?1:0);}}
 static void Time(CrossoverRun g,int ms){while(ms>0){int step=Math.Min(250,ms);g.Tick(step/1000d,0,0);ms-=step;}}
 static bool WinRelays(CrossoverRun g){if(!g.StartRelays())return false;if(g.PressRelay(0)!=PulseResult.RelayLit)return false;Time(g,500);if(g.PressRelay(1)!=PulseResult.RelayLit)return false;Time(g,750);return g.PressRelay(2)==PulseResult.ShowLive;}
 public static void Main(){
 int saved=0,writes=0;bool Write(int next){saved=next;writes++;return true;}var game=new CrossoverRun(saved,Write);
 Check(game.Begin(Mission.YoSe)&&!game.Begin(Mission.TresAM)&&!game.StartRelays()&&!game.CommitCompletion(),"cannot skip route or start twice");
 game.Tick(.25,0,1);Check(game.PositionZ==0&&game.Choose(RouteChoice.Refuge)&&!game.Choose(RouteChoice.Continue),"real route waits for refuge choice");
 Drive(game);Check(game.DriveFinished&&game.StartRelays(),"real FN finish opens relays");
 Time(game,1780);Check(game.PressRelay(0)==PulseResult.RelayLit&&!game.CommitCompletion(),"refuge wide window; one real relay cannot complete");
 Time(game,720);game.PressRelay(1);Time(game,750);
 Check(game.PressRelay(2)==PulseResult.ShowLive&&game.CommitCompletion()&&saved==1&&writes==1,"both cores required for one reward");
 Check(!game.CommitCompletion()&&!game.Begin(Mission.YoSe)&&writes==1,"no duplicate reward");
 game.Begin(Mission.TresAM);game.Tick(.25,0,1);Check(game.PositionZ==0&&!game.StartRelays()&&game.ConfirmInvitation()&&!game.ConfirmInvitation(),"meeting requires confirmed invitation");
 game.SetPaused(true);game.Tick(.25,0,1);Check(game.PositionZ==0,"pause freezes driving");game.SetPaused(false);Drive(game);
 Check(WinRelays(game)&&game.CommitCompletion()&&saved==3,"agreed point then signal");
 game.Begin(Mission.CuandoTuYYo);Drive(game,11,false);Check(game.DriveFinished&&game.DriveImpacts>0&&!game.StartRelays()&&!game.CommitCompletion(),"cargo damaged by real route impacts");
 game.ResetAttempt();game.Begin(Mission.CuandoTuYYo);Drive(game);Check(game.DriveImpacts==0&&WinRelays(game)&&game.CommitCompletion()&&saved==7,"clean delivery plus signaled venue");
 game.Begin(Mission.NoApagueLaLuz);Drive(game,17);Check(game.DriveFinished&&game.TooFast&&!game.StartRelays(),"bridge requires observed smooth speed");
 game.ResetAttempt();game.Begin(Mission.NoApagueLaLuz);Drive(game);Check(!game.TooFast&&WinRelays(game)&&game.CommitCompletion()&&saved==15&&game.UnlockedCount==4,"all four unique access unlocks");
 var reload=new CrossoverRun(saved,Write);reload.ResetAttempt();Check(reload.UnlockedCount==4&&!reload.Begin(Mission.YoSe)&&writes==4,"saved unlocks survive reset and reload");
 var narrow=new CrossoverRun(0,_=>false);narrow.Begin(Mission.YoSe);narrow.Choose(RouteChoice.Continue);Drive(narrow);narrow.StartRelays();Time(narrow,1780);Check(narrow.PressRelay(0)==PulseResult.EarlyOrLate,"continue keeps standard window");
 narrow.ResetAttempt();narrow.Begin(Mission.YoSe);narrow.Choose(RouteChoice.Refuge);Drive(narrow);WinRelays(narrow);Check(narrow.PulseWon&&!narrow.CommitCompletion()&&narrow.CompletedMask==0,"save failure never claims reward");Console.WriteLine(n+" crossover checks");
 }
}