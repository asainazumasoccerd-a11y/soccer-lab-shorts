#!/bin/bash
# 確認用の一覧を4並列で作る: sheets.sh 間隔 出力フォルダ [scale]
cd "$(dirname "$0")"; T=$(python3 -c "import json;print(json.load(open('voice/cues.json'))['total']-.05)"); mkdir -p "$2"
for i in 0 1 2 3; do ./sheet.sh $(python3 -c "print(round($T*$i/4,2),round($T*($i+1)/4-.01,2))") $1 "$2/$i.png" ${3:-.2} 8 & done; wait
