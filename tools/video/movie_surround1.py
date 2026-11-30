"""サッカーラボ：ドリブルで囲まれて取られる① 顔が上がらない・声がない（v003・ショート＝3分以内）
v003：マスター指示でメニュー③を「最初にボールを持った子はラインを越えるまでパスなし、守りはラインを越えて取りに来てよい」に変更。
v002：マスター指示でアレンジを「メニュー①でコーチが左右に動く」に、メニュー②に「声で呼んで受けたらもう1点」を追加。
失敗例・原因：マスター指定（ドリブルで前に進んだら、いつの間にか囲まれて取られる／
原因①ドリブル中に相手や仲間の位置が見えていない、仲間の呼びかけがないので気づかない）。2本に分けた1本目。
メニュー・声かけ・アレンジ：Claude の提案。試合シーンは movie_surround2.py と共通。
使い方：VOICE_DIR=voice python movie_surround1.py 出力名 [--preview|--length]
"""
import sys
from eng import *
from movie_defend import front, back, actors, stamp, dim, freeze_fx, DGRN, DYEL
from movie_odango import ring_pulse
from movie_dribble import coach, PUR
from movie_defend import gate
from movie_aim import lead_ball, bounds, say

SECTIONS = ["失敗例", "なぜ起きた？", "改善メニュー", "ポイント・声かけ", "アレンジ", "改善後", "まとめ"]
TITLE = "ドリブルで{囲まれて}取られる…原因①と改善メニュー"
MGRN = (0.12, 0.62, 0.32)

# ================= 試合シーン（共通。黄は上を攻める） =================
Y7_0, Y7_F = (0.50, 0.86), (0.50, 0.60)
B4_0, B4_F = (0.24, 0.50), (0.43, 0.57)
B5_0, B5_F = (0.76, 0.48), (0.57, 0.57)
B3_0, B3_F = (0.50, 0.34), (0.50, 0.50)
Y10, Y8, Y6 = (0.82, 0.68), (0.20, 0.78), (0.42, 0.97)
B2, B6, GK = (0.30, 0.24), (0.70, 0.24), (0.5, 0.05)
STEAL_RUN = (0.54, 0.30)


def match_base(ctx, cam=(1.12, (0.52, 0.58))):
    V.set_cam(cam[0], cam[1])
    draw_grass(ctx)
    match_lines(ctx)


def others(y10=Y10, y8=Y8, extra_glow=None):
    return [("P", y10, dict(team="Y", num="10", glow=extra_glow)), ("P", y8, dict(team="Y", num="8")), ("P", Y6, dict(team="Y", num="6")),
            ("P", B2, dict(team="B", num="2")), ("P", B6, dict(team="B", num="6")), ("P", GK, dict(team="B", num="1"))]


def y7_path(t, t0, t1):
    return kf(t, [(t0, Y7_0), (t1, Y7_F)])


def fail_scene(ctx, lt, t0, td, glow_t=None):
    """t0：ドリブル開始、td：取られる"""
    y7 = y7_path(lt, t0, td - 0.2)
    b4 = kf(lt, [(t0 + 0.6, B4_0), (td, B4_F)])
    b5 = kf(lt, [(t0 + 0.6, B5_0), (td, B5_F)])
    b3 = kf(lt, [(t0 + 0.6, B3_0), (td - 0.1, B3_F), (td + 0.4, (0.51, 0.52)), (td + 2.0, STEAL_RUN)])
    if lt < td:
        b = lead_ball(lambda x: y7_path(x, t0, td - 0.2), lt)
    else:
        b = lead_ball(lambda x: kf(x, [(td, (0.50, 0.55)), (td + 0.4, (0.51, 0.52)), (td + 2.0, STEAL_RUN)]), lt)
    if t0 + 0.8 < lt < td:
        vision(ctx, y7, (y7[0], y7[1] - 0.1), 20, 0.07, RED, 0.35)
    actors(ctx, others() + [("P", y7, dict(team="Y", num="7", glow=RED if lt > td else None)),
                            ("P", b4, dict(team="B", num="4")), ("P", b5, dict(team="B", num="5")),
                            ("P", b3, dict(team="B", num="3")), ("B", b, {})])
    return y7, b4, b5, b3


def shot_fail(ctx, lt, sh):
    match_base(ctx)
    l1, l2 = sh.L(1), sh.L(2)
    td = l2 + 1.2
    y7, b4, b5, b3 = fail_scene(ctx, lt, l1, td)
    if l1 + 1.0 < lt < l2 + 0.4:
        callout(ctx, "どんどん前へ", y7, dy=-110, col=DYEL, size=28)
    if l2 < lt < td:
        for p, q in ((B4_0, B4_F), (B5_0, B5_F)):
            arrow(ctx, straight(p, q), RED, 7, prog=eio((lt - l2) / 0.5), dash=[14, 10], alpha=0.8)
    stamp(ctx, "囲まれて取られた！", lt, td + 0.1, RED, 700)
    title_card(ctx, lt, "01", "試合中の失敗例", dur=0.7, col=(0.75, 0.18, 0.2))


FRZ = dict(y7=(0.50, 0.64), b4=(0.36, 0.55), b5=(0.64, 0.54), b3=(0.50, 0.45))


def freeze_items(y7_glow=None):
    return [("P", FRZ["y7"], dict(team="Y", num="7", glow=y7_glow)), ("P", FRZ["b4"], dict(team="B", num="4")),
            ("P", FRZ["b5"], dict(team="B", num="5")), ("P", FRZ["b3"], dict(team="B", num="3")),
            ("B", front(FRZ["y7"], (0, -0.03)), {})]


def shot_why(ctx, lt, sh):
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    z = kf(lt, [(0.2, 1.12), (1.0, 1.25)])
    match_base(ctx, (z, (0.55, 0.60)))
    y7 = FRZ["y7"]
    if l1 <= lt < l2:
        vision(ctx, y7, (0.50, 0.54), 20, 0.07, RED, 0.45)
    if l2 <= lt:
        for p in (FRZ["b4"], FRZ["b5"]):
            arrow(ctx, straight(p, lerp(p, y7, 0.55)), RED, 8, prog=eio((lt - l2 - 0.2) / 0.5))
    if l3 <= lt:
        ring_pulse(ctx, Y10, lt, GRN, r=0.06)
    actors(ctx, others(extra_glow=ACC if lt >= l3 else None) + freeze_items(ACC if l1 <= lt < l2 else None))
    if l1 + 0.5 <= lt < l2:
        callout(ctx, "見ていたのは足元だけ", y7, dy=-110, col=RED, size=28)
    if l2 + 0.6 <= lt < l3:
        callout(ctx, "両側から寄ってきた", FRZ["b5"], dy=-100, col=RED, size=26)
    if l3 + 0.5 <= lt:
        callout(ctx, "空いていた…でも声がない", Y10, dy=-100, col=DGRN, size=26)
    if lt >= l4 + 0.3:
        pill(ctx, "{顔を上げる}＋{声で教える}", 540, 1290, 40, PUR)
    freeze_fx(ctx, lt, 0.15)
    title_card(ctx, lt, "02", "なぜ起きた？", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= メニュー① 声で教えるゲートドリブル =================
GL, GR, PT = (0.36, 0.30), (0.64, 0.30), (0.50, 0.15)


def court1(ctx):
    gate(ctx, GL[0], GL[1], 0.14, WHT)
    gate(ctx, GR[0], GR[1], 0.14, WHT)
    cone(ctx, 0.5, 0.92)


def shot_m1(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.56))
    draw_grass(ctx)
    court1(ctx)
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    path = lambda x: kf(x, [(l2, (0.5, 0.88)), (l3, (0.5, 0.64)), (l3 + 0.8, (0.52, 0.56)), (l3 + 2.2, (0.64, 0.22))])
    d = path(lt)
    b = lead_ball(path, lt) if l2 <= lt < l3 + 2.2 else front(d)
    c = kf(lt, [(l2 + 0.3, (0.12, 0.52)), (l2 + 1.9, (0.36, 0.38))])
    if l3 <= lt < l3 + 1.4:
        vision(ctx, d, PT, 34, 0.40, ACC, 0.30)
    actors(ctx, [("P", d, dict(team="Y", glow=ACC if l3 <= lt else None)), ("P", PT, dict(team="Y")), ("B", b, {})])
    coach(ctx, c)
    if l3 + 0.1 <= lt < l4:
        say(ctx, "右！", PT, DGRN)
    if l1 + 0.6 <= lt < l2:
        k = clamp((lt - l1 - 0.6) / 0.3)
        callout(ctx, "奥で教える仲間", PT, dy=-90, col=DGRN, size=26, alpha=k)
    if l2 + 1.9 <= lt < l3:
        callout(ctx, "コーチがふさぐ", c, dy=-110, col=PUR, size=26)
    stamp(ctx, "通れたら1点！", lt, l3 + 2.2, DGRN, 1340, l4 + 0.3)
    if lt >= l4 + 0.3:
        pill(ctx, "{教える声}と{顔を上げる}習慣", 540, 1340, 36, PUR, alpha=clamp((lt - l4 - 0.3) / 0.3))
    pill(ctx, "メニュー①　声で教えるゲートドリブル", 540, 345, 30, MGRN)
    title_card(ctx, lt, "03", "改善メニュー", "3つまとめて紹介", dur=1.6)


def m1_sfx(sh):
    return [(sh.L(2), "whistle"), (sh.L(3) + 2.2, "ding")]


# ================= メニュー② 声で呼ぶ2対1 =================
def court_lines(ctx, mid=None):
    bounds(ctx, v0=0.16, v1=0.94)
    gline(ctx, wline((0.12, 0.16), (0.88, 0.16)), YEL, 9, 0.9)
    gline(ctx, wline((0.12, 0.94), (0.88, 0.94)), BLU, 9, 0.9)


def labels(ctx, lt, ta, td):
    if ta <= lt:
        k = clamp((lt - ta) / 0.3)
        pill(ctx, "攻め：ドリブルで越えたら1点", 540, V.P(0.5, 0.16)[1] - 50, 26, DYEL, INK, alpha=k)
    if td <= lt:
        k = clamp((lt - td) / 0.3)
        pill(ctx, "守り：奪って越えたら1点", 540, V.P(0.5, 0.94)[1] + 46, 26, BLU, alpha=k)


def m2_state(lt, sh):
    l2 = sh.L(2)
    t = max(0.0, lt - l2)
    a1p = lambda x: kf(x, [(0, (0.42, 0.84)), (1.6, (0.44, 0.58))])
    a1 = a1p(t)
    a2p = lambda x: kf(x, [(0, (0.70, 0.82)), (1.6, (0.72, 0.56)), (2.3, (0.73, 0.50)), (3.8, (0.75, 0.13))])
    a2 = a2p(t)
    d = kf(t, [(0, (0.50, 0.36)), (1.6, (0.47, 0.50)), (2.4, (0.55, 0.50))])
    if t < 1.6:
        b = lead_ball(a1p, t)
    elif t < 2.3:
        b = kf(t, [(1.6, front(a1)), (2.3, front((0.73, 0.50)))], ease=eout)
    else:
        b = lead_ball(a2p, t)
    return a1, a2, d, b, t


def shot_m2(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.55))
    draw_grass(ctx)
    court_lines(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    a1, a2, d, b, t = m2_state(lt, sh)
    if l2 <= lt and 1.0 < t < 1.9:
        vision(ctx, a1, a2, 34, 0.30, ACC, 0.30)
    if l3 <= lt:
        arrow(ctx, bez(front((0.55, 0.50)), (0.52, 0.74), (0.50, 0.95)), BLU, 9, dash=[18, 12], prog=eio((lt - l3 - 0.3) / 0.8))
    actors(ctx, [("P", a1, dict(team="Y", glow=ACC if 1.0 < t < 1.9 else None)), ("P", a2, dict(team="Y")),
                 ("P", d, dict(team="B")), ("B", b, {})])
    if l2 <= lt and 0.9 < t < 2.0:
        say(ctx, "ヘイ！", a2, DGRN)
    labels(ctx, lt, l1 + 0.6, l3 + 0.2)
    stamp(ctx, "声あり 2点！", lt, l2 + 3.8, DGRN, 1340, l3)
    pill(ctx, "メニュー②　声で呼ぶ2対1", 540, 345, 32, MGRN)


def m2_sfx(sh):
    a = sh.L(2)
    return [(a, "whistle"), (a + 1.6, "kick"), (a + 3.8, "ding")]


# ================= メニュー③ ラインを越えるまでパスなしの3対2 =================
# v003：マスター指示。最初にボールを持った子はラインを越えるまでパスできない。守りはラインを越えて取りに来てよい。
ML = 0.55


def court3(ctx):
    court_lines(ctx)
    gline(ctx, wline((0.12, ML), (0.88, ML)), (0.75, 0.9, 1.0), 7, 0.85, [20, 12])


def m3_state(lt, sh, t0=None):
    l2 = sh.L(2) if t0 is None else t0
    t = max(0.0, lt - l2)
    a1p = lambda x: kf(x, [(0, (0.50, 0.86)), (1.2, (0.50, 0.68)), (2.4, (0.56, 0.52))])
    a1 = a1p(t)
    a2 = kf(t, [(0, (0.22, 0.80)), (3.0, (0.24, 0.50))])
    a3p = lambda x: kf(x, [(0, (0.80, 0.80)), (2.2, (0.80, 0.50)), (2.9, (0.80, 0.44)), (4.3, (0.82, 0.13))])
    a3 = a3p(t)
    d1 = kf(t, [(0, (0.32, 0.40)), (1.4, (0.44, 0.64)), (2.4, (0.50, 0.56)), (3.0, (0.56, 0.52))])
    d2 = kf(t, [(0, (0.68, 0.40)), (1.4, (0.58, 0.64)), (2.4, (0.62, 0.56)), (3.0, (0.70, 0.48))])
    if t < 2.4:
        b = lead_ball(a1p, t)
    elif t < 2.9:
        b = kf(t, [(2.4, front(a1)), (2.9, front((0.80, 0.44)))], ease=eout)
    else:
        b = lead_ball(a3p, t)
    return a1, a2, a3, d1, d2, b, t


def shot_m3(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.55))
    draw_grass(ctx)
    court3(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    a1, a2, a3, d1, d2, b, t = m3_state(lt, sh)
    looking = l2 <= lt and 0.6 < t < 2.4
    if l1 + 0.8 <= lt < l2:
        for p in ((0.32, 0.40), (0.68, 0.40)):
            arrow(ctx, straight(p, lerp(p, (0.50, 0.70), 0.7)), RED, 8, prog=eio((lt - l1 - 0.8) / 0.5))
    if looking:
        vision(ctx, a1, (0.80, 0.56), 70, 0.30, ACC, 0.28)
    if l3 <= lt:
        arrow(ctx, bez(front((0.56, 0.52)), (0.54, 0.76), (0.50, 0.95)), BLU, 9, dash=[18, 12], prog=eio((lt - l3 - 0.3) / 0.8))
    actors(ctx, [("P", a1, dict(team="Y", glow=ACC if looking else None)), ("P", a2, dict(team="Y")),
                 ("P", a3, dict(team="Y")), ("P", d1, dict(team="B")), ("P", d2, dict(team="B")), ("B", b, {})])
    if l2 <= lt and 1.2 < t < 2.6:
        say(ctx, "右！", a3, DGRN)
    if l1 + 0.4 <= lt < l2:
        k = clamp((lt - l1 - 0.4) / 0.3)
        pill(ctx, "ラインを越えるまでパスなし", 540, V.P(0.5, ML)[1] + 44, 26, (0.3, 0.35, 0.42), alpha=k)
        callout(ctx, "守りはラインを越えてOK", (0.50, 0.42), dy=-80, col=RED, size=24, alpha=k)
    if l2 <= lt and 0.5 < t < 2.3:
        callout(ctx, "ドリブルしながら見る", a1, dy=-110, col=DYEL, size=26)
    labels(ctx, lt, l2 + 0.2, l3 + 0.2)
    stamp(ctx, "攻め 1点！", lt, l2 + 4.3, DYEL, 1340, l3)
    pill(ctx, "メニュー③　ラインを越えるまでパスなしの3対2", 540, 345, 28, MGRN)


def m3_sfx(sh):
    a = sh.L(2)
    return [(a, "whistle"), (a + 2.4, "kick"), (a + 4.3, "ding")]


# ================= ポイント・声かけ =================
STILL = dict(a1=(0.50, 0.66), a2=(0.24, 0.60), a3=(0.80, 0.60), d1=(0.42, 0.56), d2=(0.58, 0.56))


def still_items(glow=None):
    s = STILL
    return [("P", s["a1"], dict(team="Y", glow=glow)), ("P", s["a2"], dict(team="Y")), ("P", s["a3"], dict(team="Y")),
            ("P", s["d1"], dict(team="B")), ("P", s["d2"], dict(team="B")), ("B", front(s["a1"]), {})]


def shot_points(ctx, lt, sh):
    V.__init__(ytop=820, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    court_lines(ctx)
    l1, l2 = sh.L(1), sh.L(2)
    if lt >= l1:
        vision(ctx, STILL["a1"], STILL["a3"], 60, 0.32, ACC, 0.25)
    actors(ctx, still_items(ACC if lt >= l1 else None))
    if lt >= l2 + 0.4:
        say(ctx, "右！", STILL["a3"], DGRN)
    cards = [(l1, "見る", ["ドリブル中に{顔を上げた}か"], YEL),
             (l2, "声", ["空いている仲間が{声で教えた}か"], (0.55, 0.8, 1.0))]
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
            if lt > t0 + 0.4:
                aa = clamp((lt - t0 - 0.4) / 0.25)
                ctx.arc(110, ry, 20, 0, 2 * math.pi); ctx.set_source_rgba(*col, aa); ctx.fill()
                text(ctx, "✓", 110, ry - 2, 28, INK, True, None, alpha=aa)
                text(ctx, r, 150, ry, 40, WHT, True, None, anchor="l", alpha=aa, maxw=860)
        y += hgt + 15
    title_card(ctx, lt, "04", "意識するポイント・声かけ", dur=0.8, col=PUR)


def shot_coach(ctx, lt, sh):
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    court_lines(ctx)
    actors(ctx, still_items())
    dim(ctx, 0.45)
    pill(ctx, "声かけは「問いかけ」で", 540, 360, 40, PUR)
    qs = QS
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
        text(ctx, q, x + 420, y + 110, 46, INK, True, None, alpha=a, hl=(0.85, 0.2, 0.25), maxw=780)


QS = ["囲まれる前、\n相手は{どこに}いた？", "空いていた子は、\n{なんて言えば}よかった？", "次は、{いつ}\n顔を上げてみる？"]


# ================= アレンジ（メニュー①） =================
def shot_arrange(ctx, lt, sh):
    l1, l2 = sh.L(1), sh.L(2)
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    court1(ctx)
    cl, cr = (GL[0], GL[1] + 0.08), (GR[0], GR[1] + 0.08)
    if lt < l2:
        k = (lt - l1 - 0.6) / 1.4
        c = (0.12, 0.52) if k < 0 else lerp(cl, cr, 0.5 - 0.5 * math.cos(math.pi * max(0.0, k)))
        d = (0.5, 0.64)
    else:
        c = kf(lt, [(l2, (0.12, 0.52)), (l2 + 0.6, cl)])
        d = (0.5, 0.86)
    if l1 + 0.6 <= lt < l2:
        arrow(ctx, straight(front(cl, (0.04, 0.02)), front(cr, (-0.04, 0.02))), PUR, 7, dash=[12, 8], head=False)
    actors(ctx, [("P", d, dict(team="Y")), ("P", PT, dict(team="Y")), ("B", front(d), {})])
    coach(ctx, c)
    pill(ctx, "負荷を上げる", 300, 370, 36, DYEL, INK, alpha=clamp((lt - l1) / 0.3))
    pill(ctx, "負荷を下げる", 780, 370, 36, BLU, alpha=clamp((lt - l2) / 0.3))
    if lt >= l1 + 0.3:
        k = clamp((lt - l1 - 0.3) / 0.25)
        panel(ctx, 50, 430, 500, 130, 0.88 * k, 22, border=YEL)
        text(ctx, "コーチが途中で\n{左右に動く}", 300, 495, 36, WHT, True, None, alpha=k, hl=YEL, maxw=460)
    if lt >= l2 + 0.3:
        k = clamp((lt - l2 - 0.3) / 0.25)
        panel(ctx, 590, 430, 440, 130, 0.88 * k, 22, border=(0.5, 0.7, 1))
        text(ctx, "コーチが{早めに}立ち\n考える時間を作る", 810, 495, 34, WHT, True, None, alpha=k, hl=(0.55, 0.8, 1.0), maxw=410)
    if lt >= sh.L(3):
        pill(ctx, "変える条件は{1つだけ}", 540, 640, 34, PUR, alpha=clamp((lt - sh.L(3)) / 0.3))
    title_card(ctx, lt, "05", "アレンジ方法", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= 改善後 =================
def shot_after(ctx, lt, sh):
    match_base(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    t0 = l1
    yp = lambda x: kf(x, [(t0, Y7_0), (l3, (0.50, 0.66))])
    y7 = yp(lt)
    b4 = kf(lt, [(t0 + 0.6, B4_0), (l3 + 1.0, (0.40, 0.60))])
    b5 = kf(lt, [(t0 + 0.6, B5_0), (l3 + 1.0, (0.62, 0.62))])
    b3 = kf(lt, [(t0 + 0.6, B3_0), (l3 + 1.0, (0.52, 0.52))])
    tp = l3 + 0.1
    if lt < tp:
        b = lead_ball(yp, lt)
    elif lt < tp + 0.8:
        b = kf(lt, [(tp, front(y7)), (tp + 0.8, front(Y10, (-0.01, -0.02)))], ease=eout)
    else:
        b = front(Y10, (-0.01, -0.02))
    if l2 <= lt < l3 + 0.6:
        vision(ctx, y7, Y10, 60, 0.30, GRN, 0.25)
    if tp <= lt < tp + 1.2:
        arrow(ctx, bez(front(y7, (0.01, 0)), (0.68, 0.64), front(Y10, (-0.03, 0.0))), ACC, 8, prog=eio((lt - tp) / 0.5))
    actors(ctx, others(extra_glow=ACC if lt > l2 + 0.6 else None) + [
        ("P", y7, dict(team="Y", num="7", glow=ACC if lt > l2 else None)),
        ("P", b4, dict(team="B", num="4")), ("P", b5, dict(team="B", num="5")), ("P", b3, dict(team="B", num="3")), ("B", b, {})])
    if l2 + 0.6 <= lt < l3 + 0.8:
        say(ctx, "右！", Y10, DGRN)
    if l2 + 0.2 < lt < l3:
        callout(ctx, "顔を上げる", y7, dy=-110, col=DGRN, size=28)
    stamp(ctx, "囲まれる前にパス！", lt, tp + 0.9, DGRN, 700)
    title_card(ctx, lt, "06", "改善後のイメージ", dur=0.7, col=(0.1, 0.6, 0.3))


# ================= まとめ =================
def shot_summary(ctx, lt, sh):
    match_base(ctx)
    actors(ctx, others() + freeze_items())
    dim(ctx, 0.62)
    cards = [(sh.L(1), "見る", "ドリブル中に\n{顔を上げられた}か", YEL),
             (sh.L(2), "声", "仲間が\n{声で教えられた}か", (0.55, 0.8, 1.0))]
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
        pill(ctx, "原因②「仲間が押し上げない」は次の動画で", 540, 1290, 32, PUR, alpha=clamp((lt - sh.L(4)) / 0.3))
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
        ("原因は、二つあります。今回は、一つ目。止めて見てみましょう。", "原因は2つ。今回は{1つ目}", 0.5),
        ("ドリブル中、七番の子が見ていたのは、足元のボールだけでした。", "見ていたのは{足元だけ}", 0.5),
        ("そのあいだに、相手が、両側から寄ってきていました。", "相手が{両側から}", 0.6, 3.0),
        ("右には、空いている仲間がいましたが、声で教えてくれる仲間は、いませんでした。", "空いていたのに{声がない}", 0.6, 4.2),
        ("大事なのは、顔を上げることと、声で教えることです。", "{顔を上げる}＋{声で教える}", 0.5, 2.8),
    ], shot_why, lead=0.9, sfx=[(0.15, "freeze")]))
    S.append(Shot("改善メニュー", [
        ("これを改善するメニューを、三つ紹介します。", "改善メニューを{3つ}紹介"),
        ("一つ目は、声で教える、ゲートドリブル。ゲートを二つ並べ、その奥に、仲間が立ちます。", "ゲート2つ＋{奥に仲間}", 0.3),
        ("ドリブルの途中で、コーチが、どちらかのゲートの前に立ちます。", "コーチが{片方をふさぐ}", 0.3, 3.0),
        ("奥の仲間は、空いているほうを、声で教えます。ドリブルする子は、顔を上げて、空いたゲートを通れば一点。", "{声}を聞いて{顔を上げる}", 0.3, 4.0),
        ("教える声と、顔を上げる習慣を、同時に作ります。", "{声}と{顔上げ}を同時に", 0.3, 2.6),
    ], shot_m1, lead=1.9))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("二つ目は、声で呼ぶ、にたいいち。攻めは、エンドラインを、ドリブルで越えたら一点。", "攻めは{ドリブルで越えて}1点", 0.3),
        ("受ける子が、声で呼んでからパスを受けて、越えたら、もう一点。ドリブルの子は、声を聞いて、顔を上げます。", "声で呼んで受けたら{もう1点}", 0.3, 4.4),
        ("守りは、奪って、スタートラインを越えれば一点です。", "守りは奪って{越えれば}1点", 0.3, 2.8),
    ], shot_m2, lead=0.2))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("三つ目は、ラインを越えるまでパスなしの、さんたいに。最初にボールを持った子は、真ん中のラインを越えるまで、パスできません。", "ラインを越えるまで{パスなし}", 0.3),
        ("守りは、ラインを越えて、取りに来てもいい。すぐに手放せないので、ドリブルしながら、周りを見て、仲間の声を聞きます。", "ドリブルしながら{周りを見る}", 0.3, 4.6),
        ("攻めは、エンドラインを越えたら一点。守りは、奪って、スタートラインを越えれば一点です。", "攻めも守りも{1点}をねらう", 0.3, 3.2),
    ], shot_m3, lead=0.2))
    S.append(Shot("ポイント・声かけ", [
        ("練習中に、意識するポイントです。", ""),
        ("見るのは、ドリブル中に、顔を上げたか。", "", 0.5, 2.8),
        ("そして、空いている仲間が、声で教えたかです。", "", 0.5, 3.2),
    ], shot_points, lead=0.9))
    S.append(Shot("ポイント・声かけ", [
        ("声かけは、答えを教えるより、問いかけで。", ""),
        ("囲まれる前、相手は、どこにいた？", "", 1.0),
        ("空いていた子は、なんて言えば、よかった？", "", 1.0),
        ("次は、いつ、顔を上げてみる？", "", 1.0),
    ], shot_coach, lead=0.3))
    S.append(Shot("アレンジ", [
        ("慣れてきたら、アレンジで負荷を変えましょう。", "慣れてきたら{負荷}を変える"),
        ("負荷を上げるなら、一つ目のメニューで、コーチが途中で、左右に動きます。", "", 0.4, 3.4),
        ("負荷を下げるなら、コーチが早めに立って、考える時間を作ります。", "", 0.4, 3.4),
        ("一度に変える条件は、一つだけにしましょう。", "", 0.4, 2.4),
    ], shot_arrange, lead=0.8))
    S.append(Shot("改善後", [
        ("練習を重ねると、試合ではこう変わります。", "試合ではこう変わる"),
        ("同じ場面。七番の子は、ドリブル中に、顔を上げます。", "ドリブル中に{顔を上げる}", 0.2, 2.6),
        ("右の仲間が、声で呼び、", "仲間が{声で呼ぶ}", 0.2, 1.8),
        ("囲まれる前に、パスを出せました。", "囲まれる前に{パス}", 0.4, 2.8),
    ], shot_after, lead=0.8))
    S.append(Shot("まとめ", [
        ("まとめです。", ""),
        ("ドリブル中に、顔を上げられたか。", "", 0.5),
        ("仲間が、声で教えられたか。", "", 0.5),
        ("この二つを、練習と試合で、見てあげてください。", "", 0.4),
        ("二つ目の原因は、次の動画で、紹介します。", "", 0.4, 2.6),
    ], shot_summary, lead=0.7, tail=1.0))
    return S


SFX = {shot_m1: m1_sfx, shot_m2: m2_sfx, shot_m3: m3_sfx}
WHOOSH = (shot_fail, shot_why, shot_m1, shot_points, shot_arrange, shot_after, shot_summary)


def run(title, shots_fn, sfx_map, whoosh, after_f, after_sfx):
    out = sys.argv[1]
    mv = Movie(title, SECTIONS, shots_fn(), out)
    mv.build()
    for s in mv.shots:
        if s.drawf in sfx_map:
            s.sfx = sfx_map[s.drawf](s)
        elif s.drawf is shot_fail:
            s.sfx = [(0.2, "whistle"), (s.L(2) + 1.2, "miss")]
        elif s.drawf is after_f:
            s.sfx = after_sfx(s)
        if s.drawf in whoosh:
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
    run(TITLE, shots, SFX, WHOOSH, shot_after, lambda s: [(s.L(3) + 0.1, "kick"), (s.L(3) + 1.0, "ding")])
