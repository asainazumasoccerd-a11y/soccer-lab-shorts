#!/usr/bin/env bash
# 制作ツールの取得（音声合成・描画ソフト・書体だけ。画像・映像・音楽は取得しない）
# 使い方: bash setup.sh 作業フォルダ   （Ubuntu、Python 3.13、uv、ffmpeg が前提）
set -euo pipefail
D=$1; HERE=$(cd "$(dirname "$0")" && pwd); GH=https://github.com; C=0.16.3; W=voicevox_core-$C-cp310-abi3-manylinux_2_34_x86_64.whl
mkdir -p "$D"/vv/{vvms,fonts,dl}; cd "$D"
apt-get update -qq || true
apt-get install -y -qq libegl1 libgl1-mesa-dri libxi6 libxxf86vm1 libxfixes3 libxkbcommon0 libsm6
get(){ [ -s "$1" ] || curl -sSfL -o "$1" "$2"; }
get vv/dl/$W $GH/VOICEVOX/voicevox_core/releases/download/$C/$W
[ -d venv ] || uv venv -p 3.13 venv
uv pip install -p venv/bin/python -r "$HERE/requirements.txt" vv/dl/$W
cd vv
[ -d voicevox_onnxruntime-linux-x64-1.17.3 ] || curl -sSfL $GH/VOICEVOX/onnxruntime-builder/releases/download/voicevox_onnxruntime-1.17.3/voicevox_onnxruntime-linux-x64-1.17.3.tgz | tar xz
[ -d open_jtalk_dic_utf_8-1.11 ] || curl -sSfL $GH/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz | tar xz
for v in 4 9 12; do get vvms/$v.vvm $GH/VOICEVOX/voicevox_vvm/releases/download/$C/$v.vvm; done      # 玄野武宏 / 白上虎太郎 / 雀松朱司
for w in Medium Bold Black; do get fonts/NotoSansJP-$w.otf https://raw.githubusercontent.com/notofonts/noto-cjk/main/Sans/SubsetOTF/JP/NotoSansJP-$w.otf; done
