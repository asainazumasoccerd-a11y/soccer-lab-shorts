#!/usr/bin/env bash
# AIネタラボ Shorts #9 を最初から作り直す（#7・#8 と同じ作り方）。
# 使い方: ainetalab/production/shorts09/build.sh [voicevox_dir] [work_dir]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"   # = ainetalab/
VV="${1:-$HOME/.cache/ainetalab/voicevox}"
WORK="${2:-$ROOT/.work/shorts09}"
"$ROOT/production/setup_voicevox.sh" "$VV"
export AINETALAB_FONTS="$VV/fonts"
cd "$HERE"
python3 tts.py "$VV" "$WORK"
python3 render.py "$WORK" "$ROOT/out9/ainetalab-muse-usage-shorts.mp4"
python3 thumbnail.py "$WORK" "$ROOT/out9/thumbnail.png"
