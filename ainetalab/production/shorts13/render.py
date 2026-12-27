"""AIネタラボ Shorts #13 の映像と音声: #9 v4〜#12 のデザイン（実写風背景・大きなスマホ画面・画面内の Jolly）を踏襲する。
使い方: python3 render.py <work_dir> <out_mp4> [--stills t1,t2,...]   (先に build.sh の前半で部品を作っておく)
文字は Noto Sans JP で直接描く。効果音はコード生成。"""
import json, math, os, subprocess, sys, wave
from functools import lru_cache
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "common")]
import gfx
from gfx import (s, prog, clamp, lerp, ease_out, ease_back, rich_text, NAVY, LINE, GREY, WHITE, YELLOW, EMERALD, CORAL)
import script as SC

gfx.S = 4  # 部品は4倍で描く
W, H, CX, FPS = 1080, 1920, 490, 30
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
ASSETS = os.path.join(ROOT, "assets-v2")
WORK = sys.argv[1]
TL = json.load(open(os.path.join(WORK, "timeline.json")))
CH, DUR = TL["chunks"], TL["duration"]


def cs(si, ci=0):
    return next(c["start"] for c in CH if c["sent"] == si and c["chunk"] == ci)


SCENE_T = [0.0] + [cs(i) - .6 for i in SC.SCENE_START_SENT[1:]] + [DUR]

# ---------------------------------------------------------------- 背景
# 名前: (切り抜きの左上x, y, 幅, 暗さ)。雑誌名やキャラクター置物など、実在の作品・商品に見える小物が画面に入らない範囲で切る
BGS = {
    "morning-desk": (110, 0, 935, 0.40),
    "desk-evening": (232, 150, 848, 0.36),
    "phone-reminder": (0, 0, 480, 0.36),
    "living-evening": (0, 0, 910, 0.24),
}
# 夜に返事を整理し、翌日に店と案内文を決める流れ。desk-evening は動画編集の画面とメモが写っているので使わない。phone-reminder は写真の中のスマホを外した左上のみ
SCENE_BG = ["living-evening", "living-evening", "phone-reminder", "phone-reminder", "living-evening"]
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
def big(segs, size):
    """写真の上でも読めるように、濃紺の縁取りとやわらかい影を付けた大文字。segs: ((文字, 色), ...)"""
    g = rich_text(segs, size).reduce(gfx.S)
    pad = 36
    al = Image.new("L", (g.width + 2 * pad, g.height + 2 * pad), 0)
    al.paste(g.getchannel("A"), (pad, pad))
    edge = al.filter(ImageFilter.GaussianBlur(4)).point(lambda v: min(255, int(v * 7)))
    halo = al.filter(ImageFilter.GaussianBlur(14)).point(lambda v: min(150, int(v * 1.1)))
    im = Image.new("RGBA", al.size, NAVY + (0,))
    im.putalpha(Image.fromarray(np.maximum(np.asarray(edge), np.asarray(halo))))
    im.alpha_composite(g, (pad, pad))
    return im


def word(f, t, t0, y, size, *segs, until=None, x=CX):
    """見出しをポンと出す。until があればその直前に消す"""
    p = pop(t, t0, 0.45)
    out = 1 - fly(t, until - .2, .2) if until else 1
    if p > 0 and out > 0:
        place(f, big(segs, size), x, y, 0.7 + 0.3 * p, clamp(p * 1.5) * out)


@lru_cache(None)
def subtitle(text):
    """白文字・濃紺の縁取り・濃紺の下地"""
    text = text.rstrip("、。")
    size = min(56, 750 / len(text))  # 右160pxを空けるため長い行は少し小さく
    return gfx.subtitle_img([text], size).reduce(gfx.S)


# ---------------------------------------------------------------- 部品
@lru_cache(None)
def jolly(name, size):
    """切り抜いた Jolly。size は元画像1600pxの表示幅。名前の末尾 < は左右反転（左を指す）"""
    im = Image.open(os.path.join(WORK, "jolly", name.rstrip("<") + ".png")).resize((size, size), Image.LANCZOS)
    if name.endswith("<"):
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    sh = Image.new("RGBA", im.size, NAVY + (0,))
    r = max(4, size // 50)
    sh.putalpha(im.getchannel("A").filter(ImageFilter.GaussianBlur(r)).point(lambda v: int(v * .32)))
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.alpha_composite(sh, (0, r // 2))
    out.alpha_composite(im)
    return out


@lru_cache(None)
def phone(state):
    return Image.open(os.path.join(WORK, "ui", state + ".png")).convert("RGBA").reduce(2)


# ---------------------------------------------------------------- 場面
Z = 760 / 393              # 画面の1ptが何pxか
PX, PY = 110, 492          # スマホ本体の左上
SWAP = .16                 # 画面の切り替わり


def pt(x, y):
    """スマホの表示面(ui.html の #sc)の座標 → 動画の座標"""
    return PX + (x + 10) * Z, PY + (y + 10) * Z


# Jolly の置き場所: 状態名の頭 → (ポーズ, 表示面での中心x, 中心y, 大きさ)。どれも吹き出し・リスト・字幕の無い余白
SPOTS = {
    "grp": ("surprise", 318, 330, 128),
    "ask": ("normal", 66, 270, 140),
    "tab": ("think", 319, 240, 136),
    "tabr": ("point<", 320, 240, 126),
    "shp": ("think", 319, 300, 136),
    "shpr": ("point<", 320, 250, 126),
    "dft": ("normal", 318, 280, 134),
    "end": ("wave", 186, 398, 192),
}
ARRIVE = (cs(0) + .1, cs(0) + .75, cs(0, 1) + .1, cs(0, 1) + .7)          # 返事がばらばらに届く
SEND = (cs(1, 1) - .05, cs(1, 1) + .6, cs(1, 2) - .05, cs(1, 2) + .55)    # Muse に見せる
TAB = cs(1, 3) - .3
FILL = tuple(cs(1, 3) + .15 + .42 * k for k in range(4))                  # 表が埋まる
FIT = cs(1, 5) - .05                                                      # 全員○の列
DAY = cs(1, 6) - .05                                                      # 結果
SHOP = (cs(2, 1), cs(2, 1) + .6, cs(2, 2) + .1)                           # 予算・場所・並べる
PICK = cs(2, 3) + .35                                                     # 人が選ぶ
DRAFT = (cs(3) - .2, cs(3, 1), cs(3, 2), cs(3, 3))
HOP = (DAY, PICK)


def show(f, t, t0, states):
    """states: [(出る時刻, 状態名), ...]。t0 に下からせり上がり、時刻ごとに画面が切り替わる。Jolly は画面と一緒に動く"""
    p = fly(t, t0, .55)
    if p <= 0:
        return
    i = max([k for k, (a, _) in enumerate(states) if a <= t] or [0])
    im = phone(states[i][1])
    q = (t - states[i][0]) / SWAP
    if i and q < 1:
        im = Image.blend(phone(states[i - 1][1]), im, clamp(q))
    dy = (1 - p) * 240
    place(f, im, round(PX + (236.5 - 40) * Z - im.width / 2) + im.width / 2, im.height % 2 / 2 + round(PY + (450 - 30) * Z + dy), alpha=p)
    kind = lambda n: n.split(".")[0]
    here = kind(states[i][1])
    since = next(a for a, n in states if kind(n) == here)
    pose, x, y, w = SPOTS[here]
    x, y = pt(x, y)
    y += 5 * math.sin(t * 2 * math.pi / 2.4) + dy
    for tk in HOP:  # 届いた瞬間に跳ねる
        y -= 14 * math.sin(math.pi * prog(t, tk + .1, .45))
    k = pop(t, max(since, t0) + .1, .4)
    place(f, jolly(pose, round(w * Z)), x, y, .7 + .3 * k, clamp(k * 1.5) * p)


@lru_cache(None)
def dot(r, fill, edge, lw):
    return shape(2 * r, 2 * r, lambda d: d.ellipse((0, 0, s(2 * r) - 1, s(2 * r) - 1), fill=fill, outline=edge, width=s(lw)))


def ring(f, t, t0, x, y):
    """届いた・動いた瞬間の輪"""
    q = prog(t, t0, .55)
    if 0 < q < 1:
        place(f, dot(150, (0, 0, 0, 0), YELLOW + (255,), 10), x, y, .25 + .75 * ease_out(q), 1 - q)


def scene1(f, t):
    show(f, t, -.6, [(-1, "grp.p0")] + [(x, f"grp.p{k + 1}") for k, x in enumerate(ARRIVE)])
    m = cs(0, 1) - .1
    word(f, t, -.5, 302, 88, ("飲み会の幹事", WHITE), until=m)
    word(f, t, m, 302, 88, ("いちばん面倒なのは", WHITE))
    word(f, t, cs(0, 2) - .05, 412, 112, ("日程調整", CORAL))


def scene2(f, t):
    t0 = SCENE_T[1]
    show(f, t, t0, [(t0, "ask.p0")] + [(x, f"ask.p{k + 1}") for k, x in enumerate(SEND)] + [(TAB, "tab.p0")]
         + [(x, f"tab.p{k + 1}") for k, x in enumerate(FILL)] + [(FIT, "tabr.p0"), (DAY, "tabr.p1")])
    word(f, t, t0 + .35, 302, 88, ("候補日と返事を", WHITE), until=TAB)
    word(f, t, cs(1, 1), 412, 112, ("Museに見せる", YELLOW), until=TAB)
    word(f, t, TAB, 302, 88, ("誰がいつ空いてる？", WHITE), until=FIT)
    word(f, t, cs(1, 4) - .05, 412, 112, ("Museが整理", YELLOW), until=FIT)
    word(f, t, FIT, 302, 88, ("みんなが来られる日", WHITE))
    word(f, t, DAY, 412, 112, ("11日(金)", YELLOW))


def scene3(f, t):
    t0, m = SCENE_T[2], cs(2, 3) - .1
    show(f, t, t0, [(t0, "shp.p0")] + [(x, f"shp.p{k + 1}") for k, x in enumerate(SHOP)] + [(PICK, "shpr.p0")])
    word(f, t, t0 + .35, 302, 88, ("お店の候補も", WHITE), until=m)
    word(f, t, cs(2, 1), 412, 100, ("予算と場所で比較", YELLOW), until=m)
    word(f, t, m, 302, 88, ("あとは", WHITE))
    word(f, t, m + .1, 412, 112, ("選ぶだけ", YELLOW))
    ring(f, t, PICK, *pt(241, 131))


def scene4(f, t):
    t0 = SCENE_T[3]
    show(f, t, t0, [(t0, "dft.p0")] + [(x, f"dft.p{k + 1}") for k, x in enumerate(DRAFT)])
    word(f, t, t0 + .35, 302, 88, ("みんなへ送る", WHITE))
    word(f, t, cs(3, 2) - .05, 412, 112, ("案内文の下書き", YELLOW))


def scene5(f, t):
    t0, e = SCENE_T[4], cs(5) - .1
    show(f, t, t0, [(t0, "end.p0"), (cs(4, 1) - .05, "end.p1")])
    word(f, t, t0 + .35, 302, 88, ("段取りはAI", WHITE), until=e)
    word(f, t, cs(4, 1) - .05, 412, 112, ("決めるのは人", YELLOW), until=e)
    word(f, t, e, 302, 88, ("ちょうどいい", WHITE))
    word(f, t, e + .1, 412, 112, ("AIと人の分担", YELLOW))
    p = ease_out(prog(t, CH[-1]["end"] + .45, .5))
    place(f, subtitle("AIネタラボ"), CX, 1530 + (1 - p) * 12, alpha=p)


SCENES = [scene1, scene2, scene3, scene4, scene5]
FADE = 0.25


def compose(t):
    f = background(t)
    k = max(i for i in range(len(SCENES)) if SCENE_T[i] <= t)
    last = len(SCENES) - 1
    a = min(prog(t, SCENE_T[k], FADE) if k else 1, 1 - prog(t, SCENE_T[k + 1] - FADE, FADE) if k < last else 1)
    if a >= .999:
        SCENES[k](f, t)
    elif a > 0:
        g = Image.new("RGBA", f.size, (0, 0, 0, 0))
        SCENES[k](g, t)
        place(f, g, W / 2, H / 2, alpha=a)
    for i, c in enumerate(CH):
        nx = CH[i + 1] if i + 1 < len(CH) else None
        end = nx["start"] - .06 if nx and nx["sent"] == c["sent"] else c["end"] + .3
        if c["start"] - .05 <= t < end:
            p = ease_out(prog(t, c["start"] - .05, .12))
            place(f, subtitle(c["text"]), CX, 1530 + (1 - p) * 12, alpha=p)
    return f.convert("RGB")


# ---------------------------------------------------------------- 音声
def make_audio(out_wav):
    sr = 48000
    with wave.open(os.path.join(WORK, "voice.wav")) as w:
        v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        vsr = w.getframerate()
    n = round(DUR * sr)
    mix = np.interp(np.arange(n) / sr, np.arange(len(v)) / vsr, v)
    tt = np.arange(int(.22 * sr)) / sr
    blip = (np.sin(2 * np.pi * 1320 * tt) * .6 + np.sin(2 * np.pi * 660 * tt) * .4) * np.exp(-tt * 45) * .06
    ding = (np.sin(2 * np.pi * 1047 * tt) + .7 * np.sin(2 * np.pi * 1568 * np.maximum(tt - .07, 0)) * (tt > .07)) * np.exp(-tt * 18) * .06
    ev = [(x, ding) for x in HOP] + [(x, blip) for x in ARRIVE + SEND + FILL + (FIT,) + SHOP + DRAFT + (cs(4, 1) - .05,)]
    ev += [(SCENE_T[k] + .35, blip) for k in range(1, len(SCENES))]
    for x, w_ in ev:
        i = int(x * sr)
        mix[i:i + len(w_)] += w_[:max(0, n - i)]
    with wave.open(out_wav, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())


def measure(path):
    err = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    summ = err[err.rindex("Summary:"):]
    return float(summ.split("I:")[1].split()[0]), float(summ.split("Peak:")[1].split()[0])


# リミッターだけで持ち上げると +18dB 押し込むことになり声が歪みやすいので、#9 では手前で山をならす
COMP = "acompressor=threshold=-26dB:ratio=4:attack=2:release=90:knee=4"


def loudnorm(src, dst, target=-15.0):
    """ゲイン＋リミッター（上限 約-2.6dBFS。AAC後のトゥルーピークを-1dBTP未満にするため #7 の 0.83 から下げた値）で統合ラウドネスを target に合わせる"""
    gain = target - measure(src)[0]
    for _ in range(8):
        af = f"{COMP},volume={gain:.2f}dB,aresample=192000,alimiter=limit=0.74:attack=1:release=60:level=false,aresample=48000"
        subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", src, "-af", af, dst], check=True)
        i, pk = measure(dst)
        print(f"loudness gain={gain:+.2f}dB -> I={i} LUFS, peak={pk} dBFS", flush=True)
        if abs(i - target) <= 0.2:
            break
        gain += target - i


def frame(n):
    return compose(n / FPS).tobytes()


def main(out):
    n = round(DUR * FPS)
    mix, norm = os.path.join(WORK, "mix.wav"), os.path.join(WORK, "mix_norm.wav")
    make_audio(mix)
    loudnorm(mix, norm)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-i", norm, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
                           "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-vf", "scale=out_color_matrix=bt709",
                           "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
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
