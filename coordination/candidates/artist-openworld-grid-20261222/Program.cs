using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using Motor32;

public static class Program {
    static int passed;
    static void Is(bool yes,string why="assertion"){if(!yes)throw new Exception(why);}
    static void Reject(Action f){try{f();}catch(ArgumentException){return;}throw new Exception("expected ArgumentException");}
    static void Test(string name,Action f){f();Console.WriteLine("PASS "+name);passed++;}
    static bool Same(Point a,Point b){return a.X==b.X&&a.Z==b.Z;}
    static void Anchors(WorldStreamingGrid city,DistrictSpec[] specs,int count){
        Is(city.Anchors.Count==count);
        var authored=specs.SelectMany(d=>d.Ids.Select(id=>new {id,d})).ToDictionary(x=>x.id,x=>x.d,StringComparer.Ordinal);
        Is(city.Anchors.Select(a=>a.Cell).Distinct().Count()==count);
        foreach(var a in city.Anchors){
            DistrictSpec d=authored[a.Id];int x=a.Cell.X-d.Center.X,z=a.Cell.Z-d.Center.Z;
            Is(a.DistrictName==d.Name&&a.Style==d.Style&&x*x+z*z<=9);
            Is(city.DistrictAt(a.Cell).Name==d.Name&&WorldStreamingGrid.CellAt(a.Position).Equals(a.Cell));
            Is(!a.Cell.Equals(WorldStreamingGrid.LandmarkCell));
            authored.Remove(a.Id);
        }
        Is(authored.Count==0);
    }
    static DistrictSpec[] Specs(JsonElement root,string id,string[] names,Cell[] points){
        var collect=names.ToDictionary(x=>x,x=>new List<string>(),StringComparer.Ordinal);
        JsonElement raw=root.GetProperty(id);
        if(raw.ValueKind==JsonValueKind.Object)raw=raw.GetProperty("items");
        foreach(var item in raw.EnumerateArray())collect[item.GetProperty("zone").GetString()].Add(item.GetProperty("id").GetString());
        return names.Select((s,i)=>new DistrictSpec(s,s,points[i],collect[s])).ToArray();
    }
    static Point P(double x,double z){return new Point(x,z);}
    static Cell C(int x,int z){return new Cell(x,z);}
    public static int Main(string[] args){
        try{
            using(var data=JsonDocument.Parse(File.ReadAllText(args.Length>0?args[0]:Path.Combine(AppContext.BaseDirectory,"catalog-test-projection.json")))){
                var one=Specs(data.RootElement,"27gunssosa",
                    new[]{"calle_inicio","estacion","galeria","taller","entrada_show"},
                    new[]{C(-14,-10),C(-4,-12),C(8,-8),C(2,10),C(15,10)});
                var two=Specs(data.RootElement,"lafnn509",
                    new[]{"barrio_rojo","cabina_nocturna","club_magenta","galeria_escarlata","corredor_gris","distrito_azul","pasaje_lima","mirador_cosmico","avenida_dorada"},
                    new[]{C(-18,-18),C(-8,-18),C(4,-18),C(16,-18),C(18,-4),C(18,10),C(6,18),C(-8,18),C(-20,10)});
                var a=new WorldStreamingGrid("27gunssosa",one);
                var b=new WorldStreamingGrid("lafnn509",two);
                Test("bounds are half-open and reject NaN/inf",()=>{
                    Is(WorldStreamingGrid.Contains(P(-3000,-3000)));
                    foreach(var p in new[]{P(3000,0),P(0,3000),P(-3000.0001,0),P(double.NaN,0),P(0,double.PositiveInfinity)})
                        Reject(()=>WorldStreamingGrid.CellAt(p));
                });
                Test("negative floor",()=>{Is(WorldStreamingGrid.CellAt(P(-.01,-96.01)).Equals(C(-1,-2)));Is(WorldStreamingGrid.CellAt(P(-96,0)).Equals(C(-1,0)));});
                Test("both world edges clip to 24 m",()=>{var lo=WorldStreamingGrid.Clip(C(-32,-32));var hi=WorldStreamingGrid.Clip(C(31,31));Is(lo.MinX==-3000&&lo.MaxX-lo.MinX==24&&hi.MaxZ==3000&&hi.MaxZ-hi.MinZ==24);Reject(()=>WorldStreamingGrid.Clip(C(32,0)));});
                Test("full 17 mission IDs stay in five authored districts",()=>Anchors(a,one,17));
                Test("full 39 mission IDs stay in nine authored districts",()=>Anchors(b,two,39));
                Test("56 unique cross-artist IDs",()=>Is(a.Anchors.Select(x=>x.Id).Concat(b.Anchors.Select(x=>x.Id)).Distinct(StringComparer.Ordinal).Count()==56));
                Test("anchors deterministic when input order reversed",()=>{
                    var reordered=new WorldStreamingGrid(a.CityId,one.Reverse().Select(d=>new DistrictSpec(d.Name,d.Style,d.Center,d.Ids.Reverse())));
                    Is(a.Anchors.Select(m=>m.Id+":"+m.Cell).SequenceEqual(reordered.Anchors.Select(m=>m.Id+":"+m.Cell)));
                });
                Test("duplicate mission IDs rejected",()=>Reject(()=>new WorldStreamingGrid("bad",new[]{new DistrictSpec("a","s",C(0,0),new[]{"id","id"})})));
                Test("duplicate districts are rejected",()=>Reject(()=>new WorldStreamingGrid("bad",new[]{one[0],one[0]})));
                Test("saturated radius fails closed",()=>Reject(()=>new WorldStreamingGrid("bad",new[]{new DistrictSpec("a","s",C(0,0),Enumerable.Range(0,100).Select(x=>x.ToString()))})));
                Test("nearest authored style, deterministic tie",()=>{Is(a.DistrictAt(one[0].Center).Style==one[0].Style);var e=new WorldStreamingGrid("tie",new[]{new DistrictSpec("b","B",C(1,0),new string[0]),new DistrictSpec("a","A",C(-1,0),new string[0])});Is(e.DistrictAt(C(0,0)).Style=="A");});
                Test("3x3 and 5x5 core",()=>{Is(a.Active(P(100,100),false).Count==9);Is(a.Active(P(100,100),true).Count==25);});
                Test("hysteresis retains and respects both exact caps",()=>{
                    var prior=Enumerable.Range(-4,9).SelectMany(x=>Enumerable.Range(-4,9).Select(z=>C(x,z))).ToArray();
                    foreach(bool high in new[]{false,true}){
                        var next=a.Active(P(0,0),high,prior);
                        Is(next.Count==(high?36:12));Is(next.Distinct().Count()==next.Count);
                        Is(next.SequenceEqual(a.Active(P(0,0),high,prior.Reverse())));
                    }
                });
                Test("edge active clipped, distant previous not retained",()=>{Is(a.Active(P(-3000,-3000),false,new[]{C(31,31)}).Count==4);});
                Test("all shared road endpoints match both axes",()=>{
                    for(int x=-32;x<=31;x++)for(int z=-32;z<=31;z++){
                        var c=C(x,z);
                        if(x<31)Is(Same(a.RoadEndpoint(c,Edge.East).Value,a.RoadEndpoint(C(x+1,z),Edge.West).Value));
                        if(z<31)Is(Same(a.RoadEndpoint(c,Edge.North).Value,a.RoadEndpoint(C(x,z+1),Edge.South).Value));
                    }
                });
                Test("roads omit world exits and respect short corner tiles",()=>{
                    var c=C(-32,-32);Is(a.RoadEndpoint(c,Edge.West)==null&&a.RoadEndpoint(c,Edge.South)==null);
                    var p=a.RoadEndpoint(c,Edge.East).Value;Is(p.X==-3072+96&&p.Z>=-3000&&p.Z<-2976);
                });
                Test("relative double origin leaves fractional delta",()=>{var p=WorldStreamingGrid.RelativeTo(P(2999.25,-2999.5),P(2998.125,-2999));Is(Same(p,P(1.125,-.5)));});
                Test("explicit nearby interaction then exact target spawn and return",()=>{
                    var s=new CityTransition(a,b);Point p;
                    Is(!s.BeginAtLandmark(P(48,48),false)&&!s.BeginAtLandmark(P(52,48),true));
                    Is(s.BeginAtLandmark(P(51,48),true)&&s.Current==a);
                    Is(s.TryCommit(P(48,48),out p)&&s.Current==b&&Same(p,WorldStreamingGrid.LandmarkPosition));
                    Is(s.BeginAtLandmark(p,true)&&s.TryCommit(p,out p)&&s.Current==a);
                });
                Test("pending cancellation, away cancels; no automatic switch",()=>{
                    var s=new CityTransition(a,b);Point p;
                    Is(!s.TryCommit(P(48,48),out p)&&s.Current==a);
                    Is(s.BeginAtLandmark(P(48,48),true));s.Cancel();Is(!s.TryCommit(P(48,48),out p)&&s.Current==a);
                    Is(s.BeginAtLandmark(P(48,48),true)&&!s.BeginAtLandmark(P(48,48),true));
                    Is(!s.TryCommit(P(100,100),out p)&&s.Pending==null&&s.Current==a);
                });
            }
            Console.WriteLine(passed+" checks passed");return 0;
        }catch(Exception ex){Console.Error.WriteLine(ex.ToString());return 1;}
    }
}
