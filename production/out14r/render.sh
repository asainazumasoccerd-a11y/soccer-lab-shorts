#!/usr/bin/env bash
# 3D部分を描く。描画済みのコマは飛ばすので、途中から再開できる
# 使い方: PY=venv/bin/python WORK=/tmp/out14r [JOBS=3] bash render.sh [最初 最後]
set -uo pipefail
cd "$(dirname "$0")"; PY=${PY:-python3}; WORK=${WORK:-/tmp/out14r}; mkdir -p "$WORK/frames" "$WORK/log"
N=$("$PY" -c "import film;print(film.N-1)"); A=${1:-0}; B=${2:-$N}
for try in 1 2 3; do                       # 長く描くとソフトウェア描画が落ちることがあるので、24コマごとに起動し直す
  seq "$A" "$B" | while read -r f; do [ -s "$WORK/frames/$(printf 'f%04d.png' "$f")" ] || echo "$f"; done | xargs -r -n 24 | tr ' ' ',' |
    xargs -r -P "${JOBS:-3}" -I{} sh -c '"$0" render.py --out "$1/frames" --scale 100 --samples 2 --frames {} >> "$1/log/$$.log" 2>&1' "$PY" "$WORK"
done
echo "rendered $(ls "$WORK/frames" | wc -l) / $((N+1))"
