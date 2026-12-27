#!/usr/bin/env bash
# AIネタラボ Shorts #12 を最初から作り直す。必要: python3 + Pillow + numpy、ffmpeg、node + playwright(Chromium)
# VOICEVOX と Noto Sans JP は setup_voicevox.sh が取得する（画像・動画・音楽の外部取得はなし）
# 使い方: ainetalab/production/shorts12/build.sh [voicevox_dir] [work_dir]    PREP_ONLY=1 で動画の書き出しを省く
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
VV="${1:-$HOME/.cache/ainetalab/voicevox}"
WORK="${2:-$ROOT/.work/shorts12}"
mkdir -p "$WORK/fonts" "$ROOT/out12"
WORK="$(cd "$WORK" && pwd)"
"$ROOT/production/setup_voicevox.sh" "$VV"
export AINETALAB_FONTS="$VV/fonts"
cp "$VV"/fonts/NotoSansJP-{Medium,Bold}.otf "$WORK/fonts/"
cd "$HERE"
python3 tts.py "$VV" "$WORK" & A=$!
python3 ../shorts09v3/cutout.py "$WORK" & B=$!
node ui.js "$WORK" lock.p{0,1,2,3} thumb.p0 sum.p3 src.p{0,1,2,3,4} suml.p{0,1,2,3} sumt.p{3,4} msg.p{0,1,2,3} sumc.p{3,5,6} end.p0 & C=$!
wait $A; wait $B; wait $C
python3 thumbnail.py "$WORK" "$ROOT/out12/thumbnail.png"
python3 check.py "$WORK"
[ -n "${PREP_ONLY:-}" ] || python3 render.py "$WORK" "$ROOT/out12/ainetalab-morning-shorts.mp4"
