// Pruebas de la lógica pura. Compilar FpsStats32.cs + TestFpsStats32.cs, no Unity.
using System;
using System.Collections.Generic;
using System.Linq;
using IA32.QA;
public static class TestFpsStats32 {
    static int count=0;
    static void Check(string name,bool ok) {
        if(!ok) throw new Exception("FALLO: "+name);
        count++; Console.WriteLine("OK "+name);
    }
    static bool Near(double? a,double b) {return a.HasValue && Math.Abs(a.Value-b)<1e-8;}
    static void Reject(string name,Action act) {
        try { act(); } catch(ArgumentException) { Check(name,true); return; }
        Check(name,false);
    }
    public static int Main() {
        try {
            var q=FpsStats32.Compute(new double[0]);
            Check("vacío usa nulos",q.Count==0 && q.Fps==null && q.P50Ms==null && q.P95Ms==null && q.P99Ms==null && q.ToJson().Contains("\"fps\":null"));
            q=FpsStats32.Compute(new[]{0.016,0.016,0.016});
            Check("constante",Near(q.P50Ms,16)&&Near(q.P95Ms,16)&&Near(q.P99Ms,16)&&Near(q.Fps,62.5));
            q=FpsStats32.Compute(Enumerable.Range(1,100).Reverse().Select(x=>x/1000.0));
            Check("nearest rank 1..100 ms",Near(q.P50Ms,50)&&Near(q.P95Ms,95)&&Near(q.P99Ms,99));
            q=FpsStats32.Compute(new[]{Double.NaN,Double.PositiveInfinity,Double.NegativeInfinity,0,-1,1e300,Double.Epsilon,0.05});
            Check("NaN/inf/zero/negativo/gigante/subnormal",q.Count==1 && q.Invalid==7 && Near(q.Fps,20) && !q.ToJson().Contains("NaN")&&!q.ToJson().Contains("Infinity"));
            q=FpsStats32.Compute(new[]{0.03,0.05,0.04,0.08});
            Check("FPS N/suma 4/.2",q.Count==4 && Near(q.Seconds,.2) && Near(q.Fps,20));
            Reject("límite 0",()=>new FpsSession32(0,10,0,0,true));
            Reject("duración infinita",()=>new FpsSession32(0,Double.PositiveInfinity,0,100,true));
            Reject("límite sobre tope",()=>new FpsSession32(0,10,0,FpsStats32.HardMaxSamples+1,true));
            Reject("entrada pura sobre tope",()=>FpsStats32.Compute(Enumerable.Repeat(.01,FpsStats32.HardMaxSamples+1)));
            var s=new FpsSession32(0,8,.2,3,true);
            s.Tick(.01,.01); // primer delta omitido
            s.Tick(.02,Double.NaN); // inválido antes de warmup
            s.Tick(.12,.10); s.Tick(.22,.10); // warmup
            s.Tick(.27,.05);
            Check("warmup y dt inválido",s.Result().Count==1 && s.Result().Invalid==1);
            s.SetActive(false);s.Tick(.5,.23);s.SetActive(true);s.Tick(1,.50);
            Check("retorno de foco omitido",s.Result().Count==1);
            s.Tick(1.05,.05);s.Tick(1.10,.05);
            Check("tope muestras",!s.Running && s.Reason=="sample_limit" && s.Result().Count==3);
            var f=new FpsSession32(0,1,0,50,false);
            f.Tick(.1,.1);f.SetActive(true);f.Tick(.3,.2);f.Tick(.4,.1);
            Check("foco inicial",f.Result().Count==1);
            f.SetActive(false);f.Tick(1.1,.7);
            Check("tope duración incluso pausado",!f.Running&&f.Reason=="duration"&&f.Result().Count==1);
            var m=new FpsSession32(0,1,0,3,true);
            m.Stop(); Check("parada manual sin autoescritura",m.ResultJson().Contains("\"reason\":\"manual\""));
            Console.WriteLine("APROBADAS "+count+" comprobaciones");return 0;
        } catch(Exception e) {Console.Error.WriteLine(e.Message);return 1;}
    }
}
