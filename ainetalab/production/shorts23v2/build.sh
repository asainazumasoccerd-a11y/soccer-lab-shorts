#!/usr/bin/env bash
# AIネタラボ Shorts #23 を最初から作り直す。必要: python3 + Pillow + numpy、ffmpeg、node + playwright(Chromium)
# 使い方: ainetalab/production/shorts23/build.sh [voicevox_dir] [work_dir]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
VV="${1:-$HOME/.cache/ainetalab/voicevox}"; WORK="${2:-$ROOT/.work/shorts23}"; OUT="$ROOT/out23"
THUMB_T=6.87   # サムネイルにする実フレームの時刻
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
bg = sys.argv[2] + "/../bg/bg-"  # 1966年の場面は、同じ写真をセピア調にする
im = Image.open(bg + "living-evening.jpg").convert("L")
Image.merge("RGB", [im.point(lambda v, k=k: int(min(255, v * k))) for k in (1.05, .86, .62)]).save(bg + "living-sepia.jpg", quality=92)
P
wait $A
node render.js "$WORK" --check & A=$!
node render.js "$WORK" & B=$!
wait $A; wait $B
MP4="$OUT/ainetalab-ai-history-01-chatbot-shorts.mp4"
python3 mix.py "$WORK" "$MP4"
ffmpeg -y -loglevel error -ss "$THUMB_T" -i "$MP4" -frames:v 1 "$OUT/thumbnail.png"
