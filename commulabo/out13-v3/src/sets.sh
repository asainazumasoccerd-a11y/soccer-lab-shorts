#!/bin/bash
# 背景5枚と机の層を描く。 bash sets.sh <出力フォルダ>
d=$(cd "$(dirname "$0")" && pwd); o=$1; mkdir -p "$o"; export THR=2
r(){ python3 "$d/office.py" "$1" "$o/$2.png" "$3" "$4" $5 $6 >"$o/$2.log" 2>&1; }
(r day am .7 22 10 0; r day noon .7 22 12 40; r desk desk 1.4 20) & (r eve eve .7 22 17 10; r night night .7 24 20 10; r day2 am2 .7 22 10 5; r day2 pm2 .7 22 16 0) & wait; echo done
