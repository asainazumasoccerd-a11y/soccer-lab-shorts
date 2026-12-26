#!/usr/bin/env bash
# 17本目の本番書き出し：3区間を並列で作ってつなぎ、音は1本のまま乗せる（継ぎ目で音が切れない）
set -euo pipefail; cd "$(dirname "$0")/.."
T=$(mktemp -d -p out17 .seg.XXXX); trap 'rm -rf "$T"' EXIT
N=$(python3 -c "import json;print(round(json.load(open('src/v17/timing.json'))['duration']*30))"); A=$((N/3)); B=$((N*2/3)); P=()
CONCURRENCY=2 node scripts/v17-render.mjs --range 0-$((A-1)) --out "$T/0.mp4" & P+=($!)
CONCURRENCY=2 node scripts/v17-render.mjs --range $A-$((B-1)) --out "$T/1.mp4" & P+=($!)
CONCURRENCY=2 node scripts/v17-render.mjs --range $B-$((N-1)) --out "$T/2.mp4" & P+=($!)
for p in "${P[@]}"; do wait "$p"; done
printf "file '%s'\n" 0.mp4 1.mp4 2.mp4 > "$T/l.txt"
ffmpeg -y -v error -f concat -i "$T/l.txt" -i public/voice/17-feet.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -movflags +faststart out17/soccer-1v1-feet-signal-shorts.mp4
F=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 out17/soccer-1v1-feet-signal-shorts.mp4); echo "frames $F / $N"; [ "$F" = "$N" ]
