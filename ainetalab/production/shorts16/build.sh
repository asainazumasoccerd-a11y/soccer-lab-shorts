#!/usr/bin/env bash
# AIネタラボ Shorts #16 を最初から作り直す。必要: python3 + Pillow + numpy、ffmpeg、node + playwright(Chromium)
# 外部取得は VOICEVOX・Noto Sans JP（setup_voicevox.sh）と、引用する公式デモ映像（fetch_quotes.py）だけ
# 使い方: ainetalab/production/shorts16/build.sh [voicevox_dir] [work_dir]    PREP_ONLY=1 で動画の書き出しを省く
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
VV="${1:-$HOME/.cache/ainetalab/voicevox}"
WORK="${2:-$ROOT/.work/shorts16}"
mkdir -p "$WORK/fonts" "$ROOT/out16"
WORK="$(cd "$WORK" && pwd)"
"$ROOT/production/setup_voicevox.sh" "$VV"
export AINETALAB_FONTS="$VV/fonts"
cp "$VV"/fonts/NotoSansJP-{Medium,Bold}.otf "$WORK/fonts/"
cd "$HERE"
python3 tts.py "$VV" "$WORK" & A=$!
python3 cutout.py "$WORK" & B=$!
node ui.js "$WORK" news.p{0,1,2,3,4} turn.p{0,1,2} dup.p{0,1,2,3} yoga.p{0,1,2,3} call.p{0,1} cam.p{0,1} plan.p{0,1,2,3} end.p{0,1,2} & C=$!
if [ -z "${LAYOUT_ONLY:-}" ]; then python3 fetch_quotes.py "$WORK" live pancake & D=$!; else D=; fi
wait $A; wait $B; wait $C; [ -z "$D" ] || wait $D
python3 thumbnail.py "$WORK" "$ROOT/out16/thumbnail.png" & A=$!
python3 check.py "$WORK" & B=$!
wait $A; wait $B
[ -n "${PREP_ONLY:-}" ] || python3 render.py "$WORK" "$ROOT/out16/ainetalab-gptlive-news-shorts.mp4"
