package com.sosayon.ia32;

import android.app.Activity;
import android.content.Intent;
import android.content.res.AssetFileDescriptor;
import android.net.Uri;
import android.os.CancellationSignal;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONObject;
import org.json.JSONTokener;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.BooleanSupplier;
import java.util.function.Supplier;

/** User-selected document transfer; no JavascriptInterface, permission or remote endpoint. */
final class OfflineBackupController {
    static final int EXPORT=3202, IMPORT=3203, MAX_BYTES=BackupFileCodec.MAX_BYTES;
    private final Activity activity;
    private final Supplier<WebView> web;
    private final BooleanSupplier ready;
    private final ExecutorService io=Executors.newSingleThreadExecutor();
    private final Button exportButton,importButton;
    private final TextView status;
    private byte[] pendingExport;
    private int pendingRequest;
    private boolean busy,disposed;
    private Future<?> task;
    private CancellationSignal cancel;

    OfflineBackupController(Activity a,LinearLayout layout,Supplier<WebView> web,BooleanSupplier ready) {
        this.activity=a;this.web=web;this.ready=ready;
        exportButton=new Button(a);exportButton.setText("Exportar copia JSON");
        importButton=new Button(a);importButton.setText("Importar copia JSON");
        status=new TextView(a);
        status.setAccessibilityLiveRegion(android.view.View.ACCESSIBILITY_LIVE_REGION_POLITE);
        layout.addView(exportButton);layout.addView(importButton);layout.addView(status);
        status.setText("Copia opcional en archivo privado. Exporta antes de cambiar de firma o desinstalar.");
        exportButton.setOnClickListener(v->startExport());
        importButton.setOnClickListener(v->startImport());
    }
    private boolean alive(){return !disposed&&!activity.isFinishing()&&!activity.isDestroyed();}
    private boolean pageReady(){return alive()&&ready.getAsBoolean()&&web.get()!=null&&"https://ia32.invalid/index.html".equals(web.get().getUrl());}
    private void setBusy(boolean b){busy=b;exportButton.setEnabled(!b);importButton.setEnabled(!b);}
    private void finish(String msg){
        if(!alive())return;
        pendingExport=null;pendingRequest=0;task=null;cancel=null;
        setBusy(false);status.setText(msg);
    }
    private void startExport(){
        if(busy||!pageReady()){status.setText("La página local todavía no está disponible.");return;}
        setBusy(true);status.setText("Preparando copia de la sesión actual…");
        web.get().evaluateJavascript("window.ia32BackupSnapshot && window.ia32BackupSnapshot()",result->{
            if(!pageReady()){finish("Copia cancelada: la página local cambió.");return;}
            try{
                if(result==null||result.length()>MAX_BYTES*7L)throw new IOException("resultado grande");
                Object value=new JSONTokener(result).nextValue();
                if(!(value instanceof String))throw new IOException("resultado no textual");
                byte[] bytes=BackupFileCodec.encode((String)value);
                pendingExport=bytes;pendingRequest=EXPORT;
                Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("application/json");i.putExtra(Intent.EXTRA_TITLE,"IA32-respaldo.json");
                i.putExtra(Intent.EXTRA_LOCAL_ONLY,true);i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                status.setText("Elige una ubicación local privada. El JSON es legible; no está cifrado.");
                activity.startActivityForResult(i,EXPORT);
            }catch(Exception e){finish("No se pudo preparar el archivo de copia local.");}
        });
    }
    private void startImport(){
        if(busy||!pageReady()){status.setText("La página local todavía no está disponible.");return;}
        setBusy(true);pendingRequest=IMPORT;
        Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("application/json");i.putExtra(Intent.EXTRA_LOCAL_ONLY,true);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try{
            status.setText("Selecciona la copia JSON. Se mostrará antes de confirmar.");
            activity.startActivityForResult(i,IMPORT);
        }catch(RuntimeException e){finish("No está disponible el selector de documentos.");}
    }
    boolean result(int request,int code,Intent data){
        if(request!=EXPORT&&request!=IMPORT)return false;
        if(!alive())return true;
        if(!busy||pendingRequest!=request){
            if(!busy)finish("Selección anterior cancelada. Vuelve a elegir el archivo.");return true;
        }
        final Uri uri=data==null?null:data.getData();
        if(code!=Activity.RESULT_OK||uri==null||!"content".equals(uri.getScheme())){
            finish("Selección cancelada. No se cambiaron notas ni borradores.");return true;
        }
        if(request==EXPORT&&pendingExport==null){finish("Copia no disponible; vuelve a exportar.");return true;}
        final byte[] bytes=pendingExport;
        final CancellationSignal signal=new CancellationSignal();cancel=signal;
        pendingExport=null;pendingRequest=0;
        status.setText(request==EXPORT?"Escribiendo archivo elegido…":"Leyendo copia elegida (máx. 128 KiB)…");
        task=io.submit(()->{
            try{
                if(request==EXPORT){
                    try(AssetFileDescriptor afd=activity.getContentResolver().openAssetFileDescriptor(uri,"wt",signal)){
                        if(afd==null)throw new IOException("proveedor");
                        try(OutputStream out=afd.createOutputStream()){out.write(bytes);out.flush();}
                    }
                    activity.runOnUiThread(()->{if(alive()&&cancel==signal&&!signal.isCanceled())
                        finish("Copia de notas y borradores escrita. Conserva el JSON privado antes de cambiar APK.");});
                }else{
                    String raw=read(uri,signal);
                    activity.runOnUiThread(()->{
                        if(!alive()||cancel!=signal||signal.isCanceled())return;
                        if(!pageReady()){finish("Importación cancelada: página local no disponible.");return;}
                        // Serialized JS string, never HTML or eval of imported JSON as source.
                        String quoted=JSONObject.quote(raw).replace("\u2028","\\u2028").replace("\u2029","\\u2029");
                        web.get().evaluateJavascript("window.ia32PreviewBackup && window.ia32PreviewBackup("+quoted+")",shown->{
                            if(!alive()||cancel!=signal||signal.isCanceled())return;
                            finish("true".equals(shown)?"Vista previa cargada abajo. Confirma allí para agregar; nada se importó aún.":
                                    "No se abrió vista previa. Revisa el estado de datos: nada se restauró.");
                        });
                    });
                }
            }catch(IOException|RuntimeException e){
                activity.runOnUiThread(()->{if(alive()&&cancel==signal&&!signal.isCanceled())
                    finish(request==EXPORT?"No se confirmó la escritura. El archivo elegido podría estar incompleto.":
                            "No se pudo leer la copia válida y acotada. Nada se restauró.");});
            }
        });
        return true;
    }
    private String read(Uri uri,CancellationSignal signal)throws IOException{
        try(AssetFileDescriptor afd=activity.getContentResolver().openAssetFileDescriptor(uri,"r",signal)){
            if(afd==null||afd.getLength()>MAX_BYTES)throw new IOException("límite");
            try(InputStream in=afd.createInputStream()){
                return BackupFileCodec.read(in,signal::isCanceled);
            }
        }
    }
    void dispose(){
        disposed=true;
        if(cancel!=null)cancel.cancel();if(task!=null)task.cancel(true);
        pendingExport=null;pendingRequest=0;io.shutdownNow();
    }
}
