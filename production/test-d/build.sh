#!/bin/bash
# 全編の書き出し（4並列）: build.sh 出力mp4 ／ 事前に setup.sh と voice.py を実行しておく
set -e; o=$(realpath -m "$1"); cd "$(dirname "$0")"; node render.mjs --cues voice/cues.json; python3 mix.py
n=$(python3 -c "import json;print(round(json.load(open('voice/cues.json'))['total']*30))"); d=$(mktemp -d); k=4; P=()
for i in 0 1 2 3; do node render.mjs --range $((n*i/k)) $((n*(i+1)/k)) $d/$i.mp4 > $d/$i.log & P+=($!); done; for p in ${P[@]}; do wait $p; done
for i in 0 1 2 3; do echo "file $d/$i.mp4"; done > $d/l.txt
ffmpeg -v error -y -f concat -safe 0 -i $d/l.txt -i voice/mix.wav -c:v copy -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest "$o"; rm -r $d
