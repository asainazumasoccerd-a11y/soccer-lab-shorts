#!/usr/bin/env bash
# 声 → 3D描画 → 重ね描き → 音声 → 書き出し。 使い方: bash build.sh 作業フォルダ（setup.sh と同じもの）
set -euo pipefail
D=$(cd "$1" && pwd); cd "$(dirname "$0")"; PY=$D/venv/bin/python; W=$D/work; OUT=../../soccer/out15r; mkdir -p "$W" "$OUT"
[ -s "$W/voice/voice.json" ] || "$PY" voice.py "$D/vv" "$W/voice"
PY=$PY WORK=$W bash render.sh
[ -s "$W/thumb.png" ] || "$PY" render.py --out "$W" --scale 100 --samples 8 --frames=-1 > "$W/log/thumb.log" 2>&1
"$PY" overlay.py --work "$W" --fonts "$D/vv/fonts" --thumb "$OUT/thumbnail.png"
"$PY" check.py "$W"
"$PY" mix.py "$W"
pids=(); for i in 0 1 2 3; do "$PY" overlay.py --work "$W" --fonts "$D/vv/fonts" --part $i/4 & pids+=($!); done; for p in "${pids[@]}"; do wait "$p"; done
printf "file '%s'\n" "$W"/part{0,1,2,3}.mp4 > "$W/parts.txt"
ffmpeg -y -loglevel error -f concat -safe 0 -i "$W/parts.txt" -i "$W/mix.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -ar 48000 -movflags +faststart "$OUT/soccer-penalty-gk-mascot-shorts.mp4"
