"""AIネタラボ Shorts #16 の映像と音声: #9 v4〜#15 のデザイン（実写風背景・大きなスマホ画面・画面内の Jolly）に、公式デモ映像の引用（出典を常時表示）を足す。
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


SCENE_T = [0.0] + [cs(i) - .15 for i in SC.SCENE_START_SENT[1:]] + [DUR]

# ---------------------------------------------------------------- 背景
# 名前: (切り抜きの左上x, y, 幅, 暗さ)。雑誌名やキャラクター置物など、実在の作品・商品に見える小物が画面に入らない範囲で切る
BGS = {
    "morning-desk": (110, 0, 935, 0.40),
    "desk-evening": (232, 150, 848, 0.36),
    "phone-reminder": (0, 0, 480, 0.36),
    "living-evening": (0, 0, 910, 0.36),
}
SCENE_BG = ["living-evening", "phone-reminder", "desk-evening", "living-evening", "living-evening", "phone-reminder", "morning-desk"]  # morning-desk の写真内スマホはモックアップの裏に隠れる場面だけで使う
XFADE = 0.5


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


@lru_cache(None)
def subtitle(text):
    """白文字・濃紺の縁取り・濃紺の下地"""
    text = text.rstrip("、。")
    size = min(56, 750 / len(text))  # 右160pxを空けるため長い行は少し小さく
    return gfx.subtitle_img([text], size).reduce(gfx.S)


# ---------------------------------------------------------------- 部品
@lru_cache(None)
def jolly(name, size):
    """切り抜いた Jolly。size は元画像1600pxの表示幅。指さしは画面の中身を指すよう左右反転する"""
    im = Image.open(os.path.join(WORK, "jolly", name + ".png")).resize((size, size), Image.LANCZOS)
    if name == "point":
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


# Jolly の置き場所: 状態名の頭 → (ポーズ, 表示面での中心x, 中心y, 大きさ)。どれも表・カード・字幕の無い余白
SPOTS = {
    "news": ("surprise", 186, 438, 112),
    "turn": ("think", 186, 416, 150),
    "dup": ("point", 186, 438, 112),
    "yoga": ("surprise", 186, 440, 110),
    "call": ("normal", 186, 444, 108),
    "cam": ("point", 186, 440, 110),
    "plan": ("think", 186, 434, 122),
    "end": ("wave", 186, 436, 122),
}

# ---------------------------------------------------------------- 時間割
END = cs(9) - .15
# スマホ画面: (出る時刻, 状態名)。引用映像の間は隠れるだけで、画面が空く瞬間を作らない
STATES = [
    (cs(1) - .15, "news.p0"), (cs(1, 2), "news.p1"), (cs(1, 3), "news.p2"), (cs(1, 4), "news.p3"), (cs(1, 5), "news.p4"),
    (cs(2) - .15, "turn.p0"), (cs(2, 2) - .15, "turn.p1"), (cs(2, 2) + .4, "turn.p2"),
    (cs(3) - .1, "dup.p0"), (cs(3, 2), "dup.p1"), (cs(3, 3), "dup.p2"), (cs(3, 4), "dup.p3"),
    (cs(4) - .15, "yoga.p0"), (cs(4) + .65, "yoga.p1"), (cs(4, 1), "yoga.p2"), (cs(4, 2) + .3, "yoga.p3"),
    (cs(5) - .15, "call.p0"), (cs(5, 2), "call.p1"),
    (cs(6) - .1, "cam.p0"), (cs(6, 1) - .05, "cam.p1"),
    (cs(7) - .15, "plan.p0"), (cs(7, 1), "plan.p1"), (cs(8) - .05, "plan.p2"), (cs(8, 1), "plan.p3"),
    (END, "end.p0"), (cs(9, 1), "end.p1"), (cs(10), "end.p2"),
]
# 引用映像: (開始, 終了, 素材名, 素材側の開始秒, 切り抜き)。合計15秒以内・1カット数秒。素材は fetch_quotes.py が取得する
QUOTES = [(a, b, *SC.QUOTE_SRC[i]) for i, (a, b) in enumerate([
    (0.0, cs(0, 2)), (cs(0, 2), cs(1) - .15)])]
QTOTAL = sum(q[1] - q[0] for q in QUOTES)
assert QTOTAL <= 15 and max(q[1] - q[0] for q in QUOTES) <= 5, QTOTAL
# 見出し: (出る時刻, 上の行, 色, 下の行, 色)
HEADS = [
    (-.5, "ChatGPTが", WHITE, "見ながら話す", YELLOW),
    (cs(1) - .1, "12月18日に発表", WHITE, "新しい音声モデル", YELLOW),
    (cs(1, 2), "聞く・話す・見るが", WHITE, "同時に", YELLOW),
    (cs(2) - .1, "今までは", WHITE, "待ってから答える", CORAL),
    (cs(3) - .05, "今度は電話みたいに", WHITE, "聞きながら話す", EMERALD),
    (cs(3, 3), "映像を見て", WHITE, "途中で声かけ", EMERALD),
    (cs(4) - .1, "姿勢が崩れたら", WHITE, "その場で教える", YELLOW),
    (cs(5) - .1, "使い方は", WHITE, "ボタンを押すだけ", YELLOW),
    (cs(6) - .05, "結局、何が変わる？", WHITE, "見せながら聞ける", YELLOW),
    (cs(7) - .1, "有料プランは", WHITE, "もう標準の音声", YELLOW),
    (cs(8), "無料プランは", WHITE, "映像なしの軽い版", CORAL),
    (END, "声だけのAIが", WHITE, "目も持った", YELLOW),
]
POPS = (cs(5, 2), cs(1, 5), cs(3, 4), cs(10))   # Jolly が跳ねる

QX, QY, QW, QH = 0, 500, 1080, 1080        # 引用映像の枠


@lru_cache(None)
def tag(text, fg, bg, size=34):
    g = rich_text(((text, fg),), size, "Bold").reduce(gfx.S)
    im = shape(g.width + 36, round(size * 1.65), lambda d: d.rounded_rectangle((0, 0, s(g.width + 36) - 1, s(round(size * 1.65)) - 1), s(12), fill=bg))
    im.alpha_composite(g, (18, (im.height - g.height) // 2))
    return im


def clip_frame(name, sec, crop):
    p = os.path.join(WORK, "clips", name, f"{round(sec * FPS) + 1:05d}.jpg")
    if not os.path.exists(p) and os.environ.get("LAYOUT_ONLY"):  # 素材が届く前の配置確認用。本番では使わない
        return Image.new("RGBA", (QW, QH), GREY + (255,))
    im = Image.open(p).convert("RGB")
    return im.resize((QW, QH), Image.LANCZOS, box=crop or (0, 0, im.width, im.height)).convert("RGBA")


def quote(f, t):
    """引用映像を大きく出す。出典は引用中ずっと表示する"""
    for a, b, name, src, crop in QUOTES:
        if a <= t < b:
            g = clip_frame(name, src + t - a, crop)
            g.alpha_composite(tag("映像: OpenAI公式発表", WHITE, NAVY + (235,), 38), (36, 24))
            f.alpha_composite(g, (QX, QY))
            return


def phone_screen(f, t):
    if t < STATES[0][0] or any(q[0] <= t < q[1] for q in QUOTES):
        return
    i = max(k for k, (a, _) in enumerate(STATES) if a <= t)
    im = phone(STATES[i][1])
    q = (t - STATES[i][0]) / SWAP
    if i and q < 1:
        im = Image.blend(phone(STATES[i - 1][1]), im, clamp(q))
    place(f, im, round(PX + (236.5 - 40) * Z - im.width / 2) + im.width / 2, im.height % 2 / 2 + round(PY + (450 - 30) * Z))
    kind = lambda n: n.split(".")[0]
    here = kind(STATES[i][1])
    since = next(a for a, n in STATES if kind(n) == here)
    pose, x, y, w = SPOTS[here]
    x, y = pt(x, y)
    y += 5 * math.sin(t * 2 * math.pi / 2.4)
    for tk in POPS:
        y -= 14 * math.sin(math.pi * prog(t, tk + .1, .45))
    k = pop(t, since, .35)
    place(f, jolly(pose, round(w * Z)), x, y, .7 + .3 * k, clamp(k * 1.5))


@lru_cache(None)
def fit(text, col, size):
    """右160pxに入らない長さなら小さくする"""
    g = big(((text, col),), size)
    return g if g.width - 72 <= 830 else big(((text, col),), int(size * 830 / (g.width - 72)))


def heads(f, t):
    i = max(k for k, h in enumerate(HEADS) if h[0] <= t)
    a, u, uc, v, vc = HEADS[i]
    p, q = pop(t, a, .3), pop(t, a + .06, .3)
    if p > 0:
        place(f, fit(u, uc, 82), CX, 302, .8 + .2 * p, clamp(p * 1.5))
    if q > 0:
        place(f, fit(v, vc, 108), CX, 412, .8 + .2 * q, clamp(q * 1.5))


def compose(t):
    f = background(t)
    phone_screen(f, t)
    quote(f, t)
    heads(f, t)
    for i, c in enumerate(CH):
        nx = CH[i + 1] if i + 1 < len(CH) else None
        end = nx["start"] - .05 if nx and nx["sent"] == c["sent"] else c["end"] + .2
        if c["start"] - .05 <= t < end:
            p = ease_out(prog(t, c["start"] - .05, .1))
            place(f, subtitle(c["text"]), CX, 1530 + (1 - p) * 12, alpha=p)
    p = ease_out(prog(t, CH[-1]["end"] + .3, .3))
    place(f, subtitle("AIネタラボ"), CX, 1530 + (1 - p) * 12, alpha=p)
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
    ev = [(x, ding) for x in (cs(1, 5), cs(5, 2), cs(9, 1))]
    ev += [(x, blip) for x in (cs(1) - .15, cs(1, 2), cs(1, 3), cs(1, 4), cs(2) - .15, cs(3) - .1, cs(3, 2), cs(3, 4), cs(4) - .15, cs(4, 1), cs(5) - .15,
                               cs(6) - .1, cs(6, 1) - .05, cs(7) - .15, cs(8) - .05, cs(8, 1), END)]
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
