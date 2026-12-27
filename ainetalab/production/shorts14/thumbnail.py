"""サムネイル（1080x1920 PNG）。動画と同じ背景・Jolly・スマホ画面で作る。使い方: python3 thumbnail.py <work_dir> <out_png>"""
from render import *  # noqa

f = bg_src("morning-desk").crop((0, 0, W, H)).convert("RGBA")
place(f, phone("thumb.p0"), 390, 1530, 1.0, rot=4)
place(f, big((("今月の支出、", WHITE),), 134), CX + 24, 330)
place(f, big((("AIが", WHITE), ("見える化", YELLOW)), 128), CX, 510)
place(f, jolly("wave<", 940), 724, 1410)
f = f.convert("RGB")
f.save(sys.argv[2])
f.resize((120, 213), Image.LANCZOS).save(os.path.join(WORK, "thumb_small.png"))
