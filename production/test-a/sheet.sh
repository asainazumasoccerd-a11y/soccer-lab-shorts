#!/usr/bin/env bash
# 確認用：sheet.sh 出力.png 列数 コマ番号,…
set -e; D=$(mktemp -d); cd "$(dirname "$0")"; node render.mjs --frames "$3" --dir "$D"; i=0; for f in $(ls "$D"/*.jpg | sort); do ln -s "$f" "$D/s$(printf %03d $i).jpg"; i=$((i+1)); done
ffmpeg -v error -y -i "$D/s%03d.jpg" -vf "scale=${W:-300}:-1,tile=$2x$(( (i+$2-1)/$2 ))" -frames:v 1 "$1"; rm -rf "$D"
