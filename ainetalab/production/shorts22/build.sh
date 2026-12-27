#!/usr/bin/env bash
# AIネタラボ Shorts #22 を最初から作り直す。必要: python3 + Pillow + numpy、ffmpeg、node + playwright(Chromium)
# 使い方: ainetalab/production/shorts22/build.sh [voicevox_dir] [work_dir]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
VV="${1:-$HOME/.cache/ainetalab/voicevox}"; WORK="${2:-$ROOT/.work/shorts22}"; OUT="$ROOT/out22"
THUMB_T=10.8   # サムネイルにする実フレームの時刻
mkdir -p "$WORK"/{fonts,char,bg} "$OUT"; WORK="$(cd "$WORK" && pwd)"
"$ROOT/production/setup_voicevox.sh" "$VV"
cp "$VV"/fonts/*.otf "$WORK/fonts/"; cp "$ROOT"/assets-v2/bg/*.jpg "$WORK/bg/"; cp "$HERE/stage.html" "$WORK/"
cd "$HERE"
python3 tts.py "$VV" "$WORK" & A=$!
python3 cutout.py "$WORK"   # Jolly の切り抜き（イヤホン版を含む）と車窓の帯
wait $A
node render.js "$WORK" --check
node render.js "$WORK"
MP4="$OUT/ainetalab-voice-briefing-shorts.mp4"
python3 mix.py "$WORK" "$MP4"
ffmpeg -y -loglevel error -ss "$THUMB_T" -i "$MP4" -frames:v 1 "$OUT/thumbnail.png"
