#!/usr/bin/env bash
# 制作ツール（音声合成とフォント）だけを .tools/ に取得する。画像・動画・音楽素材は取得しない。
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p .tools && cd .tools
dl() { [ -f "$(basename "$1")" ] || { curl -fsSL -o "$(basename "$1").part" "$1" && mv "$(basename "$1").part" "$(basename "$1")"; }; }
V=https://github.com/VOICEVOX
dl $V/voicevox_core/releases/download/0.16.2/voicevox_core-0.16.2-cp310-abi3-manylinux_2_34_x86_64.whl &
dl $V/onnxruntime-builder/releases/download/voicevox_onnxruntime-1.17.3/voicevox_onnxruntime-linux-x64-1.17.3.tgz &
dl https://github.com/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz &
for n in ${VVMS:-0 4 9}; do dl $V/voicevox_vvm/releases/download/0.16.2/$n.vvm & done
[ -d fonts/files ] || { mkdir -p npm && (cd npm && npm init -y >/dev/null && npm i --silent @fontsource/m-plus-rounded-1c) && cp -r npm/node_modules/@fontsource/m-plus-rounded-1c fonts; } &
wait
[ -d voicevox_onnxruntime-linux-x64-1.17.3 ] || tar xzf voicevox_onnxruntime-linux-x64-1.17.3.tgz
[ -d open_jtalk_dic_utf_8-1.11 ] || tar xzf open_jtalk_dic_utf_8-1.11.tar.gz
[ -d venv ] || { python3 -m venv venv; venv/bin/pip -q install ./voicevox_core-*.whl numpy; }
echo ready
