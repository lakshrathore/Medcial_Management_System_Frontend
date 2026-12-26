package com.briovetpharma.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // our own small plugin: notification permission and battery-saver exemption for duty tracking
        registerPlugin(BrioDevicePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
