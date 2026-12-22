using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;

public sealed class Cristal32AB : EditorWindow {
 Camera cameraRef;
 Material original, candidato;
 ReflectionProbe probe;
 [MenuItem("Motor32/Cristal32/Prueba A-B")]
 static void Open(){GetWindow<Cristal32AB>("Cristal32 A-B");}
 void OnGUI(){
  EditorGUILayout.HelpBox("Abre una copia de escena; selecciona los objetos cristal en Hierarchy. No se guardan cambios.",MessageType.Info);
  cameraRef=(Camera)EditorGUILayout.ObjectField("Camara", cameraRef,typeof(Camera),true);
  original=(Material)EditorGUILayout.ObjectField("Material original",original,typeof(Material),false);
  candidato=(Material)EditorGUILayout.ObjectField("Cristal32 candidato",candidato,typeof(Material),false);
  probe=(ReflectionProbe)EditorGUILayout.ObjectField("Probe fijo",probe,typeof(ReflectionProbe),true);
  if(GUILayout.Button("Validar y capturar")){try{Run();}catch(Exception ex){Debug.LogException(ex);}}
 }
 static void Check(bool cond,string msg){if(!cond)throw new InvalidOperationException(msg);}
 void Run(){
  Check(!Application.isPlaying,"Ejecutar fuera de Play");
  Check(GraphicsSettings.currentRenderPipeline==null,"Solo Built-in");
  Check(SystemInfo.graphicsDeviceType!=GraphicsDeviceType.Null,"Sin dispositivo grafico");
  Check(cameraRef!=null && original!=null && candidato!=null && probe!=null,"Faltan referencias");
  Check(original!=candidato,"Material original y candidato iguales");
  Check(candidato.shader!=null && candidato.shader.name=="Motor32/Cristal32PBR" && candidato.shader.isSupported,"Shader candidato no disponible/soportado");
  Check(candidato.renderQueue<=2500 && candidato.GetTag("RenderType",false)=="Opaque","No opaco");
  Check(probe.mode!=ReflectionProbeMode.Realtime && probe.texture!=null,"El probe necesita cubemap estatico asignado/horneado");
  Check(candidato.HasProperty("_IOR") && candidato.HasProperty("_Roughness"),"Parametros faltantes");
  float ior=candidato.GetFloat("_IOR"), rough=candidato.GetFloat("_Roughness");
  Check(ior>=1.45f && ior<=1.6f && rough>=.05f && rough<=.8f,"Rangos PBR invalidos");
  var rs=Selection.gameObjects.SelectMany(g=>g.GetComponentsInChildren<Renderer>(false)).Distinct().Where(r=>r.enabled && r.sharedMaterials.Any(m=>m==original)).ToArray();
  Check(rs.Length>0,"Selecciona cristales con el material original");
  var saved=rs.Select(r=>r.sharedMaterials).ToArray();
  foreach(var r in rs){
   Check(r.reflectionProbeUsage!=ReflectionProbeUsage.Off,"Renderer sin reflejo: "+r.name);
   var ps=new List<ReflectionProbeBlendInfo>(); r.GetClosestReflectionProbes(ps);
   Check(ps.Any(p=>p.probe==probe && p.weight>0),"Probe fijo no influye en "+r.name);
  }
  string dir=Path.Combine(Directory.GetParent(Application.dataPath).FullName,"capturas-cristal32",DateTime.UtcNow.ToString("yyyyMMdd-HHmmss")+"-"+Guid.NewGuid().ToString("N").Substring(0,8));
  Directory.CreateDirectory(dir);
  var go=new GameObject("Cristal32_CamaraQA"){hideFlags=HideFlags.HideAndDontSave};
  Camera cam=go.AddComponent<Camera>();
  cam.CopyFrom(cameraRef); cam.enabled=false;
  go.transform.SetPositionAndRotation(cameraRef.transform.position,cameraRef.transform.rotation);
  cam.worldToCameraMatrix=cameraRef.worldToCameraMatrix; cam.projectionMatrix=cameraRef.projectionMatrix;
  float aspect=Mathf.Max(.25f,cameraRef.aspect);
  int w=768,h=Mathf.Clamp(Mathf.RoundToInt(w/aspect),1,1024);
  if(w/aspect>1024)w=Mathf.Max(1,Mathf.RoundToInt(h*aspect));
  RenderTexture rt=RenderTexture.GetTemporary(w,h,24,RenderTextureFormat.ARGB32);
  RenderTexture oldActive=RenderTexture.active;
  try{
   cam.targetTexture=rt;
   var a=Capture(cam,rt,Path.Combine(dir,"A_antes.png"));
   for(int j=0;j<rs.Length;j++)rs[j].sharedMaterials=saved[j].Select(m=>m==original?candidato:m).ToArray();
   var b=Capture(cam,rt,Path.Combine(dir,"B_cristal.png"));
   int changed=0, litA=0,litB=0;
   for(int j=0;j<a.Length;j++){
    var x=a[j];var y=b[j];
    if(Math.Max(Math.Abs(x.r-y.r),Math.Max(Math.Abs(x.g-y.g),Math.Abs(x.b-y.b)))>12)changed++;
    if(Math.Max(x.r,Math.Max(x.g,x.b))>16)litA++;
    if(Math.Max(y.r,Math.Max(y.g,y.b))>16)litB++;
   }
   bool pass=litA>a.Length*.005f && litB>a.Length*.005f && changed>a.Length*.005f;
   string info=$"Captura tecnica {(pass?"OK":"RECHAZADA")} | {w}x{h} | renderers={rs.Length} | cambio>12={changed}/{a.Length} | pixeles visibles A/B={litA}/{litB} | GPU={SystemInfo.graphicsDeviceName}\nNo afirma FPS ni fotorrealismo; requiere inspeccion visual.";
   File.WriteAllText(Path.Combine(dir,"QA.txt"),info); Debug.Log(info+" | "+dir);
   Check(pass,"Capturas vacias o cambio no perceptible; inspeccionar PNG");
  } finally {
   for(int j=0;j<rs.Length;j++)if(rs[j]!=null)rs[j].sharedMaterials=saved[j];
   cam.targetTexture=null; RenderTexture.active=oldActive;
   RenderTexture.ReleaseTemporary(rt); DestroyImmediate(go);
  }
 }
 static Color32[] Capture(Camera cam,RenderTexture rt,string path){
  cam.Render();RenderTexture.active=rt;
  var t=new Texture2D(rt.width,rt.height,TextureFormat.RGB24,false);
  try{t.ReadPixels(new Rect(0,0,rt.width,rt.height),0,0);t.Apply();File.WriteAllBytes(path,t.EncodeToPNG());return t.GetPixels32();}
  finally{DestroyImmediate(t);}
 }
}
