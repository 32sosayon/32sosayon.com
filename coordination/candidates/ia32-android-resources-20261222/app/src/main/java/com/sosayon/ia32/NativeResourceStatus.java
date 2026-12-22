package com.sosayon.ia32;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** Read-only projection of a verified local bridge's decoded JSON. No transport or commands. */
final class NativeResourceStatus {
    static final long FRESH_MS=15_000L, FUTURE_MS=1_000L, TURBO_MS=300_000L, MAX_SAFE=9_007_199_254_740_991L;
    private static final Set<String> KEYS=new HashSet<>(Arrays.asList(
        "schema","boot_id","seq","observed_at_ms","cpu_pct","mem_available_bytes",
        "mem_total_bytes","disk_available_bytes","load_per_cpu","unity_active","mode",
        "quota_pct","desired_quota_pct","turbo_expires_at_ms","turbo_allowed","last_request_id"));
    private static boolean id(Object v) { return v instanceof String && ((String)v).matches("[A-Za-z0-9_-]{8,128}"); }
    private static boolean numeric(Object v) {return v instanceof Byte||v instanceof Short||v instanceof Integer||
        v instanceof Long||v instanceof Float||v instanceof Double;}
    private static boolean bounded(Object v,double max) {
        if(!numeric(v)) return false; double n=((Number)v).doubleValue(); return Double.isFinite(n)&&n>=0&&n<=max;
    }
    private static boolean integer(Object v) {
        if(!bounded(v,MAX_SAFE)) return false;
        double n=((Number)v).doubleValue(); return n==Math.floor(n);
    }
    private static Long l(Object v) {return v==null?null:((Number)v).longValue();}
    private static Double d(Object v) {return v==null?null:((Number)v).doubleValue();}
    private static boolean quota(Object v) {return integer(v)&&(((Number)v).longValue()==25||((Number)v).longValue()==40||((Number)v).longValue()==80);}
    private static boolean optionalLong(Object v) {return v==null||integer(v);}
    private static boolean optionalNumber(Object v,double max) {return v==null||bounded(v,max);}
    private static long modeQuota(String mode) {
        if("protected".equals(mode))return 25; if("normal".equals(mode))return 40; if("turbo".equals(mode))return 80; return -1;
    }

    static final class Snapshot {
        final String boot,mode;
        final long seq,observed,desired;
        final Long memory, total,disk,quota,expires;
        final Double cpu,load;
        final Boolean unity;
        final boolean turboAllowed;
        private Snapshot(Map<String,?> x) {
            boot=(String)x.get("boot_id"); seq=l(x.get("seq")); observed=l(x.get("observed_at_ms"));
            cpu=d(x.get("cpu_pct")); memory=l(x.get("mem_available_bytes")); total=l(x.get("mem_total_bytes"));
            disk=l(x.get("disk_available_bytes")); load=d(x.get("load_per_cpu")); unity=(Boolean)x.get("unity_active");
            mode=(String)x.get("mode"); quota=l(x.get("quota_pct")); desired=l(x.get("desired_quota_pct"));
            expires=l(x.get("turbo_expires_at_ms")); turboAllowed=(Boolean)x.get("turbo_allowed");
        }
    }
    static Snapshot validate(Map<String,?> x,long now) {
        if(x==null||now<0||now>MAX_SAFE||!KEYS.equals(x.keySet())||
                !"ia32.resource.v1".equals(x.get("schema"))||!id(x.get("boot_id"))||
                !integer(x.get("seq"))||!integer(x.get("observed_at_ms")))return null;
        long observed=l(x.get("observed_at_ms"));
        if(observed-now>FUTURE_MS||now-observed>FRESH_MS)return null;
        Object mem=x.get("mem_available_bytes"),total=x.get("mem_total_bytes"),mode=x.get("mode"),q=x.get("quota_pct"),
                expiry=x.get("turbo_expires_at_ms"),last=x.get("last_request_id"),unity=x.get("unity_active");
        if(!optionalNumber(x.get("cpu_pct"),100)||!optionalNumber(x.get("load_per_cpu"),100000)||
                !optionalLong(mem)||!optionalLong(total)||!optionalLong(x.get("disk_available_bytes"))||
                (total!=null&&l(total)==0)||(mem!=null&&total!=null&&l(mem)>l(total))||
                (unity!=null&&!(unity instanceof Boolean))||!(x.get("turbo_allowed") instanceof Boolean)||
                (last!=null&&!id(last))||!quota(x.get("desired_quota_pct")))return null;
        if((mode==null)!=(q==null))return null;
        if(mode!=null&&(!(mode instanceof String)||modeQuota((String)mode)<0||!quota(q)||modeQuota((String)mode)!=l(q)))return null;
        if("turbo".equals(mode)) {
            if(!integer(expiry)||l(expiry)-observed>TURBO_MS)return null;
        } else if(expiry!=null)return null;
        return new Snapshot(x);
    }

    private boolean bound;
    private String boot;
    private long high=-1,receivedElapsed,lastWall=-1,lastElapsed=-1;
    private Snapshot sample;
    boolean isBound(){return bound;}
    // Package-private integration hook: calls ONLY by a future verified transport adapter.
    // No such adapter exists in this candidate. Never call this from WebView, Intent or file input.
    void bindVerifiedSource(String bootId) {
        if(!id(bootId))throw new IllegalArgumentException("boot_id");
        if(!bootId.equals(boot)){boot=bootId;high=-1;}
        bound=true;sample=null;
    }
    void disconnect(){bound=false;sample=null;}
    private boolean clocks(long wall,long elapsed) {
        if(wall<0||wall>MAX_SAFE||elapsed<0||elapsed>MAX_SAFE||wall<lastWall||elapsed<lastElapsed){sample=null;return false;}
        lastWall=wall;lastElapsed=elapsed;return true;
    }
    boolean accept(Map<String,?> decoded,long wall,long elapsed) {
        if(!bound||!clocks(wall,elapsed))return false;
        Snapshot next=validate(decoded,wall);
        if(next==null||!boot.equals(next.boot)){sample=null;return false;}
        if(next.seq<=high)return false;
        high=next.seq;sample=next;receivedElapsed=elapsed;return true;
    }
    Snapshot fresh(long wall,long elapsed) {
        if(!clocks(wall,elapsed)||!bound||sample==null)return null;
        if(elapsed-receivedElapsed>FRESH_MS||wall-sample.observed>FRESH_MS||sample.observed-wall>FUTURE_MS){
            sample=null;return null;
        }
        return sample;
    }
    private static String value(Double n,String unit){return n==null?"—":String.format(Locale.ROOT,"%.1f%s",n,unit);}
    private static String gib(Long n){return n==null?"—":String.format(Locale.ROOT,"%.1f GiB",n/1073741824.0);}
    String display(long wall,long elapsed) {
        Snapshot s=fresh(wall,elapsed);
        if(s==null)return (bound?"Sin telemetría reciente":"Acer desconectado · sin puente autenticado")+
            "\nCPU — | RAM — | Disco — | Carga — | Unity —\nCuota sin confirmar. Solo lectura.";
        boolean expired="turbo".equals(s.mode)&&s.expires<=wall;
        String mode=expired?"Turbo vencido; falta verificar cuota":s.mode==null?"Modo sin confirmar":
                "Modo verificado: "+("protected".equals(s.mode)?"protegido":s.mode);
        return mode+"\nCPU "+value(s.cpu,"%")+" | RAM libre "+gib(s.memory)+" / "+gib(s.total)+
            "\nDisco libre "+gib(s.disk)+" | Carga/núcleo "+value(s.load,"")+" | Unity "+
            (s.unity==null?"—":s.unity?"activo":"no detectado")+
            "\nCuota confirmada: "+(s.quota==null||expired?"—":s.quota+"% de un núcleo")+
            ". Objetivo de política: "+s.desired+"% (no implica aplicación). Solo lectura.";
    }
}
