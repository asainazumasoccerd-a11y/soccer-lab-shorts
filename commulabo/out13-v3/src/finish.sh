#!/bin/bash
# 無音の映像と mix.wav を合わせる（-15 LUFS）。 bash finish.sh 出力.mp4
set -e
m=$C_WORK/mix.wav; lu(){ ffmpeg -hide_banner -i "$1" -af "${2}ebur128" -f null - 2>&1 | grep -E '^ +I:' | tail -1 | awk '{print $2}'; }
g=$(python3 -c "print(round(-15-($(lu $m)),2))")
g=$(python3 -c "print(round($g-15-($(lu $m "volume=${g}dB,alimiter=limit=0.66:level=false,")),2))")
ffmpeg -y -v error -i "$C_WORK/silent.mp4" -i "$m" -c:v copy -af "volume=${g}dB,alimiter=limit=0.66:level=false,aresample=48000" -c:a aac -b:a 192k -shortest -movflags +faststart "$1"; echo "gain $g"
