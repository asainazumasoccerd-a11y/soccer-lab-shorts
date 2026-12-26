"""サムネイル（1080x1920 PNG）。動画と同じ背景・Jolly・スマホ画面で作る。使い方: python3 thumbnail.py <work_dir> <out_png>"""
from render import *  # noqa

f = bg_src("morning-desk").crop((0, 0, W, H)).convert("RGBA")
place(f, phone("thumb.p0"), 400, 1615, 1.0, rot=5)
place(f, big((("この動画、", WHITE),), 118), CX - 100, 325)
place(f, big((("承認タップ", YELLOW),), 166), CX, 505)
place(f, big((("だけ", WHITE),), 138), CX, 672)
place(f, jolly("point", 960), 665, 1255)
f = f.convert("RGB")
f.save(sys.argv[2])
f.resize((432, 768), Image.LANCZOS).save(os.path.join(WORK, "thumb_small.png"))
