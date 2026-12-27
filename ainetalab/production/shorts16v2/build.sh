#!/usr/bin/env bash
# #16 v2（フラスコ型キャラ版）を作り直す。必要: python3 + Pillow + numpy + opencv-python-headless、ffmpeg、node + playwright
# 字幕の時刻は同梱の timeline.json、引用映像と音声は out16 の完成動画から取るので、音声合成も映像の取得もしない
# 使い方: build.sh [フォントのあるフォルダ (setup_voicevox.sh が用意する Noto Sans JP)]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
export AINETALAB_FONTS="${1:-$HOME/.cache/ainetalab/voicevox/fonts}"
WORK="$ROOT/.work/shorts16v2"; OUT="$ROOT/out16v2"
mkdir -p "$WORK/fonts" "$OUT"
cp "$AINETALAB_FONTS"/NotoSansJP-{Medium,Bold}.otf "$WORK/fonts/"
cp "$HERE/timeline.json" "$WORK/"; cp "$ROOT/out16/description.txt" "$OUT/"
cd "$HERE"
python3 cutout.py
node ../shorts16/ui.js "$WORK" news.p{0,1,2,3,4} turn.p{0,1,2} dup.p{0,1,2,3} yoga.p{0,1,2,3} call.p{0,1} cam.p{0,1} plan.p{0,1,2,3} end.p{0,1,2}
python3 check.py "$WORK"
python3 thumbnail.py "$WORK" "$OUT/thumbnail.png"
python3 render.py "$WORK" "$OUT/ainetalab-gptlive-news-shorts-v2.mp4"
python3 check.py "$WORK" "$OUT/ainetalab-gptlive-news-shorts-v2.mp4"
