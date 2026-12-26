#!/usr/bin/env bash
# AIネタラボ Shorts #9 v4 を作り直す。外部ダウンロードなし。必要なものは v3 と同じ。サムネイルは v3 のコピー
# 使い方: ainetalab/production/shorts09v4/build.sh [work_dir]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
WORK="${1:-$ROOT/.work/shorts09v4}"
mkdir -p "$WORK" "$ROOT/out9v4"
WORK="$(cd "$WORK" && pwd)"
cp "$ROOT/out9v3/thumbnail.png" "$ROOT/out9v3/description.txt" "$ROOT/out9v4/"
cd "$HERE"
python3 ../shorts09v2/glyphs.py "$ROOT/out9" "$WORK" & G=$!
python3 ../shorts09v3/cutout.py "$WORK"
wait $G
python3 prep.py "$WORK"
node ui.js "$WORK" hook.{q,t0,t1,t2,p0,p1,p2,p3} morning.{u,t0,t1,t2,p0,p1,p2,p3} make.{p0,p1,p2,p3} review.{p0,p1,p2} \
  remember.{u,t0,t1,t2,p1,p2} lock nt.{a,b} once.{p0,p1} daily.{p1,p2,p3} todo.{p0,p1,p2,p3}
[ -n "${PREP_ONLY:-}" ] || python3 render.py "$WORK" "$ROOT/out9v4/ainetalab-muse-usage-shorts-v4.mp4"
