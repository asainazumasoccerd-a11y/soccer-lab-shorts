"""サッカーラボ ルール解説｜オフサイドは、いつの位置を見る？（試作 v001）
原稿：scripts/2026-12-01_series-pilot.md（読み上げは引用部分のみ）
作図：真上から見た相手側ハーフ（遠近なし）。相手ゴール・GK・二人目の相手・出し手・受け手・ボールを同時に描く。
2例ともボールは受け手の後方、相手の介入なし。パスを蹴る足がボールに触れたコマで止める。
横並びの例は、受け手の最も前の端が二人目の相手の最も前の端と同じ高さ（越えない）。受ける位置は2例で同じ。
使い方：VOICE_DIR=voice python pilot_offside.py 出力名 [--preview|--length]
"""
from pilot import *

SERIES, TITLE = "ルール解説", "オフサイドは、いつの位置を見る？"
GL_Y, HALF_Y = 380, 1500
X0, X1 = 70, 1010
PR = 34
GK = (540, 450)
D2 = (640, 860)                 # ゴールから数えて二人目の相手
LINE_Y = D2[1] - PR             # 二人目の相手の最も前（ゴール側）の端
P = (360, 1250)                 # 出し手
BALL0 = (372, 1212)
X = (720, 640)                  # 受ける位置（2例で同じ）
TK = 1.6                        # 蹴る瞬間（プレー開始からの秒）
TR = 1.1                        # パスが届くまで
R1_PATH = [(0, (770, 820)), (TK, (740, 760)), (TK + TR, X)]           # 例1：すでに前にいる
R2_PATH = [(0, (760, 1060)), (TK, (720, D2[1])), (TK + TR, X)]        # 例2：遅れて走り出す（蹴った瞬間は横並び）


def pitch(ctx):
    grass(ctx, 140)
    wl = lambda a, b, w=5: line2(ctx, a, b, WHT, w, 0.9)
    wl((X0, GL_Y), (X1, GL_Y)); wl((X0, GL_Y), (X0, HALF_Y)); wl((X1, GL_Y), (X1, HALF_Y)); wl((X0, HALF_Y), (X1, HALF_Y))
    for (a, b) in (((270, GL_Y), (270, 650)), ((810, GL_Y), (810, 650)), ((270, 650), (810, 650)),
                   ((410, GL_Y), (410, 470)), ((670, GL_Y), (670, 470)), ((410, 470), (670, 470))):
        wl(a, b, 4)
    ctx.arc(540, HALF_Y, 150, math.pi, 2 * math.pi); ctx.set_source_rgba(1, 1, 1, 0.9); ctx.set_line_width(4); ctx.stroke()
    rrect(ctx, 470, GL_Y - 40, 140, 40, 6); ctx.set_source_rgba(1, 1, 1, 0.9); ctx.set_line_width(5); ctx.stroke()
    text(ctx, "相手ゴール", 540, GL_Y - 70, 26, WHT, True, INK)
    text(ctx, "ハーフウェーライン", 860, HALF_Y + 30, 22, WHT, True, INK)


def players(ctx, r, ball, glowR=None, kick=False, rlabel=True):
    disc(ctx, *GK, OPP, "GK")
    disc(ctx, *D2, OPP, "")
    disc(ctx, *P, ATT, "")
    disc(ctx, *r, ATT, "", glow=glowR)
    ball2(ctx, *ball, r=18)
    if kick:
        ctx.arc(BALL0[0], BALL0[1], 30, 0, 2 * math.pi); ctx.set_source_rgba(1, 1, 1, 0.9); ctx.set_line_width(5); ctx.stroke()
    if rlabel:
        tag(ctx, "受け手", r[0] + 100, r[1], (0.15, 0.35, 0.8), 24)
    tag(ctx, "出し手", P[0] - 100, P[1] + 10, (0.15, 0.35, 0.8), 24)


def state(t, path):
    r = kf(t, path)
    if t < TK:
        ball = BALL0
    else:
        k = eout(clamp((t - TK) / TR))
        ball = lerp(BALL0, (X[0] - 6, X[1] + 30), k)
    return r, ball


def off_line(ctx, a=1.0, lab=True):
    line2(ctx, (X0, LINE_Y), (X1, LINE_Y), INSIDE, 6, a, [24, 14])
    if lab:
        tag(ctx, "二人目の相手の位置", 230, LINE_Y - 32, (0.55, 0.42, 0.0), 24, alpha=a)


def play(ctx, lt, path, t_start, stop_at_kick=True, resume_at=None):
    """t_start からプレー。蹴った瞬間で止め、resume_at から再開"""
    t = max(0.0, lt - t_start)
    if stop_at_kick and t > TK:
        if resume_at is None or lt < resume_at:
            t = TK
        else:
            t = TK + (lt - resume_at)
    return min(t, TK + TR + 0.4)


# ---------- 例1 ----------
def shot_ex1_intro(ctx, lt, sh):
    pitch(ctx)
    t = play(ctx, lt, R1_PATH, 0.4)
    r, b = state(t, R1_PATH)
    players(ctx, r, b, kick=t >= TK)
    if t >= TK:
        freeze_mark(ctx, lt, 0.4 + TK, "パスを蹴った瞬間", y=300)


def shot_ex1_stop(ctx, lt, sh):
    pitch(ctx)
    r, b = state(TK, R1_PATH)
    players(ctx, r, b, kick=True)
    pill(ctx, "停止｜パスを蹴った瞬間", 540, 300, 30, (0.85, 0.2, 0.25))
    tag(ctx, "蹴る足がボールに触れたコマ", BALL0[0] + 40, BALL0[1] + 110, (0.30, 0.34, 0.42), 24)


def shot_ex1_explain(ctx, lt, sh):
    pitch(ctx)
    r, b = state(TK, R1_PATH)
    l1 = sh.L(0)
    # 相手の陣地
    k0 = clamp((lt - 0.4) / 0.4)
    ctx.rectangle(X0, GL_Y, X1 - X0, HALF_Y - GL_Y); ctx.set_source_rgba(1, 1, 1, 0.06 * k0); ctx.fill()
    tag(ctx, "相手の陣地", 200, 1440, (0.30, 0.34, 0.42), 24, alpha=k0)
    # ボールの位置
    k1 = clamp((lt - 1.8) / 0.4)
    line2(ctx, (X0, BALL0[1] - 18), (X1, BALL0[1] - 18), WHT, 4, 0.7 * k1, [12, 10])
    tag(ctx, "ボール", 900, BALL0[1] - 48, (0.30, 0.34, 0.42), 24, alpha=k1)
    # 二人目の相手
    k2 = clamp((lt - 3.2) / 0.4)
    players(ctx, r, b, glowR=INSIDE if lt > 4.4 else None, kick=True)
    if k2 > 0:
        tag(ctx, "1人目", GK[0] + 90, GK[1], (0.75, 0.18, 0.2), 24, alpha=k2)
        tag(ctx, "2人目", D2[0] - 90, D2[1], (0.75, 0.18, 0.2), 24, alpha=k2)
        off_line(ctx, k2)
    pill(ctx, "停止｜パスを蹴った瞬間", 540, 300, 30, (0.85, 0.2, 0.25))


def shot_ex1_result(ctx, lt, sh):
    pitch(ctx)
    t = TK + max(0.0, lt - 0.4)
    t = min(t, TK + TR + 0.2)
    r, b = state(t, R1_PATH)
    ghost = state(TK, R1_PATH)[0]
    off_line(ctx, 0.5, lab=False)
    disc(ctx, *ghost, ATT, "", alpha=0.3)
    players(ctx, r, b, rlabel=False)
    if t >= TK + TR:
        ctx.arc(X[0], X[1], 60, 0, 2 * math.pi); ctx.set_source_rgba(1, 1, 1, 0.8); ctx.set_line_width(4)
        ctx.set_dash([10, 8]); ctx.stroke(); ctx.set_dash([])
        stamp_t = 0.4 + TR
        if lt > stamp_t:
            k = eout(clamp((lt - stamp_t) / 0.25))
            ctx.save(); ctx.translate(540, 1080); ctx.scale(1.4 - 0.4 * k, 1.4 - 0.4 * k)
            pill(ctx, "オフサイド", 0, 0, 60, (0.85, 0.2, 0.25), alpha=k)
            ctx.restore()


# ---------- 例2 ----------
def shot_ex2_intro(ctx, lt, sh):
    pitch(ctx)
    ghostX = True
    t = play(ctx, lt, R2_PATH, 0.4)
    r, b = state(t, R2_PATH)
    players(ctx, r, b, kick=t >= TK)
    tag(ctx, "少し遅く走り出す", 860, 1150, (0.15, 0.35, 0.8), 24)
    if t >= TK:
        freeze_mark(ctx, lt, 0.4 + TK, "パスを蹴った瞬間", y=300)


def shot_ex2_level(ctx, lt, sh):
    pitch(ctx)
    r, b = state(TK, R2_PATH)
    k = clamp((lt - 0.4) / 0.4)
    off_line(ctx, k)
    players(ctx, r, b, glowR=INSIDE, kick=True)
    if k > 0:
        tag(ctx, "2人目", D2[0] - 90, D2[1], (0.75, 0.18, 0.2), 24, alpha=k)
        tag(ctx, "横並び（体のどこも越えていない）", 700, D2[1] + 90, (0.55, 0.42, 0.0), 24, alpha=k)
    pill(ctx, "停止｜パスを蹴った瞬間", 540, 300, 30, (0.85, 0.2, 0.25))


def shot_ex2_result(ctx, lt, sh):
    pitch(ctx)
    t = TK + max(0.0, lt - 0.4)
    t = min(t, TK + TR + 0.2)
    r, b = state(t, R2_PATH)
    off_line(ctx, 0.5, lab=False)
    disc(ctx, *state(TK, R2_PATH)[0], ATT, "", alpha=0.3)
    players(ctx, r, b, rlabel=False)
    ctx.arc(X[0], X[1], 60, 0, 2 * math.pi); ctx.set_source_rgba(1, 1, 1, 0.8); ctx.set_line_width(4)
    ctx.set_dash([10, 8]); ctx.stroke(); ctx.set_dash([])
    tag(ctx, "さっきと同じ場所", X[0] + 40, X[1] - 90, (0.30, 0.34, 0.42), 24)
    stamp_t = 0.4 + TR
    if lt > stamp_t:
        k = eout(clamp((lt - stamp_t) / 0.25))
        ctx.save(); ctx.translate(540, 1080); ctx.scale(1.4 - 0.4 * k, 1.4 - 0.4 * k)
        pill(ctx, "オフサイドではない", 0, 0, 56, (0.12, 0.62, 0.32), alpha=k)
        ctx.restore()


# ---------- まとめ ----------
def shot_stand(ctx, lt, sh):
    pitch(ctx)
    r = state(TK, R1_PATH)[0]
    players(ctx, r, BALL0)
    k = clamp((lt - 0.5) / 0.3)
    tag(ctx, "前に立っているだけ", r[0] + 20, r[1] - 90, (0.30, 0.34, 0.42), 26, alpha=k)
    if lt > 1.6:
        k2 = eout(clamp((lt - 1.6) / 0.25))
        ctx.save(); ctx.translate(540, 1080); ctx.scale(1.4 - 0.4 * k2, 1.4 - 0.4 * k2)
        pill(ctx, "反則にならない", 0, 0, 56, (0.12, 0.62, 0.32), alpha=k2)
        ctx.restore()


def shot_involve(ctx, lt, sh):
    grass(ctx, 140)
    l = sh.Ld[0]
    cards = [(0.3, "パスに触れる", 0), (l * 0.45, "相手がボールをプレーするのを妨げる", 1)]
    for i, (t0, title, kind) in enumerate(cards):
        if lt < t0:
            continue
        a = clamp((lt - t0) / 0.3)
        y = 420 + i * 560
        panel(ctx, 60, y, 960, 500, 0.85 * a, 30, border=(1, 1, 1))
        text(ctx, title, 540, y + 60, 38, WHT, True, None, alpha=a, maxw=900)
        if kind == 0:
            disc(ctx, 540, y + 300, ATT, "", alpha=a)
            bx = lerp((260, y + 380), (510, y + 320), eout(clamp((lt - t0 - 0.3) / 0.8)))
            ball2(ctx, *bx, r=18, alpha=a)
        else:
            disc(ctx, 360, y + 300, OPP, "GK", alpha=a)
            disc(ctx, 540, y + 300, ATT, "", alpha=a)
            ball2(ctx, 760, y + 300, r=18, alpha=a)
            line2(ctx, (400, y + 300), (740, y + 300), WHT, 4, 0.6 * a, [10, 8])
            text(ctx, "×", 540, y + 220, 56, RED, True, INK, alpha=a)
        pill(ctx, "反則", 900, y + 440, 30, (0.85, 0.2, 0.25), alpha=a)


def shots():
    return [
        S("本編", [("味方がパスを蹴った瞬間、受ける選手はどこにいたでしょう。", "味方がパスを蹴った瞬間、\n受ける選手はどこにいたでしょう。", 0.5, TK + 1.2)],
          shot_ex1_intro, capy=1700, lead=0.6),
        S("本編", [("オフサイドを見るときは、まずここで場面を止めます。", "オフサイドを見るときは、\nまずここで場面を止めます。", 0.5)], shot_ex1_stop, capy=1700, lead=0.3),
        S("本編", [("この青い選手は相手の陣地にいて、ボールよりも、ゴールから数えて二人目の相手よりも、ゴールラインに近い位置にいます。", "この青い選手は相手の陣地にいて、\nボールよりも、\nゴールから数えて二人目の相手よりも、\nゴールラインに近い位置にいます。", 0.8, 7.0)],
          shot_ex1_explain, capy=1720, lead=0.3),
        S("本編", [("この位置から味方のパスに触れたので、オフサイドです。", "この位置から味方のパスに触れたので、\nオフサイドです。", 0.8, 3.4)], shot_ex1_result, capy=1700, lead=0.3),
        S("本編", [("次は、青い選手が少し遅く走り出す場面です。", "次は、青い選手が\n少し遅く走り出す場面です。", 0.4, TK + 1.0)], shot_ex2_intro, capy=1700, lead=0.4),
        S("本編", [("パスを蹴った瞬間は、二人目の相手と横並び。", "パスを蹴った瞬間は、\n二人目の相手と横並び。", 0.8)], shot_ex2_level, capy=1700, lead=0.3),
        S("本編", [("そこから追い越して、さっきと同じ場所で受けても、オフサイドにはなりません。", "そこから追い越して、\nさっきと同じ場所で受けても、\nオフサイドにはなりません。", 0.8, 4.2)], shot_ex2_result, capy=1700, lead=0.3),
        S("本編", [("覚えておきたいのは、前に立っているだけでは反則にならないこと。", "覚えておきたいのは、\n前に立っているだけでは\n反則にならないこと。", 0.6, 3.6)], shot_stand, capy=1700, lead=0.3),
        S("本編", [("パスに触れたり、相手がボールをプレーするのを妨げたりしたときに、反則になります。", "パスに触れたり、\n相手がボールをプレーするのを妨げたりしたときに、\n反則になります。", 0.8, 4.6)], shot_involve, capy=1680, lead=0.3, tail=1.2),
    ]


if __name__ == "__main__":
    run_pilot(SERIES, TITLE, shots)
