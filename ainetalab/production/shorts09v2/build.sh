#!/usr/bin/env bash
# AIネタラボ Shorts #9 v2 を作り直す。外部ダウンロードなし（素材・音声・文字はリポジトリ内だけ）。必要: python3 + Pillow + numpy、ffmpeg
# 使い方: ainetalab/production/shorts09v2/build.sh [work_dir]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
WORK="${1:-$ROOT/.work/shorts09v2}"
mkdir -p "$WORK" "$ROOT/out9v2"
cd "$HERE"
python3 glyphs.py "$ROOT/out9" "$WORK"
python3 thumbnail.py "$WORK" "$ROOT/out9v2/thumbnail.png" &
python3 render.py "$WORK" "$ROOT/out9v2/ainetalab-muse-usage-shorts-v2.mp4"
wait $!
