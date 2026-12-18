#!/usr/bin/env bash
# VOICEVOX CORE 0.16.2 + ONNX Runtime + OpenJTalk辞書 + 玄野武宏モデル(4.vvm) を .voicevox/ に導入する。
# GitHub API は使わず、各リリースの直接ダウンロードURLを固定で叩く（制限付きネットワーク向け）。
# 4.vvm の利用は VOICEVOX 音声ライブラリの利用規約に従う（クレジット「VOICEVOX:玄野武宏」）。
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p .voicevox && cd .voicevox
dl() { [ -f "$(basename "$1")" ] || curl -fsSL -o "$(basename "$1")" "$1"; }
dl https://github.com/VOICEVOX/voicevox_core/releases/download/0.16.2/voicevox_core-0.16.2-cp310-abi3-manylinux_2_34_x86_64.whl
dl https://github.com/VOICEVOX/onnxruntime-builder/releases/download/voicevox_onnxruntime-1.17.3/voicevox_onnxruntime-linux-x64-1.17.3.tgz
dl https://github.com/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz
dl https://github.com/VOICEVOX/voicevox_vvm/releases/download/0.16.2/4.vvm
[ -d voicevox_onnxruntime-linux-x64-1.17.3 ] || tar xzf voicevox_onnxruntime-linux-x64-1.17.3.tgz
[ -d open_jtalk_dic_utf_8-1.11 ] || tar xzf open_jtalk_dic_utf_8-1.11.tar.gz
[ -d venv ] || python3 -m venv venv
venv/bin/pip -q install ./voicevox_core-0.16.2-cp310-abi3-manylinux_2_34_x86_64.whl
echo "VOICEVOX ready"
