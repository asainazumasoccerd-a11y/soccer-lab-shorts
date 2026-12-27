#!/bin/bash
# 全コマを描き、合成して mp4 にする： render_all.sh 出力.mp4
# 1本あたり約3〜5GB使うので同時は2本まで（16GBで4本並べるとメモリ不足で落ちる）。描いたコマは飛ばすので、止まっても同じコマンドで続きから
OUT=$(realpath "$1"); T=$(dirname "$(realpath "$0")"); cd "$TESTH_WORK" || exit 1; PY=venv/bin/python; s=$(date +%s)
cat <<J | xargs -P 2 -L 1 $PY "$T/toon.py" > toon.log 2>&1
A ch 0 90 1 --s=8 --mod=2,0
A ch 0 90 1 --s=8 --mod=2,1
F2 ch 0 60 1 --s=8 --mod=2,0
F2 ch 0 60 1 --s=8 --mod=2,1
A bg 0 90 1 --w=540
F2 bg 0 60 1
J
set -e
$PY "$T/comp.py" toon toon/out
ffmpeg -v error -y -framerate 30 -i toon/out/%04d.png -vf scale=out_color_matrix=bt709 -c:v libx264 -preset slow -crf 15 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart "$OUT"
echo "所要秒 $(( $(date +%s) - s ))"
