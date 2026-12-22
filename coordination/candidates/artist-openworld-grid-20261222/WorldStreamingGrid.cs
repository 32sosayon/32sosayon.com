using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.Linq;

namespace Motor32 {
public struct Cell : IEquatable<Cell>, IComparable<Cell> {
    public readonly int X,Z;
    public Cell(int x,int z){X=x;Z=z;}
    public bool Equals(Cell c){return X==c.X && Z==c.Z;}
    public override bool Equals(object o){return o is Cell && Equals((Cell)o);}
    public override int GetHashCode(){unchecked{return (X*397)^Z;}}
    public int CompareTo(Cell c){int n=X.CompareTo(c.X);return n!=0?n:Z.CompareTo(c.Z);}
    public override string ToString(){return X+","+Z;}
}
public struct Point {
    public readonly double X,Z;
    public Point(double x,double z){X=x;Z=z;}
}
public struct TileBounds {
    public readonly double MinX,MinZ,MaxX,MaxZ;
    public TileBounds(double a,double b,double c,double d){MinX=a;MinZ=b;MaxX=c;MaxZ=d;}
}
public sealed class DistrictSpec {
    public readonly string Name,Style;
    public readonly Cell Center;
    public readonly ReadOnlyCollection<string> Ids;
    public DistrictSpec(string name,string style,Cell center,IEnumerable<string> ids){
        if(string.IsNullOrWhiteSpace(name)||string.IsNullOrWhiteSpace(style)||ids==null)throw new ArgumentException();
        Name=name;Style=style;Center=center;Ids=Array.AsReadOnly(ids.ToArray());
        if(Ids.Any(x=>string.IsNullOrWhiteSpace(x)))throw new ArgumentException();
    }
}
public sealed class MissionAnchor {
    public readonly string Id,DistrictName,Style;
    public readonly Cell Cell;
    public readonly Point Position;
    internal MissionAnchor(string id,DistrictSpec d,Cell cell,Point point){
        Id=id;DistrictName=d.Name;Style=d.Style;Cell=cell;Position=point;
    }
}
public enum Edge { West,East,South,North }
public sealed class WorldStreamingGrid {
    public const int TileMetres=96, HalfExtent=3000, MinCell=-32, MaxCell=31;
    public static readonly Cell LandmarkCell=new Cell(0,0);
    public static readonly Point LandmarkPosition=new Point(48,48);
    public const double InteractionMetres=3;
    public readonly string CityId;
    readonly ReadOnlyCollection<DistrictSpec> districts;
    readonly ReadOnlyCollection<MissionAnchor> anchors;
    readonly ReadOnlyDictionary<Cell,DistrictSpec> forcedStyles;
    static bool Finite(double n){return !double.IsNaN(n)&&!double.IsInfinity(n);}
    public static bool Contains(Point p){
        return Finite(p.X)&&Finite(p.Z)&&p.X>=-HalfExtent&&p.X<HalfExtent&&p.Z>=-HalfExtent&&p.Z<HalfExtent;
    }
    public static bool Contains(Cell c){return c.X>=MinCell&&c.X<=MaxCell&&c.Z>=MinCell&&c.Z<=MaxCell;}
    public static Cell CellAt(Point p){
        if(!Contains(p))throw new ArgumentOutOfRangeException(nameof(p));
        return new Cell((int)Math.Floor(p.X/TileMetres),(int)Math.Floor(p.Z/TileMetres));
    }
    public static TileBounds Clip(Cell c){
        if(!Contains(c))throw new ArgumentOutOfRangeException(nameof(c));
        return new TileBounds(Math.Max(-HalfExtent,c.X*TileMetres),Math.Max(-HalfExtent,c.Z*TileMetres),
            Math.Min(HalfExtent,(c.X+1)*TileMetres),Math.Min(HalfExtent,(c.Z+1)*TileMetres));
    }
    public static Point CenterOf(Cell c){var b=Clip(c);return new Point((b.MinX+b.MaxX)/2,(b.MinZ+b.MaxZ)/2);}
    static int Dist2(Cell a,Cell b){int x=a.X-b.X,z=a.Z-b.Z;return x*x+z*z;}
    static int Ring(Cell a,Cell b){return Math.Max(Math.Abs(a.X-b.X),Math.Abs(a.Z-b.Z));}
    static uint Hash(string input){
        // Stable on all runtimes: ordinal UTF-16 split into low/high bytes.
        unchecked{uint h=2166136261;foreach(char c in input){h=(h^(byte)c)*16777619;h=(h^(byte)(c>>8))*16777619;}return h;}
    }
    public WorldStreamingGrid(string cityId,IEnumerable<DistrictSpec> authored){
        if(string.IsNullOrWhiteSpace(cityId)||authored==null)throw new ArgumentException();
        CityId=cityId;
        var source=authored.ToArray();
        if(source.Length==0||source.Any(d=>d==null||!Contains(d.Center)))throw new ArgumentException("Missing or invalid district.");
        var ordered=source.OrderBy(d=>d.Name,StringComparer.Ordinal).ToArray();
        if(ordered.Select(d=>d.Name).Distinct(StringComparer.Ordinal).Count()!=ordered.Length
           ||ordered.Select(d=>d.Center).Distinct().Count()!=ordered.Length)
            throw new ArgumentException("Duplicate district.");
        districts=Array.AsReadOnly(ordered);
        var ids=new HashSet<string>(StringComparer.Ordinal);
        var used=new HashSet<Cell>{LandmarkCell};
        var map=new Dictionary<Cell,DistrictSpec>();
        var results=new List<MissionAnchor>();
        foreach(DistrictSpec d in ordered){
            var slots=new List<Cell>();
            for(int z=-3;z<=3;z++)for(int x=-3;x<=3;x++){
                Cell slot=new Cell(d.Center.X+x,d.Center.Z+z);
                if(x*x+z*z<=9&&Contains(slot)&&ReferenceEquals(NearestDistrict(slot),d))slots.Add(slot);
            }
            slots.Sort();
            foreach(string id in d.Ids.OrderBy(x=>x,StringComparer.Ordinal)){
                if(!ids.Add(id))throw new ArgumentException("Duplicate mission ID.");
                if(slots.Count==0)throw new ArgumentException("District has no eligible anchors.");
                int start=(int)(Hash(CityId+"\n"+d.Name+"\n"+id)%(uint)slots.Count);
                bool found=false;
                for(int j=0;j<slots.Count;j++){
                    Cell cell=slots[(start+j)%slots.Count];
                    if(!used.Add(cell))continue;
                    results.Add(new MissionAnchor(id,d,cell,CenterOf(cell)));map.Add(cell,d);found=true;break;
                }
                if(!found)throw new ArgumentException("District radius three is full.");
            }
        }
        anchors=results.AsReadOnly();forcedStyles=new ReadOnlyDictionary<Cell,DistrictSpec>(map);
    }
    public IReadOnlyList<MissionAnchor> Anchors { get{return anchors;} }
    DistrictSpec NearestDistrict(Cell c){
        DistrictSpec best=districts[0];int distance=Dist2(c,best.Center);
        foreach(DistrictSpec d in districts){int k=Dist2(c,d.Center);if(k<distance){best=d;distance=k;}}
        return best;
    }
    public DistrictSpec DistrictAt(Cell c){
        if(!Contains(c))throw new ArgumentOutOfRangeException(nameof(c));
        DistrictSpec fixedZone;
        return forcedStyles.TryGetValue(c,out fixedZone)?fixedZone:NearestDistrict(c);
    }
    public IReadOnlyList<Cell> Active(Point position,bool high,IEnumerable<Cell> previous=null){
        Cell at=CellAt(position);int radius=high?2:1,cap=high?36:12;
        var core=new List<Cell>();
        for(int z=-radius;z<=radius;z++)for(int x=-radius;x<=radius;x++){
            var c=new Cell(at.X+x,at.Z+z);if(Contains(c))core.Add(c);
        }
        var set=new HashSet<Cell>(core);
        var retained=(previous??Enumerable.Empty<Cell>()).Where(c=>Contains(c)&&!set.Contains(c)&&Ring(at,c)<=radius+1)
            .Distinct().OrderBy(c=>Dist2(at,c)).ThenBy(c=>c).Take(cap-core.Count);
        return core.OrderBy(c=>Dist2(at,c)).ThenBy(c=>c).Concat(retained).ToList().AsReadOnly();
    }
    public Point? RoadEndpoint(Cell c,Edge edge){
        TileBounds b=Clip(c);
        bool vertical;int x=c.X,z=c.Z;
        switch(edge){
            case Edge.West:vertical=true;if(x==MinCell)return null;break;
            case Edge.East:vertical=true;if(x==MaxCell)return null;x++;break;
            case Edge.South:vertical=false;if(z==MinCell)return null;break;
            case Edge.North:vertical=false;if(z==MaxCell)return null;z++;break;
            default:throw new ArgumentOutOfRangeException(nameof(edge));
        }
        string key=string.Format(System.Globalization.CultureInfo.InvariantCulture,"{0}:{1}:{2}:{3}",CityId,vertical?"v":"h",x,z);
        double t=.2+(Hash(key)%601)/1000.0;
        return vertical?new Point(x*TileMetres,b.MinZ+(b.MaxZ-b.MinZ)*t)
            :new Point(b.MinX+(b.MaxX-b.MinX)*t,z*TileMetres);
    }
    public static Point RelativeTo(Point global,Point origin){
        if(!Contains(global)||!Contains(origin))throw new ArgumentOutOfRangeException();
        return new Point(global.X-origin.X,global.Z-origin.Z);
    }
    public static bool NearLandmark(Point p){
        if(!Contains(p))return false;
        double x=p.X-LandmarkPosition.X,z=p.Z-LandmarkPosition.Z;
        return x*x+z*z<=InteractionMetres*InteractionMetres;
    }
}
public sealed class CityTransition {
    public WorldStreamingGrid Current {get;private set;}
    public WorldStreamingGrid Pending {get;private set;}
    readonly WorldStreamingGrid left,right;
    public CityTransition(WorldStreamingGrid a,WorldStreamingGrid b){
        if(a==null||b==null||a.CityId==b.CityId)throw new ArgumentException();
        left=a;right=b;Current=left;
    }
    public bool BeginAtLandmark(Point player,bool interacted){
        if(!interacted||Pending!=null||!WorldStreamingGrid.NearLandmark(player))return false;
        Pending=ReferenceEquals(Current,left)?right:left;return true;
    }
    public bool TryCommit(Point player,out Point destination){
        destination=default(Point);
        if(Pending==null)return false;
        if(!WorldStreamingGrid.NearLandmark(player)){Cancel();return false;}
        Current=Pending;Pending=null;
        destination=WorldStreamingGrid.LandmarkPosition;return true;
    }
    public void Cancel(){Pending=null;}
}
}
