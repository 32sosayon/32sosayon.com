using System;
using System.Linq;
using Motor32.Lod;
public static class Program {
 static int n;static void Check(bool b,string name){if(!b)throw new Exception("FAIL LOD "+name);n++;Console.WriteLine("OK LOD "+name);}
 static LodLevel[] Levels(){return new[]{new LodLevel(5408,0),new LodLevel(1200,.02),new LodLevel(400,.08)};}
 static LodSample S(string id,double d,double focal=500,int prev=-2,int retiring=-1,bool visible=true){return new LodSample{Id=id,Distance=d,Radius=1,FocalPixels=focal,Previous=prev,Retiring=retiring,InFrustum=visible,Levels=Levels()};}
 static LodDecision One(LodSample s,long budget=100000,LodSettings settings=null){return LodPolicy32.Select(new[]{s},budget,settings).Decisions[0];}
 static bool Throws(Action a){try{a();return false;}catch(ArgumentException){return true;}}
 public static void Main(){
 Check(One(S("a",3,visible:false)).Selected==-1&&One(S("a",3,visible:false)).Reason=="frustum","frustum cull even close");
 Check(One(S("a",1001)).Reason=="tiny"&&One(S("a",401,prev:-1)).Selected==-1&&One(S("a",401,prev:2)).Selected==2,"tiny entry/reappearance hysteresis");
 var close=One(S("a",4));var low=One(S("a",5,50));var protectedOne=One(S("a",5,50),100000,new LodSettings{ProtectNearOriginal=true});Check(close.Near&&close.Selected==0&&low.Near&&low.Selected==2&&protectedOne.Selected==0,"near selects lowest acceptable, optional original");
 Check(One(S("a",15)).Selected==1&&One(S("a",101)).Selected==2,"measured pixel error mid/far");
 Check(One(S("a",50,1000)).Selected==1&&Math.Abs(LodPolicy32.Focal(1080,90)-540)<1e-8,"resolution and fov");
 Check(One(S("a",31,prev:2)).Selected==2&&One(S("a",36,prev:1)).Selected==1&&One(S("a",41,prev:1)).Selected==2,"quality hysteresis");
 Check(One(S("a",10,50,prev:0),100000,new LodSettings{ProtectNearOriginal=true}).Selected==0&&One(S("a",10,50,prev:2),100000,new LodSettings{ProtectNearOriginal=true}).Selected==2,"near hysteresis optional protection");
 var b=LodPolicy32.Select(new[]{S("far",101),S("near",4),S("mid",15)},5808);var by=b.Decisions.ToDictionary(x=>x.Id);Check(b.TotalTriangles==5808&&by["near"].Selected==0&&by["mid"].Selected==2&&by["mid"].BudgetForced&&by["far"].Reason=="budget-cull","strict shared budget and near first");
 var impossible=LodPolicy32.Select(new[]{S("a",4)},1200);var culled=LodPolicy32.Select(new[]{S("a",4)},399);Check(impossible.Decisions[0].Near&&impossible.Decisions[0].Selected==1&&impossible.NearBudgetDegraded.SequenceEqual(new[]{"a"})&&culled.Decisions[0].Selected==-1&&culled.NearBudgetCulled.SequenceEqual(new[]{"a"}),"explicit near warnings");
 var tie=LodPolicy32.Select(new[]{S("z",101),S("a",101)},400);Check(tie.Decisions[0].Id=="a"&&tie.Decisions[0].Selected==2&&tie.Decisions[1].Selected==-1,"stable ID tie independent order");
 var fade=LodPolicy32.Select(new[]{S("a",15,prev:2)},1600);var ongoing=LodPolicy32.Select(new[]{S("a",15,prev:1,retiring:2)},1600);var snap=One(S("a",15,prev:2),1200);Check(fade.TotalTriangles==1600&&fade.Decisions[0].FadeFrom==2&&ongoing.TotalTriangles==1600&&ongoing.Decisions[0].FadeFrom==2&&snap.FadeFrom==-1,"fade reserved across frames/snap");
 var bad=S("a",10);bad.Levels[2]=new LodLevel(400,-.1);var unknown=S("u",101);unknown.Levels[1]=new LodLevel(1200,Double.PositiveInfinity);unknown.Levels[2]=new LodLevel(400,Double.PositiveInfinity);Check(Throws(()=>One(bad))&&Throws(()=>LodPolicy32.Select(new[]{S("x",2),S("x",4)},100))&&One(unknown).Selected==0&&One(unknown,1200).Selected==-1,"invalid and unknown-error fallback");
 var actual=S("modelado",11,LodPolicy32.Focal(720,60));actual.Levels=new[]{new LodLevel(5408,0),new LodLevel(1200,0.014646*1.25),new LodLevel(400,0.028321*1.25)};Check(One(actual).Selected==1,"real sampled candidate + safety factor, medium distance");
 actual.Distance=20;Check(One(actual).Selected==2,"real sampled candidate farther");
 actual.Distance=3;Check(One(actual).Selected==0,"real sampled candidate near high coverage");
 Check(LodPolicy32.Select(new[]{S("a",15,prev:2)},1600,new LodSettings{ReserveFades=false}).Decisions[0].FadeFrom==-1,"no dual rendering in hard-budget runtime");Console.WriteLine(n+"/"+n+" LOD policy checks");}
}