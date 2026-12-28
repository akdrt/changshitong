#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
base=/workspace/scratch/fieldtest-tools
export PATH="${BUILD_TOOLS:-$base/android-14}:$PATH"
jar=${ANDROID_JAR:-$base/android-34/android.jar}
ecj=${ECJ:-$base/cache/ecj.jar}
python tools/build.py
w=$(mktemp -d)
trap 'rm -rf -- "$w"' EXIT
mkdir -p "$w"/{classes,dex,assets,res/drawable-nodpi}
cp android/icon.png "$w/res/drawable-nodpi/"
cp dist/FieldTest-2.2.html "$w/assets/index.html"
python tools/voice.py "${VOICE_CACHE:-$base/voice}" "$w"
java -jar "$ecj" -classpath "$w/asr.jar:$w/stdlib.jar" -nowarn -1.8 -bootclasspath "$jar:${BUILD_TOOLS:-$base/android-14}/core-lambda-stubs.jar" -d "$w/classes" android/*.java
java -cp "$w/r8.jar" com.android.tools.r8.D8 --min-api 26 --lib "$jar" --output "$w/dex" "$w/asr.jar" "$w/stdlib.jar" "$w"/classes/cn/changshitong/fieldbook/*.class
aapt package -f -M android/AndroidManifest.xml -I "$jar" -S "$w/res" -A "$w/assets" -F "$w/dex/base.apk"
(cd "$w/dex"; aapt add base.apk classes.dex lib/*/*.so)
zipalign -f 4 "$w/dex/base.apk" dist/unsigned.apk
if [[ -n "${SIGN_KEY:-}" ]]; then
  apksigner sign --ks "$SIGN_KEY" --ks-pass "file:${PASS_FILE:?}" --out dist/FieldTest-2.2.apk dist/unsigned.apk
  apksigner verify --verbose --print-certs dist/FieldTest-2.2.apk
  zipalign -c 4 dist/FieldTest-2.2.apk
  aapt dump badging dist/FieldTest-2.2.apk | head -18
fi
