using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using UnityEngine.Rendering;
using Stopwatch = System.Diagnostics.Stopwatch;

// Candidato: implementar sobre selector/controlador reales en copia privada.
public abstract class AdaptadorQAArtistas32 : MonoBehaviour {
 public abstract int Cantidad { get; }
 public abstract int SeleccionActiva { get; }
 public abstract int MundosActivos { get; }
 public abstract bool Portada { get; }
 public abstract bool Estable { get; }
 public abstract Vector3 PosicionJugador { get; }
 public abstract bool AudioAutorizado(int i);
 public abstract string IdEsperado(int i);
 public abstract bool EsMusica(AudioSource fuente);
 public abstract string IdReal(AudioSource fuente);
 public abstract void Abrir(int i);
 public abstract void VerPortada();
 public abstract void VolverAlMundo();
 public abstract bool PrepararRecorrido();
 public abstract void EntradaPrueba(Vector2 ejes, bool salto);
 public abstract bool ContactoObstaculo { get; }
 public abstract bool SobrepasoObstaculo { get; }
 public abstract bool EnSuelo { get; }
}
public sealed class QAArtistas32 : MonoBehaviour {
 [SerializeField] AdaptadorQAArtistas32 a;
 [SerializeField] Vector2 entradaLibre = new Vector2(0,1), entradaObstaculo = new Vector2(0,1);
 [SerializeField] float toleranciaPosicion = .03f, segundosBenchmark = 12f, tiempoMaximo = 10f;
 static double Reloj() => Stopwatch.GetTimestamp()/(double)Stopwatch.Frequency;
 bool fallo, recorridoActivo;
 void Exigir(bool ok,string contexto){ if(!ok){fallo=true;throw new InvalidOperationException("QA32 FALLO: "+contexto);} }
 IEnumerator Esperar(Func<bool> condicion,string nombre){
   double fin=Reloj()+tiempoMaximo; while(!condicion() && Reloj()<fin && !fallo) yield return null;
   Exigir(!fallo&&condicion(),nombre);
 }
 AudioSource[] Musica() => FindObjectsByType<AudioSource>(FindObjectsInactive.Exclude,FindObjectsSortMode.None).Where(s=>s.isActiveAndEnabled&&s.isPlaying&&a.EsMusica(s)).ToArray();
 void VerificarAudio(int i){ var f=Musica(); Exigir(f.Length<=1,"dos canciones simultáneas"); if(!a.AudioAutorizado(i)){Exigir(f.Length==0,"audio no autorizado/previo activo");Debug.Log("QA32 audio OMITIDO: "+i);return;} Exigir(f.Length==1 && a.IdReal(f[0])==a.IdEsperado(i),"canción equivocada o ausente"); }
 void Update(){ if(recorridoActivo&&!fallo&&a!=null&&Musica().Length>1){fallo=true;Debug.LogError("QA32 FALLO: dos canciones simultáneas durante transición");a.EntradaPrueba(Vector2.zero,false);} }
 IEnumerator Start(){
   Exigir(a!=null && a.Cantidad==6,"adaptador o seis entradas");
   recorridoActivo=true;
   for(int i=0;i<a.Cantidad;i++){
    int indice=i; a.Abrir(indice); yield return Esperar(()=>a.Estable&&!a.Portada&&a.SeleccionActiva==indice,"selección "+indice);
    Exigir(!fallo&&a.MundosActivos==1,"más de un mundo activo");
    Exigir(FindObjectsByType<AudioListener>(FindObjectsInactive.Exclude,FindObjectsSortMode.None).Count(l=>l.isActiveAndEnabled)==1,"AudioListener único");
    if(a.AudioAutorizado(indice)) yield return Esperar(()=>Musica().Length==1,"inicio de música "+indice); VerificarAudio(indice);
    var p=a.PosicionJugador; a.VerPortada(); yield return Esperar(()=>a.Portada&&a.Estable,"retorno portada"); Exigir(Musica().Length==0,"música de mundo no detenida");
    a.VolverAlMundo(); yield return Esperar(()=>!a.Portada&&a.Estable&&a.SeleccionActiva==indice,"volver a escena"); Exigir(Vector3.Distance(p,a.PosicionJugador)<=toleranciaPosicion,"posición no conservada");
   }
   if(a.PrepararRecorrido()){
    yield return Esperar(()=>a.Estable&&a.EnSuelo,"recorrido preparado"); var inicio=a.PosicionJugador;
    yield return Mover(entradaLibre,1f); Exigir(Vector3.Distance(inicio,a.PosicionJugador)>.2f,"movimiento libre");
    yield return Mover(entradaObstaculo,2f); Exigir(a.ContactoObstaculo&&!a.SobrepasoObstaculo,"colisión y no atravesar obstáculo");
    var y=a.PosicionJugador.y; a.EntradaPrueba(Vector2.zero,true); yield return null; a.EntradaPrueba(Vector2.zero,false);
    yield return Esperar(()=>a.PosicionJugador.y>y+.1f,"salto levantó"); yield return Esperar(()=>a.EnSuelo,"aterrizaje");
   } else Debug.Log("QA32 RECORRIDO OMITIDO: falta ruta real en copia");
   yield return Medir(); recorridoActivo=false; Exigir(!fallo,"fallo detectado en prueba"); Debug.Log("QA32 FIN; revisar OMITIDOS y limitaciones antes de aprobar");
 }
 IEnumerator Mover(Vector2 ejes,float seg){ double fin=Reloj()+seg; try{ while(Reloj()<fin&&!fallo){a.EntradaPrueba(ejes,false);yield return null;} } finally{a.EntradaPrueba(Vector2.zero,false);} }
 static double Percentil(List<double> s,double p)=>s[Mathf.Clamp((int)Math.Ceiling(s.Count*p)-1,0,s.Count-1)];
 IEnumerator Medir(){
   if(Application.isBatchMode||SystemInfo.graphicsDeviceType==GraphicsDeviceType.Null||Time.captureFramerate!=0||!Application.isFocused){Debug.Log("QA32 BENCHMARK OMITIDO: no es Play gráfico enfocado y en tiempo real");yield break;}
   yield return Mover(entradaLibre,2f);
   var ms=new List<double>(1024); double inicio=Reloj(), ultimo=inicio; int frame=Time.frameCount, huecos=0;
   try{ while(Reloj()-inicio<segundosBenchmark&&!fallo){ if(!Application.isFocused||Time.timeScale!=1f)break; a.EntradaPrueba(entradaLibre,false); yield return null; double ahora=Reloj(); if(Time.frameCount==frame+1)ms.Add((ahora-ultimo)*1000d); else huecos++; ultimo=ahora;frame=Time.frameCount; } } finally{a.EntradaPrueba(Vector2.zero,false);}
   if(ms.Count<10||huecos>0||Reloj()-inicio<segundosBenchmark){Debug.LogWarning("QA32 BENCHMARK INCONCLUSO: pocas muestras o pérdida de foco/cadencia");yield break;}
   double media=ms.Average(); ms.Sort(); Debug.Log($"QA32 intervalo de frames Unity (NO presentación pantalla) n={ms.Count} fps-equivalente={1000d/media:F1} p50={Percentil(ms,.5):F1} p95={Percentil(ms,.95):F1} p99={Percentil(ms,.99):F1} ms; calidad={QualitySettings.names[QualitySettings.GetQualityLevel()]} res={Screen.width}x{Screen.height} vSync={QualitySettings.vSyncCount} target={Application.targetFrameRate} GPU={SystemInfo.graphicsDeviceName}");
 }
}
