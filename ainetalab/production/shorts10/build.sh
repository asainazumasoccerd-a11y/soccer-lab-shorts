#!/usr/bin/env bash
# AIネタラボ Shorts #10 を最初から作り直す。必要: python3 + Pillow + numpy、ffmpeg、node + playwright(Chromium)
# VOICEVOX と Noto Sans JP は setup_voicevox.sh が取得する（画像・動画・音楽の外部取得はなし）
# 使い方: ainetalab/production/shorts10/build.sh [voicevox_dir] [work_dir]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
VV="${1:-$HOME/.cache/ainetalab/voicevox}"
WORK="${2:-$ROOT/.work/shorts10}"
mkdir -p "$WORK/fonts" "$ROOT/out10"
WORK="$(cd "$WORK" && pwd)"
"$ROOT/production/setup_voicevox.sh" "$VV"
export AINETALAB_FONTS="$VV/fonts"
cp "$VV"/fonts/NotoSansJP-{Medium,Bold}.otf "$WORK/fonts/"
cd "$HERE"
python3 tts.py "$VV" "$WORK"
python3 ../shorts09v3/cutout.py "$WORK"
python3 prep.py "$WORK"
node ui.js "$WORK" thumb.p0
python3 thumbnail.py "$WORK" "$ROOT/out10/thumbnail.png"   # サムネイルを画面の中で使うので先に作る
node ui.js "$WORK" review.p{0,1,2} plan.{p0,t0,t1,t2,p1,p2,p3} make.p{0,1,2,3,4,5} jobs.p{0,1,2,3,4} set.p0 risk.p{0,1,2} end.p{0,1,2,3,4}
[ -n "${PREP_ONLY:-}" ] || python3 render.py "$WORK" "$ROOT/out10/ainetalab-approval-shorts.mp4"
