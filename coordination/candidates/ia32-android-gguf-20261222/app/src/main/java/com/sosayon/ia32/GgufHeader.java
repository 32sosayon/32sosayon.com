package com.sosayon.ia32;

import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

final class GgufHeader {
    private static final int HEADER_BYTES = 24;
    private static final long MAX_BYTES = 2L * 1024 * 1024 * 1024;
    final long tensors;
    final long fields;

    private GgufHeader(long tensors, long fields) {
        this.tensors = tensors;
        this.fields = fields;
    }

    static GgufHeader inspect(InputStream stream, long size) throws IOException {
        if (size <= HEADER_BYTES || size > MAX_BYTES) {
            throw new IOException("Se requiere un archivo de tamaño conocido de hasta 2 GiB.");
        }
        byte[] raw = new byte[HEADER_BYTES];
        try {
            new DataInputStream(stream).readFully(raw);
        } catch (IOException e) {
            throw new IOException("No se pudieron leer los 24 bytes de la cabecera.", e);
        }
        if (raw[0] != 'G' || raw[1] != 'G' || raw[2] != 'U' || raw[3] != 'F') {
            throw new IOException("El archivo no empieza con una cabecera GGUF.");
        }
        ByteBuffer header = ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN);
        if (header.getInt(4) != 3) {
            throw new IOException("Solo se admite una cabecera GGUF v3 little-endian.");
        }
        long tensors = header.getLong(8);
        long fields = header.getLong(16);
        if (tensors < 1 || tensors > 32768L || fields < 1 || fields > 65536L
                || fields * 12L + tensors * 24L >= size - HEADER_BYTES) {
            throw new IOException("Los conteos de la cabecera no son compatibles con el tamaño.");
        }
        return new GgufHeader(tensors, fields);
    }
}
