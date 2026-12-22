using System;
using System.Collections.Generic;
using System.Linq;
namespace Motor32.Lod {
 public sealed class LodLevel {public readonly int Triangles;public readonly double ErrorMetres;public LodLevel(int tris,double error){Triangles=tris;ErrorMetres=error;}}
 public sealed class LodSample {public string Id;public double Distance,Radius,FocalPixels,NearClip=.10;public bool InFrustum=true;public int Previous=-2,Retiring=-1;public LodLevel[] Levels;}
 public sealed class LodSettings {public double PixelError=1.25,TinyEnter=2,TinyExit=3,NearMetres=8,NearPixels=180,Hysteresis=.15;public bool ProtectNearOriginal=false;public bool ReserveFades=true;}
 public sealed class LodDecision {public string Id,Reason="";public int Desired=-1,Selected=-1,FadeFrom=-1,Triangles,FadeTriangles;public bool Near,BudgetForced;public double Edge,CoveragePixels,ErrorPixels;}
 public sealed class LodResult {public LodDecision[] Decisions;public string[] NearBudgetCulled,NearBudgetDegraded;public long SelectedTriangles,FadeTriangles;public long TotalTriangles{get{return SelectedTriangles+FadeTriangles;}}}
 public static class LodPolicy32 {
  static bool Finite(double x){return !Double.IsNaN(x)&&!Double.IsInfinity(x);}
  static void Check(LodSample x){if(x==null||String.IsNullOrWhiteSpace(x.Id)||!Finite(x.Distance)||!Finite(x.Radius)||!Finite(x.FocalPixels)||!Finite(x.NearClip)||x.Distance<0||x.Radius<=0||x.FocalPixels<=0||x.NearClip<=0||x.Levels==null||x.Levels.Length<3||x.Levels.Length>4)throw new ArgumentException("Invalid LOD sample");int tris=Int32.MaxValue;double err=-1;for(int i=0;i<x.Levels.Length;i++){var l=x.Levels[i];if(l==null||l.Triangles<=0||l.Triangles>tris||(!Finite(l.ErrorMetres)&&!Double.IsPositiveInfinity(l.ErrorMetres))||l.ErrorMetres<0||l.ErrorMetres<err||(i==0&&l.ErrorMetres!=0))throw new ArgumentException("Invalid measured levels");tris=l.Triangles;err=l.ErrorMetres;}if(x.Previous< -2||x.Previous>=x.Levels.Length||x.Retiring< -1||x.Retiring>=x.Levels.Length||(x.Retiring>=0&&(x.Previous<0||x.Retiring==x.Previous)))throw new ArgumentException("Invalid previous/fade state");}
  public static double Focal(double screenHeightPixels,double verticalFovDegrees){if(!Finite(screenHeightPixels)||!Finite(verticalFovDegrees)||screenHeightPixels<=0||verticalFovDegrees<=0||verticalFovDegrees>=179)throw new ArgumentOutOfRangeException();return screenHeightPixels/(2*Math.Tan(verticalFovDegrees*Math.PI/360));}
  static double Px(LodSample x,int level,double edge){return x.Levels[level].ErrorMetres*x.FocalPixels/edge;}
  public static LodResult Select(IEnumerable<LodSample> input,long budget,LodSettings s=null){
   if(input==null||budget<0)throw new ArgumentException("Invalid budget or inputs");s=s??new LodSettings();if(!Finite(s.PixelError)||!Finite(s.TinyEnter)||!Finite(s.TinyExit)||!Finite(s.NearMetres)||!Finite(s.NearPixels)||!Finite(s.Hysteresis)||s.PixelError<=0||s.TinyEnter<=0||s.TinyExit<=s.TinyEnter||s.NearMetres<0||s.NearPixels<=0||s.Hysteresis<0||s.Hysteresis>=.5)throw new ArgumentException("Invalid thresholds");
   var xs=input.ToArray();var ids=new HashSet<string>(StringComparer.Ordinal);foreach(var x in xs){Check(x);if(!ids.Add(x.Id))throw new ArgumentException("Duplicate LOD ID");}
   var d=xs.ToDictionary(x=>x.Id,x=>new LodDecision{Id=x.Id},StringComparer.Ordinal);
   foreach(var x in xs){var q=d[x.Id];q.Edge=Math.Max(x.NearClip,x.Distance-x.Radius);q.CoveragePixels=2*x.Radius*x.FocalPixels/q.Edge;if(!Finite(q.CoveragePixels))throw new ArgumentException("Projection overflow");if(!x.InFrustum){q.Reason="frustum";continue;}
    if(q.CoveragePixels<=(x.Previous==-1?s.TinyExit:s.TinyEnter)){q.Reason="tiny";continue;}
    q.Near=q.Edge<=s.NearMetres*(x.Previous==0?1+s.Hysteresis:1)||q.CoveragePixels>=s.NearPixels*(x.Previous==0?1-s.Hysteresis:1);
    q.Desired=0;if(!q.Near||!s.ProtectNearOriginal)for(int i=x.Levels.Length-1;i>=0;i--){double threshold=s.PixelError;if(x.Previous>=0){if(i>x.Previous)threshold*=1-s.Hysteresis;else if(i==x.Previous)threshold*=1+s.Hysteresis;}if(Px(x,i,q.Edge)<=threshold){q.Desired=i;break;}}
   }
   var order=xs.Where(x=>d[x.Id].Desired>=0).OrderByDescending(x=>d[x.Id].Near).ThenBy(x=>d[x.Id].Edge).ThenByDescending(x=>d[x.Id].CoveragePixels).ThenBy(x=>x.Id,StringComparer.Ordinal).ToArray();
   long remaining=budget;var result=new LodResult();
   foreach(var x in order){var q=d[x.Id];for(int i=q.Desired;i<x.Levels.Length;i++){int t=x.Levels[i].Triangles;if(t>remaining||Double.IsPositiveInfinity(x.Levels[i].ErrorMetres))continue;q.Selected=i;q.Triangles=t;q.ErrorPixels=Px(x,i,q.Edge);remaining-=t;result.SelectedTriangles+=t;break;}
    q.BudgetForced=q.Selected!=q.Desired;q.Reason=q.Selected<0?"budget-cull":q.BudgetForced?"budget-degraded":"quality";
   }
   if(s.ReserveFades)foreach(var x in order){var q=d[x.Id];if(q.Selected<0)continue;int old=x.Previous==q.Selected?x.Retiring:x.Previous;if(old<0||old==q.Selected||Double.IsPositiveInfinity(x.Levels[old].ErrorMetres))continue;int t=x.Levels[old].Triangles;if(t<=remaining){q.FadeFrom=old;q.FadeTriangles=t;remaining-=t;result.FadeTriangles+=t;}}
   result.Decisions=d.Values.OrderBy(x=>x.Id,StringComparer.Ordinal).ToArray();
   result.NearBudgetCulled=result.Decisions.Where(q=>q.Near&&q.BudgetForced&&q.Selected<0).Select(q=>q.Id).ToArray();
   result.NearBudgetDegraded=result.Decisions.Where(q=>q.Near&&q.BudgetForced&&q.Selected>=0).Select(q=>q.Id).ToArray();return result;
  }
 }
}