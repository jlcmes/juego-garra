#!/bin/bash
# Abre la app en el emulador y comprueba que el juego arranca de verdad
adb install app-debug.apk || exit 1
adb logcat -c
adb shell am start -W -n io.github.jlcmes.garra/.Juego
for i in $(seq 1 40); do
  sleep 6
  if adb logcat -d -s Garra | grep -q 'JUEGO LISTO'; then LISTO=1; break; fi
done
sleep 5
adb exec-out screencap -p > emulador.png
adb logcat -d -s Garra AndroidRuntime:E
adb shell dumpsys package io.github.jlcmes.garra | grep -A8 'requested permissions'
[ -n "$LISTO" ]
