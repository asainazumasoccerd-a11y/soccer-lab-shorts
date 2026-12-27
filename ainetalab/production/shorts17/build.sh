#!/usr/bin/env bash
# AIネタラボ Shorts #17 を最初から作り直す。必要: python3 + Pillow + numpy、ffmpeg、node + playwright(Chromium)
# 使い方: ainetalab/production/shorts17/build.sh [voicevox_dir] [work_dir]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
VV="${1:-$HOME/.cache/ainetalab/voicevox}"; WORK="${2:-$ROOT/.work/shorts17}"; OUT="$ROOT/out17"
THUMB_T=3.65   # サムネイルにする実フレームの時刻
mkdir -p "$WORK"/{fonts,char,bg} "$OUT"; WORK="$(cd "$WORK" && pwd)"
"$ROOT/production/setup_voicevox.sh" "$VV"
cp "$VV"/fonts/*.otf "$WORK/fonts/"; cp "$ROOT"/assets-v2/bg/*.jpg "$WORK/bg/"; cp "$HERE/stage.html" "$WORK/"
cd "$HERE"
python3 tts.py "$VV" "$WORK" & A=$!
python3 - "$ROOT/assets-v4/character" "$WORK/char" <<'P'
import sys
from PIL import Image
for n in "normal point surprise think wave".split():  # 胴体の中心 x=690、星の先〜靴底をそろえて切り抜く
    Image.open(f"{sys.argv[1]}/flask-{n}.png").convert("RGBA").crop((50, 157, 1330, 1597)).resize((375, 422), Image.LANCZOS).save(f"{sys.argv[2]}/{n}.png")
P
wait $A
node render.js "$WORK" --check & A=$!
node render.js "$WORK" & B=$!
wait $A; wait $B
MP4="$OUT/ainetalab-muse-usage-shorts.mp4"
python3 mix.py "$WORK" "$MP4"
ffmpeg -y -loglevel error -ss "$THUMB_T" -i "$MP4" -frames:v 1 "$OUT/thumbnail.png"
