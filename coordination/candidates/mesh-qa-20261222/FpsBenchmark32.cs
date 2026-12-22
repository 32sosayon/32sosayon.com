// FpsBenchmark32.cs — adjuntar manualmente; no inicia, cambia calidad ni guarda por sí solo.
using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using UnityEngine;

namespace IA32.QA {
    public sealed class FpsBenchmark32 : MonoBehaviour {
        [SerializeField] private float duracionSegundos=20;
        [SerializeField] private float calentamientoSegundos=2;
        [SerializeField] private int maxMuestras=5000;
        [SerializeField] private string rutaJson="";
        private FpsSession32 session;
        private bool paused=false;
        private static double Now() { return Stopwatch.GetTimestamp()/(double)Stopwatch.Frequency; }

        [ContextMenu("IA32/Iniciar medición manual")]
        public void IniciarManual() {
            if(!Application.isPlaying || !isActiveAndEnabled || (session!=null && session.Running)) return;
            try {
                session=new FpsSession32(Now(),duracionSegundos,calentamientoSegundos,maxMuestras,
                                         Application.isFocused && !paused);
                UnityEngine.Debug.Log("IA32 FPS: medición iniciada manualmente");
            } catch(ArgumentException e) { UnityEngine.Debug.LogError("IA32 FPS: "+e.Message); }
        }
        private void Update() {
            if(session==null || !session.Running) return;
            session.SetActive(Application.isFocused && !paused);
            session.Tick(Now(),Time.unscaledDeltaTime);
            if(!session.Running) UnityEngine.Debug.Log("IA32 FPS: "+session.ResultJson());
        }
        private void OnApplicationFocus(bool focused) {
            if(session!=null) session.SetActive(focused && !paused);
        }
        private void OnApplicationPause(bool isPaused) {
            paused=isPaused;
            if(session!=null) session.SetActive(Application.isFocused && !paused);
        }
        private void OnDisable() { if(session!=null && session.Running) session.Stop(); }
        [ContextMenu("IA32/Detener medición manual")]
        public void DetenerManual() { if(session!=null && session.Running) session.Stop(); }

        [ContextMenu("IA32/Guardar JSON manual")]
        public void GuardarManual() {
            if(session==null || session.Running) {
                UnityEngine.Debug.LogError("IA32 FPS: primero terminar la medición"); return;
            }
            try {
                // Ruta absoluta explícita; no crear carpetas, no sobreescribir.
                if(String.IsNullOrWhiteSpace(rutaJson) || !Path.IsPathRooted(rutaJson) ||
                   !String.Equals(Path.GetExtension(rutaJson),".json",StringComparison.OrdinalIgnoreCase))
                    throw new ArgumentException("Indicar ruta absoluta .json");
                string full=Path.GetFullPath(rutaJson);
                using(var fs=new FileStream(full,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                using(var writer=new StreamWriter(fs,new UTF8Encoding(false))) {
                    writer.WriteLine(session.ResultJson());
                }
                UnityEngine.Debug.Log("IA32 FPS: JSON guardado sin sobrescritura");
            } catch(Exception e) {
                if(!(e is IOException) && !(e is UnauthorizedAccessException) &&
                   !(e is ArgumentException) && !(e is NotSupportedException)) throw;
                UnityEngine.Debug.LogError("IA32 FPS: no guardado: "+e.Message);
            }
        }
    }
}
