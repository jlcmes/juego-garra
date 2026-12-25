#!/bin/bash
# Abre la app en el emulador y comprueba que el juego arranca de verdad
adb install app-debug.apk || exit 1
adb logcat -c
adb shell am start -W -n io.github.jlcmes.garra/.Juego
for i in $(seq 1 40); do
  sleep 6
  if adb logcat -d -s Garra | grep -q 'JUEGO LISTO'; then LISTO=1; break; fi
done
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1
sleep 25
adb exec-out screencap -p > emulador-1.png
adb shell input tap 810 2050   # echar la moneda
sleep 30
adb exec-out screencap -p > emulador-2.png
adb logcat -d -s Garra AndroidRuntime:E
echo "Permisos que pide la app:"; adb shell dumpsys package io.github.jlcmes.garra | grep -c 'android.permission' || true
# Miniaturas en el registro, para revisarlas sin descargar nada
for n in 1 2; do convert emulador-$n.png -resize 300x -quality 60 mini.jpg && echo "MINI$n:$(base64 -w0 mini.jpg)"; done
[ -n "$LISTO" ]
