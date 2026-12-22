using System;
using System.Collections.Generic;
namespace Motor32.LaFnn {
 public enum RouteCue { CleanPass, Impact, Checkpoint, Finish }
 public sealed class FnRuta32 {
   public const double FixedStep=1.0/60, Length=360;
   public struct Hazard {public readonly double Z,X,Radius; public Hazard(double z,double x,double r){Z=z;X=x;Radius=r;}}
   static readonly Hazard[] Hazards={new Hazard(35,-2.7,1.15),new Hazard(68,0,1.05),new Hazard(125,2.7,1.15),new Hazard(155,0,1.05),new Hazard(220,-2.7,1.15),new Hazard(248,0,1.05),new Hazard(310,2.7,1.15),new Hazard(335,0,1.05)};
   static readonly double[] Marks={90,180,270,360};
   public static string[] ReferenceIds{get{return new[]{"6rE374t4N7A","iKqxeh79DGM","UJWhZvGrWWs"};}}
   readonly List<RouteCue> cues=new List<RouteCue>(4);double accumulator;int next;
   public double X{get;private set;} public double Z{get;private set;} public double Speed{get;private set;} public double Elapsed{get;private set;}
   public int Sector{get;private set;} public int Pending{get;private set;} public int Committed{get;private set;}
   public int Streak{get;private set;} public int Impacts{get;private set;} public int Retries{get;private set;}
   public int Points{get{return Pending+Committed;}} public int PassedHazards{get{return next;}}
   public bool Paused{get;private set;} public bool Finished{get;private set;}
   public bool IsWet{get{return Sector%2==0?X>0:X<0;}}
   public double Grip{get{return IsWet ? 0.62 : 1.0;}} public double MusicIntensity{get{return Math.Min(1,(Speed/18*.65+Math.Min(Streak,4)/4.0*.35));}}
   public Hazard? NextHazard{get{return next<Hazards.Length?(Hazard?)Hazards[next]:null;}}
   static double C(double v,double lo,double hi){return Math.Max(lo,Math.Min(hi,v));}
   static bool Finite(double v){return !double.IsNaN(v)&&!double.IsInfinity(v);}
   public void SetPaused(bool paused){if(Paused==paused)return;Paused=paused;accumulator=0;}
   public void Reset(){X=Z=Speed=Elapsed=accumulator=0;Sector=Pending=Committed=Streak=Impacts=Retries=next=0;Paused=Finished=false;cues.Clear();}
   public bool RetrySector(){if(Paused||Finished)return false;Z=Sector==0?0:Marks[Sector-1];X=Speed=accumulator=0;Pending=Streak=0;RetriesFix();return true;}
   void RetriesFix(){Retries++;next=0;while(next<Hazards.Length&&Hazards[next].Z<=Z)next++;cues.Clear();}
   public RouteCue[] DrainCues(){var a=cues.ToArray();cues.Clear();return a;}
   public void Tick(double seconds,double steer,double throttle){
     if(!Finite(seconds)||seconds<0||!Finite(steer)||!Finite(throttle))throw new ArgumentOutOfRangeException();
     if(Paused||Finished)return;steer=C(steer,-1,1);throttle=C(throttle,-1,1);
     accumulator+=Math.Min(seconds,.25);int guard=0;
     while(accumulator+1e-12>=FixedStep&& !Finished&&guard++<16){accumulator=Math.Max(0,accumulator-FixedStep);Step(steer,throttle);}
   }
   void Step(double steer,double throttle){
     double dt=FixedStep,oldX=X,oldZ=Z,grip=Grip;
     Speed=C(Speed+(throttle>0?6*throttle:throttle<0?9*throttle:-1.5)*dt,0,18);
     X=C(X+steer*(2.8+.15*Speed)*grip*Math.Min(1,Speed/4)*dt,-3.2,3.2);Z=Math.Min(Length,Z+Speed*dt);Elapsed+=dt;
     if(Z>oldZ)while(next<Hazards.Length&&Hazards[next].Z<=Z){
       var h=Hazards[next++];double u=(h.Z-oldZ)/(Z-oldZ),cross=oldX+(X-oldX)*u;
       if(Math.Abs(cross-h.X)<h.Radius){Impacts++;Streak=0;Speed*=.45;cues.Add(RouteCue.Impact);}
       else{Streak++;Pending+=100+(Speed>=8&&Speed<=14?25:0);cues.Add(RouteCue.CleanPass);}
     }
     while(Sector<Marks.Length&&Marks[Sector]<=Z){Committed+=Pending+50;Pending=0;Sector++;cues.Add(RouteCue.Checkpoint);}
     if(Z>=Length){Finished=true;cues.Add(RouteCue.Finish);}
   }
   public static string Dialogue(RouteCue e){switch(e){case RouteCue.CleanPass:return "Buena línea. Mantén ese pulso.";case RouteCue.Impact:return "Baja la velocidad y recupera el control.";case RouteCue.Checkpoint:return "Sector completo. Busca la próxima ruta.";default:return "Ruta completa. El pulso queda contigo.";}}
 }
}