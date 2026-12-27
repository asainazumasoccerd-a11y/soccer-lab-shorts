#!/bin/bash
# 再実行: bash run.sh <E基本デザイン画像> <上司基本デザイン画像> <作業フォルダ>
# 必要: pip install bpy opencv-python-headless scipy pymatting pillow / ffmpeg
set -e
here=$(cd "$(dirname "$0")" && pwd); e=$(realpath "$1"); b=$(realpath "$2"); mkdir -p "$3/src"; cp "$here"/*.py "$here/layout.json" "$3/"; cd "$3"
python3 matte.py "$e" src/e.png & p1=$!; python3 matte.py "$b" src/b.png & p2=$!; wait $p1; wait $p2
python3 shoes.py e "$e" src/e.png; python3 shoes.py b "$b" src/b.png
python3 office.py bg.png 0.8 28
python3 animate.py frames
