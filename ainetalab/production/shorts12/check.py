"""Jolly が吹き出し・リスト・表・字幕に重なっていないか（部品の外枠は ui.js が書き出した座標）と、見出し・字幕がセーフゾーン内かを調べる。
使い方: python3 check.py <work_dir>"""
from render import *  # noqa
import glob, re

rects = {}
for p in glob.glob(os.path.join(WORK, "ui", "*.rects.json")):
    rects.update(json.load(open(p)))
bad = 0
for n, rs in sorted(rects.items()):
    if n.split(".")[0] not in SPOTS:
        continue
    pose, x, y, w = SPOTS[n.split(".")[0]]
    m = np.zeros((H, W), bool)
    for dy in (-19, -5, 0, 5):
        g = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        X, Y = pt(x, y)
        place(g, jolly(pose, round(w * Z)), X, Y + dy)
        m |= np.asarray(g)[..., 3] > 128
    ys, xs = np.where(m)
    k = int(m[1470:].sum())  # 字幕の帯
    for a, b, c, d in rs:
        (x0, y0), (x1, y1) = pt(a, b), pt(c, d)
        k += int(m[max(0, round(y0)):round(y1), max(0, round(x0)):round(x1)].sum())
    bad += k
    if k or n.endswith("p1"):
        print(f"{n:9} overlap={k} x {xs.min()}-{xs.max()} y {ys.min()}-{ys.max()}")
src = open(os.path.join(HERE, "render.py")).read()
for size, body in re.findall(r"word\(f, t, .+?, (?:302|412|380), (\d+), (.+?)(?:, until=.+?)?\)\n", src):
    g = big(tuple(eval("(" + body + ",)")), int(size))
    r = CX + g.width / 2 - 36
    if r > 920:
        bad += 1; print("見出しが右160pxに入る", body, r)
for c in CH:
    if CX + subtitle(c["text"]).width / 2 > 920:
        bad += 1; print("字幕が右160pxに入る", c["text"])
print("NG", bad)
