#!/usr/bin/env bash
# 本番書き出し（途中で止まっても続きから。作り直すときは build/frames を空にする）
set -euo pipefail; cd "$(dirname "$0")"; O=../../soccer/out-test-a; mkdir -p "$O"
node render.mjs --all build/frames
ffmpeg -y -v error -framerate 30 -i build/frames/f%05d.jpg -i build/mix.wav -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf 18 -tune animation -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a aac -b:a 192k -shortest -movflags +faststart "$O/soccer-test-a-what-did-you-see.mp4"
node render.mjs --thumb "$O/thumbnail.png"
