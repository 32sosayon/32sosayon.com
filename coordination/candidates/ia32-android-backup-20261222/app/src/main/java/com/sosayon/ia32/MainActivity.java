package com.sosayon.ia32;

import android.app.Activity;
import android.content.Intent;
import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.net.Uri;
import android.os.CancellationSignal;
import android.provider.OpenableColumns;
import android.widget.TextView;
import java.io.InputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import android.app.ActivityManager;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Map;
import java.util.HashMap;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://ia32.invalid/";
    private static final String ENTRY = ORIGIN + "index.html";
    private static final Map<String,String> ASSETS;
    static {
        Map<String,String> a = new HashMap<>();
        a.put(ENTRY, "text/html");
        a.put(ORIGIN+"ui.mjs", "application/javascript");
        a.put(ORIGIN+"selector.mjs", "application/javascript");
        ASSETS=Collections.unmodifiableMap(a);
    }
    private static final String CSP = "default-src 'none'; script-src 'self'; style-src 'unsafe-inline';"
            +" connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";
    private WebView view;
    private boolean ready;
    private static final int OPEN_GGUF = 3201;
    private final ExecutorService headerWorker = Executors.newSingleThreadExecutor();
    private Button modelButton;
    private TextView modelStatus;
    private NativeResourcePanel resourcePanel;
    private OfflineBackupController backupController;
    private Future<?> headerTask;
    private CancellationSignal headerCancel;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        Button refresh = new Button(this);
        refresh.setText("Actualizar memoria");
        refresh.setOnClickListener(v -> pushMemory());
        layout.addView(refresh);
        modelButton = new Button(this);
        modelButton.setText("Seleccionar modelo GGUF");
        modelButton.setOnClickListener(v -> selectGguf());
        layout.addView(modelButton);
        modelStatus = new TextView(this);
        modelStatus.setAccessibilityLiveRegion(android.view.View.ACCESSIBILITY_LIVE_REGION_POLITE);
        layout.addView(modelStatus);
        resourcePanel = new NativeResourcePanel(this);
        layout.addView(resourcePanel);
        backupController = new OfflineBackupController(this,layout,()->view,()->ready);
        view = new WebView(this);
        layout.addView(view, new LinearLayout.LayoutParams(-1, 0, 1f));
        setContentView(layout);
        view.getSettings().setJavaScriptEnabled(true);
        view.getSettings().setDomStorageEnabled(true);
        view.getSettings().setAllowFileAccess(false);
        view.getSettings().setAllowContentAccess(false);
        view.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        view.getSettings().setSupportMultipleWindows(false);
        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !ENTRY.equals(r.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String url = r.getUrl().toString();
                if (!"GET".equals(r.getMethod()) || !ASSETS.containsKey(url)) return denied();
                try {
                    return new WebResourceResponse(ASSETS.get(url), "UTF-8", 200, "OK",
                            headers(),
                            getAssets().open(url.substring(ORIGIN.length())));
                } catch (IOException e) { return denied(); }
            }
            @Override public void onPageFinished(WebView v, String url) {
                ready = ENTRY.equals(url);
                pushMemory();
            }
        });
        view.loadUrl(ENTRY);
    }

    private void selectGguf() {
        Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        picker.addCategory(Intent.CATEGORY_OPENABLE);
        picker.setType("*/*");
        picker.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        picker.setFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        modelButton.setEnabled(false);
        try {
            startActivityForResult(picker, OPEN_GGUF);
        } catch (android.content.ActivityNotFoundException | SecurityException e) {
            finishHeader("No está disponible el selector de archivos locales.");
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (backupController != null && backupController.result(request,result,data)) return;
        if (request != OPEN_GGUF || isDestroyed() || isFinishing()) return;
        Uri uri = data == null ? null : data.getData();
        if (result != RESULT_OK || uri == null || !"content".equals(uri.getScheme())) {
            finishHeader("No se seleccionó un documento local.");
            return;
        }
        modelButton.setEnabled(false);
        modelStatus.setText("Leyendo cabecera GGUF…");
        final CancellationSignal cancel = new CancellationSignal();
        headerCancel = cancel;
        headerTask = headerWorker.submit(() -> {
            String message;
            try {
                long size = ggufSize(uri, cancel);
                if (size <= 24L || size > 2L * 1024 * 1024 * 1024) {
                    throw new IOException("Se requiere un archivo de tamaño conocido de hasta 2 GiB.");
                }
                try (AssetFileDescriptor afd = getContentResolver().openAssetFileDescriptor(uri, "r", cancel)) {
                    if (afd == null) throw new IOException("El proveedor no abrió el archivo.");
                    long actual = afd.getLength();
                    if (actual >= 0 && actual != size) throw new IOException("El tamaño cambió durante la lectura.");
                    try (InputStream in = afd.createInputStream()) {
                        GgufHeader h = GgufHeader.inspect(in, size);
                        message = "Cabecera GGUF v3: " + h.tensors + " tensores y " + h.fields
                                + " campos declarados. No se cargó el modelo ni se activó inferencia.";
                    }
                }
            } catch (IOException | RuntimeException e) {
                message = "No se pudo confirmar la cabecera GGUF v3 del archivo local (límite: 2 GiB).";
            }
            final String reported = message;
            runOnUiThread(() -> {
                if (headerCancel == cancel && !cancel.isCanceled() && !isDestroyed() && !isFinishing()) {
                    headerCancel = null;
                    headerTask = null;
                    finishHeader(reported);
                }
            });
        });
    }

    private long ggufSize(Uri uri, CancellationSignal cancel) {
        try (Cursor c = getContentResolver().query(uri, new String[]{OpenableColumns.SIZE}, null, null, null, cancel)) {
            if (c == null || !c.moveToFirst()) return -1L;
            int index = c.getColumnIndex(OpenableColumns.SIZE);
            return index < 0 || c.isNull(index) ? -1L : c.getLong(index);
        }
    }

    private void finishHeader(String message) {
        modelStatus.setText(message);
        modelButton.setEnabled(true);
    }

    private static Map<String,String> headers() {
        Map<String,String> h = new HashMap<>();
        h.put("Content-Security-Policy", CSP);
        h.put("X-Content-Type-Options", "nosniff");
        return h;
    }

    private static WebResourceResponse denied() {
        return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", Collections.emptyMap(),
                new ByteArrayInputStream(new byte[0]));
    }

    private void pushMemory() {
        if (!ready || view == null) return;
        ActivityManager manager = getSystemService(ActivityManager.class);
        if (manager == null) return;
        ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
        manager.getMemoryInfo(mi);
        JSONObject sample = new JSONObject();
        try {
            sample.put("totalBytes",mi.totalMem);
            sample.put("availableBytes",mi.availMem);
            sample.put("androidThresholdBytes",mi.threshold);
            sample.put("lowMemory",mi.lowMemory);
        } catch (JSONException e) { return; }
        // One-way: render fixed telemetry; JS has no callable native methods.
        String quoted = JSONObject.quote(sample.toString());
        view.evaluateJavascript("window.ia32Memory=JSON.parse("+quoted+");"
                +"window.dispatchEvent(new Event('ia32-memory'));",null);
    }
    @Override protected void onResume() { super.onResume(); pushMemory(); if (resourcePanel != null) resourcePanel.resumePanel(); }
    @Override protected void onPause() { if (resourcePanel != null) resourcePanel.pausePanel(); super.onPause(); }
    @Override protected void onDestroy() {
        if (resourcePanel != null) resourcePanel.dispose();
        if (backupController != null) backupController.dispose();
        if (headerCancel != null) headerCancel.cancel();
        if (headerTask != null) headerTask.cancel(true);
        headerWorker.shutdownNow();
        ready=false;
        if (view!=null) {
            if (view.getParent() instanceof LinearLayout) ((LinearLayout)view.getParent()).removeView(view);
            view.destroy();
            view=null;
        }
        super.onDestroy();
    }
}
