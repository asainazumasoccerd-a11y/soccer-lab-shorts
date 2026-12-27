#!/usr/bin/env bash
# テストJを再生成する。必要: Python 3.13 + requirements.txt、ffmpeg、libegl1 / libgl1-mesa-dri（GPU不要）
# 使い方: PY=venv/bin/python WORK=/tmp/test-j bash build.sh
set -euo pipefail
cd "$(dirname "$0")"
PY=${PY:-python3}; WORK=${WORK:-/tmp/test-j}; OUT=../../soccer/out-test-j
mkdir -p "$WORK" "$OUT"
start=$(date +%s)
# 1プロセスで60コマほど描くとソフトウェア描画側が異常終了するため、30コマごとに起動し直す。描画済みのコマは飛ばす
run() {
  local todo=() f
  for f in $(seq "$1" 2 149); do [ -s "$WORK/frames/$(printf 'f%04d.png' "$f")" ] || todo+=("$f"); done
  while [ ${#todo[@]} -gt 0 ]; do
    "$PY" scene.py --out "$WORK/frames" --samples 8 --frames "$(IFS=,; echo "${todo[*]:0:30}")" >> "$WORK/r$1.log" 2>&1
    todo=("${todo[@]:30}")
  done
}
run 0 & a=$!
run 1 & b=$!
wait $a; wait $b
echo "render_seconds $(( $(date +%s) - start ))" | tee "$WORK/time.txt"
ffmpeg -y -loglevel error -framerate 30 -i "$WORK/frames/f%04d.png" -c:v libx264 -preset slow -crf 16 \
  -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -movflags +faststart "$OUT/visor-mascot-scan-test.mp4"
cp "$WORK/frames/f0041.png" "$OUT/still-1-look-back.png"
cp "$WORK/frames/f0122.png" "$OUT/still-2-received.png"
echo done
