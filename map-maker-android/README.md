# Waymark for Android

The Android shell uses the same Waymark editor and art as the web app, with no internet or broad storage permissions. The system file picker opens an editable map JSON and saves either a PNG or JSON. Android keeps its autosave separate from browser storage. Back up your map to an editable JSON before uninstalling.

## Build

Requires a JDK (17+), Python 3, zip, Android SDK Platform 35 and Build Tools 35.0.0. Android 8.0 or newer is required, with Android System WebView up to date.

From the repository root, to check assembly and bundled assets without a signing key:

```sh
export ANDROID_SDK_ROOT=/path/to/android-sdk
./map-maker-android/build.sh --unsigned
```

The resulting `Waymark-Map-Maker-v0.4.0-unsigned.apk` is for packaging QA and **cannot be installed**. Version 0.4.0 retains the original package `com.dungeonmastergpt.mapmaker` and increments Android version code to 4. An installable upgrade requires the original Waymark preview signing key; the build will reject a different signer instead of silently issuing an incompatible update.

For a signed build, point `APK_SIGN_KEYSTORE` at the original preview key, set `APK_SIGN_ALIAS` if not `mapmaker-preview`, and supply `APK_SIGN_STORE_PASS` and, if different, `APK_SIGN_KEY_PASS` securely. Do not commit signing material. Run:

```sh
./map-maker-android/build.sh
adb install -r map-maker-android/build/Waymark-Map-Maker-v0.4.0.apk
```

### Side-by-side preview

If the original signing key is unavailable, build the separate **Waymark Preview** app with `./map-maker-android/build.sh --preview` and its dedicated signing key in `APK_SIGN_KEYSTORE` (the default alias is `waymark-side-by-side-preview`). The package `com.dungeonmastergpt.mapmaker.preview` installs beside the original app; it does not replace the original, move its autosave, or require uninstalling anything. To continue a map from the original app, export an editable JSON there and open it in Waymark Preview. The preview profile also checks its certificate identity before emitting a signed APK.

The optional positional arguments are the web editor folder and the APK output path. When building unsigned, a custom output name must end in `-unsigned.apk`. On a device, test drawing and autosave with networking off, export PNG and editable JSON through Android's save dialog, and reopen the exported JSON. Browser tests do not exercise the Android file picker.
