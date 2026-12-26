"""サムネイル（1080x1920 PNG）。動画と同じ背景・Jolly・スマホ画面で作る。使い方: python3 thumbnail.py <work_dir> <out_png>"""
from render import *  # noqa

f = bg_src("living-evening").crop((0, 0, W, H)).convert("RGBA")
place(f, phone("thumb.p0"), 420, 1520, 1.0, rot=4)
place(f, big((("毎週の連絡が", WHITE),), 128), CX, 330)
place(f, big((("自動", YELLOW),), 250), CX - 165, 545)
place(f, big((("になった", WHITE),), 100), CX + 245, 600)
place(f, jolly("point", 960), 665, 1370)
f = f.convert("RGB")
f.save(sys.argv[2])
f.resize((120, 213), Image.LANCZOS).save(os.path.join(WORK, "thumb_small.png"))
