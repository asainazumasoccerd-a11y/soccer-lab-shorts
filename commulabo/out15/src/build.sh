#!/bin/bash
# 全工程。 bash build.sh <参照画像フォルダ（1.webp〜3.webp）> <作業フォルダ>   4コアで約10分
# 1=E基本 2=E表情 3=上司基本
set -e
here=$(cd "$(dirname "$0")" && pwd); img=$(realpath "$1"); mkdir -p "$2"; w=$(realpath "$2"); cd "$here"
export C_TOOLS=$w/tools C_WORK=$w/work C_CUT=$w/cut C_BG=$w/bg C_TTF=$w/ttf; mkdir -p "$C_TOOLS" "$C_WORK" "$C_CUT" "$C_BG" "$C_TTF"
pip install -q bpy==5.3.1 opencv-python-headless scipy pymatting pillow numpy
command -v fluidsynth >/dev/null || { apt-get update -q; apt-get install -y -q fluidsynth fluid-soundfont-gm; } >/dev/null
dl(){ [ -f "$2" ] || { curl -fsSL --retry 3 -o "$2.part" "$1" && mv "$2.part" "$2"; }; }
( cd "$C_TOOLS"; V=https://github.com/VOICEVOX
  dl $V/voicevox_core/releases/download/0.16.2/voicevox_core-0.16.2-cp310-abi3-manylinux_2_34_x86_64.whl voicevox_core-0.16.2-cp310-abi3-manylinux_2_34_x86_64.whl
  dl $V/onnxruntime-builder/releases/download/voicevox_onnxruntime-1.17.3/voicevox_onnxruntime-linux-x64-1.17.3.tgz ort.tgz
  dl https://github.com/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz dic.tgz
  for n in 0 4 9; do dl $V/voicevox_vvm/releases/download/0.16.2/$n.vvm $n.vvm; done
  tar xzf ort.tgz; tar xzf dic.tgz; pip install -q ./voicevox_core-*.whl )
dl https://raw.githubusercontent.com/google/fonts/main/ofl/mplusrounded1c/MPLUSRounded1c-Black.ttf "$C_TTF/Black.ttf"
python3 voice.py; OMP_NUM_THREADS=1 NUMBA_NUM_THREADS=1 python3 cut.py "$img" "$C_CUT"
python3 office.py meet "$C_BG/meet.png" .7 12 10 10 >/dev/null; python3 office.py table "$C_BG/desk.png" 1.4 12 >/dev/null
python3 audio.py; python3 film.py; bash finish.sh ../shorts.mp4; python3 thumb.py ../shorts.mp4 ../thumbnail.png; python3 verify.py
