#!/usr/bin/env bash
# VOICEVOX CORE (0.16.3) を Linux 上に用意する。GitHub API を使わず、リリースの直接URLから取得する。
# 使い方: production/setup_voicevox.sh [出力先 (既定: ~/.cache/ainetalab/voicevox)]
set -euo pipefail
DEST="${1:-$HOME/.cache/ainetalab/voicevox}"
CORE=0.16.3
ORT=1.17.3
mkdir -p "$DEST/vvms" "$DEST/fonts"
cd "$DEST"
GH=https://github.com
if ! python3 -c "import voicevox_core" 2>/dev/null; then
  curl -sSfL -o core.whl "$GH/VOICEVOX/voicevox_core/releases/download/$CORE/voicevox_core-$CORE-cp310-abi3-manylinux_2_34_x86_64.whl"
  mv core.whl "voicevox_core-$CORE-cp310-abi3-manylinux_2_34_x86_64.whl"
  pip install -q "voicevox_core-$CORE-cp310-abi3-manylinux_2_34_x86_64.whl"
fi
[ -d "voicevox_onnxruntime-linux-x64-$ORT" ] || curl -sSfL "$GH/VOICEVOX/onnxruntime-builder/releases/download/voicevox_onnxruntime-$ORT/voicevox_onnxruntime-linux-x64-$ORT.tgz" | tar xz
[ -d open_jtalk_dic_utf_8-1.11 ] || curl -sSfL "$GH/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz" | tar xz
# 4.vvm = 玄野武宏(style 11) / 剣崎雌雄
[ -f vvms/4.vvm ] || curl -sSfL -o vvms/4.vvm "$GH/VOICEVOX/voicevox_vvm/releases/download/$CORE/4.vvm"
# Noto Sans JP
for w in Medium Bold Black; do
  [ -f "fonts/NotoSansJP-$w.otf" ] || curl -sSfL -o "fonts/NotoSansJP-$w.otf" "https://raw.githubusercontent.com/notofonts/noto-cjk/main/Sans/SubsetOTF/JP/NotoSansJP-$w.otf"
done
echo "ready: $DEST"
