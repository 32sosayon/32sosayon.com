using System;
using System.Collections.Generic;
using UnityEngine;
namespace Motor32.LaFnn {
 public sealed partial class FnVisualMotifs32:MonoBehaviour {
  [Serializable] class Palette {public string hex;public float share;}
  [Serializable] class Item {public string id,zone,visual_reference;public Palette[] palette_image_rgb;}
  [Serializable] class ArtistCatalog {public Item[] items;}
  [Serializable] class Catalog {public ArtistCatalog lafnn509;}
  sealed class Recipe {public Item reference;public string motif;public Color[] palette;}
  [SerializeField] TextAsset catalogWorldArt,fnMotifsCsv;
  [SerializeField] Material basePbr,accentPbr,detailPbr;
  [SerializeField] bool emitAccent=false;[SerializeField,Range(0,2)]float emissionPower=.5f;
  [SerializeField] string previewId="6rE374t4N7A";
  readonly Dictionary<string,Recipe> recipes=new Dictionary<string,Recipe>(StringComparer.Ordinal);GameObject preview;
  public int RecipeCount{get{Load();return recipes.Count;}}
  void Load(){
   if(recipes.Count==39)return;recipes.Clear();var candidate=new Dictionary<string,Recipe>(StringComparer.Ordinal);if(catalogWorldArt==null||fnMotifsCsv==null)throw new InvalidOperationException("Assign catalog JSON and motif CSV");
   var c=JsonUtility.FromJson<Catalog>(catalogWorldArt.text);if(c==null||c.lafnn509==null||c.lafnn509.items==null||c.lafnn509.items.Length!=39)throw new InvalidOperationException("Expected 39 catalog references");
   var items=new Dictionary<string,Item>(StringComparer.Ordinal);foreach(var i in c.lafnn509.items){if(i==null||String.IsNullOrEmpty(i.id)||items.ContainsKey(i.id)||i.palette_image_rgb==null)throw new InvalidOperationException("Bad reference");items.Add(i.id,i);}
   foreach(string line in fnMotifsCsv.text.Split('\n')){var clean=line.Trim();if(clean.Length==0)continue;var a=clean.Split(',');Item item;if(a.Length!=5||!items.TryGetValue(a[0],out item)||candidate.ContainsKey(a[0]))throw new InvalidOperationException("Invalid or repeated motif: "+clean);var colors=new Color[3];for(int k=0;k<3;k++){int p;if(!Int32.TryParse(a[k+2],out p)||p<0||p>=item.palette_image_rgb.Length||!ColorUtility.TryParseHtmlString(item.palette_image_rgb[p].hex,out colors[k]))throw new InvalidOperationException("Invalid palette selection");}candidate.Add(a[0],new Recipe{reference=item,motif=a[1],palette=colors});}
   if(candidate.Count!=items.Count)throw new InvalidOperationException("Incomplete motifs");foreach(var p in candidate)recipes.Add(p.Key,p.Value);
  }
  public GameObject BuildFor(string id,Transform parent,float scale=1){
   Load();Recipe r;if(!recipes.TryGetValue(id,out r))throw new ArgumentException("No motif for "+id);if(parent==null||float.IsNaN(scale)||float.IsInfinity(scale)||scale<=0)throw new ArgumentException("Invalid motif parent/scale");
   var materials=new[]{basePbr,accentPbr,detailPbr};foreach(var m in materials)if(m==null||(!m.HasProperty("_BaseColor")&&!m.HasProperty("_Color")))throw new InvalidOperationException("Assign original PBR tint material slots");
   var groups=new[]{new FnMotifMesh32(),new FnMotifMesh32(),new FnMotifMesh32()};Shape(r.motif,groups);int triangles=groups[0].Triangles+groups[1].Triangles+groups[2].Triangles;if(triangles>2400)throw new InvalidOperationException("Motif triangle budget exceeded");
   var root=new GameObject("FN motif "+id+" "+r.reference.zone+" "+r.motif);root.transform.SetParent(parent,false);root.transform.localScale=Vector3.one*scale;
   try{for(int g=0;g<3;g++){if(groups[g].Triangles==0)continue;var go=new GameObject(g==0?"base":g==1?"accent":"detail");go.transform.SetParent(root.transform,false);var mesh=groups[g].Build(id+"_"+g);go.AddComponent<MeshFilter>().sharedMesh=mesh;go.AddComponent<FnMotifMeshOwner32>().Own(mesh);var renderer=go.AddComponent<MeshRenderer>();renderer.sharedMaterial=materials[g];var block=new MaterialPropertyBlock();if(materials[g].HasProperty("_BaseColor"))block.SetColor("_BaseColor",r.palette[g]);else block.SetColor("_Color",r.palette[g]);if(g==1&&emitAccent&&materials[g].HasProperty("_EmissionColor")&&materials[g].IsKeywordEnabled("_EMISSION"))block.SetColor("_EmissionColor",r.palette[g]*emissionPower);renderer.SetPropertyBlock(block);}}
   catch{root.SetActive(false);if(Application.isPlaying)Destroy(root);else DestroyImmediate(root);throw;}return root;
  }
  [ContextMenu("FN QA preview selected motif")]
  void Preview(){ClearPreview();recipes.Clear();preview=BuildFor(previewId,transform,1);}
  [ContextMenu("FN QA clear preview")]
  void ClearPreview(){if(preview==null)return;if(Application.isPlaying)Destroy(preview);else DestroyImmediate(preview);preview=null;}
 }
}
