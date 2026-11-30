"""サッカーラボ：ボールを持った味方に近づきすぎる（v001・ショート＝3分以内）
失敗例・原因：マスター指定（ボールを持っていない時に、ボールを持っている選手に近づいてしまう／ボールばかり見ている）。
メニュー・声かけ・アレンジ：Claude の提案。
使い方：VOICE_DIR=voice python movie_near.py 出力名 [--preview|--length]
"""
import sys
from eng import *
from movie_defend import front, back, actors, stamp, dim, freeze_fx, gate, DGRN, DYEL
from movie_odango import ring_pulse
from movie_dribble import coach, PUR
from movie_aim import lead_ball, bounds, say

SECTIONS = ["失敗例", "なぜ起きた？", "改善メニュー", "ポイント・声かけ", "アレンジ", "改善後", "まとめ"]
TITLE = "{ボールを持った味方}に近づきすぎる…原因と改善メニュー"
MGRN = (0.12, 0.62, 0.32)

# ================= 試合シーン（黄は上を攻める） =================
Y7 = (0.72, 0.60)          # ボールを持つ子
Y9_0, Y9_1 = (0.40, 0.46), (0.63, 0.55)
B5_0, B5_1 = (0.42, 0.40), (0.62, 0.49)
B4_0, B4_1 = (0.74, 0.46), (0.73, 0.54)
SPACE = (0.36, 0.44)
Y8, Y6, B3, B2, GK = (0.20, 0.70), (0.48, 0.86), (0.28, 0.30), (0.62, 0.26), (0.5, 0.05)


def match_base(ctx, cam=(1.2, (0.55, 0.56))):
    V.set_cam(cam[0], cam[1])
    draw_grass(ctx)
    match_lines(ctx)


def others():
    return [("P", Y8, dict(team="Y", num="8")), ("P", Y6, dict(team="Y", num="6")),
            ("P", B3, dict(team="B", num="3")), ("P", B2, dict(team="B", num="2")), ("P", GK, dict(team="B", num="1"))]


def shot_fail(ctx, lt, sh):
    match_base(ctx)
    l1, l2 = sh.L(1), sh.L(2)
    y9 = kf(lt, [(l1, Y9_0), (l1 + 2.2, Y9_1)])
    b5 = kf(lt, [(l1 + 0.3, B5_0), (l1 + 2.4, B5_1)])
    td = l2 + 1.4                      # 取られる
    b4 = kf(lt, [(l2, B4_0), (td, B4_1), (td + 1.6, (0.70, 0.36))])
    if lt < td:
        b = front(Y7, (-0.01, -0.025))
    else:
        b = lead_ball(lambda x: kf(x, [(td, B4_1), (td + 1.6, (0.70, 0.36))]), lt)
    if l1 + 0.4 < lt < l2 + 0.6:
        arrow(ctx, straight(Y9_0, Y9_1), RED, 8, prog=eio((lt - l1 - 0.4) / 0.8), dash=[16, 12], alpha=0.8)
    if l2 < lt:
        vision(ctx, y9, Y7, 24, 0.20, RED, 0.25)
    actors(ctx, others() + [("P", Y7, dict(team="Y", num="7", glow=RED if lt > td else None)),
                            ("P", y9, dict(team="Y", num="9")),
                            ("P", b5, dict(team="B", num="5")), ("P", b4, dict(team="B", num="4")), ("B", b, {})])
    if l1 + 1.0 < lt < l2:
        callout(ctx, "ボールに近づく", y9, dy=-110, col=RED, size=28)
    if l2 + 0.2 < lt < td:
        callout(ctx, "出せない…", Y7, dy=-110, col=RED, size=28)
    stamp(ctx, "取られた！", lt, td + 0.1, RED, 700)
    title_card(ctx, lt, "01", "試合中の失敗例", dur=0.7, col=(0.75, 0.18, 0.2))


def shot_why(ctx, lt, sh):
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    z = kf(lt, [(0.2, 1.2), (1.0, 1.32)])
    match_base(ctx, (z, (0.55, 0.52)))
    y9 = Y9_1 if lt < l3 else kf(lt, [(l3 + 0.3, Y9_1), (l3 + 1.6, Y9_1)])
    if l1 <= lt < l2:
        vision(ctx, y9, Y7, 22, 0.20, RED, 0.35)
    if l2 <= lt < l3:
        arrow(ctx, straight(B5_0, B5_1), BLU, 9, prog=eio((lt - l2 - 0.2) / 0.6), dash=[16, 12])
        ground_ring(ctx, (0.68, 0.54), 0.10, RED, 0.9, fill=0.15, dash=[12, 8], t=lt)
    if lt >= l3:
        ring_pulse(ctx, SPACE, lt, GRN, r=0.08)
        arrow(ctx, bez(front(Y9_1, (-0.01, 0)), (0.50, 0.44), front(SPACE, (0.02, 0.01))), GRN, 9, dash=[20, 12],
              prog=eio((lt - l3 - 0.5) / 0.7))
    if lt >= l4:
        vision(ctx, Y9_1, SPACE, 60, 0.26, GRN, 0.22)
    actors(ctx, others() + [("P", Y7, dict(team="Y", num="7")), ("P", y9, dict(team="Y", num="9", glow=ACC if lt >= l1 else None)),
                            ("P", B5_1, dict(team="B", num="5")), ("P", B4_1, dict(team="B", num="4")),
                            ("B", front(Y7, (-0.01, -0.025)), {})])
    if l1 + 0.5 <= lt < l2:
        callout(ctx, "見ていたのはボールだけ", y9, dy=-110, col=RED, size=28)
    if l2 + 0.8 <= lt < l3:
        callout(ctx, "相手も連れてきた", B5_1, dy=-110, col=BLU, size=28)
    if l3 + 0.6 <= lt:
        callout(ctx, "空いていたスペース", SPACE, dy=-90, col=DGRN, size=28)
    if lt >= l4 + 0.3:
        pill(ctx, "ボール以外も見て、{離れる}", 540, 1250, 40, PUR)
    freeze_fx(ctx, lt, 0.15)
    title_card(ctx, lt, "02", "なぜ起きた？", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= メニュー① 色を言ってから受ける三角パス =================
TA, TB, TC = (0.30, 0.76), (0.70, 0.76), (0.50, 0.38)
CP1 = (0.08, 0.52)


def tri(ctx):
    for p in (TA, TB, TC):
        cone(ctx, p[0], p[1] + 0.03)


def m1_cycle(ctx, lt, t0, frm, to, colname, col, items):
    """t0: コーチが色を出す。to の子が見て言う → パスを受ける"""
    t = lt - t0
    look = 0 <= t < 1.1
    if look:
        vision(ctx, to, CP1, 30, 0.30, ACC, 0.30)
    if t < 1.0:
        b = front(frm, (0, -0.02))
    elif t < 1.8:
        b = kf(t, [(1.0, front(frm, (0, -0.02))), (1.8, front(to, (0, -0.02)))], ease=eout)
    else:
        b = front(to, (0, -0.02))
    return b, (t > 0.7), t


def shot_m1(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.58))
    draw_grass(ctx)
    tri(ctx)
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    b = front(TB, (0, -0.02))
    sign, said, ok = None, None, None
    if l2 <= lt < l3:
        b, s, t = m1_cycle(ctx, lt, l2 + 0.2, TB, TA, "赤", RED, None)
        sign = ("赤", RED) if t > -0.1 else None
        said = ("赤！", TA) if s else None
        ok = (l2 + 0.2 + 2.0)
    elif lt >= l3:
        b0, s, t = m1_cycle(ctx, lt, l3 + 0.2, TA, TC, "青", BLU, None)
        b = b0
        sign = ("青", BLU)
        said = ("青！", TC) if s else None
        ok = (l3 + 0.2 + 2.0)
    actors(ctx, [("P", TA, dict(team="Y", glow=ACC if l2 <= lt < l3 else None)), ("P", TB, dict(team="Y")),
                 ("P", TC, dict(team="Y", glow=ACC if lt >= l3 else None)), ("B", b, {})])
    coach(ctx, CP1, sign)
    if said:
        say(ctx, said[0], said[1], RED if said[0] == "赤！" else BLU)
    if l1 + 0.6 <= lt < l2:
        k = clamp((lt - l1 - 0.6) / 0.3)
        pill(ctx, "三角形", 540, V.P(0.5, 0.62)[1], 28, DYEL, INK, alpha=k)
        callout(ctx, "コーチが色を出す", CP1, dy=-150, col=PUR, size=26, alpha=k)
    if l2 <= lt < l3:
        stamp(ctx, "言えたら1点！", lt, l2 + 2.2, DGRN, 1300, l3)
    if lt >= l4:
        pill(ctx, "待つ間も{ボール以外}を見る", 540, 1300, 36, PUR, alpha=clamp((lt - l4) / 0.3))
    pill(ctx, "メニュー①　色を言ってから受ける三角パス", 540, 345, 30, MGRN)
    title_card(ctx, lt, "03", "改善メニュー", "3つまとめて紹介", dur=1.6)


def m1_sfx(sh):
    return [(sh.L(2) + 1.2, "kick"), (sh.L(2) + 2.2, "ding"), (sh.L(3) + 1.2, "kick")]


# ================= メニュー② 角に立つ3対1 =================
TL, TR, BL, BR = (0.28, 0.36), (0.72, 0.36), (0.28, 0.80), (0.72, 0.80)


def square(ctx, s=1.0, alpha=1.0):
    c = (0.5, 0.58)
    pts = [(c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s) for p in (TL, TR, BR, BL)]
    for p in pts:
        cone(ctx, p[0], p[1], alpha=alpha)
    gline(ctx, pts + [pts[0]], WHT, 4, 0.45 * alpha, [12, 12])


def m2_state(lt, sh):
    l2, l3 = sh.L(2), sh.L(3)
    if lt < l3:      # いい例：BL→BR へパス、TL の子は TR へ移動
        t = lt - l2
        a1, a3 = BL, BR
        a2 = kf(t, [(0.8, TL), (2.0, TR)]) if t > 0 else TL
        d = kf(t, [(0, (0.50, 0.60)), (1.2, (0.60, 0.66)), (2.2, (0.62, 0.60))]) if t > 0 else (0.50, 0.60)
        if t < 0.4:
            b = front(BL, (0.01, -0.02))
        elif t < 1.2:
            b = kf(t, [(0.4, front(BL, (0.01, -0.02))), (1.2, front(BR, (-0.01, -0.02)))], ease=eout)
        else:
            b = front(BR, (-0.01, -0.02))
        return a1, a2, a3, d, b, t
    if lt >= sh.L(4):
        return BL, TR, BR, (0.58, 0.62), front(BR, (-0.01, -0.02)), 0
    # 悪い例：TL のまま（ななめ）→ 真ん中を通るパスを奪われ、外へ
    t = lt - l3
    a1, a2, a3 = BL, TL, BR
    d = kf(t, [(0, (0.58, 0.62)), (1.0, (0.55, 0.60)), (1.3, (0.52, 0.58)), (2.8, (0.93, 0.60))])
    if t < 0.6:
        b = front(BR, (-0.01, -0.02))
    elif t < 1.3:
        b = kf(t, [(0.6, front(BR, (-0.01, -0.02))), (1.3, (0.52, 0.56))])
    else:
        b = lead_ball(lambda x: kf(x, [(1.3, (0.52, 0.58)), (2.8, (0.93, 0.60))]), lt - l3)
    return a1, a2, a3, d, b, t


def shot_m2(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.58))
    draw_grass(ctx)
    square(ctx)
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    a1, a2, a3, d, b, t = m2_state(lt, sh)
    if l2 <= lt < l3 and t > 0.6:
        arrow(ctx, straight(front(TL, (0.03, 0)), front(TR, (-0.04, 0))), GRN, 9, prog=eio((t - 0.6) / 0.8), dash=[18, 12])
    if l4 <= lt:
        for p in (BL, TR):
            ring_pulse(ctx, p, lt, GRN, r=0.06)
    actors(ctx, [("P", a1, dict(team="Y")), ("P", a2, dict(team="Y", glow=ACC if l2 + 0.8 <= lt < l3 or lt >= l4 else (RED if l3 <= lt < l4 else None))),
                 ("P", a3, dict(team="Y")), ("P", d, dict(team="B")), ("B", b, {})])
    if l1 + 0.6 <= lt < l2:
        k = clamp((lt - l1 - 0.6) / 0.3)
        pill(ctx, "空いている角", V.P(*BR)[0], V.P(*BR)[1] + 50, 24, (0.3, 0.35, 0.42), alpha=k)
    if l2 + 1.0 <= lt < l3:
        callout(ctx, "となりの角へ", a2, dy=-110, col=DGRN, size=26)
        stamp(ctx, "5本つないで1点", lt, l2 + 2.4, DYEL, 1340, l3)
    if l3 + 0.4 <= lt < l4:
        callout(ctx, "ななめのまま…", a2, dy=-110, col=RED, size=26)
        stamp(ctx, "守り 1点！", lt, l3 + 2.9, BLU, 1340, l4)
    if l4 + 0.3 <= lt:
        pill(ctx, "ボールの{両どなり}の角へ", 540, 1340, 36, PUR, alpha=clamp((lt - l4 - 0.3) / 0.3))
    pill(ctx, "メニュー②　角に立つ3対1", 540, 345, 32, MGRN)


def m2_sfx(sh):
    a, b = sh.L(2), sh.L(3)
    return [(a + 0.4, "kick"), (a + 2.4, "ding"), (b + 0.6, "kick"), (b + 1.3, "pop"), (b + 2.9, "ding")]


# ================= メニュー③ 同じレーンに入らない3対2 =================
LU = (0.373, 0.627)


def court3(ctx):
    bounds(ctx, v0=0.16, v1=0.94)
    for u in LU:
        gline(ctx, wline((u, 0.16), (u, 0.94)), WHT, 5, 0.55, [16, 12])
    gline(ctx, wline((0.12, 0.16), (0.88, 0.16)), YEL, 9, 0.9)
    gline(ctx, wline((0.12, 0.94), (0.88, 0.94)), BLU, 9, 0.9)


def m3_state(lt, sh):
    l2 = sh.L(2)
    t = max(0.0, lt - l2)
    a1 = kf(t, [(0, (0.50, 0.82)), (1.0, (0.50, 0.66))])
    a2 = kf(t, [(0, (0.24, 0.74)), (1.6, (0.24, 0.56))])
    a3 = kf(t, [(0, (0.76, 0.76)), (1.2, (0.77, 0.62)), (2.6, (0.78, 0.40)), (3.6, (0.78, 0.13))])
    d1 = kf(t, [(0, (0.48, 0.50)), (1.0, (0.50, 0.58)), (2.2, (0.60, 0.56))])
    d2 = kf(t, [(0, (0.62, 0.40)), (1.4, (0.60, 0.44)), (2.6, (0.70, 0.40))])
    if t < 1.0:
        b = lead_ball(lambda x: kf(x, [(0, (0.50, 0.82)), (1.0, (0.50, 0.66))]), t)
    elif t < 1.6:
        b = kf(t, [(1.0, front((0.50, 0.66))), (1.6, front((0.77, 0.62)))], ease=eout)
    else:
        b = lead_ball(lambda x: kf(x, [(1.6, (0.77, 0.62)), (2.6, (0.78, 0.40)), (3.6, (0.78, 0.13))]), t)
    return a1, a2, a3, d1, d2, b, t


def shot_m3(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.55))
    draw_grass(ctx)
    court3(ctx)
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    a1, a2, a3, d1, d2, b, t = m3_state(lt, sh)
    if l1 + 0.6 <= lt < l2:
        k = clamp((lt - l1 - 0.6) / 0.3)
        for i, u in enumerate((0.25, 0.5, 0.75)):
            pill(ctx, "レーン" + "ABC"[i], V.P(u, 0.90)[0], V.P(u, 0.90)[1], 24, (0.3, 0.35, 0.42), alpha=k)
    if l3 <= lt:
        arrow(ctx, bez(front((0.60, 0.56)), (0.56, 0.78), (0.52, 0.95)), BLU, 9, dash=[18, 12], prog=eio((lt - l3 - 0.3) / 0.8))
    actors(ctx, [("P", a1, dict(team="Y")), ("P", a2, dict(team="Y", glow=ACC if l4 <= lt else None)),
                 ("P", a3, dict(team="Y", glow=ACC if l4 <= lt else None)),
                 ("P", d1, dict(team="B")), ("P", d2, dict(team="B")), ("B", b, {})])
    if l2 + 0.2 <= lt < l3:
        k = clamp((lt - l2 - 0.2) / 0.3)
        pill(ctx, "攻め：ドリブルで越えたら1点", 540, V.P(0.5, 0.16)[1] - 50, 26, DYEL, INK, alpha=k)
    stamp(ctx, "攻め 1点！", lt, l2 + 3.6, DYEL, 1340, l3)
    if l3 + 0.2 <= lt:
        k = clamp((lt - l3 - 0.2) / 0.3)
        pill(ctx, "守り：奪って越えたら1点", 540, V.P(0.5, 0.94)[1] + 46, 26, BLU, alpha=k)
    if l4 + 0.3 <= lt:
        callout(ctx, "味方と離れる", a2, dy=-100, col=DGRN, size=26)
    pill(ctx, "メニュー③　同じレーンに入らない3対2", 540, 345, 30, MGRN)


def m3_sfx(sh):
    a = sh.L(2)
    return [(a + 1.0, "kick"), (a + 3.6, "ding")]


# ================= ポイント・声かけ =================
def shot_points(ctx, lt, sh):
    V.__init__(ytop=820, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    square(ctx)
    l1, l2 = sh.L(1), sh.L(2)
    if lt >= l1:
        vision(ctx, TR, (0.95, 0.40), 50, 0.25, ACC, 0.25)
    if lt >= l2:
        for p in (BL, TR):
            ring_pulse(ctx, p, lt, GRN, r=0.06)
    actors(ctx, [("P", BL, dict(team="Y")), ("P", TR, dict(team="Y", glow=ACC if lt >= l1 else None)), ("P", BR, dict(team="Y")),
                 ("P", (0.60, 0.62), dict(team="B")), ("B", front(BR, (-0.01, -0.02)), {})])
    cards = [(l1, "見る", ["ボールを待つ間、{ボール以外}も見ているか"], YEL),
             (l2, "位置", ["味方と{離れて}いるか", "{パスコース}を作れているか"], (0.55, 0.8, 1.0))]
    y = 330
    for t0, head, rows, col in cards:
        if lt < t0:
            continue
        a2 = clamp((lt - t0) / 0.3)
        hgt = 60 + 72 * len(rows)
        panel(ctx, 50, y, 980, hgt, 0.88 * a2, 26, border=col)
        pill(ctx, head, 80, y + 2, 30, shade(col, 0.75), INK, anchor="l", alpha=a2)
        for i, r in enumerate(rows):
            ry = y + 74 + i * 72
            if lt > t0 + 0.4 + i * 1.4:
                aa = clamp((lt - t0 - 0.4 - i * 1.4) / 0.25)
                ctx.arc(110, ry, 20, 0, 2 * math.pi); ctx.set_source_rgba(*col, aa); ctx.fill()
                text(ctx, "✓", 110, ry - 2, 28, INK, True, None, alpha=aa)
                text(ctx, r, 150, ry, 40, WHT, True, None, anchor="l", alpha=aa, maxw=860)
        y += hgt + 15
    title_card(ctx, lt, "04", "意識するポイント・声かけ", dur=0.8, col=PUR)


def shot_coach(ctx, lt, sh):
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    square(ctx)
    actors(ctx, [("P", BL, dict(team="Y")), ("P", TL, dict(team="Y")), ("P", BR, dict(team="Y")),
                 ("P", (0.55, 0.62), dict(team="B")), ("B", front(BR, (-0.01, -0.02)), {})])
    dim(ctx, 0.45)
    pill(ctx, "声かけは「問いかけ」で", 540, 360, 40, PUR)
    qs = ["ボールのほかに、\n{何が}見えた？", "そこにいたら、\n{パスはもらえる}？", "どこにいたら、\n{相手が困る}かな？"]
    for i, q in enumerate(qs):
        t0 = sh.L(i + 1)
        if lt < t0:
            continue
        a = clamp((lt - t0) / 0.25)
        y = 470 + i * 290 + (1 - a) * 30
        x = 90 if i % 2 == 0 else 150
        rrect(ctx, x, y, 840, 220, 40)
        ctx.set_source_rgba(1, 1, 1, 0.97 * a); ctx.fill()
        ctx.new_path(); ctx.move_to(x + 60, y + 218); ctx.line_to(x + 110, y + 218); ctx.line_to(x + 50, y + 255); ctx.close_path()
        ctx.fill()
        text(ctx, q, x + 420, y + 110, 48, INK, True, None, alpha=a, hl=(0.85, 0.2, 0.25), maxw=780)


# ================= アレンジ =================
def shot_arrange(ctx, lt, sh):
    l1, l2 = sh.L(1), sh.L(2)
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    s = 1.0 - 0.25 * eio((lt - l1 - 0.8) / 1.0) + 0.45 * eio((lt - l2 - 0.8) / 1.0)
    square(ctx, s)
    c = (0.5, 0.58)
    sc = lambda p: (c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s)
    actors(ctx, [("P", sc(BL), dict(team="Y")), ("P", sc(TR), dict(team="Y")), ("P", sc(BR), dict(team="Y")),
                 ("P", (0.56, 0.62), dict(team="B")), ("B", front(sc(BR), (-0.01, -0.02)), {})])
    pill(ctx, "負荷を上げる", 300, 370, 36, DYEL, INK, alpha=clamp((lt - l1) / 0.3))
    pill(ctx, "負荷を下げる", 780, 370, 36, BLU, alpha=clamp((lt - l2) / 0.3))
    if lt >= l1 + 0.3:
        k = clamp((lt - l1 - 0.3) / 0.25)
        panel(ctx, 50, 430, 500, 130, 0.88 * k, 22, border=YEL)
        text(ctx, "四角を{せまく}", 300, 495, 38, WHT, True, None, alpha=k, hl=YEL, maxw=460)
    if lt >= l2 + 0.3:
        k = clamp((lt - l2 - 0.3) / 0.25)
        panel(ctx, 590, 430, 440, 130, 0.88 * k, 22, border=(0.5, 0.7, 1))
        text(ctx, "四角を{広く}して\n考える時間を作る", 810, 495, 34, WHT, True, None, alpha=k, hl=(0.55, 0.8, 1.0), maxw=410)
    if lt >= sh.L(3):
        pill(ctx, "変える条件は{1つだけ}", 540, 640, 34, PUR, alpha=clamp((lt - sh.L(3)) / 0.3))
    title_card(ctx, lt, "05", "アレンジ方法", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= 改善後 =================
def shot_after(ctx, lt, sh):
    match_base(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    y9 = kf(lt, [(l1, Y9_0), (l1 + 0.6, (0.40, 0.47)), (l2 + 0.2, (0.40, 0.47)), (l2 + 1.6, SPACE)])
    b5 = kf(lt, [(l2 + 0.4, B5_0), (l2 + 2.0, (0.44, 0.38))])
    tp = l3 + 0.3
    b4 = kf(lt, [(l1, B4_0), (l3, (0.73, 0.52))])
    if lt < tp:
        b = front(Y7, (-0.01, -0.025))
    elif lt < tp + 1.0:
        b = kf(lt, [(tp, front(Y7, (-0.01, -0.025))), (tp + 1.0, front(SPACE, (0.02, 0.0)))], ease=eout)
    else:
        b = front(SPACE, (0.02, -0.01))
    if l1 + 0.3 < lt < l2 + 1.6:
        vision(ctx, (0.40, 0.47), SPACE, 50, 0.20, GRN, 0.25)
    if l2 < lt < l3 + 0.4:
        arrow(ctx, straight(front((0.40, 0.47), (-0.01, 0)), front(SPACE, (0.0, 0.02))), GRN, 9, prog=eio((lt - l2) / 0.6), dash=[16, 12])
    if l3 < lt < tp + 1.2:
        arrow(ctx, bez(front(Y7, (-0.02, -0.01)), (0.55, 0.50), front(SPACE, (0.03, 0.02))), ACC, 8, prog=eio((lt - l3) / 0.5))
    actors(ctx, others() + [("P", Y7, dict(team="Y", num="7")), ("P", y9, dict(team="Y", num="9", glow=ACC if lt > l2 else None)),
                            ("P", b5, dict(team="B", num="5")), ("P", b4, dict(team="B", num="4")), ("B", b, {})])
    if l1 + 0.5 < lt < l2:
        callout(ctx, "ボール以外も見る", (0.40, 0.47), dy=-110, col=DGRN, size=28)
    if l2 + 0.6 < lt < l3:
        callout(ctx, "空いた場所へ離れる", y9, dy=-110, col=DGRN, size=28)
    stamp(ctx, "パスがつながった！", lt, tp + 1.0, DGRN, 700)
    title_card(ctx, lt, "06", "改善後のイメージ", dur=0.7, col=(0.1, 0.6, 0.3))


# ================= まとめ =================
def shot_summary(ctx, lt, sh):
    match_base(ctx)
    actors(ctx, others() + [("P", Y7, dict(team="Y", num="7")), ("P", SPACE, dict(team="Y", num="9")),
                            ("P", (0.44, 0.38), dict(team="B", num="5")), ("P", (0.73, 0.52), dict(team="B", num="4")),
                            ("B", front(Y7, (-0.01, -0.025)), {})])
    dim(ctx, 0.62)
    cards = [(sh.L(1), "見る", "ボール以外も\n{見えていた}か", YEL),
             (sh.L(2), "離れる", "味方から離れて\n{パスコース}を作れたか", (0.55, 0.8, 1.0))]
    for i, (t0, head, body, col) in enumerate(cards):
        if lt < t0:
            continue
        a = clamp((lt - t0) / 0.3)
        y = 440 + i * 360 + (1 - a) * 40
        panel(ctx, 60, y, 960, 300, 0.92 * a, 34, border=col)
        pill(ctx, head, 540, y, 36, shade(col, 0.8), INK, alpha=a)
        text(ctx, body, 540, y + 165, 54, WHT, True, None, alpha=a, maxw=880)
    if lt > sh.L(3):
        pill(ctx, "練習と試合で、見てあげてください", 540, 1200, 38, MGRN, alpha=clamp((lt - sh.L(3)) / 0.3))
    title_card(ctx, lt, "07", "まとめ", dur=0.6, col=MGRN)


# ================= 台本 =================
def shots():
    S = []
    S.append(Shot("失敗例", [
        ("試合でよくある、この場面。", "試合でよくある場面"),
        ("右で、七番がボールを持つと、九番の子が、ボールに近づいていきます。", "ボールを持った味方に{近づく}", 0.3, 3.4),
        ("相手もついてきて、パスを出す先がなくなり、取られてしまいました。", "出す先がなく{取られた}", 0.3, 3.6),
    ], shot_fail, lead=0.8, tail=0.8))
    S.append(Shot("なぜ起きた？", [
        ("なぜ、パスを出せなかったのか。止めて見てみましょう。", "なぜ出せなかった？", 0.5),
        ("九番の子が見ていたのは、ボールだけでした。", "見ていたのは{ボールだけ}", 0.5),
        ("近づいたことで、マークしていた相手も、ボールの近くに、連れてきてしまいました。", "相手も{連れてきた}", 0.6, 4.0),
        ("本当は、離れた場所に、空いているスペースがありました。", "{空いていた}スペース", 0.6, 3.4),
        ("大事なのは、ボール以外も見て、離れることです。", "ボール以外も見て{離れる}", 0.5, 2.8),
    ], shot_why, lead=0.9, sfx=[(0.15, "freeze")]))
    S.append(Shot("改善メニュー", [
        ("これを改善するメニューを、三つ紹介します。", "改善メニューを{3つ}紹介"),
        ("一つ目は、色を言ってから受ける、三角パス。三人で三角形を作り、外にコーチが立ちます。", "三角形＋{コーチ}", 0.3),
        ("ボールが来る前に、コーチが出した色を見て、声に出してから受けます。言えたら一点。", "色を{言ってから}受ける", 0.3, 3.6),
        ("受けたら次へ。今度は、次の子が、色を見て、言ってから受けます。", "次の子も{見てから}受ける", 0.3, 3.0),
        ("ボールを待つ間も、ボール以外を見る習慣を、作ります。", "待つ間も{ボール以外}を見る", 0.3, 2.6),
    ], shot_m1, lead=1.9))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("二つ目は、かどに立つ、さんたいいち。四角の、四つのかどのうち、三つに攻めが立ちます。", "4つの角のうち{3つ}に立つ", 0.3),
        ("ボールが動いたら、持っていない子は、ボールの、となりのかどへ移動します。五本つないだら一点。", "{となりの角}へ移動", 0.3, 4.0),
        ("ななめのかどに残ると、真ん中を通すパスになり、守りが奪います。守りは、四角の外へ出れば一点です。", "守りは奪って{外へ}で1点", 0.3, 4.0),
        ("同じ場所に、集まらないのが、ポイントです。", "同じ場所に{集まらない}", 0.3, 2.4),
    ], shot_m2, lead=0.2))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("三つ目は、同じレーンに入らない、さんたいに。コートを縦に、三つのレーンに分けます。", "コートを{3つのレーン}に", 0.3),
        ("攻めは、同じレーンに、二人は、はいれません。エンドラインを、ドリブルで越えたら一点。", "同じレーンに{2人は入れない}", 0.3, 4.0),
        ("守りは、奪って、スタートラインを越えれば一点です。", "守りは奪って{越えれば}1点", 0.3, 2.8),
        ("ルールがあるので、自然に、味方から離れる位置を、探します。", "自然に{離れる位置}を探す", 0.3, 2.8),
    ], shot_m3, lead=0.2))
    S.append(Shot("ポイント・声かけ", [
        ("練習中に、意識するポイントです。", ""),
        ("見るのは、ボールを待つ間に、ボール以外も見ているか。", "", 0.5, 3.0),
        ("そして、味方と離れて、パスコースを作れているかです。", "", 0.5, 3.6),
    ], shot_points, lead=0.9))
    S.append(Shot("ポイント・声かけ", [
        ("声かけは、答えを教えるより、問いかけで。", ""),
        ("ボールのほかに、何が見えた？", "", 1.0),
        ("そこにいたら、パスはもらえる？", "", 1.0),
        ("どこにいたら、相手が困るかな？", "", 1.0),
    ], shot_coach, lead=0.3))
    S.append(Shot("アレンジ", [
        ("慣れてきたら、アレンジで負荷を変えましょう。", "慣れてきたら{負荷}を変える"),
        ("負荷を上げるなら、四角を、せまく。", "", 0.4, 2.6),
        ("負荷を下げるなら、四角を広くして、考える時間を作ります。", "", 0.4, 3.2),
        ("一度に変える条件は、一つだけにしましょう。", "", 0.4, 2.4),
    ], shot_arrange, lead=0.8))
    S.append(Shot("改善後", [
        ("練習を重ねると、試合ではこう変わります。", "試合ではこう変わる"),
        ("同じ場面。九番の子は、ボール以外も見て、", "{ボール以外}も見て", 0.2, 2.2),
        ("空いているスペースへ、離れます。", "空いた場所へ{離れる}", 0.2, 2.2),
        ("七番は、そこへパス。相手から離れた場所で、受けられました。", "離れた場所で{受けられた}", 0.4, 3.2),
    ], shot_after, lead=0.8))
    S.append(Shot("まとめ", [
        ("まとめです。", ""),
        ("ボール以外も、見えていたか。", "", 0.5),
        ("味方から離れて、パスコースを作れたか。", "", 0.5),
        ("この二つを、練習と試合で、見てあげてください。", "", 0.4, 3.0),
    ], shot_summary, lead=0.7, tail=1.0))
    return S


SFX = {shot_m1: m1_sfx, shot_m2: m2_sfx, shot_m3: m3_sfx}
WHOOSH = (shot_fail, shot_why, shot_m1, shot_points, shot_arrange, shot_after, shot_summary)


def main(mod_shots=shots, extra=None):
    out = sys.argv[1]
    mv = Movie(TITLE, SECTIONS, mod_shots(), out)
    mv.build()
    for s in mv.shots:
        if s.drawf in SFX:
            s.sfx = SFX[s.drawf](s)
        elif s.drawf is shot_fail:
            s.sfx = [(0.2, "whistle"), (s.L(2) + 1.4, "miss")]
        elif s.drawf is shot_after:
            s.sfx = [(s.L(3) + 0.3, "kick"), (s.L(3) + 1.3, "ding")]
        if s.drawf in WHOOSH:
            s.sfx = s.sfx + [(0.0, "whoosh")]
    if "--length" in sys.argv:
        print(round(mv.total, 2)); sys.exit()
    if "--preview" in sys.argv:
        ts = []
        for s in mv.shots:
            ts += [s.start + s.T * k for k in (0.2, 0.45, 0.7, 0.92)]
        print(mv.render(preview=ts))
    else:
        print(mv.render(), round(mv.total, 1))


if __name__ == "__main__":
    main()
