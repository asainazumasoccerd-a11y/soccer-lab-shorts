#!/usr/bin/env bash
# AIネタラボ Shorts #9 v3 を作り直す。外部ダウンロードなし。必要: python3 + Pillow + numpy、ffmpeg、node + playwright(Chromium)、IPAPゴシック・Liberation Sans
# 使い方: ainetalab/production/shorts09v3/build.sh [work_dir]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
WORK="${1:-$ROOT/.work/shorts09v3}"
mkdir -p "$WORK" "$ROOT/out9v3"
WORK="$(cd "$WORK" && pwd)"
cd "$HERE"
python3 ../shorts09v2/glyphs.py "$ROOT/out9" "$WORK" & G=$!
python3 cutout.py "$WORK"
wait $G
python3 -c "
import sys; from PIL import Image
w = sys.argv[1]; im = Image.open(w + '/jolly/normal.png').crop((400, 60, 1200, 860))
b = Image.new('RGBA', im.size, (217, 245, 239, 255)); b.alpha_composite(im); b.resize((200, 200), 3).save(w + '/jolly/face.png')" "$WORK"
node ui.js "$WORK" hook.{q,t0,t1,t2,p0,p1,p2,p3} morning.{u,t0,t1,t2,p0,p1,p2,p3} make.{p0,p1,p2,p3} \
  remember.{u,t0,t1,t2,p1,p2} lock thumb nt.{a,b} once.{p0,p1} daily.{p1,p2,p3} todo.{p0,p1,p2,p3}
python3 thumbnail.py "$WORK" "$ROOT/out9v3/thumbnail.png"
node ui.js "$WORK" review.{p0,p1,p2}   # サムネイルを画面の中で使うので後から
[ -n "${PREP_ONLY:-}" ] || python3 render.py "$WORK" "$ROOT/out9v3/ainetalab-muse-usage-shorts-v3.mp4"
