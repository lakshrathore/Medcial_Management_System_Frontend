package com.briovetpharma.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.location.Location;
import android.os.Build;
import android.util.Log;
import androidx.localbroadcastmanager.content.LocalBroadcastManager;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Sends duty GPS points to the server from native code.
 *
 * With the screen locked for about 5 minutes Android freezes the WebView, so the website cannot send
 * anything until the phone is unlocked. The background GPS service keeps running and broadcasts every
 * fix inside the app; this class listens to that broadcast, keeps the useful points (same rule as the
 * website: moved 25 m with a good fix, or once a minute), queues them on the phone and posts them to
 * /field/location/batch. Each point carries a client_uid made from the fix time, so a point sent twice
 * (here and by the website, or again after a network error) is saved once by the server.
 */
final class GpsUploader {
    private static final String ACTION = "com.equimaps.capacitor_background_geolocation.broadcast";
    private static final String PREFS = "brio_gps_uploader";
    private static final int MAX_QUEUE = 5000;
    private static final int BATCH = 200;
    private static final String TAG = "BrioGps";

    private static GpsUploader instance;

    static synchronized GpsUploader get(Context ctx) {
        if (instance == null) instance = new GpsUploader(ctx.getApplicationContext());
        return instance;
    }

    private final Context ctx;
    private final SharedPreferences prefs;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final List<JSONObject> queue = new ArrayList<>();
    private boolean registered = false;
    private boolean uploading = false;
    private String url;
    private String token;
    private long sessionId;
    private Location last;
    private long lastKeptAt = 0;
    private long lastUploadAt = 0;
    private long lastSuccessAt = 0;
    private String lastError = null;

    private final BroadcastReceiver receiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            Location loc = intent.getParcelableExtra("location");
            if (loc != null) onLocation(loc);
        }
    };

    private GpsUploader(Context ctx) {
        this.ctx = ctx;
        this.prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        // points that could not be sent before the app was closed
        try {
            JSONArray saved = new JSONArray(prefs.getString("queue", "[]"));
            for (int i = 0; i < saved.length(); i++) queue.add(saved.getJSONObject(i));
        } catch (Exception ignored) { /* corrupt: start empty */ }
        url = prefs.getString("url", null);
        token = prefs.getString("token", null);
        sessionId = prefs.getLong("session", 0);
    }

    synchronized void start(String url, String token, long sessionId) {
        if (this.sessionId != sessionId) { last = null; lastKeptAt = 0; }
        this.url = url;
        this.token = token;
        this.sessionId = sessionId;
        prefs.edit().putString("url", url).putString("token", token).putLong("session", sessionId).apply();
        if (!registered) {
            LocalBroadcastManager.getInstance(ctx).registerReceiver(receiver, new IntentFilter(ACTION));
            registered = true;
        }
        Log.i(TAG, "uploader started for session " + sessionId + ", " + queue.size() + " points waiting");
        uploadSoon(true);
    }

    synchronized void stop() {
        if (registered) {
            LocalBroadcastManager.getInstance(ctx).unregisterReceiver(receiver);
            registered = false;
        }
        last = null;
        Log.i(TAG, "uploader stopped, " + queue.size() + " points waiting");
        uploadSoon(true); // send what is left for the session that just ended
    }

    synchronized JSONObject status() {
        JSONObject r = new JSONObject();
        try {
            r.put("active", registered);
            r.put("queued", queue.size());
            r.put("lastSuccessAt", lastSuccessAt);
            r.put("lastError", lastError == null ? JSONObject.NULL : lastError);
        } catch (Exception ignored) { /* never */ }
        return r;
    }

    private static double metres(Location a, Location b) {
        return a.distanceTo(b);
    }

    private synchronized void onLocation(Location loc) {
        if (sessionId <= 0) return;
        long now = System.currentTimeMillis();
        float acc = loc.hasAccuracy() ? loc.getAccuracy() : 0f;
        boolean keep;
        if (last == null) {
            keep = !loc.hasAccuracy() || acc <= 300;
        } else {
            long age = now - lastKeptAt;
            if (age < 10000) return;
            double moved = metres(last, loc);
            keep = (acc <= 50 && moved >= 25) || (acc <= 100 && moved >= 60) || (age >= 60000 && acc <= 300);
        }
        if (!keep) return;
        last = loc;
        lastKeptAt = now;
        try {
            JSONObject p = new JSONObject();
            long t = loc.getTime() > 0 ? loc.getTime() : now;
            p.put("client_uid", "n" + Long.toString(t, 36) + Long.toString(sessionId, 36));
            p.put("session_id", sessionId);
            p.put("latitude", loc.getLatitude());
            p.put("longitude", loc.getLongitude());
            if (loc.hasAccuracy()) p.put("accuracy", acc);
            if (loc.hasSpeed()) p.put("speed", loc.getSpeed());
            if (loc.hasBearing()) p.put("heading", loc.getBearing());
            p.put("recorded_at", iso(t));
            queue.add(p);
            while (queue.size() > MAX_QUEUE) queue.remove(0);
            save();
        } catch (Exception ignored) { return; }
        uploadSoon(false);
    }

    private static String iso(long t) {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f.format(new Date(t));
    }

    private void save() {
        JSONArray a = new JSONArray();
        for (JSONObject o : queue) a.put(o);
        prefs.edit().putString("queue", a.toString()).apply();
    }

    /** Sends at most every 15 s (immediately when forced), on a background thread. */
    private synchronized void uploadSoon(boolean force) {
        if (uploading || queue.isEmpty() || url == null || token == null) return;
        long now = System.currentTimeMillis();
        if (!force && now - lastUploadAt < 15000) return;
        uploading = true;
        lastUploadAt = now;
        worker.execute(this::uploadAll);
    }

    private void uploadAll() {
        try {
            while (true) {
                List<JSONObject> chunk = new ArrayList<>();
                String u; String tk;
                synchronized (this) {
                    if (queue.isEmpty()) break;
                    // one request per session; the oldest session first
                    long sid = queue.get(0).optLong("session_id");
                    for (JSONObject o : queue) {
                        if (o.optLong("session_id") == sid) chunk.add(o);
                        if (chunk.size() >= BATCH) break;
                    }
                    u = url; tk = token;
                }
                int code = post(u, tk, chunk);
                Log.i(TAG, "sent " + chunk.size() + " points: " + (code == 0 ? "no network" : "HTTP " + code));
                synchronized (this) {
                    if (code >= 200 && code < 300 || code == 400 || code == 404) {
                        // saved, or can never be saved (bad point / session gone): drop them
                        queue.removeAll(chunk);
                        save();
                        if (code < 300) { lastSuccessAt = System.currentTimeMillis(); lastError = null; }
                        else lastError = "HTTP " + code;
                    } else {
                        lastError = code == 0 ? "network" : "HTTP " + code;
                        break; // offline, logged out or server error: keep and retry with the next point
                    }
                }
            }
        } finally {
            synchronized (this) { uploading = false; }
        }
    }

    private static int post(String url, String token, List<JSONObject> points) {
        HttpURLConnection c = null;
        try {
            JSONObject body = new JSONObject();
            body.put("session_id", points.get(0).optLong("session_id"));
            JSONArray arr = new JSONArray();
            for (JSONObject o : points) arr.put(o);
            body.put("points", arr);
            byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setRequestMethod("POST");
            c.setConnectTimeout(20000);
            c.setReadTimeout(30000);
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("Authorization", "Bearer " + token);
            c.setRequestProperty("User-Agent", "BrioVetApp/" + BuildConfig.VERSION_NAME + " (Android " + Build.VERSION.RELEASE + "; native GPS)");
            try (OutputStream os = c.getOutputStream()) { os.write(bytes); }
            int code = c.getResponseCode();
            try (InputStream is = code < 400 ? c.getInputStream() : c.getErrorStream()) {
                if (is != null) { byte[] buf = new byte[1024]; while (is.read(buf) > 0) { /* drain */ } }
            }
            return code;
        } catch (Exception e) {
            return 0; // no network
        } finally {
            if (c != null) c.disconnect();
        }
    }
}
