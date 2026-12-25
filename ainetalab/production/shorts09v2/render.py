"""AIネタラボ Shorts #9 v2 の映像: 実写風背景＋マスコット。音声は v1 (out9) の音声ストリームを無加工でコピーする。
使い方: python3 render.py <work_dir> <out_mp4> [--stills t1,t2,...]   (先に glyphs.py を実行しておく)
図は4倍で描いて縮小した部品を、1080x1920 に直接重ねる。"""
import math, os, subprocess, sys
from functools import lru_cache
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "common"))
import gfx
from gfx import (s, prog, clamp, lerp, ease_out, ease_in_out, ease_back, draw_check, draw_person,
                 NAVY, PANEL, LINE, GREY, WHITE, YELLOW, EMERALD, CORAL, PAPER)
from timeline import CH, DUR, SCENE_T, cs

gfx.S = 4  # 部品は4倍で描く
W, H, CX, FPS = 1080, 1920, 490, 30
SOFT = (205, 214, 230)
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
ASSETS = os.path.join(ROOT, "assets-v2")
V1 = os.path.join(ROOT, "out9", "ainetalab-muse-usage-shorts.mp4")
WORK = sys.argv[1]

# ---------------------------------------------------------------- 背景
# 名前: (切り抜きの左上x, y, 幅, 暗さ)。雑誌名やキャラクター置物など、実在の作品・商品に見える小物が画面に入らない範囲で切る
BGS = {
    "morning-desk": (110, 0, 935, 0.40),
    "desk-evening": (232, 150, 848, 0.36),
    "phone-reminder": (60, 150, 980, 0.42),
    "living-evening": (0, 0, 910, 0.36),
}
SCENE_BG = ["morning-desk", "morning-desk", "desk-evening", "phone-reminder", "living-evening", "living-evening"]
XFADE = 0.7


@lru_cache(None)
def bg_src(name):
    """切り抜いて少し大きめ(1.06倍)に拡大し、濃紺を重ねる。上と字幕まわりは少し濃くする"""
    x, y, w, dark = BGS[name]
    im = Image.open(os.path.join(ASSETS, "bg", f"bg-{name}.jpg")).convert("RGB")
    h = w * H / W
    im = im.resize((round(W * 1.06), round(H * 1.06)), Image.LANCZOS, box=(x, y, x + w, min(y + h, im.height)))
    a = np.asarray(im, np.float32)
    v = np.linspace(0, 1, a.shape[0])[:, None, None]
    k = dark + 0.12 * np.clip(1 - v / 0.35, 0, 1) + 0.16 * np.exp(-((v - 0.8) / 0.09) ** 2)
    a = a * (1 - k) + np.array(NAVY, np.float32) * k
    return Image.fromarray(a.round().astype(np.uint8))


def bg_at(name, t, t0, t1):
    """ゆっくり寄る"""
    im = bg_src(name)
    z = lerp(1.06, 1.0, clamp((t - t0) / (t1 - t0)))
    w, h = W * z, H * z
    x, y = (im.width - w) / 2, (im.height - h) / 2
    return im.transform((W, H), Image.AFFINE, (z, 0, x, 0, z, y), Image.BICUBIC)


def bg_spans():
    out = []
    for k, n in enumerate(SCENE_BG):
        if out and out[-1][0] == n:
            out[-1][2] = SCENE_T[k + 1]
        else:
            out.append([n, SCENE_T[k], SCENE_T[k + 1]])
    return out


SPANS = bg_spans()


def background(t):
    i = max(j for j, sp in enumerate(SPANS) if sp[1] <= t)
    n, a, b = SPANS[i]
    im = bg_at(n, t, a - XFADE, b)
    if i and t < a + XFADE / 2:
        p = SPANS[i - 1]
        im = Image.blend(bg_at(p[0], t, p[1] - XFADE, p[2]), im, 0.5 + (t - a) / XFADE)
    elif i + 1 < len(SPANS) and t > b - XFADE / 2:
        q = SPANS[i + 1]
        im = Image.blend(im, bg_at(q[0], t, q[1] - XFADE, q[2]), (t - (b - XFADE / 2)) / XFADE)
    return im.convert("RGBA")


# ---------------------------------------------------------------- 配置
def place(dst, im, x, y, scale=1.0, alpha=1.0, rot=0.0, anchor="c"):
    """中心(または左中)を (x, y) に、小数座標のまま置く"""
    if alpha <= 0.004 or scale <= 0.02:
        return
    if anchor == "l":
        x += im.width * scale / 2
    if rot:
        im = im.rotate(rot, Image.BICUBIC, expand=True)
    w, h = im.width * scale, im.height * scale
    x0, y0 = x - w / 2, y - h / 2
    ix, iy = math.floor(x0), math.floor(y0)
    if scale < 0.6:
        im = im.resize((max(1, round(w)), max(1, round(h))), Image.LANCZOS)
        ix, iy = round(x0), round(y0)
    elif abs(scale - 1) > 1e-3 or abs(x0 - ix) > 0.02 or abs(y0 - iy) > 0.02:
        ow, oh = math.ceil(w) + 2, math.ceil(h) + 2
        k = 1 / scale
        im = im.transform((ow, oh), Image.AFFINE, (k, 0, -(x0 - ix) * k, 0, k, -(y0 - iy) * k), Image.BICUBIC)
    if alpha < 0.996:
        im = im.copy()
        im.putalpha(im.getchannel("A").point([int(v * alpha) for v in range(256)]))
    sx, sy = max(0, -ix), max(0, -iy)
    ex, ey = min(im.width, dst.width - ix), min(im.height, dst.height - iy)
    if ex > sx and ey > sy:
        dst.alpha_composite(im, (ix + sx, iy + sy), (sx, sy, ex, ey))


def shape(w, h, fn):
    im = gfx.canvas(w, h)
    fn(ImageDraw.Draw(im))
    return im.reduce(gfx.S)


def pop(t, t0, dur=0.4):
    return ease_back(prog(t, t0, dur))


def fly(t, t0, dur=0.4):
    return ease_out(prog(t, t0, dur))


# ---------------------------------------------------------------- 文字
@lru_cache(None)
def raw(name):
    im = Image.open(os.path.join(WORK, "glyphs", name + ".png"))
    return im.crop(im.getchannel("A").point(lambda v: 255 * (v > 20)).getbbox())


@lru_cache(None)
def glyph(name, part=None, color=None):
    """part: 文字色が最初に変わるところで分けた 0=前半 / 1=後半"""
    im = raw(name)
    if part is not None:
        a = np.asarray(im)
        cols = [tuple(a[a[:, x, 3] > 200][:0].ravel()) or tuple(a[np.argmax(a[:, x, 3]), x, :3]) if a[:, x, 3].max() > 150 else None
                for x in range(im.width)]
        first = next(c for c in cols if c)
        cut = next(x for x, c in enumerate(cols) if c and c != first)
        im = im.crop((0, 0, cut - 4, im.height) if part == 0 else (cut - 4, 0, im.width, im.height))
        im = im.crop(im.getchannel("A").getbbox())
    if color:
        im = im.copy()
        solid = Image.new("RGBA", im.size, color + (255,))
        solid.putalpha(im.getchannel("A"))
        im = solid
    return im


@lru_cache(None)
def big(name, part=None, color=None, scale=1.0):
    """写真の上でも読めるように、濃紺の縁取りとやわらかい影を付けた大文字"""
    g = glyph(name, part, color)
    if scale != 1:
        g = g.resize((round(g.width * scale), round(g.height * scale)), Image.LANCZOS)
    pad = 36
    al = Image.new("L", (g.width + 2 * pad, g.height + 2 * pad), 0)
    al.paste(g.getchannel("A"), (pad, pad))
    edge = al.filter(ImageFilter.GaussianBlur(4)).point(lambda v: min(255, int(v * 7)))
    halo = al.filter(ImageFilter.GaussianBlur(14)).point(lambda v: min(150, int(v * 1.1)))
    im = Image.new("RGBA", al.size, NAVY + (0,))
    im.putalpha(Image.fromarray(np.maximum(np.asarray(edge), np.asarray(halo))))
    im.alpha_composite(g, (pad, pad))
    return im


def word(f, t, t0, x, y, *a, anchor="l", **k):
    """大文字をポンと出す。anchor=l のとき x は文字の左端"""
    p = pop(t, t0, 0.45)
    if p > 0:
        im = big(*a, **k)
        cx = x - 36 + im.width / 2 if anchor == "l" else x
        place(f, im, cx, y, 0.7 + 0.3 * p, clamp(p * 1.5))


@lru_cache(None)
def spr_sub(i):
    """v1 と同じ字幕: 白文字・濃紺の縁取り・濃紺の下地"""
    g = raw(f"sub{i:02d}")
    two = g.height > 100
    w, h = g.width + 72, 204 if two else 122
    im = shape(w, h, lambda d: d.rounded_rectangle((0, 0, s(w) - 1, s(h) - 1), s(22), fill=NAVY + (225,), outline=LINE, width=s(3)))
    al = Image.new("L", im.size, 0)
    al.paste(g.getchannel("A"), ((im.width - g.width) // 2, (im.height - g.height) // 2))
    edge = Image.new("RGBA", im.size, NAVY + (0,))
    edge.putalpha(al.filter(ImageFilter.GaussianBlur(3.5)).point(lambda v: min(255, int(v * 7))))
    im.alpha_composite(edge)
    im.alpha_composite(g, ((im.width - g.width) // 2, (im.height - g.height) // 2))
    return im


# ---------------------------------------------------------------- 部品
@lru_cache(None)
def mascot(name, dia):
    """マスコットを円形に切り抜き、エメラルドの輪を付ける"""
    src = Image.open(os.path.join(ASSETS, "character", f"mascot-{name}.png")).convert("RGB")
    cx, cy, r = 805, 795, 535
    im = src.resize((dia, dia), Image.LANCZOS, box=(cx - r, cy - r, cx + r, cy + r)).convert("RGBA")
    im.putalpha(shape(dia, dia, lambda d: d.ellipse((s(2), s(2), s(dia - 2), s(dia - 2)), fill=WHITE)).getchannel("A"))
    pad = 24
    out = Image.new("RGBA", (dia + 2 * pad,) * 2, (0, 0, 0, 0))
    sh = Image.new("L", out.size, 0)
    ImageDraw.Draw(sh).ellipse((pad, pad + 6, pad + dia, pad + 6 + dia), fill=170)
    out.putalpha(sh.filter(ImageFilter.GaussianBlur(9)))
    out.alpha_composite(im, (pad, pad))
    lw = max(5, dia // 45)
    out.alpha_composite(shape(dia, dia, lambda d: d.ellipse((0, 0, s(dia) - 1, s(dia) - 1), outline=EMERALD, width=s(lw))), (pad, pad))
    return out


@lru_cache(None)
def card(w, h, r=30, fill=NAVY + (205,), outline=LINE, lw=4):
    return shape(w, h, lambda d: d.rounded_rectangle((0, 0, s(w) - 1, s(h) - 1), s(r), fill=fill, outline=outline, width=s(lw)))


@lru_cache(None)
def pill(name, fill, scale=1.0):
    g = glyph(name)
    if scale != 1:
        g = g.resize((round(g.width * scale), round(g.height * scale)), Image.LANCZOS)
    w, h = g.width + round(g.height * 1.1), round(g.height * 1.75)
    im = card(w, h, h / 2, fill, None, 0).copy()
    im.alpha_composite(g, ((w - g.width) // 2, (h - g.height) // 2))
    return im


@lru_cache(None)
def badge(size=60):
    def fn(d):
        d.ellipse((0, 0, s(size) - 1, s(size) - 1), fill=EMERALD)
        draw_check(d, size / 2, size / 2 + 1, size * .56, NAVY, width=size * .13)
    return shape(size, size, fn)


@lru_cache(None)
def cross(r, lw):
    def fn(d):
        a, b, q = lw, 2 * r + lw, lw / 2
        for p in ((a, a, b, b), (a, b, b, a)):
            d.line([s(v) for v in p], fill=CORAL, width=s(lw))
            for x, y in (p[:2], p[2:]):
                d.ellipse((s(x - q), s(y - q), s(x + q), s(y + q)), fill=CORAL)
    return shape(2 * r + 2 * lw, 2 * r + 2 * lw, fn)


@lru_cache(None)
def say(name, scale=1.0, tail="r"):
    """吹き出し。しっぽは右上のマスコット側ではなく、話す人の側へ"""
    g = glyph(name)
    g = g.resize((round(g.width * scale), round(g.height * scale)), Image.LANCZOS)
    w, h = g.width + 76, g.height + 66

    def fn(d):
        d.rounded_rectangle((0, 0, s(w) - 1, s(h)), s(36), fill=PAPER)
        d.polygon([(s(62), s(h - 4)), (s(100), s(h - 4)), (s(56), s(h + 26))], fill=PAPER)
    im = shape(w, h + 28, fn)
    im.alpha_composite(g, ((w - g.width) // 2, (h - g.height) // 2))
    return im


@lru_cache(None)
def plan(done, w=640, h=470):
    """段取り表: 3つの手順が線でつながる"""
    def fn(d):
        d.rounded_rectangle((0, 0, s(w) - 1, s(h) - 1), s(36), fill=NAVY + (215,), outline=YELLOW, width=s(6))
        x, y0, dy = 100, 100, 135
        d.line((s(x), s(y0), s(x), s(y0 + 2 * dy)), fill=LINE, width=s(10))
        for k in range(3):
            y, ok = y0 + k * dy, k < done
            d.ellipse((s(x - 40), s(y - 40), s(x + 40), s(y + 40)), fill=EMERALD if ok else PANEL, outline=EMERALD if ok else GREY, width=s(6))
            if ok:
                draw_check(d, x, y + 2, 42, NAVY, width=10)
            ln = (400, 300, 360)[k]
            d.rounded_rectangle((s(180), s(y - 27), s(180 + ln), s(y - 5)), s(11), fill=WHITE if ok else GREY)
            d.rounded_rectangle((s(180), s(y + 11), s(180 + ln * .62), s(y + 27)), s(8), fill=LINE)
    return shape(w, h, fn)


@lru_cache(None)
def sun(r=52):
    R = r * 1.75

    def fn(d):
        for k in range(12):
            a = k * math.pi / 6
            d.line([s(R + f(a) * r * q) for q in (1.28, 1.62) for f in (math.cos, math.sin)], fill=YELLOW, width=s(9))
        d.ellipse((s(R - r), s(R - r), s(R + r), s(R + r)), fill=YELLOW)
    return shape(2 * R, 2 * R, fn)


def icon_note(d, cx, cy, c):
    d.rounded_rectangle((s(cx - 26), s(cy - 32), s(cx + 26), s(cy + 32)), s(7), outline=c, width=s(6))
    for k, ln in enumerate((30, 30, 18)):
        d.line((s(cx - 15), s(cy - 14 + k * 15), s(cx - 15 + ln), s(cy - 14 + k * 15)), fill=c, width=s(5))


def icon_play(d, cx, cy, c):
    d.rounded_rectangle((s(cx - 36), s(cy - 27), s(cx + 36), s(cy + 27)), s(10), outline=c, width=s(6))
    d.polygon([(s(cx - 9), s(cy - 14)), (s(cx + 15), s(cy)), (s(cx - 9), s(cy + 14))], fill=c)


def icon_cart(d, cx, cy, c):
    d.line([(s(cx - 40), s(cy - 26)), (s(cx - 26), s(cy - 26)), (s(cx - 14), s(cy + 12)), (s(cx + 26), s(cy + 12)),
            (s(cx + 36), s(cy - 14)), (s(cx - 21), s(cy - 14))], fill=c, width=s(6), joint="curve")
    for dx in (-8, 20):
        d.ellipse((s(cx + dx - 7), s(cy + 20), s(cx + dx + 7), s(cy + 34)), fill=c)


@lru_cache(None)
def item(k):
    icon, col = ((icon_note, YELLOW), (icon_play, EMERALD), (icon_cart, SOFT))[k]
    w, h = 820, 144
    im = card(w, h, 30, NAVY + (225,), col, 5).copy()
    im.alpha_composite(shape(120, h, lambda d: icon(d, 80, h / 2, col)), (0, 0))
    g = glyph(f"item{k}")
    im.alpha_composite(g, (152, (h - g.height) // 2))
    if k < 2:
        p = pill("shime", CORAL, 0.7)
        im.alpha_composite(p, (w - 30 - p.width, (h - p.height) // 2))
    return im


def rounded(im, r):
    m = shape(im.width, im.height, lambda d: d.rounded_rectangle((0, 0, s(im.width) - 1, s(im.height) - 1), s(r), fill=WHITE))
    im = im.convert("RGBA")
    im.putalpha(m.getchannel("A"))
    return im


@lru_cache(None)
def tile(kind, w=340, h=430):
    """できた動画 / サムネイル。中身も今回の背景とマスコットで作る"""
    im = card(w, h, 32, PAPER, None, 0).copy()
    iw, ih = w - 28, h - 28
    name, box = ("living-evening", (0, 500, 900, 1660)) if kind == "douga" else ("morning-desk", (110, 300, 1010, 1460))
    ph = Image.open(os.path.join(ASSETS, "bg", f"bg-{name}.jpg")).convert("RGB").resize((iw, ih), Image.LANCZOS, box=box)
    ph = Image.blend(ph, Image.new("RGB", ph.size, NAVY), 0.25 if kind == "douga" else 0.45)
    im.alpha_composite(rounded(ph, 22), (14, 14))
    if kind == "douga":
        def fn(d):
            cx, cy = w / 2, h / 2 - 14
            d.ellipse((s(cx - 66), s(cy - 66), s(cx + 66), s(cy + 66)), fill=EMERALD)
            d.polygon([(s(cx - 21), s(cy - 34)), (s(cx + 38), s(cy)), (s(cx - 21), s(cy + 34))], fill=NAVY)
            for x1, c in ((w - 44, SOFT), (w * .6, EMERALD)):
                d.rounded_rectangle((s(44), s(h - 58), s(x1), s(h - 46)), s(6), fill=c)
        im.alpha_composite(shape(w, h, fn))
    else:
        im.alpha_composite(shape(w, h, lambda d: (d.rounded_rectangle((s(44), s(56), s(w - 44), s(96)), s(10), fill=WHITE),
                                                  d.rounded_rectangle((s(44), s(114), s(w - 100), s(154)), s(10), fill=YELLOW))))
        place(im, mascot("smile", 200), w / 2, 288)
    return im


@lru_cache(None)
def arrow(h=70, col=EMERALD):
    return shape(60, h, lambda d: (d.line((s(30), 0, s(30), s(h - 30)), fill=col, width=s(10)),
                                   d.polygon([(s(5), s(h - 38)), (s(30), s(h - 2)), (s(55), s(h - 38))], fill=col)))


CAL_W, CAL_H = 780, 540


def cal_xy(k):
    r, c = divmod(k, 7)
    return 66 + c * 108, 150 + r * 105


@lru_cache(None)
def calendar():
    def fn(d):
        d.rounded_rectangle((0, 0, s(CAL_W) - 1, s(CAL_H) - 1), s(34), fill=NAVY + (215,), outline=LINE, width=s(4))
        d.rounded_rectangle((0, 0, s(CAL_W) - 1, s(76)), s(34), fill=EMERALD)
        d.rectangle((0, s(38), s(CAL_W) - 1, s(76)), fill=EMERALD)
        for x in (180, CAL_W - 180):
            d.rounded_rectangle((s(x - 9), s(14), s(x + 9), s(56)), s(9), fill=NAVY)
        for k in range(28):
            x, y = cal_xy(k)
            d.rounded_rectangle((s(x - 44), s(y - 42), s(x + 44), s(y + 42)), s(13), fill=(52, 66, 102))
    return shape(CAL_W, CAL_H, fn)


@lru_cache(None)
def bell():
    def fn(d):
        c = YELLOW
        d.ellipse((s(55), s(4), s(75), s(24)), fill=c)
        d.pieslice((s(25), s(16), s(105), s(96)), 180, 360, fill=c)
        d.rectangle((s(25), s(56), s(105), s(98)), fill=c)
        d.rounded_rectangle((s(10), s(92), s(120), s(110)), s(9), fill=c)
        d.chord((s(48), s(98), s(82), s(132)), 0, 180, fill=c)
    return shape(130, 140, fn)


@lru_cache(None)
def talk(k, w=560, h=96):
    im = card(w, h, 22, PAPER + (245,), None, 0).copy()
    g = glyph(f"day{k}")
    im.alpha_composite(g, (28, (h - g.height) // 2))
    a, b = ((170, 230), (130, 270), (200, 190), (150, 240))[k]
    im.alpha_composite(shape(w, h, lambda d: (d.rounded_rectangle((s(160), s(22), s(160 + a), s(42)), s(10), fill=(180, 190, 212)),
                                              d.rounded_rectangle((s(w - 26 - b), s(55), s(w - 26), s(75)), s(10), fill=EMERALD))))
    return im


@lru_cache(None)
def node(done):
    def fn(d):
        d.ellipse((s(3), s(3), s(81), s(81)), fill=EMERALD if done else PANEL, outline=EMERALD if done else GREY, width=s(6))
        if done:
            draw_check(d, 42, 44, 44, NAVY, width=10)
    return shape(84, 84, fn)


@lru_cache(None)
def me(R=58):
    def fn(d):
        d.ellipse((0, 0, s(2 * R) - 1, s(2 * R) - 1), fill=PANEL, outline=YELLOW, width=s(6))
        draw_person(d, R, R + 5, R * 1.2, WHITE)
    return shape(2 * R, 2 * R, fn)


# ---------------------------------------------------------------- 場面（出るタイミングは v1 の効果音に合わせる）
LX = 80  # 左上の見出しの左端


def scene1(f, t):
    t_no, t_plan, t_do = cs(0, 1), cs(1, 0) - .05, cs(1, 1) - .05
    out = 1 - fly(t, t_plan - .3, .3)
    if out > 0:
        place(f, say("korette", 1.25), CX, 850, pop(t, .35), out)
        place(f, cross(105, 26), CX, 838, pop(t, t_no + .45, .35), out)
    if t >= t_plan:
        word(f, t, t_plan, LX, 310, "plan1", 0)
        word(f, t, t_plan + .08, LX, 432, "plan1", 1)
        word(f, t, t_do, LX, 554, "makaseru")
        n = sum(t >= t_do + .75 + k * .25 for k in range(3))
        p = fly(t, t_plan, .5)
        place(f, plan(n), CX, 960 + (1 - p) * 120, alpha=p)


def scene2(f, t):
    t0, tl = SCENE_T[1], cs(2, 1)
    p = fly(t, t0 + .1, .9)
    place(f, sun(), LX + 88, 420 - 70 * p, alpha=clamp(p * 2), rot=-t * 10 % 360)
    word(f, t, tl - .05, LX, 492, "kyou", scale=1.25)
    for k in range(3):
        y, tk = 720 + k * 176, cs(3, k) - .05
        pe, p = fly(t, tl + .15 + k * .15), fly(t, tk, .35)
        if p < 1:
            place(f, card(820, 144, 30, NAVY + (150,), LINE, 3), CX, y, alpha=pe * (1 - p))
        place(f, item(k), CX - (1 - p) * 110, y, alpha=p)


def scene3(f, t):
    t_auto, t_v, t_s, t_ok = cs(4, 1), cs(4, 2) + .3, cs(4, 3), cs(4, 4) - .05
    ys = (320, 490)
    place(f, arrow(56), LX + 90, 405, alpha=clamp(pop(t, t_auto + .65)))
    for k, n in enumerate(("daihon", "tehai")):
        tk = t_auto + .05 + k * .6
        im = pill(n, EMERALD, 1.15)
        place(f, im, LX + im.width / 2, ys[k], pop(t, tk))
        place(f, badge(), LX + im.width + 6, ys[k] - 40, pop(t, tk + .45, .3))
    for x, n, tk in ((CX - 205, "douga", t_v), (CX + 205, "samune", t_s)):
        p = fly(t, tk, .45)
        place(f, tile(n), x, 840 - (1 - p) * 90, alpha=p)
        place(f, big(n), x, 1100, alpha=p)
        place(f, badge(84), x + 145, 645, pop(t, t_ok + .35, .3))
    word(f, t, t_ok, CX, 1270, "kakunin", anchor="c", scale=1.15)


def scene4(f, t):
    t0 = SCENE_T[3]
    t_pin, t_mem, t_run, t_call = cs(5, 0), cs(5, 1), cs(5, 2) - .1, cs(5, 3) - .05
    cy = 890
    place(f, calendar(), CX, cy, .92 + .08 * pop(t, t0 + .05), fly(t, t0 + .05, .3))

    def at(k):
        x, y = cal_xy(k)
        return CX - CAL_W / 2 + x, cy - CAL_H / 2 + y
    k = int(8 + 10 * prog(t, t_run, .75) + 1e-6)
    for j, (n, col, day, sy, tk) in enumerate((("yoyaku", YELLOW, 18, 330, t_pin), ("shime", CORAL, 24, 470, t_pin + .4))):
        p = pop(t, tk, .35)
        if p <= 0:
            continue
        mv = ease_in_out(prog(t, t_mem + j * .15, .5))
        x, y = at(day)
        if mv < 1:
            im = pill(n, col, 1.1)
            place(f, im, lerp(LX + im.width / 2, x, mv), lerp(sy, y, mv), p * lerp(1, .35, mv), 1 - .4 * mv)
        else:
            hit = day == 18 and t >= t_run + .75
            place(f, card(80, 74, 13, col, None, 0), x, y, 1 + (.1 * math.sin((t - t_run) * 10) if hit else 0))
    x, y = at(k)
    place(f, card(98, 94, 18, (0, 0, 0, 0), WHITE, 7), x, y, alpha=fly(t, t0 + .3))
    word(f, t, t_mem + .5, LX, 340, "oboe", 0)
    word(f, t, t_mem + .58, LX, 462, "oboe", 1, scale=1.15)
    # 時期が来たら声をかける（通知カード）
    p = pop(t, t_run + .75)
    if p > 0:
        place(f, card(780, 150, 40, NAVY + (232,), YELLOW, 5), CX, 1270, .85 + .15 * p, clamp(p))
        place(f, bell(), CX - 312, 1270, p * .72, rot=16 * math.sin((t - t_run) * 22) * max(0, 1 - (t - t_run - .75) / 1.6))
        q = fly(t, t_call)
        place(f, glyph("sorosoro", color=WHITE), CX + 60, 1270, 1.14, q)


def scene5(f, t):
    t0 = SCENE_T[4]
    t_one, t_end, t_day, t_know, t_lead = cs(6, 1), cs(6, 2), cs(7, 0) - .05, cs(7, 1), cs(7, 2) - .05
    out = 1 - fly(t, t_day - .3, .3)
    if out > 0:
        p = pop(t, cs(6, 0) - .05)
        if p > 0:
            im = big("kotsu", scale=1.45)
            place(f, im, LX - 36 + im.width / 2, 400, .7 + .3 * p, clamp(p * 1.5) * out)
        place(f, say("ikkai", 1.55), CX, 850, pop(t, t_one), out)
        place(f, cross(105, 26), CX, 838, pop(t, t_end + .1, .35), out)
    if t < t_day:
        return
    word(f, t, t_day, LX, 340, "mainichi", 0, scale=1.1)
    word(f, t, t_day + .08, LX, 480, "mainichi", 1, scale=1.1)
    for k in range(4):
        p = fly(t, t_day + .15 + k * .2, .35)
        place(f, talk(k), 80 + 280, 650 + k * 110 - (1 - p) * 30, alpha=p)
    for j, n in enumerate(("yotei", "konomi")):
        place(f, pill(n, YELLOW, 1.4), 785, 740 + j * 130, pop(t, t_know + .35 + j * .4, .35))
    # 先回り: 僕より先に、道の先を片づける
    pl = fly(t, t_lead - .35)
    if pl <= 0:
        return
    y, x0, x1 = 1330, 150, 860
    place(f, card(840, 290, 34, NAVY + (190,), LINE, 3), CX, 1275, alpha=pl)
    run = ease_in_out(prog(t, t_lead + .05, 1.0))
    rx = lerp(300, 830, run)

    def bar(xa, xb, c):
        place(f, card(round(xb - xa), 12, 6, c, None, 0), (xa + xb) / 2, y, alpha=pl)
    bar(x0, x1, LINE)
    bar(x0, rx, EMERALD)
    for x in (400, 610, 820):
        place(f, node(rx >= x - 5), x, y, alpha=pl)
    place(f, mascot("point", 116), rx, y - 112 - abs(math.sin(run * math.pi * 3)) * 18, alpha=pl)
    place(f, me(), x0, y, alpha=pl)


def scene6(f, t):
    ta, tb, tc = cs(8, 0) - .05, cs(8, 1) - .05, cs(9, 0)
    word(f, t, ta, CX, 790, "tanomu", anchor="c")
    word(f, t, tb, CX, 935, "goto", anchor="c", scale=1.08)
    p = fly(t, tb + .1, .45)
    n = sum(t >= tb + .6 + k * .25 for k in range(3))
    place(f, plan(n), CX, 1215 + (1 - p) * 60, .76, p)
    place(f, big("lab", color=WHITE), CX, 1530, alpha=fly(t, tc + 1.75, .5))


SCENES = [scene1, scene2, scene3, scene4, scene5, scene6]
FACES = ["point", "normal", "smile", "surprise", "think", "point"]
FADE = 0.25


def draw_mascot(f, t):
    """右上に置く。ゆっくり上下に揺れ、場面の変わり目で表情を替える。締めでは大きくなる"""
    k = max(i for i in range(6) if SCENE_T[i] <= t)
    grow = ease_in_out(prog(t, SCENE_T[5], .6))
    last = pop(t, cs(9, 0) - .05, .5)
    dia = lerp(280, 400, grow) + 40 * last
    x, y = lerp(770, 690, grow) - 10 * last, lerp(402, 478, grow) + 10 * last
    y += 7 * math.sin(t * 2 * math.pi / 2.6)
    if k == 3:  # 声をかけるときに小さく跳ねる
        q = prog(t, cs(5, 3) - .05, .5)
        y -= 14 * math.sin(math.pi * q)
    base = 440 if k == 5 or dia > 300 else 280
    since = t - SCENE_T[k]
    sc = (1 + .07 * math.sin(math.pi * clamp(since / .35)) if k else .6 + .4 * pop(t, -.1, .45)) * dia / base
    a = clamp(since / .2) if k else 1
    if a < 1:
        place(f, mascot(FACES[k - 1], base), x, y, sc)
    place(f, mascot(FACES[k], base), x, y, sc, a)


def compose(t):
    f = background(t)
    k = max(i for i in range(6) if SCENE_T[i] <= t)
    a = min(prog(t, SCENE_T[k], FADE) if k else 1, 1 - prog(t, SCENE_T[k + 1] - FADE, FADE) if k < 5 else 1)
    if a >= .999:
        SCENES[k](f, t)
    elif a > 0:
        g = Image.new("RGBA", f.size, (0, 0, 0, 0))
        SCENES[k](g, t)
        place(f, g, W / 2, H / 2, alpha=a)
    draw_mascot(f, t)
    for i, c in enumerate(CH):
        if not c["show"]:
            continue
        nx = CH[i + 1] if i + 1 < len(CH) else None
        end = nx["start"] - .02 if nx and nx["sent"] == c["sent"] else c["end"] + .25
        if c["start"] - .05 <= t < end:
            p = ease_out(prog(t, c["start"] - .05, .12))
            place(f, spr_sub(i), CX, 1530 + (1 - p) * 12, alpha=p)
    return f.convert("RGB")


def frame(n):
    return compose(n / FPS).tobytes()


def main(out):
    n = round(DUR * FPS)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-i", V1, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p",
                           "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-vf", "scale=out_color_matrix=bt709",
                           "-c:a", "copy", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    with Pool(os.cpu_count()) as pool:
        for buf in pool.imap(frame, range(n), chunksize=6):
            ff.stdin.write(buf)
    ff.stdin.close()
    assert ff.wait() == 0
    print("done", out, n)


def still(t):
    compose(t).save(os.path.join(WORK, f"still_{t:05.2f}.png"))


if __name__ == "__main__":
    if len(sys.argv) > 3 and sys.argv[3] == "--stills":
        with Pool(os.cpu_count()) as pool:
            pool.map(still, [float(x) for x in sys.argv[4].split(",")])
    else:
        main(sys.argv[2])
