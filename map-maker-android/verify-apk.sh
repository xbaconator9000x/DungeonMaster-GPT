#!/usr/bin/env bash
set -euo pipefail
unsigned=false
if [[ "${1:-}" == "--unsigned" ]]; then unsigned=true; shift; fi
apk="${1:?pass the APK path}"
web_root="${2:-$(dirname "$0")/../map-maker}"
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
tools="${sdk:?set ANDROID_SDK_ROOT}/build-tools/${ANDROID_BUILD_TOOLS:-35.0.0}"
if "$unsigned"; then
  if "$tools/apksigner" verify "$apk" >/dev/null 2>&1; then
    echo 'Expected unsigned APK but found a signature.' >&2; exit 1
  fi
else
  signature="$("$tools/apksigner" verify --min-sdk-version 26 --verbose --print-certs "$apk")"
  grep -F 'Signer #1 certificate SHA-256 digest: 0d3c8b416456638bb79d3af29ba0991064d3379fb6979c82e25f1384a288effc' <<< "$signature"     || { echo 'Signer does not match the original Waymark preview; refusing to publish an incompatible upgrade.' >&2; exit 1; }
  grep -F 'Number of signers: 1' <<< "$signature"
fi
"$tools/zipalign" -c -P 16 4 "$apk"
badging="$("$tools/aapt" dump badging "$apk")"
grep -F "package: name='com.dungeonmastergpt.mapmaker' versionCode='2' versionName='0.2.0'" <<< "$badging"
grep -F "launchable-activity: name='com.dungeonmastergpt.mapmaker.MainActivity'" <<< "$badging"
if grep -q 'uses-permission' <<< "$badging"; then echo 'Unexpected permissions in Waymark APK' >&2; exit 1; fi
python3 - "$apk" "$web_root" <<'PY'
import pathlib, sys, zipfile
from html.parser import HTMLParser
prefix = 'assets/map-maker/'
web = pathlib.Path(sys.argv[2])
expected = {'index.html', 'editor.js', 'art.js', 'style.css', 'sw.js'}
class RuntimeAssets(HTMLParser):
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        url = a.get('src') if tag == 'script' else a.get('href') if tag == 'link' and a.get('rel') in ('stylesheet','icon','manifest') else None
        if url:
            expected.add(str(pathlib.PurePosixPath(url)))
RuntimeAssets().feed((web / 'index.html').read_text(encoding='utf-8'))
with zipfile.ZipFile(sys.argv[1]) as z:
    names = set(z.namelist())
    assert {'classes.dex','AndroidManifest.xml'} <= names and z.testzip() is None
    assert all(prefix+file in names for file in expected), expected
    assets = sorted(n for n in names if n.startswith(prefix) and not n.endswith('/'))
    assert all(z.read(n) == (web / n.removeprefix(prefix)).read_bytes() for n in assets)
    print(f'PASS: {len(assets)} APK web assets match source byte-for-byte; linked assets verified; no platform permissions')
    print(*assets, sep='\n')
PY
sha256sum "$apk"
