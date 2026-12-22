using System;
using UnityEngine;
namespace Motor32 {
public sealed class ArtistCompositeVisualHook:MonoBehaviour,ISectorVisualHook {
 [SerializeField] MonoBehaviour signal27,routeFn;[SerializeField] Material sharedLandmarkMaterial;
 ISectorVisualHook Resolve(string city){MonoBehaviour candidate=city=="27gunssosa"?signal27:city=="lafnn509"?routeFn:null;
  if(candidate==null||candidate==this||!(candidate is ISectorVisualHook))throw new InvalidOperationException("Missing city visual provider: "+city);return (ISectorVisualHook)candidate;}
 public void Build(GameObject tile,WorldStreamingGrid grid,Cell cell,TileBounds bounds,Point center,DistrictSpec district){Resolve(grid.CityId).Build(tile,grid,cell,bounds,center,district);}
 public void BuildMarker(GameObject marker,MissionAnchor anchor){var data=marker.GetComponent<WorldMissionMarker>();if(data==null)throw new InvalidOperationException("Missing marker metadata");if(anchor==null){if(!data.SharedLandmark)throw new InvalidOperationException("Landmark mismatch");Shared(marker);return;}Resolve(data.CityId).BuildMarker(marker,anchor);}
 void Shared(GameObject marker){
  if(marker.transform.Find("SharedPortal")!=null)return;
  var root=new GameObject("SharedPortal");root.transform.SetParent(marker.transform,false);
  // Original arch inspired by the observed green/violet circular portal in 'No Apague la Luz'.
  for(int i=0;i<20;i++){
   float a=(2*Mathf.PI*i)/20,b=(2*Mathf.PI*(i+1))/20;Vector3 p=new Vector3(1.45f*Mathf.Cos(a),1.55f+1.45f*Mathf.Sin(a),0),q=new Vector3(1.45f*Mathf.Cos(b),1.55f+1.45f*Mathf.Sin(b),0);
   var part=GameObject.CreatePrimitive(PrimitiveType.Cube);part.name="Portal arc";part.transform.SetParent(root.transform,false);
   part.transform.localPosition=(p+q)*.5f;part.transform.localRotation=Quaternion.FromToRotation(Vector3.up,q-p);part.transform.localScale=new Vector3(.11f,(q-p).magnitude+.025f,.12f);
   part.GetComponent<Collider>().enabled=false;var ren=part.GetComponent<Renderer>();if(sharedLandmarkMaterial!=null)ren.sharedMaterial=sharedLandmarkMaterial;
   var block=new MaterialPropertyBlock();var color=i%2==0?new Color(.38f,.85f,.12f):new Color(.41f,.14f,.72f);block.SetColor("_BaseColor",color);block.SetColor("_Color",color);block.SetColor("_EmissionColor",color*.65f);ren.SetPropertyBlock(block);
  }
 }
}
}
