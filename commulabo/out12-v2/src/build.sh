#!/usr/bin/env bash
# 再生成： bash src/setup.sh && bash src/build.sh   （4コアで約4時間。途中で止めても、描けたコマの続きから再開する）
set -euo pipefail
cd "$(dirname "$0")"; W=${C_WORK:-../.work}; mkdir -p "$W"; T=${C_TOOLS:-../.tools}
"$T/venv/bin/python" voice.py; "$T/venv/bin/python" audio.py; python3 shots.py
for s in ${SHOTS:-A1 A2 B1 B2 A3 C1 C2 C3 A4 A5 A6 B3 A7 A8 C4 D1 D2}; do python3 render.py $s 2>&1 | grep -E "DONE|Error" | grep -v CUEW; done
python3 post.py --out ../shorts.mp4
python3 thumb.py
