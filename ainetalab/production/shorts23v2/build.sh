#!/usr/bin/env bash
# AIネタラボ Shorts #23 v2 を作り直す。音声は v1 の完成mp4の音声トラックを無加工でコピーする（mix.py は使わない）。
# 使い方: ainetalab/production/shorts23v2/build.sh <raw_dir> [voicevox_dir] [work_dir]
#   raw_dir: 実物素材の生ファイル（取得元と名前は out23v2/report.md。コミットしない）
#   VOICEVOX は字幕の時刻(timeline.json)を v1 と同じ条件で再計算するためだけに使う
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
RAW="$(cd "$1" && pwd)"; VV="${2:-$HOME/.cache/ainetalab/voicevox}"; WORK="${3:-$ROOT/.work/shorts23v2}"; OUT="$ROOT/out23v2"
NAME=ainetalab-ai-history-01-chatbot-shorts
THUMB_T=6.87   # サムネイルにする実フレームの時刻
mkdir -p "$WORK/fonts" "$WORK/bg" "$OUT"
"$ROOT/production/setup_voicevox.sh" "$VV"
cp "$VV"/fonts/*.otf "$WORK/fonts/"; cp "$ROOT"/assets-v2/bg/*.jpg "$WORK/bg/"; cp "$HERE/stage.html" "$HERE/clips.js" "$WORK/"
python3 "$HERE/prep.py" "$ROOT" "$WORK" "$RAW"
[ -f "$WORK/timeline.json" ] || python3 "$HERE/tts.py" "$VV" "$WORK"
node "$HERE/render.js" "$WORK" --check
node "$HERE/render.js" "$WORK"
ffmpeg -y -loglevel error -i "$WORK/silent.mp4" -i "$ROOT/out23/$NAME.mp4" -map 0:v -map 1:a -c copy -movflags +faststart "$OUT/$NAME-v2.mp4"
ffmpeg -y -loglevel error -ss "$THUMB_T" -i "$OUT/$NAME-v2.mp4" -frames:v 1 "$OUT/thumbnail.png"
