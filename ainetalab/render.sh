#!/usr/bin/env bash
# 一括再実行: 音声生成 → タイムライン → 動画・サムネイル書き出し
set -euo pipefail
cd "$(dirname "$0")"
./setup_voicevox.sh
[ -d node_modules ] || npm ci
.voicevox/venv/bin/python voice/synth.py
BX=${BROWSER_EXECUTABLE:-$(ls -d /opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell 2>/dev/null | head -1)}
BARG=${BX:+--browser-executable=$BX}
npx remotion still Thumbnail out/thumbnail.png $BARG --log=error
npx remotion render Main out/ainetalab-subsc-shorts.mp4 $BARG --codec=h264 --crf=20 --audio-codec=aac --audio-bitrate=192k --log=error
ffprobe -v error -show_entries format=duration,size:stream=width,height,r_frame_rate -of compact out/ainetalab-subsc-shorts.mp4
