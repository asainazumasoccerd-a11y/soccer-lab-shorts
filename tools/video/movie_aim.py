"""サッカーラボ 5本目：狙った方向にドリブルできない（v001・ショート＝3分以内）
原稿：GPT案①（マスター採用）。門→ゲート表記。
使い方：VOICE_DIR=voice python movie_aim.py 出力名 [--preview|--length]
"""
import sys
from eng import *
from movie_defend import front, back, kick, actors, stamp, dim, freeze_fx, gate, DGRN, DYEL
from movie_odango import ring_pulse
from movie_dribble import coach, PUR

SECTIONS = ["失敗例", "なぜ起きた？", "改善メニュー", "ポイント・声かけ", "アレンジ", "改善後", "まとめ"]
TITLE = "{狙った方向に}ドリブルできない…原因と改善メニュー"


def lead_ball(f, t, d=0.03):
    """選手の進む向きの少し先にボール"""
    p, q = f(t), f(t + 0.15)
    dx, dy = q[0] - p[0], q[1] - p[1]
    n = math.hypot(dx, dy)
    if n < 1e-4:
        return front(p)
    return (p[0] + d * dx / n, p[1] + d * dy / n)


# ================= 試合シーン =================
Y6 = (0.58, 0.90)
Y7_0 = (0.70, 0.68)           # 右サイドで受ける
B4 = (0.70, 0.48)             # 正面の相手
SPACE = (0.42, 0.46)          # 空いている左前
Y9, Y8, B2, B5, B3, GK = (0.56, 0.24), (0.28, 0.66), (0.26, 0.30), (0.62, 0.30), (0.86, 0.42), (0.5, 0.05)
Y7F, BALLF = (0.665, 0.62), (0.70, 0.575)   # 一触り目の直後（止める場面）
STRAIGHT = (0.70, 0.52)


def match_base(ctx, cam=(1.22, (0.56, 0.58))):
    V.set_cam(cam[0], cam[1])
    draw_grass(ctx)
    match_lines(ctx)


def others():
    return [("P", Y6, dict(team="Y", num="6")), ("P", Y9, dict(team="Y", num="9")), ("P", Y8, dict(team="Y", num="8")),
            ("P", B2, dict(team="B", num="2")), ("P", B5, dict(team="B", num="5")), ("P", B3, dict(team="B", num="3")),
            ("P", GK, dict(team="B", num="1"))]


def shot_fail(ctx, lt, sh):
    match_base(ctx)
    tp, tr = 0.4, 1.2
    td = sh.L(2) + 0.1                      # 一触り目
    y7 = kf(lt, [(0, Y7_0), (td, Y7_0), (td + 0.8, (0.62, 0.58)), (td + 1.4, (0.63, 0.58))])
    b4 = kf(lt, [(0, B4), (td + 0.2, B4), (td + 0.7, (0.70, 0.51)), (td + 2.0, (0.66, 0.80))])
    if lt < tp:
        b = front(Y6)
    elif lt < tr:
        b = kick(lt, tp, tr, front(Y6), front(Y7_0))
    elif lt < td:
        b = front(Y7_0)
    elif lt < td + 0.7:
        b = kick(lt, td, td + 0.7, front(Y7_0), STRAIGHT)
    else:
        b = back(b4)
    if sh.L(1) + 0.6 < lt < td + 0.6:
        vision(ctx, Y7_0, SPACE, 40, 0.3, ACC, 0.3)
        arrow(ctx, bez(front(Y7_0), (0.60, 0.56), SPACE), GRN, 9, dash=[20, 12], prog=eio((lt - sh.L(1) - 0.6) / 0.6))
    actors(ctx, others() + [("P", y7, dict(team="Y", num="7")), ("P", b4, dict(team="B", num="4")), ("B", b, {})])
    if sh.L(1) + 1.0 < lt < td:
        callout(ctx, "左前へ行きたい", SPACE, dy=-90, col=DGRN, size=30)
    if td + 0.2 < lt < td + 1.0:
        callout(ctx, "ボールはまっすぐ…", STRAIGHT, dy=-100, col=RED, size=30)
    stamp(ctx, "取られた！", lt, td + 0.9, RED, 760)
    title_card(ctx, lt, "01", "試合中の失敗例", dur=0.7, col=(0.75, 0.18, 0.2))


def shot_why(ctx, lt, sh):
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    z = kf(lt, [(0.2, 1.22), (1.0, 1.55)])
    f = kf(lt, [(0.2, (0.56, 0.58)), (1.0, (0.60, 0.56))])
    match_base(ctx, (z, f))
    if lt >= l1:
        a = clamp((lt - l1) / 0.4)
        ring_pulse(ctx, SPACE, lt, GRN, a, 0.07)
        arrow(ctx, bez(front(Y7F), (0.58, 0.56), SPACE), GRN, 10, dash=[20, 12], prog=eio((lt - l1 - 0.2) / 0.6))
    if lt >= l2:
        arrow(ctx, straight(BALLF, (0.70, 0.50)), RED, 11, prog=eio((lt - l2 - 0.3) / 0.5))
    if lt >= l4:
        ground_ring(ctx, BALLF, 0.035 * (1 + 0.1 * math.sin(lt * 6)), ACC, 1.0, fill=0.25, dash=[10, 8], t=lt)
    actors(ctx, others() + [("P", Y7F, dict(team="Y", num="7", glow=ACC if lt >= l3 else None)),
                            ("P", B4, dict(team="B", num="4")), ("B", BALLF, {})])
    if l1 + 0.5 <= lt < l3:
        callout(ctx, "行きたい場所", SPACE, dy=-90, col=DGRN, size=30)
    if l2 + 0.6 <= lt < l4:
        callout(ctx, "ボールはまっすぐ前", (0.72, 0.52), dy=-140, col=RED, size=30)
    if l3 + 0.4 <= lt < l4:
        callout(ctx, "体の向きは左前", Y7F, dy=-130, col=DYEL, size=30)
        callout(ctx, "押した方向は前のまま", BALLF, dy=90, col=RED, size=30)
    if lt >= l4 + 0.3:
        callout(ctx, "見るのは、この{ひとさわり}", BALLF, dy=110, col=DYEL, size=34)
    freeze_fx(ctx, lt, 0.15)
    title_card(ctx, lt, "02", "なぜ起きた？", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= メニュー① 選んだゲートへドリブル =================
GL, GR = (0.30, 0.48), (0.70, 0.48)
K0 = (0.5, 0.90)


def bounds(ctx, u0=0.12, u1=0.88, v0=0.16, v1=0.96):
    for p in [(u0, v0), (u1, v0), (u0, v1), (u1, v1)]:
        cone(ctx, *p)
    gline(ctx, [(u0, v0), (u1, v0), (u1, v1), (u0, v1), (u0, v0)], WHT, 4, 0.4, [12, 12])


def say(ctx, s, p, col=INK, a=1.0):
    x, y = V.P(*p)
    y -= 150
    rrect(ctx, x - 80, y - 46, 160, 92, 30); ctx.set_source_rgba(1, 1, 1, 0.97 * a); ctx.fill()
    ctx.new_path(); ctx.move_to(x - 16, y + 44); ctx.line_to(x + 16, y + 44); ctx.line_to(x, y + 70); ctx.close_path(); ctx.fill()
    text(ctx, s, x, y, 46, col, True, None, alpha=a)


def m1_kid(t):
    return kf(t, [(0, K0), (0.6, (0.47, 0.80)), (1.6, (0.34, 0.60)), (2.2, (0.31, 0.50)), (2.6, (0.30, 0.42)), (3.1, (0.30, 0.37))])


def m1_ball(t):
    if t < 2.2:
        return lead_ball(m1_kid, t)
    return kf(t, [(2.2, lead_ball(m1_kid, 2.2)), (2.7, (0.30, 0.34))], ease=eout)


def shot_m1(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.56))
    draw_grass(ctx)
    bounds(ctx)
    gate(ctx, *GL, 0.14, YEL)
    gate(ctx, *GR, 0.14, YEL)
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    rt = l3 + 0.1
    t = max(0.0, lt - rt)
    k, b = m1_kid(t), m1_ball(t)
    if lt >= l4:
        arrow(ctx, bez(front(K0), (0.44, 0.72), (0.30, 0.36)), GRN, 9, dash=[20, 12], prog=eio((lt - l4 - 0.2) / 0.6))
    actors(ctx, [("P", k, dict(team="Y")), ("B", b, {})])
    labels_ = l1 + 0.4 <= lt < l2 + 0.2
    if labels_:
        kk = clamp((lt - l1 - 0.4) / 0.3)
        pill(ctx, "左のゲート", V.P(*GL)[0], V.P(*GL)[1] + 50, 26, DYEL, INK, alpha=kk)
        pill(ctx, "右のゲート", V.P(*GR)[0], V.P(*GR)[1] + 50, 26, DYEL, INK, alpha=kk)
    if l2 + 0.3 <= lt < rt + 0.8:
        say(ctx, "左！", k)
    if 1.0 < t < 2.4 and lt < l4:
        callout(ctx, "選んだゲートへ", k, dy=-120, col=DGRN, size=26)
    stamp(ctx, "もう一度さわって成功！", lt, rt + 3.1, DGRN, 760)
    if lt >= l4 + 0.4:
        pill(ctx, "最初は相手なしで", 540, V.P(0.5, 0.96)[1] + 50, 28, PUR, alpha=clamp((lt - l4 - 0.4) / 0.3))
    pill(ctx, "メニュー①　選んだゲートへドリブル", 540, 345, 32, (0.12, 0.62, 0.32))
    title_card(ctx, lt, "03", "改善メニュー", "3つまとめて紹介", dur=1.6)


def m1_sfx(sh):
    rt = sh.L(3) + 0.1
    return [(rt, "whistle"), (rt + 3.1, "ding")]


# ================= メニュー② 曲がって、次のゲートへ =================
G1, GRED, GBLU = (0.5, 0.66), (0.26, 0.34), (0.74, 0.34)
CP = (0.09, 0.62)
K2 = (0.5, 0.93)


def m2_kid(lt, sh):
    r1, r2 = sh.L(2), sh.L(3) + 0.1
    if lt < r2:
        return kf(lt - r1, [(0, K2), (1.4, (0.50, 0.66)), (max(1.5, r2 - r1), (0.51, 0.60))])
    return kf(lt - r2, [(0, (0.51, 0.60)), (0.7, (0.60, 0.48)), (1.6, (0.72, 0.36)), (2.2, (0.76, 0.27))])


def shot_m2(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.56))
    draw_grass(ctx)
    bounds(ctx)
    gate(ctx, *G1, 0.16, YEL)
    gate(ctx, *GRED, 0.14, RED)
    gate(ctx, *GBLU, 0.14, BLU)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    r2 = l3 + 0.1
    f = lambda x: m2_kid(x, sh)
    k = f(lt)
    b = lead_ball(f, lt) if lt >= l2 else front(K2)
    show = lt >= l2 + 1.4
    if lt >= r2 and lt < r2 + 0.8:
        arrow(ctx, bez(front((0.51, 0.60)), (0.60, 0.52), GBLU), GRN, 9, dash=[20, 12], prog=eio((lt - r2) / 0.5))
    actors(ctx, [("P", k, dict(team="Y")), ("B", b, {})])
    coach(ctx, CP, ("青", BLU) if show else None)
    if l1 + 0.4 <= lt < l2 + 0.2:
        kk = clamp((lt - l1 - 0.4) / 0.3)
        pill(ctx, "最初のゲート", V.P(*G1)[0], V.P(*G1)[1] + 50, 26, DYEL, INK, alpha=kk)
        pill(ctx, "赤", V.P(*GRED)[0], V.P(*GRED)[1] - 60, 26, RED, alpha=kk)
        pill(ctx, "青", V.P(*GBLU)[0], V.P(*GBLU)[1] - 60, 26, BLU, alpha=kk)
    if r2 + 0.1 < lt < r2 + 1.2:
        callout(ctx, "ひとさわりで向きを変える", k, dy=-120, col=DGRN, size=26)
    stamp(ctx, "1点！", lt, r2 + 1.7, DGRN, 760)
    pill(ctx, "メニュー②　曲がって、次のゲートへ", 540, 345, 32, (0.12, 0.62, 0.32))


def m2_sfx(sh):
    return [(sh.L(2), "whistle"), (sh.L(2) + 1.4, "pop"), (sh.L(3) + 0.1, "kick"), (sh.L(3) + 1.8, "ding")]


# ================= メニュー③ 左右のゲートを狙う1対1 =================
G3L, G3R, GDEF = (0.30, 0.28), (0.70, 0.28), (0.50, 0.94)
A3, D3 = (0.50, 0.84), (0.50, 0.52)


def court3(ctx, w=0.14, gap=0.20):
    bounds(ctx, v0=0.14, v1=0.96)
    gate(ctx, 0.5 - gap, G3L[1], w, YEL)
    gate(ctx, 0.5 + gap, G3R[1], w, YEL)
    gate(ctx, *GDEF, 0.16, BLU)


def m3_pos(t, mode):
    if mode == "atk":
        f = lambda x: kf(x, [(0, A3), (1.0, (0.50, 0.70)), (1.6, (0.41, 0.58)), (2.4, (0.32, 0.38)), (3.0, (0.30, 0.20))])
        d = kf(t, [(0, D3), (0.9, (0.58, 0.54)), (1.8, (0.56, 0.52)), (3.0, (0.42, 0.36))])
        return f(t), d, lead_ball(f, t), dict(score=2.6)
    a = kf(t, [(0, A3), (1.1, (0.50, 0.64)), (1.4, (0.50, 0.62)), (3.0, (0.50, 0.86))])
    d = kf(t, [(0, D3), (1.2, (0.50, 0.57)), (2.6, (0.50, 0.92))])
    if t < 1.2:
        f = lambda x: kf(x, [(0, A3), (1.1, (0.50, 0.64))])
        b = lead_ball(f, min(t, 0.9))
        b = (b[0], kf(t, [(0, A3[1] - 0.03), (1.2, 0.58)]))
    else:
        b = back(d)
    return a, d, b, dict(steal=1.2, score=2.4)


def shot_m3(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.55))
    draw_grass(ctx)
    court3(ctx)
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    if lt < l2:
        actors(ctx, [("P", A3, dict(team="Y")), ("P", D3, dict(team="B")), ("B", front(A3), {})])
        if lt > l1 + 0.4:
            k = clamp((lt - l1 - 0.4) / 0.3)
            pill(ctx, "攻めのゲート×2", 540, V.P(0.5, 0.28)[1] - 60, 26, DYEL, INK, alpha=k)
            pill(ctx, "守りのゲート", 540, V.P(*GDEF)[1] + 46, 26, BLU, alpha=k)
    elif lt < l4:
        mode, rt = ("atk", l2) if lt < l3 else ("def", l3)
        t = lt - rt
        a, d, b, ev = m3_pos(t, mode)
        if mode == "atk" and 0.6 < t < 1.6:
            vision(ctx, a, d, 50, 0.3, ACC, 0.28)
        actors(ctx, [("P", a, dict(team="Y")), ("P", d, dict(team="B")), ("B", b, {})])
        if mode == "atk":
            if 0.8 < t < 1.8:
                callout(ctx, "寄ったのと逆へ", a, col=DGRN, size=26)
            stamp(ctx, "攻め1点！", lt, rt + ev["score"], DYEL, 760, l3)
        else:
            if 0.4 < t < 1.2:
                callout(ctx, "まっすぐ相手へ…", a, col=RED, size=26)
            stamp(ctx, "守り1点！", lt, rt + ev["score"], BLU, 760)
    else:
        a, d = (0.50, 0.70), (0.58, 0.54)
        ring_pulse(ctx, G3L, lt, GRN, 1.0, 0.08)
        arrow(ctx, bez(front(a), (0.40, 0.56), G3L), GRN, 10, dash=[20, 12], prog=eio((lt - l4 - 0.3) / 0.6))
        actors(ctx, [("P", a, dict(team="Y", glow=ACC)), ("P", d, dict(team="B")), ("B", front(a), {})])
        if lt > l4 + 0.5:
            callout(ctx, "相手と逆へ{ひとさわり}", a, dy=-110, col=DYEL, size=28)
    pill(ctx, "メニュー③　左右のゲートを狙う1対1", 540, 345, 32, (0.12, 0.62, 0.32))


def m3_sfx(sh):
    ra, rd = sh.L(2), sh.L(3)
    return [(ra, "whistle"), (ra + 1.0, "kick"), (ra + 2.6, "ding"), (rd, "whistle"), (rd + 1.2, "pop"), (rd + 2.4, "ding")]


# ================= ポイント・声かけ =================
def shot_points(ctx, lt, sh):
    V.__init__(ytop=820, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    bounds(ctx)
    gate(ctx, *GL, 0.14, YEL)
    gate(ctx, *GR, 0.14, YEL)
    l1, l2 = sh.L(1), sh.L(2)
    k, cp = (0.5, 0.80), (0.56, 0.94)
    if lt >= l1:
        vision(ctx, cp, (0.36, 0.48), 40, 0.5, (0.85, 0.6, 1.0), 0.28)
    if lt >= l2:
        arrow(ctx, bez(front(k), (0.42, 0.66), GL), GRN, 10, dash=[20, 12], prog=eio((lt - l2 - 0.3) / 0.6))
    actors(ctx, [("P", k, dict(team="Y", glow=ACC if lt >= l2 else None)), ("B", front(k), {})])
    coach(ctx, cp)
    cards = [(l1, "見る位置", ["子どもと{同じ角度}から", "ボールの{転がる先}を見る"], (0.85, 0.6, 1.0)),
             (l2, "見ること", ["{行きたい方向}はどこか", "{ひとさわり目}がそこへ転がったか"], YEL)]
    y = 330
    for t0, head, rows, col in cards:
        if lt < t0:
            continue
        a2 = clamp((lt - t0) / 0.3)
        panel(ctx, 50, y, 980, 200, 0.88 * a2, 26, border=col)
        pill(ctx, head, 80, y + 2, 30, shade(col, 0.75), INK, anchor="l", alpha=a2)
        for i, r in enumerate(rows):
            ry = y + 74 + i * 72
            if lt > t0 + 0.4 + i * 1.5:
                aa = clamp((lt - t0 - 0.4 - i * 1.5) / 0.25)
                ctx.arc(110, ry, 20, 0, 2 * math.pi); ctx.set_source_rgba(*col, aa); ctx.fill()
                text(ctx, "✓", 110, ry - 2, 28, INK, True, None, alpha=aa)
                text(ctx, r, 150, ry, 40, WHT, True, None, anchor="l", alpha=aa, maxw=860)
        y += 215
    title_card(ctx, lt, "04", "意識するポイント・声かけ", dur=0.8, col=PUR)


def shot_coach(ctx, lt, sh):
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    bounds(ctx)
    gate(ctx, *GL, 0.14, YEL)
    gate(ctx, *GR, 0.14, YEL)
    actors(ctx, [("P", (0.5, 0.80), dict(team="Y")), ("B", front((0.5, 0.80)), {})])
    dim(ctx, 0.45)
    pill(ctx, "声かけは「問いかけ」で", 540, 360, 40, PUR)
    qs = ["{どこへ}運びたかった？", "「左」　→　{いい判断}だね！", "最初に触ったあと、\nボールは{どっち}に行った？"]
    for i, q in enumerate(qs):
        t0 = sh.L(i + 1)
        if lt < t0:
            continue
        a = clamp((lt - t0) / 0.25)
        y = 480 + i * 290 + (1 - a) * 30
        x = 90 if i % 2 == 0 else 150
        rrect(ctx, x, y, 840, 220, 40)
        ctx.set_source_rgba(1, 1, 1, 0.97 * a); ctx.fill()
        ctx.new_path(); ctx.move_to(x + 60, y + 218); ctx.line_to(x + 110, y + 218); ctx.line_to(x + 50, y + 255); ctx.close_path()
        ctx.fill()
        pill(ctx, "コーチ", x + 30, y + 4, 26, PUR, anchor="l", alpha=a)
        text(ctx, q, x + 420, y + 120, 48, INK, True, None, alpha=a, hl=(0.85, 0.2, 0.25), maxw=780)


# ================= アレンジ =================
def shot_arrange(ctx, lt, sh):
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    w = 0.14 - 0.05 * eio((lt - l1 - 0.8) / 1.0) + 0.05 * eio((lt - l2 - 0.2) / 0.6)
    gap = 0.20 + 0.08 * eio((lt - l2 - 0.8) / 1.0)
    court3(ctx, w, gap)
    actors(ctx, [("P", (0.50, 0.84), dict(team="Y")), ("P", (0.50, 0.52), dict(team="B")), ("B", front((0.50, 0.84)), {})])
    pill(ctx, "攻めに負荷", 300, 370, 36, DYEL, INK, alpha=clamp((lt - l1) / 0.3))
    pill(ctx, "守りに負荷", 780, 370, 36, BLU, alpha=clamp((lt - l2) / 0.3))
    if lt >= l1 + 0.3:
        k = clamp((lt - l1 - 0.3) / 0.25)
        panel(ctx, 50, 430, 500, 130, 0.88 * k, 22, border=YEL)
        text(ctx, "ねらうゲートを\n{少しせまく}", 300, 495, 36, WHT, True, None, alpha=k, hl=YEL, maxw=460)
    if lt >= l2 + 0.3:
        k = clamp((lt - l2 - 0.3) / 0.25)
        panel(ctx, 590, 430, 440, 130, 0.88 * k, 22, border=(0.5, 0.7, 1))
        text(ctx, "左右のゲートの\n{間を広く}", 810, 495, 36, WHT, True, None, alpha=k, hl=(0.55, 0.8, 1.0), maxw=410)
    if lt >= l3:
        pill(ctx, "変える条件は{1つ}だけ", 540, 640, 40, PUR, alpha=clamp((lt - l3) / 0.3))
    title_card(ctx, lt, "05", "アレンジ方法", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= 改善後 =================
def shot_after(ctx, lt, sh):
    match_base(ctx)
    tp, tr = 0.4, 1.2
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    td = l2 + 0.1
    tc = l3 + 0.2
    LEFT = (0.57, 0.555)
    y7 = kf(lt, [(0, Y7_0), (td, Y7_0), (tc, (0.585, 0.585)), (tc + 1.6, (0.46, 0.44))])
    b4 = kf(lt, [(0, B4), (td + 0.4, B4), (tc + 0.6, (0.64, 0.50)), (tc + 1.6, (0.58, 0.44))])
    if lt < tp:
        b = front(Y6)
    elif lt < tr:
        b = kick(lt, tp, tr, front(Y6), front(Y7_0))
    elif lt < td:
        b = front(Y7_0)
    elif lt < tc:
        b = kf(lt, [(td, front(Y7_0)), (td + 0.7, LEFT)], ease=eout)
    else:
        b = lead_ball(lambda x: kf(x, [(tc, (0.585, 0.585)), (tc + 1.6, (0.46, 0.44))]), lt)
    if l1 + 0.4 < lt < td + 0.4:
        ring_pulse(ctx, SPACE, lt, GRN, 1.0, 0.07)
        vision(ctx, Y7_0, SPACE, 40, 0.3, ACC, 0.3)
    if td < lt < td + 0.9:
        arrow(ctx, bez(front(Y7_0), (0.62, 0.59), LEFT), GRN, 10, prog=eio((lt - td) / 0.5))
    actors(ctx, others() + [("P", y7, dict(team="Y", num="7", glow=ACC if lt > l1 else None)),
                            ("P", b4, dict(team="B", num="4")), ("B", b, {})])
    if l1 + 0.6 < lt < td:
        callout(ctx, "行きたいのは左前", SPACE, dy=-90, col=DGRN, size=30)
    if td + 0.4 < lt < tc:
        callout(ctx, "ひとさわり目で左前へ", LEFT, dy=-110, col=DGRN, size=30)
    stamp(ctx, "ねらった所に置けた！", lt, tc + 0.1, DGRN, 1150)
    title_card(ctx, lt, "06", "改善後のイメージ", dur=0.7, col=(0.1, 0.6, 0.3))


# ================= まとめ =================
def shot_summary(ctx, lt, sh):
    match_base(ctx)
    actors(ctx, others() + [("P", Y7_0, dict(team="Y", num="7")), ("P", B4, dict(team="B", num="4")), ("B", front(Y7_0), {})])
    dim(ctx, 0.62)
    cards = [(sh.L(1), "行きたい場所", "{どこへ}\n行きたかったか", YEL),
             (sh.L(2), "ひとさわり目", "ひとさわり目が\n{そこへ}向かったか", (0.55, 0.8, 1.0))]
    for i, (t0, head, body, col) in enumerate(cards):
        if lt < t0:
            continue
        a = clamp((lt - t0) / 0.3)
        y = 440 + i * 360 + (1 - a) * 40
        panel(ctx, 60, y, 960, 300, 0.92 * a, 34, border=col)
        pill(ctx, head, 540, y, 36, shade(col, 0.8), INK, alpha=a)
        text(ctx, body, 540, y + 165, 56, WHT, True, None, alpha=a, maxw=880)
    if lt > sh.L(3):
        pill(ctx, "練習と試合で、見てあげてください", 540, 1200, 38, (0.12, 0.62, 0.32), alpha=clamp((lt - sh.L(3)) / 0.3))
    title_card(ctx, lt, "07", "まとめ", dur=0.6, col=(0.12, 0.62, 0.32))


# ================= 台本 =================
def shots():
    S = []
    S.append(Shot("失敗例", [
        ("試合でよくある、この場面。", "試合でよくある場面"),
        ("右サイドでボールを受けて、空いている左前へ、行こうとします。", "空いている{左前}へ行きたい", 0.2, 3.4),
        ("ところが、ボールはまっすぐ転がり、正面の相手に取られてしまいました。", "ボールは{まっすぐ}…取られた"),
    ], shot_fail, lead=0.8, tail=0.8))
    S.append(Shot("なぜ起きた？", [
        ("なぜ取られたのか。止めて見てみましょう。", "止めて見てみよう", 0.5),
        ("行きたかったのは、空いている左前。", "行きたいのは{左前}", 0.5),
        ("でも、ボールが転がったのは、まっすぐ前でした。", "ボールは{まっすぐ前}", 0.5),
        ("体の向きは変わったのに、ボールを押した方向が、前のままだったんです。", "押した方向が{前のまま}", 0.6),
        ("コーチが見るのは、この、ひとさわりです。", "見るのは{ひとさわり}", 0.5, 2.8),
    ], shot_why, lead=0.9, sfx=[(0.15, "freeze")]))
    S.append(Shot("改善メニュー", [
        ("これを改善するメニューを、三つ紹介します。", "改善メニューを{3つ}紹介"),
        ("一つ目は、選んだゲートへドリブル。正面の左右に、ゲートを置きます。", "正面の{左右にゲート}"),
        ("左か右かを、先に言ってからスタート。", "{先に言って}からスタート", 0.3),
        ("選んだゲートを通って、その先で、もう一度自分で触れたら成功です。", "通って{もう一度さわる}で成功", 0.3, 3.6),
        ("最初は相手なしで、ねらった方向に、ボールが転がるかを確かめます。", "ねらった方向に{転がるか}", 0.3),
    ], shot_m1, lead=1.9))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("二つ目は、曲がって次のゲートへ。最初のゲートの斜め先に、色のちがうゲートを、二つ置きます。", "斜め先に{色ちがいのゲート}", 0.3),
        ("最初のゲートを通ったら、コーチが色を出します。", "コーチが{色}を出す", 0.3, 3.0),
        ("方向を変えるひとさわりで、その色のゲートへ。通れたら一点です。", "ひとさわりで{向きを変える}", 0.3, 3.0),
    ], shot_m2, lead=0.2))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("三つ目は、左右のゲートをねらう、いったいいち。攻めの前にゲートを二つ、うしろに守りのゲートを一つ置きます。", "攻めのゲート2つ・守りのゲート1つ", 0.3),
        ("攻めは、左右どちらかのゲートを、ボールと一緒に通れば一点。", "ゲートを通って{攻め1点}", 0.3, 3.4),
        ("守りは、奪って、うしろのゲートを通れば一点です。", "奪って通れば{守り1点}", 0.3, 3.2),
        ("相手が寄ったのと逆へ、ひとさわり目を運べるかが、ポイントです。", "{相手と逆}へひとさわり", 0.3, 3.0),
    ], shot_m3, lead=0.2))
    S.append(Shot("ポイント・声かけ", [
        ("練習中に、意識するポイントです。", ""),
        ("コーチは、子どもと同じ角度から、ボールの転がる先を見ます。", "", 0.5, 3.8),
        ("見るのは、行きたい方向と、ひとさわり目で転がった方向が、そろっているかです。", "", 0.5, 3.8),
    ], shot_points, lead=0.9))
    S.append(Shot("ポイント・声かけ", [
        ("声かけは、答えを教えるより、問いかけで。", ""),
        ("どこへ運びたかった？", "", 1.0),
        ("左、と答えたら、まずは、いい判断だね、と認めます。", "", 0.8),
        ("そのうえで、最初に触ったあと、ボールはどっちに行った？", "", 1.0),
    ], shot_coach, lead=0.3))
    S.append(Shot("アレンジ", [
        ("慣れてきたら、アレンジで負荷を変えましょう。", "慣れてきたら{負荷}を変える"),
        ("攻めに負荷をかけるなら、ねらうゲートを、少しせまく。", "", 0.4, 3.0),
        ("守りに負荷をかけるなら、左右のゲートの間を、広げます。", "", 0.4, 3.0),
        ("一度に変える条件は、一つだけにしましょう。", "", 0.4),
    ], shot_arrange, lead=0.8))
    S.append(Shot("改善後", [
        ("練習を重ねると、試合ではこう変わります。", "試合ではこう変わる"),
        ("同じ場面。行きたいのは、空いている左前。", "行きたいのは{左前}", 0.2),
        ("ひとさわり目で、ボールが左前へ転がり、", "ひとさわり目で{左前へ}", 0.2, 1.8),
        ("次の一歩で、自分が先に触れます。", "次の一歩で{先に触る}", 0.4, 2.8),
    ], shot_after, lead=0.8))
    S.append(Shot("まとめ", [
        ("まとめです。", ""),
        ("どこへ、行きたかったか。", "", 0.5),
        ("ひとさわり目が、そこへ向かったか。", "", 0.5),
        ("この二つを、練習と試合で、見てあげてください。", "", 0.4, 3.0),
    ], shot_summary, lead=0.7, tail=1.0))
    return S


SFX = {shot_m1: m1_sfx, shot_m2: m2_sfx, shot_m3: m3_sfx}
WHOOSH = (shot_fail, shot_why, shot_m1, shot_points, shot_arrange, shot_after, shot_summary)

if __name__ == "__main__":
    out = sys.argv[1]
    mv = Movie(TITLE, SECTIONS, shots(), out)
    mv.build()
    for s in mv.shots:
        if s.drawf in SFX:
            s.sfx = SFX[s.drawf](s)
        elif s.drawf is shot_fail:
            s.sfx = [(0.2, "whistle"), (0.4, "kick"), (s.L(2) + 0.1, "kick"), (s.L(2) + 0.9, "miss")]
        elif s.drawf is shot_after:
            s.sfx = [(0.4, "kick"), (s.L(2) + 0.1, "kick"), (s.L(3) + 0.3, "ding")]
        if s.drawf in WHOOSH:
            s.sfx = s.sfx + [(0.0, "whoosh")]
    if "--length" in sys.argv:
        print(round(mv.total, 2)); sys.exit()
    if "--preview" in sys.argv:
        mv.build()
        ts = []
        for s in mv.shots:
            ts += [s.start + s.T * k for k in (0.2, 0.45, 0.7, 0.92)]
        print(mv.render(preview=ts))
    else:
        print(mv.render(), round(mv.total, 1))
