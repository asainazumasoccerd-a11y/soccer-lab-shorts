"""キャラを切り抜いて作業フォルダへ。使い方: python3 prep.py <ainetalab_dir> <work_dir>"""
import os, sys
from PIL import Image
A, W = sys.argv[1:3]
os.makedirs(f"{W}/char", exist_ok=True)
for n in "normal point surprise think wave".split():
    Image.open(f"{A}/assets-v4/character/flask-{n}.png").convert("RGBA").crop((50, 157, 1330, 1597)).resize((375, 422), Image.LANCZOS).save(f"{W}/char/{n}.png")
