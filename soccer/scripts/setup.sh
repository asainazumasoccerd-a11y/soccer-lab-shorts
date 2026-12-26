#!/usr/bin/env bash
# 初回セットアップ：依存関係・フォント・VOICEVOX エンジン（Docker）
set -euo pipefail
cd "$(dirname "$0")/.."
npm ci
mkdir -p public/fonts
[ -f public/fonts/NotoSansJP.ttf ] || curl -sSfL -o public/fonts/NotoSansJP.ttf \
  'https://raw.githubusercontent.com/google/fonts/main/ofl/notosansjp/NotoSansJP%5Bwght%5D.ttf'
# v2（3D版）用の書体
F=https://raw.githubusercontent.com/google/fonts/main/ofl
[ -f public/fonts/Dela.ttf ] || curl -sSfL -o public/fonts/Dela.ttf $F/delagothicone/DelaGothicOne-Regular.ttf
[ -f public/fonts/ZenKaku.ttf ] || curl -sSfL -o public/fonts/ZenKaku.ttf $F/zenkakugothicnew/ZenKakuGothicNew-Black.ttf
if ! curl -sf localhost:50021/version >/dev/null; then
  docker run -d --rm --name voicevox -p 50021:50021 voicevox/voicevox_engine:cpu-latest
  for i in $(seq 1 60); do curl -sf localhost:50021/version >/dev/null && break; sleep 2; done
fi
echo "VOICEVOX $(curl -s localhost:50021/version)"
