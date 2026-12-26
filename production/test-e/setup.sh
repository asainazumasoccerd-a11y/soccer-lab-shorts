#!/bin/bash
# 制作ツールの取得（音声合成と書体だけ。画像・映像・音楽は取得しない）
set -e; cd "$(dirname "$0")"; mkdir -p fonts .voicevox; G=https://github.com; F=https://raw.githubusercontent.com/google/fonts/main/ofl
get(){ [ -s "$1" ] || curl -fsSL -o "$1" "$2"; }
get fonts/Potta.ttf $F/pottaone/PottaOne-Regular.ttf & get fonts/Maru.ttf $F/mplusrounded1c/MPLUSRounded1c-Black.ttf & get fonts/Reggae.ttf $F/reggaeone/ReggaeOne-Regular.ttf &
cd .voicevox; W=voicevox_core-0.16.2-cp310-abi3-manylinux_2_34_x86_64.whl
get $W $G/VOICEVOX/voicevox_core/releases/download/0.16.2/$W &
(curl -fsSL $G/VOICEVOX/onnxruntime-builder/releases/download/voicevox_onnxruntime-1.17.3/voicevox_onnxruntime-linux-x64-1.17.3.tgz | tar xz) &
(curl -fsSL $G/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz | tar xz) &
# 4=玄野武宏 9=白上虎太郎 15=青山龍星(熱血)
for i in ${VVMS:-4 9 15}; do get $i.vvm $G/VOICEVOX/voicevox_vvm/releases/download/0.16.2/$i.vvm & done; wait
python3 -m venv venv; venv/bin/pip -q install ./$W numpy
cd ..; [ -d node_modules/three ] || npm i; python3 -c 'import scipy' || pip install scipy
