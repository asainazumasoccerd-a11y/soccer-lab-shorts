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
# 見出し: heads() に渡る文字を各場面を描いて集める
seen = {}
_big = big
def spy(segs, size):
    seen[(segs, size)] = 1
    return _big(segs, size)
import render
render.big = globals()["big"] = spy
render.show = lambda *a: None
render.quote = lambda *a: None
im = Image.new("RGBA", (W, H))
for k in range(len(render.SCENES)):
    for t in np.arange(SCENE_T[k], SCENE_T[k + 1], .5):
        render.SCENES[k](im, t)
print("見出し", len(seen))
for segs, size in seen:
    r = CX + _big(segs, size).width / 2 - 36
    if r > 920:
        bad += 1; print("見出しが右160pxに入る", segs, r)
print("引用", [(q[2], round(q[1] - q[0], 2)) for q in QUOTES], "合計", round(QTOTAL, 2), "秒")
for c in CH:
    if CX + subtitle(c["text"]).width / 2 > 920:
        bad += 1; print("字幕が右160pxに入る", c["text"])
print("NG", bad)
