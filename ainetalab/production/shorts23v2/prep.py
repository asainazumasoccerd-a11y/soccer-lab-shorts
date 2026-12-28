"""フォント以外の画像（キャラ・背景・実物素材）を作業フォルダに用意する。
使い方: python3 prep.py <ainetalab_dir> <work_dir> <raw_dir>
raw_dir には実物素材の生ファイルを置く（取得元は out23v2/report.md。コミットしない）。"""
import os, sys
from PIL import Image
A, W, R = sys.argv[1:4]
for d in "char bg media".split():
    os.makedirs(f"{W}/{d}", exist_ok=True)
for n in "normal point surprise think wave".split():  # 胴体の中心 x=690、星の先〜靴底をそろえて切り抜く
    Image.open(f"{A}/assets-v4/character/flask-{n}.png").convert("RGBA").crop((50, 157, 1330, 1597)).resize((375, 422), Image.LANCZOS).save(f"{W}/char/{n}.png")
im = Image.open(f"{A}/assets-v2/bg/bg-living-evening.jpg").convert("L")  # 1966年の場面は、同じ写真をセピア調にする
Image.merge("RGB", [im.point(lambda v, k=k: int(min(255, v * k))) for k in (1.05, .86, .62)]).save(f"{W}/bg/bg-living-sepia.jpg", quality=92)
for src, dst in [("Teletype-IMG_7287.jpg", "eliza.jpg"), ("apple-page.png", "siri.png"), ("ibm-watson.jpg", "watson.jpg"),
                 ("ModalNet-21.png", "attn.png"), ("oai-page.png", "chatgpt.png")]:
    i = Image.open(f"{R}/{src}").convert("RGBA")
    c = Image.new("RGB", i.size, "white")
    c.paste(i, (0, 0), i)
    c.save(f"{W}/media/{dst}", quality=95)
