# Brio Vet Manager – Android staff app

Android app (Capacitor 7) for the **staff software**: admin panel, production
worker portal and field staff portal. It opens https://www.briovetpharma.com/login;
the public customer website is never shown inside the app (App.jsx redirects it).
Staff download it from **/download-app** (linked on the login page), **not** the Play Store.

The app loads the live software, so every web update appears in the app immediately.
**You only need a new APK if you change the app itself** (name, icon, splash,
offline page, or Capacitor version).

## What the app adds
- Own icon (from logo.jpeg) and splash screen; opens the staff login
- Location permission for field staff (check-in, visits, live tracking while the app is open)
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
