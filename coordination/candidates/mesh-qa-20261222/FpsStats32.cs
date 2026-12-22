// FpsStats32.cs — lógica pura, sin dependencias de Unity ni accesos externos.
using System;
using System.Collections.Generic;
using System.Globalization;

namespace IA32.QA {
    public sealed class FpsStats32 {
        public const int HardMaxSamples=60000;
        public const double MinValidDt=0.000001, MaxValidDt=10.0;
        public readonly int Count, Invalid;
        public readonly double Seconds;
        public readonly double? Fps, P50Ms, P95Ms, P99Ms;
        private FpsStats32(int n,int invalid,double seconds,double? fps,double? p50,double? p95,double? p99) {
            Count=n; Invalid=invalid; Seconds=seconds; Fps=fps; P50Ms=p50; P95Ms=p95; P99Ms=p99;
        }
        public static bool Finite(double x) { return !Double.IsNaN(x) && !Double.IsInfinity(x); }
        public static bool ValidDt(double x) { return Finite(x) && x>=MinValidDt && x<=MaxValidDt; }
        private static double Rank(List<double> sorted,double p) {
            int k=(int)Math.Ceiling(p*sorted.Count)-1;
            return sorted[k]*1000.0;
        }
        public static FpsStats32 Compute(IEnumerable<double> input,int priorInvalid=0) {
            if(input==null || priorInvalid<0) throw new ArgumentException("Entrada inválida");
            var data=new List<double>();
            int processed=0, invalid=priorInvalid; double sum=0;
            foreach(double dt in input) {
                if(processed++>=HardMaxSamples) throw new ArgumentException("Exceso de muestras");
                if(!ValidDt(dt)) { if(invalid<Int32.MaxValue) invalid++; continue; }
                data.Add(dt); sum+=dt;
            }
            if(data.Count==0) return new FpsStats32(0,invalid,0,null,null,null,null);
            double fps=data.Count/sum;
            if(!Finite(fps)) fps=Double.NaN;
            data.Sort();
            return new FpsStats32(data.Count,invalid,sum,Finite(fps)?(double?)fps:null,
                                  Rank(data,0.50),Rank(data,0.95),Rank(data,0.99));
        }
        private static string Num(double? x) {
            return x.HasValue && Finite(x.Value)?x.Value.ToString("R",CultureInfo.InvariantCulture):"null";
        }
        public string ToJson() {
            return "{\"samples\":"+Count.ToString(CultureInfo.InvariantCulture)+
                   ",\"invalid\":"+Invalid.ToString(CultureInfo.InvariantCulture)+
                   ",\"seconds\":"+Num(Seconds)+",\"fps\":"+Num(Fps)+",\"p50_ms\":"+Num(P50Ms)+
                   ",\"p95_ms\":"+Num(P95Ms)+",\"p99_ms\":"+Num(P99Ms)+"}";
        }
    }
    public sealed class FpsSession32 {
        public const double HardMaxSeconds=120.0;
        public const double HardMaxWarmup=30.0;
        private readonly List<double> samples=new List<double>();
        private readonly int maxSamples;
        private readonly double start,duration;
        private double last,remainingWarmup;
        private int invalid;
        private bool active,skipNext=true;
        public bool Running {get; private set;}
        public string Reason {get; private set;}
        public FpsSession32(double now,double maxSeconds,double warmup,int sampleLimit,bool focused) {
            if(!FpsStats32.Finite(now) || now<0 || !FpsStats32.Finite(maxSeconds) ||
               maxSeconds<=0 || maxSeconds>HardMaxSeconds || !FpsStats32.Finite(warmup) ||
               warmup<0 || warmup>HardMaxWarmup || warmup>=maxSeconds ||
               sampleLimit<=0 || sampleLimit>FpsStats32.HardMaxSamples)
                throw new ArgumentException("Duración, calentamiento o límite inválido");
            start=last=now; duration=maxSeconds; remainingWarmup=warmup; maxSamples=sampleLimit;
            active=focused; Running=true; Reason="running";
        }
        public void SetActive(bool value) {
            if(active!=value) { active=value; skipNext=true; }
        }
        public void Tick(double now,double dt) {
            if(!Running) return;
            if(!FpsStats32.Finite(now) || now<last) { Stop("clock_invalid"); return; }
            last=now;
            if(now-start>=duration) { Stop("duration"); return; }
            if(!active) return;
            // El primer delta tras iniciar/recuperar foco no pertenece a la ventana.
            if(skipNext) { skipNext=false; return; }
            // No acumular delta inválido ni en el calentamiento.
            if(!FpsStats32.ValidDt(dt)) { if(invalid<Int32.MaxValue) invalid++; return; }
            if(remainingWarmup>0) { remainingWarmup=Math.Max(0,remainingWarmup-dt); return; }
            samples.Add(dt);
            if(samples.Count>=maxSamples) Stop("sample_limit");
        }
        public void Stop() { Stop("manual"); }
        private void Stop(string reason) { if(Running) { Running=false; Reason=reason; } }
        public FpsStats32 Result() { return FpsStats32.Compute(samples,invalid); }
        public string ResultJson() {
            if(Running) throw new InvalidOperationException("Detener antes de obtener resultado final");
            return "{\"schema\":\"ia32.fps.qa.v1\",\"reason\":\""+Reason+"\",\"metrics\":"+Result().ToJson()+"}";
        }
    }
}
