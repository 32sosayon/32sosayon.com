using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Numerics;
using Rutas;

static class Test {
  static int passed;
  static void Case(string name,Action test){
    test();passed++;Console.WriteLine("[OK] "+name);
  }
  static void Eq(bool good) { if(!good)throw new Exception("Comprobación fallida"); }
  static void Main() {
    Case("misma semilla, mismo barrio; cambiar semilla cambia la generación",()=>{
      var a=new World();var b=new World();var c=new World(new Save{seed=100});var hash=new HashSet<uint>();
      for(int j=-70;j<=70;j++)for(int i=-70;i<=70;i++){
        var s=new Sector(i,j);Eq(a.Describe(s).name==b.Describe(s).name);hash.Add(a.Sample(s,1));}
      Eq(hash.Count>19000);Eq(a.Sample(new Sector(1331,-834),5)!=c.Sample(new Sector(1331,-834),5));
    });
    Case("viaje al este, regreso al oeste, tarifa y tiempo",()=>{
      var w=new World();var s=w.State;var x=s.current;int fare=w.Fare(Direction.Este),t=s.minutes;
      w.Ride(Direction.Este,out bool go);Eq(go&&s.current.Equals(new Sector(1,0))&&s.minutes>t&&s.credits==18-fare);
      w.Ride(Direction.Oeste,out go);Eq(go&&s.current.Equals(x));
    });
    Case("sin boletos no te cobra ni te mueve; encargo permite volver a viajar",()=>{
      var s=new Save{credits=0};var w=new World(s);int t=s.minutes;
      w.Ride(Direction.Norte,out bool go);Eq(!go&&s.current.Equals(new Sector(0,0))&&s.minutes==t);
      w.Contract(Place.Terminal);w.Contract(Place.Deposito);w.Contract(Place.Deposito);Eq(s.credits==6);
      w.Ride(Direction.Norte,out go);Eq(go);
    });
    Case("turnos: archivo nocturno y chofer fuera del terminal",()=>{
      var w=new World();Eq(w.Where(Role.Guardiana)==Place.Plaza);
      for(int i=0;i<14;i++)w.Wait();
      Eq(w.TimePhase==Phase.Noche&&w.Where(Role.Guardiana)==Place.Archivo&&w.Where(Role.Chofer)==Place.Plaza);
    });
    Case("gana confianza, consigue pistas, no duplica recompensas",()=>{
      var w=new World();w.Talk(Role.Chofer,NpcAction.Hablar);Eq(w.Local().clueMask==0);
      w.Talk(Role.Chofer,NpcAction.Ayudar);w.Talk(Role.Chofer,NpcAction.Ayudar);Eq(w.State.credits==21);
      w.Talk(Role.Chofer,NpcAction.Hablar);w.Talk(Role.Guardiana,NpcAction.Hablar);
      Eq(w.Local().trust==2&&w.Local().clueMask==3&&w.Journal().Contains(World.Glyphs[w.Current.glyph]));
    });
    Case("soborno no se cobra dos veces y penaliza confianza",()=>{
      var w=new World();w.Talk(Role.Guardiana,NpcAction.Sobornar);w.Talk(Role.Guardiana,NpcAction.Sobornar);
      Eq(w.State.credits==16&&w.Local().trust==-1&&w.Local().clueMask==2);
    });
    Case("bóveda exige testigos; dial incorrecto consume tiempo; restaurar baja tarifa",()=>{
      var w=new World();int g=w.Current.glyph;w.Unlock(g,out bool opened);Eq(!opened);
      w.Talk(Role.Guardiana,NpcAction.Ayudar);w.Talk(Role.Guardiana,NpcAction.Hablar);w.Talk(Role.Mecanica,NpcAction.Hablar);
      int t=w.State.minutes;w.Unlock((g+1)%4,out opened);Eq(!opened&&w.State.minutes==t+15);
      w.Unlock(g,out opened);Eq(opened);
      var fare=w.Fare(Direction.Norte);
      w.Resolve(false);w.Resolve(true);Eq(w.State.fragments==1&&w.Local().ending==1&&w.Fare(Direction.Norte)<=fare);
    });
    Case("estrategia nocturna con testigo único y decisión con coste social",()=>{
      var w=new World(new Save{minutes=23*60});w.Talk(Role.Guardiana,NpcAction.Hablar);
      w.Unlock(w.Current.glyph,out bool open);Eq(open);
      w.Resolve(true);Eq(w.Local().trust==-3&&w.State.credits==30&&w.Local().ending==2);
    });
    Case("serialización preserva memoria incluso tras viajar y regresar",()=>{
      var w=new World();w.Talk(Role.Chofer,NpcAction.Ayudar);
      w.Ride(Direction.Sur,out _);
      var opt=new JsonSerializerOptions{IncludeFields=true};
      string raw=JsonSerializer.Serialize(w.State,opt);
      var restored=new World(JsonSerializer.Deserialize<Save>(raw,opt));restored.Ride(Direction.Norte,out bool go);
      Eq(go&&restored.Local().trust==2&&restored.Local().helpMask==1);
    });
    Case("partida inválida no se acepta",()=>{
      try{_ = new World(new Save{credits=-1});}catch(ArgumentException){return;}
      throw new Exception("Partida inválida aceptada");
    });
    Case("viajes pasan el antiguo borde sin colisiones de direcciones ni reinicio",()=>{
      var w=new World(new Save {current=new Sector(int.MaxValue,-41)});
      w.Ride(Direction.Este,out bool go);Eq(go&&w.State.current.X==(BigInteger)int.MaxValue+1);
      w.Ride(Direction.Oeste,out go);Eq(go&&w.State.current.Equals(new Sector(int.MaxValue,-41)));
      var far=BigInteger.Pow(10,95);
      var direct=new World(new Save {current=new Sector(-far,far)});
      Eq(direct.State.current.Next(Direction.Norte).Z==far+1);
    });
    Case("portales encadenados generan regiones distintas y conservan pistas independientes",()=>{
      var w=new World(new Save{minutes=23*60});
      w.CrossRealm(1,out bool open);Eq(!open);
      for(int i=0;i<7;i++){
        while(w.TimePhase!=Phase.Noche)w.Wait();
        w.Talk(Role.Guardiana,NpcAction.Hablar);
        w.Unlock(w.Current.glyph,out open);Eq(open);
        w.Resolve(false);w.CrossRealm(1,out open);Eq(open&&w.Realm==i+1&&w.Local(false).clueMask==0);
      }
      w.CrossRealm(-1,out open);Eq(open&&w.Realm==6&&w.Local(false).ending==1);
      var json=new JsonSerializerOptions{IncludeFields=true};
      var restored=new World(JsonSerializer.Deserialize<Save>(JsonSerializer.Serialize(w.State,json),json));
      Eq(restored.Realm==6&&restored.State.fragments==7);
    });
    Console.WriteLine(passed+" pruebas del núcleo C# aprobadas.");
  }
}
