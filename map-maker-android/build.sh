#!/usr/bin/env bash
set -euo pipefail
here="$(cd -- "$(dirname -- "$0")" && pwd)"
web_root="${1:-$here/../map-maker}"
apk_output="${2:-$here/build/DungeonMaster_Map_Maker_v0.1.0.apk}"
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
build_tools="${ANDROID_BUILD_TOOLS:-35.0.0}"
platform="${ANDROID_PLATFORM:-35}"
if [[ -z "$sdk" ]]; then echo 'Set ANDROID_SDK_ROOT to your Android SDK.' >&2; exit 2; fi
tools="$sdk/build-tools/$build_tools"
android="$sdk/platforms/android-$platform/android.jar"
for tool in aapt2 d8 zipalign apksigner; do
  [[ -x "$tools/$tool" ]] || { echo "Missing $tools/$tool" >&2; exit 2; }
done
[[ -f "$android" && -f "$web_root/index.html" ]] || { echo 'Android platform or map-maker/index.html missing.' >&2; exit 2; }
if [[ -n "${JAVAC:-}" ]]; then compiler="$JAVAC"
elif [[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/javac" ]]; then compiler="$JAVA_HOME/bin/javac"
elif command -v javac >/dev/null; then compiler=javac
else compiler=""
fi
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
python3 - "$web_root" "$work/assets/map-maker" <<'PY'
import os, re, shutil, sys
from html.parser import HTMLParser
from pathlib import Path
root, dst = map(Path, sys.argv[1:])
allowed = {'.css', '.js', '.mjs', '.png', '.svg', '.webp', '.json', '.webmanifest'}
for current, dirs, files in os.walk(root):
    dirs[:] = [d for d in dirs if d in ('assets', 'textures', 'icons', 'lib')]
    for name in files:
        src = Path(current) / name
        p = src.relative_to(root)
        if src.is_symlink() or not all(re.fullmatch(r'[a-zA-Z0-9._-]+', k) for k in p.parts):
            continue
        if str(p) != 'index.html' and p.suffix.lower() not in allowed:
            continue
        if p.name.startswith('test-') or p.name in ('package.json', 'package-lock.json') or p.name.endswith(('.test.js', '.test.mjs')):
            continue
        if src.stat().st_size > 32 * 1024 * 1024:
            raise SystemExit(f'Oversized asset: {p}')
        out = dst / p
        out.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, out)

class LocalAssets(HTMLParser):
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        raw = a.get('src') if tag == 'script' else a.get('href') if tag == 'link' and a.get('rel') in ('stylesheet','icon','manifest') else None
        if not raw:
            return
        path = Path(raw)
        if path.is_absolute() or '..' in path.parts or ':' in raw or not (dst / path).is_file():
            raise SystemExit(f'Web dependency is not bundled: {raw}')

LocalAssets().feed((dst / 'index.html').read_text(encoding='utf-8'))
PY
mkdir "$work/classes" "$work/dex"
"$tools/aapt2" compile --dir "$here/res" -o "$work/res.zip"
"$tools/aapt2" link --manifest "$here/AndroidManifest.xml" -I "$android" -A "$work/assets" -o "$work/base.apk" "$work/res.zip"
if [[ -n "$compiler" ]]; then compile=("$compiler"); else compile=(java -m jdk.compiler/com.sun.tools.javac.Main); fi
"${compile[@]}" -source 8 -target 8 -Xlint:-options -classpath "$android" -d "$work/classes" "$here/src/com/dungeonmastergpt/mapmaker/MainActivity.java"
mapfile -t classes < <(find "$work/classes" -name '*.class' -print)
"$tools/d8" --lib "$android" --min-api 26 --output "$work/dex" "${classes[@]}"
(cd "$work/dex" && zip -q -j "$work/base.apk" classes.dex)
"$tools/zipalign" -f -P 16 4 "$work/base.apk" "$work/aligned.apk"
store="${APK_SIGN_KEYSTORE:-${HOME}/.android/dm-map-maker-preview.jks}"
alias="${APK_SIGN_ALIAS:-mapmaker-preview}"
if [[ -z "${APK_SIGN_KEYSTORE:-}" ]]; then
  mkdir -p "$(dirname "$store")"
  if [[ ! -f "$store" ]]; then
    (umask 077 && keytool -genkeypair -noprompt -storetype JKS -keystore "$store" -alias "$alias" \
      -storepass android -keypass android -keyalg RSA -keysize 2048 -validity 10000 \
      -dname 'CN=DungeonMaster Map Maker Preview')
  fi
  export APK_SIGN_STORE_PASS=android APK_SIGN_KEY_PASS=android
else
  : "${APK_SIGN_STORE_PASS:?set APK_SIGN_STORE_PASS to sign with APK_SIGN_KEYSTORE}"
  export APK_SIGN_KEY_PASS="${APK_SIGN_KEY_PASS:-$APK_SIGN_STORE_PASS}"
fi
mkdir -p -- "$(dirname "$apk_output")"
"$tools/apksigner" sign --ks "$store" --ks-key-alias "$alias" --ks-pass env:APK_SIGN_STORE_PASS \
  --key-pass env:APK_SIGN_KEY_PASS --v4-signing-enabled false --out "$work/signed.apk" "$work/aligned.apk"
"$tools/apksigner" verify --min-sdk-version 26 --print-certs "$work/signed.apk"
cp -- "$work/signed.apk" "$apk_output"
echo "Wrote $apk_output"
