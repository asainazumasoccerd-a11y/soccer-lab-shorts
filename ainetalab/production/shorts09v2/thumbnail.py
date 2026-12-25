"""サムネイル（1080x1920 PNG）。動画と同じ背景とマスコットで作る。
使い方: python3 thumbnail.py <work_dir> <out_png>"""
import sys
from render import *  # noqa

f = bg_src("morning-desk").crop((0, 0, W, H)).convert("RGBA")
place(f, big("th0"), CX, 355)
place(f, big("th1"), CX, 575)
place(f, big("th2"), CX, 815)
place(f, mascot("point", 660), CX, 1300)
f.convert("RGB").save(sys.argv[2])
