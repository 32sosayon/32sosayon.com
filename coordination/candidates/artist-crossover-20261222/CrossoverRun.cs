using System;
using Motor32.LaFnn;
using Sosayon.Signal27;
namespace Sosayon.Crossover {
 public enum Mission { YoSe, TresAM, CuandoTuYYo, NoApagueLaLuz }
 public enum RouteChoice { None, Refuge, Continue }
 public sealed class CrossoverRun {
  private readonly Func<int,bool> persist;private FnRuta32 drive;private Signal27Run relay;private double accumulator,relayElapsed;private bool tooFast;
  public int CompletedMask {get;private set;} public Mission? Active {get;private set;} public RouteChoice Choice{get;private set;} public bool Confirmed{get;private set;}public bool Paused{get;private set;}
  public bool DriveFinished=>drive!=null&&drive.Finished;public int DriveImpacts=>drive==null?0:drive.Impacts;public bool PulseWon=>relay!=null&&relay.Won;public bool PulseExpired=>relay!=null&&relay.Expired;
  public double PositionX=>drive==null?0:drive.X;public double PositionZ=>drive==null?0:drive.Z;public double Speed=>drive==null?0:drive.Speed;
  public FnRuta32.Hazard? NextHazard=>drive==null?(FnRuta32.Hazard?)null:drive.NextHazard;
  public long RelayMs=>(long)Math.Floor(relayElapsed*1000+1e-8);public bool TooFast=>tooFast;
  public CrossoverRun(int completedMask,Func<int,bool> persistMask){if((completedMask&~15)!=0)throw new ArgumentOutOfRangeException(nameof(completedMask));persist=persistMask??throw new ArgumentNullException(nameof(persistMask));CompletedMask=completedMask;}
  static int Bit(Mission mission){if((uint)mission>=4u)throw new ArgumentOutOfRangeException(nameof(mission));return 1<<(int)mission;}
  public bool Completed(Mission mission)=>(CompletedMask&Bit(mission))!=0;
  public int UnlockedCount{get{int count=0;for(int i=0;i<4;i++)if((CompletedMask&(1<<i))!=0)count++;return count;}}
  public bool Begin(Mission mission){if(Completed(mission)||Active.HasValue)return false;Active=mission;drive=new FnRuta32();relay=null;Choice=RouteChoice.None;Confirmed=false;Paused=false;tooFast=false;accumulator=relayElapsed=0;return true;}
  public void ResetAttempt(){Active=null;drive=null;relay=null;Choice=RouteChoice.None;Confirmed=false;Paused=false;tooFast=false;accumulator=relayElapsed=0;}
  public void SetPaused(bool value){if(!Active.HasValue||Paused==value)return;Paused=value;accumulator=0;drive.SetPaused(value);}
  public bool Choose(RouteChoice choice){if(Paused||Active!=Mission.YoSe||Choice!=RouteChoice.None||(choice!=RouteChoice.Refuge&&choice!=RouteChoice.Continue))return false;Choice=choice;return true;}
  public bool ConfirmInvitation(){if(Paused||Active!=Mission.TresAM||Confirmed)return false;Confirmed=true;return true;}
  bool Ready=>Active.HasValue&&!Paused&&(Active!=Mission.YoSe||Choice!=RouteChoice.None)&&(Active!=Mission.TresAM||Confirmed);
  bool NeedsClean=>Active==Mission.CuandoTuYYo||Active==Mission.NoApagueLaLuz;
  bool DriveEligible=>DriveFinished&&(!NeedsClean||(drive.Impacts==0&&drive.Retries==0))&&(Active!=Mission.NoApagueLaLuz||(!tooFast&&drive.Committed>=1100));
  public bool StartRelays(){if(!Ready||relay!=null||!DriveEligible)return false;relay=new Signal27Run(Active==Mission.YoSe&&Choice==RouteChoice.Refuge);relayElapsed=0;return true;}
  public PulseResult PressRelay(int index){if(!Ready||relay==null)return PulseResult.Ignored;return relay.Pulse(index,RelayMs);}
  public long DistanceToPulseMs(int relayIndex)=>relay==null?-1:relay.DistanceToPulseMs(relayIndex,RelayMs);
  static bool IsFinite(double n)=>!double.IsNaN(n)&&!double.IsInfinity(n);
  public void Tick(double seconds,double steer,double throttle){
   if(!IsFinite(seconds)||seconds<0||!IsFinite(steer)||!IsFinite(throttle))throw new ArgumentOutOfRangeException();if(!Ready)return;
   if(!DriveFinished){accumulator+=Math.Min(.25,seconds);while(accumulator+1e-12>=FnRuta32.FixedStep&&!drive.Finished){accumulator=Math.Max(0,accumulator-FnRuta32.FixedStep);drive.Tick(FnRuta32.FixedStep,steer,throttle);if(Active==Mission.NoApagueLaLuz&&drive.Speed>14.5)tooFast=true;drive.DrainCues();}}
   else if(relay!=null&&!relay.Won&&!relay.Expired){relayElapsed+=Math.Min(.25,seconds);relay.Tick(RelayMs);}
  }
  public bool CommitCompletion(){if(!Ready||!DriveEligible||!PulseWon||Completed(Active.Value))return false;int next=CompletedMask|Bit(Active.Value);if(!persist(next))return false;CompletedMask=next;ResetAttempt();return true;}
 }
}