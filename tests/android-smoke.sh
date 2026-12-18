#!/usr/bin/env bash
set -euo pipefail
apk="$1"
adb install -r "$apk"
adb shell am start -W -n world.snehal.studio/.MainActivity
mkdir -p android-smoke
dump() {
  adb shell uiautomator dump /sdcard/window.xml >/dev/null
  adb pull /sdcard/window.xml android-smoke/window.xml >/dev/null
}
waitfor() {
  for attempt in $(seq 1 12); do
    if dump && grep -Fq "$1" android-smoke/window.xml; then return 0; fi
    sleep 5
  done
  echo "Expected UI text not found: $1"; return 1
}
tap_text() {
  python - "$1" <<'PY' > /tmp/saw-tap
import sys,xml.etree.ElementTree as E,re
root=E.parse('android-smoke/window.xml')
for node in root.iter('node'):
 if node.attrib.get('text')==sys.argv[1] or node.attrib.get('content-desc')==sys.argv[1]:
  x1,y1,x2,y2=map(int,re.findall(r'\d+',node.attrib['bounds']))
  print((x1+x2)//2,(y1+y2)//2)
  break
else: raise SystemExit("UI target not present")
PY
  adb shell input tap $(cat /tmp/saw-tap)
}
waitfor 'Snehal AI World'
waitfor 'Make everyday things'
cp android-smoke/window.xml android-smoke/home.xml
adb exec-out screencap -p > android-smoke/home.png
tap_text 'Open navigation menu'
waitfor 'Talking Objects Studio'
tap_text 'Talking Objects Studio'
waitfor 'Turn everyday objects into original animated characters.'
cp android-smoke/window.xml android-smoke/studio.xml
adb exec-out screencap -p > android-smoke/studio.png
adb shell pidof world.snehal.studio
echo 'PASS Android installed, launched live homepage, opened native menu and navigated to live Talking Objects Studio.'
