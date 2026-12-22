#!/bin/bash
# يبني ملف APK غير موقّع: out/unsigned.apk
set -euxo pipefail
cd "$(dirname "$0")/.."; S=$ANDROID_HOME; BT=$(ls -d $S/build-tools/3[4-6].* | sort -V | tail -1); PL=$S/platforms/android-35/android.jar; [ -f $PL ] || PL=$(ls -d $S/platforms/android-3[4-6]/android.jar | tail -1)
rm -rf out w; mkdir -p out w/assets/www w/cls w/gen
cp index.html app.js catalog.js decode.js store.js sign.jpg icon-192.png icon-512.png manifest.webmanifest w/assets/www/
curl -fsSL https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js -o w/assets/www/zxing.js
python3 - <<'P'
import re,urllib.request as u
g=lambda x:u.urlopen(u.Request(x,headers={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'})).read()
c=g('https://fonts.googleapis.com/css2?family=Alexandria:wght@400;500;600;700&display=swap').decode();m={}
for x in re.findall(r'url\((https://[^)]+)\)',c):
    if x not in m:m[x]=f'font{len(m)}.woff2';open('w/assets/www/'+m[x],'wb').write(g(x))
for k,v in m.items():c=c.replace(k,'https://appassets.androidplatform.net/'+v)
open('w/assets/www/font.css','w').write(c);print(m)
P
$BT/aapt2 compile --dir android/res -o w/res.zip
$BT/aapt2 link -o w/a.apk -I $PL --manifest android/AndroidManifest.xml -A w/assets w/res.zip
javac -encoding UTF-8 -source 11 -target 11 -cp $PL -d w/cls android/java/io/github/isaalisaz/market24/Main.java
$BT/d8 --release --min-api 29 --lib $PL --output w $(find w/cls -name '*.class')
(cd w && zip -q a.apk classes.dex); $BT/zipalign -f -p 4 w/a.apk out/unsigned.apk
# نسخة اختبار فقط
$BT/aapt2 link --debug-mode -o w/d.apk -I $PL --manifest android/AndroidManifest.xml -A w/assets w/res.zip
(cd w && zip -q d.apk classes.dex); $BT/zipalign -f -p 4 w/d.apk out/debug.apk
