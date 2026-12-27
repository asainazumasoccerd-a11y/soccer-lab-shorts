#!/usr/bin/env bash
# Anthropic公式発表ページに掲載の公式デモ映像を取得し、30fpsの連番にする（#15 と v2 だけの例外。生ファイルはコミットしない）
# 出典: https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6   使い方: fetch_quotes.sh <work_dir>
set -euo pipefail
W="$1"; mkdir -p "$W/raw" "$W/clips"
get(){ # 名前 ファイルID
  [ -s "$W/raw/$1.mp4" ] || { curl -sSfL -o "$W/raw/$1.part" "https://assets.claude.com/$2.mp4"; mv "$W/raw/$1.part" "$W/raw/$1.mp4"; }
  [ -f "$W/clips/$1/done" ] || { mkdir -p "$W/clips/$1"; ffmpeg -v error -y -i "$W/raw/$1.mp4" -an -vf fps=30 -q:v 2 "$W/clips/$1/%05d.jpg"; touch "$W/clips/$1/done"; }
}
get bridge56 886fae760071841226c7635869d644ba76ba9bb4 & A=$!   # Blender・ゴールデンゲートブリッジ (Opus 5.6)
get puzzle55 8bc8352d7245e17dc2bcc38d72424bb4b215cd8e & B=$!   # ジグソーパズル (Opus 5.5)
get puzzle56 8da90e9347304ca67c474bbd4408e14457f4c501 & C=$!   # ジグソーパズル (Opus 5.6)
wait $A; wait $B; wait $C
