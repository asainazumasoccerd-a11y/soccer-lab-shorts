#!/bin/bash
# 構図確認：各ショットを粗く数コマずつ： thumbs.sh "A B C" コマ数
cd ${TESTH_WORK:-/tmp/test-h}
for s in $1; do n=$(venv/bin/python -c "import json;print(json.load(open('cache/len.json'))['$s'])"); venv/bin/python h/render.py $s 0 $n $(( (n-1)/($2-1) )) --w=${3:-360} --s=${4:-10} --out=$PWD/tx/ --force=1 2>&1 | grep -E "^$s [0-9]|Error|Traceback" ; done
