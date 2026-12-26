"""AIネタラボ Shorts #9 v3 の映像: 実写風背景＋スマホ画面のモックアップ＋Jolly。音声は v2 の音声ストリームを無加工でコピーする。
使い方: python3 render.py <work_dir> <out_mp4> [--stills t1,t2,...]   (先に build.sh の前半で部品を作っておく)
背景・文字・字幕の処理は v2 と同じ。"""
import math, os, subprocess, sys
from functools import lru_cache
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "common"), os.path.join(HERE, "..", "shorts09v2")]
import gfx
from gfx import (s, prog, clamp, lerp, ease_out, ease_in_out, ease_back, draw_check,
                 NAVY, LINE, GREY, WHITE, YELLOW, EMERALD, CORAL)
from timeline import CH, DUR, SCENE_T, cs

gfx.S = 4  # 部品は4倍で描く
W, H, CX, FPS = 1080, 1920, 490, 30
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
ASSETS = os.path.join(ROOT, "assets-v2")
V2 = os.path.join(ROOT, "out9v2", "ainetalab-muse-usage-shorts-v2.mp4")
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
def jolly(name, size):
    """切り抜いた Jolly。size は元画像1600pxの表示幅。指さしは画面の中身を指すよう左右反転する"""
    im = Image.open(os.path.join(WORK, "jolly", name + ".png")).resize((size, size), Image.LANCZOS)
    if name == "point":
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    sh = Image.new("RGBA", im.size, NAVY + (0,))
    r = max(5, size // 60)
    sh.putalpha(im.getchannel("A").filter(ImageFilter.GaussianBlur(r)).point(lambda v: int(v * .55)))
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.alpha_composite(sh, (0, r // 2))
    out.alpha_composite(im)
    return out


@lru_cache(None)
def phone(state):
    return Image.open(os.path.join(WORK, "ui", state + ".png")).convert("RGBA").reduce(2)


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


# ---------------------------------------------------------------- 場面
LX = 80                    # 見出しの左端
Z = 650 / 393              # 画面の1ptが何pxか
PX, PY = 165, 590          # スマホ本体の左上
SWAP = .16                 # 画面の切り替わり


def pt(x, y):
    """スマホの表示面(ui.html の #sc)の座標 → 動画の座標"""
    return PX + (x + 10) * Z, PY + (y + 10) * Z


def show(f, t, t0, states, y=0):
    """states: [(出る時刻, 状態名), ...]。t0 に下からせり上がり、時刻ごとに画面が切り替わる"""
    p = fly(t, t0, .55)
    if p <= 0:
        return
    i = max([k for k, (a, _) in enumerate(states) if a <= t] or [0])
    im = phone(states[i][1])
    q = (t - states[i][0]) / SWAP
    if i and q < 1:
        im = Image.blend(phone(states[i - 1][1]), im, clamp(q))
    place(f, im, round(PX + (236.5 - 40) * Z - im.width / 2) + im.width / 2, im.height % 2 / 2 + round(PY + (450 - 30) * Z + y + (1 - p) * 240), alpha=p)


def typing(name, a, b):
    """入力中の点々"""
    out, k = [], 0
    while a < b - .05:
        out.append((a, f"{name}.t{k % 3}"))
        a, k = a + .22, k + 1
    return out


def scene1(f, t):
    t_no, t_plan, t_do = cs(0, 1), cs(1, 0) - .05, cs(1, 1) - .05
    show(f, t, -.3, [(-1, "hook.q")] + typing("hook", t_plan, t_do) + [(t_do + k * .25, f"hook.p{k}") for k in range(4)])
    out = 1 - fly(t, t_plan - .2, .2)
    x, y = pt(258, 178)
    place(f, cross(92, 24), x, y, pop(t, t_no + .45, .35), out)
    if t >= t_plan:
        word(f, t, t_plan, LX, 306, "plan1", 0, scale=.92)
        word(f, t, t_plan + .08, LX, 412, "plan1", 1, scale=.92)
        word(f, t, t_do, LX, 518, "makaseru", scale=.92)


def scene2(f, t):
    t0 = SCENE_T[1]
    a = cs(2, 1)
    show(f, t, t0, [(t0, "morning.u")] + typing("morning", t0 + .75, a) + [(a, "morning.p0")]
         + [(cs(3, k) - .05, f"morning.p{k + 1}") for k in range(3)])
    word(f, t, t0 + .35, LX, 430, "kyou", scale=1.25)


def scene3(f, t):
    t0, t_auto = SCENE_T[2], cs(4, 1)
    t_v, t_s, t_ok = cs(4, 2) + .3, cs(4, 3), cs(4, 4) - .05
    show(f, t, t0, [(t0, "make.p0"), (t_auto + .4, "make.p1"), (t_auto + 1.05, "make.p2"), (t_auto + 1.65, "make.p3"),
                    (cs(4, 2) - .05, "review.p0"), (t_v, "review.p1"), (t_s, "review.p2")])
    out = 1 - fly(t, t_ok - .2, .2)
    if out > 0:
        for k, n in enumerate(("daihon", "tehai")):
            im = big(n, color=YELLOW if k == 0 else WHITE, scale=1.75)
            p = pop(t, t_auto + .05 + k * .6, .45)
            place(f, im, LX - 36 + im.width / 2, 350 + k * 130, .7 + .3 * max(p, 0), clamp(p * 1.5) * out)
    word(f, t, t_ok, LX, 350, "kakunin", 0, scale=1.25)
    word(f, t, t_ok + .08, LX, 480, "kakunin", 1, scale=1.05)
    for j, x in enumerate((175, 344)):
        place(f, badge(74), *pt(x, 132), pop(t, t_ok + .3 + j * .2, .3))


def scene4(f, t):
    t0 = SCENE_T[3]
    t_mem, t_lock, t_call = cs(5, 1), cs(5, 2) - .1, cs(5, 3) - .05
    show(f, t, t0, [(t0, "remember.u")] + typing("remember", t0 + .7, t_mem) + [(t_mem, "remember.p1"), (t_mem + .55, "remember.p2"), (t_lock, "lock")])
    word(f, t, t_mem, LX, 350, "oboe", 0)
    word(f, t, t_mem + .08, LX, 475, "oboe", 1, scale=1.08)
    # 通知バナー: 時期が来たら上から降りてくる。2件目は下から並ぶ
    for n, tk, y, dy in (("nt.a", t_lock + .5, 270, -60), ("nt.b", t_call + .55, 372, 50)):
        p = pop(t, tk, .45)
        if p > 0:
            x, yy = pt(186.5, y)
            place(f, phone(n), x, yy + (450 - 64) * Z + (1 - p) * dy, 1, clamp(p * 1.4))


def scene5(f, t):
    t0 = SCENE_T[4]
    t_end, t_day, t_know, t_lead = cs(6, 2), cs(7, 0) - .05, cs(7, 1), cs(7, 2) - .05
    show(f, t, t0, [(t0, "once.p0"), (t_end - .1, "once.p1"), (t_day, "daily.p1"), (t_know + .3, "daily.p2"), (t_lead, "daily.p3")])
    out = 1 - fly(t, t_day - .2, .2)
    place(f, cross(92, 24), *pt(186, 200), pop(t, t_end + .35, .35), out)
    p = pop(t, cs(6, 0) - .05)
    if p > 0 and out > 0:
        im = big("kotsu", scale=1.6)
        place(f, im, LX - 36 + im.width / 2, 420, .7 + .3 * p, clamp(p * 1.5) * out)
    word(f, t, t_day, LX, 345, "mainichi", 0, scale=1.15)
    word(f, t, t_day + .08, LX, 485, "mainichi", 1, scale=1.15)


def scene6(f, t):
    ta, tb, tc = cs(8, 0) - .05, cs(8, 1) - .05, cs(9, 0)
    show(f, t, SCENE_T[5] + .1, [(0, "todo.p0")] + [(tb + .3 + k * .25, f"todo.p{k + 1}") for k in range(3)], y=430)
    word(f, t, ta, CX, 805, "tanomu", anchor="c")
    word(f, t, tb, CX, 930, "goto", anchor="c", scale=1.05)
    place(f, glyph("lab", color=NAVY), CX, 1560, alpha=fly(t, tc + 1.75, .5))


SCENES = [scene1, scene2, scene3, scene4, scene5, scene6]
POSES = ["point", "wave", "normal", "surprise", "think", "point"]
FADE = 0.25


def draw_jolly(f, t):
    """右上に置く。ゆっくり上下に揺れ、場面の変わり目でポーズを替える。締めでは大きくなる"""
    k = max(i for i in range(6) if SCENE_T[i] <= t)
    grow = ease_in_out(prog(t, SCENE_T[5], .6))
    size = lerp(372, 520, grow)
    x, y = lerp(752, 640, grow), lerp(432, 500, grow)
    y += 8 * math.sin(t * 2 * math.pi / 2.4)
    for tk in ((cs(5, 2) + .4, cs(5, 3) + .5) if k == 3 else ()):  # 通知に合わせて跳ねる
        y -= 16 * math.sin(math.pi * prog(t, tk, .45))
    base = 520 if k == 5 else 372
    since = t - SCENE_T[k]
    sc = (1 + .06 * math.sin(math.pi * clamp(since / .35)) if k else 1) * size / base
    a = clamp(since / .16) if k else 1
    if a < 1:
        place(f, jolly(POSES[k - 1], base), x, y, sc, 1 - a * a)
    place(f, jolly(POSES[k], base), x, y, sc, a)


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
    draw_jolly(f, t)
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
                           "-i", V2, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p",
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
