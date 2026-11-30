"""サッカーラボ：ドリブルで囲まれて取られる② 仲間が押し上げない（v002・ショート＝3分以内）
v002：マスター指示でメニュー③を「ドリブルで1点、ラインの先の仲間へパスして越えたら2点」に変更。
失敗例・原因：マスター指定（原因②仲間が押し上げてこないため、パスコースがない）。2本に分けた2本目。
メニュー・声かけ・アレンジ：Claude の提案。試合シーンは movie_surround1.py と共通。
使い方：VOICE_DIR=voice python movie_surround2.py 出力名 [--preview|--length]
"""
import sys
from eng import *
from movie_defend import front, back, actors, stamp, dim, freeze_fx, DGRN, DYEL
from movie_dribble import PUR
from movie_aim import lead_ball, bounds
from movie_surround1 import (match_base, others, shot_fail, FRZ, freeze_items, court_lines, labels, run,
                             Y7_0, Y10, Y8, Y6, B4_0, B5_0, B3_0, SECTIONS, MGRN)

TITLE = "ドリブルで{囲まれて}取られる…原因②と改善メニュー"
GHOST8, GHOST10 = (0.26, 0.52), (0.78, 0.50)


# ================= なぜ起きた？ =================
def shot_why(ctx, lt, sh):
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    z = kf(lt, [(0.2, 1.12), (1.0, 1.2)])
    match_base(ctx, (z, (0.52, 0.64)))
    y7 = FRZ["y7"]
    if l1 <= lt:
        k = clamp((lt - l1) / 0.4)
        gline(ctx, wline((0.0, y7[1]), (1.0, y7[1])), ACC, 6, 0.8 * k, [18, 12])
    if l2 <= lt < l3:
        for q in (Y8, Y10):
            arrow(ctx, straight(front(y7, (0, 0.02)), lerp(y7, q, 0.85)), RED, 7, prog=eio((lt - l2 - 0.2) / 0.5), dash=[14, 10])
    if l3 <= lt:
        for a, g in ((Y8, GHOST8), (Y10, GHOST10)):
            arrow(ctx, straight(front(a, (0, -0.02)), front(g, (0, 0.03))), GRN, 8, prog=eio((lt - l3 - 0.2) / 0.6))
            arrow(ctx, straight(front(y7, (0, -0.01)), lerp(y7, g, 0.85)), ACC, 6, dash=[14, 10], prog=eio((lt - l3 - 1.0) / 0.5))
    items = others(extra_glow=RED if l1 <= lt < l3 else None) + freeze_items(ACC if l1 <= lt else None)
    if l3 <= lt:
        items += [("P", GHOST8, dict(team="Y", ghost=True)), ("P", GHOST10, dict(team="Y", ghost=True))]
    actors(ctx, items)
    if l1 + 0.6 <= lt < l2:
        callout(ctx, "前・横に仲間がいない", y7, dy=-120, col=RED, size=28)
    if l2 + 0.6 <= lt < l3:
        callout(ctx, "出す先がない", y7, dy=-120, col=RED, size=28)
    if l3 + 0.6 <= lt:
        callout(ctx, "一緒に上がっていれば", GHOST10, dy=-90, col=DGRN, size=26)
    if lt >= l4 + 0.3:
        pill(ctx, "ボールと一緒に{押し上げる}", 540, 1290, 40, PUR)
    freeze_fx(ctx, lt, 0.15)
    title_card(ctx, lt, "02", "なぜ起きた？", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= メニュー① パスしたら前へ =================
def m1_state(lt, sh):
    l2, l3 = sh.L(2), sh.L(3)
    p1 = kf(lt, [(l2 + 1.0, (0.25, 0.86)), (l2 + 2.4, (0.25, 0.62)), (l3 + 2.0, (0.25, 0.62)), (l3 + 3.2, (0.25, 0.40))])
    p2 = kf(lt, [(l2 + 0.5, (0.50, 0.86)), (l2 + 1.8, (0.50, 0.62)), (l3 + 0.5, (0.50, 0.62)), (l3 + 1.8, (0.50, 0.38))])
    p3 = kf(lt, [(l2 + 2.4, (0.75, 0.84)), (l2 + 3.6, (0.75, 0.50)), (l3 + 2.0, (0.75, 0.50)), (l3 + 3.2, (0.75, 0.38))])
    keys = [(l2, front((0.50, 0.86))), (l2 + 0.8, front((0.75, 0.84))), (l2 + 1.6, front((0.75, 0.84))),
            (l2 + 2.4, front((0.50, 0.62))), (l3, front((0.50, 0.62))), (l3 + 0.8, front((0.25, 0.62))),
            (l3 + 1.8, front((0.25, 0.62))), (l3 + 2.6, front((0.50, 0.38)))]
    b = kf(lt, keys, ease=eout)
    return p1, p2, p3, b


def shot_m1(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.56))
    draw_grass(ctx)
    court_lines(ctx)
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    p1, p2, p3, b = m1_state(lt, sh)
    if l2 + 0.5 <= lt < l3:
        arrow(ctx, straight((0.50, 0.84), (0.50, 0.66)), GRN, 8, dash=[16, 10], prog=eio((lt - l2 - 0.5) / 0.8))
    if l3 + 0.5 <= lt < l4 + 1.0:
        arrow(ctx, straight((0.50, 0.60), (0.50, 0.42)), GRN, 8, dash=[16, 10], prog=eio((lt - l3 - 0.5) / 0.8))
    actors(ctx, [("P", p1, dict(team="Y")), ("P", p2, dict(team="Y", glow=ACC if l2 <= lt else None)), ("P", p3, dict(team="Y")),
                 ("B", b, {})])
    if l1 + 0.6 <= lt < l2:
        k = clamp((lt - l1 - 0.6) / 0.3)
        pill(ctx, "3人で横に並ぶ", 540, V.P(0.5, 0.86)[1] + 60, 28, DYEL, INK, alpha=k)
    if l2 + 0.9 <= lt < l3:
        callout(ctx, "出したら前へ", p2, dy=-110, col=DGRN, size=26)
    if l3 + 0.9 <= lt < l4:
        callout(ctx, "また前へ", p2, dy=-110, col=DGRN, size=26)
    if lt >= l4:
        pill(ctx, "仲間を{ひとりにしない}", 540, 1340, 36, PUR, alpha=clamp((lt - l4) / 0.3))
    pill(ctx, "メニュー①　パスしたら前へ", 540, 345, 32, MGRN)
    title_card(ctx, lt, "03", "改善メニュー", "3つまとめて紹介", dur=1.6)


def m1_sfx(sh):
    a, b = sh.L(2), sh.L(3)
    return [(a, "kick"), (a + 1.6, "kick"), (b, "kick"), (b + 1.8, "kick")]


# ================= メニュー② 全員がラインを越えたら得点の3対2 =================
def court2(ctx, mv=0.55, lit=0.0):
    court_lines(ctx)
    gline(ctx, wline((0.12, mv), (0.88, mv)), lerp(WHT, GRN, lit), 8, 0.9)


def m2_state(lt, sh):
    t = max(0.0, lt - sh.L(2))
    a1p = lambda x: kf(x, [(0, (0.50, 0.84)), (2.0, (0.50, 0.50)), (2.4, (0.50, 0.46))])
    a3p = lambda x: kf(x, [(0, (0.75, 0.86)), (2.0, (0.74, 0.48)), (3.0, (0.76, 0.38)), (4.2, (0.78, 0.13))])
    a1, a3 = a1p(t), a3p(t)
    a2 = kf(t, [(0, (0.25, 0.86)), (2.2, (0.26, 0.46))])
    d1 = kf(t, [(0, (0.44, 0.32)), (2.2, (0.48, 0.42))])
    d2 = kf(t, [(0, (0.60, 0.28)), (2.6, (0.64, 0.36)), (3.4, (0.70, 0.30))])
    if t < 2.4:
        b = lead_ball(a1p, t)
    elif t < 3.0:
        b = kf(t, [(2.4, front(a1)), (3.0, front((0.76, 0.38)))], ease=eout)
    else:
        b = lead_ball(a3p, t)
    return a1, a2, a3, d1, d2, b, t


def shot_m2(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.55))
    draw_grass(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    a1, a2, a3, d1, d2, b, t = m2_state(lt, sh)
    allin = lt >= l2 and max(a1[1], a2[1], a3[1]) < 0.55
    court2(ctx, lit=1.0 if allin and lt < l3 else 0.0)
    if l3 <= lt:
        arrow(ctx, bez(front((0.48, 0.42)), (0.46, 0.70), (0.48, 0.95)), BLU, 9, dash=[18, 12], prog=eio((lt - l3 - 0.3) / 0.8))
    actors(ctx, [("P", a1, dict(team="Y", glow=GRN if allin else None)), ("P", a2, dict(team="Y", glow=GRN if allin else None)),
                 ("P", a3, dict(team="Y", glow=GRN if allin else None)),
                 ("P", d1, dict(team="B")), ("P", d2, dict(team="B")), ("B", b, {})])
    if l1 + 0.6 <= lt < l2:
        k = clamp((lt - l1 - 0.6) / 0.3)
        pill(ctx, "真ん中のライン", 860, V.P(0.5, 0.55)[1] - 40, 24, (0.3, 0.35, 0.42), alpha=k)
    if allin and lt < l2 + 3.6:
        callout(ctx, "全員が越えた", a2, dy=-100, col=DGRN, size=26)
    labels(ctx, lt, l2 + 0.2, l3 + 0.2)
    stamp(ctx, "攻め 1点！", lt, l2 + 4.2, DYEL, 1340, l3)
    pill(ctx, "メニュー②　全員がラインを越えたら得点の3対2", 540, 345, 28, MGRN)


def m2_sfx(sh):
    a = sh.L(2)
    return [(a, "whistle"), (a + 2.4, "kick"), (a + 4.2, "ding")]


# ================= メニュー③ ラインの先へパスで2点の3対2 =================
PL = 0.50     # パスライン


def court3(ctx):
    court_lines(ctx)
    gline(ctx, wline((0.12, PL), (0.88, PL)), (0.75, 0.9, 1.0), 7, 0.85, [20, 12])


def m3_state(lt, sh):
    t = max(0.0, lt - sh.L(2))
    a1p = lambda x: kf(x, [(0, (0.48, 0.84)), (1.6, (0.50, 0.62))])
    a3p = lambda x: kf(x, [(0, (0.74, 0.80)), (1.4, (0.75, 0.44)), (2.2, (0.76, 0.40)), (3.6, (0.78, 0.13))])
    a1, a3 = a1p(t), a3p(t)
    a2 = kf(t, [(0, (0.26, 0.80)), (2.4, (0.28, 0.46))])
    d1 = kf(t, [(0, (0.46, 0.36)), (1.6, (0.50, 0.52)), (2.6, (0.58, 0.48))])
    d2 = kf(t, [(0, (0.62, 0.26)), (2.4, (0.68, 0.30)), (3.2, (0.74, 0.24))])
    if t < 1.6:
        b = lead_ball(a1p, t)
    elif t < 2.2:
        b = kf(t, [(1.6, front(a1)), (2.2, front((0.76, 0.40)))], ease=eout)
    else:
        b = lead_ball(a3p, t)
    return a1, a2, a3, d1, d2, b, t


def shot_m3(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.55))
    draw_grass(ctx)
    court3(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    a1, a2, a3, d1, d2, b, t = m3_state(lt, sh)
    beyond = lt >= l2 and a3[1] < PL
    if l3 <= lt:
        arrow(ctx, bez(front((0.58, 0.48)), (0.56, 0.72), (0.52, 0.95)), BLU, 9, dash=[18, 12], prog=eio((lt - l3 - 0.3) / 0.8))
    actors(ctx, [("P", a1, dict(team="Y")), ("P", a2, dict(team="Y")), ("P", a3, dict(team="Y", glow=ACC if beyond else None)),
                 ("P", d1, dict(team="B")), ("P", d2, dict(team="B")), ("B", b, {})])
    if l1 + 0.6 <= lt < l2:
        k = clamp((lt - l1 - 0.6) / 0.3)
        pill(ctx, "パスライン", 860, V.P(0.5, PL)[1] - 40, 24, (0.3, 0.35, 0.42), alpha=k)
    if l2 <= lt < l3 and 1.0 < t < 2.2:
        callout(ctx, "ラインの先で受ける", a3, dy=-100, col=DGRN, size=26)
    if l1 + 0.2 <= lt:
        k = clamp((lt - l1 - 0.2) / 0.3)
        pill(ctx, "ドリブルで越えたら1点／ラインの先へパスして越えたら2点", 540, V.P(0.5, 0.16)[1] - 50, 22, DYEL, INK, alpha=k)
    if l3 + 0.2 <= lt:
        k = clamp((lt - l3 - 0.2) / 0.3)
        pill(ctx, "守り：奪って越えたら1点", 540, V.P(0.5, 0.94)[1] + 46, 26, BLU, alpha=k)
    stamp(ctx, "パスで 2点！", lt, l2 + 3.6, DGRN, 1340, l3)
    pill(ctx, "メニュー③　ラインの先へパスで2点の3対2", 540, 345, 30, MGRN)


def m3_sfx(sh):
    a = sh.L(2)
    return [(a, "whistle"), (a + 1.6, "kick"), (a + 3.6, "ding")]


# ================= ポイント・声かけ =================
ST = dict(a1=(0.50, 0.66), a2=(0.26, 0.56), a3=(0.76, 0.54), d1=(0.42, 0.52), d2=(0.60, 0.48))


def st_items(glow=None):
    return [("P", ST["a1"], dict(team="Y")), ("P", ST["a2"], dict(team="Y", glow=glow)), ("P", ST["a3"], dict(team="Y", glow=glow)),
            ("P", ST["d1"], dict(team="B")), ("P", ST["d2"], dict(team="B")), ("B", front(ST["a1"]), {})]


def shot_points(ctx, lt, sh):
    V.__init__(ytop=820, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    court_lines(ctx)
    l1, l2 = sh.L(1), sh.L(2)
    if lt >= l2:
        for q in (ST["a2"], ST["a3"]):
            arrow(ctx, straight(front(ST["a1"], (0, -0.01)), lerp(ST["a1"], q, 0.85)), ACC, 6, dash=[14, 10], prog=eio((lt - l2 - 0.3) / 0.5))
    actors(ctx, st_items(ACC if lt >= l1 else None))
    cards = [(l1, "見る", ["ボールを持った仲間を{ひとり}にしていないか"], YEL),
             (l2, "位置", ["ボールより{前・横}に", "{パスコース}を作れたか"], (0.55, 0.8, 1.0))]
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
            if lt > t0 + 0.4 + i * 1.0:
                aa = clamp((lt - t0 - 0.4 - i * 1.0) / 0.25)
                ctx.arc(110, ry, 20, 0, 2 * math.pi); ctx.set_source_rgba(*col, aa); ctx.fill()
                text(ctx, "✓", 110, ry - 2, 28, INK, True, None, alpha=aa)
                text(ctx, r, 150, ry, 38, WHT, True, None, anchor="l", alpha=aa, maxw=860)
        y += hgt + 15
    title_card(ctx, lt, "04", "意識するポイント・声かけ", dur=0.8, col=PUR)


QS = ["持っていた子は、\n{どこに}パスを出せた？", "パスを出したあと、\n{どこへ}走った？", "次は、{どこまで}\n上がれそう？"]


def shot_coach(ctx, lt, sh):
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    court_lines(ctx)
    actors(ctx, st_items())
    dim(ctx, 0.45)
    pill(ctx, "声かけは「問いかけ」で", 540, 360, 40, PUR)
    for i, q in enumerate(QS):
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
        text(ctx, q, x + 420, y + 110, 46, INK, True, None, alpha=a, hl=(0.85, 0.2, 0.25), maxw=780)


# ================= アレンジ =================
def shot_arrange(ctx, lt, sh):
    l1, l2 = sh.L(1), sh.L(2)
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    mv = 0.55 - 0.12 * eio((lt - l1 - 0.8) / 1.0) + 0.24 * eio((lt - l2 - 0.8) / 1.0)
    court2(ctx, mv)
    actors(ctx, [("P", (0.50, 0.84), dict(team="Y")), ("P", (0.26, 0.86), dict(team="Y")), ("P", (0.74, 0.86), dict(team="Y")),
                 ("P", (0.44, 0.32), dict(team="B")), ("P", (0.60, 0.28), dict(team="B")), ("B", front((0.50, 0.84)), {})])
    pill(ctx, "負荷を上げる", 300, 370, 36, DYEL, INK, alpha=clamp((lt - l1) / 0.3))
    pill(ctx, "負荷を下げる", 780, 370, 36, BLU, alpha=clamp((lt - l2) / 0.3))
    if lt >= l1 + 0.3:
        k = clamp((lt - l1 - 0.3) / 0.25)
        panel(ctx, 50, 430, 500, 130, 0.88 * k, 22, border=YEL)
        text(ctx, "真ん中のラインを\n{前に}", 300, 495, 36, WHT, True, None, alpha=k, hl=YEL, maxw=460)
    if lt >= l2 + 0.3:
        k = clamp((lt - l2 - 0.3) / 0.25)
        panel(ctx, 590, 430, 440, 130, 0.88 * k, 22, border=(0.5, 0.7, 1))
        text(ctx, "ラインを{後ろに}して\n越えやすく", 810, 495, 34, WHT, True, None, alpha=k, hl=(0.55, 0.8, 1.0), maxw=410)
    if lt >= sh.L(3):
        pill(ctx, "変える条件は{1つだけ}", 540, 640, 34, PUR, alpha=clamp((lt - sh.L(3)) / 0.3))
    title_card(ctx, lt, "05", "アレンジ方法", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= 改善後 =================
def shot_after(ctx, lt, sh):
    match_base(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    yp = lambda x: kf(x, [(l1, Y7_0), (l3, (0.50, 0.66))])
    y7 = yp(lt)
    y8 = kf(lt, [(l2, Y8), (l3, GHOST8)])
    y10 = kf(lt, [(l2, Y10), (l3, GHOST10)])
    b4 = kf(lt, [(l1 + 0.6, B4_0), (l3 + 1.0, (0.40, 0.60))])
    b5 = kf(lt, [(l1 + 0.6, B5_0), (l3 + 1.0, (0.62, 0.60))])
    b3 = kf(lt, [(l1 + 0.6, B3_0), (l3 + 1.0, (0.52, 0.52))])
    tp = l3 + 0.2
    if lt < tp:
        b = lead_ball(yp, lt)
    elif lt < tp + 0.8:
        b = kf(lt, [(tp, front(y7)), (tp + 0.8, front(GHOST10, (-0.01, -0.01)))], ease=eout)
    else:
        b = front(GHOST10, (-0.01, -0.01))
    if l2 <= lt < l3 + 0.4:
        for a, g in ((Y8, GHOST8), (Y10, GHOST10)):
            arrow(ctx, straight(front(a, (0, -0.02)), front(g, (0, 0.03))), GRN, 8, prog=eio((lt - l2) / 0.6))
    if tp <= lt < tp + 1.2:
        arrow(ctx, bez(front(y7, (0.01, 0)), (0.66, 0.58), front(GHOST10, (-0.03, 0.01))), ACC, 8, prog=eio((lt - tp) / 0.5))
    pos = [("P", y10, dict(team="Y", num="10", glow=ACC if lt > l2 else None)), ("P", y8, dict(team="Y", num="8", glow=ACC if lt > l2 else None)),
           ("P", Y6, dict(team="Y", num="6")), ("P", (0.30, 0.24), dict(team="B", num="2")), ("P", (0.70, 0.24), dict(team="B", num="6")),
           ("P", (0.5, 0.05), dict(team="B", num="1"))]
    actors(ctx, pos + [("P", y7, dict(team="Y", num="7")),
                       ("P", b4, dict(team="B", num="4")), ("P", b5, dict(team="B", num="5")), ("P", b3, dict(team="B", num="3")), ("B", b, {})])
    if l2 + 0.4 < lt < l3:
        callout(ctx, "一緒に上がる", y10, dy=-100, col=DGRN, size=28)
    stamp(ctx, "前にパスコース！", lt, tp + 0.9, DGRN, 700)
    title_card(ctx, lt, "06", "改善後のイメージ", dur=0.7, col=(0.1, 0.6, 0.3))


# ================= まとめ =================
def shot_summary(ctx, lt, sh):
    match_base(ctx)
    actors(ctx, others() + freeze_items())
    dim(ctx, 0.62)
    cards = [(sh.L(1), "位置", "ボールより前や横に\n{仲間がいた}か", YEL),
             (sh.L(2), "押し上げ", "ボールと一緒に\n{押し上げられた}か", (0.55, 0.8, 1.0))]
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
    if lt > sh.L(4):
        pill(ctx, "原因①「顔が上がらない・声がない」もあわせて", 540, 1290, 30, PUR, alpha=clamp((lt - sh.L(4)) / 0.3))
    title_card(ctx, lt, "07", "まとめ", dur=0.6, col=MGRN)


# ================= 台本 =================
def shots():
    S = []
    S.append(Shot("失敗例", [
        ("試合でよくある、この場面。", "試合でよくある場面"),
        ("七番の子が、ドリブルで、どんどん前へ進んでいきます。", "ドリブルで{前へ}", 0.3, 3.0),
        ("ところが、いつの間にか、相手に囲まれて、取られてしまいました。", "いつの間にか{囲まれた}", 0.3, 3.4),
    ], shot_fail, lead=0.8, tail=0.8))
    S.append(Shot("なぜ起きた？", [
        ("原因は、二つあります。今回は、二つ目。止めて見てみましょう。", "原因は2つ。今回は{2つ目}", 0.5),
        ("ボールを持った七番の、前や横に、仲間が、一人もいませんでした。", "前・横に{仲間がいない}", 0.5),
        ("仲間が押し上げてこないので、パスを出す先が、ありません。", "パスを出す先が{ない}", 0.6, 3.0),
        ("もし、仲間が一緒に上がっていれば、ここに、パスコースができます。", "一緒に上がれば{パスコース}", 0.6, 3.8),
        ("大事なのは、ボールを持った仲間を、ひとりにしないことです。", "仲間を{ひとりにしない}", 0.5, 2.8),
    ], shot_why, lead=0.9, sfx=[(0.15, "freeze")]))
    S.append(Shot("改善メニュー", [
        ("これを改善するメニューを、三つ紹介します。", "改善メニューを{3つ}紹介"),
        ("一つ目は、パスしたら前へ。三人で横に並び、パスをつなぎながら、前へ進みます。", "3人で{横に並ぶ}", 0.3),
        ("パスを出した子は、止まらず、ボールより前へ走ります。", "出したら{前へ走る}", 0.3, 3.6),
        ("受けた子も、パスを出したら、また前へ。エンドラインまで、くり返します。", "受けた子も{また前へ}", 0.3, 3.6),
        ("ボールを持った仲間を、ひとりにしない動きが、身につきます。", "仲間を{ひとりにしない}", 0.3, 2.6),
    ], shot_m1, lead=1.9))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("二つ目は、全員がラインを越えたら得点の、さんたいに。コートの真ん中に、ラインを引きます。", "真ん中に{ライン}", 0.3),
        ("攻めは、三人全員が、真ん中のラインを越えていれば、ドリブルでエンドラインを越えて一点。", "{全員が越えて}いれば1点", 0.3, 4.4),
        ("守りは、奪って、スタートラインを越えれば一点。攻めが上がらないと、点が入りません。", "上がらないと{点が入らない}", 0.3, 3.6),
    ], shot_m2, lead=0.2))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("三つ目は、ラインの先へパスで二点の、さんたいに。コートの真ん中に、パスラインを引きます。", "真ん中に{パスライン}", 0.3),
        ("ドリブルで、エンドラインを越えたら一点。ラインより先にいる仲間へパスして、その子が越えたら、二点です。", "ラインの先へパスで{2点}", 0.3, 4.2),
        ("守りは、奪って、スタートラインを越えれば一点。ボールより前へ、上がる動きが、増えていきます。", "前へ{上がる動き}が増える", 0.3, 3.6),
    ], shot_m3, lead=0.2))
    S.append(Shot("ポイント・声かけ", [
        ("練習中に、意識するポイントです。", ""),
        ("見るのは、ボールを持った仲間を、ひとりにしていないか。", "", 0.5, 3.0),
        ("そして、ボールより前や横に、パスコースを作れたかです。", "", 0.5, 3.6),
    ], shot_points, lead=0.9))
    S.append(Shot("ポイント・声かけ", [
        ("声かけは、答えを教えるより、問いかけで。", ""),
        ("持っていた子は、どこにパスを出せた？", "", 1.0),
        ("パスを出したあと、どこへ走った？", "", 1.0),
        ("次は、どこまで、上がれそう？", "", 1.0),
    ], shot_coach, lead=0.3))
    S.append(Shot("アレンジ", [
        ("慣れてきたら、アレンジで負荷を変えましょう。", "慣れてきたら{負荷}を変える"),
        ("負荷を上げるなら、真ん中のラインを、前に。", "", 0.4, 2.8),
        ("負荷を下げるなら、ラインを後ろにして、越えやすくします。", "", 0.4, 3.2),
        ("一度に変える条件は、一つだけにしましょう。", "", 0.4, 2.4),
    ], shot_arrange, lead=0.8))
    S.append(Shot("改善後", [
        ("練習を重ねると、試合ではこう変わります。", "試合ではこう変わる"),
        ("同じ場面。七番がドリブルを始めると、", "七番がドリブル", 0.2, 2.2),
        ("まわりの仲間も、一緒に前へ上がります。", "仲間も{一緒に上がる}", 0.2, 2.4),
        ("前にパスコースができて、囲まれる前に、つなげました。", "囲まれる前に{つなげた}", 0.4, 3.0),
    ], shot_after, lead=0.8))
    S.append(Shot("まとめ", [
        ("まとめです。", ""),
        ("ボールより前や横に、仲間がいたか。", "", 0.5),
        ("ボールと一緒に、押し上げられたか。", "", 0.5),
        ("この二つを、練習と試合で、見てあげてください。", "", 0.4),
        ("一つ目の原因、顔を上げることと、声の動画も、あわせて見てください。", "", 0.4, 3.0),
    ], shot_summary, lead=0.7, tail=1.0))
    return S


SFX = {shot_m1: m1_sfx, shot_m2: m2_sfx, shot_m3: m3_sfx}
WHOOSH = (shot_fail, shot_why, shot_m1, shot_points, shot_arrange, shot_after, shot_summary)

if __name__ == "__main__":
    run(TITLE, shots, SFX, WHOOSH, shot_after, lambda s: [(s.L(3) + 0.2, "kick"), (s.L(3) + 1.1, "ding")])
