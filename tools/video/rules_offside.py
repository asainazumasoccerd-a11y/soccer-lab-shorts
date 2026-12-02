"""ルール解説1｜オフサイドは、いつ決まる？（JFA第11条）
通常の足でのパス。黄9は相手陣内。足が最初にボールに触れる時点の位置を比較。相手への妨害はない場面。
"""
from rules_common import *

PR = 36
GK = (540, 470)
D2 = (640, 860)                 # 後ろから二人目の相手
LINE_Y = D2[1] - PR
P = (360, 1260)
BALL0 = (372, 1220)
X = (720, 640)
TK, TR = 1.4, 1.1
LEVEL = [(0, (760, 1060)), (TK, (720, D2[1])), (TK + TR, X)]
EARLY = [(0, (770, 840)), (TK, (740, 760)), (TK + TR, X)]


def base(ctx, r, ball, glow=None, kick=False):
    grass(ctx, 140)
    goal_end(ctx)
    pl(ctx, *GK, "B", "1")
    pl(ctx, *D2, "B", "4")
    pl(ctx, *P, "Y", "8")
    pl(ctx, *r, "Y", "9", glow=glow)
    ball2(ctx, *ball, r=20)
    if kick:
        ctx.arc(BALL0[0], BALL0[1], 32, 0, 2 * math.pi); ctx.set_source_rgba(1, 1, 1, 0.9); ctx.set_line_width(5); ctx.stroke()


def st(t, path):
    r = kf(t, path)
    b = BALL0 if t < TK else lerp(BALL0, (X[0] - 8, X[1] + 32), eout(clamp((t - TK) / TR)))
    return r, b


def the_line(ctx, a=1.0):
    line2(ctx, (X0, LINE_Y), (X1, LINE_Y), ACC, 6, a, [24, 14])
    tag(ctx, "後ろから二人目の相手", 240, LINE_Y - 34, (0.55, 0.42, 0.0), 24, alpha=a)


def counts(ctx, a=1.0):
    tag(ctx, "1人目", GK[0] + 92, GK[1], (0.15, 0.30, 0.70), 24, alpha=a)
    tag(ctx, "2人目", D2[0] - 92, D2[1], (0.15, 0.30, 0.70), 24, alpha=a)


def s1(ctx, lt, sh):        # 追い越して受けた
    t = min(max(0.0, lt - 0.9), TK + TR + 0.3)
    r, b = st(t, LEVEL)
    base(ctx, r, b)
    label(ctx, "パスの行方に注目", lt, 0.9)


def s2(ctx, lt, sh):        # 蹴る瞬間に戻す：横並び
    r, b = st(TK, LEVEL)
    base(ctx, r, b, glow=ACC, kick=True)
    k = clamp((lt - 0.8) / 0.4)
    the_line(ctx, k); counts(ctx, k)
    if k > 0:
        tag(ctx, "横並び", r[0] + 110, r[1] + 4, (0.55, 0.42, 0.0), 26, alpha=k)
    label(ctx, "停止｜パスを蹴る瞬間", col=(0.85, 0.2, 0.25))


def s3(ctx, lt, sh):        # そのまま再開：オフサイドではない
    t = TK + min(max(0.0, lt - 0.3), TR + 0.2)
    r, b = st(t, LEVEL)
    line2(ctx, (X0, LINE_Y), (X1, LINE_Y), ACC, 6, 0, None)
    base(ctx, r, b)
    the_line(ctx, 0.5)
    stamp2(ctx, "オフサイドではない", lt, 0.3 + TR, MGRN, size=54)
    label(ctx, "横並びからスタート")


def s4(ctx, lt, sh):        # 一歩早い例
    r, b = st(TK, EARLY)
    base(ctx, r, b, glow=RED, kick=True)
    k = clamp((lt - 0.6) / 0.4)
    the_line(ctx, k); counts(ctx, k)
    k2 = clamp((lt - 2.6) / 0.4)
    line2(ctx, (X0, BALL0[1] - 20), (X1, BALL0[1] - 20), WHT, 4, 0.7 * k2, [12, 10])
    tag(ctx, "ボール", 920, BALL0[1] - 50, (0.30, 0.34, 0.42), 24, alpha=k2)
    tag(ctx, "相手陣内", 160, 1400, (0.30, 0.34, 0.42), 24, alpha=k)
    label(ctx, "停止｜一歩早い例", col=(0.85, 0.2, 0.25))


def s5(ctx, lt, sh):        # 触れたらオフサイド
    t = TK + min(max(0.0, lt - 1.6), TR + 0.2)
    r, b = st(t, EARLY)
    base(ctx, r, b)
    the_line(ctx, 0.5)
    if lt < 1.6:
        tag(ctx, "いるだけでは反則ではない", r[0] - 20, r[1] - 80, (0.30, 0.34, 0.42), 24)
    stamp2(ctx, "オフサイド", lt, 1.6 + TR, (0.85, 0.2, 0.25))
    label(ctx, "９番がパスに触れる")


def shots():
    return [
        Shot("場面", [("追い越してからパスを受けた。これってオフサイドかな？", "追い越して受けたら、{反則}？", 0.6, TK + TR + 1.0)], s1, lead=0.9),
        Shot("判定", [("味方がパスを蹴る瞬間に戻してみよう。きいろの九番は、後ろから二人目の相手と横並び。", "蹴る瞬間は、二人目と{横並び}", 0.6)], s2, lead=0.9,
             sfx=[(0.3, "freeze")]),
        Shot("判定", [("そこから走って、このパスに触れてもオフサイドにはならないよ。", "あとから追い越すのは{ＯＫ}", 0.6, TR + 1.4)], s3, lead=0.3,
             sfx=[(0.3, "kick"), (0.3 + TR, "ding")]),
        Shot("確認", [("じゃあ、一歩早かったら？　蹴る瞬間、相手陣内で、ボールよりも、後ろから二人目の相手よりもゴールラインに近いね。", "ボールと二人目の相手より{前}", 0.6)], s4, lead=0.9,
             sfx=[(0.3, "freeze")]),
        Shot("確認", [("この位置にいるだけでは反則にならない。今回は、九番がそのパスに触れたところでオフサイドだよ。", "パスに触れて{オフサイド}", 0.6, 1.6 + TR + 1.2)], s5, lead=0.3, tail=1.0,
             sfx=[(1.6, "kick"), (1.6 + TR, "whistle")]),
    ]


if __name__ == "__main__":
    run("オフサイドは、{いつ決まる}？", shots())
