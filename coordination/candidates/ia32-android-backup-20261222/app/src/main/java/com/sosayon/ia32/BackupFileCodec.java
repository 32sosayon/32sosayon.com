package com.sosayon.ia32;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.CharBuffer;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.function.BooleanSupplier;

/** Bounded pure-Java file codec; caller owns stream lifecycle. */
final class BackupFileCodec {
    static final int MAX_BYTES=131072;
    static String read(InputStream source, BooleanSupplier cancelled)throws IOException{
        if(source==null||cancelled==null)throw new IOException("origen");
        ByteArrayOutputStream buffer=new ByteArrayOutputStream();
        byte[] chunk=new byte[8192];
        byteCount: for(;;){
            if(cancelled.getAsBoolean()||Thread.currentThread().isInterrupted())throw new IOException("cancelado");
            int n=source.read(chunk);
            if(n==-1)break byteCount;
            if(n<=0||n>chunk.length||buffer.size()+n>MAX_BYTES)throw new IOException("límite");
            buffer.write(chunk,0,n);
        }
        if(cancelled.getAsBoolean()||Thread.currentThread().isInterrupted()||buffer.size()==0)throw new IOException("cancelado/vacío");
        return StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(buffer.toByteArray())).toString();
    }
    static byte[] encode(String json)throws IOException{
        if(json==null||json.length()==0||json.length()>MAX_BYTES)throw new IOException("límite");
        ByteBuffer b=StandardCharsets.UTF_8.newEncoder().onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT).encode(CharBuffer.wrap(json));
        if(b.remaining()>MAX_BYTES)throw new IOException("límite");
        byte[] bytes=new byte[b.remaining()];b.get(bytes);return bytes;
    }
}
