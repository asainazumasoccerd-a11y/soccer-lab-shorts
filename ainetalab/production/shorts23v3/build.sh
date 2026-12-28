#!/usr/bin/env bash
# AIネタラボ Shorts #23 v3（v2 の冒頭だけを実物カットに変更）を作り直す。
# stage.html と clips.js 以外は shorts23v2 のものを使う。音声は v2 の完成mp4から無加工でコピーする。
# 使い方: ainetalab/production/shorts23v3/build.sh <raw_dir> [voicevox_dir] [work_dir]   raw_dir の中身は out23v2/report.md
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"; V2="$ROOT/production/shorts23v2"
RAW="$(cd "$1" && pwd)"; VV="${2:-$HOME/.cache/ainetalab/voicevox}"; WORK="${3:-$ROOT/.work/shorts23v3}"; OUT="$ROOT/out23v3"
NAME=ainetalab-ai-history-01-chatbot-shorts
THUMB_T=6.87   # サムネイルにする実フレームの時刻
mkdir -p "$WORK/fonts" "$WORK/bg" "$OUT"
"$ROOT/production/setup_voicevox.sh" "$VV"
cp "$VV"/fonts/*.otf "$WORK/fonts/"; cp "$ROOT"/assets-v2/bg/*.jpg "$WORK/bg/"; cp "$HERE/stage.html" "$HERE/clips.js" "$WORK/"
cp "$ROOT/out23v2/description.txt" "$OUT/"
python3 "$V2/prep.py" "$ROOT" "$WORK" "$RAW"
[ -f "$WORK/timeline.json" ] || python3 "$V2/tts.py" "$VV" "$WORK"
node "$V2/render.js" "$WORK" --check
node "$V2/render.js" "$WORK"
ffmpeg -y -loglevel error -i "$WORK/silent.mp4" -i "$ROOT/out23v2/$NAME-v2.mp4" -map 0:v -map 1:a -c copy -movflags +faststart "$OUT/$NAME-v3.mp4"
ffmpeg -y -loglevel error -ss "$THUMB_T" -i "$OUT/$NAME-v3.mp4" -frames:v 1 "$OUT/thumbnail.png"
