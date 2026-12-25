"""サムネイル（1080x1920 PNG）。動画と同じ素材（自分・段取り表・AI）をテンプレート描画する。
使い方: python3 thumbnail.py <work_dir> <out_png>"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from gfx import *  # noqa
import render as R

f = background()
# 文字（サムネ文字: 質問じゃなく、段取りを任せる）
place(f, R.spr_big(((("質問じゃなく、", WHITE),),), size=112), CX, 350)
place(f, R.spr_big(((("段取り", YELLOW), ("を", WHITE)),), size=196), CX, 565)
place(f, R.spr_big(((("任せる", YELLOW),),), size=196), CX, 805)
# 自分 → 段取り表 → AI
place(f, R.spr_plan(3), CX, 1210, scale=0.9)
place(f, R.spr_me(), CX - 310, 1480, scale=1.0)
place(f, R.spr_ai(0, 220), CX + 310, 1465)
f.convert("RGB").reduce(S).save(sys.argv[2])
print("saved", sys.argv[2])
