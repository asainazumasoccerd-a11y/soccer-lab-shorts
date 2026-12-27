#!/bin/bash
# 全編の書き出し（CPUの数だけ並列）: build.sh 出力mp4 ／ 事前に fonts・voice.py（VOICEVOX）を用意しておく
set -e; cd "$(dirname "$0")"; node render.mjs --cues voice/cues.json; python3 mix.py
n=$(python3 -c "import json;print(round(json.load(open('voice/cues.json'))['total']*30))"); d=$(mktemp -d); k=$(nproc)
for i in $(seq 0 $((k-1))); do node render.mjs --range $((n*i/k)) $((n*(i+1)/k)) $d/$i.mp4 > $d/$i.log & done; wait
for i in $(seq 0 $((k-1))); do echo "file $d/$i.mp4"; done > $d/l.txt
ffmpeg -v error -y -f concat -safe 0 -i $d/l.txt -i voice/mix.wav -c:v copy -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest "$1"; rm -r $d
