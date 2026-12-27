#!/usr/bin/env bash
# AIネタラボ Shorts #20 を最初から作り直す。必要: python3 + Pillow + numpy、ffmpeg、node + playwright(Chromium)
# 使い方: ainetalab/production/shorts20/build.sh [voicevox_dir] [work_dir]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
VV="${1:-$HOME/.cache/ainetalab/voicevox}"; WORK="${2:-$ROOT/.work/shorts20}"; OUT="$ROOT/out20"
THUMB_T=12.4   # サムネイルにする実フレームの時刻（円グラフの完成時）
mkdir -p "$WORK"/{fonts,char,bg} "$OUT"; WORK="$(cd "$WORK" && pwd)"
"$ROOT/production/setup_voicevox.sh" "$VV"
cp "$VV"/fonts/*.otf "$WORK/fonts/"; cp "$ROOT"/assets-v2/bg/*.jpg "$WORK/bg/"; cp "$HERE/stage.html" "$WORK/"
cd "$HERE"
python3 bgfix.py "$WORK"
python3 tts.py "$VV" "$WORK" & A=$!
python3 cutout.py "$WORK"   # Jolly の白背景を透過に
python3 - "$WORK" <<'P'
import sys
from PIL import Image
for n in "normal point surprise think wave".split():  # 体の中心 x=800、頭〜足をそろえて切り抜く
    Image.open(f"{sys.argv[1]}/jolly/{n}.png").convert("RGBA").crop((50, 85, 1550, 1512)).resize((444, 422), Image.LANCZOS).save(f"{sys.argv[1]}/char/{n}.png")
P
wait $A
node render.js "$WORK" --check 0/2 & A=$!
node render.js "$WORK" --check 1/2 & B=$!
wait $A; wait $B
node render.js "$WORK"
MP4="$OUT/ainetalab-kakei-seiri-shorts.mp4"
python3 mix.py "$WORK" "$MP4"
ffmpeg -y -loglevel error -ss "$THUMB_T" -i "$MP4" -frames:v 1 "$OUT/thumbnail.png"
