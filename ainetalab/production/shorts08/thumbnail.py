"""サムネイル（1080x1920 PNG）。動画シーン2と同じ素材（10枚のカードから選んだ1枚 → 文章を直す仕事のカード）をテンプレート描画する。
使い方: python3 thumbnail.py <work_dir> <out_png>"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from gfx import *  # noqa
import render as R

f = background()
# 文字（サムネ文字: 10個から1つ選んだ）
big = R.spr_big(((("10個", WHITE), ("から", WHITE)), (("1つ", YELLOW), ("選んだ", WHITE))), size=150)
place(f, big, CX, 560)
# 10枚のカード（選んだ1枚だけ黄色で持ち上げる）
y = 940
for j, i in enumerate(R.FINAL):
    x = CX - 4.5 * 92 + j * 92
    if j == R.PICK:
        place(f, R.spr_card_small(R.CARD_AI[i], "win"), x, y - 50, scale=1.9)
    else:
        place(f, R.spr_card_small(R.CARD_AI[i], "on"), x, y, scale=1.3, alpha=0.45)
# 選んだ仕事のカード（文章を直す）。選んだ1枚から矢印で
place(f, R.spr_arrow_down(YELLOW, 110), CX - 4.5 * 92 + R.PICK * 92, 1050)
place(f, R.spr_job(), CX, 1300, scale=1.35)
f.convert("RGB").reduce(S).save(sys.argv[2])
print("saved", sys.argv[2])
