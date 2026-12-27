"""サムネイル（1080x1920 PNG）。背景と文字は #16 と同じで、キャラだけフラスコ型にする。使い方: python3 thumbnail.py <work_dir> <out_png>"""
import os, sys
from render import R, flask, Image

f = R.bg_src("living-evening").crop((0, 0, R.W, R.H)).convert("RGBA")
R.place(f, R.big((("ChatGPTが", R.YELLOW),), 158), R.CX, 345)
R.place(f, R.big((("目を持った？", R.WHITE),), 138), R.CX, 535)
R.place(f, flask("surprise", 1220), 543, 1262)
f = f.convert("RGB")
f.save(sys.argv[2])
f.resize((120, 213), Image.LANCZOS).save(os.path.join(R.WORK, "thumb_small.png"))
