#!/usr/bin/env bash
# 制作ツール一式（Blender, VOICEVOX, RIFE, FluidSynth, フォント）を取得する。Ubuntu / Python 3.13 で確認
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p .tools/ttf .tools/rife .work
pip install -q bpy==5.3.1 opencv-python-headless pillow numpy
apt-get update -q >/dev/null; apt-get install -y -q ffmpeg unzip libvulkan1 mesa-vulkan-drivers fluidsynth fluid-soundfont-gm >/dev/null
cd .tools
dl() { [ -f "$2" ] || { curl -fsSL -o "$2.part" "$1" && mv "$2.part" "$2"; }; }
V=https://github.com/VOICEVOX
dl $V/voicevox_core/releases/download/0.16.2/voicevox_core-0.16.2-cp310-abi3-manylinux_2_34_x86_64.whl voicevox_core-0.16.2-cp310-abi3-manylinux_2_34_x86_64.whl
dl $V/onnxruntime-builder/releases/download/voicevox_onnxruntime-1.17.3/voicevox_onnxruntime-linux-x64-1.17.3.tgz ort.tgz
dl https://github.com/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz dic.tgz
for n in 0 4 9; do dl $V/voicevox_vvm/releases/download/0.16.2/$n.vvm $n.vvm; done
for w in Regular Bold ExtraBold Black; do dl https://raw.githubusercontent.com/google/fonts/main/ofl/mplusrounded1c/MPLUSRounded1c-$w.ttf ttf/MPLUSRounded1c-$w.ttf; done
dl https://github.com/nihui/rife-ncnn-vulkan/releases/download/20221029/rife-ncnn-vulkan-20221029-ubuntu.zip rife/r.zip
[ -d voicevox_onnxruntime-linux-x64-1.17.3 ] || tar xzf ort.tgz
[ -d open_jtalk_dic_utf_8-1.11 ] || tar xzf dic.tgz
ls -d rife/rife-ncnn-vulkan* >/dev/null 2>&1 || (cd rife && unzip -q r.zip && chmod +x rife-*/rife-ncnn-vulkan)
[ -d venv ] || { python3 -m venv venv; venv/bin/pip -q install ./voicevox_core-*.whl numpy; }
echo ready
