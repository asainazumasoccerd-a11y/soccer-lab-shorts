#!/usr/bin/env bash
# AIネタラボ Shorts #11 を最初から作り直す。必要: python3 + Pillow + numpy、ffmpeg、node + playwright(Chromium)
# VOICEVOX と Noto Sans JP は setup_voicevox.sh が取得する（画像・動画・音楽の外部取得はなし）
# 使い方: ainetalab/production/shorts11/build.sh [voicevox_dir] [work_dir]    PREP_ONLY=1 で動画の書き出しを省く
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
VV="${1:-$HOME/.cache/ainetalab/voicevox}"
WORK="${2:-$ROOT/.work/shorts11}"
mkdir -p "$WORK/fonts" "$ROOT/out11"
WORK="$(cd "$WORK" && pwd)"
"$ROOT/production/setup_voicevox.sh" "$VV"
export AINETALAB_FONTS="$VV/fonts"
cp "$VV"/fonts/NotoSansJP-{Medium,Bold}.otf "$WORK/fonts/"
cd "$HERE"
python3 tts.py "$VV" "$WORK" & A=$!
python3 ../shorts09v3/cutout.py "$WORK" & B=$!
node ui.js "$WORK" lock.p{0,1,2} thumb.p0 once.p{0,1,2,3,4} sheet.p{0,1,2} write.p{0..34..2} flow.p{0,1,2,3} pick.p1 talk.p{0,1} done.p{0,1} split.p{0,1,2} end.p0 & C=$!
wait $A; wait $B; wait $C
python3 thumbnail.py "$WORK" "$ROOT/out11/thumbnail.png"
python3 check.py "$WORK"
[ -n "${PREP_ONLY:-}" ] || python3 render.py "$WORK" "$ROOT/out11/ainetalab-linebot-shorts.mp4"
