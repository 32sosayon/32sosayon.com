using System;
using System.Collections.Generic;

namespace Rutas {
  public enum Direction { Norte, Este, Sur, Oeste }
  public enum Role { Chofer, Guardiana, Mecanica }
  public enum District { Costa, Altiplano, Bosque, Salina }
  public enum Phase { Dia, Ocaso, Noche, Alba }
  public enum NpcAction { Hablar, Ayudar, Sobornar }
  public enum Place { Terminal, Taller, Archivo, Plaza, Deposito }

  [Serializable] public struct Sector : IEquatable<Sector> {
    public int x, z;
    public Sector(int x, int z) { this.x=x; this.z=z; }
    public string Key => x + ":" + z;
    public bool Equals(Sector o) => x==o.x && z==o.z;
    public override bool Equals(object o) => o is Sector s && Equals(s);
    public override int GetHashCode() => unchecked(x*397^z);
    public Sector Next(Direction d) {
      if(!Enum.IsDefined(typeof(Direction),d)) throw new ArgumentOutOfRangeException(nameof(d));
      return d==Direction.Norte?new Sector(x,checked(z+1)):d==Direction.Sur?new Sector(x,checked(z-1)):
             d==Direction.Este?new Sector(checked(x+1),z):new Sector(checked(x-1),z);
    }
  }

  public sealed class Town {
    public Sector sector; public string name; public District climate; public int glyph, fare, frequency;
  }
  [Serializable] public sealed class Record {
    public string sector;
    public int trust, helpMask, clueMask, ending, contract;
    public bool vault;
  }
  [Serializable] public sealed class Save {
    public int version=1, seed=32963, credits=18, minutes=8*60, fragments=0;
    public Sector current=new Sector(0,0);
    public List<Record> records=new List<Record>();
  }

  public sealed class World {
    public Save State { get; }
    static readonly string[] Prefix={"Puerto","Paso","Villa","Caleta","Cruce","Cerro","Valle","Abra","Refugio","San"};
    static readonly string[] Suffix={"del Eco","Lucero","Neblina","Alerce","de Sal","Lumbre","Litoral","Mirafuegos","Coral","de la Niebla"};
    public static readonly string[] Glyphs={"Agua","Luna","Viento","Raíz"};
    public Town Current => Describe(State.current);
    public Phase TimePhase => State.minutes%1440<360?Phase.Noche:State.minutes%1440<480?Phase.Alba:
              State.minutes%1440<1080?Phase.Dia:State.minutes%1440<1200?Phase.Ocaso:Phase.Noche;

    public World(Save value=null) {
      State=value??new Save();
      if(State.version!=1 || State.credits<0 || State.credits>9999 || State.fragments<0 || State.fragments>50000 ||
          State.minutes<0 || State.minutes>1000000000 || Math.Abs((long)State.current.x)>100000000 ||
          Math.Abs((long)State.current.z)>100000000 || State.records==null || State.records.Count>50000)
        throw new ArgumentException("Partida no válida");
      var unique=new HashSet<string>();
      foreach(var r in State.records)
        if(r==null || string.IsNullOrEmpty(r.sector) || !unique.Add(r.sector) || r.trust < -8 ||
          r.trust>8 || r.helpMask<0 || r.helpMask>7 || r.clueMask<0 || r.clueMask>7 || r.ending<0 ||
          r.ending>2 || r.contract<0 || r.contract>2 || (r.ending>0&&!r.vault))
          throw new ArgumentException("Memoria de partida no válida");
    }
    public uint Sample(Sector s,int index) {
      unchecked {
        uint n=Mix((uint)State.seed ^ ((uint)s.x*0x9e3779b9u));
        n=Mix(n ^ ((uint)s.z*0x85ebca6bu));
        return Mix(n ^ ((uint)index*0xc2b2ae35u));
      }
    }
    static uint Mix(uint n) {
      unchecked { n^=n>>16;n*=0x7feb352du;n^=n>>15;n*=0x846ca68bu;n^=n>>16;return n; }
    }
    public Town Describe(Sector s) => new Town {
      sector=s,name=Prefix[Sample(s,1)%10]+" "+Suffix[Sample(s,2)%10],climate=(District)(Sample(s,3)%4),
      glyph=(int)(Sample(s,4)%4),fare=2+(int)(Sample(s,5)%4),frequency=15+5*(int)(Sample(s,6)%5)
    };
    public Record Local(bool create=true) {
      string k=State.current.Key;
      foreach(var r in State.records)if(r.sector==k)return r;
      var fresh=new Record {sector=k};
      if(create){if(State.records.Count>=50000)throw new InvalidOperationException("Bitácora llena");State.records.Add(fresh);}
      return fresh;
    }
    public string Clock => (State.minutes/1440+1)+" · "+(State.minutes%1440/60).ToString("00")+":"+(State.minutes%60).ToString("00");
    void Advance(int n) { State.minutes=(State.minutes+n)%1000000000; }
    void Credit(int n) { State.credits=Math.Min(9999,State.credits+n); }
    public string Wait() { Advance(60);return "Pasó una hora. Cambiaron los turnos."; }
    public int Fare(Direction d) => Math.Max(1,Current.fare+(int)d%2-(Local(false).ending==1?2:0));
    public int Departure(Direction d) {int f=Current.frequency;return (f-(State.minutes+(int)d*5)%f)%f;}
    public string Ride(Direction d,out bool moved) {
      moved=false;
      Sector target=State.current.Next(d);
      if(Math.Abs((long)target.x)>100000000 || Math.Abs((long)target.z)>100000000)return "La ruta terminó en el borde del mapa.";
      int f=Fare(d);
      if(State.credits<f)return "Te faltan boletos. El tablón del terminal ofrece un encargo.";
      int w=Departure(d);State.credits-=f;Advance(w+25+5*(int)(Sample(State.current,10+(int)d)%5));
      State.current=target;moved=true;return "Bajaste en "+Current.name+" tras esperar "+w+" min.";
    }
    public Place Where(Role r) {
      switch(r) {
        case Role.Chofer: return TimePhase==Phase.Noche?Place.Plaza:Place.Terminal;
        case Role.Guardiana: return TimePhase==Phase.Noche?Place.Archivo:Place.Plaza;
        default: return TimePhase==Phase.Noche||TimePhase==Phase.Alba?Place.Deposito:Place.Taller;
      }
    }
    public string Talk(Role role,NpcAction action) {
      int b=1<<(int)role;var r=Local();
      if(action==NpcAction.Ayudar) {
        if((r.helpMask&b)!=0)return "Ya me ayudaste hoy por aquí. Sigue la pista.";
        r.helpMask|=b;r.trust=Math.Min(8,r.trust+2);Advance(20);Credit(3);return "Gracias. Toma 3 boletos. Vuelve a hablarme para saber más.";
      }
      if(action==NpcAction.Sobornar) {
        if(State.credits<2)return "Necesitas 2 boletos.";
        if((r.clueMask&b)!=0)return "Esa pista ya está en tu bitácora.";
        State.credits-=2;r.trust=Math.Max(-8,r.trust-1);r.clueMask|=b;return "No te debo nada. "+Clue(role);
      }
      if(r.trust>=2 || (role==Role.Guardiana&&TimePhase==Phase.Noche)) {
        r.clueMask|=b;return Clue(role);
      }
      if(r.ending==1)return "Todavía hablan de cómo devolviste la señal.";
      return "No nos conocemos. Ayúdame con un encargo; después hablamos.";
    }
    string Clue(Role r) {
      if(r==Role.Chofer)return "La entrada está tras el archivo: se oye al pasar el último bus.";
      if(r==Role.Guardiana)return "Busca el símbolo "+Glyphs[Current.glyph]+". La llave responde al equipo de dos testigos.";
      return "Sirve cualquier hora. Si no consigues dos testigos, vuelve de noche con uno.";
    }
    public string Journal() {
      var r=Local(false);var s=new List<string>();
      for(int i=0;i<3;i++)if((r.clueMask&(1<<i))!=0)s.Add(Clue((Role)i));
      return s.Count==0?"Aún no hay pistas. Busca a los habitantes.":string.Join("\n",s.ToArray());
    }
    public string Contract(Place at) {
      var r=Local();
      if(at==Place.Terminal && r.contract==0){r.contract=1;return "Lleva la cinta de señales al depósito.";}
      if(at==Place.Deposito && r.contract==1){r.contract=2;Credit(6);r.trust=Math.Min(8,r.trust+1);return "Entrega completa. +6 boletos.";}
      return r.contract==1?"Lleva la cinta al depósito.":"El terminal ya no tiene encargos en este pueblo.";
    }
    public string Unlock(int glyph,out bool opened) {
      var r=Local();opened=r.vault;
      if(opened)return "La bóveda sigue abierta.";
      int clues=(r.clueMask&1)+(r.clueMask>>1&1)+(r.clueMask>>2&1);
      if(clues<(TimePhase==Phase.Noche?1:2))return "No basta adivinar: consigue más testimonios.";
      if(glyph!=Current.glyph){Advance(15);return "El dial no encaja. Pasaron 15 minutos.";}
      r.vault=true;opened=true;return "Pasaje abierto. Dentro queda una señal que nadie ha oído en años.";
    }
    public string Resolve(bool keep) {
      var r=Local();
      if(!r.vault)return "La bóveda está cerrada.";
      if(r.ending!=0)return "La decisión de este pueblo ya quedó registrada.";
      r.ending=keep?2:1;State.fragments++;
      r.trust=keep?Math.Max(-8,r.trust-3):Math.Min(8,r.trust+2);
      Credit(keep?12:3);return keep?"Conservaste el fragmento (+12 boletos). Tu reputación bajó.":
        "Restauraste la señal (+3 boletos). El terminal te mantendrá un descuento.";
    }
  }
}
