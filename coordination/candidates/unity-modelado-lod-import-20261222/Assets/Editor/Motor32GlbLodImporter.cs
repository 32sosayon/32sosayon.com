#if UNITY_EDITOR
using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;

namespace Motor32.EditorTools
{
    // Deliberately parses only these known original artifacts, not arbitrary GLB.
    public static class Motor32GlbLodImporter
    {
        const int MaxBytes=2*1024*1024;
        const string ShaderName="Motor32/QA/VertexColorUnlit";
        static readonly string[] Files={"mesh.glb","lod-1200-compact.glb","lod-400-compact.glb"};
        static readonly string[] Pins={
            "8f58fbd0f295d595422382b222f3bf13dfac816717bdd5a2bbb42a393c019c0c",
            "b11379046940af7514ec4bf85e4a240afde46905bce8819df4f5d4656f61d253",
            "da855f702271bcd47d85b72f6352cc464f560f8a2ed2d261a907862eceaca277"
        };
        static readonly int[] Triangles={5408,1200,400};
        // Approximate measured bidirectional nearest sampled-point maxima,
        // GLB metres, no proof/certified bound or physical calibration.
        static readonly double[] SampleError={0,0.014645872628930516,0.028320807225022622};
        [Serializable] class Header{public string version;}
        [Serializable] class Node{public int mesh;}
        [Serializable] class BufferDef{public int byteLength;}
        [Serializable] class View{public int buffer,byteOffset,byteLength,byteStride;}
        [Serializable] class Acc{public int bufferView,byteOffset,count,componentType;public string type;public bool normalized;}
        [Serializable] class Attr{public int POSITION=-1,COLOR_0=-1;}
        [Serializable] class Primitive{public Attr attributes;public int indices=-1;public int mode=4;}
        [Serializable] class MeshDef{public Primitive[] primitives;}
        [Serializable] class GlbDef{public Header asset;public Node[] nodes;public BufferDef[] buffers;public View[] bufferViews;public Acc[] accessors;public MeshDef[] meshes;}
        [Serializable] class LodMeta{
            public string version="motor32-neural-lod-qa-v1";
            public string[] glbFiles,sha256;
            public int[] triangles;
            public double[] sampledMaxErrorGlbMeters;
            public float boundingRadius;
            public float[] screenRelativeHeight;
            public bool generatedNormals;
            public string limitations="Unlit vertex colors only; Z reflected and triangle winding reversed; no UV/textures/PBR, no physically calibrated scale. Sampled error estimates are not rigorous bounds.";
        }
        struct Data{public Vector3[] vertices;public Color[] colors;public int[] triangles;}
        struct Span{public int start,count,width;}
        static void Need(bool ok,string why){if(!ok)throw new InvalidDataException(why);}
        static uint U32(byte[] b,int at){return (uint)b[at]|((uint)b[at+1]<<8)|((uint)b[at+2]<<16)|((uint)b[at+3]<<24);}
        static bool Finite(float x){return !float.IsNaN(x)&&!float.IsInfinity(x);}
        static byte[] ReadExact(string file,string expected){
            byte[] raw;
            using(var s=File.OpenRead(file)){
                Need(s.Length>=28&&s.Length<=MaxBytes,"GLB size");
                raw=new byte[(int)s.Length];
                int got=0;while(got<raw.Length){int n=s.Read(raw,got,raw.Length-got);Need(n>0,"GLB changed while reading");got+=n;}
                Need(s.ReadByte()==-1,"GLB grew while reading");
            }
            using(var h=SHA256.Create()){
                string sha=BitConverter.ToString(h.ComputeHash(raw)).Replace("-","").ToLowerInvariant();
                Need(sha==expected,"SHA256 mismatch: "+Path.GetFileName(file));
            }
            return raw;
        }
        static Span Access(GlbDef g,int id,int bin,int count,int width,string type,int component){
            Need(id>=0&&id<g.accessors.Length,"accessor id");Acc a=g.accessors[id];
            Need(a!=null&&a.count==count&&a.count>0&&a.type==type&&a.componentType==component&&!a.normalized&&a.bufferView>=0&&a.bufferView<g.bufferViews.Length,"accessor format");
            View w=g.bufferViews[a.bufferView];int alignment=component==5123?2:4;
            Need(w!=null&&w.buffer==0&&w.byteStride==0&&w.byteOffset>=0&&w.byteLength>0&&w.byteOffset%4==0&&a.byteOffset>=0&&a.byteOffset%alignment==0,"view format");
            Need((long)w.byteOffset+w.byteLength<=g.buffers[0].byteLength&&
                 (long)a.byteOffset+(long)a.count*width<=w.byteLength,"accessor bounds");
            return new Span{start=bin+w.byteOffset+a.byteOffset,count=a.count,width=width};
        }
        static Data Parse(byte[] b,int lod){
            Need(BitConverter.IsLittleEndian,"little-endian Unity Editor required");
            Need(U32(b,0)==0x46546c67&&U32(b,4)==2&&U32(b,8)==b.Length,"GLB header");
            uint n=U32(b,12);
            Need(n>0&&n<=65536&&n%4==0&&U32(b,16)==0x4e4f534a&&28L+n<=b.Length,"GLB JSON bounds");
            int head=20+(int)n,bin=head+8;uint len=U32(b,head);
            Need(U32(b,head+4)==0x004e4942&&len%4==0&&bin+(long)len==b.Length,"GLB BIN");
            string json=new UTF8Encoding(false,true).GetString(b,20,(int)n);
            GlbDef g=JsonUtility.FromJson<GlbDef>(json);
            Need(g!=null&&g.asset!=null&&g.asset.version=="2.0"&&g.nodes!=null&&g.nodes.Length==1&&g.nodes[0]!=null&&g.nodes[0].mesh==0&&
                 g.meshes!=null&&g.meshes.Length==1&&g.meshes[0]!=null&&g.buffers!=null&&g.buffers.Length==1&&g.buffers[0]!=null&&
                 g.bufferViews!=null&&g.bufferViews.Length==3&&g.accessors!=null&&g.accessors.Length==3,"GLB schema");
            Need(g.buffers[0].byteLength>0&&g.buffers[0].byteLength<=len&&len-g.buffers[0].byteLength<=3,"GLB embedded buffer");
            Primitive[] pp=g.meshes[0].primitives;
            // mode is omitted in some known outputs, default triangles; explicit checked by identities.
            Need(pp!=null&&pp.Length==1&&pp[0]!=null&&pp[0].attributes!=null,"primitive");
            Primitive p=pp[0];
            Need((p.mode==0||p.mode==4)&&p.attributes.POSITION==0&&p.attributes.COLOR_0==1&&p.indices==2,"unsupported primitive");
            Need(g.accessors[0]!=null,"positions required");int nv=g.accessors[0].count;
            Need(nv>=3&&nv<=32768,"vertex budget");
            Span v=Access(g,0,bin,nv,12,"VEC3",5126),c=Access(g,1,bin,nv,12,"VEC3",5126);
            int stride=lod==0?4:2;
            Span f=Access(g,2,bin,Triangles[lod]*3,stride,"SCALAR",lod==0?5125:5123);
            var vertices=new Vector3[nv];var colors=new Color[nv];var faces=new int[f.count];
            for(int i=0;i<nv;i++){
                int k=v.start+i*12,j=c.start+i*12;
                float x=BitConverter.ToSingle(b,k),y=BitConverter.ToSingle(b,k+4),z=BitConverter.ToSingle(b,k+8);
                float r=BitConverter.ToSingle(b,j),g0=BitConverter.ToSingle(b,j+4),bl=BitConverter.ToSingle(b,j+8);
                Need(Finite(x)&&Finite(y)&&Finite(z)&&Math.Abs(x)<=10000&&Math.Abs(y)<=10000&&Math.Abs(z)<=10000,"position outside QA bounds");
                Need(Finite(r)&&Finite(g0)&&Finite(bl)&&r>=0&&r<=1&&g0>=0&&g0<=1&&bl>=0&&bl<=1,"invalid linear vertex color");
                vertices[i]=new Vector3(x,y,-z);
                colors[i]=new Color(r,g0,bl,1);
            }
            for(int i=0;i<f.count;i++){
                int k=f.start+i*stride;uint n0=stride==4?U32(b,k):(uint)(b[k]|(b[k+1]<<8));
                Need(n0<nv,"index out of range");faces[i]=(int)n0;
            }
            for(int i=0;i<faces.Length;i+=3){
                Need(faces[i]!=faces[i+1]&&faces[i]!=faces[i+2]&&faces[i+1]!=faces[i+2],"repeated triangle vertex");
                int swap=faces[i+1];faces[i+1]=faces[i+2];faces[i+2]=swap;
            }
            return new Data{vertices=vertices,colors=colors,triangles=faces};
        }
        [MenuItem("Tools/Motor32/QA/Import reviewed GLB LODs (new assets)")]
        static void Menu(){
            string dir=EditorUtility.OpenFolderPanel("Folder with mesh.glb and two reviewed compact LOD files","","");
            if(string.IsNullOrEmpty(dir))return;
            int option=EditorUtility.DisplayDialogComplex("Motor32 QA","Create new assets only. No current scene changes. Unlit preview does not need normals.","Import unlit","Cancel","Import + recalculate normals");
            if(option==1)return;
            try{Import(dir,option==2);}
            catch(Exception e){Debug.LogError("Motor32 GLB QA import stopped: "+e.Message);}
        }
        static void Import(string dir,bool normals){
            var data=new Data[3];for(int i=0;i<3;i++)data[i]=Parse(ReadExact(Path.Combine(dir,Files[i]),Pins[i]),i);
            var sh=Shader.Find(ShaderName);Need(sh!=null&&sh.isSupported,"QA vertex-color shader missing or unsupported; import the paired shader and recheck your pipeline");
            string folder=AssetDatabase.GenerateUniqueAssetPath("Assets/Motor32_NeuralLOD_QA");
            string folderName=Path.GetFileName(folder);
            Need(!AssetDatabase.IsValidFolder(folder),"will not overwrite");
            string guid=AssetDatabase.CreateFolder("Assets",folderName);
            Need(!string.IsNullOrEmpty(guid),"cannot create fresh QA folder");
            folder=AssetDatabase.GUIDToAssetPath(guid);
            GameObject root=null;
            Scene staging=default(Scene);
            try{
                var material=new Material(sh){name="Motor32_Neural_VertexColor"};
                AssetDatabase.CreateAsset(material,folder+"/VertexColor.asset");
                staging=EditorSceneManager.NewPreviewScene();
                root=EditorUtility.CreateGameObjectWithHideFlags("Motor32_Neural_LODs",HideFlags.HideAndDontSave);
                SceneManager.MoveGameObjectToScene(root,staging);
                var group=root.AddComponent<LODGroup>();var renderers=new Renderer[3];
                float radius=0;Vector3 center=Vector3.zero;
                for(int i=0;i<3;i++){
                    var mesh=new Mesh{name="LOD_"+Triangles[i],indexFormat=IndexFormat.UInt16};
                    mesh.vertices=data[i].vertices;mesh.colors=data[i].colors;mesh.triangles=data[i].triangles;
                    if(normals)mesh.RecalculateNormals();
                    mesh.RecalculateBounds();
                    if(i==0){center=mesh.bounds.center;radius=mesh.bounds.extents.magnitude;}
                    AssetDatabase.CreateAsset(mesh,folder+"/LOD_"+Triangles[i]+".asset");
                    var go=EditorUtility.CreateGameObjectWithHideFlags(mesh.name,HideFlags.HideAndDontSave);
                    SceneManager.MoveGameObjectToScene(go,staging);
                    go.transform.SetParent(root.transform,false);go.AddComponent<MeshFilter>().sharedMesh=mesh;
                    var rend=go.AddComponent<MeshRenderer>();rend.sharedMaterial=material;
                    rend.shadowCastingMode=ShadowCastingMode.Off;rend.receiveShadows=false;renderers[i]=rend;
                }
                Need(radius>0&&Finite(radius),"invalid radius");
                // Initial distance policy only translated to screen heights (vertical FOV 60°).
                float h0=Mathf.Clamp(2*radius/(2*10*Mathf.Tan(Mathf.PI/6)),.02f,.98f);
                float h1=Mathf.Clamp(2*radius/(2*20*Mathf.Tan(Mathf.PI/6)),.01f,h0-.003f);
                const float cull=.001f;
                group.localReferencePoint=center;group.size=2*radius;group.fadeMode=LODFadeMode.None;
                group.SetLODs(new[]{new LOD(h0,new Renderer[]{renderers[0]}),new LOD(h1,new Renderer[]{renderers[1]}),new LOD(cull,new Renderer[]{renderers[2]})});
                // Save into the fresh QA folder; don't attach the temporary object to the active scene.
                foreach(var t in root.GetComponentsInChildren<Transform>(true))t.gameObject.hideFlags=HideFlags.None;
                Need(PrefabUtility.SaveAsPrefabAsset(root,folder+"/Motor32_Neural_LODs.prefab")!=null,"prefab save failed");
                var metadata=new LodMeta{glbFiles=(string[])Files.Clone(),sha256=(string[])Pins.Clone(),triangles=(int[])Triangles.Clone(),sampledMaxErrorGlbMeters=(double[])SampleError.Clone(),boundingRadius=radius,screenRelativeHeight=new[]{h0,h1,cull},generatedNormals=normals};
                string metadataPath=folder+"/QAMetadata.json";
                using(var output=new StreamWriter(new FileStream(metadataPath,FileMode.CreateNew,FileAccess.Write),new UTF8Encoding(false)))
                    output.Write(JsonUtility.ToJson(metadata,true));
                AssetDatabase.ImportAsset(metadataPath);
                AssetDatabase.SaveAssets();
                Debug.Log("Motor32 LOD QA assets created in "+folder+" (no scene insertion).");
            }catch{AssetDatabase.DeleteAsset(folder);throw;}
            finally{if(root!=null)UnityEngine.Object.DestroyImmediate(root);if(staging.IsValid())EditorSceneManager.ClosePreviewScene(staging);}
        }
    }
}
#endif
