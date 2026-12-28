package com.muhammadmoustafa.tajweed;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(UpdatePlugin.class); // the bridge reads the list in super.onCreate
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                goBack(this);
            }
        });
    }

    /** Back goes to the previous page (the app's hash routes); from the first one it leaves the app, as Android does. */
    private void goBack(OnBackPressedCallback callback) {
        WebView webView = getBridge().getWebView();
        if (webView.canGoBack()) {
            webView.goBack();
            return;
        }
        callback.setEnabled(false);
        getOnBackPressedDispatcher().onBackPressed();
        callback.setEnabled(true);
    }
}
