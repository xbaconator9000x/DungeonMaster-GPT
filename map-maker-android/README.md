# Map Maker for Android

Offline Android wrapper for the DungeonMaster-GPT Map Maker. It bundles the same web editor and original art as the web build. The app requests no internet or broad storage permissions. Use Android's file picker to open a map JSON or save a map PNG / editable JSON. The local autosave is separate from browser storage and is removed with the app; export a JSON backup before uninstalling. Imports and exports do not connect to D&D Beyond.

## Build and install

Requires a JDK (17+), Python 3, zip, the Android SDK Platform 35, and Build Tools 35.0.0. The APK runs on Android 8.0 or newer. From the repository root:

```sh
export ANDROID_SDK_ROOT=/path/to/android-sdk
./map-maker-android/build.sh
./map-maker-android/verify-apk.sh map-maker-android/build/DungeonMaster_Map_Maker_v0.1.0.apk
adb install -r map-maker-android/build/DungeonMaster_Map_Maker_v0.1.0.apk
```

The script defaults to a **preview** signing key in `~/.android/dm-map-maker-preview.jks`, not a production signing identity. Keep the same key to update a prior sideload. For release signing provide `APK_SIGN_KEYSTORE`, `APK_SIGN_ALIAS`, `APK_SIGN_STORE_PASS` and, if different, `APK_SIGN_KEY_PASS`. Keep keys out of the repository. The optional first two build arguments are the web editor folder and output APK path.

Manual device check: launch with networking off, draw a path or building, close and reopen, export a PNG and an editable JSON through the Android save dialog, then re-open the exported JSON. The Android package is distinct from PokéBacon Studio.

Optional browser-side bridge smoke test (requires Playwright and its Chromium): `node map-maker-android/test-web-bridge.cjs`. This uses the Android wrapper's CSP and checks the PNG/JSON bytes handed to a mocked bridge plus JSON reopen; it does not replace the on-device file-picker test.
