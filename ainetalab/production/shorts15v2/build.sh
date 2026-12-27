#!/usr/bin/env bash
# AIネタラボ Shorts #15 v2（#15 のキャラを Claude の星キャラに差し替えた版）を最初から作り直す。必要: python3 + Pillow + numpy、ffmpeg、node + playwright(Chromium)
# 外部取得は VOICEVOX・Noto Sans JP（setup_voicevox.sh）と、引用する公式デモ映像（fetch_quotes.sh）だけ
# 使い方: ainetalab/production/shorts15v2/build.sh [voicevox_dir] [work_dir]    PREP_ONLY=1 で動画の書き出しを省く
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
VV="${1:-$HOME/.cache/ainetalab/voicevox}"
WORK="${2:-$ROOT/.work/shorts15v2}"
mkdir -p "$WORK/fonts" "$ROOT/out15v2"
WORK="$(cd "$WORK" && pwd)"
"$ROOT/production/setup_voicevox.sh" "$VV"
export AINETALAB_FONTS="$VV/fonts"
cp "$VV"/fonts/NotoSansJP-{Medium,Bold}.otf "$WORK/fonts/"
cd "$HERE"
python3 tts.py "$VV" "$WORK" & A=$!
if [ -n "${REDRAW_MASCOT:-}" ]; then node ../claude-mascot/render.js "$ROOT/assets-v4/character" & B=$!; else B=; fi  # キャラはコミット済み。描き直すときだけ
node ui.js "$WORK" news.p{0,1,2} idx.p{0,1} pzl.p{0,1} price.p{0,1,2} free.p{0,1,2} paid.p{0,1,2} end.p0 & C=$!
if [ -z "${LAYOUT_ONLY:-}" ]; then ./fetch_quotes.sh "$WORK" & D=$!; else D=; fi
wait $A; [ -z "$B" ] || wait $B; wait $C; [ -z "$D" ] || wait $D
python3 thumbnail.py "$WORK" "$ROOT/out15v2/thumbnail.png" & A=$!
python3 check.py "$WORK" & B=$!
wait $A; wait $B
[ -n "${PREP_ONLY:-}" ] || python3 render.py "$WORK" "$ROOT/out15v2/ainetalab-claude56-news-shorts-v2.mp4"
