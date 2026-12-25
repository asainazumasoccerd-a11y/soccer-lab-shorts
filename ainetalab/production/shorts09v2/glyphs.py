"""v1 (リポジトリ内の out9) の画面から Noto Sans JP の文字を取り出し、文字の形(アルファ)だけの PNG にする。
外部ダウンロード禁止のルールの下で、フォントを取得し直さずに同じ書体を使うため。
使い方: python3 glyphs.py <out9_dir> <work_dir>"""
import os, subprocess, sys
import numpy as np
from PIL import Image
from timeline import CH

NAVY, PANEL, WHITE, PAPER = (11, 19, 43), (28, 37, 65), (255, 255, 255), (242, 244, 248)
YELLOW, EMERALD, CORAL, GREY, LINE = (255, 230, 0), (0, 209, 178), (255, 90, 95), (140, 152, 172), (58, 80, 107)
# 名前: (時刻, x0, y0, x1, y1, 地の色, 文字色の候補)
TXT = {
    "plan1": (7.4, 60, 312, 920, 432, NAVY, (WHITE, YELLOW)),
    "makaseru": (7.4, 250, 440, 730, 562, NAVY, (EMERALD,)),
    "korette": (2.0, 190, 745, 610, 835, PAPER, (NAVY,)),
    "kyou": (15.0, 250, 578, 730, 658, NAVY, (YELLOW,)),
    "item0": (15.0, 226, 750, 660, 830, PANEL, (WHITE,)),
    "item1": (15.0, 226, 922, 660, 1002, PANEL, (WHITE,)),
    "item2": (15.0, 226, 1094, 660, 1174, PANEL, (WHITE,)),
    "daihon": (19.0, 344, 428, 456, 484, EMERALD, (NAVY,)),
    "tehai": (19.0, 622, 428, 836, 484, EMERALD, (NAVY,)),
    "douga": (22.5, 150, 1112, 430, 1178, NAVY, (WHITE,)),
    "samune": (22.5, 550, 1112, 830, 1178, NAVY, (WHITE,)),
    "kakunin": (22.5, 270, 1270, 900, 1392, NAVY, (WHITE, YELLOW)),
    "yoyaku": (24.6, 216, 512, 344, 578, YELLOW, (NAVY,)),
    "shime": (24.6, 538, 512, 782, 578, CORAL, (NAVY,)),
    "oboe": (26.5, 150, 360, 830, 480, NAVY, (WHITE, YELLOW)),
    "sorosoro": (28.2, 365, 1268, 876, 1326, PAPER, (NAVY,)),
    "kotsu": (31.0, 370, 335, 610, 455, NAVY, (YELLOW,)),
    "ikkai": (31.0, 350, 610, 590, 684, PAPER, (NAVY,)),
    "mainichi": (35.0, 220, 292, 760, 430, NAVY, (WHITE, YELLOW)),
    **{f"day{k}": (35.6, 122, 518 + k * 108, 228, 562 + k * 108, PAPER, (NAVY,)) for k in range(4)},
    "yotei": (36.6, 648, 797, 742, 847, YELLOW, (NAVY,)),
    "konomi": (36.6, 796, 797, 890, 847, YELLOW, (NAVY,)),
    "tanomu": (42.0, 60, 345, 920, 455, NAVY, (WHITE, GREY)),
    "goto": (42.0, 110, 470, 870, 635, NAVY, (WHITE, YELLOW)),
    "lab": (43.9, 340, 1338, 640, 1402, NAVY, (GREY,)),
}


def luma(c):
    c = np.asarray(c, np.float32)
    return c[..., 0] * .299 + c[..., 1] * .587 + c[..., 2] * .114


def extract(a, bg, fgs):
    """輝度から文字のアルファを求め、字ごとに色を決める（色のにじみを避ける）"""
    y, yb = luma(a), luma(bg)
    out = np.zeros(a.shape[:2] + (4,), np.uint8)
    rough = np.abs(y - yb) / max(abs(luma(f) - yb) for f in fgs)
    on = np.concatenate([[False], (rough > 0.12).any(0), [False]])
    edge = np.flatnonzero(on[1:] != on[:-1])
    for x0, x1 in zip(edge[::2], edge[1::2]):
        px, m = a[:, x0:x1], rough[:, x0:x1]
        core = px[m > 0.8 * m.max()].astype(np.float32).mean(0)
        fg = min(fgs, key=lambda f: float(np.abs(core - np.array(f)).sum()))
        al = (y[:, x0:x1] - yb) / (luma(fg) - yb)
        out[:, x0:x1, :3] = fg
        out[:, x0:x1, 3] = np.clip((al - 0.08) / 0.86, 0, 1) * 255
    im = Image.fromarray(out)
    return im.crop((im.getchannel("A").getbbox()[0], 0, im.getchannel("A").getbbox()[2], im.height))


def main(src, work):
    os.makedirs(os.path.join(work, "glyphs"), exist_ok=True)
    save = lambda n, im: im.save(os.path.join(work, "glyphs", n + ".png"))
    mp4 = os.path.join(src, "ainetalab-muse-usage-shorts.mp4")

    def grab(t):
        raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", f"{t:.3f}", "-i", mp4, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                             capture_output=True, check=True).stdout
        return np.frombuffer(raw, np.uint8).reshape(1920, 1080, 3)
    cache = {}
    for n, (t, x0, y0, x1, y1, bg, fgs) in TXT.items():
        if t not in cache:
            cache[t] = grab(t)
        save(n, extract(cache[t][y0:y1, x0:x1], bg, fgs))
    for i, c in enumerate(CH):
        if not c["show"]:
            continue
        a = grab((c["start"] + c["end"]) / 2)
        # 下地の枠線を見つけて、その内側だけを使う
        ln = np.abs(a[1500:1560].astype(int) - LINE).sum(-1).mean(0) < 40
        xs = np.flatnonzero(ln)
        col = np.abs(a[1400:1660, 485:495].astype(int) - LINE).sum(-1).mean(1) < 40
        ys = np.flatnonzero(col) + 1400
        assert xs[0] < 490 < xs[-1] and ys[0] < 1530 < ys[-1], c["text"]
        save(f"sub{i:02d}", extract(a[ys[0] + 10:ys[-1] - 9, xs[0] + 14:xs[-1] - 13], NAVY, (WHITE,)))
    th = np.asarray(Image.open(os.path.join(src, "thumbnail.png")).convert("RGB"))
    for n, y0, y1 in (("th0", 285, 430), ("th1", 465, 690), ("th2", 705, 925)):
        save(n, extract(th[y0:y1], NAVY, (WHITE, YELLOW)))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
