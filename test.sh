set -x
S=$ANDROID_HOME;BT=$(ls -d $S/build-tools/3[4-6].* | sort -V | tail -1);PK=app.ghalla.yamen
$BT/apksigner verify --print-certs old.apk;$BT/apksigner verify --print-certs new.apk
sudo chmod 666 /dev/kvm
export ANDROID_AVD_HOME=$HOME/avd;mkdir -p $ANDROID_AVD_HOME
yes | $S/cmdline-tools/latest/bin/sdkmanager "emulator" "platform-tools" "system-images;android-35;google_apis;x86_64" >/dev/null 2>&1
echo no | $S/cmdline-tools/latest/bin/avdmanager create avd -n a -k "system-images;android-35;google_apis;x86_64" -d pixel_6;ls $ANDROID_AVD_HOME
export PATH=$S/platform-tools:$PATH
$S/emulator/emulator -avd a -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -camera-back emulated > emu.log 2>&1 &
timeout 150 adb wait-for-device || { tail -40 emu.log; exit 1; };for i in $(seq 100);do [ "$(adb shell getprop sys.boot_completed|tr -d '\r')" = 1 ]&&break;sleep 3;done;sleep 15
shot(){ adb exec-out screencap -p > shot-$1.png; }
P=io.github.isaalisaz.market24
adb install old.apk;adb shell am start -W -n $P/$P.Main;sleep 6
adb install -r new.apk;adb shell am start -W -n $P/$P.Main;sleep 8;shot 1-new;adb shell pidof $P;adb shell dumpsys package $P|grep versionName
adb uninstall $P;adb install dbg.apk;adb shell pm grant $P android.permission.CAMERA;adb shell am start -W -n $P/$P.Main;sleep 10
pip install -q websocket-client;timeout 600 python3 -u t.py
adb logcat -d | grep -E "FATAL|AndroidRuntime: (java|Caused)" | tail
