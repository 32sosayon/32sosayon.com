using System;
using System.Collections.Generic;
using Motor32;
using UnityEngine;

public sealed class Signal27SectorVisualHook : MonoBehaviour, ISectorVisualHook {
    [SerializeField] private TextAsset recipes;
    [SerializeField] private Material litMaterial;
    [Serializable] private sealed class Sheet { public Row[] items; }
    [Serializable] private sealed class Row {
        public string id, zone, recipe, body, albedo, accent, sourceSha256;
        public string[] parts;
    }
    private sealed class Entry {
        public Row row;
        public Color body, albedo, accent;
    }
    private const string Built = "__signal27_visual";
    private const string Supported = " angled_wall backlight bench brass_panels cable canopy case coat_rack column drum_machine hood_volume light_strip locker metal_baffle metal_loop narrow_frame offset_sign offset_tiles panels plinth pole polished_tile portal recess red_slot ribbed_frame rounded_prop scrim spot_slot stacked_rail storage tall_frame tight_frame unbranded_chassis vertical_strip wall_panel wheel ";
    private const string Expected = "rrcv00mMTlc KAoPNMaJowE b88Md27c_Zg cAyEMwBxXKE V6EoCOzdzpQ XzELbjPYtyo 6mInL0mc1wU Ojhx0FXB4tE gz2aaO_aH34 7hjmKHeyMnM T3paWqQocfg b-7_zJf8slw a64HCsF4-V0 W7GKwV4sj5w OjTW5J1Z4y4 oOiogyXzDAo iDgqrrilGio";
    private readonly Dictionary<string,Entry> byId = new Dictionary<string,Entry>(StringComparer.Ordinal);
    private readonly Dictionary<string,Entry> byZone = new Dictionary<string,Entry>(StringComparer.Ordinal);
    private readonly HashSet<string> warned = new HashSet<string>(StringComparer.Ordinal);
    private Material shared;
    private bool loaded;
    public bool CatalogValid { get; private set; }

    private static bool ColorHex(string s,out Color result) {
        result=Color.black;
        return s!=null && s.Length==7 && s[0]=='#' && ColorUtility.TryParseHtmlString(s,out result);
    }
    private static bool GoodHash(string s) {
        if(s==null || s.Length!=64)return false;
        foreach(char c in s)if(!Uri.IsHexDigit(c)) return false;
        return true;
    }
    private void Warn(string key,string message) {
        if(warned.Add(key))Debug.LogWarning("Señal27: "+message,this);
    }
    private void Load() {
        if(loaded)return;
        loaded=true;
        var expected = new HashSet<string>(Expected.Split(' '),StringComparer.Ordinal);
        var zones = new HashSet<string>(new[]{"calle_inicio","galeria","estacion","entrada_show","taller"},StringComparer.Ordinal);
        var titles = new HashSet<string>(StringComparer.Ordinal);
        Sheet sheet=null;
        try {if(recipes!=null)sheet=JsonUtility.FromJson<Sheet>(recipes.text);}
        catch(ArgumentException){Warn("parse","JSON de recetas ilegible.");}
        CatalogValid=sheet!=null && sheet.items!=null && sheet.items.Length==expected.Count;
        if(sheet!=null && sheet.items!=null)foreach(var r in sheet.items) {
            Color body,albedo,accent;
            if(r==null || !expected.Contains(r.id) || byId.ContainsKey(r.id) || !zones.Contains(r.zone)
               || String.IsNullOrEmpty(r.recipe) || titles.Contains(r.recipe) || !GoodHash(r.sourceSha256)
               || r.parts==null || r.parts.Length!=3 || !ColorHex(r.body,out body)
               || !ColorHex(r.albedo,out albedo) || !ColorHex(r.accent,out accent)) {
                CatalogValid=false;Warn("row","Fila inválida; se mostrará un marcador neutro.");continue;
            }
            titles.Add(r.recipe);
            foreach(string p in r.parts)if(String.IsNullOrEmpty(p)||!Supported.Contains(" "+p+" ")||p.IndexOf(' ')>=0) {
                CatalogValid=false;Warn("parts","Parte sin receta; se mostrará geometría neutra en ese slot.");
            }
            var e=new Entry{row=r,body=body,albedo=albedo,accent=accent};
            byId.Add(r.id,e);
            Entry previous;
            if(!byZone.TryGetValue(r.zone,out previous)||StringComparer.Ordinal.Compare(previous.row.id,r.id)>0)byZone[r.zone]=e;
        }
        CatalogValid=CatalogValid&&byId.Count==expected.Count&&byZone.Count==zones.Count;
        if(!CatalogValid)Warn("catalog","Se esperaban 17 IDs únicos en cinco zonas; no dar catálogo por validado.");
        var pipeline=UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline;
        Shader shader=Shader.Find(pipeline==null?"Standard":"Universal Render Pipeline/Lit");
        if(litMaterial!=null)shared=new Material(litMaterial);
        else if(shader!=null)shared=new Material(shader);
        if(shared!=null)shared.EnableKeyword("_EMISSION");
        else Warn("shader","Falta material Lit; se usa material de primitiva por defecto.");
    }
    private static Transform NewGroup(GameObject owner) {
        if(owner==null||owner.transform.Find(Built)!=null)return null;
        var t=new GameObject(Built).transform;t.SetParent(owner.transform,false);return t;
    }
    private GameObject Piece(Transform at,PrimitiveType primitive,Vector3 pos,Vector3 scale,Color color,bool collision=false,float metal=0,float smooth=.3f,bool glow=false) {
        var g=GameObject.CreatePrimitive(primitive);g.transform.SetParent(at,false);
        g.transform.localPosition=pos;g.transform.localScale=scale;
        var coll=g.GetComponent<Collider>();if(coll!=null)coll.enabled=collision;
        var r=g.GetComponent<Renderer>(); if(shared!=null)r.sharedMaterial=shared;
        var b=new MaterialPropertyBlock();b.SetColor("_BaseColor",color);b.SetColor("_Color",color);
        b.SetColor("_EmissionColor",glow?color*.72f:Color.black);b.SetFloat("_Metallic",metal);
        b.SetFloat("_Smoothness",smooth);b.SetFloat("_Glossiness",smooth);r.SetPropertyBlock(b);
        return g;
    }
    private GameObject Box(Transform t,Vector3 p,Vector3 s,Color c,bool glow=false,float metal=0,float smooth=.3f) {
        return Piece(t,PrimitiveType.Cube,p,s,c,false,metal,smooth,glow);
    }
    public void Build(GameObject sectorRoot,WorldStreamingGrid grid,Cell cell,TileBounds bounds,Point center,DistrictSpec district) {
        if(grid==null || !String.Equals(grid.CityId,"27gunssosa",StringComparison.Ordinal))return;
        Load();
        if(!WorldStreamingGrid.Contains(cell)||bounds.MaxX<=bounds.MinX||bounds.MaxZ<=bounds.MinZ)return;
        var t=NewGroup(sectorRoot);if(t==null)return;
        float w=(float)(bounds.MaxX-bounds.MinX), l=(float)(bounds.MaxZ-bounds.MinZ);
        float dx=(float)((bounds.MinX+bounds.MaxX)*.5-center.X), dz=(float)((bounds.MinZ+bounds.MaxZ)*.5-center.Z);
        Entry e=null;
        if(district!=null && !byZone.TryGetValue(district.Name,out e))byZone.TryGetValue(district.Style,out e);
        Color road=e==null?new Color(.09f,.10f,.12f):Color.Lerp(new Color(.08f,.09f,.11f),e.body,.4f);
        Piece(t,PrimitiveType.Cube,new Vector3(dx,-.1f,dz),new Vector3(w,.2f,l),road,true,0,.52f).name="Pavimento";
        if(!cell.Equals(WorldStreamingGrid.LandmarkCell)&&e!=null) {
            Box(t,new Vector3(dx,.012f,dz+l*.32f),new Vector3(w*.68f,.012f,.07f),e.accent).name="Guía de zona";
        }
    }
    public void BuildMarker(GameObject marker,MissionAnchor anchor) {
        if(marker==null||anchor==null)return;
        var mission=marker.GetComponent<WorldMissionMarker>();
        if(mission==null||!String.Equals(mission.CityId,"27gunssosa",StringComparison.Ordinal))return;
        Load();var t=NewGroup(marker);if(t==null)return;
        Entry e;
        if(!byId.TryGetValue(anchor.Id,out e)) {
            Warn("missing:"+anchor.Id,"ID sin receta: "+anchor.Id);
            Box(t,new Vector3(0,.38f,2.8f),new Vector3(.9f,.76f,.65f),new Color(.25f,.28f,.32f)).name="Marcador neutro";
            return;
        }
        for(int i=0;i<3;i++) {
            var slot=new GameObject(e.row.parts[i]??"parte neutra").transform;
            slot.SetParent(t,false);slot.localPosition=new Vector3((i-1)*2.7f,0,3.25f);
            Part(slot,e.row.parts[i],e);
        }
    }
    private static Vector3 V(float x,float y,float z){return new Vector3(x,y,z);}
    private void Part(Transform t,string key,Entry e) {
        Color a=e.albedo,b=e.body,c=e.accent;
        switch(key) {
            case "pole":
                Box(t,V(0,1.65f,0),V(.18f,3.3f,.18f),a,false,.35f); Box(t,V(.43f,3.15f,0),V(.9f,.12f,.12f),b);break;
            case "cable":
                for(int i=0;i<6;i++){
                    float u=i/5f, y=3.18f-.94f*u*(1-u);
                    var segment=Box(t,V(-1.12f+u*2.24f,y,0),V(.46f,.032f,.032f),a);
                    segment.transform.localRotation=Quaternion.Euler(0,0,(u-.5f)*24);
                }break;
            case "hood_volume":
                Piece(t,PrimitiveType.Capsule,V(0,.7f,0),V(.62f,.65f,.43f),a);
                Box(t,V(0,.17f,0),V(.95f,.34f,.64f),b);break;
            case "column":
                foreach(float x in new[]{-.78f,.78f})Box(t,V(x,1.44f,0),V(.24f,2.88f,.24f),a,false,.35f);
                Box(t,V(0,2.85f,0),V(2.15f,.14f,.18f),c,true);break;
            case "canopy":
                Box(t,V(0,2.83f,0),V(2.62f,.22f,1.8f),a);
                Box(t,V(0,2.71f,-.89f),V(2.54f,.08f,.12f),new Color(.80f,.40f,.08f),true);break;
            case "unbranded_chassis":
                Box(t,V(0,.49f,0),V(1.97f,.56f,.95f),a,false,.72f,.64f);
                Box(t,V(-.15f,.87f,0),V(1.02f,.30f,.79f),b,false,.55f,.55f);
                foreach(float x in new[]{-.66f,.66f}) foreach(float z in new[]{-.44f,.44f})
                    Wheel(t,V(x,.34f,z),b,.55f);break;
            case "wheel":Wheel(t,V(0,.48f,0),a,.93f);break;
            case "portal":case "tall_frame":case "narrow_frame":case "tight_frame":case "ribbed_frame": {
                float w=key=="tight_frame"?.91f:key=="narrow_frame"?1.08f:1.8f;
                float h=key=="tall_frame"?2.95f:2.4f;
                foreach(float sign in new[]{-1f,1f})Box(t,V(w*sign/2,h/2,0),V(.16f,h,.23f),a,false,.3f);
                Box(t,V(0,h,0),V(w+.26f,.17f,.25f),c,key=="portal");
                if(key=="ribbed_frame")for(int i=0;i<3;i++)Box(t,V(0,.5f+i*.67f,.08f),V(w,.05f,.17f),b);
                break; }
            case "rounded_prop":
                Piece(t,PrimitiveType.Sphere,V(-.29f,.75f,0),V(.86f,.80f,.76f),a);
                Piece(t,PrimitiveType.Sphere,V(.38f,.54f,.06f),V(.51f,.48f,.48f),c);break;
            case "metal_loop":
                for(int i=0;i<7;i++) {
                    float rad=i*.8976f;
                    var link=Box(t,V(Mathf.Cos(rad)*.48f,1.2f+Mathf.Sin(rad)*.48f,0),V(.33f,.07f,.09f),c,false,.82f,.57f);
                    link.transform.localRotation=Quaternion.Euler(0,0,rad*Mathf.Rad2Deg+90);
                }break;
            case "coat_rack":
                Box(t,V(0,.81f,0),V(.14f,1.62f,.14f),b);
                Box(t,V(0,1.58f,0),V(1.48f,.10f,.19f),a,false,.42f);
                for(int i=0;i<3;i++)Box(t,V(-.44f+i*.44f,1.33f,0),V(.09f,.38f,.17f),c);break;
            case "bench":case "plinth":case "case":case "recess": {
                float h=key=="bench"?.81f:key=="plinth"?.45f:.68f;
                Box(t,V(0,h/2,0),V(1.74f,h,.72f),b);
                Box(t,V(0,h,0),V(1.92f,.13f,.91f),a,false,.10f,.41f);
                if(key=="case"||key=="recess")Box(t,V(0,h+.38f,.34f),V(1.85f,.74f,.14f),c);break; }
            case "locker":case "storage":
                for(int i=0;i<3;i++){
                    float h=key=="locker"?1.98f:.83f+(i%2)*.29f;
                    Box(t,V((i-1)*.53f,h/2,0),V(.49f,h,.54f),i==1?c:a,false,.18f);
                    Box(t,V((i-1)*.53f+.11f,h*.67f,-.29f),V(.08f,.15f,.05f),b);}
                break;
            case "offset_tiles":case "metal_baffle":case "brass_panels":case "panels":case "wall_panel":case "scrim":case "angled_wall": {
                for(int i=0;i<3;i++){
                    float h=key=="offset_tiles"?.84f+.48f*i:2.12f;
                    var slab=Box(t,V((i-1)*.67f,h*.5f,(i%2)*.15f),V(.61f,h,.19f),i==1?c:a,false,
                        key=="metal_baffle"||key=="brass_panels"?.67f:0,.43f);
                    if(key=="angled_wall"||key=="metal_baffle")slab.transform.localRotation=Quaternion.Euler(0,(i-1)*22,0);
                }break; }
            case "polished_tile":
                for(int i=0;i<3;i++)Box(t,V((i-1)*.68f,.025f,0),V(.64f,.05f,1.8f),i==1?c:a,false,.12f,.82f);break;
            case "stacked_rail":
                for(int i=0;i<3;i++)Box(t,V(0,.44f+i*.46f,0),V(2,.10f,.15f),i==1?c:a,false,.42f);break;
            case "drum_machine":
                Box(t,V(0,.64f,0),V(1.62f,1.28f,.63f),b);
                for(int i=0;i<6;i++)Box(t,V(-.49f+(i%3)*.49f,1.31f,-.13f+(i/3)*.26f),V(.38f,.07f,.19f),i%2==0?c:a,true);break;
            case "vertical_strip":
                Box(t,V(0,1.09f,0),V(.69f,2.18f,.24f),b);
                Box(t,V(-.17f,1.14f,-.14f),V(.08f,1.81f,.05f),e.row.recipe=="reflective_lobby"?new Color(.12f,.62f,.31f):c,true);
                Box(t,V(.17f,1.14f,-.14f),V(.08f,1.81f,.05f),e.row.recipe=="reflective_lobby"?new Color(.60f,.06f,.08f):a,true);break;
            case "light_strip":case "backlight":case "spot_slot":case "red_slot":case "offset_sign": {
                bool spot=key=="spot_slot", panel=key=="backlight"||key=="offset_sign";
                Box(t,V(0,1.07f,0),V(1.78f,panel?1.16f:.33f,.27f),b);
                Color glow=key=="red_slot"?new Color(.70f,.055f,.10f):c;
                Box(t,V(0,1.07f,-.16f),V(spot?.38f:1.55f,panel?.81f:.11f,.08f),glow,true);break; }
            default:
                Box(t,V(0,.35f,0),V(.8f,.7f,.65f),new Color(.24f,.27f,.33f));break;
        }
    }
    private void Wheel(Transform t,Vector3 p,Color color,float size) {
        var wheel=Piece(t,PrimitiveType.Cylinder,p,V(size,.11f,size),color,false,.27f,.39f);
        wheel.transform.localRotation=Quaternion.Euler(90,0,0);
    }
    private void OnDestroy(){if(shared!=null)Destroy(shared);}
}
