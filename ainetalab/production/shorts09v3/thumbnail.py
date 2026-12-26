"""サムネイル（1080x1920 PNG）。動画と同じ背景・Jolly・スマホ画面で作る。
使い方: python3 thumbnail.py <work_dir> <out_png>"""
import sys
from render import *  # noqa

f = bg_src("morning-desk").crop((0, 0, W, H)).convert("RGBA")
place(f, phone("thumb"), 300, 1560, .86, rot=7)
place(f, big("th0"), CX, 335)
place(f, big("th1"), CX, 540)
place(f, big("th2"), CX, 765)
place(f, jolly("point", 900), 610, 1290)
f = f.convert("RGB")
f.save(sys.argv[2])
f.resize((432, 768), Image.LANCZOS).save(os.path.join(WORK, "thumb_small.png"))
# 確認画面に出す「できた動画」の1コマ（文字なし）
g = bg_src("desk-evening").crop((0, 0, W, H)).convert("RGBA")
place(g, jolly("wave", 1000), W / 2, 1050)
g.convert("RGB").resize((432, 768), Image.LANCZOS).save(os.path.join(WORK, "video.png"))
