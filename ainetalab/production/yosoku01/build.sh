#!/usr/bin/env bash
# AIが予測した未来 #1 関東編を最初から作り直す。必要: python3 + Pillow + numpy、ffmpeg、node + playwright(Chromium)、日本語フォント
# 使い方: ainetalab/production/yosoku01/build.sh [公式ページ画像.png] [voicevox_dir] [asr_model_dir]
#   画像を省くと capture.js でその場で撮る（ページは毎月更新されるので見た目が変わる）。asr_model_dir があれば台本照合も出す
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"; W="$ROOT/.work/yosoku01"; OUT="$ROOT/out-yosoku01"
PNG="${1:-}"; VV="${2:-$HOME/.cache/ainetalab/voicevox}"; ASR="${3:-}"
THUMB_T=7.0   # サムネイルにする実フレームの時刻（字幕が消えた瞬間）
mkdir -p "$W"/{fonts,char,media} "$OUT"
"$ROOT/production/setup_voicevox.sh" "$VV"
cp "$VV"/fonts/*.otf "$W/fonts/"; cp "$HERE"/{stage.html,art.js,facts.js} "$W/"
if [ -n "$PNG" ]; then cp "$PNG" "$W/media/mlit.png"; else node "$HERE/capture.js" "$W/media/mlit.png"; fi
python3 "$HERE/prep.py" "$ROOT" "$W"
python3 "$HERE/tts.py" "$VV" "$W" > "$W/tts.log"
node "$HERE/render.js" "$W" --check & A=$!   # 検査と描画は独立なので同時に走らせる
node "$HERE/render.js" "$W" & B=$!
wait $A; wait $B
python3 "$HERE/mix.py" "$W" "$OUT/video.mp4"
ffmpeg -y -loglevel error -ss "$THUMB_T" -i "$OUT/video.mp4" -frames:v 1 "$OUT/thumbnail.png"
if [ -n "$ASR" ]; then python3 "$HERE/verify.py" "$W" "$OUT/video.mp4" "$ASR"; fi
