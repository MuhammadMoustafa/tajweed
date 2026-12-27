package com.muhammadmoustafa.tajweed;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(UpdatePlugin.class); // the bridge reads the list in super.onCreate
        super.onCreate(savedInstanceState);
    }
}
