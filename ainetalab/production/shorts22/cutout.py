"""Jolly の白背景を透過にする。端から塗りつぶして背景だけを選び、毛先は色の濃さから半透明にする（本体のクリーム色は残す）。
使い方: python3 cutout.py <work_dir>"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.abspath(os.path.join(HERE, "..", "..", "assets-v3", "character"))
LO, HI = 7.0, 30.0  # R-B の差: 背景(灰白)は0付近、毛は約25以上


def cut(im):
    a = np.asarray(im.convert("RGB"), np.float32)
    warm = np.asarray(im.convert("RGB").filter(ImageFilter.GaussianBlur(1.2)), np.float32)
    sat = warm[..., 0] - warm[..., 2]
    # 端から連続する「色みのない明るい」領域だけを背景にする
    m = Image.fromarray(np.where((sat < 14) & (warm.min(-1) > 150), 255, 0).astype(np.uint8))
    m = m.convert("L")
    pad = Image.new("L", (im.width + 2, im.height + 2), 255)
    pad.paste(m, (1, 1))
    ImageDraw.floodfill(pad, (0, 0), 128)
    bgm = np.asarray(pad)[1:-1, 1:-1] == 128
    near = np.asarray(Image.fromarray((bgm * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(17))) > 0
    al = np.where(near, np.clip((sat - LO) / (HI - LO), 0, 1), 1.0)
    al = np.where(bgm & (sat < LO), 0, al)
    # 毛先に混ざった背景の白を抜く
    bg = np.median(a[bgm], 0)
    k = np.maximum(al, .25)[..., None]
    rgb = np.where(near[..., None], np.clip((a - (1 - k) * bg) / k, 0, 255), a)
    return Image.fromarray(np.dstack([rgb, al * 255]).round().astype(np.uint8))


def bulb(rgba, src, box=(1168, 262, 1420, 552)):
    """考え中の電球: 元の淡い光は白背景に溶けていて四角く残るので、電球だけを抜き、光は描き直す"""
    a = np.asarray(src.convert("RGB").crop(box).filter(ImageFilter.GaussianBlur(1)), np.float32)
    sat = a[..., 0] - a[..., 2]
    thr = np.where(np.arange(sat.shape[0]) > 205, 33, 42)[:, None]
    m = Image.fromarray(np.where(sat > thr, 0, 255).astype(np.uint8))
    m = m.filter(ImageFilter.MinFilter(3))
    ImageDraw.floodfill(m, (0, 0), 128)
    solid = Image.fromarray(np.where(np.asarray(m) == 128, 0, 255).astype(np.uint8))
    solid = solid.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1.2))
    # 本体のふちにかかる左端は元の切り抜きを残す
    keep = np.asarray(rgba.crop(box)).copy()
    body = np.zeros(sat.shape, bool)
    body[:, :14] = True
    part = src.convert("RGB").crop(box).convert("RGBA")
    part.putalpha(solid)
    part = np.where(body[..., None], keep, np.asarray(part)).astype(np.uint8)
    glow = Image.new("L", rgba.size, 0)
    ImageDraw.Draw(glow).ellipse((1175, 315, 1345, 485), fill=150)
    lay = Image.new("RGBA", rgba.size, (255, 214, 110, 0))
    lay.putalpha(glow.filter(ImageFilter.GaussianBlur(38)))
    out = rgba.copy()
    out.paste(Image.fromarray(part), box[:2])
    # 電球まわりに残る薄い四角いにじみを消す
    b = np.asarray(out).copy()
    zone = np.zeros(b.shape[:2], bool)
    zone[180:620, 1190:] = True
    inner = np.zeros_like(zone)
    inner[box[1]:box[3], box[0]:box[2]] = True
    b[zone & ~inner & (b[..., 3] < 200)] = 0
    # 本体と電球の間: 本体のふちの線より右に残った光を消す
    ys = np.arange(230, 560)
    ex = np.interp(ys, (230, 300, 350, 400, 450, 500, 560), (1072, 1108, 1127, 1143, 1155, 1163, 1175))
    for y, e in zip(ys, ex):
        x = np.arange(int(e) - 2, 1182)
        b[y, x, 3] = (b[y, x, 3] * np.clip(1 - (x - e) / 5, 0, 1)).astype(np.uint8)
    lay.alpha_composite(Image.fromarray(b))
    return lay


def job(n):
    src = Image.open(os.path.join(SRC, f"jolly-{n}.png"))
    im = cut(src)
    im = bulb(im, src) if n == "think" else im
    im.crop((50, 85, 1550, 1512)).resize((888, 844), Image.LANCZOS).save(os.path.join(sys.argv[1], "char", n + ".png"))
    if n in ("normal", "wave"):  # イヤホンを付けた版: フードの左右に白いイヤホンを描く
        k = 3
        lay = Image.new("RGBA", (im.width * k // 2, im.height * k // 2), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        q = lambda *v: tuple(round(x * k / 2) for x in v)
        for x, _ in ((500, 1), (1112, -1)):
            d.rounded_rectangle(q(x - 24, 420, x + 24, 580), q(24)[0], fill="#ffffff", outline="#8d95a6", width=8)
            d.ellipse(q(x - 52, 366, x + 52, 470), fill="#ffffff", outline="#8d95a6", width=8)
            d.rounded_rectangle(q(x - 12, 548, x + 12, 562), q(5)[0], fill="#00D1B2")
        im.alpha_composite(lay.resize(im.size, Image.LANCZOS))
        im.crop((50, 85, 1550, 1512)).resize((888, 844), Image.LANCZOS).save(os.path.join(sys.argv[1], "char", n + "-ear.png"))


def train():
    """通勤の車窓: 朝の部屋の写真(assets-v2)の窓の外だけを切り出し、横に流した帯にする"""
    p = Image.open(os.path.join(SRC, "..", "..", "assets-v2", "bg", "bg-morning-desk.jpg")).convert("RGB").crop((800, 90, 1070, 760))
    p = p.resize((540, 1340), Image.LANCZOS)
    f = Image.new("RGB", (1080, 1340))
    f.paste(p, (0, 0))
    f.paste(p.transpose(Image.FLIP_LEFT_RIGHT), (540, 0))
    a = np.asarray(f, np.float32)
    a = sum(np.roll(a, i, 1) for i in range(-30, 31, 2)) / 31  # 横ぶれ。左右がつながる
    Image.fromarray(np.tile(a, (1, 2, 1)).round().astype(np.uint8)).save(os.path.join(sys.argv[1], "bg", "train.jpg"), quality=92)


if __name__ == "__main__":
    from multiprocessing import Pool
    for d in ("char", "bg"):
        os.makedirs(os.path.join(sys.argv[1], d), exist_ok=True)
    train()
    with Pool(min(4, os.cpu_count())) as p:
        p.map(job, ("normal", "wave", "point", "surprise", "think"))
