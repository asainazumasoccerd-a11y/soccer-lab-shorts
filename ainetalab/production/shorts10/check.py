"""Jolly が画面の文字・吹き出し・ボタンに重なっていないか、字幕・見出しがセーフゾーン内かを調べる。使い方: python3 check.py <work_dir>"""
from render import *  # noqa
import glob

BASE = [(255, 255, 255), (242, 242, 247)]
bad = 0
for p in sorted(glob.glob(os.path.join(WORK, "ui", "*.png"))):
    n = os.path.basename(p)[:-4]
    kind = n.split(".")[0]
    if kind not in SPOTS:
        continue
    pose, x, y, w = SPOTS[kind]
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ph = phone(n)
    place(im, ph, round(PX + (236.5 - 40) * Z - ph.width / 2) + ph.width / 2, ph.height % 2 / 2 + round(PY + (450 - 30) * Z))
    a = np.asarray(im)[..., :3].astype(int)
    free = np.min([np.abs(a - c).max(-1) for c in BASE], 0) < 5
    m = np.zeros((H, W), bool)
    for dy in (-14, -5, 0, 5):
        g = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        X, Y = pt(x, y)
        place(g, jolly(pose, round(w * Z)), X, Y + dy)
        m |= np.asarray(g)[..., 3] > 128
    ys = np.where(m.any(1))[0]
    k = int((m & ~free).sum())
    bad += k
    print(n, "overlap", k, "y", ys.min(), ys.max())
for c in CH:
    print(subtitle(c["text"]).width, c["text"])
print("TOTAL overlap", bad)
