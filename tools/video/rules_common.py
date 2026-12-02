"""サッカーラボ ルール解説5本（2026-12-02 原稿 scripts/2026-12-02_flat-rules-series.md）の共通部品
見た目は投稿中の「試合の失敗例」と同じ（上部の帯・進行バー・字幕・芝・黄と青）。ピッチは真上からの平面図。
図は y=330〜1460 に収め、字幕（y≈1560）と重ねない。
"""
import sys, math
from eng import *
from pilot import grass, ball2, line2, arrow2, seg, qbez, tag, freeze_mark

SECTIONS = ["場面", "判定", "確認"]
MGRN = (0.12, 0.62, 0.32)
X0, X1, GL = 70, 1010, 420
PA = (250, 830, 700)      # ペナルティーエリア x0,x1,y1
GA = (390, 690, 510)      # ゴールエリア


def pl(ctx, x, y, team, num="", glow=None, alpha=1.0, r=36):
    col = YEL if team == "Y" else (BLU if team == "B" else (0.12, 0.12, 0.14))
    if glow:
        ctx.arc(x, y, r + 16, 0, 2 * math.pi); ctx.set_source_rgba(*glow, 0.4 * alpha); ctx.fill()
    ctx.arc(x + 4, y + 4, r, 0, 2 * math.pi); ctx.set_source_rgba(0, 0, 0, 0.3 * alpha); ctx.fill()
    ctx.arc(x, y, r, 0, 2 * math.pi); ctx.set_source_rgba(*col, alpha); ctx.fill_preserve()
    ctx.set_source_rgba(1, 1, 1, 0.95 * alpha); ctx.set_line_width(4); ctx.stroke()
    if num:
        text(ctx, num, x, y - 1, 28 if len(num) < 3 else 22, INK if team == "Y" else WHT, True, None, alpha=alpha)


def wl(ctx, a, b, w=5, col=WHT, alpha=0.9, dash=None):
    line2(ctx, a, b, col, w, alpha, dash)


def rect(ctx, x0, y0, x1, y1, w=5, col=WHT, alpha=0.9, fill=None):
    if fill:
        ctx.rectangle(x0, y0, x1 - x0, y1 - y0); ctx.set_source_rgba(*fill); ctx.fill()
    ctx.rectangle(x0, y0, x1 - x0, y1 - y0); ctx.set_source_rgba(*col, alpha); ctx.set_line_width(w); ctx.stroke()


def goal_end(ctx, hl_pa=0.0, hl_ga=0.0, half_y=1450):
    """上が相手ゴールのハーフ。hl_pa / hl_ga：ペナルティーエリア・ゴールエリアの強調 0〜1"""
    rect(ctx, X0, GL, X1, half_y, 5)
    if hl_pa:
        rect(ctx, PA[0], GL, PA[1], PA[2], 9, ACC, hl_pa, fill=(1.0, 0.84, 0.2, 0.22 * hl_pa))
    if hl_ga:
        rect(ctx, GA[0], GL, GA[1], GA[2], 9, ACC, hl_ga, fill=(1.0, 0.84, 0.2, 0.30 * hl_ga))
    rect(ctx, PA[0], GL, PA[1], PA[2], 5)
    rect(ctx, GA[0], GL, GA[1], GA[2], 5)
    rect(ctx, 470, GL - 42, 610, GL, 5)
    ctx.arc(540, PA[2] - 90, 150, math.radians(38), math.radians(142)); ctx.set_source_rgba(1, 1, 1, 0.9); ctx.set_line_width(5); ctx.stroke()
    ctx.arc(540, 610, 6, 0, 2 * math.pi); ctx.set_source_rgba(1, 1, 1, 0.9); ctx.fill()
    if half_y < 1470:
        ctx.arc(540, half_y, 140, math.pi, 2 * math.pi); ctx.set_source_rgba(1, 1, 1, 0.9); ctx.set_line_width(5); ctx.stroke()


def stamp2(ctx, s, lt, t0, col, y=1180, size=60):
    if lt < t0:
        return
    k = eout(clamp((lt - t0) / 0.25))
    ctx.save(); ctx.translate(540, y); ctx.scale(1.4 - 0.4 * k, 1.4 - 0.4 * k); ctx.rotate(-0.04)
    pill(ctx, s, 0, 0, size, col, WHT if col != ACC else INK, alpha=k)
    ctx.restore()


def label(ctx, s, lt=9, t0=0, y=340, col=(0.09, 0.22, 0.16), size=32):
    pill(ctx, s, 540, y, size, col, alpha=clamp((lt - t0) / 0.3))


def run(title, shots):
    out = sys.argv[1]
    # パートの最初のショットに見出しカードとシュッという効果音
    prev = None
    names = {s: f"{i + 1:02d}" for i, s in enumerate(SECTIONS)}
    for sh in shots:
        if sh.sec != prev:
            f = sh.drawf
            def wrap(ctx, lt, s, f=f, sec=sh.sec):
                f(ctx, lt, s)
                title_card(ctx, lt, names[sec], sec, dur=0.6, col=MGRN)
            sh.drawf = wrap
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
        print(mv.render(), round(mv.total if hasattr(mv, "total") else 0, 1))
