package com.sosayon.ia32;

import android.app.Activity;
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

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        Button refresh = new Button(this);
        refresh.setText("Actualizar memoria");
        refresh.setOnClickListener(v -> pushMemory());
        layout.addView(refresh);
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
    @Override protected void onResume() { super.onResume(); pushMemory(); }
    @Override protected void onDestroy() {
        ready=false;
        if (view!=null) {
            if (view.getParent() instanceof LinearLayout) ((LinearLayout)view.getParent()).removeView(view);
            view.destroy();
            view=null;
        }
        super.onDestroy();
    }
}
