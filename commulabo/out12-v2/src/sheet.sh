#!/usr/bin/env bash
# 粗い見本を並べて確認する： sheet.sh 出力.png 枚数 カット…（毎回あたらしいフォルダに出す）
o=$1; n=$2; shift 2; H=$(dirname "$0"); D=$(mktemp -d "$C_WORK/pv.XXXX"); I=()
printf '%s\n' "$@" | xargs -P4 -I{} sh -c "python3 $H/render.py {} --pct ${PCT:-25} --spp ${SPP:-6} --out $D --n $n --threads 1 2>&1 | grep -E 'DONE|Error|line '"
for s in "$@"; do ffmpeg -v error -y -pattern_type glob -i "$D/$s/*.png" -vf "tile=${n}x1" -frames:v 1 "$D/$s.png"; I+=(-i "$D/$s.png"); done
if [ $# = 1 ]; then cp "$D/$1.png" "$o"; else ffmpeg -v error -y "${I[@]}" -filter_complex "vstack=$#" "$o"; fi
