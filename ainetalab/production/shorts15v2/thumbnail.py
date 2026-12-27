"""サムネイル（1080x1920 PNG）。動画と同じ背景・キャラで作る。引用映像は使わない。使い方: python3 thumbnail.py <work_dir> <out_png>"""
from render import *  # noqa

f = bg_src("living-evening").crop((0, 0, W, H)).convert("RGBA")
place(f, big((("Claude 5.6", YELLOW),), 158), CX, 345)
place(f, big((("何が変わった？", WHITE),), 116), CX, 535)
place(f, mascot("surprise", 1110), CX + 20, 1190)
f = f.convert("RGB")
f.save(sys.argv[2])
f.resize((120, 213), Image.LANCZOS).save(os.path.join(WORK, "thumb_small.png"))
