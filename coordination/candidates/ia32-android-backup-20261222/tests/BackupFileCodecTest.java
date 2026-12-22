package com.sosayon.ia32;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicInteger;

final class BackupFileCodecTest{
    interface Action{void run()throws Exception;}
    static int pass;
    static String repeat(char c,int n){char[] a=new char[n];Arrays.fill(a,c);return new String(a);}
    static void check(boolean yes,String msg){if(!yes)throw new AssertionError(msg);}
    static void rejects(Action a)throws Exception{try{a.run();}catch(IOException e){return;}throw new AssertionError("accepted");}
    static void test(String msg,Action a)throws Exception{a.run();pass++;System.out.println("PASS "+msg);}
    public static void main(String[] args)throws Exception{
        test("unicode valid roundtrip",()->{
            String s="JSON español 💬 漢字 U+2028\u2028";byte[] b=BackupFileCodec.encode(s);
            check(s.equals(BackupFileCodec.read(new ByteArrayInputStream(b),()->false)),"roundtrip");
        });
        test("boundary exactly 128KiB",()->{
            byte[] b=new byte[BackupFileCodec.MAX_BYTES];Arrays.fill(b,(byte)'x');
            check(BackupFileCodec.read(new ByteArrayInputStream(b),()->false).length()==b.length,"bytes");
            check(BackupFileCodec.encode(repeat('x',b.length)).length==b.length,"encoded");
        });
        test("oversize stream and multibyte reject",()->{
            rejects(()->BackupFileCodec.read(new ByteArrayInputStream(new byte[BackupFileCodec.MAX_BYTES+1]),()->false));
            rejects(()->BackupFileCodec.encode(repeat('漢',50_000)));
        });
        test("invalid UTF8, lone surrogate, empty reject",()->{
            rejects(()->BackupFileCodec.read(new ByteArrayInputStream(new byte[]{(byte)0xc3,0x28}),()->false));
            rejects(()->BackupFileCodec.encode("\uD800"));
            rejects(()->BackupFileCodec.read(new ByteArrayInputStream(new byte[0]),()->false));
            rejects(()->BackupFileCodec.encode(""));
        });
        test("cancel and no-progress stream reject",()->{
            AtomicInteger calls=new AtomicInteger();
            rejects(()->BackupFileCodec.read(new ByteArrayInputStream(new byte[40_000]),()->calls.incrementAndGet()>2));
            rejects(()->BackupFileCodec.read(new InputStream(){public int read(){return 0;}public int read(byte[] b){return 0;}},()->false));
        });
        System.out.println("PASS "+pass+" grupos JVM de codec puro; SAF no ejecutado.");
    }
}
