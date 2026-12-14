#!/usr/bin/env bash
# 4本目（予約）一括再実行: 音声生成 → タイムライン → 動画・サムネイル → ラウドネス正規化(-15 LUFS)
set -euo pipefail
cd "$(dirname "$0")"
./setup_voicevox.sh
[ -d node_modules ] || npm ci
.voicevox/venv/bin/python voice/synth.py script4.json narration4.wav timeline4.json
mkdir -p out4
BX=${BROWSER_EXECUTABLE:-$(ls -d /opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell 2>/dev/null | head -1)}
BARG=${BX:+--browser-executable=$BX}
npx remotion still ReservationThumb out4/thumbnail.png $BARG --log=error
RAW=out4/.raw.mp4
npx remotion render Reservation "$RAW" $BARG --codec=h264 --crf=20 --audio-codec=aac --audio-bitrate=192k --log=error

# ラウドネス正規化（2パス loudnorm, 目標 -15 LUFS / TP -1.5 dBTP）。映像はコピー。
TARGET="I=-15:TP=-1.5:LRA=11"
M=$(ffmpeg -hide_banner -nostats -i "$RAW" -af "loudnorm=$TARGET:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')
g() { echo "$M" | python3 -c "import json,sys;print(json.load(sys.stdin)['$1'])"; }
ffmpeg -hide_banner -loglevel error -y -i "$RAW" -c:v copy \
  -af "loudnorm=$TARGET:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true,aresample=48000" \
  -c:a aac -b:a 192k -movflags +faststart out4/ainetalab-reservation-shorts.mp4
rm -f "$RAW"
ffprobe -v error -show_entries format=duration,size:stream=width,height,r_frame_rate -of compact out4/ainetalab-reservation-shorts.mp4
ffmpeg -hide_banner -nostats -i out4/ainetalab-reservation-shorts.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -A12 Summary
