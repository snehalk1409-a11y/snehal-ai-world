#!/usr/bin/env bash
set -euo pipefail
bash tests/android-smoke.sh "$1"
adb shell pidof world.snehal.studio
pid="$(adb shell pidof world.snehal.studio | tr -d '\r' | awk '{print $1}')"
for attempt in $(seq 1 15); do
  if adb shell cat /proc/net/unix | grep -q "webview_devtools_remote_${pid}"; then break; fi
  sleep 2
done
adb forward tcp:9222 "localabstract:webview_devtools_remote_${pid}"
trap 'adb forward --remove tcp:9222 >/dev/null 2>&1 || true' EXIT
node tests/android-video-e2e.mjs
adb exec-out screencap -p > android-smoke/saved-dialog.png
mapfile -t paths < <(adb shell 'find "/sdcard/Movies/Snehal AI World" -type f \( -name "*.mp4" -o -name "*.webm" \)' | tr -d '\r')
test "${#paths[@]}" -eq 1
movie="android-smoke/Android-Marathi-1080p.${paths[0]##*.}"
adb pull "${paths[0]}" "$movie"
ffprobe -v error -show_format -show_streams -of json "$movie" > android-smoke/video-probe.json
python - "$movie" <<'PY'
import json,sys,os,subprocess,statistics
p=json.load(open('android-smoke/video-probe.json'))
v=next(s for s in p['streams'] if s['codec_type']=='video')
a=next(s for s in p['streams'] if s['codec_type']=='audio')
assert (v['width'],v['height'])==(1080,1920),(v['width'],v['height'])
assert os.path.getsize(sys.argv[1])>10000
# Inspect packets rather than trusting format duration (which can be audio-only).
def span(kind):
    data=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams',kind,'-show_packets','-show_entries','packet=pts_time,duration_time','-of','json',sys.argv[1]]))
    times=[(float(x['pts_time']),float(x.get('duration_time') or 0)) for x in data['packets'] if x.get('pts_time') not in (None,'N/A')]
    assert len(times)>10,(kind,len(times))
    return max(t+(d or 0) for t,d in times)-min(t for t,d in times),len(times)
vs,n=span('v:0')
aus,an=span('a:0')
expected=json.load(open('android-smoke/video-evidence.json'))['export']['status']
print('Video span %.2fs, audio span %.2fs, %d video frames' % (vs,aus,n))
assert abs(vs-aus)<max(1.0,aus*.1),(vs,aus,'audio and video timeline mismatch')
assert aus>8,(aus,expected)
assert n/vs>=4,(n,vs,'video frame rate too low')
print('Verified actual saved video:',v['codec_name'],v['width'],v['height'],'audio:',a['codec_name'])
PY
ffmpeg -v error -xerror -i "$movie" -f null -
echo 'PASS: saved video decoded completely with both audio and video.'
