package com.sosayon.ia32;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Arrays;
final class GgufHeaderTest {
    static byte[] fixture(int version, long tensors, long fields, ByteOrder order) {
        return ByteBuffer.allocate(24).order(order).put(new byte[]{'G','G','U','F'})
                .putInt(version).putLong(tensors).putLong(fields).array();
    }
    static void reject(byte[] bytes, long size) throws Exception {
        try {
            GgufHeader.inspect(new ByteArrayInputStream(bytes), size);
        } catch (IOException expected) { return; }
        throw new AssertionError("Expected rejection");
    }
    public static void main(String[] args) throws Exception {
        ByteOrder le=ByteOrder.LITTLE_ENDIAN;
        byte[] good=fixture(3,2,2,le);
        byte[] padded=Arrays.copyOf(good,256);
        ByteArrayInputStream input=new ByteArrayInputStream(padded) {
            @Override public synchronized int read(byte[] b,int off,int len) { return super.read(b,off,Math.min(len,3)); }
        };
        GgufHeader h=GgufHeader.inspect(input,padded.length);
        if (h.tensors!=2 || h.fields!=2 || input.available()!=232) throw new AssertionError("Header/read bound");
        reject(Arrays.copyOf(good,23),256);
        reject(fixture(2,2,2,le),256);
        reject(fixture(3,2,2,ByteOrder.BIG_ENDIAN),256);
        reject(fixture(3,0,2,le),256);
        reject(fixture(3,-1,2,le),256);
        reject(fixture(3,2,65537,le),256);
        reject(fixture(3,1000,2,le),256);
        reject(good,-1);
        reject(good,2L*1024*1024*1024+1);
        byte[] bad=good.clone(); bad[0]='X'; reject(bad,256);
        System.out.println("11 fixtures passed");
    }
}
