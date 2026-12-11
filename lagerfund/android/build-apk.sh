#!/usr/bin/env bash
# Baut Lagerfund.apk ohne Gradle: aapt + javac + dx + zipalign + apksigner (Ubuntu-Pakete:
# android-sdk-platform-23 aapt dalvik-exchange zipalign apksigner).
set -euo pipefail
cd "$(dirname "$0")"
SDK=/usr/lib/android-sdk
JAR=$SDK/platforms/android-23/android.jar
KS=${LAGERFUND_KEYSTORE:-$HOME/.lagerfund/release.keystore}
OUT=build
rm -rf "$OUT"; mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/assets/www"

# Web-Spiel als App-Assets
cp -r ../index.html ../style.css ../src ../vendor ../assets ../fonts "$OUT/assets/www/"
rm -f "$OUT/assets/www/assets/"*.json   # JSON-Variante des Modells wird nur im Web gebraucht

aapt package -f -m -J "$OUT/gen" -M AndroidManifest.xml -S res -I "$JAR"
javac -nowarn -source 8 -target 8 -bootclasspath "$JAR" -cp "$JAR" -d "$OUT/classes" \
  "$OUT"/gen/de/lagerfund/app/R.java src/de/lagerfund/app/*.java
dalvik-exchange --dex --min-sdk-version=23 --output="$OUT/classes.dex" "$OUT/classes"
aapt package -f -M AndroidManifest.xml -S res -I "$JAR" -A "$OUT/assets" -F "$OUT/unsigned.apk" -0 glb
( cd "$OUT" && aapt add -f unsigned.apk classes.dex >/dev/null )
zipalign -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

if [ ! -f "$KS" ]; then
  mkdir -p "$(dirname "$KS")"
  keytool -genkeypair -keystore "$KS" -alias lagerfund -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass lagerfund -keypass lagerfund -dname "CN=Lagerfund, O=Lagerfund, C=DE" >/dev/null 2>&1
fi
apksigner sign --ks "$KS" --ks-key-alias lagerfund --ks-pass pass:lagerfund --key-pass pass:lagerfund \
  --out ../Lagerfund.apk "$OUT/aligned.apk"
apksigner verify ../Lagerfund.apk
ls -la ../Lagerfund.apk
