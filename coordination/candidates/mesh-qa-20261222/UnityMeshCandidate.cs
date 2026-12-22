// Unity 6, JsonUtility, sin Editor, sin paquetes, sin modificar escenas.
// Contrato JSON canónico export_unity_mesh.py: vertices, triangles,
// original_index, colors opcional al final. Coordenadas <= 1e6 unidades.
// Se exige esquema exacto antes de JsonUtility para no ocultar campos faltantes.
// No se crean materiales, GameObjects, colliders ni activos.
using System;
using System.IO;
using System.Text;
using System.Globalization;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

public static class UnityMeshCandidate
{
    [Serializable] public struct Vertex { public float x,y,z; }
    [Serializable] public struct RGBA { public int r,g,b,a; }
    [Serializable] public sealed class Payload {
        public Vertex[] vertices;
        public int[] triangles;
        public int[] original_index;
        public RGBA[] colors;
    }
    [Serializable] sealed class Mapping { public int[] original_index; }
    public sealed class Result {
        public readonly Mesh mesh;
        public readonly int[] original_index;
        internal Result(Mesh m,int[] ids){mesh=m;original_index=ids;}
    }
    const double MinArea=1e-10, MaxCoord=1e6;
    const long MaxBytes=256L*1024*1024;
    static void Need(bool b,string s){if(!b)throw new InvalidDataException(s);}
    static bool Finite(float x){return !float.IsNaN(x)&&!float.IsInfinity(x);}
    static string LocalJson(string path) {
        Need(!string.IsNullOrWhiteSpace(path) && Path.IsPathRooted(path),"Ruta local absoluta requerida");
        Need(!path.StartsWith("//",StringComparison.Ordinal)&&!path.StartsWith(@"\\",StringComparison.Ordinal),"Ruta red no permitida");
        string p=Path.GetFullPath(path);
        Need(string.Equals(Path.GetExtension(p),".json",StringComparison.OrdinalIgnoreCase),"Se requiere .json");
        return p;
    }
    // Analizador de sintaxis limitado deliberadamente a este contrato, sin
    // aceptar claves duplicadas, desconocidas, faltantes ni conversiones de tipos.
    sealed class Schema {
        readonly string s; int i;
        public Schema(string json){s=json;}
        void Ws(){while(i<s.Length&&(s[i]==' '||s[i]=='\t'||s[i]=='\n'||s[i]=='\r'))i++;}
        bool Take(char c){Ws();if(i<s.Length&&s[i]==c){i++;return true;}return false;}
        void Expect(char c){Need(Take(c),"JSON esperado "+c+" en "+i);}
        void Key(string k){
            Ws();string token="\""+k+"\"";
            Need(i+token.Length<=s.Length&&string.CompareOrdinal(s,i,token,0,token.Length)==0,"Campo esperado: "+k);
            i+=token.Length;Expect(':');
        }
        static bool Digit(char c){return c>='0'&&c<='9';}
        void Digits(){int start=i;while(i<s.Length&&Digit(s[i]))i++;Need(i>start,"Número inválido");}
        string Number(bool integer){
            Ws();int start=i;
            if(i<s.Length&&s[i]=='-')i++;
            Need(i<s.Length&&Digit(s[i]),"Número esperado");
            if(s[i]=='0')i++;else Digits();
            if(!integer && i<s.Length && s[i]=='.'){i++;Digits();}
            if(!integer && i<s.Length && (s[i]=='e'||s[i]=='E')){
                i++;if(i<s.Length&&(s[i]=='+'||s[i]=='-'))i++;Digits();
            }
            return s.Substring(start,i-start);
        }
        void Coord(){
            double d;Need(double.TryParse(Number(false),NumberStyles.Float,CultureInfo.InvariantCulture,out d)
                &&!double.IsNaN(d)&&!double.IsInfinity(d)&&Math.Abs(d)<=MaxCoord,"Coordenada inválida");
        }
        void Int(int max){
            int n;Need(int.TryParse(Number(true),NumberStyles.AllowLeadingSign,CultureInfo.InvariantCulture,out n)
                && n>=0&&n<=max,"Entero fuera de rango");
        }
        void Array(Action element){
            Expect('[');if(Take(']'))return;
            do{element();}while(Take(','));Expect(']');
        }
        public bool Validate(){
            Expect('{');Key("vertices");Array(()=>{
                Expect('{');Key("x");Coord();Expect(',');Key("y");Coord();Expect(',');Key("z");Coord();Expect('}');
            });
            Expect(',');Key("triangles");Array(()=>Int(int.MaxValue));
            Expect(',');Key("original_index");Array(()=>Int(int.MaxValue));
            bool color=Take(',');
            if(color){Key("colors");Array(()=>{
                Expect('{');Key("r");Int(255);Expect(',');Key("g");Int(255);
                Expect(',');Key("b");Int(255);Expect(',');Key("a");Int(255);Expect('}');
            });}
            Expect('}');Ws();Need(i==s.Length,"Datos adicionales tras JSON");return color;
        }
    }
    static double Area(Vector3 a,Vector3 b,Vector3 c){
        double ux=(double)b.x-a.x,uy=(double)b.y-a.y,uz=(double)b.z-a.z;
        double vx=(double)c.x-a.x,vy=(double)c.y-a.y,vz=(double)c.z-a.z;
        double x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
        return .5*Math.Sqrt(x*x+y*y+z*z);
    }
    public static Result Load(string sourcePath,string mappingPath=null){
        string source=LocalJson(sourcePath);
        string mapping=mappingPath==null?null:LocalJson(mappingPath);
        Need(mapping==null||!string.Equals(source,mapping,StringComparison.OrdinalIgnoreCase),"Mapeo no puede ser fuente");
        string json;
        using(var f=new FileStream(source,FileMode.Open,FileAccess.Read,FileShare.Read)){
            Need(f.Length>0&&f.Length<=MaxBytes,"JSON vacío o supera 256 MiB");
            using(var r=new StreamReader(f,new UTF8Encoding(false,true),false))json=r.ReadToEnd();
        }
        bool color=new Schema(json).Validate();
        Payload d=JsonUtility.FromJson<Payload>(json);
        Need(d!=null&&d.vertices!=null&&d.vertices.Length>=3&&d.triangles!=null
             &&d.triangles.Length>=3&&d.triangles.Length%3==0&&d.original_index!=null,"Cardinalidad inválida");
        int n=d.vertices.Length;
        Need(d.original_index.Length==n,"Mapeo incompleto");
        Need(!color||(d.colors!=null&&d.colors.Length==n),"Colores incompletos");
        var seen=new HashSet<int>(); var v=new Vector3[n];
        Color32[] colors=color?new Color32[n]:null;
        for(int i=0;i<n;i++){
            Vertex q=d.vertices[i];
            Need(Finite(q.x)&&Finite(q.y)&&Finite(q.z)&&Math.Abs(q.x)<=MaxCoord&&Math.Abs(q.y)<=MaxCoord&&Math.Abs(q.z)<=MaxCoord,"XYZ inválido");
            Need(d.original_index[i]>=0&&seen.Add(d.original_index[i]),"Mapeo negativo o duplicado");
            v[i]=new Vector3(q.x,q.y,q.z);
            if(color){
                RGBA p=d.colors[i]; Need(p.r>=0&&p.r<=255&&p.g>=0&&p.g<=255&&p.b>=0&&p.b<=255&&p.a>=0&&p.a<=255,"RGBA inválido");
                colors[i]=new Color32((byte)p.r,(byte)p.g,(byte)p.b,(byte)p.a);
            }
        }
        for(int i=0;i<d.triangles.Length;i+=3){
            int a=d.triangles[i],b=d.triangles[i+1],c=d.triangles[i+2];
            Need(a>=0&&a<n&&b>=0&&b<n&&c>=0&&c<n&&a!=b&&b!=c&&a!=c,"Índices de triángulo inválidos");
            Need(Area(v[a],v[b],v[c])>MinArea,"Triángulo degenerado");
        }
        Need(n<=65535||SystemInfo.supports32bitsIndexBuffer,"GPU no admite índices de 32 bits");
        Mesh mesh=null;
        try{
            mesh=new Mesh{ name="IA32_Mesh_Candidato",indexFormat=n>65535?IndexFormat.UInt32:IndexFormat.UInt16 };
            mesh.vertices=v;mesh.triangles=d.triangles;
            if(colors!=null)mesh.colors32=colors;
            mesh.RecalculateNormals();mesh.RecalculateBounds();
            foreach(Vector3 q in mesh.normals)Need(Finite(q.x)&&Finite(q.y)&&Finite(q.z),"Normal no finita");
            Vector3 size=mesh.bounds.size;Need(Finite(size.x)&&Finite(size.y)&&Finite(size.z),"Bounds inválidos");
            int[] ids=(int[])d.original_index.Clone();
            if(mapping!=null){
                using(var f=new FileStream(mapping,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                using(var writer=new StreamWriter(f,new UTF8Encoding(false)))writer.Write(JsonUtility.ToJson(new Mapping{original_index=ids}));
            }
            return new Result(mesh,ids);
        }catch{
            if(mesh!=null){if(Application.isPlaying)UnityEngine.Object.Destroy(mesh);else UnityEngine.Object.DestroyImmediate(mesh);}
            throw;
        }
    }
}
