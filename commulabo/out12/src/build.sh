#!/usr/bin/env bash
# 再生成： bash src/setup.sh && bash src/build.sh
set -euo pipefail
cd "$(dirname "$0")/.."
.tools/venv/bin/python src/voice.py
.tools/venv/bin/python src/audio.py & a=$!
node src/render.js thumb & b=$!
node src/render.js video & v=$!
wait $a; wait $b; wait $v
G=$(ffmpeg -hide_banner -i .work/mix.wav -af ebur128 -f null - 2>&1 | awk '/^ *I:/{v=$2}END{printf "%.1f",-14-v}')   # -14 LUFS に合わせる
ffmpeg -y -v error -i .work/silent.mp4 -i .work/mix.wav -c:v copy -af "volume=${G}dB,alimiter=limit=0.74:level=false,aresample=48000" -c:a aac -b:a 192k -shortest -movflags +faststart shorts.mp4
