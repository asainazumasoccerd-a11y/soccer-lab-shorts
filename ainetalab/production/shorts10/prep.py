"""画面の中で使う小さな画像を作る: AIのアイコンと「できた動画」の1コマ。使い方: python3 prep.py <work_dir>"""
from render import *  # noqa

im = Image.open(os.path.join(WORK, "jolly", "normal.png")).crop((400, 60, 1200, 860))
b = Image.new("RGBA", im.size, (217, 245, 239, 255))
b.alpha_composite(im)
b.resize((200, 200), Image.LANCZOS).save(os.path.join(WORK, "jolly", "face.png"))
g = bg_src("desk-evening").crop((0, 0, W, H)).convert("RGBA")
place(g, jolly("wave", 1000), W / 2, 1050)
g.convert("RGB").resize((432, 768), Image.LANCZOS).save(os.path.join(WORK, "video.png"))
