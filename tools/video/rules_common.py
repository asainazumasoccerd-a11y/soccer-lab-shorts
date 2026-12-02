"""サッカーラボ ルール解説5本（2026-12-02 原稿 scripts/2026-12-02_flat-rules-series.md）の共通部品
v002：マスター指示で「試合の失敗例」と同じデザインに統一。遠近のあるピッチ、立体のコマ（選手）、同じボール・ライン・矢印。
各回のスクリプトは平面の座標（画面のピクセル相当）で書き、ここで遠近ピッチの (u, v) に写して描く。
図は字幕（y≈1560）と重ねない。
"""
import sys, math
from eng import *
import eng

SECTIONS = ["場面", "判定", "確認"]
MGRN = (0.12, 0.62, 0.32)
X0, X1, GL = 70, 1010, 420
PA = (250, 830, 700)      # ペナルティーエリア x0,x1,y1
GA = (390, 690, 510)      # ゴールエリア

# ---------- 平面座標 → 遠近ピッチ (u, v) ----------
_VIEW = {}


def set_view(cam=(1.05, (0.5, 0.50)), fmap=(70, 1010, 0.0, 1.0, 420, 1450, 0.0, 1.08)):
    """cam：カメラ（倍率, 注視点）。fmap：x0,x1→u0,u1 と y0,y1→v0,v1 の対応"""
    _VIEW["cam"], _VIEW["fmap"] = cam, fmap
    V.set_cam(*cam)


def W(p):
    x0, x1, u0, u1, y0, y1, v0, v1 = _VIEW["fmap"]
    return (u0 + (p[0] - x0) / (x1 - x0) * (u1 - u0), v0 + (p[1] - y0) / (y1 - y0) * (v1 - v0))


def SP(p):
    """平面座標 → 画面座標"""
    return V.P(*W(p))


def du(px):
    x0, x1, u0, u1 = _VIEW["fmap"][:4]
    return px / (x1 - x0) * (u1 - u0)


def grass(ctx, *_):
    if "cam" not in _VIEW:
        set_view()
    V.set_cam(*_VIEW["cam"])
    draw_grass(ctx)


def line2(ctx, a, b, col=WHT, w=6, alpha=0.85, dash=None):
    gline(ctx, wline(W(a), W(b)), col, w, alpha, dash)


wl = lambda ctx, a, b, w=5, col=WHT, alpha=0.85, dash=None: line2(ctx, a, b, col, w + 1, alpha, dash)


def rect(ctx, x0, y0, x1, y1, w=5, col=WHT, alpha=0.85, fill=None):
    pts = [W((x0, y0)), W((x1, y0)), W((x1, y1)), W((x0, y1))]
    if fill:
        poly(ctx, pts, True); ctx.set_source_rgba(*fill); ctx.fill()
    gline(ctx, wline(pts[0], pts[1]) + wline(pts[1], pts[2]) + wline(pts[2], pts[3]) + wline(pts[3], pts[0]), col, w + 1, alpha)


def seg(a, b, n=24):
    return [lerp(a, b, i / n) for i in range(n + 1)]


def qbez(a, c, b, n=30):
    return [((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
             (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]) for t in [i / n for i in range(n + 1)]]


def arrow2(ctx, pts, col, w=10, prog=1.0, alpha=1.0, dash=None):
    arrow(ctx, [W(p) for p in pts], col, w, prog, alpha, dash)


def tag(ctx, s, x, y, col, size=30, alpha=1.0, fg=WHT):
    sx, sy = SP((x, y))
    pill(ctx, s, sx, sy, size, col, fg, alpha=alpha)


def wtext(ctx, s, x, y, size, col=WHT):
    sx, sy = SP((x, y))
    text(ctx, s, sx, sy, size, col, True, INK)


def pl(ctx, x, y, team, num="", glow=None, alpha=1.0, r=None):
    u, v = W((x, y))
    player(ctx, u, v, team, num, alpha, glow)


def ball2(ctx, x, y, r=None, alpha=1.0, center=False):
    u, v = W((x, y))
    ball(ctx, u, v, alpha)


def ring(ctx, x, y, rpx, col, alpha=1.0, fill=0.0, dash=None, width=5):
    ground_ring(ctx, W((x, y)), du(rpx), col, alpha, fill=fill, dash=dash, width=width)


def ellipse_flat(ctx, c, rx, ry, a0=0, a1=2 * math.pi, col=WHT, w=6, alpha=0.85):
    pts = [W((c[0] + rx * math.cos(a0 + (a1 - a0) * i / 48), c[1] + ry * math.sin(a0 + (a1 - a0) * i / 48))) for i in range(49)]
    gline(ctx, pts, col, w, alpha)


def goal_end(ctx, hl_pa=0.0, hl_ga=0.0, half_y=1450):
    """上が相手ゴール（試合の失敗例と同じ向き）。hl_pa / hl_ga：ペナルティーエリア・ゴールエリアの強調 0〜1"""
    line2(ctx, (X0, GL - 60), (X0, half_y + 40)); line2(ctx, (X1, GL - 60), (X1, half_y + 40))
    line2(ctx, (X0 - 60, GL), (X1 + 60, GL))
    line2(ctx, (X0, half_y), (X1, half_y))
    if hl_pa:
        rect(ctx, PA[0], GL, PA[1], PA[2], 9, ACC, hl_pa, fill=(1.0, 0.84, 0.2, 0.22 * hl_pa))
    if hl_ga:
        rect(ctx, GA[0], GL, GA[1], GA[2], 9, ACC, hl_ga, fill=(1.0, 0.84, 0.2, 0.30 * hl_ga))
    rect(ctx, PA[0], GL, PA[1], PA[2], 5)
    rect(ctx, GA[0], GL, GA[1], GA[2], 5)
    ellipse_flat(ctx, (540, PA[2] - 90), 150, 150, math.radians(38), math.radians(142))
    ellipse_flat(ctx, (540, half_y), 140, 140, math.pi, 2 * math.pi)
    big_goal(ctx, 0.5, 0.0, du(140))


def stamp2(ctx, s, lt, t0, col, y=1180, size=60):
    if lt < t0:
        return
    k = eout(clamp((lt - t0) / 0.25))
    ctx.save(); ctx.translate(540, y); ctx.scale(1.4 - 0.4 * k, 1.4 - 0.4 * k); ctx.rotate(-0.04)
    pill(ctx, s, 0, 0, size, col, WHT if col != ACC else INK, alpha=k)
    ctx.restore()


def label(ctx, s, lt=9, t0=0, y=338, col=(0.09, 0.22, 0.16), size=30):
    pill(ctx, s, 540, y, size, col, alpha=clamp((lt - t0) / 0.3))


def run(title, shots):
    out = sys.argv[1]
    prev = None
    names = {s: f"{i + 1:02d}" for i, s in enumerate(SECTIONS)}
    for sh in shots:
        f = sh.drawf
        first = sh.sec != prev

        def wrap(ctx, lt, s, f=f, sec=sh.sec, first=first):
            set_view()                       # 既定の画角（各回のショットで上書き可）
            f(ctx, lt, s)
            if first:
                title_card(ctx, lt, names[sec], sec, dur=0.6, col=MGRN)
        sh.drawf = wrap
        if first:
            sh.sfx = list(sh.sfx) + [(0.0, "whoosh")]
        prev = sh.sec
    mv = Movie(title, SECTIONS, shots, out)
    if "--length" in sys.argv:
        mv.build(); print(round(mv.total, 2)); sys.exit()
    if "--preview" in sys.argv:
        mv.build()
        ts = []
        for s in mv.shots:
            ts += [s.start + s.T * k for k in (0.3, 0.65, 0.95)]
        print(mv.render(preview=ts))
    else:
        print(mv.render(), round(mv.total, 1))
