#!/bin/bash
# 全ショットを順に描く。既にあるコマは飛ばすので、止まっても同じコマンドで続きから
S=${TESTH_WORK:-/tmp/test-h}; cd $S
for i in 1 2 3; do for s in A O N1 E F2 I J D B N L G K H C F; do
  sp=12; case $s in A|O|N1) sp=28;; esac
  venv/bin/python h/render.py $s --w=810 --s=$sp >> cache/render_$s.log 2>&1
done; done; echo done > cache/render_done
