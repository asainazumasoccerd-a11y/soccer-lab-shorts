#!/bin/bash
# 使い方: bash build.sh  （要 node+playwright, python3+numpy, ffmpeg, IPAゴシック）
set -e; cd "$(dirname "$0")"; W=${WORK:-$(mktemp -d)}; mkdir -p "$W/f"
python3 audio.py "$W/a.wav"
node render.js "$W/f"
node render.js thumb ../thumbnail.png
ffmpeg -loglevel error -y -framerate 30 -i "$W/f/%05d.jpg" -i "$W/a.wav" -af loudnorm=I=-17:TP=-3:LRA=11,alimiter=limit=0.7:level=false -ar 48000 \
 -vf scale=out_color_matrix=bt709:out_range=tv -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -t 74 -movflags +faststart ../shorts.mp4
