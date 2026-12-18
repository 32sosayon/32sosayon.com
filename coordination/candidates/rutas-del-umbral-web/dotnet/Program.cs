using System;
using System.Linq;
using System.Collections.Generic;
using System.Runtime.InteropServices.JavaScript;
using System.Text.Json;
using System.Text.Json.Serialization;
using Rutas;

internal partial class Api {
 static World w=new World();
 static string result="Conversa con la gente o toma un encargo del terminal.";
 static string focus="mapa";
 static bool vault=false;
 static bool moved=false;
 static readonly string[] D={"Norte","Este","Sur","Oeste"};
 static readonly string[] Roles={"Iara · Chofer","Nara · Guardiana","Mako · Mecánica"};
 static readonly string[] Places={"Terminal","Taller","Archivo","Plaza","Depósito"};
 static readonly string[] PhaseText={"Día","Ocaso","Noche","Alba"};
 static readonly string[] Districts={"Costa","Altiplano","Bosque","Salina","Cristal","Turbera","Ceniza","Aurora"};
 static bool Pick(string s,int max,out int i)=>int.TryParse(s,out i)&&i>=0&&i<max;
 public static void Main(){}
 [JSExport] public static string Load(string save) {
   if(save.Length>2_000_000)throw new ArgumentException("La partida excede el límite.");
   if(save.Length>0) w=new World(JsonSerializer.Deserialize(save,BridgeJson.Default.Save)??throw new ArgumentException("Partida vacía."));
   return Snapshot();
 }
 [JSExport] public static string Snapshot() {
   var town=w.Current;var r=w.Local(false);
   return JsonSerializer.Serialize(new MapState {
      town=town.name,climate=Districts[(int)town.climate],sector=town.sector.Key,
      phase=PhaseText[(int)w.TimePhase],time=w.Clock,credits=w.State.credits,realm=w.Realm.ToString(),world=w.RealmName(),portalDim=w.PortalDimension,forward=w.CanAdvanceRealm,
      fragments=w.State.fragments,trust=r.trust,ending=r.ending,contract=r.contract,
      journal=w.Journal(),glyphs=World.Glyphs,focus=focus,vault=vault,moved=moved,message=result,
      scenery=Enumerable.Range(0,76).Select(n=>w.Sample(town.sector,160+n)).ToArray(),
      npc=Roles.Select((name,i)=>new Person{name=name,index=i,place=(int)w.Where((Role)i),where=Places[(int)w.Where((Role)i)]}).ToArray(),
      routes=D.Select((name,i)=>new Line{name=name,destination=w.Describe(town.sector.Next((Direction)i)).name,fee=w.Fare((Direction)i),wait=w.Departure((Direction)i)}).ToArray()
   },BridgeJson.Default.MapState);
 }
 [JSExport] public static string Saved()=>JsonSerializer.Serialize(w.State,BridgeJson.Default.Save);
 [JSExport] public static string Act(string action,string a,string b) {
   moved=false;
   switch(action) {
     case "focus":
       if(a is "mapa" or "terminal" or "diario" or "deposito" or "dial" or "boveda" || (a.Length==4&&a.StartsWith("npc")&&Pick(a.Substring(3),3,out _)))focus=a;
       break;
     case "ride": if(!vault&&focus=="terminal"&&Pick(a,4,out var d)){result=w.Ride((Direction)d,out moved);if(moved)focus="mapa";}break;
     case "wait": if(!vault&&focus=="diario")result=w.Wait();break;
     case "contract": if(!vault&&focus=="terminal")result=w.Contract(Place.Terminal);else if(!vault&&focus=="deposito")result=w.Contract(Place.Deposito);break;
     case "talk":
       if(!vault&&Pick(a,3,out var n)&&Pick(b,3,out var cmd)&&focus=="npc"+n)result=w.Talk((Role)n,(NpcAction)cmd);
       break;
     case "dial":
       if(!vault&&focus=="dial"&&Pick(a,4,out var glyph)){result=w.Unlock(glyph,out vault);if(vault)focus="boveda";}
       break;
     case "resolve": if(vault&&focus=="boveda"&&(a=="0"||a=="1"))result=w.Resolve(a=="1");break;
     case "portal": if(focus=="boveda"||a=="-1"&&!vault){if(a=="1"||a=="-1"){result=w.CrossRealm(int.Parse(a),out moved);if(moved){vault=false;focus="mapa";}}}break;
     case "exit": if(vault){vault=false;focus="mapa";result="Regresaste al archivo del pueblo.";}break;
   }
   return Snapshot();
 }
}

internal class MapState {
 public string town,climate,sector,phase,time,journal,focus,message,realm,world;
 public int credits,fragments,trust,ending,contract,portalDim;
 public string[] glyphs;
 public uint[] scenery;
 public bool vault,moved,forward;
 public Person[] npc;
 public Line[] routes;
}
internal class Person { public string name,where; public int index,place; }
internal class Line { public string name,destination;public int fee,wait; }
[JsonSourceGenerationOptions(IncludeFields=true)]
[JsonSerializable(typeof(Save))]
[JsonSerializable(typeof(MapState))]
internal partial class BridgeJson : JsonSerializerContext {}
