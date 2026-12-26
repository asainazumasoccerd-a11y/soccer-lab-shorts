#!/bin/bash
# 確認用の一覧: sheet.sh 開始 終了 間隔 出力 [scale] [列]
cd "$(dirname "$0")"; t=$(python3 -c "import sys;a,b,s=map(float,sys.argv[1:4]);n=int((b-a)/s+1e-6);print(','.join(str(round(a+i*s,3)) for i in range(n+1)))" $1 $2 $3)
d=$(mktemp -d); node render.mjs --at $t --scale ${5:-.25} --out $d; n=$(ls $d|wc -l); c=${6:-9}; ffmpeg -v error -y -pattern_type glob -i "$d/*.jpg" -vf "tile=${c}x$(((n+c-1)/c)):padding=4" -frames:v 1 $4; rm -r $d
