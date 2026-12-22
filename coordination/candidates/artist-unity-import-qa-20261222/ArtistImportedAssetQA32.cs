// Unity Editor-only: audits an existing, selected model asset by pinned file hash.
// Read-only inspection of imported objects; no AssetDatabase import/save, no scene insertion,
// no package install or importer setting changes. Only writes a new JSON evidence file.
#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;

namespace Motor32.EditorTools
{
    public static class ArtistImportedAssetQA32
    {
        sealed class Pin
        {
            public readonly string name, sha;
            public readonly int meshes, triangles, cameras;
            public readonly bool normalMaps;
            public readonly float verticalFov;
            public Pin(string n,string s,int m,int t,int c,bool maps,float fov=0)
            { name=n;sha=s;meshes=m;triangles=t;cameras=c;normalMaps=maps;verticalFov=fov; }
        }
        static readonly Pin[] pins={
            new Pin("lafnn-batched.glb","67582e5b2981c43bfcdd07321f7c6fd22482a13e95353e2d5f53b5bf6e814bca",31,29916,1,false,32.268804f),
            new Pin("lafnn-interior-unity.glb","265b6a637e7a6c34edcc3be79fd12bed48bc52d51761867bd666b6fcfdbdb7b4",245,29916,1,false,32.268804f),
            new Pin("lafnn-interior-unity.fbx","79e28f4c8c092dc02092defa6371f731d009f487b36108134bf274d1814d58a5",245,29916,1,false,32.268804f),
            new Pin("lafnn-espejo-unity.glb","28e5e52511369b81c1ad4ccda0a4e3e4b9e06bc74f830d92c508ef96fb90322e",5,1708,0,false),
            new Pin("lafnn-espejo-unity.fbx","44a434c1055ba7272f931bb8cc5cd7ccbbf4865cfa2f04e03d67e3bb607f133a",5,1708,0,false),
            new Pin("signal27-calle-noche-triangulated.glb","e949098103b879f8624894ff308ea54c77c915d124257a132c2d2cfc0345b098",16,5908,0,true),
            new Pin("signal27-calle-noche.fbx","1bae7bb92421de37fd893edb57e6d7ea7952c3d6deba17bf51d6a5bb3c4fb181",16,5908,0,true),
        };
        static readonly string[] normalSlots={"_BumpMap","_NormalMap","_normalTexture","normalTexture"};
        static readonly string[] authoredRoadNormals={"originalperiodicwetasphalt","originalperiodicconcretepavement"};
        [Serializable] sealed class CameraReport
        {
            public string name; public Vector3 position,forward;
            public float fieldOfView,focalLength,aspect;
            public bool physical,orthographic;
        }
        [Serializable] sealed class Report
        {
            public string schema="motor32-artist-import-qa-v1",utc,assetPath,sha256,unityVersion,pipeline;
            public bool sourceHashMatches,imported,pass;
            public int sourceExpectedMeshes,observedMeshes,expectedTriangles,triangles,expectedCameras;
            public int materialSlots,nonNullMaterials,normalsPresent,normalsReadTested,tangentsReadTested;
            public CameraReport[] cameras;
            public string[] materialNames,issues,warnings;
            public string scope="Structural import QA only. No rendering, FPS, image fidelity, Unity shader equivalence or live mirror reflection verified.";
        }
        static bool Finite(float v)=>!float.IsNaN(v)&&!float.IsInfinity(v);
        static bool Finite(Vector3 v)=>Finite(v.x)&&Finite(v.y)&&Finite(v.z);
        static bool ValidNormal(Vector3 n)=>Finite(n)&&Mathf.Abs(n.magnitude-1f)<=.03f;
        static bool ValidTangent(Vector4 t)=>ValidNormal(new Vector3(t.x,t.y,t.z))&&Finite(t.w)&&Mathf.Abs(Mathf.Abs(t.w)-1f)<=.03f;
        static string NormalizedName(string s)=>new string(s.ToLowerInvariant().Where(char.IsLetterOrDigit).ToArray());
        static string Hash(string path)
        {
            using(var stream=File.OpenRead(path))
            using(var sha=SHA256.Create())
            {
                if(stream.Length<1||stream.Length>8*1024*1024)throw new InvalidDataException("Unexpected source size");
                return BitConverter.ToString(sha.ComputeHash(stream)).Replace("-","").ToLowerInvariant();
            }
        }
        static Report Inspect(string assetPath)
        {
            var r=new Report{utc=DateTime.UtcNow.ToString("o"),assetPath=assetPath,unityVersion=Application.unityVersion,
                pipeline=GraphicsSettings.currentRenderPipeline==null?"Built-in":GraphicsSettings.currentRenderPipeline.GetType().Name};
            var issues=new List<string>();var warnings=new List<string>();var names=new HashSet<string>(StringComparer.Ordinal);
            var cams=new List<CameraReport>();var checkedRoad=new HashSet<string>(StringComparer.Ordinal);
            var pin=pins.FirstOrDefault(p=>p.name==Path.GetFileName(assetPath));
            if(pin==null){issues.Add("Unsupported file; use an exact reviewed candidate.");return Finish(r,issues,warnings,names,cams);}
            r.sourceExpectedMeshes=pin.meshes;r.expectedTriangles=pin.triangles;r.expectedCameras=pin.cameras;
            try
            {
                // Only an existing Assets-relative path is accepted. Reject Packages/network paths.
                if(!assetPath.StartsWith("Assets/",StringComparison.Ordinal))throw new InvalidDataException("Select a model under Assets");
                string project=Path.GetFullPath(Path.Combine(Application.dataPath,".."));
                string exact=Path.GetFullPath(Path.Combine(project,assetPath));
                string assetRoot=Path.GetFullPath(Application.dataPath)+Path.DirectorySeparatorChar;
                if(!exact.StartsWith(assetRoot,StringComparison.Ordinal))throw new InvalidDataException("Asset outside Assets");
                r.sha256=Hash(exact);r.sourceHashMatches=r.sha256==pin.sha;
                if(!r.sourceHashMatches)throw new InvalidDataException("SHA256 mismatch; no model read");
                var root=AssetDatabase.LoadAssetAtPath<GameObject>(assetPath);
                if(root==null)throw new InvalidDataException("No imported model GameObject (GLB importer may be absent); no package installed");
                r.imported=true;
                foreach(var f in root.GetComponentsInChildren<MeshFilter>(true))
                {
                    var mesh=f.sharedMesh;var renderer=f.GetComponent<MeshRenderer>();
                    if(mesh==null){issues.Add("Missing sharedMesh: "+f.name);continue;}
                    r.observedMeshes++;
                    if(mesh.vertexCount<3||mesh.vertexCount>1000000)throw new InvalidDataException("Mesh vertex count out of bounds");
                    for(int s=0;s<mesh.subMeshCount;s++)
                    {
                        if(mesh.GetTopology(s)!=MeshTopology.Triangles){issues.Add("Non-triangle submesh: "+f.name);continue;}
                        long count=mesh.GetIndexCount(s);
                        if(count==0||count%3!=0)issues.Add("Invalid index count: "+f.name);
                        r.triangles=checked(r.triangles+checked((int)(count/3)));
                    }
                    if(!Finite(mesh.bounds.center)||!Finite(mesh.bounds.extents))issues.Add("Invalid mesh bounds: "+f.name);
                    bool hasNormals=mesh.HasVertexAttribute(VertexAttribute.Normal);
                    if(hasNormals)r.normalsPresent++;else issues.Add("Normal channel absent: "+f.name);
                    var materials=renderer!=null?renderer.sharedMaterials:Array.Empty<Material>();
                    if(materials.Length!=mesh.subMeshCount)issues.Add("Material slots differ from submeshes: "+f.name);
                    bool needsTangent=false;
                    foreach(var mat in materials)
                    {
                        r.materialSlots++;
                        if(mat==null){issues.Add("Null material: "+f.name);continue;}
                        r.nonNullMaterials++;names.Add(mat.name);
                        if(mat.shader==null||!mat.shader.isSupported||mat.shader.name=="Hidden/InternalErrorShader")
                            issues.Add("Missing or unsupported shader: "+mat.name);
                        bool bound=normalSlots.Any(p=>mat.HasProperty(p)&&mat.GetTexture(p)!=null);
                        string mn=NormalizedName(mat.name);
                        foreach(string expected in authoredRoadNormals)
                            if(pin.normalMaps&&mn==expected)
                            {
                                if(!bound)issues.Add("Authored road normal map not bound: "+mat.name);
                                else checkedRoad.Add(expected);
                                needsTangent=true;
                            }
                        needsTangent|=bound;
                    }
                    if(needsTangent&&!mesh.HasVertexAttribute(VertexAttribute.Tangent))issues.Add("Tangent channel absent for mapped mesh: "+f.name);
                    if(needsTangent&&!mesh.HasVertexAttribute(VertexAttribute.TexCoord0))issues.Add("UV0 channel absent for mapped mesh: "+f.name);
                    // Do not enable Read/Write importer option as part of QA.
                    if(!mesh.isReadable){issues.Add("Numeric channels not readable; inspect importer copy manually: "+f.name);continue;}
                    Vector3[] normals=mesh.normals;
                    if(normals.Length!=mesh.vertexCount||!normals.All(ValidNormal))issues.Add("Invalid imported normals: "+f.name);
                    else r.normalsReadTested++;
                    if(needsTangent)
                    {
                        Vector4[] tangents=mesh.tangents;
                        Vector2[] uv=mesh.uv;
                        if(tangents.Length!=mesh.vertexCount||!tangents.All(ValidTangent)||uv.Length!=mesh.vertexCount||!uv.All(v=>Finite(v.x)&&Finite(v.y)))
                            issues.Add("Invalid imported tangents or UVs: "+f.name);
                        else r.tangentsReadTested++;
                    }
                }
                if(root.GetComponentsInChildren<SkinnedMeshRenderer>(true).Length!=0)issues.Add("Unexpected skinned mesh; static candidate only");
                foreach(var c in root.GetComponentsInChildren<Camera>(true))
                {
                    var v=new CameraReport{name=c.name,position=c.transform.position,forward=c.transform.forward,fieldOfView=c.fieldOfView,
                        focalLength=c.focalLength,aspect=c.aspect,physical=c.usePhysicalProperties,orthographic=c.orthographic};
                    cams.Add(v);
                    if(!Finite(v.position)||!ValidNormal(v.forward)||v.orthographic||!Finite(v.fieldOfView)||
                        Mathf.Abs(v.fieldOfView-pin.verticalFov)>.5f)issues.Add("Camera projection differs or invalid: "+c.name);
                }
                if(r.observedMeshes<1||r.triangles!=pin.triangles)issues.Add("Imported triangle count differs from pinned export");
                if(r.observedMeshes!=pin.meshes)warnings.Add("Mesh object count differs; importer can merge or split meshes; review grouping");
                if(cams.Count!=pin.cameras)issues.Add("Imported camera count differs from pinned export");
                if(pin.normalMaps&&checkedRoad.Count!=authoredRoadNormals.Length)
                    issues.Add("Not all two authored road normal materials found and bound; check importer remapping");
                // Source is pinned and opened read-only; rehash to reveal concurrent edits from other tools.
                if(Hash(exact)!=pin.sha)issues.Add("Source changed during audit");
            }
            catch(Exception e){issues.Add("Audit stopped: "+e.GetType().Name+": "+e.Message);}
            return Finish(r,issues,warnings,names,cams);
        }
        static Report Finish(Report r,List<string> issues,List<string> warnings,HashSet<string> names,List<CameraReport> cams)
        {
            r.issues=issues.ToArray();r.warnings=warnings.ToArray();r.materialNames=names.OrderBy(n=>n,StringComparer.Ordinal).ToArray();
            r.cameras=cams.ToArray();r.pass=r.sourceHashMatches&&r.imported&&issues.Count==0;return r;
        }
        [MenuItem("Tools/Motor32/QA/Audit selected artist model (read only)")]
        static void AuditSelected()
        {
            // Explicit one-asset selection avoids touching scenes and reimports.
            string path=AssetDatabase.GetAssetPath(Selection.activeObject);
            if(string.IsNullOrEmpty(path)){Debug.LogError("Motor32: select one project model first.");return;}
            var report=Inspect(path);string json=JsonUtility.ToJson(report,true);
            // Evidence can be saved outside the imported source. Never overwrite files.
            string outPath=EditorUtility.SaveFilePanel("Motor32 QA evidence (new JSON)","","artist-import-qa-"+DateTime.UtcNow.ToString("yyyyMMdd-HHmmss"),"json");
            if(!string.IsNullOrEmpty(outPath))
            {
                try
                {
                    if(!string.Equals(Path.GetExtension(outPath),".json",StringComparison.OrdinalIgnoreCase))throw new IOException("Evidence must end in .json");
                    string full=Path.GetFullPath(outPath), assets=Path.GetFullPath(Application.dataPath)+Path.DirectorySeparatorChar;
                    if(full.StartsWith(assets,StringComparison.Ordinal))throw new IOException("Save evidence outside Assets to avoid reimport");
                    using(var stream=new FileStream(full,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                    using(var writer=new StreamWriter(stream,new UTF8Encoding(false)))writer.WriteLine(json);
                }
                catch(Exception e){Debug.LogError("Evidence not saved: "+e.Message);}
            }
            if(report.pass)Debug.Log(json);else Debug.LogError(json);
        }
    }
}
#endif
