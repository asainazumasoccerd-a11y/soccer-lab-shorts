"""サッカーラボ 新シリーズ（2026-12-01 試作）共通部品
・真上から見た平面図（遠近なし）で、靴・ボール・判定線を正確に見せる
・冒頭はシリーズ名を小さく、各回タイトルを大きく、最初のプレーに重ねる
・字幕は読み上げ文をそのまま、意味の切れ目で改行。ショットごとに表示位置（capy）を変えてボール・足元・線を空ける
"""
import sys, math
from eng import *

GRASS1, GRASS2 = (0.16, 0.50, 0.24), (0.18, 0.55, 0.27)
SHOE = (0.93, 0.94, 0.96)
SHOE_EDGE = (0.20, 0.22, 0.27)
INSIDE = (1.0, 0.80, 0.10)
OPP = (0.90, 0.30, 0.34)
ATT = (0.22, 0.48, 1.0)


def grass(ctx, stripe=160):
    ctx.rectangle(0, 0, W, H); ctx.set_source_rgb(*GRASS1); ctx.fill()
    for i in range(0, H, stripe * 2):
        ctx.rectangle(0, i, W, stripe); ctx.set_source_rgb(*GRASS2); ctx.fill()


def rot(p, a):
    return (p[0] * math.cos(a) - p[1] * math.sin(a), p[0] * math.sin(a) + p[1] * math.cos(a))


def shoe_path(ctx, x, y, ang, L, Wd, side):
    """靴の外形（つま先は +x 方向、ang で回す）。土踏まず側を少しくびれさせる"""
    pts = []
    n = 40
    for i in range(n + 1):           # 片側（外側→つま先→内側）を楕円風に
        t = math.pi * i / n - math.pi / 2
        px = (L / 2) * math.cos(t) if math.cos(t) > 0 else (L / 2) * 0.92 * math.cos(t)
        py = (Wd / 2) * math.sin(t)
        pts.append((px, py))
    for i in range(n + 1):
        t = math.pi / 2 + math.pi * i / n
        px = (L / 2) * 0.92 * math.cos(t)
        py = (Wd / 2) * math.sin(t)
        pts.append((px, py))
    # 内側（右足は -y、左足は +y）の土踏まずを少しへこませる
    s = -1 if side == "R" else 1
    out = []
    for px, py in pts:
        if py * s > 0 and -L * 0.15 < px < L * 0.25:
            py *= 0.86
        out.append((px, py))
    ctx.new_path()
    for i, (px, py) in enumerate(out):
        q = rot((px, py), ang)
        (ctx.move_to if i == 0 else ctx.line_to)(x + q[0], y + q[1])
    ctx.close_path()


def inside_edge_pts(x, y, ang, L, Wd, side, a0=-0.32, a1=0.22):
    s = -1 if side == "R" else 1
    pts = []
    for i in range(13):
        px = L * (a0 + (a1 - a0) * i / 12)
        py = s * (Wd / 2) * 0.86
        q = rot((px, py), ang)
        pts.append((x + q[0], y + q[1]))
    return pts


def shoe(ctx, x, y, ang, side="R", hl=0.0, alpha=1.0, L=150, Wd=60, ghost=False):
    """真上から見た靴。ang：つま先の向き（ラジアン、画面の右が0、上が -π/2）。hl：内側の強調 0〜1"""
    # 影
    ctx.save(); ctx.translate(6, 6)
    shoe_path(ctx, x, y, ang, L, Wd, side); ctx.set_source_rgba(0, 0, 0, 0.25 * alpha); ctx.fill()
    ctx.restore()
    shoe_path(ctx, x, y, ang, L, Wd, side)
    ctx.set_source_rgba(*SHOE, (0.35 if ghost else 1.0) * alpha); ctx.fill_preserve()
    ctx.set_source_rgba(*SHOE_EDGE, alpha); ctx.set_line_width(4); ctx.stroke()
    # 靴ひも（向きが分かるように）
    for k in range(3):
        a = rot((L * (0.05 + 0.09 * k), -Wd * 0.18), ang); b = rot((L * (0.05 + 0.09 * k), Wd * 0.18), ang)
        ctx.move_to(x + a[0], y + a[1]); ctx.line_to(x + b[0], y + b[1])
    ctx.set_source_rgba(*SHOE_EDGE, 0.6 * alpha); ctx.set_line_width(3); ctx.stroke()
    if hl > 0:
        pts = inside_edge_pts(x, y, ang, L, Wd, side)
        ctx.new_path()
        for i, p in enumerate(pts):
            (ctx.move_to if i == 0 else ctx.line_to)(*p)
        ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        ctx.set_source_rgba(*INSIDE, hl * alpha); ctx.set_line_width(14); ctx.stroke()


def ball2(ctx, x, y, r=32, alpha=1.0, center=False):
    ctx.arc(x + 5, y + 5, r, 0, 2 * math.pi); ctx.set_source_rgba(0, 0, 0, 0.28 * alpha); ctx.fill()
    g = cairo.RadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r)
    g.add_color_stop_rgba(0, 1, 1, 1, alpha); g.add_color_stop_rgba(1, 0.80, 0.82, 0.86, alpha)
    ctx.arc(x, y, r, 0, 2 * math.pi); ctx.set_source(g); ctx.fill_preserve()
    ctx.set_source_rgba(0.1, 0.1, 0.12, alpha); ctx.set_line_width(3); ctx.stroke()
    for k in range(5):     # 五角形の模様
        a = k * 2 * math.pi / 5 - math.pi / 2
        ctx.arc(x + r * 0.62 * math.cos(a), y + r * 0.62 * math.sin(a), r * 0.17, 0, 2 * math.pi)
    ctx.arc(x, y, r * 0.24, 0, 2 * math.pi)
    ctx.set_source_rgba(0.1, 0.1, 0.12, 0.75 * alpha); ctx.fill()
    if center:
        ctx.arc(x, y, 7, 0, 2 * math.pi); ctx.set_source_rgba(*INSIDE, alpha); ctx.fill()


def cone2(ctx, x, y, s=1.0):
    ctx.arc(x + 4, y + 4, 30 * s, 0, 2 * math.pi); ctx.set_source_rgba(0, 0, 0, 0.25); ctx.fill()
    ctx.arc(x, y, 30 * s, 0, 2 * math.pi); ctx.set_source_rgb(1.0, 0.45, 0.05); ctx.fill()
    ctx.arc(x, y, 12 * s, 0, 2 * math.pi); ctx.set_source_rgb(1.0, 0.75, 0.4); ctx.fill()


def body(ctx, x, y, ang, alpha=0.55, col=(0.22, 0.48, 1.0)):
    """真上から見た上半身（肩と頭）。ang：向いている方向"""
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang + math.pi / 2)
    ctx.save(); ctx.scale(1, 0.42); ctx.arc(0, 0, 92, 0, 2 * math.pi); ctx.restore()
    ctx.set_source_rgba(*col, alpha); ctx.fill()
    ctx.arc(0, -4, 34, 0, 2 * math.pi); ctx.set_source_rgba(0.25, 0.18, 0.12, min(1, alpha + 0.2)); ctx.fill()
    ctx.restore()


def disc(ctx, x, y, col, label="", r=34, alpha=1.0, glow=None):
    if glow:
        ctx.arc(x, y, r + 16, 0, 2 * math.pi); ctx.set_source_rgba(*glow, 0.35 * alpha); ctx.fill()
    ctx.arc(x + 4, y + 4, r, 0, 2 * math.pi); ctx.set_source_rgba(0, 0, 0, 0.3 * alpha); ctx.fill()
    ctx.arc(x, y, r, 0, 2 * math.pi); ctx.set_source_rgba(*col, alpha); ctx.fill_preserve()
    ctx.set_source_rgba(1, 1, 1, 0.95 * alpha); ctx.set_line_width(4); ctx.stroke()
    if label:
        text(ctx, label, x, y - 1, 26 if len(label) < 3 else 22, WHT, True, None, alpha=alpha)


def line2(ctx, a, b, col, w=6, alpha=1.0, dash=None):
    ctx.move_to(*a); ctx.line_to(*b)
    ctx.set_source_rgba(*col, alpha); ctx.set_line_width(w)
    ctx.set_dash(dash or [])
    ctx.stroke(); ctx.set_dash([])


def arrow2(ctx, pts, col, w=10, prog=1.0, alpha=1.0, dash=None):
    n = max(2, int(len(pts) * prog))
    sub = pts[:n]
    ctx.new_path()
    for i, p in enumerate(sub):
        (ctx.move_to if i == 0 else ctx.line_to)(*p)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND); ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    ctx.set_dash(dash or [])
    ctx.set_source_rgba(0, 0, 0, 0.25 * alpha); ctx.set_line_width(w + 6); ctx.stroke_preserve()
    ctx.set_source_rgba(*col, alpha); ctx.set_line_width(w); ctx.stroke(); ctx.set_dash([])
    a, b = sub[-2], sub[-1]
    ang = math.atan2(b[1] - a[1], b[0] - a[0]); s = w * 2.6
    ctx.move_to(b[0] + math.cos(ang) * s * 0.4, b[1] + math.sin(ang) * s * 0.4)
    ctx.line_to(b[0] - s * math.cos(ang - 0.5), b[1] - s * math.sin(ang - 0.5))
    ctx.line_to(b[0] - s * math.cos(ang + 0.5), b[1] - s * math.sin(ang + 0.5))
    ctx.close_path(); ctx.set_source_rgba(*col, alpha); ctx.fill()


def seg(a, b, n=24):
    return [lerp(a, b, i / n) for i in range(n + 1)]


def qbez(a, c, b, n=30):
    return [((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
             (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]) for t in [i / n for i in range(n + 1)]]


def tag(ctx, s, x, y, col, size=30, alpha=1.0, fg=WHT):
    pill(ctx, s, x, y, size, col, fg, alpha=alpha)


def bubble(ctx, s, x, y, w=860, size=44, alpha=1.0, tail=None):
    lines = s.count("\n") + 1
    h = size * 1.45 * lines + 50
    rrect(ctx, x - w / 2, y - h / 2, w, h, 36); ctx.set_source_rgba(1, 1, 1, 0.97 * alpha); ctx.fill()
    if tail:
        ctx.move_to(x + tail[0] - 24, y + h / 2 - 2); ctx.line_to(x + tail[0] + 24, y + h / 2 - 2)
        ctx.line_to(x + tail[0], y + h / 2 + 40); ctx.close_path(); ctx.fill()
    text(ctx, s, x, y, size, INK, True, None, alpha=alpha, hl=(0.85, 0.2, 0.25), maxw=w - 60)


def freeze_mark(ctx, lt, t0, label="一時停止", y=330):
    if lt < t0:
        return
    k = clamp((lt - t0) / 0.2)
    fl = max(0.0, 1 - (lt - t0) / 0.25)
    ctx.rectangle(0, 0, W, H); ctx.set_source_rgba(1, 1, 1, 0.3 * fl); ctx.fill()
    pill(ctx, "停止｜" + label, 540, y, 30, (0.85, 0.2, 0.25), alpha=k)


def dim2(ctx, a):
    ctx.rectangle(0, 0, W, H); ctx.set_source_rgba(0.02, 0.03, 0.05, a); ctx.fill()


class PilotMovie(Movie):
    """冒頭にシリーズ名（小）と各回タイトル（大）を重ね、以後は左上に小さく。字幕は shot.capy の高さに出す"""

    def __init__(self, series, title, shots, out, intro_until=None):
        super().__init__(title, ["本編"], shots, out)
        self.series, self.intro_until = series, intro_until

    def hud(self, ctx, sh, lt):
        t = sh.start + lt
        g = cairo.LinearGradient(0, 0, 0, 200)
        g.add_color_stop_rgba(0, 0.03, 0.04, 0.07, 0.85); g.add_color_stop_rgba(1, 0.03, 0.04, 0.07, 0)
        ctx.rectangle(0, 0, W, 200); ctx.set_source(g); ctx.fill()
        iu = self.intro_until if self.intro_until is not None else self.shots[0].L(0) + self.shots[0].Ld[0] + 0.4
        k = 1 - clamp((t - iu) / 0.4)
        if k > 0:
            a = clamp(t / 0.3) * k
            band = 150 + 0 * a
            rrect(ctx, 40, 50, 1000, 230, 34); ctx.set_source_rgba(0.03, 0.05, 0.08, 0.82 * a); ctx.fill()
            pill(ctx, "サッカーラボ｜" + self.series, 540, 100, 30, (0.12, 0.62, 0.32), alpha=a)
            text(ctx, self.title, 540, 200, 58, WHT, True, INK, alpha=a, maxw=960)
        if k < 1:
            pill(ctx, "サッカーラボ｜" + self.series, 40, 70, 26, (0.12, 0.62, 0.32), anchor="l", alpha=1 - k)
        # 字幕
        cap, ci = "", -1
        for i, lt0 in enumerate(sh.Lt):
            if lt >= lt0 - 0.05:
                cap, ci = (sh.lines[i][1] if len(sh.lines[i]) > 1 else ""), i
        if cap:
            a = clamp((lt - sh.Lt[ci] + 0.05) / 0.15)
            sz = 46
            lines = cap.split("\n")
            wmax = max(tw(ctx, l.replace("{", "").replace("}", ""), sz, True) for l in lines)
            if wmax > 960:
                sz = int(sz * 960 / wmax); wmax = 960
            hh = sz * 1.38 * len(lines) + 30
            y = getattr(sh, "capy", 1660)
            panel(ctx, 540 - wmax / 2 - 28, y - hh / 2, wmax + 56, hh, 0.80 * a, 22)
            text(ctx, cap, 540, y, sz, WHT, True, None, alpha=a)


def run_pilot(series, title, shots_fn, out_sfx=None):
    out = sys.argv[1]
    mv = PilotMovie(series, title, shots_fn(), out)
    mv.build()
    if out_sfx:
        out_sfx(mv)
    if "--length" in sys.argv:
        print(round(mv.total, 2)); sys.exit()
    if "--preview" in sys.argv:
        ts = []
        for s in mv.shots:
            ts += [s.start + s.T * k for k in (0.25, 0.6, 0.92)]
        print(mv.render(preview=ts))
    else:
        print(mv.render(), round(mv.total, 1))


def S(sec, lines, draw, capy=1660, **kw):
    s = Shot(sec, lines, draw, **kw)
    s.capy = capy
    return s
