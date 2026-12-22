// Assets/Editor/Cristal32Integrador.cs
using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;

public sealed class Cristal32Integrador : EditorWindow {
 const string Root="Assets/Atlas32Private/";
 const string ShaderName="Motor32/Cristal32PBR";
 Material original;
 string folder="Assets/Atlas32Private", stem="LaFnn509_Cristal32_Candidato01";
 Color color=new Color(.20f,.24f,.27f,1f), inclusiones=new Color(.08f,.09f,.11f,1f);
 float rugosidad=.22f, ior=1.54f, cantidad=.12f;
 string reporte="Selecciona objetos con Renderer directamente; no incluye hijos automáticamente.";
 sealed class SlotPlan { public int[] indices; public string[] names; public int component; public Material[] materials; public Type rendererType; }
 [MenuItem("Motor32/Cristal32/Integrador privado")]
 static void Open(){ GetWindow<Cristal32Integrador>("Cristal32 Integrador"); }
 void OnGUI(){
  EditorGUILayout.HelpBox("Escena candidata limpia, selección explícita. Crea copia y material nuevos; no publica.",MessageType.Info);
  original=(Material)EditorGUILayout.ObjectField("Material original",original,typeof(Material),false);
  folder=EditorGUILayout.TextField("Carpeta existente",folder);
  stem=EditorGUILayout.TextField("Nombre nuevo",stem);
  color=EditorGUILayout.ColorField("Mineral",color); inclusiones=EditorGUILayout.ColorField("Inclusiones",inclusiones);
  rugosidad=EditorGUILayout.Slider("Rugosidad",rugosidad,.05f,.8f);
  ior=EditorGUILayout.Slider("IOR",ior,1.45f,1.6f);
  cantidad=EditorGUILayout.Slider("Cantidad inclusiones",cantidad,0f,1f);
  if(GUILayout.Button("Crear copia privada y aplicar")){ try{ Integrar(); } catch(Exception e){ reporte=e.Message; Debug.LogError("Cristal32: "+e); } }
  EditorGUILayout.HelpBox(reporte,MessageType.None);
 }
 static void Require(bool ok,string message){ if(!ok)throw new InvalidOperationException(message); }
 static bool Exists(string p){ return AssetDatabase.LoadMainAssetAtPath(p)!=null || File.Exists(p) || Directory.Exists(p) || File.Exists(p+".meta"); }
 static SlotPlan Plan(Renderer r,Material orig){
  var chain=new List<Transform>(); for(var t=r.transform;t!=null;t=t.parent)chain.Insert(0,t);
  var components=r.GetComponents<Renderer>();
  return new SlotPlan{indices=chain.Select(t=>t.GetSiblingIndex()).ToArray(),names=chain.Select(t=>t.name).ToArray(),component=Array.IndexOf(components,r),materials=r.sharedMaterials,rendererType=r.GetType()};
 }
 static Renderer Resolve(Scene scene,SlotPlan plan){
  var roots=scene.GetRootGameObjects(); Transform t=null;
  for(int i=0;i<plan.indices.Length;i++){
   int j=plan.indices[i];
   if(i==0){ var root=roots.FirstOrDefault(x=>x.transform.GetSiblingIndex()==j); Require(root!=null,"Raíz no encontrada"); t=root.transform; }
   else { Require(j>=0 && j<t.childCount,"Jerarquía distinta"); t=t.GetChild(j); }
   Require(t.name==plan.names[i],"Nombre de objeto distinto en la copia");
  }
  var rs=t.GetComponents<Renderer>();
  Require(plan.component>=0 && plan.component<rs.Length && rs[plan.component].GetType()==plan.rendererType,"Renderer distinto en la copia");
  var r=rs[plan.component]; Require(r.sharedMaterials.SequenceEqual(plan.materials),"Los slots de la copia difieren del original");
  return r;
 }
 void Integrar(){
  Require(!EditorApplication.isPlayingOrWillChangePlaymode,"Sal del modo Play");
  Require(GraphicsSettings.currentRenderPipeline==null,"Solo Built-in; SRP activa");
  Scene src=SceneManager.GetActiveScene();
  Require(SceneManager.sceneCount==1 && src.IsValid() && src.isLoaded && !src.isDirty,"Abre una sola escena candidata guardada y limpia");
  Require(src.path.StartsWith(Root,StringComparison.Ordinal) && AssetDatabase.LoadAssetAtPath<SceneAsset>(src.path)!=null,"Fuente fuera del área candidata");
  Require(original!=null && EditorUtility.IsPersistent(original),"Elige un material original guardado");
  Require(Regex.IsMatch(folder,@"^Assets/Atlas32Private(?:/[A-Za-z0-9_-]+)*$") && AssetDatabase.IsValidFolder(folder),"Carpeta inválida o inexistente");
  Require(Regex.IsMatch(stem,@"^[A-Za-z0-9_-]{1,90}$"),"Nombre inválido");
  string dst=folder+"/"+stem+".unity", matPath=folder+"/"+stem+".mat";
  Require(!Exists(dst) && !Exists(matPath),"Destino ocupado; elige otro nombre");
  var shader=Shader.Find(ShaderName);
  Require(shader!=null && shader.isSupported && shader.name==ShaderName,"Shader ausente o no compatible");
  var selection=Selection.objects;
  var chosen=Selection.gameObjects.SelectMany(g=>g.GetComponents<Renderer>()).Where(r=>r.gameObject.scene==src).Distinct().ToArray();
  Require(chosen.Length>0,"Selecciona objetos Renderer de la escena activa");
  var plans=chosen.Where(r=>r.sharedMaterials.Any(m=>m==original)).Select(r=>Plan(r,original)).ToArray();
  int slotCount=plans.Sum(p=>p.materials.Count(m=>m==original));
  Require(slotCount>0,"Ningún slot seleccionado coincide exactamente con el material original");
  Require(EditorUtility.DisplayDialog("Cristal32",$"Crear {dst}\ny {matPath}\n{plans.Length} renderers, {slotCount} slots. No se modificará la fuente.","Crear candidato","Cancelar"),"Cancelado");
  Scene copy=default(Scene); bool copyCreated=false,matCreated=false,success=false,closed=true; Material mat=null;
  try{
   Require(AssetDatabase.CopyAsset(src.path,dst),"No se pudo clonar la escena"); copyCreated=true;
   mat=new Material(shader);
   foreach(string prop in new[]{"_BaseColor","_InclusionColor","_Roughness","_IOR","_InclusionAmount"}) Require(mat.HasProperty(prop),"Falta propiedad "+prop);
   mat.SetColor("_BaseColor",color); mat.SetColor("_InclusionColor",inclusiones); mat.SetFloat("_Roughness",rugosidad); mat.SetFloat("_IOR",ior); mat.SetFloat("_InclusionAmount",cantidad);
   Require(!Exists(matPath),"Ruta material ocupada durante preparación");
   AssetDatabase.CreateAsset(mat,matPath); matCreated=true;
   Require(AssetDatabase.GetAssetPath(mat)==matPath,"Material no persistido");
   AssetDatabase.SaveAssetIfDirty(mat);
   copy=EditorSceneManager.OpenScene(dst,OpenSceneMode.Additive);
   Require(copy.IsValid() && copy.isLoaded && copy.path==dst,"No se abrió la copia esperada");
   var targets=plans.Select(p=>Resolve(copy,p)).ToArray(); int changed=0;
   for(int i=0;i<targets.Length;i++){
    var r=targets[i]; var slots=r.sharedMaterials;
    for(int j=0;j<slots.Length;j++)if(slots[j]==original){slots[j]=mat;changed++;}
    r.sharedMaterials=slots;
    if(PrefabUtility.IsPartOfPrefabInstance(r))PrefabUtility.RecordPrefabInstancePropertyModifications(r);
    Require(r.sharedMaterials.SequenceEqual(slots),"No quedó aplicado el material");
   }
   Require(changed==slotCount,"Conteo de reemplazos incorrecto");
   EditorSceneManager.MarkSceneDirty(copy);
   Require(EditorSceneManager.SaveScene(copy,dst,false),"No se guardó la copia");
   success=true;
  } finally {
   if(copy.IsValid() && copy.isLoaded){ if(src.IsValid() && src.isLoaded)SceneManager.SetActiveScene(src); closed=EditorSceneManager.CloseScene(copy,true); }
   Selection.objects=selection;
   if(!success && closed){ if(copyCreated)AssetDatabase.DeleteAsset(dst); if(matCreated)AssetDatabase.DeleteAsset(matPath); }
   if(mat!=null && !EditorUtility.IsPersistent(mat))DestroyImmediate(mat);
   if(!closed)Debug.LogError("Cristal32: copia sigue abierta; se conservan archivos para recuperación. No guardes la fuente.");
  }
  Require(success && closed,"Copia no cerrada correctamente: conserva archivos y revisa manualmente");
  Require(!src.isDirty,"Un callback externo ensució la fuente; no se guardó. Revisar manualmente");
  reporte=$"Copia guardada: {dst}\nMaterial: {matPath}\n{plans.Length}/{chosen.Length} renderers, {slotCount} slots. Original intacto por este integrador. Sin publicación. Pendiente QA A/B y FPS.";
  Debug.Log(reporte);
 }
}
