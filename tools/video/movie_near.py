"""サッカーラボ：ボールを持った味方に近づきすぎる① ボールばかり見ている（v003・ショート＝3分以内）
v003：マスター指示でメニュー②を広めの鳥かご（3対1）、メニュー③をゲートありの3対1に変更。
失敗例・原因：マスター指定（ボールを持っていない時に、ボールを持っている選手に近づいてしまう／
原因①ボールばかり見て、ボール以外が見えていない）。原因②（仲間との距離）は movie_near2.py。
v002：マスター指示で原因ごとに2本に分割。メニュー①は「後ろを見る理由」がはっきりする形に、
メニュー②は「守りの位置を見て角を選ぶ」形にして、ボール以外に何を見るかを明確にした。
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
TITLE = "{ボールを持った味方}に近づきすぎる…原因①と改善メニュー"
MGRN = (0.12, 0.62, 0.32)

# ================= 試合シーン（黄は上を攻める。原因①②で共通） =================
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


def frozen():
    return others() + [("P", Y7, dict(team="Y", num="7")), ("P", B5_1, dict(team="B", num="5")),
                       ("P", B4_1, dict(team="B", num="4")), ("B", front(Y7, (-0.01, -0.025)), {})]


def shot_why(ctx, lt, sh):
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    z = kf(lt, [(0.2, 1.2), (1.0, 1.32)])
    match_base(ctx, (z, (0.55, 0.52)))
    if l1 <= lt < l2:
        vision(ctx, Y9_1, Y7, 22, 0.20, RED, 0.35)
    if l2 <= lt < l3:
        ring_pulse(ctx, B5_1, lt, RED, r=0.05)
        ring_pulse(ctx, SPACE, lt, RED, r=0.08)
    if lt >= l3:
        vision(ctx, Y9_1, (0.40, 0.42), 80, 0.28, GRN, 0.22)
        ring_pulse(ctx, SPACE, lt, GRN, r=0.08)
        arrow(ctx, bez(front(Y9_1, (-0.01, 0)), (0.50, 0.44), front(SPACE, (0.02, 0.01))), GRN, 9, dash=[20, 12],
              prog=eio((lt - l3 - 0.8) / 0.7))
    actors(ctx, frozen() + [("P", Y9_1, dict(team="Y", num="9", glow=ACC if lt >= l1 else None))])
    if l1 + 0.5 <= lt < l2:
        callout(ctx, "見ていたのはボールだけ", Y9_1, dy=-110, col=RED, size=28)
    if l2 + 0.5 <= lt < l3:
        callout(ctx, "見えていない", SPACE, dy=-90, col=RED, size=28)
    if l3 + 0.8 <= lt:
        callout(ctx, "見えていれば動ける", SPACE, dy=-90, col=DGRN, size=28)
    if lt >= l4 + 0.3:
        pill(ctx, "待つ間も{ボール以外}を見る", 540, 1250, 40, PUR)
    freeze_fx(ctx, lt, 0.15)
    title_card(ctx, lt, "02", "なぜ起きた？", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= メニュー① 後ろを見てから受けるパス =================
R0, PS = (0.50, 0.60), (0.50, 0.90)
GL1, GR1 = (0.32, 0.30), (0.68, 0.30)


def court1(ctx):
    gate(ctx, GL1[0], GL1[1], 0.14, WHT)
    gate(ctx, GR1[0], GR1[1], 0.14, WHT)


def m1_cycle(t, coach_left):
    """t：サイクル内の時間。0〜1.0 後ろを見る、1.0〜1.8 パス、1.8〜 ターンして空いたゲートへ"""
    goal = GR1 if coach_left else GL1
    rp = lambda x: kf(x, [(1.8, R0), (2.2, (0.50 + (goal[0] - 0.5) * 0.3, 0.52)), (3.4, (goal[0], 0.22))])
    r = rp(t)
    if t < 1.0:
        b = front(PS, (0, -0.02))
    elif t < 1.8:
        b = kf(t, [(1.0, front(PS, (0, -0.02))), (1.8, back(R0))], ease=eout)
    else:
        b = lead_ball(rp, t)
    return r, b


def shot_m1(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.56))
    draw_grass(ctx)
    court1(ctx)
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    if lt < l3:
        cl = True
        t = lt - l2 if lt >= l2 else -1
    else:
        cl = False
        t = lt - l3
    cpos = (GL1[0], GL1[1] + 0.07) if cl else (GR1[0], GR1[1] + 0.07)
    if lt >= l3:
        cpos = kf(lt, [(l3, (GL1[0], GL1[1] + 0.07)), (l3 + 0.8, (GR1[0], GR1[1] + 0.07))])
    if t < 0:
        r, b = R0, front(PS, (0, -0.02))
    else:
        r, b = m1_cycle(t, cl)
    look = 0 <= t < 1.1
    if look:
        vision(ctx, r, cpos, 40, 0.34, ACC, 0.32)
    actors(ctx, [("P", r, dict(team="Y", glow=ACC if look else None)), ("P", PS, dict(team="Y")), ("B", b, {})])
    coach(ctx, cpos)
    if l1 + 0.6 <= lt < l2:
        k = clamp((lt - l1 - 0.6) / 0.3)
        callout(ctx, "後ろにゲート2つ", (0.5, 0.30), dy=-60, col=(0.3, 0.35, 0.42), size=26, alpha=k)
    if 0.2 <= t < 1.1:
        callout(ctx, "肩ごしに後ろを見る", r, dy=-110, col=DYEL, size=26)
    if l2 <= lt < l3:
        stamp(ctx, "空いたゲートで1点！", lt, l2 + 3.4, DGRN, 1340, l3)
    if l3 <= lt < l4:
        stamp(ctx, "空いたゲートで1点！", lt, l3 + 3.4, DGRN, 1340, l4)
    if lt >= l4:
        pill(ctx, "ボール以外を{見る理由}がわかる", 540, 1340, 36, PUR, alpha=clamp((lt - l4) / 0.3))
    pill(ctx, "メニュー①　後ろを見てから受けるパス", 540, 345, 30, MGRN)
    title_card(ctx, lt, "03", "改善メニュー", "3つまとめて紹介", dur=1.6)


def m1_sfx(sh):
    return [(sh.L(2) + 1.0, "kick"), (sh.L(2) + 3.4, "ding"), (sh.L(3) + 1.0, "kick"), (sh.L(3) + 3.4, "ding")]


# ================= メニュー② 広めの鳥かご（3対1） =================
TL, TR, BL, BR = (0.40, 0.36), (0.66, 0.36), (0.26, 0.82), (0.76, 0.70)   # 立つ場所（角ではない）
DBLK = (0.33, 0.60)        # BL→TL のコースに立つ守り
BOX = [(0.14, 0.26), (0.86, 0.26), (0.86, 0.92), (0.14, 0.92)]


def square(ctx, s=1.0, alpha=1.0):
    c = (0.5, 0.58)
    pts = [(c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s) for p in BOX]
    for p in pts:
        cone(ctx, p[0], p[1], alpha=alpha)
    gline(ctx, pts + [pts[0]], WHT, 4, 0.45 * alpha, [12, 12])


def lane(ctx, a, b, ok, k=1.0):
    gline(ctx, wline(a, b), GRN if ok else RED, 7, 0.85 * k, None if ok else [14, 10])
    if not ok:
        m = lerp(a, b, 0.5)
        x, y = V.P(*m)
        text(ctx, "×", x + 34, y, 52, RED, True, INK, alpha=k)


def m2_state(lt, sh):
    l2, l3, l4 = sh.L(2), sh.L(3), sh.L(4)
    bl = front(BL, (0.01, -0.02))
    if lt < l3:
        return TL, BR, DBLK, bl
    if lt < l4:          # いい例：TL → TR へ動いて受ける
        t = lt - l3
        a2 = kf(t, [(0.2, TL), (1.4, TR)])
        if t < 1.6:
            b = bl
        else:
            b = kf(t, [(1.6, bl), (2.4, front(TR, (-0.01, -0.02)))], ease=eout)
        return a2, BR, DBLK, b
    t = lt - l4          # 悪い例：消された TL に残る → 奪われて外へ
    d = kf(t, [(0.6, DBLK), (1.0, (0.31, 0.66)), (2.4, (0.06, 0.62))])
    if t < 0.4:
        b = bl
    elif t < 1.0:
        b = kf(t, [(0.4, bl), (1.0, (0.31, 0.69))])
    else:
        b = lead_ball(lambda x: kf(x, [(1.0, (0.31, 0.66)), (2.4, (0.06, 0.62))]), t)
    return TL, BR, d, b


def shot_m2(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.58))
    draw_grass(ctx)
    square(ctx)
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    a2, a3, d, b = m2_state(lt, sh)
    if l2 <= lt < l3:
        k = clamp((lt - l2 - 0.8) / 0.3)
        lane(ctx, BL, TL, False, k)
        lane(ctx, BL, BR, True, k)
        vision(ctx, TL, DBLK, 36, 0.24, ACC, 0.32)
    if l3 <= lt < l4:
        lane(ctx, BL, TR, True, clamp((lt - l3 - 1.2) / 0.3))
        if lt < l3 + 1.4:
            arrow(ctx, straight(front(TL, (0.03, 0)), front(TR, (-0.04, 0))), GRN, 9, prog=eio((lt - l3) / 0.8), dash=[18, 12])
    actors(ctx, [("P", BL, dict(team="Y")), ("P", a2, dict(team="Y", glow=ACC if l2 <= lt < l4 else (RED if lt >= l4 else None))),
                 ("P", a3, dict(team="Y")), ("P", d, dict(team="B")), ("B", b, {})])
    if l1 + 0.6 <= lt < l2:
        k = clamp((lt - l1 - 0.6) / 0.3)
        pill(ctx, "広い四角で3対1", 540, V.P(0.5, 0.92)[1] + 40, 26, (0.3, 0.35, 0.42), alpha=k)
    if l2 + 0.4 <= lt < l3:
        callout(ctx, "守りの位置を見る", TL, dy=-110, col=DYEL, size=26)
        callout(ctx, "消されている", DBLK, dy=-90, col=RED, size=24)
    if l3 + 0.4 <= lt < l4:
        callout(ctx, "消されない場所へ", a2, dy=-110, col=DGRN, size=26)
        stamp(ctx, "5本つないで1点", lt, l3 + 2.6, DYEL, 1340, l4)
    if l4 + 0.2 <= lt:
        callout(ctx, "消された場所に残ると…", TL, dy=-110, col=RED, size=26)
        stamp(ctx, "守り 1点！", lt, l4 + 2.5, BLU, 1340)
    pill(ctx, "メニュー②　広めの鳥かご（3対1）", 540, 345, 30, MGRN)


def m2_sfx(sh):
    a, b = sh.L(3), sh.L(4)
    return [(a + 1.6, "kick"), (a + 2.6, "ding"), (b + 0.4, "kick"), (b + 1.0, "pop"), (b + 2.5, "ding")]


# ================= メニュー③ 空いているゲートで受ける3対1 =================
# v003：マスター指示で守りを1人に（②の鳥かごにゲートを置いた形）
GL3, GR3 = (0.32, 0.54), (0.68, 0.54)


def court3(ctx):
    bounds(ctx, v0=0.16, v1=0.94)
    gline(ctx, wline((0.12, 0.94), (0.88, 0.94)), BLU, 9, 0.9)
    gate(ctx, GL3[0], GL3[1], 0.14, WHT)
    gate(ctx, GR3[0], GR3[1], 0.14, WHT)


def m3_state(lt, sh):
    t = max(0.0, lt - sh.L(2))
    a1 = kf(t, [(0, (0.50, 0.84)), (1.4, (0.56, 0.72))])
    a2 = (0.24, 0.70)
    a3 = kf(t, [(0, (0.40, 0.42)), (0.4, (0.40, 0.42)), (1.6, (0.68, 0.40)), (3.0, (0.70, 0.38))])
    d1 = kf(t, [(0, (0.33, 0.60)), (1.0, (0.32, 0.58))])
    if t < 1.4:
        b = lead_ball(lambda x: kf(x, [(0, (0.50, 0.84)), (1.4, (0.56, 0.72))]), t)
    elif t < 2.4:
        b = kf(t, [(1.4, front((0.56, 0.72))), (2.4, back((0.68, 0.40)))], ease=eout)
    else:
        b = back(a3)
    return a1, a2, a3, d1, b, t


def shot_m3(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.55))
    draw_grass(ctx)
    court3(ctx)
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    a1, a2, a3, d1, b, t = m3_state(lt, sh)
    if l2 <= lt and 0.2 < t < 1.4:
        vision(ctx, a3, (0.40, 0.62), 70, 0.24, ACC, 0.28)
    if l3 <= lt:
        arrow(ctx, bez(front((0.32, 0.58)), (0.36, 0.80), (0.40, 0.95)), BLU, 9, dash=[18, 12], prog=eio((lt - l3 - 0.3) / 0.8))
    actors(ctx, [("P", a1, dict(team="Y")), ("P", a2, dict(team="Y")), ("P", a3, dict(team="Y", glow=ACC if l2 <= lt else None)),
                 ("P", d1, dict(team="B")), ("B", b, {})])
    if l2 <= lt and 0.4 < t < 1.6:
        callout(ctx, "守りがいないゲートは？", a3, dy=-100, col=DYEL, size=26)
    if l2 <= lt < l3 and t > 1.0:
        callout(ctx, "ゲートに守り", d1, dy=-90, col=RED, size=24)
    stamp(ctx, "攻め 1点！", lt, l2 + 2.5, DYEL, 1340, l3)
    if l3 + 0.2 <= lt:
        k = clamp((lt - l3 - 0.2) / 0.3)
        pill(ctx, "守り：奪って越えたら1点", 540, V.P(0.5, 0.94)[1] + 46, 26, BLU, alpha=k)
    if l4 + 0.3 <= lt:
        pill(ctx, "{守り}と{ゲート}を見ないと点が取れない", 540, 1340, 34, PUR, alpha=clamp((lt - l4 - 0.3) / 0.3))
    pill(ctx, "メニュー③　空いているゲートで受ける3対1", 540, 345, 30, MGRN)


def m3_sfx(sh):
    a = sh.L(2)
    return [(a + 1.4, "kick"), (a + 2.5, "ding")]


# ================= ポイント・声かけ =================
def shot_points(ctx, lt, sh):
    V.__init__(ytop=820, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    square(ctx)
    l1, l2 = sh.L(1), sh.L(2)
    if lt >= l1:
        vision(ctx, TL, DBLK, 36, 0.24, ACC, 0.30)
    if lt >= l2:
        lane(ctx, BL, TR, True, clamp((lt - l2 - 0.4) / 0.3))
    a2 = TL if lt < l2 + 0.4 else kf(lt, [(l2 + 0.4, TL), (l2 + 1.4, TR)])
    actors(ctx, [("P", BL, dict(team="Y")), ("P", a2, dict(team="Y", glow=ACC if lt >= l1 else None)), ("P", BR, dict(team="Y")),
                 ("P", DBLK, dict(team="B")), ("B", front(BL, (0.01, -0.02)), {})])
    cards = [(l1, "見る", ["ボールを待つ間、{守りの位置}も見ているか"], YEL),
             (l2, "動く", ["守りに{消されない}場所へ動けたか"], (0.55, 0.8, 1.0))]
    y = 330
    for t0, head, rows, col in cards:
        if lt < t0:
            continue
        a2_ = clamp((lt - t0) / 0.3)
        hgt = 60 + 72 * len(rows)
        panel(ctx, 50, y, 980, hgt, 0.88 * a2_, 26, border=col)
        pill(ctx, head, 80, y + 2, 30, shade(col, 0.75), INK, anchor="l", alpha=a2_)
        for i, r in enumerate(rows):
            ry = y + 74 + i * 72
            if lt > t0 + 0.4:
                aa = clamp((lt - t0 - 0.4) / 0.25)
                ctx.arc(110, ry, 20, 0, 2 * math.pi); ctx.set_source_rgba(*col, aa); ctx.fill()
                text(ctx, "✓", 110, ry - 2, 28, INK, True, None, alpha=aa)
                text(ctx, r, 150, ry, 38, WHT, True, None, anchor="l", alpha=aa, maxw=860)
        y += hgt + 15
    title_card(ctx, lt, "04", "意識するポイント・声かけ", dur=0.8, col=PUR)


QS = ["ボールのほかに、\n{何が}見えた？", "守りは、\n{どこに}いた？", "そこにいたら、\n{パスはもらえる}？"]


def bubbles(ctx, lt, sh, qs):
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


def shot_coach(ctx, lt, sh):
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    square(ctx)
    actors(ctx, [("P", BL, dict(team="Y")), ("P", TL, dict(team="Y")), ("P", BR, dict(team="Y")),
                 ("P", DBLK, dict(team="B")), ("B", front(BL, (0.01, -0.02)), {})])
    dim(ctx, 0.45)
    pill(ctx, "声かけは「問いかけ」で", 540, 360, 40, PUR)
    bubbles(ctx, lt, sh, QS)


# ================= アレンジ（メニュー②） =================
def shot_arrange(ctx, lt, sh):
    l1, l2 = sh.L(1), sh.L(2)
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    s = 1.0 - 0.25 * eio((lt - l1 - 0.8) / 1.0) + 0.45 * eio((lt - l2 - 0.8) / 1.0)
    square(ctx, s)
    c = (0.5, 0.58)
    sc = lambda p: (c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s)
    actors(ctx, [("P", sc(BL), dict(team="Y")), ("P", sc(TR), dict(team="Y")), ("P", sc(BR), dict(team="Y")),
                 ("P", sc(DBLK), dict(team="B")), ("B", front(sc(BL), (0.01, -0.02)), {})])
    pill(ctx, "負荷を上げる", 300, 370, 36, DYEL, INK, alpha=clamp((lt - l1) / 0.3))
    pill(ctx, "負荷を下げる", 780, 370, 36, BLU, alpha=clamp((lt - l2) / 0.3))
    if lt >= l1 + 0.3:
        k = clamp((lt - l1 - 0.3) / 0.25)
        panel(ctx, 50, 430, 500, 130, 0.88 * k, 22, border=YEL)
        text(ctx, "四角を{せまく}", 300, 495, 38, WHT, True, None, alpha=k, hl=YEL, maxw=460)
    if lt >= l2 + 0.3:
        k = clamp((lt - l2 - 0.3) / 0.25)
        panel(ctx, 590, 430, 440, 130, 0.88 * k, 22, border=(0.5, 0.7, 1))
        text(ctx, "四角を{広く}して\n見る時間を作る", 810, 495, 34, WHT, True, None, alpha=k, hl=(0.55, 0.8, 1.0), maxw=410)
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
        vision(ctx, (0.40, 0.47), (0.36, 0.40), 80, 0.22, GRN, 0.25)
    if l2 < lt < l3 + 0.4:
        arrow(ctx, straight(front((0.40, 0.47), (-0.01, 0)), front(SPACE, (0.0, 0.02))), GRN, 9, prog=eio((lt - l2) / 0.6), dash=[16, 12])
    if l3 < lt < tp + 1.2:
        arrow(ctx, bez(front(Y7, (-0.02, -0.01)), (0.55, 0.50), front(SPACE, (0.03, 0.02))), ACC, 8, prog=eio((lt - l3) / 0.5))
    actors(ctx, others() + [("P", Y7, dict(team="Y", num="7")), ("P", y9, dict(team="Y", num="9", glow=ACC if lt > l2 else None)),
                            ("P", b5, dict(team="B", num="5")), ("P", b4, dict(team="B", num="4")), ("B", b, {})])
    if l1 + 0.5 < lt < l2:
        callout(ctx, "守りと空いた場所を見る", (0.40, 0.47), dy=-110, col=DGRN, size=28)
    if l2 + 0.6 < lt < l3:
        callout(ctx, "空いた場所へ", y9, dy=-110, col=DGRN, size=28)
    stamp(ctx, "パスがつながった！", lt, tp + 1.0, DGRN, 700)
    title_card(ctx, lt, "06", "改善後のイメージ", dur=0.7, col=(0.1, 0.6, 0.3))


# ================= まとめ =================
def summary_frame(ctx, lt, sh, cards, tail):
    match_base(ctx)
    actors(ctx, frozen() + [("P", Y9_1, dict(team="Y", num="9"))])
    dim(ctx, 0.62)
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
        pill(ctx, tail, 540, 1290, 30, PUR, alpha=clamp((lt - sh.L(4)) / 0.3))
    title_card(ctx, lt, "07", "まとめ", dur=0.6, col=MGRN)


def shot_summary(ctx, lt, sh):
    summary_frame(ctx, lt, sh, [(sh.L(1), "見る", "ボール以外も\n{見えていた}か", YEL),
                                (sh.L(2), "動く", "守りを見て\n{消されない場所}へ動けたか", (0.55, 0.8, 1.0))],
                  "原因②「仲間との距離」は次の動画で")


# ================= 台本 =================
def shots():
    S = []
    S.append(Shot("失敗例", [
        ("試合でよくある、この場面。", "試合でよくある場面"),
        ("右で、七番がボールを持つと、九番の子が、ボールに近づいていきます。", "ボールを持った味方に{近づく}", 0.3, 3.4),
        ("相手もついてきて、パスを出す先がなくなり、取られてしまいました。", "出す先がなく{取られた}", 0.3, 3.6),
    ], shot_fail, lead=0.8, tail=0.8))
    S.append(Shot("なぜ起きた？", [
        ("原因は、二つあります。今回は、一つ目。止めて見てみましょう。", "原因は2つ。今回は{1つ目}", 0.5),
        ("九番の子が見ていたのは、ボールだけでした。", "見ていたのは{ボールだけ}", 0.5),
        ("マークしている相手も、空いているスペースも、見えていません。", "相手も空いた場所も{見えていない}", 0.6, 3.4),
        ("見えていれば、空いている場所へ、動けたはずです。", "見えていれば{動けた}", 0.6, 3.0),
        ("大事なのは、待つ間も、ボール以外を見ることです。", "待つ間も{ボール以外}を見る", 0.5, 2.6),
    ], shot_why, lead=0.9, sfx=[(0.15, "freeze")]))
    S.append(Shot("改善メニュー", [
        ("これを改善するメニューを、三つ紹介します。", "改善メニューを{3つ}紹介"),
        ("一つ目は、後ろを見てから受けるパス。受ける子の後ろに、ゲートを二つ置き、コーチが、どちらかの前に立ちます。", "後ろに{ゲート2つ}", 0.3),
        ("ボールが来る前に、肩ごしに、後ろを見ます。コーチがいないほうのゲートへ、ターンして通れば一点。", "肩ごしに{後ろを見る}", 0.3, 4.0),
        ("コーチは毎回、立つ場所を変えます。見ていないと、どちらへ行くか、わかりません。", "見ていないと{わからない}", 0.3, 3.6),
        ("見る理由が、はっきりします。", "見る{理由}がはっきりする", 0.3, 2.2),
    ], shot_m1, lead=1.9))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("二つ目は、広めの、鳥かご。広い四角の中で、さんたいいちの、パス回しをします。", "広い四角で{3対1}", 0.3),
        ("見るのは、守りの位置。ボールと自分の間に、守りがいたら、パスは通りません。", "見るのは{守りの位置}", 0.3, 3.8),
        ("守りに消されない場所へ動いて、受けます。五本つないだら一点。", "消されない{場所へ動く}", 0.3, 3.6),
        ("消された場所に残ると、奪われます。守りは、四角の外へ出れば一点。", "守りは奪って{外へ}で1点", 0.3, 3.2),
    ], shot_m2, lead=0.2))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("三つ目は、空いているゲートで受ける、さんたいいち。鳥かごの中に、ゲートを二つ置きます。", "鳥かごに{ゲート2つ}", 0.3),
        ("攻めは、ゲートを通ったパスを、仲間が受けたら一点。守りが立っていないゲートを探して、その先へ動きます。", "{守りがいない}ゲートの先へ", 0.3, 4.0),
        ("守りは、奪って、スタートラインを越えれば一点です。", "守りは奪って{越えれば}1点", 0.3, 2.8),
        ("守りとゲートを見ないと、点が取れません。", "{守りとゲート}を見る", 0.3, 2.4),
    ], shot_m3, lead=0.2))
    S.append(Shot("ポイント・声かけ", [
        ("練習中に、意識するポイントです。", ""),
        ("見るのは、ボールを待つ間に、守りの位置も見ているか。", "", 0.5, 3.0),
        ("そして、守りに消されない場所へ、動けたかです。", "", 0.5, 3.4),
    ], shot_points, lead=0.9))
    S.append(Shot("ポイント・声かけ", [
        ("声かけは、答えを教えるより、問いかけで。", ""),
        ("ボールのほかに、何が見えた？", "", 1.0),
        ("守りは、どこにいた？", "", 1.0),
        ("そこにいたら、パスはもらえる？", "", 1.0),
    ], shot_coach, lead=0.3))
    S.append(Shot("アレンジ", [
        ("慣れてきたら、アレンジで負荷を変えましょう。", "慣れてきたら{負荷}を変える"),
        ("負荷を上げるなら、鳥かごの四角を、せまく。", "", 0.4, 2.6),
        ("負荷を下げるなら、四角を広くして、見る時間を作ります。", "", 0.4, 3.2),
        ("一度に変える条件は、一つだけにしましょう。", "", 0.4, 2.4),
    ], shot_arrange, lead=0.8))
    S.append(Shot("改善後", [
        ("練習を重ねると、試合ではこう変わります。", "試合ではこう変わる"),
        ("同じ場面。九番の子は、守りと、空いている場所を見て、", "{守り}と{空いた場所}を見る", 0.2, 2.6),
        ("空いているスペースへ、動きます。", "空いた場所へ{動く}", 0.2, 2.2),
        ("七番は、そこへパス。離れた場所で、受けられました。", "離れた場所で{受けられた}", 0.4, 2.8),
    ], shot_after, lead=0.8))
    S.append(Shot("まとめ", [
        ("まとめです。", ""),
        ("ボール以外も、見えていたか。", "", 0.5),
        ("守りを見て、消されない場所へ、動けたか。", "", 0.5),
        ("この二つを、練習と試合で、見てあげてください。", "", 0.4),
        ("二つ目の原因、仲間との距離は、次の動画で、紹介します。", "", 0.4, 2.8),
    ], shot_summary, lead=0.7, tail=1.0))
    return S


SFX = {shot_m1: m1_sfx, shot_m2: m2_sfx, shot_m3: m3_sfx}
WHOOSH = (shot_fail, shot_why, shot_m1, shot_points, shot_arrange, shot_after, shot_summary)


def run(title, shots_fn, sfx_map, whoosh, after_f):
    out = sys.argv[1]
    mv = Movie(title, SECTIONS, shots_fn(), out)
    mv.build()
    for s in mv.shots:
        if s.drawf in sfx_map:
            s.sfx = sfx_map[s.drawf](s)
        elif s.drawf is shot_fail:
            s.sfx = [(0.2, "whistle"), (s.L(2) + 1.4, "miss")]
        elif s.drawf is after_f:
            s.sfx = [(s.L(3) + 0.3, "kick"), (s.L(3) + 1.3, "ding")]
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
    run(TITLE, shots, SFX, WHOOSH, shot_after)
