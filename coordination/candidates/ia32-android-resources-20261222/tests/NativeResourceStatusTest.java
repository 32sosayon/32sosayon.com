package com.sosayon.ia32;
import java.util.HashMap;
import java.util.Map;
final class NativeResourceStatusTest {
    static int pass;
    static void check(boolean v,String name){if(!v)throw new AssertionError(name);}
    static void test(String name,Runnable r){r.run();pass++;System.out.println("PASS "+name);}
    static final long T=1_700_000_000_000L,E=100_000L;
    static Map<String,Object> f(long seq,long wall){
        Map<String,Object> x=new HashMap<>();
        x.put("schema","ia32.resource.v1");x.put("boot_id","boot00001");x.put("seq",seq);x.put("observed_at_ms",wall);
        x.put("cpu_pct",50.5);x.put("mem_available_bytes",3_000_000_000L);x.put("mem_total_bytes",6_000_000_000L);
        x.put("disk_available_bytes",17_000_000_000L);x.put("load_per_cpu",.7);x.put("unity_active",false);
        x.put("mode","normal");x.put("quota_pct",40);x.put("desired_quota_pct",40);
        x.put("turbo_expires_at_ms",null);x.put("turbo_allowed",false);x.put("last_request_id",null);
        return x;
    }
    static NativeResourceStatus c(){NativeResourceStatus c=new NativeResourceStatus();c.bindVerifiedSource("boot00001");return c;}
    public static void main(String[] args){
        test("offline no metrics",()->{NativeResourceStatus s=new NativeResourceStatus();check(!s.accept(f(1,T),T,E),"accept offline");
            check(s.display(T,E).contains("Acer desconectado")&&!s.display(T,E).contains("50.5"),"fake CPU");});
        test("strict keys and schema",()->{Map<String,Object> x=f(1,T);x.put("extra",true);check(NativeResourceStatus.validate(x,T)==null,"extra");
            x=f(1,T);x.remove("quota_pct");check(NativeResourceStatus.validate(x,T)==null,"missing");
            x=f(1,T);x.put("schema","ia32.v0");check(NativeResourceStatus.validate(x,T)==null,"schema");});
        test("strict numerics",()->{for(Object value:new Object[]{"20",Double.NaN,Double.POSITIVE_INFINITY,101,-1,true}){
            Map<String,Object>x=f(1,T);x.put("cpu_pct",value);check(NativeResourceStatus.validate(x,T)==null,"cpu "+value);}
            Map<String,Object>x=f(1,T);x.put("seq",1.25);check(NativeResourceStatus.validate(x,T)==null,"fractional seq");
            x=f(1,T);x.put("seq",9_007_199_254_740_992L);check(NativeResourceStatus.validate(x,T)==null,"unsafe seq");
            x=f(1,T);x.put("mem_available_bytes",7_000_000_000L);check(NativeResourceStatus.validate(x,T)==null,"RAM");});
        test("verified mode only",()->{
            Map<String,Object>x=f(1,T);x.put("mode","protegido");check(NativeResourceStatus.validate(x,T)==null,"noncontract");
            x=f(1,T);x.put("quota_pct",80);check(NativeResourceStatus.validate(x,T)==null,"mismatch");
            x=f(1,T);x.put("mode",null);check(NativeResourceStatus.validate(x,T)==null,"unverified mismatch");
            x.put("quota_pct",null);x.put("desired_quota_pct",80);NativeResourceStatus s=c();check(s.accept(x,T,E),"unknown snapshot");
            check(s.display(T,E).contains("Modo sin confirmar")&&s.display(T,E).contains("Cuota confirmada: —"),"unknown effective");});
        test("old/future samples",()->{
            check(NativeResourceStatus.validate(f(1,T-15001),T)==null,"old");
            check(NativeResourceStatus.validate(f(1,T+1001),T)==null,"future");
            check(NativeResourceStatus.validate(f(1,T-15000),T)!=null,"fresh boundary");});
        test("boot replay and disconnect",()->{
            NativeResourceStatus s=c();check(s.accept(f(1,T),T,E),"valid");
            Map<String,Object>x=f(1,T);x.put("cpu_pct",99);check(!s.accept(x,T,E)&&s.display(T,E).contains("50.5"),"replay");
            x=f(2,T);x.put("boot_id","boot00002");check(!s.accept(x,T,E)&&s.fresh(T,E)==null,"wrong boot");
            s.disconnect();s.bindVerifiedSource("boot00001");check(!s.accept(f(1,T),T,E),"same boot replay");
            s.bindVerifiedSource("boot00002");x=f(0,T);x.put("boot_id","boot00002");check(s.accept(x,T,E),"new boot");});
        test("immutable projection and stale elapsed",()->{
            NativeResourceStatus s=c();Map<String,Object>x=f(1,T);check(s.accept(x,T,E),"valid");x.put("cpu_pct",99);
            check(s.display(T,E).contains("50.5"),"mutable");check(s.display(T+100,E+15001).contains("Sin telemetría reciente"),"elapsed freshness");
            check(!s.display(T+100,E+15001).contains("50.5"),"stale metrics");});
        test("wall freshness and rollback",()->{
            NativeResourceStatus s=c();check(s.accept(f(1,T),T,E),"accept");check(s.fresh(T+15001,E+1)==null,"wall expiry");
            s=c();check(s.accept(f(1,T),T,E),"accept");check(s.fresh(T-1,E+1)==null,"rollback");});
        test("turbo age and expiry",()->{
            Map<String,Object>x=f(1,T);x.put("mode","turbo");x.put("quota_pct",80);x.put("turbo_expires_at_ms",T+300001);
            check(NativeResourceStatus.validate(x,T)==null,"lease cap");x.put("turbo_expires_at_ms",T+1000);
            NativeResourceStatus s=c();check(s.accept(x,T,E),"lease");check(s.display(T,E).contains("Modo verificado: turbo"),"turbo mode");
            String expired=s.display(T+1001,E+1001);check(expired.contains("Turbo vencido")&&expired.contains("Cuota confirmada: —"),"expired mode");});
        test("unknown metrics no zero substitution",()->{
            Map<String,Object>x=f(1,T);for(String k:new String[]{"cpu_pct","mem_available_bytes","load_per_cpu","unity_active"})x.put(k,null);
            NativeResourceStatus s=c();check(s.accept(x,T,E),"nullable");String d=s.display(T,E);
            check(d.contains("CPU —")&&d.contains("Carga/núcleo —")&&d.contains("Unity —")&&!d.contains("CPU 0"),"unknown");});
        System.out.println("PASS "+pass+" grupos JVM de lógica; no APK, no dispositivo, no ejecución de modelo.");
    }
}
