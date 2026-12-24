#!/bin/bash
# يبني ملف APK غير موقّع: out/unsigned.apk
set -euxo pipefail
cd "$(dirname "$0")/.."; S=$ANDROID_HOME; BT=$(ls -d $S/build-tools/3[4-6].* | sort -V | tail -1); PL=$S/platforms/android-35/android.jar; [ -f $PL ] || PL=$(ls -d $S/platforms/android-3[4-6]/android.jar | tail -1)
rm -rf out w; mkdir -p out w/assets/www w/cls w/gen
cp shop.js index.html app.js catalog.js decode.js store.js sign.jpg icon-192.png icon-512.png manifest.webmanifest w/assets/www/
cp vendor/* w/assets/www/  # قارئ الباركود والخط، محفوظين بالمشروع حتى ما نعتمد على موقع خارجي
javac -encoding UTF-8 -source 11 -target 11 -cp $PL -d w/cls android/java/io/github/isaalisaz/market24/Main.java
$BT/d8 --release --min-api 29 --lib $PL --output w $(find w/cls -name '*.class')
# لكل محل: نفس التطبيق، مع بطاقته من shops/<id>/
for id in ${SHOPS:-24-market $(ls shops)}; do
  [ -d shops/$id ] && ! { [ -f shops/$id/shop.json ] && [ -f shops/$id/sign.png ] && [ -f shops/$id/icon.png ]; } && { echo "ناقص ملفات: shops/$id (لازم shop.json و sign.png و icon.png)"; continue; }
  rm -rf w/s; mkdir w/s; cp -r w/assets w/s/assets; cp -r android/res w/s/res; cp android/AndroidManifest.xml w/s/
  [ -d shops/$id ] && python3 android/brand.py shops/$id w/s
  $BT/aapt2 compile --dir w/s/res -o w/s/res.zip
  for d in "" --debug-mode; do n=$id${d:+-debug}
    $BT/aapt2 link $d -o w/s/$n.apk -I $PL --manifest w/s/AndroidManifest.xml -A w/s/assets w/s/res.zip
    cp w/classes.dex w/s/; (cd w/s && zip -q $n.apk classes.dex); $BT/zipalign -f -p 4 w/s/$n.apk out/$n.apk
  done
done

# أداة المفاتيح (بدون المفتاح: ينضاف مشفّر وقت التوقيع، ولا ينرفع هنا أبداً)
rm -rf w/s; mkdir -p w/s/assets/www; cp w/assets/www/font* tools/keys/index.html w/s/assets/www/; cp -r android/res w/s/res; cp tools/keys/icon.png w/s/res/mipmap-xxxhdpi/icon.png
echo '<resources><string name="app">مفاتيح غلّة</string><string name="shop">ghalla-keys</string><string name="lock">1</string><string name="trial_minutes">0</string><color name="bg">#ffc21a</color></resources>' > w/s/res/values/base.xml
sed -i 's/#23266d/#ffc21a/; s/windowLightStatusBar">false/windowLightStatusBar">true/' w/s/res/values*/app.xml
sed 's/package="[^"]*"/package="app.ghalla.keys"/; s/versionCode="[0-9]*"/versionCode="1"/; s/versionName="[^"]*"/versionName="1.0"/; s/allowBackup="true"/allowBackup="false"/; /CAMERA/d' android/AndroidManifest.xml > w/s/AndroidManifest.xml
$BT/aapt2 compile --dir w/s/res -o w/s/res.zip
for d in "" --debug-mode; do n=keys${d:+-debug}
  $BT/aapt2 link $d -o w/s/$n.apk -I $PL --manifest w/s/AndroidManifest.xml -A w/s/assets w/s/res.zip
  cp w/classes.dex w/s/; (cd w/s && zip -q $n.apk classes.dex); $BT/zipalign -f -p 4 w/s/$n.apk out/$n.apk
done
