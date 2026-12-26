"""AIネタラボ Shorts 共通の描画ヘルパー（PILのみ、外部画像なし）。
座標は 1080x1920 基準で書き、内部では S 倍の解像度で描いて最後に縮小する（アンチエイリアス）。"""
import math, os
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont

S = 2
W, H = 1080, 1920
NAVY = (11, 19, 43)
PANEL = (28, 37, 65)
LINE = (58, 80, 107)
GREY = (140, 152, 172)
WHITE = (255, 255, 255)
YELLOW = (255, 230, 0)
EMERALD = (0, 209, 178)
CORAL = (255, 90, 95)
PAPER = (242, 244, 248)

# セーフゾーン: 上下250px・右160px を避ける → 本文は x 80..900、中心 490
SAFE_TOP, SAFE_BOTTOM, SAFE_RIGHT = 250, H - 250, W - 160
CX = 490

FONT_DIR = os.environ.get("AINETALAB_FONTS", os.path.expanduser("~/.cache/ainetalab/voicevox/fonts"))


@lru_cache(None)
def font(size, weight="Black"):
    return ImageFont.truetype(os.path.join(FONT_DIR, f"NotoSansJP-{weight}.otf"), int(size * S))


def s(v):
    return int(round(v * S))


# ---------- easing ----------
def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def prog(t, start, dur):
    return clamp((t - start) / dur) if dur > 0 else float(t >= start)


def ease_out(x):
    return 1 - (1 - x) ** 3


def ease_in_out(x):
    return 4 * x ** 3 if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2


def ease_back(x, k=1.70158):
    if x <= 0:
        return 0.0
    if x >= 1:
        return 1.0
    return 1 + (k + 1) * (x - 1) ** 3 + k * (x - 1) ** 2


def lerp(a, b, x):
    return a + (b - a) * x


def lerp_col(a, b, x):
    return tuple(int(round(lerp(a[i], b[i], x))) for i in range(3))


# ---------- sprites ----------
def canvas(w, h):
    return Image.new("RGBA", (s(w), s(h)), (0, 0, 0, 0))


@lru_cache(512)
def text_img(text, size, fill=WHITE, weight="Black", stroke=0, stroke_fill=NAVY):
    f = font(size, weight)
    sw = s(stroke)
    x0, y0, x1, y1 = f.getbbox(text, stroke_width=sw)
    asc, desc = f.getmetrics()
    w, h = x1 - x0 + 4, asc + desc + 2 * sw + 4
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((-x0 + 2, sw + 2), text, font=f, fill=fill, stroke_width=sw, stroke_fill=stroke_fill)
    return im


def rich_text(segments, size, weight="Black", stroke=0, stroke_fill=NAVY):
    """segments: [(text, color), ...] を1行に並べた画像"""
    parts = [text_img(t, size, c, weight, stroke, stroke_fill) for t, c in segments]
    w = sum(p.width for p in parts) - 4 * (len(parts) - 1)
    h = max(p.height for p in parts)
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    x = 0
    for p in parts:
        im.alpha_composite(p, (x, 0))
        x += p.width - 4
    return im


def rrect(w, h, r, fill=None, outline=None, width=0):
    im = canvas(w, h)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, s(w) - 1, s(h) - 1), radius=s(r), fill=fill, outline=outline, width=s(width))
    return im


_LUT = {}


def place(dst, img, x, y, scale=1.0, alpha=1.0, anchor="c", rotate=0):
    """img(S倍)を dst(S倍) の 1x座標 (x,y) に置く。anchor: c=中心, l=左中, r=右中"""
    if alpha <= 0.004 or scale <= 0.01:
        return
    if rotate:
        img = img.rotate(rotate, resample=Image.BICUBIC, expand=True)
    if abs(scale - 1) > 1e-3:
        img = img.resize((max(1, round(img.width * scale)), max(1, round(img.height * scale))), Image.BICUBIC)
    if alpha < 0.996:
        k = int(alpha * 255)
        lut = _LUT.get(k)
        if lut is None:
            lut = _LUT[k] = [v * k // 255 for v in range(256)]
        img = img.copy()
        img.putalpha(img.getchannel("A").point(lut))
    px = s(x) - img.width // 2
    if anchor == "l":
        px = s(x)
    elif anchor == "r":
        px = s(x) - img.width
    py = s(y) - img.height // 2
    # クリップ
    sx, sy = max(0, -px), max(0, -py)
    ex, ey = min(img.width, dst.width - px), min(img.height, dst.height - py)
    if ex <= sx or ey <= sy:
        return
    if sx or sy or ex < img.width or ey < img.height:
        img = img.crop((sx, sy, ex, ey))
    dst.alpha_composite(img, (px + sx, py + sy))


# ---------- icons (S倍の ImageDraw に描く。cx,cy,size は 1x) ----------
def draw_person(d, cx, cy, size, fill):
    r = size * 0.22
    d.ellipse((s(cx - r), s(cy - size * 0.36 - r), s(cx + r), s(cy - size * 0.36 + r)), fill=fill)
    d.chord((s(cx - size * 0.40), s(cy - size * 0.02), s(cx + size * 0.40), s(cy + size * 0.74)), 180, 360, fill=fill)


def draw_envelope(d, cx, cy, w, h, col, width=8, fill=None):
    x0, y0, x1, y1 = cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2
    d.rounded_rectangle((s(x0), s(y0), s(x1), s(y1)), radius=s(10), outline=col, width=s(width), fill=fill)
    d.line((s(x0 + 6), s(y0 + 8), s(cx), s(cy + h * 0.12), s(x1 - 6), s(y0 + 8)), fill=col, width=s(width), joint="curve")


def draw_warning(d, cx, cy, size, col, mark=NAVY):
    hgt = size * 0.87
    pts = [(cx, cy - hgt / 2), (cx + size / 2, cy + hgt / 2), (cx - size / 2, cy + hgt / 2)]
    d.polygon([(s(x), s(y)) for x, y in pts], fill=col)
    d.rounded_rectangle((s(cx - size * 0.045), s(cy - hgt * 0.18), s(cx + size * 0.045), s(cy + hgt * 0.22)), radius=s(size * 0.04), fill=mark)
    r = size * 0.055
    d.ellipse((s(cx - r), s(cy + hgt * 0.31 - r), s(cx + r), s(cy + hgt * 0.31 + r)), fill=mark)


def draw_check(d, cx, cy, size, col, width=12):
    pts = [(cx - size * 0.42, cy + size * 0.02), (cx - size * 0.12, cy + size * 0.32), (cx + size * 0.45, cy - size * 0.30)]
    d.line([(s(x), s(y)) for x, y in pts], fill=col, width=s(width), joint="curve")


def draw_globe(d, cx, cy, r, col, width=6):
    d.ellipse((s(cx - r), s(cy - r), s(cx + r), s(cy + r)), outline=col, width=s(width))
    d.ellipse((s(cx - r * 0.45), s(cy - r), s(cx + r * 0.45), s(cy + r)), outline=col, width=s(width))
    d.line((s(cx - r), s(cy), s(cx + r), s(cy)), fill=col, width=s(width))
    for k in (-0.5, 0.5):
        hw = r * math.sqrt(1 - k * k)
        d.line((s(cx - hw), s(cy + r * k), s(cx + hw), s(cy + r * k)), fill=col, width=s(width * 0.8))


def draw_link(d, cx, cy, size, col, width=10):
    w, h = size * 0.62, size * 0.36
    for dx in (-size * 0.2, size * 0.2):
        d.rounded_rectangle((s(cx + dx - w / 2), s(cy - h / 2), s(cx + dx + w / 2), s(cy + h / 2)), radius=s(h / 2), outline=col, width=s(width))


def background():
    """濃紺の地に薄いドット格子（静的）"""
    im = Image.new("RGBA", (s(W), s(H)), NAVY + (255,))
    d = ImageDraw.Draw(im)
    dot = (22, 33, 62, 255)
    for y in range(40, H, 60):
        for x in range(40, W, 60):
            d.ellipse((s(x - 2), s(y - 2), s(x + 2), s(y + 2)), fill=dot)
    return im


def subtitle_img(lines, size=62):
    """白文字＋濃紺縁取り＋半透明の濃紺下地"""
    imgs = [text_img(l, size, WHITE, "Black", stroke=7, stroke_fill=NAVY) for l in lines]
    lh = int(size * S * 1.32)
    tw = max(i.width for i in imgs)
    padx, pady = s(34), s(20)
    w, h = tw + 2 * padx, lh * len(imgs) + 2 * pady
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius=s(22), fill=(11, 19, 43, 225), outline=(58, 80, 107, 255), width=s(3))
    for k, i in enumerate(imgs):
        im.alpha_composite(i, ((w - i.width) // 2, pady + k * lh + (lh - i.height) // 2))
    return im
