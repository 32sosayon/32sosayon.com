using System;
using System.Collections.Generic;
using System.Globalization;
using System.Numerics;

namespace Rutas {
  public enum Direction { Norte, Este, Sur, Oeste }
  public enum Role { Chofer, Guardiana, Mecanica }
  public enum District { Costa, Altiplano, Bosque, Salina, Cristal, Turbera, Ceniza, Aurora }
  public enum Phase { Dia, Ocaso, Noche, Alba }
  public enum NpcAction { Hablar, Ayudar, Sobornar }
  public enum Place { Terminal, Taller, Archivo, Plaza, Deposito }

  [Serializable] public struct Sector : IEquatable<Sector> {
    // Keep legacy int fields for migration; only far coordinates use strings.
    public int x, z;
    public string farX, farZ;
    public Sector(int x, int z) { this.x=x; this.z=z; farX=farZ=null; }
    public Sector(BigInteger x,BigInteger z) {
      this.x=x>=int.MinValue&&x<=int.MaxValue?(int)x:0;
      this.z=z>=int.MinValue&&z<=int.MaxValue?(int)z:0;
      farX=this.x==x?null:x.ToString(CultureInfo.InvariantCulture);
      farZ=this.z==z?null:z.ToString(CultureInfo.InvariantCulture);
    }
    public BigInteger X=>farX==null?new BigInteger(x):Read(farX);
    public BigInteger Z=>farZ==null?new BigInteger(z):Read(farZ);
    internal static BigInteger Read(string value) {
      if(!BigInteger.TryParse(value,NumberStyles.AllowLeadingSign,CultureInfo.InvariantCulture,out var n)||
          value!=n.ToString(CultureInfo.InvariantCulture))throw new ArgumentException("Coordenada inválida.");
      return n;
    }
    public string Key => X.ToString(CultureInfo.InvariantCulture)+":"+Z.ToString(CultureInfo.InvariantCulture);
    public bool Equals(Sector o) => X==o.X && Z==o.Z;
    public override bool Equals(object o) => o is Sector s && Equals(s);
    public override int GetHashCode() => unchecked(X.GetHashCode()*397^Z.GetHashCode());
    public Sector Next(Direction d) {
      if(!Enum.IsDefined(typeof(Direction),d)) throw new ArgumentOutOfRangeException(nameof(d));
      var xx=X;var zz=Z;
      switch(d){case Direction.Norte:zz++;break;case Direction.Este:xx++;break;case Direction.Sur:zz--;break;default:xx--;break;}
      return new Sector(xx,zz);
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
    public string realm;
    public List<Record> records=new List<Record>();
  }

  public sealed class World {
    public Save State { get; }
    static readonly string[] Prefix={"Puerto","Paso","Villa","Caleta","Cruce","Cerro","Valle","Abra","Refugio","San"};
    static readonly string[] Suffix={"del Eco","Lucero","Neblina","Alerce","de Sal","Lumbre","Litoral","Mirafuegos","Coral","de la Niebla"};
    public static readonly string[] Glyphs={"Agua","Luna","Viento","Raíz"};
    public Town Current => Describe(State.current);
    public BigInteger Realm => State.realm==null?BigInteger.Zero:Sector.Read(State.realm);
    public string RealmName() {
      if(Realm.IsZero)return "Mundo de origen";
      string[] names={"Archipiélago de cristal","Humedal suspendido","Cuenca de ceniza","Cinturón de auroras"};
      return names[(int)((Realm-1)%4)]+" · Mundo "+(Realm+1).ToString(CultureInfo.InvariantCulture);
    }
    public int PortalDimension=>4+(int)(Realm%3);
    public bool CanAdvanceRealm => Local(false).ending>0;
    public string CrossRealm(int step,out bool moved) {
      moved=false;
      if(step!=1&&step!=-1)return "Ese salto no está disponible.";
      if(step>0&&!CanAdvanceRealm)return "Resuelve la señal de este pueblo para abrir el siguiente mundo.";
      if(step<0&&Realm.IsZero)return "Este es tu mundo de origen.";
      var next=Realm+step;
      State.realm=next.IsZero?null:next.ToString(CultureInfo.InvariantCulture);
      Advance(55);moved=true;return "Cruzaste a "+RealmName()+". Las pistas de cada mundo se guardan por separado.";
    }
    public Phase TimePhase => State.minutes%1440<360?Phase.Noche:State.minutes%1440<480?Phase.Alba:
              State.minutes%1440<1080?Phase.Dia:State.minutes%1440<1200?Phase.Ocaso:Phase.Noche;

    public World(Save value=null) {
      State=value??new Save();
      if(State.version!=1 || State.credits<0 || State.credits>9999 || State.fragments<0 || State.fragments>50000 ||
          State.minutes<0 || State.minutes>1000000000 || State.records==null || State.records.Count>50000)
        throw new ArgumentException("Partida no válida");
      _=State.current.X;_=State.current.Z;
      if(Realm.Sign<0)throw new ArgumentException("Mundo inválido.");
      var unique=new HashSet<string>();
      foreach(var r in State.records)
        if(r==null || string.IsNullOrEmpty(r.sector) || !unique.Add(r.sector) || r.trust < -8 ||
          r.trust>8 || r.helpMask<0 || r.helpMask>7 || r.clueMask<0 || r.clueMask>7 || r.ending<0 ||
          r.ending>2 || r.contract<0 || r.contract>2 || (r.ending>0&&!r.vault))
          throw new ArgumentException("Memoria de partida no válida");
    }
    public uint Sample(Sector s,int index) {
      unchecked {
        uint n=Mix((uint)State.seed ^ (Axis(s.X)*0x9e3779b9u));
        n=Mix(n ^ (Axis(s.Z)*0x85ebca6bu));
        if(!Realm.IsZero)n=Mix(n ^ Axis(Realm) ^ 0xa3ad903du);
        return Mix(n ^ ((uint)index*0xc2b2ae35u));
      }
    }
    static uint Axis(BigInteger n) {
      unchecked {
        if(n>=int.MinValue&&n<=int.MaxValue)return (uint)(int)n;
        uint h=2166136261u;
        foreach(var b in n.ToByteArray())h=(h^b)*16777619u;
        return Mix(h);
      }
    }
    static uint Mix(uint n) {
      unchecked { n^=n>>16;n*=0x7feb352du;n^=n>>15;n*=0x846ca68bu;n^=n>>16;return n; }
    }
    public Town Describe(Sector s) => new Town {
      sector=s,name=Prefix[Sample(s,1)%10]+" "+Suffix[Sample(s,2)%10],climate=Realm.IsZero?(District)(Sample(s,3)%4):(District)(4+(int)((Realm-1)%4)),
      glyph=(int)(Sample(s,4)%4),fare=2+(int)(Sample(s,5)%4),frequency=(Realm.IsZero?15:10+5*(int)(Realm%4))+5*(int)(Sample(s,6)%5)
    };
    public Record Local(bool create=true) {
      string k=Realm.IsZero?State.current.Key:State.realm+"@"+State.current.Key;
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
