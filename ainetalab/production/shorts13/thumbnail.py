"""サムネイル（1080x1920 PNG）。動画と同じ背景・Jolly・スマホ画面で作る。使い方: python3 thumbnail.py <work_dir> <out_png>"""
from render import *  # noqa

f = bg_src("living-evening").crop((0, 0, W, H)).convert("RGBA")
place(f, phone("thumb.p0"), 390, 1530, 1.0, rot=4)
place(f, big((("幹事の段取り、", WHITE),), 126), CX + 20, 330)
place(f, big((("AIが", WHITE), ("やります", YELLOW)), 134), CX, 510)
place(f, jolly("wave<", 920), 728, 1440)  # 上げた手をリストの反対側へ
f = f.convert("RGB")
f.save(sys.argv[2])
f.resize((120, 213), Image.LANCZOS).save(os.path.join(WORK, "thumb_small.png"))
