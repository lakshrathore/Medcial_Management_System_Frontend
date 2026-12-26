package com.briovetpharma.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Helpers the website calls inside the app (window.Capacitor.Plugins.BrioDevice):
 *  - status(): app version, notification permission, battery-saver exemption
 *  - requestNotifications(): Android 13+ asks to show the "duty tracking" notification
 *  - requestBatteryExemption(): asks the phone not to stop the app in the background
 *  - startUploader / stopUploader / uploaderStatus: native upload of duty GPS points (GpsUploader)
 */
@CapacitorPlugin(
    name = "BrioDevice",
    permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class BrioDevicePlugin extends Plugin {

    private boolean notificationsGranted() {
        if (Build.VERSION.SDK_INT < 33) return true;
        return getPermissionState("notifications") == PermissionState.GRANTED;
    }

    private boolean batteryExempt() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        return pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
    }

    private JSObject state() {
        JSObject r = new JSObject();
        r.put("version", BuildConfig.VERSION_NAME);
        r.put("versionCode", BuildConfig.VERSION_CODE);
        r.put("android", Build.VERSION.SDK_INT);
        r.put("notifications", notificationsGranted());
        r.put("batteryExempt", batteryExempt());
        return r;
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(state());
    }

    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (notificationsGranted()) { call.resolve(state()); return; }
        requestPermissionForAlias("notifications", call, "notificationsCallback");
    }

    @PermissionCallback
    private void notificationsCallback(PluginCall call) {
        call.resolve(state());
    }

    /** Native upload of duty GPS points (works while the WebView is frozen with the screen locked) */
    @PluginMethod
    public void startUploader(PluginCall call) {
        String url = call.getString("url");
        String token = call.getString("token");
        long session = call.getData().optLong("sessionId", 0); // getLong() is null for small JSON numbers
        if (url == null || token == null || session <= 0) { call.reject("url, token and sessionId are needed"); return; }
        GpsUploader.get(getContext()).start(url, token, session);
        call.resolve(toJs(GpsUploader.get(getContext()).status()));
    }

    @PluginMethod
    public void stopUploader(PluginCall call) {
        GpsUploader.get(getContext()).stop();
        call.resolve(toJs(GpsUploader.get(getContext()).status()));
    }

    @PluginMethod
    public void uploaderStatus(PluginCall call) {
        call.resolve(toJs(GpsUploader.get(getContext()).status()));
    }

    private static JSObject toJs(org.json.JSONObject o) {
        try { return JSObject.fromJSONObject(o); } catch (Exception e) { return new JSObject(); }
    }

    @SuppressLint("BatteryLife")
    @PluginMethod
    public void requestBatteryExemption(PluginCall call) {
        if (batteryExempt()) { call.resolve(state()); return; }
        try {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            i.setData(Uri.parse("package:" + getContext().getPackageName()));
            getActivity().startActivity(i);
        } catch (Exception e) {
            try {
                getActivity().startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
            } catch (Exception ignored) { /* settings screen missing on this phone */ }
        }
        call.resolve(state());
    }
}
