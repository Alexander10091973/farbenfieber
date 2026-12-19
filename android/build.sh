#!/bin/sh
# Baut die Android-APK (WebView-Hülle um die Web-App).
# Pakete (Debian/Ubuntu): android-sdk-build-tools android-sdk-platform-23 dalvik-exchange apksigner zipalign default-jdk-headless
# Signierschlüssel: KEYSTORE=/pfad/zum/farbenfieber.keystore (wird sonst neu erzeugt; für Updates immer denselben nehmen!)
set -e
cd "$(dirname "$0")"
SDK=${SDK:-/usr/lib/android-sdk/platforms/android-23/android.jar}
KEYSTORE=${KEYSTORE:-release.keystore}
PASS=${KEYPASS:-farbenfieber}
rm -rf build assets && mkdir -p build/classes assets/www
cp -r ../index.html ../manifest.webmanifest ../css ../js ../icons assets/www/
aapt package -f -0 arsc --min-sdk-version 24 --target-sdk-version 34 -M AndroidManifest.xml -S res -A assets -I "$SDK" -F build/unsigned.apk
javac -source 8 -target 8 -bootclasspath "$SDK" -classpath "$SDK" -d build/classes $(find src -name '*.java') 2>&1 | grep -v "warning\|Picked up" || true; ls build/classes/de >/dev/null
dalvik-exchange --dex --output=build/classes.dex build/classes
(cd build && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f 4 build/unsigned.apk build/aligned.apk
[ -f "$KEYSTORE" ] || keytool -genkeypair -keystore "$KEYSTORE" -alias ff -keyalg RSA -keysize 2048 -validity 10000 -storepass "$PASS" -keypass "$PASS" -dname "CN=Farbenfieber" >/dev/null 2>&1
apksigner sign --ks "$KEYSTORE" --ks-pass pass:"$PASS" --key-pass pass:"$PASS" --out build/Farbenfieber.apk build/aligned.apk
apksigner verify build/Farbenfieber.apk && echo "OK: android/build/Farbenfieber.apk"
