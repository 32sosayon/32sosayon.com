using UnityEngine;
using Sosayon.Signal27;

public sealed class Signal27Scene : MonoBehaviour {
    [SerializeField] private bool widePulseWindow;
    private static readonly string[] ZoneTitles = {"Calle de cables", "Estación", "Galería", "Taller", "Entrada del show"};
    private static readonly string[][] ReferenceIds = {
        new[]{"rrcv00mMTlc"}, new[]{"cAyEMwBxXKE","a64HCsF4-V0"},
        new[]{"KAoPNMaJowE","b88Md27c_Zg","XzELbjPYtyo","T3paWqQocfg","b-7_zJf8slw","OjTW5J1Z4y4"},
        new[]{"6mInL0mc1wU","Ojhx0FXB4tE","7hjmKHeyMnM","W7GKwV4sj5w"},
        new[]{"V6EoCOzdzpQ","gz2aaO_aH34","iDgqrrilGio","oOiogyXzDAo"}
    };
    private static readonly Vector3[] Relays = {new Vector3(3,0,2),new Vector3(18,0,2),new Vector3(29,0,2)};
    private readonly Renderer[] indicators = new Renderer[3];
    private Transform world, gate;
    private CharacterController walker;
    private Camera view;
    private Signal27Run run;
    private double elapsed;
    private bool paused;
    private Vector2 touchMove;
    private long nearestPulse;
    private string feedback = "Activa los tres relevos cerca del pulso.";
    private Material road, concrete, roof, trim, off, pulse, lit;
    private readonly System.Collections.Generic.List<Material> materials = new System.Collections.Generic.List<Material>();

    void Start() {
        world = new GameObject("Señal27 generada").transform;
        world.SetParent(transform,false);
        Shader shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
        if (shader == null) { Debug.LogError("Señal27 requiere URP Lit o Standard incluido en el build."); enabled=false; return; }
        road=Make(shader,new Color(.08f,.09f,.11f)); concrete=Make(shader,new Color(.22f,.23f,.29f));
        roof=Make(shader,new Color(.05f,.16f,.16f)); trim=Make(shader,new Color(.45f,.19f,.09f));
        off=Make(shader,new Color(.18f,.20f,.23f)); pulse=Make(shader,new Color(1,.66f,.18f),true); lit=Make(shader,new Color(.32f,.95f,.65f),true);
        var violet=Make(shader,new Color(.36f,.12f,.53f),true);
        var warm=Make(shader,new Color(.70f,.49f,.21f),true);
        var red=Make(shader,new Color(.55f,.08f,.12f),true);
        var blue=Make(shader,new Color(.11f,.30f,.57f),true);
        Block("Calle transitable "+ReferenceIds[0][0],new Vector3(17,-.25f,0),new Vector3(36,.5f,10),road);
        Block("Atajo plaza-taller",new Vector3(20,-.25f,5.6f),new Vector3(10,.5f,4.2f),concrete);
        Block("Borde sur",new Vector3(17,.45f,-5),new Vector3(36,.9f,.25f),concrete);
        Block("Borde norte oeste",new Vector3(7,.45f,5),new Vector3(16,.9f,.25f),concrete);
        Block("Borde norte este",new Vector3(30,.45f,5),new Vector3(10,.9f,.25f),concrete);
        Block("Borde taller norte",new Vector3(20,.45f,7.65f),new Vector3(10,.9f,.25f),concrete);
        foreach(float x in new[]{15f,25f}) Block("Borde taller",new Vector3(x,.45f,6.32f),new Vector3(.25f,.9f,2.64f),concrete);
        foreach(float x in new[]{-1f,35f}) Block("Cierre perimetral",new Vector3(x,.45f,0),new Vector3(.25f,.9f,10),concrete);
        for (int i=0;i<5;i++) {
            float x = 2+3*i;
            Block("Poste",new Vector3(x,2.2f,-4),new Vector3(.16f,4.4f,.16f),concrete);
            if(i<4) Block("Cable estilizado",new Vector3(x+1.5f,4.15f,-4),new Vector3(3,.035f,.035f),off,false);
        }
        Block("Marquesina estación "+ReferenceIds[1][0],new Vector3(9,2.8f,-3.45f),new Vector3(5,.25f,2.4f),roof,false);
        foreach(float x in new[]{7f,11f}) Block("Pilar estación",new Vector3(x,1.35f,-3.85f),new Vector3(.22f,2.7f,.22f),concrete);
        Block("Cenefa estación",new Vector3(9,2.75f,-2.22f),new Vector3(4,.1f,.08f),warm,false);
        Block("Panel automóvil abstracto "+ReferenceIds[1][1],new Vector3(10.8f,.5f,-3.3f),new Vector3(1.8f,.25f,1),red,false);
        Block("Fachada galería",new Vector3(19,1.55f,-4.15f),new Vector3(10,3.1f,.45f),concrete);
        for(int i=0;i<6;i++) Block("Escaparate "+ReferenceIds[2][i],new Vector3(15.15f+i*1.5f,1.45f,-3.87f),new Vector3(1.1f,1.3f,.1f),i%3==0?violet:i%3==1?red:trim,false);
        for(int i=0;i<4;i++) Block("Taller panel "+ReferenceIds[3][i],new Vector3(16.6f+i*2.2f,1.15f,7.42f),new Vector3(1.35f,1.3f,.12f),i%2==0?blue:concrete,false);
        Block("Dintel acceso "+ReferenceIds[4][0],new Vector3(31.8f,2.65f,0),new Vector3(.42f,.35f,5),trim);
        foreach(float z in new[]{-3.8f,3.8f}) Block("Borde acceso",new Vector3(31.8f,1.2f,z),new Vector3(.45f,2.4f,2.45f),concrete);
        gate=Block("Puerta del show "+ReferenceIds[4][1],new Vector3(31.8f,1.15f,0),new Vector3(.3f,2.3f,5.2f),violet).transform;
        Block("Letrero pista "+ReferenceIds[4][2],new Vector3(33.4f,2.15f,-3.5f),new Vector3(2,.22f,.14f),warm,false);
        Block("Luz vertical antesala "+ReferenceIds[4][3],new Vector3(30.8f,1.4f,-3.6f),new Vector3(.08f,2.5f,.08f),red,false);
        for(int i=0;i<Relays.Length;i++) {
            Block("Caja relevo "+(i+1),Relays[i]+Vector3.up*.45f,new Vector3(.36f,.9f,.36f),trim,false);
            indicators[i]=Block("Pulso "+(i+1),Relays[i]+Vector3.up*1.04f,new Vector3(.45f,.18f,.45f),off,false).GetComponent<Renderer>();
        }
        var lightObject=new GameObject("Luz general sin sombras");lightObject.transform.SetParent(world,false);
        var light=lightObject.AddComponent<Light>();light.type=LightType.Directional;light.intensity=.72f;light.shadows=LightShadows.None;
        lightObject.transform.localRotation=Quaternion.Euler(47,-60,0);
        var player=new GameObject("Jugador"); player.transform.SetParent(world,false);
        walker=player.AddComponent<CharacterController>();walker.center=new Vector3(0,.85f,0);walker.height=1.65f;walker.radius=.26f;
        Block("Silueta genérica",Vector3.up*.70f,new Vector3(.40f,1.3f,.30f),Make(shader,new Color(.74f,.76f,.72f)),false).transform.SetParent(player.transform,false);
        var cameraObject=new GameObject("Cámara Señal27");cameraObject.transform.SetParent(world,false);
        view=cameraObject.AddComponent<Camera>();view.clearFlags=CameraClearFlags.SolidColor;view.backgroundColor=new Color(.018f,.022f,.047f);view.farClipPlane=52;
        Restart();
    }
    private Material Make(Shader shader, Color c, bool glow=false) {
        var m=new Material(shader);
        if(m.HasProperty("_BaseColor")) m.SetColor("_BaseColor",c);
        if(m.HasProperty("_Color")) m.SetColor("_Color",c);
        if(glow && m.HasProperty("_EmissionColor")) { m.EnableKeyword("_EMISSION"); m.SetColor("_EmissionColor",c*.8f); }
        materials.Add(m);return m;
    }
    private GameObject Block(string name,Vector3 p,Vector3 size,Material mat,bool collision=true) {
        var o=GameObject.CreatePrimitive(PrimitiveType.Cube);
        o.name=name; o.transform.SetParent(world,false);o.transform.localPosition=p;o.transform.localScale=size;
        o.GetComponent<Renderer>().sharedMaterial=mat;
        if(!collision) o.GetComponent<Collider>().enabled=false;
        return o;
    }
    private void Restart() {
        elapsed=0;paused=false;touchMove=Vector2.zero;run=new Signal27Run(widePulseWindow);
        gate.gameObject.SetActive(true);
        walker.enabled=false;walker.transform.localPosition=new Vector3(.75f,.03f,0);walker.enabled=true;
        feedback="Activa los tres relevos cerca del pulso.";
    }
    private long ElapsedMs => (long)(elapsed*1000d);
    private int Closest() {
        Vector3 pos=walker.transform.localPosition;pos.y=0;
        int best=-1; float d=1.35f*1.35f;
        for(int i=0;i<Relays.Length;i++) {
            float sq=(pos-Relays[i]).sqrMagnitude;
            if(sq<=d){best=i;d=sq;}
        }
        return best;
    }
    private void Interact() {
        if(paused || run==null || run.Expired || run.Won) return;
        int relay=Closest();
        if(relay<0){feedback="Acércate a un poste con un indicador de pulso.";return;}
        var result=run.Pulse(relay,ElapsedMs);
        switch(result) {
            case PulseResult.RelayLit: feedback="Relevo "+(relay+1)+" encendido.";break;
            case PulseResult.EarlyOrLate: feedback="Fuera de pulso. Puedes intentarlo de nuevo.";break;
            case PulseResult.ShowLive: feedback="Pista encendida. La entrada ya está abierta.";gate.gameObject.SetActive(false);break;
            case PulseResult.TimedOut: feedback="Terminó el tiempo. Reinicia para otra pasada.";break;
            default: feedback=run.IsLit(relay)?"Este relevo ya está encendido.":feedback;break;
        }
    }
    void Update() {
        if(run==null || walker==null) return;
        Vector2 mv=touchMove;
        #if ENABLE_LEGACY_INPUT_MANAGER
        if(Input.GetKeyDown(KeyCode.Escape)) {paused=!paused;touchMove=Vector2.zero;mv=Vector2.zero;}
        if(Input.GetKey(KeyCode.W)||Input.GetKey(KeyCode.UpArrow)) mv.x+=1;
        if(Input.GetKey(KeyCode.S)||Input.GetKey(KeyCode.DownArrow)) mv.x-=1;
        if(Input.GetKey(KeyCode.D)||Input.GetKey(KeyCode.RightArrow)) mv.y-=1;
        if(Input.GetKey(KeyCode.A)||Input.GetKey(KeyCode.LeftArrow)) mv.y+=1;
        #endif
        if(!paused) {
            if(!run.Won&&!run.Expired){elapsed+=System.Math.Min(.1d,Time.unscaledDeltaTime);run.Tick(ElapsedMs);}
            if(run.Expired) feedback="Terminó el tiempo. Reinicia para otra pasada.";
            mv=Vector2.ClampMagnitude(mv,1);
            float dt=Mathf.Min(.05f,Time.unscaledDeltaTime);
            var stride=new Vector3(mv.x*4.4f,-3f,mv.y*4.4f)*dt;
            walker.Move(world.TransformDirection(stride));
            #if ENABLE_LEGACY_INPUT_MANAGER
            if(Input.GetKeyDown(KeyCode.E))Interact();
            #endif
        }
        for(int i=0;i<indicators.Length;i++) {
            long gap=run.DistanceToPulseMs(i,ElapsedMs);
            indicators[i].sharedMaterial=run.IsLit(i)?lit:!run.Expired&&gap<=(widePulseWindow?260:140)?pulse:off;
        }
        var near=Closest(); nearestPulse=near<0?-1:run.DistanceToPulseMs(near,ElapsedMs);
    }
    void LateUpdate() {
        if(view==null||walker==null)return;
        Vector3 p=walker.transform.localPosition;
        view.transform.localPosition=p+new Vector3(-5.5f,3.7f,0);
        view.transform.LookAt(world.TransformPoint(p+new Vector3(2.3f,1.02f,0)),world.up);
    }
    void OnApplicationPause(bool value){if(value){paused=true;touchMove=Vector2.zero;}}
    void OnApplicationFocus(bool value){if(!value){paused=true;touchMove=Vector2.zero;}}
    void OnGUI() {
        if(run==null || walker==null)return;
        GUILayout.BeginArea(new Rect(12,12,Mathf.Min(480,Screen.width-24),154),GUI.skin.box);
        Vector3 p=walker.transform.localPosition;
        int zone=p.z>5?3:p.x<6?0:p.x<13?1:p.x<25?2:4;
        GUILayout.Label("Señal 27 · "+ZoneTitles[zone]);
        long t=System.Math.Max(0L,Signal27Run.DurationMs-ElapsedMs);
        GUILayout.Label("Tiempo "+((t+999)/1000)+" s · "+feedback);
        int near=Closest();
        if(near>=0 && !run.IsLit(near)) GUILayout.Label(nearestPulse>=0&&nearestPulse<=(widePulseWindow?260:140)?"PULSO: interactúa":"Espera el pulso del relevo "+(near+1));
        GUILayout.BeginHorizontal();
        if(GUILayout.Button(paused?"Reanudar":"Pausa")){paused=!paused;touchMove=Vector2.zero;}
        if(GUILayout.Button("Reiniciar")) Restart();
        GUILayout.EndHorizontal(); GUILayout.EndArea();
        if(paused)return;
        float y=Screen.height-88;
        Vector2 d=Vector2.zero;
        if(GUI.RepeatButton(new Rect(64,y,58,40),"Avanzar")) d.x+=1;
        if(GUI.RepeatButton(new Rect(64,y+42,58,40),"Atrás")) d.x-=1;
        if(GUI.RepeatButton(new Rect(8,y+42,54,40),"Izq.")) d.y+=1;
        if(GUI.RepeatButton(new Rect(124,y+42,54,40),"Der.")) d.y-=1;
        if(Event.current.type==EventType.Repaint) touchMove=d;
        if(GUI.Button(new Rect(Screen.width-121,y+23,113,52),"Pulso / E")) Interact();
    }
    void OnDestroy() {
        if(world!=null) Destroy(world.gameObject);
        foreach(var m in materials) if(m!=null) Destroy(m);
    }
}
