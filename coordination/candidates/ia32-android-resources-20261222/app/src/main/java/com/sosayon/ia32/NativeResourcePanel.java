package com.sosayon.ia32;

import android.content.Context;
import android.os.SystemClock;
import android.widget.TextView;
import java.util.Map;

/** Native status view. No intent, WebView bridge, receiver, socket, service or command. */
final class NativeResourcePanel extends TextView {
    private final NativeResourceStatus status=new NativeResourceStatus();
    private boolean visible;
    private final Runnable pulse=this::refresh;
    NativeResourcePanel(Context context){
        super(context);
        setAccessibilityLiveRegion(ACCESSIBILITY_LIVE_REGION_POLITE);
        setPadding(8,8,8,8);
        refresh();
    }
    void resumePanel(){visible=true;refresh();}
    void pausePanel(){visible=false;removeCallbacks(pulse);}
    void dispose(){pausePanel();status.disconnect();refresh();}
    private void refresh(){
        removeCallbacks(pulse);
        String newText=status.display(System.currentTimeMillis(),SystemClock.elapsedRealtime());
        if(!newText.contentEquals(getText()))setText(newText);
        // No polling while disconnected/background; only render stale transition locally.
        if(visible&&status.isBound())postDelayed(pulse,1000L);
    }
    // Deliberately NOT used by MainActivity today. A future authenticated local adapter
    // must bind a verified session, decode JSON into Map (JSON null -> Java null),
    // reject duplicate keys and call these only on the UI thread.
    void bindVerifiedSource(String bootId){status.bindVerifiedSource(bootId);refresh();}
    void acceptVerifiedSnapshot(Map<String,?> values){status.accept(values,System.currentTimeMillis(),SystemClock.elapsedRealtime());refresh();}
    void disconnectVerifiedSource(){status.disconnect();refresh();}
}
