using System;
using System.IO;
using UnityEngine;

namespace Rutas {
  public sealed class Frontier : MonoBehaviour {
    World world;
    CharacterController player;
    Transform eyes, town;
    GameObject[] npc;
    Light sun;
    string log="Habla con los habitantes o busca trabajo en el terminal.";
    string panel="";
    bool chamber, travelling;
    float pitch, yaw, fall;
    double arriveAt;
    Direction destination;
    Vector3 returnAt;
    Vector2 scroll;
    GUIStyle body, title, dash, option;
    Material groundMat, roadMat, wallMat, roofMat, terminalMat, guideMat, darkMat, lightMat, busMat, grayMat;
    readonly Vector3[] anchors={new Vector3(0,0,-14),new Vector3(-10,0,0),new Vector3(14,0,9),new Vector3(0,0,9),new Vector3(-17,0,12)};
    readonly string[] roleNames={"Iara · Chofer","Nara · Guardiana","Mako · Mecánica"};
    bool recovered;
    string OriginalPath => Path.Combine(Application.persistentDataPath,"rutas-del-umbral-v1.json");
    string SavePath => recovered?Path.Combine(Application.persistentDataPath,"rutas-del-umbral-recuperada-v1.json"):OriginalPath;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    static void Boot() {
      if(FindObjectOfType<Frontier>()==null) new GameObject("Rutas del Umbral").AddComponent<Frontier>();
    }
    void Awake() {
      try {
        if(File.Exists(OriginalPath)){
          if(new FileInfo(OriginalPath).Length>=8_000_000)throw new IOException();
          var data=JsonUtility.FromJson<Save>(File.ReadAllText(OriginalPath));
          if(data==null)throw new IOException();
          world=new World(data);
        }
      } catch(Exception) { recovered=true;log="La partida anterior no se pudo leer. La nueva se guarda aparte.";
        try { if(File.Exists(SavePath)&&new FileInfo(SavePath).Length<8_000_000)world=new World(JsonUtility.FromJson<Save>(File.ReadAllText(SavePath))); } catch(Exception) { }
      }
      if(world==null)world=new World();
      var existing=Camera.main;if(existing)existing.gameObject.SetActive(false);
      groundMat=Mat(new Color(.32f,.33f,.24f));roadMat=Mat(new Color(.30f,.30f,.30f));
      wallMat=Mat(new Color(.80f,.66f,.43f));roofMat=Mat(new Color(.37f,.23f,.18f));
      terminalMat=Mat(new Color(.12f,.26f,.29f));guideMat=Mat(new Color(.40f,.69f,.56f));
      darkMat=Mat(new Color(.085f,.13f,.19f));lightMat=Mat(new Color(1f,.73f,.36f));
      grayMat=Mat(new Color(.36f,.42f,.44f));busMat=Mat(new Color(.75f,.45f,.17f));
      var anchor=new GameObject("Explorador");player=anchor.AddComponent<CharacterController>();player.height=1.8f;player.radius=.32f;player.center=Vector3.up*.90f;
      eyes=new GameObject("Vista").transform;eyes.SetParent(player.transform,false);eyes.localPosition=Vector3.up*1.57f;
      var c=eyes.gameObject.AddComponent<Camera>();c.fieldOfView=68;c.farClipPlane=160;c.clearFlags=CameraClearFlags.SolidColor;
      eyes.gameObject.AddComponent<AudioListener>();
      sun=new GameObject("Sol").AddComponent<Light>();sun.type=LightType.Directional;sun.transform.rotation=Quaternion.Euler(37,-34,0);
      RenderSettings.fog=true;RenderSettings.fogMode=FogMode.Linear;RenderSettings.fogStartDistance=36;RenderSettings.fogEndDistance=95;
      Scene(false);
      SetPanel("inicio");
    }
    Material Mat(Color color) {
      var shader=Shader.Find("Standard"); if(!shader) shader=Shader.Find("Diffuse");
      var m=new Material(shader);m.color=color;m.SetFloat("_Glossiness",.13f);return m;
    }
    GameObject Box(string label,Vector3 pos,Vector3 size,Material mat,bool solid=true,PrimitiveType type=PrimitiveType.Cube) {
      var g=GameObject.CreatePrimitive(type);g.name=label;g.transform.SetParent(town,false);
      g.transform.position=pos;g.transform.localScale=size;g.GetComponent<Renderer>().sharedMaterial=mat;
      if(!solid){var coll=g.GetComponent<Collider>();if(coll)coll.enabled=false;}return g;
    }
    void Label(Vector3 p,string text,Color color) {
      var g=new GameObject(text);g.transform.SetParent(town,false);g.transform.position=p;
      var t=g.AddComponent<TextMesh>();t.text=text;t.anchor=TextAnchor.MiddleCenter;t.alignment=TextAlignment.Center;t.characterSize=.2f;t.fontSize=46;t.color=color;
    }
    Vector3 P(float a,float b,float c) => new Vector3(a,b,c);
    void MoveTo(Vector3 where) {
      player.enabled=false;player.transform.position=where;player.enabled=true;yaw=0;pitch=0;fall=0;
      player.transform.rotation=Quaternion.identity;eyes.localRotation=Quaternion.identity;
    }
    void Scene(bool secret) {
      if(town){town.gameObject.SetActive(false);Destroy(town.gameObject);}
      town=new GameObject(secret?"Bóveda":"Pueblo").transform;chamber=secret;npc=null;
      if(secret) {
        Box("Flanco",P(0,-.5f,8),P(20,1,32),darkMat);
        Box("Pared este",P(8,2,8),P(1,5,26),grayMat);Box("Pared oeste",P(-8,2,8),P(1,5,26),grayMat);
        Box("Muro del eco",P(0,2,20),P(17,5,1),grayMat);
        for(int i=0;i<7;i++){Box("Plinto",P(-6+i*2,1,16),P(.6f,2,.6f),terminalMat);Box("Baliza",P(-6+i*2,2.3f,16),P(.34f,.34f,.34f),lightMat,false,PrimitiveType.Sphere);}
        Box("Señal enterrada",P(0,.65f,12),P(2,1.3f,1.5f),busMat);
        Label(P(0,2.45f,12),"RESONADOR",new Color(1,.88f,.58f));
        Label(P(0,1.5f,-2),"SALIDA",Color.white);MoveTo(P(0,.08f,-.9f));Lighting();return;
      }
      Town t=world.Current;
      groundMat.color=t.climate==District.Costa?new Color(.37f,.43f,.31f):t.climate==District.Altiplano?new Color(.49f,.35f,.24f):t.climate==District.Bosque?new Color(.25f,.36f,.25f):new Color(.54f,.46f,.37f);
      Box("Suelo",P(0,-.52f,0),P(94,1,94),groundMat);
      Box("Camino",P(0,-.02f,0),P(7,.05f,75),roadMat,false);
      Box("Cruce",P(0,.015f,9),P(68,.04f,5),roadMat,false);
      for(int i=-8;i<9;i++)Box("Demarcación",P(0,.045f,i*4),P(.12f,.012f,1.5f),lightMat,false);
      for(int i=0;i<28;i++) {
        var seed=t.sector;
        int side=i%2==0?-1:1;float x=side*(21+(int)(world.Sample(seed,i+220)%18));
        float z=-33+(i/2)*5f;float h=2+(world.Sample(seed,i+120)%50)*.1f;
        Box("Vivienda",P(x,h*.5f,z),P(4.5f,h,3.8f),wallMat);
        Box("Techo",P(x,h+.18f,z),P(5,.36f,4.15f),roofMat);
        Box("Ventana",P(x-side*2.3f,h*.56f,z),P(.045f,.65f,1.35f),terminalMat,false);
      }
      Building("TALLER",anchors[1],terminalMat);Building("ARCHIVO",anchors[2],grayMat);Building("DEPÓSITO",anchors[4],wallMat);
      Box("Borde",P(0,.09f,9),P(5,.16f,3),grayMat,false);
      Box("El toldo",P(0,2.7f,-14),P(6,.22f,4),terminalMat,false);
      Box("Pilar del terminal",P(-2.8f,1.4f,-14),P(.18f,2.8f,.18f),grayMat);
      Box("Pilar del terminal",P(2.8f,1.4f,-14),P(.18f,2.8f,.18f),grayMat);
      Label(P(0,3.2f,-14),"TERMINAL",Color.white);
      Box("Carrocería bus",P(5,1.14f,-15),P(2.55f,2.15f,6.6f),busMat);
      Box("Cristal frontal",P(5,1.65f,-11.65f),P(2.13f,.71f,.06f),darkMat,false);
      for(int i=-2;i<=2;i++)for(int j=-1;j<=1;j+=2)Box("Ventana bus",P(5+1.29f*j,1.64f,-15+i*.96f),P(.035f,.58f,.68f),darkMat,false);
      for(int j=-1;j<=1;j+=2)for(int i=-1;i<=1;i+=2){
        var wheel=Box("Neumático",P(5+1.26f*j,.43f,-15+i*1.95f),P(.86f,.18f,.86f),darkMat,false,PrimitiveType.Cylinder);
        wheel.transform.rotation=Quaternion.Euler(0,0,90);
      }
      Label(P(0,2.6f,9),t.name.ToUpperInvariant(),new Color(.94f,.88f,.67f));
      Box("Portón discreto",P(14,.65f,14.5f),P(1.5f,1.3f,.30f),darkMat);
      npc=new GameObject[3];
      for(int i=0;i<npc.Length;i++)npc[i]=Box(roleNames[i],Vector3.zero,P(.57f,.86f,.57f),i==0?lightMat:i==1?guideMat:busMat,false,PrimitiveType.Capsule);
      MoveTo(P(0,.08f,-19));RefreshNpc();Lighting();
    }
    void Building(string name,Vector3 p,Material m) {
      var c=p+P(0,1.6f,-2);Box(name,c,P(6,3.2f,3.6f),m);Box("Alero",c+P(0,1.66f,0),P(6.35f,.25f,4),roofMat);
      Label(p+P(0,2.25f,-.13f),name,Color.white);
    }
    void RefreshNpc() {
      if(npc==null)return;
      for(int i=0;i<npc.Length;i++)npc[i].transform.position=anchors[(int)world.Where((Role)i)]+P(-1.3f+1.3f*i,.88f,1.2f);
    }
    void Lighting() {
      var phase=world.TimePhase;bool night=chamber||phase==Phase.Noche;
      Color sky=chamber?new Color(.055f,.073f,.115f):night?new Color(.075f,.10f,.19f):
         phase==Phase.Dia?new Color(.50f,.63f,.66f):new Color(.62f,.45f,.34f);
      eyes.GetComponent<Camera>().backgroundColor=sky;RenderSettings.fogColor=sky;
      RenderSettings.ambientLight=night?new Color(.35f,.40f,.55f):new Color(.65f,.67f,.70f);
      sun.intensity=night?.46f:1.08f;sun.color=night?new Color(.65f,.77f,1f):new Color(1,.83f,.63f);
    }
    void SetPanel(string p) {
      panel=p;Cursor.lockState=p==""?CursorLockMode.Locked:CursorLockMode.None;Cursor.visible=p!="";
    }
    float Dist(Vector3 a) {Vector3 p=player.transform.position;p.y=0;a.y=0;return Vector3.Distance(p,a);}
    string Near() {
      if(chamber)return Dist(P(0,0,12))<2.8f?"resonador":Dist(P(0,0,-2))<2.15f?"salida":"";
      if(Dist(P(14,0,14.5f))<2.8f)return "dial";
      for(int i=0;i<(npc?.Length??0);i++)if(Dist(npc[i].transform.position)<1.7f)return "npc"+i;
      if(Dist(anchors[0])<4.5f)return "terminal";
      if(Dist(anchors[4])<2.8f)return "deposito";return "";
    }
    void Interact() {
      var n=Near();if(n=="salida"){Scene(false);MoveTo(returnAt);return;}
      if(n=="deposito"){log=world.Contract(Place.Deposito);SaveGame();return;}
      if(n!="")SetPanel(n);
    }
    bool SaveGame() {
      try {
        var temp=SavePath+".tmp";
        File.WriteAllText(temp,JsonUtility.ToJson(world.State));
        if(File.Exists(SavePath))File.Replace(temp,SavePath,SavePath+".bak");else File.Move(temp,SavePath);
        return true;
      } catch(Exception) { log+=" No se pudo guardar la partida.";return false; }
    }
    void Update() {
      if(travelling) {
        if(Time.unscaledTimeAsDouble>=arriveAt) {
          string arrival=world.Ride(destination,out bool moved);travelling=false;if(moved)Scene(false);
          log=arrival;SetPanel("");SaveGame();
        }
        return;
      }
      if(Input.GetKeyDown(KeyCode.Escape)) {SetPanel(panel==""?"diario":"");return;}
      if(panel!="")return;
      if(Input.GetKeyDown(KeyCode.J)) {SetPanel("diario");return;}
      if(Input.GetKeyDown(KeyCode.E)) {Interact();return;}
      yaw+=Input.GetAxisRaw("Mouse X")*2.4f;pitch=Mathf.Clamp(pitch-Input.GetAxisRaw("Mouse Y")*2.4f,-76,76);
      eyes.localRotation=Quaternion.Euler(pitch,0,0);player.transform.rotation=Quaternion.Euler(0,yaw,0);
      int move=(Input.GetKey(KeyCode.W)||Input.GetKey(KeyCode.UpArrow)?1:0)-(Input.GetKey(KeyCode.S)||Input.GetKey(KeyCode.DownArrow)?1:0);
      int strafe=(Input.GetKey(KeyCode.D)||Input.GetKey(KeyCode.RightArrow)?1:0)-(Input.GetKey(KeyCode.A)||Input.GetKey(KeyCode.LeftArrow)?1:0);
      Vector3 step=(player.transform.forward*move+player.transform.right*strafe).normalized;
      if(player.isGrounded)fall=-.55f;else fall-=14*Time.deltaTime;
      step*=Input.GetKey(KeyCode.LeftShift)?6.2f:3.8f;step.y=fall;player.Move(step*Time.deltaTime);
      if(player.transform.position.y< -9f||Mathf.Abs(player.transform.position.x)>44||Mathf.Abs(player.transform.position.z)>44)
        MoveTo(chamber?P(0,.08f,-.9f):P(0,.08f,-19));
    }
    void Styles() {
      if(body!=null)return;
      body=new GUIStyle(GUI.skin.label){wordWrap=true,fontSize=17};title=new GUIStyle(body){fontSize=25,fontStyle=FontStyle.Bold};
      dash=new GUIStyle(body){fontSize=15};option=new GUIStyle(GUI.skin.button){fontSize=16,wordWrap=true,padding=new RectOffset(13,13,9,9)};
    }
    bool Button(string s) => GUILayout.Button(s,option,GUILayout.MinHeight(40));
    void Tick() {RefreshNpc();Lighting();SaveGame();}
    void OnGUI() {
      Styles();
      GUILayout.BeginArea(new Rect(12,12,Mathf.Min(Screen.width-24,420),132),GUI.skin.box);
      GUILayout.Label("RUTAS DEL UMBRAL  /  "+world.Current.name.ToUpperInvariant(),dash);
      GUILayout.Label(world.RealmName()+" · "+world.Current.climate+" · "+world.Clock+" · "+world.State.credits+" boletos · "+world.State.fragments+" señales",dash);
      GUILayout.Label(log,body);GUILayout.EndArea();
      if(panel=="") {
        GUI.Label(new Rect(Screen.width/2-8,Screen.height/2-16,22,26),"+",body);
        string n=Near();
        GUILayout.BeginArea(new Rect(12,Screen.height-65,Mathf.Min(590,Screen.width-24),54),GUI.skin.box);
        GUILayout.Label(n==""?"WASD / ratón · E interactuar · J bitácora · Esc pausa":"E · "+(n.StartsWith("npc")?roleNames[n[3]-'0']:n=="dial"?"Revisar portón":n),body);
        GUILayout.EndArea();return;
      }
      float width=Mathf.Min(510,Screen.width-24),height=Mathf.Min(515,Screen.height-153);
      GUILayout.BeginArea(new Rect((Screen.width-width)/2,Mathf.Max(136,(Screen.height-height)/2),width,height),GUI.skin.box);
      scroll=GUILayout.BeginScrollView(scroll);
      if(travelling){
        GUILayout.Label("En ruta",title);GUILayout.Label("El bus sale hacia "+world.Describe(world.State.current.Next(destination)).name+".",body);
      } else if(panel=="inicio"){
        GUILayout.Label("Rutas del Umbral",title);GUILayout.Label("El último bus transporta algo más que pasajeros. Gana boletos, descubre los turnos de tres habitantes y decide qué hacer con la señal enterrada.",body);
        if(Button("Entrar al pueblo"))SetPanel("");
      } else if(panel=="terminal"){
        GUILayout.Label("Tablón de rutas",title);
        foreach(Direction d in Enum.GetValues(typeof(Direction))) {
          var t=world.Describe(world.State.current.Next(d));
          if(Button(d+" · "+t.name+" · "+world.Fare(d)+" boletos · sale en "+world.Departure(d)+" min")){
            if(world.State.credits>=world.Fare(d)){destination=d;travelling=true;arriveAt=Time.unscaledTimeAsDouble+1.5;SetPanel("viaje");break;}
            log="No alcanzan los boletos. Puedes tomar un encargo.";
          }
        }
        if(!travelling && Button("Consultar encargos")){log=world.Contract(Place.Terminal);Tick();}
      } else if(panel.StartsWith("npc") && panel.Length==4){
        int i=panel[3]-'0';GUILayout.Label(roleNames[i],title);
        GUILayout.Label("Turno: "+world.Where((Role)i)+" · Confianza local: "+world.Local(false).trust,body);
        if(Button("Conversar")){log=world.Talk((Role)i,NpcAction.Hablar);Tick();}
        if(Button("Ayudar con un encargo")){log=world.Talk((Role)i,NpcAction.Ayudar);Tick();}
        if(Button("Pagar por la pista (2 boletos)")){log=world.Talk((Role)i,NpcAction.Sobornar);Tick();}
      } else if(panel=="dial"){
        GUILayout.Label("Portón sin nombre",title);GUILayout.Label("El dial tiene cuatro símbolos. Revisa tu bitácora y la hora.",body);
        for(int i=0;i<World.Glyphs.Length;i++)if(Button(World.Glyphs[i])){
          log=world.Unlock(i,out bool opened);if(opened){returnAt=player.transform.position;Scene(true);SetPanel("");}Tick();break;
        }
      } else if(panel=="resonador"){
        GUILayout.Label("El resonador",title);GUILayout.Label("Devuelve la señal al pueblo o llévate el fragmento. La decisión queda guardada.",body);
        if(world.Local(false).ending==0){
          if(Button("Restaurar para el pueblo")){log=world.Resolve(false);Tick();}
          else if(Button("Conservar el fragmento")){log=world.Resolve(true);Tick();}
        } else {
          GUILayout.Label("Tu decisión ya quedó registrada.",body);
          if(Button("Cruzar al siguiente mundo")){log=world.CrossRealm(1,out bool moved);if(moved){Scene(false);SetPanel("");}Tick();}
        }
      } else if(panel=="diario"){
        GUILayout.Label("Bitácora · ["+world.State.current.Key+"]",title);GUILayout.Label(world.Journal(),body);
        var local=world.Local(false);if(local.contract==1)GUILayout.Label("Encargo pendiente: lleva la cinta de señales al depósito.",body);
        GUILayout.Label("Chofer: "+world.Where(Role.Chofer)+" · Guardiana: "+world.Where(Role.Guardiana)+" · Mecánica: "+world.Where(Role.Mecanica),body);
        if(!chamber&&Button("Esperar una hora")){log=world.Wait();Tick();}
        if(!chamber&&!world.Realm.IsZero&&Button("Regresar al mundo anterior")){log=world.CrossRealm(-1,out bool moved);if(moved){Scene(false);SetPanel("");}Tick();}
        if(Button("Guardar partida")&&SaveGame())log="Partida guardada.";
      }
      if(!travelling&&panel!="inicio"&&panel!=""&&Button("Volver al juego"))SetPanel("");
      GUILayout.EndScrollView();GUILayout.EndArea();
    }
    void OnApplicationPause(bool paused) {if(paused&&world!=null)SaveGame();}
    void OnApplicationQuit() {if(world!=null)SaveGame();}
  }
}
