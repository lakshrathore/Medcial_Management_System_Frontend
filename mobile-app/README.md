# Brio Vet Manager – Android staff app

Android app (Capacitor 7) for the **staff software**: admin panel, production
worker portal and field staff portal. It opens https://www.briovetpharma.com/login;
the public customer website is never shown inside the app (App.jsx redirects it).
Staff download it from **/download-app** (linked on the login page), **not** the Play Store.

The app loads the live software, so every web update appears in the app immediately.
**You only need a new APK if you change the app itself** (name, icon, splash,
offline page, native plugins or Capacitor version).

The website checks `window.Capacitor.isPluginAvailable('BackgroundGeolocation')`:
inside v1.1 (no plugin) it keeps the old browser GPS and shows an "update the app" note at check-in.

## What the app adds
- Own icon (from logo.jpeg) and splash screen; opens the staff login
- Location permission for field staff (check-in, visits, live tracking)
- **v1.2: background GPS between check-in and check-out**, also with the screen locked.
  A foreground service (`@capacitor-community/background-geolocation`, needs
  `android.useLegacyBridge: true` in `capacitor.config.json`) shows a permanent
  "Brio Vet: duty on" notification while the salesman is checked in.
- `GpsUploader` (native Java): Android freezes the web page about 5 minutes after the
  screen turns off, so the page cannot send GPS points then. `GpsUploader` receives each
  point from the service directly, keeps the same filter as the website, saves the
  queue on the phone (SharedPreferences, at most 5000 points) and posts it to
  `/field/location/batch` at most every 15 s. Each point has its own id, so a point
  sent twice is stored once. Offline points stay queued and go when the network returns.
  The website starts it at check-in and stops it at check-out (`BrioDevice.startUploader`
  / `stopUploader`). Logcat tag: `BrioGps` (counts only, never the token).
- In the old app (v1.1) and in a browser the website keeps using browser GPS, queued
  in IndexedDB.
- `BrioDevicePlugin` (own small plugin in `MainActivity`): asks for the notification
  permission (Android 13+) and for the battery-saver exemption, so the phone does not
  stop GPS during duty. The website calls it as `window.Capacitor.Plugins.BrioDevice`.
- Offline screen with "Try again" (`www/offline.html`)
- Android back button goes back a page (`@capacitor/app`)
- UPI (`upi://`), WhatsApp, phone and other outside links open the right app
- User agent contains `BrioVetApp/<version>`: the web app uses it to send
  customer pages to the staff login and to hide the download link

## Build a new APK
Needs JDK 21, the Android SDK (platform 35) and the signing key.

1. Copy `android/keystore.properties.example` to `android/keystore.properties`
   and point it at `briovet-release.jks` (kept outside git; see below).
2. Create `android/local.properties` with `sdk.dir=C:/Users/<you>/AppData/Local/Android/sdk`
   (forward slashes).
3. Raise `versionCode` (and `versionName`) in `android/app/build.gradle`.
4. `npm install` then `npm run build:apk`

The signed APK is copied to `../public/downloads/brio-vet-manager.apk`, which the
website serves. Update "App version" / "Download size" in
Admin → Site Settings → Mobile app, then commit and deploy the website.

## Signing key – do not lose it
`briovet-release.jks` and its passwords are **not in git**. Android only installs an update over
the existing app if it is signed with the same key. If the key is lost,
customers must uninstall and reinstall. Keep backups.
