"""サッカーラボ 指導者向け解説動画エンジン v3（遠近ピッチ・立体コマ・カメラ・SE/BGM）"""
import cairo, math, os, subprocess, wave
import numpy as np
try:
    import pyopenjtalk
except ImportError:  # VOICEVOX の WAV を使うときは不要
    pyopenjtalk = None

W, H, FPS, SR = 1080, 1920, 30, 48000
FB, FK = "Noto Sans CJK JP", "Noto Sans CJK JP Black"
YEL = (1.0, 0.76, 0.10)
BLU = (0.18, 0.45, 1.0)
RED = (1.0, 0.27, 0.27)
GRN = (0.25, 0.92, 0.50)
WHT = (1, 1, 1)
INK = (0.06, 0.08, 0.12)
ACC = (1.0, 0.84, 0.20)

# ---------------- easing / keyframes ----------------
def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x

def eio(x):
    x = clamp(x)
    return x * x * (3 - 2 * x)

def eout(x):
    x = clamp(x)
    return 1 - (1 - x) ** 3

def lerp(a, b, k):
    if isinstance(a, tuple):
        return tuple(lerp(x, y, k) for x, y in zip(a, b))
    return a + (b - a) * k

def kf(t, keys, ease=eio):
    """keys: [(t, value), ...] sorted. Values may be tuples."""
    if t <= keys[0][0]:
        return keys[0][1]
    for (t0, a), (t1, b) in zip(keys, keys[1:]):
        if t <= t1:
            if t1 <= t0:
                return b
            return lerp(a, b, ease((t - t0) / (t1 - t0)))
    return keys[-1][1]

def fade(t, t0, t1=1e9, d=0.3):
    return clamp((t - t0) / d) * clamp((t1 - t) / d)

# ---------------- text ----------------
def _has_font(fam, w=cairo.FONT_WEIGHT_NORMAL):
    c = cairo.Context(cairo.ImageSurface(cairo.FORMAT_ARGB32, 4, 4))
    c.select_font_face(fam, cairo.FONT_SLANT_NORMAL, w)
    g = c.get_scaled_font().text_to_glyphs(0, 0, "守", False)
    return bool(g) and g[0].index != 0

# Windows で Noto Sans CJK JP が描画部品から見えないときは、同じデザインの Noto Sans JP（太字）を使う
FK_W = cairo.FONT_WEIGHT_NORMAL
if not _has_font(FK):
    FK, FK_W = "Noto Sans JP", cairo.FONT_WEIGHT_BOLD
if not _has_font(FB, cairo.FONT_WEIGHT_BOLD):
    FB = "Noto Sans JP"

def font(ctx, size, black=False):
    ctx.select_font_face(FK if black else FB, cairo.FONT_SLANT_NORMAL,
                         FK_W if black else cairo.FONT_WEIGHT_BOLD)
    ctx.set_font_size(size)

def tw(ctx, s, size, black=False):
    font(ctx, size, black)
    return ctx.text_extents(s)[4]

def parse(s):
    """'普通{強調}普通' -> [(text, hl)]"""
    out, hl, buf = [], False, ""
    for ch in s:
        if ch in "{}":
            if buf:
                out.append((buf, hl))
            buf, hl = "", ch == "{"
        else:
            buf += ch
    if buf:
        out.append((buf, hl))
    return out

def text(ctx, s, x, y, size, col=WHT, black=False, stroke=INK, sw=None, anchor="c", maxw=None,
         hl=ACC, alpha=1.0, lh=1.3):
    lines = s.split("\n")
    if maxw:
        while size > 18 and max(tw(ctx, l.replace("{", "").replace("}", ""), size, black) for l in lines) > maxw:
            size -= 2
    font(ctx, size, black)
    sw = size * 0.14 if sw is None else sw
    y0 = y - (len(lines) - 1) * size * lh / 2
    for i, l in enumerate(lines):
        segs = parse(l)
        wtot = sum(tw(ctx, t, size, black) for t, _ in segs)
        cx = {"c": x - wtot / 2, "l": x, "r": x - wtot}[anchor]
        cy = y0 + i * size * lh + size * 0.36
        for t, h in segs:
            font(ctx, size, black)
            ctx.new_path()
            ctx.move_to(cx, cy)
            ctx.text_path(t)
            if stroke:
                ctx.set_source_rgba(*stroke, alpha)
                ctx.set_line_width(sw)
                ctx.set_line_join(cairo.LINE_JOIN_ROUND)
                ctx.stroke_preserve()
            ctx.set_source_rgba(*(hl if h else col), alpha)
            ctx.fill()
            cx += tw(ctx, t, size, black)
    return size

def rrect(ctx, x, y, w, h, r):
    r = min(r, h / 2, w / 2)
    ctx.new_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    ctx.close_path()

def pill(ctx, s, x, y, size, bg, fg=WHT, anchor="c", alpha=1.0, black=True, pad=0.55):
    w = tw(ctx, s, size, black) + size * pad * 2
    h = size * 1.55
    bx = {"c": x - w / 2, "l": x, "r": x - w}[anchor]
    rrect(ctx, bx, y - h / 2, w, h, h / 2)
    ctx.set_source_rgba(*bg, alpha)
    ctx.fill()
    text(ctx, s, bx + w / 2, y, size, fg, black, None, alpha=alpha)
    return w

def panel(ctx, x, y, w, h, alpha=0.86, r=28, col=(0.05, 0.07, 0.11), border=None):
    rrect(ctx, x, y, w, h, r)
    ctx.set_source_rgba(*col, alpha)
    ctx.fill_preserve()
    if border:
        ctx.set_source_rgba(*border, alpha)
        ctx.set_line_width(4)
        ctx.stroke()
    else:
        ctx.new_path()

# ---------------- perspective field + camera ----------------
class View:
    def __init__(self, ytop=420, ybot=1400, wfar=700, wnear=1040, cx=540):
        self.zf = wnear / wfar
        self.B = (ybot - ytop) / (1 - 1 / self.zf)
        self.A = ybot - self.B
        self.wn, self.cx = wnear, cx
        self.zoom, self.fx, self.fy = 1.0, cx, (ytop + ybot) / 2
        self.tx, self.ty = cx, (ytop + ybot) / 2

    def set_cam(self, zoom, focus):
        """focus in world (u,v)"""
        self.zoom = zoom
        self.fx, self.fy = self.raw(*focus)

    def z(self, v):
        return self.zf + (1 - self.zf) * v

    def raw(self, u, v):
        z = self.z(v)
        return self.cx + (u - 0.5) * self.wn / z, self.A + self.B / z

    def P(self, u, v):
        x, y = self.raw(u, v)
        return (x - self.fx) * self.zoom + self.tx, (y - self.fy) * self.zoom + self.ty

    def s(self, v):
        return self.zoom / self.z(v)

V = View()

def poly(ctx, pts, close=False):
    ctx.new_path()
    ctx.move_to(*V.P(*pts[0]))
    for p in pts[1:]:
        ctx.line_to(*V.P(*p))
    if close:
        ctx.close_path()

def wline(a, b, n=16):
    return [lerp(a, b, i / n) for i in range(n + 1)]

def draw_grass(ctx, u0=-0.3, u1=1.3, v0=-0.25, v1=1.25, stripes=12):
    ctx.set_source_rgb(0.05, 0.07, 0.1)
    ctx.paint()
    g = cairo.LinearGradient(0, 300, 0, 1500)
    g.add_color_stop_rgb(0, 0.10, 0.36, 0.18)
    g.add_color_stop_rgb(1, 0.16, 0.55, 0.26)
    poly(ctx, wline((u0, v0), (u1, v0)) + wline((u1, v1), (u0, v1)), True)
    ctx.set_source(g)
    ctx.fill()
    for i in range(stripes):
        if i % 2:
            a, b = v0 + (v1 - v0) * i / stripes, v0 + (v1 - v0) * (i + 1) / stripes
            poly(ctx, [(u0, a), (u1, a), (u1, b), (u0, b)], True)
            ctx.set_source_rgba(1, 1, 1, 0.045)
            ctx.fill()

def gline(ctx, pts, col=WHT, width=6, alpha=0.85, dash=None):
    poly(ctx, pts)
    ctx.set_source_rgba(*col, alpha)
    ctx.set_line_width(width * V.zoom)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    if dash:
        ctx.set_dash([d * V.zoom for d in dash])
    ctx.stroke()
    ctx.set_dash([])

def ellipse_pts(c, r, n=48, ry=None):
    ry = r if ry is None else ry
    return [(c[0] + r * math.cos(2 * math.pi * i / n), c[1] + ry * math.sin(2 * math.pi * i / n)) for i in range(n + 1)]

def match_lines(ctx):
    """試合用：上が攻撃方向。ペナルティエリアとセンターライン"""
    gline(ctx, wline((0.0, -0.2), (0.0, 1.25)))
    gline(ctx, wline((1.0, -0.2), (1.0, 1.25)))
    gline(ctx, wline((0.0, 0.0), (1.0, 0.0)))
    gline(ctx, [(0.2, 0.0), (0.2, 0.26), (0.8, 0.26), (0.8, 0.0)])
    gline(ctx, [(0.36, 0.0), (0.36, 0.09), (0.64, 0.09), (0.64, 0.0)])
    gline(ctx, wline((0.0, 1.08), (1.0, 1.08)))
    poly(ctx, [p for p in ellipse_pts((0.5, 1.08), 0.16, 60, 0.11) if p[1] <= 1.08])
    ctx.set_source_rgba(1, 1, 1, 0.85)
    ctx.set_line_width(6 * V.zoom)
    ctx.stroke()
    big_goal(ctx, 0.5, 0.0, 0.16)

def big_goal(ctx, u, v, w):
    h = 70
    p0, p1 = V.P(u - w / 2, v), V.P(u + w / 2, v)
    q0, q1 = V.P(u - w / 2, v - 0.035), V.P(u + w / 2, v - 0.035)
    hh = h * V.s(v)
    ctx.new_path()
    ctx.move_to(q0[0], q0[1] - hh * 0.8); ctx.line_to(q1[0], q1[1] - hh * 0.8)
    ctx.line_to(p1[0], p1[1] - hh); ctx.line_to(p0[0], p0[1] - hh); ctx.close_path()
    ctx.set_source_rgba(1, 1, 1, 0.12); ctx.fill()
    ctx.set_source_rgba(1, 1, 1, 0.95)
    ctx.set_line_width(8 * V.zoom)
    ctx.move_to(p0[0], p0[1]); ctx.line_to(p0[0], p0[1] - hh); ctx.line_to(p1[0], p1[1] - hh); ctx.line_to(p1[0], p1[1])
    ctx.stroke()

def mini_goal(ctx, u, v, w=0.13, col=BLU, alpha=1.0, facing=1):
    """facing=1: 口が奥(上)向き、-1: 手前向き"""
    h = 46
    d = 0.03 * facing
    p0, p1 = V.P(u - w / 2, v), V.P(u + w / 2, v)
    b0, b1 = V.P(u - w / 2, v + d), V.P(u + w / 2, v + d)
    hh = h * V.s(v)
    ctx.new_path()
    for a, b in ((p0, b0), (p1, b1)):
        ctx.move_to(a[0], a[1] - hh); ctx.line_to(b[0], b[1] - hh * 0.6); ctx.line_to(b[0], b[1])
    ctx.move_to(b0[0], b0[1] - hh * 0.6); ctx.line_to(b1[0], b1[1] - hh * 0.6)
    ctx.set_source_rgba(1, 1, 1, 0.55 * alpha); ctx.set_line_width(3 * V.zoom); ctx.stroke()
    ctx.new_path()
    ctx.move_to(p0[0], p0[1]); ctx.line_to(p0[0], p0[1] - hh); ctx.line_to(p1[0], p1[1] - hh); ctx.line_to(p1[0], p1[1])
    ctx.set_source_rgba(*col, alpha); ctx.set_line_width(9 * V.zoom); ctx.stroke()

def cone(ctx, u, v, col=(1.0, 0.45, 0.05), alpha=1.0):
    x, y = V.P(u, v)
    s = V.s(v)
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.35)
    ctx.arc(2, 6, 20 * s, 0, 2 * math.pi); ctx.restore()
    ctx.set_source_rgba(0, 0, 0, 0.3 * alpha); ctx.fill()
    ctx.new_path()
    ctx.move_to(x - 15 * s, y); ctx.line_to(x, y - 40 * s); ctx.line_to(x + 15 * s, y); ctx.close_path()
    g = cairo.LinearGradient(x - 15 * s, 0, x + 15 * s, 0)
    g.add_color_stop_rgba(0, *col, alpha); g.add_color_stop_rgba(1, col[0] * 0.6, col[1] * 0.6, col[2] * 0.6, alpha)
    ctx.set_source(g); ctx.fill()
    ctx.set_source_rgba(1, 1, 1, 0.8 * alpha); ctx.set_line_width(4 * s)
    ctx.move_to(x - 9 * s, y - 16 * s); ctx.line_to(x + 9 * s, y - 16 * s); ctx.stroke()

# ---------------- actors ----------------
def shade(c, k):
    return tuple(min(1, x * k) for x in c)

def player(ctx, u, v, team, num="", alpha=1.0, glow=None, ghost=False):
    x, y = V.P(u, v)
    s = V.s(v) * 1.05
    col = {"Y": YEL, "B": BLU, "K": (0.16, 0.17, 0.20)}.get(team, (0.92, 0.32, 0.36))   # R＝3チーム目、K＝主審
    if glow:
        for r, a in ((62, 0.18), (50, 0.28)):
            ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.42); ctx.arc(0, 0, r * s, 0, 2 * math.pi); ctx.restore()
            ctx.set_source_rgba(*glow, a * alpha); ctx.fill()
    # shadow
    ctx.save(); ctx.translate(x + 6 * s, y + 3 * s); ctx.scale(1, 0.4); ctx.arc(0, 0, 36 * s, 0, 2 * math.pi); ctx.restore()
    ctx.set_source_rgba(0, 0, 0, (0.35 if not ghost else 0.1) * alpha); ctx.fill()
    hgt = 22 * s
    r = 32 * s
    a = alpha * (0.45 if ghost else 1)
    # side of puck
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.45)
    ctx.arc(0, 0, r, 0, math.pi); ctx.restore()
    ctx.line_to(x - r, y - hgt)
    ctx.save(); ctx.translate(x, y - hgt); ctx.scale(1, 0.45); ctx.arc_negative(0, 0, r, math.pi, 0); ctx.restore()
    ctx.close_path()
    ctx.set_source_rgba(*shade(col, 0.62), a); ctx.fill()
    # top
    ctx.save(); ctx.translate(x, y - hgt); ctx.scale(1, 0.45); ctx.arc(0, 0, r, 0, 2 * math.pi); ctx.restore()
    g = cairo.RadialGradient(x - r * 0.3, y - hgt - r * 0.2, r * 0.1, x, y - hgt, r * 1.1)
    g.add_color_stop_rgba(0, *shade(col, 1.25), a); g.add_color_stop_rgba(1, *col, a)
    ctx.set_source(g); ctx.fill_preserve()
    ctx.set_source_rgba(1, 1, 1, 0.9 * a); ctx.set_line_width(3.5 * s); ctx.stroke()
    if num and not ghost:
        text(ctx, num, x, y - hgt - 1 * s, 26 * s, INK if team == "Y" else WHT, True, None, alpha=alpha)

def ball(ctx, u, v, alpha=1.0, lift=0.0):
    x, y = V.P(u, v)
    s = V.s(v)
    ctx.save(); ctx.translate(x + 4 * s, y + 2 * s); ctx.scale(1, 0.45); ctx.arc(0, 0, 14 * s, 0, 2 * math.pi); ctx.restore()
    ctx.set_source_rgba(0, 0, 0, 0.35 * alpha); ctx.fill()
    by = y - 13 * s - lift * s
    g = cairo.RadialGradient(x - 5 * s, by - 5 * s, 2 * s, x, by, 15 * s)
    g.add_color_stop_rgba(0, 1, 1, 1, alpha); g.add_color_stop_rgba(1, 0.78, 0.8, 0.85, alpha)
    ctx.arc(x, by, 14 * s, 0, 2 * math.pi); ctx.set_source(g); ctx.fill_preserve()
    ctx.set_source_rgba(0.1, 0.1, 0.12, alpha); ctx.set_line_width(2.5 * s); ctx.stroke()
    ctx.arc(x, by, 5 * s, 0, 2 * math.pi); ctx.set_source_rgba(0.1, 0.1, 0.12, alpha); ctx.fill()

def vision(ctx, p, target, width_deg=34, length=0.42, col=(1, 1, 1), alpha=0.25):
    ang = math.atan2(target[1] - p[1], target[0] - p[0])
    pts = [p]
    for i in range(13):
        a = ang + math.radians(-width_deg / 2 + width_deg * i / 12)
        pts.append((p[0] + length * math.cos(a), p[1] + length * math.sin(a)))
    poly(ctx, pts, True)
    x0, y0 = V.P(*p)
    x1, y1 = V.P(p[0] + length * math.cos(ang), p[1] + length * math.sin(ang))
    g = cairo.LinearGradient(x0, y0, x1, y1)
    g.add_color_stop_rgba(0, *col, alpha * 1.6); g.add_color_stop_rgba(1, *col, 0)
    ctx.set_source(g); ctx.fill()

def arrow(ctx, pts, col, width=12, prog=1.0, alpha=1.0, dash=None, head=True):
    """pts: world polyline (smooth). prog: 0..1 描画率"""
    n = max(2, int(len(pts) * prog))
    sub = pts[:n]
    if prog < 1 and n < len(pts):
        sub = pts[:n]
    poly(ctx, sub)
    ctx.set_source_rgba(0, 0, 0, 0.25 * alpha); ctx.set_line_width((width + 8) * V.zoom)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND); ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    if dash:
        ctx.set_dash([d * V.zoom for d in dash])
    ctx.stroke_preserve()
    ctx.set_source_rgba(*col, alpha); ctx.set_line_width(width * V.zoom); ctx.stroke()
    ctx.set_dash([])
    if head and len(sub) >= 2:
        a, b = V.P(*sub[-2]), V.P(*sub[-1])
        ang = math.atan2(b[1] - a[1], b[0] - a[0])
        sz = 30 * V.zoom
        ctx.new_path()
        ctx.move_to(b[0] + math.cos(ang) * sz * 0.4, b[1] + math.sin(ang) * sz * 0.4)
        ctx.line_to(b[0] - sz * math.cos(ang - 0.5), b[1] - sz * math.sin(ang - 0.5))
        ctx.line_to(b[0] - sz * math.cos(ang + 0.5), b[1] - sz * math.sin(ang + 0.5))
        ctx.close_path(); ctx.set_source_rgba(*col, alpha); ctx.fill()

def bez(a, c, b, n=30):
    return [((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
             (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]) for t in [i / n for i in range(n + 1)]]

def straight(a, b, n=20):
    return wline(a, b, n)

def ground_ring(ctx, c, r, col, alpha=1.0, fill=0.18, dash=None, width=6, t=0):
    pts = ellipse_pts(c, r, 60, r * 0.9)
    poly(ctx, pts, True)
    ctx.set_source_rgba(*col, fill * alpha); ctx.fill_preserve()
    ctx.set_source_rgba(*col, alpha); ctx.set_line_width(width * V.zoom)
    if dash:
        ctx.set_dash([d * V.zoom for d in dash], t * 40)
    ctx.stroke(); ctx.set_dash([])

def callout(ctx, s, wp, dy=-110, col=RED, alpha=1.0, size=38):
    """選手の上に吹き出しラベル"""
    x, y = V.P(*wp)
    y += dy * V.zoom
    w = tw(ctx, s, size, True) + 40
    h = size * 1.6
    rrect(ctx, x - w / 2, y - h / 2, w, h, 16)
    ctx.set_source_rgba(*col, alpha); ctx.fill()
    ctx.new_path(); ctx.move_to(x - 12, y + h / 2 - 1); ctx.line_to(x + 12, y + h / 2 - 1); ctx.line_to(x, y + h / 2 + 16)
    ctx.close_path(); ctx.fill()
    text(ctx, s, x, y, size, WHT if col != ACC else INK, True, None, alpha=alpha)

# ---------------- audio ----------------
def tts(s, speed=1.12):
    x, sr = pyopenjtalk.tts(s, speed=speed)
    x = x / max(1e-6, np.abs(x).max()) * 0.9
    return x.astype(np.float32)

def sfx(kind):
    t = np.arange(int(SR * 0.6)) / SR
    if kind == "kick":
        n = int(SR * 0.12); tt = t[:n]
        y = np.sin(2 * np.pi * (120 * tt - 300 * tt * tt)) * np.exp(-tt * 40) * 0.8
        y += np.random.RandomState(1).randn(n) * np.exp(-tt * 120) * 0.25
    elif kind == "whistle":
        n = int(SR * 0.55); tt = t[:n]
        f = 2900 + 120 * np.sin(2 * np.pi * 32 * tt)
        y = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.32 * np.clip(tt / 0.02, 0, 1) * np.clip((0.55 - tt) / 0.06, 0, 1)
    elif kind == "ding":
        n = int(SR * 0.6); tt = t[:n]
        y = (np.sin(2 * np.pi * 1318 * tt) + 0.6 * np.sin(2 * np.pi * 1975 * tt)) * np.exp(-tt * 6) * 0.25
    elif kind == "miss":
        n = int(SR * 0.45); tt = t[:n]
        y = np.sign(np.sin(2 * np.pi * (180 - 60 * tt) * tt)) * np.exp(-tt * 6) * 0.10
    elif kind == "whoosh":
        n = int(SR * 0.4); tt = t[:n]
        nz = np.random.RandomState(2).randn(n)
        k = np.ones(40) / 40
        y = np.convolve(nz, k, "same") * np.sin(np.pi * tt / 0.4) ** 2 * 0.6
    elif kind == "pop":
        n = int(SR * 0.12); tt = t[:n]
        y = np.sin(2 * np.pi * (900 + 1800 * tt) * tt) * np.exp(-tt * 40) * 0.18
    elif kind == "freeze":
        n = int(SR * 0.35); tt = t[:n]
        y = np.sin(2 * np.pi * (1600 - 2600 * tt) * tt) * np.exp(-tt * 9) * 0.18
    return y.astype(np.float32)

def bgm(dur):
    """控えめなループ（100BPM・ I-V-vi-IV ）"""
    n = int(SR * dur)
    t = np.arange(n) / SR
    beat = 60 / 100
    out = np.zeros(n, np.float32)
    chords = [(261.6, 329.6, 392.0), (196.0, 246.9, 293.7), (220.0, 261.6, 329.6), (174.6, 220.0, 261.6)]
    bar = beat * 4
    for i in range(int(dur / bar) + 1):
        c = chords[i % 4]
        s0 = int(i * bar * SR); s1 = min(n, int((i + 1) * bar * SR))
        tt = t[s0:s1] - i * bar
        env = np.clip(tt / 0.3, 0, 1) * np.clip((bar - tt) / 0.3, 0, 1)
        pad = sum(np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt) for f in c) * 0.03 * env
        bass = np.sin(2 * np.pi * c[0] / 2 * tt) * 0.05 * env
        out[s0:s1] += pad + bass
    rs = np.random.RandomState(3)
    for k in range(int(dur / beat)):
        s0 = int(k * beat * SR)
        m = min(int(0.15 * SR), n - s0)
        if m <= 0:
            continue
        tt = np.arange(m) / SR
        out[s0:s0 + m] += np.sin(2 * np.pi * (90 * tt - 150 * tt * tt)) * np.exp(-tt * 30) * 0.10
        h0 = s0 + int(beat / 2 * SR)
        mh = min(int(0.05 * SR), n - h0)
        if mh > 0:
            out[h0:h0 + mh] += rs.randn(mh) * np.exp(-np.arange(mh) / SR * 80) * 0.025
    return out

# 外部音声（VOICEVOX 等）：voice/ に台本順の WAV があれば差し替える
VOICE_DIR = os.environ.get("VOICE_DIR", "")
_vfiles, _vidx = None, [0]

def ext_voice(narr):
    global _vfiles
    if VOICE_DIR and _vfiles is None:
        _vfiles = sorted(f for f in os.listdir(VOICE_DIR) if f.lower().endswith(".wav"))
    if VOICE_DIR and _vidx[0] >= len(_vfiles):
        raise RuntimeError("外部音声の本数が台本より少ない")
    if VOICE_DIR:
        p = os.path.join(VOICE_DIR, _vfiles[_vidx[0]]); _vidx[0] += 1
        w = wave.open(p); sr, ch, n = w.getframerate(), w.getnchannels(), w.getnframes()
        x = np.frombuffer(w.readframes(n), np.int16).astype(np.float32) / 32768
        w.close()
        if ch == 2:
            x = x.reshape(-1, 2).mean(1)
        if sr != SR:
            x = np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x).astype(np.float32)
        nz = np.where(np.abs(x) > 0.01)[0]
        if len(nz):
            x = x[max(0, nz[0] - int(0.03 * SR)): nz[-1] + int(0.08 * SR)]
        return (x / max(1e-6, np.abs(x).max()) * 0.9).astype(np.float32)
    return tts(narr)

# ---------------- timeline ----------------
class Shot:
    def __init__(self, sec, lines, draw, tail=0.6, lead=0.9, minT=0, sfx=None):
        self.sec, self.lines, self.drawf, self.tail, self.lead, self.minT = sec, lines, draw, tail, lead, minT
        self.sfx = sfx or []   # [(time or "Li+x", kind)]

    def L(self, i, off=0.0):
        return self.Lt[i] + off

    def tm(self, v):
        if isinstance(v, str):
            a, _, b = v.partition("+")
            return self.Lt[int(a[1:])] + (float(b) if b else 0)
        return v

class Movie:
    def __init__(self, title, sections, shots, out):
        self.title, self.sections, self.shots, self.out = title, sections, shots, out

    def build(self):
        _vidx[0] = 0
        t = 0.0
        voice = []
        fx = []
        # 動画の開始でホイッスルを鳴らす（2026-12-02 マスター指示：全動画で必須）。最初のショットの1秒以内に無ければ足す
        if self.shots and not any(k == "whistle" and (sh_t if not isinstance(sh_t, str) else 0) < 1.0 for sh_t, k in self.shots[0].sfx):
            self.shots[0].sfx = [(0.15, "whistle")] + list(self.shots[0].sfx)
        for sh in self.shots:
            sh.start = t
            lt = sh.lead
            sh.Lt, sh.Ld = [], []
            for ln in sh.lines:
                narr, gap = ln[0], (ln[2] if len(ln) > 2 else 0.35)
                mn = ln[3] if len(ln) > 3 else 0
                a = ext_voice(narr) if narr else np.zeros(int(SR * 0.2), np.float32)
                sh.Lt.append(lt); sh.Ld.append(len(a) / SR)
                voice.append((t + lt, a))
                lt += max(len(a) / SR + gap, mn)
            sh.T = max(lt + sh.tail, sh.minT)
            for when, kind in sh.sfx:
                fx.append((t + sh.tm(when), kind))
            t += sh.T
        self.total = t
        n = int(SR * (t + 1))
        vb = np.zeros(n, np.float32)
        for st, a in voice:
            i = int(st * SR); vb[i:i + len(a)] += a
        fb = np.zeros(n, np.float32)
        for st, k in fx:
            a = sfx(k); i = int(st * SR); fb[i:i + len(a)] += a[: n - i]
        # BGM with ducking
        # 0.25秒の移動平均（累積和で計算。np.convolve だと非常に遅い）
        m = int(SR * 0.25)
        cs = np.concatenate([[0.0], np.cumsum(np.abs(vb), dtype=np.float64)])
        idx = np.arange(n)
        lo, hi = np.clip(idx - m // 2, 0, n), np.clip(idx - m // 2 + m, 0, n)
        env = ((cs[hi] - cs[lo]) / m).astype(np.float32)
        duck = 1 - 0.65 * np.clip(env / 0.05, 0, 1)
        mb = bgm(t + 1)[:n] * duck
        fi = int(SR * 1.5)
        mb[-fi:] *= np.linspace(1, 0, fi)
        mix = vb * 0.95 + fb + mb
        mix = np.clip(mix, -1, 1)
        self.wav = self.out + ".wav"
        w = wave.open(self.wav, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32000).astype(np.int16).tobytes()); w.close()

    def frame(self, ctx, t):
        sh = self.shots[-1]
        for s in self.shots:
            if t < s.start + s.T:
                sh = s
                break
        lt = t - sh.start
        V.__init__()
        ctx.save()
        sh.drawf(ctx, lt, sh)
        ctx.restore()
        self.hud(ctx, sh, lt)

    def hud(self, ctx, sh, lt):
        # top bar
        g = cairo.LinearGradient(0, 0, 0, 300)
        g.add_color_stop_rgba(0, 0.03, 0.04, 0.07, 0.96); g.add_color_stop_rgba(1, 0.03, 0.04, 0.07, 0)
        ctx.rectangle(0, 0, W, 300); ctx.set_source(g); ctx.fill()
        pill(ctx, "サッカーラボ", 40, 84, 30, (0.12, 0.62, 0.32), anchor="l")
        text(ctx, self.title, 540, 168, 50, WHT, True, INK, maxw=1000)
        # section progress
        n = len(self.sections)
        cur = self.sections.index(sh.sec) if sh.sec in self.sections else -1
        x0, x1, y = 60, 1020, 238
        for i, name in enumerate(self.sections):
            xa = x0 + (x1 - x0) * i / n + 4
            xb = x0 + (x1 - x0) * (i + 1) / n - 4
            rrect(ctx, xa, y - 5, xb - xa, 10, 5)
            ctx.set_source_rgba(*(ACC if i == cur else (1, 1, 1)), 1 if i == cur else (0.55 if i < cur else 0.18))
            ctx.fill()
        if cur >= 0:
            xa = x0 + (x1 - x0) * cur / n
            xb = x0 + (x1 - x0) * (cur + 1) / n
            text(ctx, self.sections[cur], min(max((xa + xb) / 2, 140), 940), 272, 26, ACC, True, INK)
        # caption
        cap, ci = "", -1
        for i, lt0 in enumerate(sh.Lt):
            if lt >= lt0 - 0.05:
                cap, ci = (sh.lines[i][1] if len(sh.lines[i]) > 1 else ""), i
        if cap:
            a = clamp((lt - sh.Lt[ci] + 0.05) / 0.15)
            sz = 54
            lines = cap.split("\n")
            wmax = max(tw(ctx, l.replace("{", "").replace("}", ""), sz, True) for l in lines)
            if wmax > 900:
                sz = int(sz * 900 / wmax)
                wmax = 900
            hh = sz * 1.35 * len(lines) + 34
            panel(ctx, 500 - wmax / 2 - 30, 1560 - hh / 2, wmax + 60, hh, 0.78 * a, 22)
            text(ctx, cap, 500, 1560, sz, WHT, True, None, alpha=a)

    def render(self, preview=None):
        self.build()
        surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
        ctx = cairo.Context(surf)
        if preview:
            outs = []
            for i, t in enumerate(preview):
                self.frame(ctx, t); p = f"{self.out}_p{i:02d}.png"; surf.write_to_png(p); outs.append(p)
            return outs
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{W}x{H}", "-r", str(FPS),
               "-i", "-", "-i", self.wav, "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
               "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", self.out + ".mp4"]
        pr = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        for f in range(int(self.total * FPS)):
            self.frame(ctx, f / FPS)
            surf.flush()
            pr.stdin.write(bytes(surf.get_data()))
        pr.stdin.close(); pr.wait()
        return self.out + ".mp4"

# ---------------- section title wipe ----------------
def title_card(ctx, lt, num, name, sub="", dur=1.0, col=(0.12, 0.62, 0.32)):
    if lt > dur + 0.35:
        return
    a_in = eout(lt / 0.3)
    a_out = 1 - eio((lt - dur) / 0.35)
    k = a_in * a_out
    y = 820
    ctx.rectangle(0, 0, W, H); ctx.set_source_rgba(0.02, 0.03, 0.05, 0.55 * k); ctx.fill()
    x = -W * (1 - a_in) + W * (1 - a_out) * 0
    ctx.save(); ctx.translate(x, 0)
    ctx.new_path(); ctx.move_to(0, y - 120); ctx.line_to(W, y - 160); ctx.line_to(W, y + 120); ctx.line_to(0, y + 160); ctx.close_path()
    ctx.set_source_rgba(*col, 0.95 * a_out); ctx.fill()
    text(ctx, num, 540, y - 58, 44, ACC, True, None, alpha=a_out)
    text(ctx, name, 540, y + 20, 86, WHT, True, INK, alpha=a_out, maxw=980)
    if sub:
        text(ctx, sub, 540, y + 100, 36, (0.9, 1, 0.92), True, None, alpha=a_out)
    ctx.restore()
