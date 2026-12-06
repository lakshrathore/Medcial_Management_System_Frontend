# Brio Vet Pharma – Android app

A small Android app (Capacitor 7) that opens **https://www.briovetpharma.com**.
It is installed from the website (`/download-app`), **not** from the Play Store.

Because the app only shows the live website, every change made in the admin
panel (products, prices, banners, shop) appears in the app immediately.
**You only need a new APK if you change the app itself** (name, icon, splash,
offline page, or Capacitor version).

## What the app adds
- Own icon and splash screen; opens straight to the website
- Offline screen with "Try again" (`www/offline.html`)
- Android back button goes back a page (`@capacitor/app`)
- UPI (`upi://`), WhatsApp, phone and other outside links open the right app
- User agent contains `BrioVetApp/1.0`, so the website hides its
  "Download app" prompts inside the app

## Build a new APK
Needs JDK 21, the Android SDK (platform 35) and the signing key.

1. Copy `android/keystore.properties.example` to `android/keystore.properties`
   and point it at `briovet-release.jks` (kept outside git; see below).
2. Create `android/local.properties` with `sdk.dir=C:/Users/<you>/AppData/Local/Android/sdk`
   (forward slashes).
3. Raise `versionCode` (and `versionName`) in `android/app/build.gradle`.
4. `npm install` then `npm run build:apk`

The signed APK is copied to `../public/downloads/brio-vet-pharma.apk`, which the
website serves. Update "App version" / "Download size" in
Admin → Site Settings → Mobile app, then commit and deploy the website.

## Signing key – do not lose it
`briovet-release.jks` and its passwords are **not in git**. Android only installs an update over
the existing app if it is signed with the same key. If the key is lost,
customers must uninstall and reinstall. Keep backups.
