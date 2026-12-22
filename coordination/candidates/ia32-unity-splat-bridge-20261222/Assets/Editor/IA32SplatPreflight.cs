// Original isolated preflight; no dependencies, no renderer, no automatic import.
// Unity Editor only. Place under Assets/Editor in a disposable Unity project.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using UnityEditor;
using UnityEngine;

public static class IA32SplatPreflight
{
    const int MaxCount = 262144, MaxHeader = 16384, MaxBytes = MaxHeader + MaxCount * 62 * 4;
    static readonly string[] Required = {"x","y","z","f_dc_0","f_dc_1","f_dc_2","opacity","scale_0","scale_1","scale_2","rot_0","rot_1","rot_2","rot_3"};
    static readonly string[] Normals = {"nx","ny","nz"};
    static readonly string[] Extras = Enumerable.Range(0,45).Select(i=>"f_rest_"+i).ToArray();
    static readonly HashSet<string> Known = new HashSet<string>(Required.Concat(Normals).Concat(Extras));
    static void Require(bool ok,string error) { if (!ok) throw new InvalidDataException(error); }

    [MenuItem("IA32/Splats/Validate local PLY (read only)")]
    static void ValidateMenu()
    {
        string file = EditorUtility.OpenFilePanel("Select fixture or known 3DGS PLY", "", "ply");
        if (string.IsNullOrEmpty(file)) return;
        try
        {
            Debug.Log(Validate(file));
        }
        catch (Exception ex) { Debug.LogError("IA32 PLY rejected: "+ex.Message); }
    }

    public static string Validate(string file)
    {
        Require(BitConverter.IsLittleEndian,"host little-endian required");
        using (var fs = new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read))
        {
            Require(fs.Length>0 && fs.Length<=MaxBytes,"file size");
            byte[] bytes = new byte[(int)fs.Length];
            int consumed=0;
            while (consumed<bytes.Length) { int n=fs.Read(bytes,consumed,bytes.Length-consumed); Require(n>0,"truncated read"); consumed+=n; }
            Require(fs.ReadByte()==-1,"grown file");
            byte[] marker=Encoding.ASCII.GetBytes("\nend_header\n");
            int end=-1;
            for(int i=0;i+marker.Length<=Math.Min(MaxHeader,bytes.Length);i++)
            {
                bool match=true;
                for(int j=0;j<marker.Length;j++) if(bytes[i+j]!=marker[j]){match=false;break;}
                if(match){end=i;break;}
            }
            Require(end>=0,"header too long or missing LF end_header");
            for(int i=0;i<end;i++)Require(bytes[i]<128,"ASCII header");
            string[] lines=Encoding.ASCII.GetString(bytes,0,end).Split('\n');
            Require(lines.Length>=2 && lines[0]=="ply" && lines[1]=="format binary_little_endian 1.0","encoding");
            var props=new List<string>();
            int count=-1;
            for(int i=2;i<lines.Length;i++)
            {
                string[] t=lines[i].Split((char[])null,StringSplitOptions.RemoveEmptyEntries);
                Require(t.Length>0,"blank header");
                if(t[0]=="comment"||t[0]=="obj_info")continue;
                if(t[0]=="element")
                {
                    Require(count==-1&&t.Length==3&&t[1]=="vertex", "only vertex element");
                    Require(t[2].All(c=>c>='0'&&c<='9') && int.TryParse(t[2],NumberStyles.None,CultureInfo.InvariantCulture,out count),"vertex count syntax");
                    Require(count>=1&&count<=MaxCount,"vertex count");
                }
                else if(t[0]=="property")
                {
                    Require(count>0&&t.Length==3&&(t[1]=="float"||t[1]=="float32")&&Known.Contains(t[2])&&!props.Contains(t[2]),"property");
                    props.Add(t[2]);
                }
                else throw new InvalidDataException("unsupported header line");
            }
            Require(count>0&&Required.All(props.Contains),"required attributes");
            Require(!Normals.Any(props.Contains)||Normals.All(props.Contains),"partial normals");
            int sh=props.Count(p=>p.StartsWith("f_rest_",StringComparison.Ordinal));
            Require((sh==0||sh==9||sh==24||sh==45)&&Extras.Take(sh).All(props.Contains),"SH degree");
            int payload=end+marker.Length;
            Require(bytes.Length-payload==(long)count*props.Count*4,"payload size");
            int[] ix=Required.Select(props.IndexOf).ToArray();
            int[] exix=Extras.Take(sh).Select(props.IndexOf).ToArray();
            int stride=props.Count*4;
            var mins=new Vector3(float.PositiveInfinity,float.PositiveInfinity,float.PositiveInfinity);
            var maxs=new Vector3(float.NegativeInfinity,float.NegativeInfinity,float.NegativeInfinity);
            for(int i=0;i<count;i++)
            {
                int at=payload+i*stride;
                for(int p=0;p<props.Count;p++)
                {
                    float v=BitConverter.ToSingle(bytes,at+4*p);
                    Require(!float.IsNaN(v)&&!float.IsInfinity(v),"nonfinite");
                }
                float V(int p)=>BitConverter.ToSingle(bytes,at+4*ix[p]);
                var xyz=new Vector3(V(0),V(1),V(2));
                Require(Math.Abs(xyz.x)<=10000&&Math.Abs(xyz.y)<=10000&&Math.Abs(xyz.z)<=10000,"position");
                mins=Vector3.Min(mins,xyz); maxs=Vector3.Max(maxs,xyz);
                for(int k=3;k<6;k++)Require(Math.Abs(V(k))<=32,"SH DC");
                foreach(int k in exix)Require(Math.Abs(BitConverter.ToSingle(bytes,at+4*k))<=32,"SH extra");
                Require(Math.Abs(V(6))<=30,"opacity logit");
                for(int k=7;k<10;k++)Require(V(k)>=-20&&V(k)<=10,"log scale");
                double norm=Math.Sqrt((double)V(10)*V(10)+(double)V(11)*V(11)+(double)V(12)*V(12)+(double)V(13)*V(13));
                Require(norm>=0.99&&norm<=1.01,"unit quaternion");
            }
            string sha;
            using(var hash=SHA256.Create())sha=BitConverter.ToString(hash.ComputeHash(bytes)).Replace("-","").ToLowerInvariant();
            return "IA32 preflight PASS; gaussian splats="+count+"; triangles=0; bytes="+bytes.Length+"; SHA256="+sha+"; bounds="+mins+".."+maxs+"; producer log/opacity/rotation convention must be verified. No renderer/import performed.";
        }
    }
}
