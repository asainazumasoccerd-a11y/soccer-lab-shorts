#!/bin/bash
# 描いたコマ(exr/)を仕上げ、音と合わせて1本のmp4にする： finish.sh 出力.mp4
S=${TESTH_WORK:-/tmp/test-h}; cd $S; mkdir -p seg; P=venv/bin/python
N=$($P -c "import sys;sys.path.insert(0,'h');import edit;print(edit.TOTAL)")
$P h/mix.py & 
for i in 0 1 2 3; do OMP_NUM_THREADS=1 $P h/post.py $((N*i/4)) $((N*(i+1)/4)) seg/$i.mp4 & done; wait
for i in 0 1 2 3; do echo "file '$i.mp4'"; done > seg/list.txt
ffmpeg -v error -y -f concat -safe 0 -i seg/list.txt -i mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -ar 48000 -t $($P -c "print($N/30)") -movflags +faststart "$1"
