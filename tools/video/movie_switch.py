"""サッカーラボ 6本目：ボールを取られたあと、足が止まる（v001・ショート＝3分以内）
原稿：GPT案②（マスター採用）。門→ゲート表記。
使い方：VOICE_DIR=voice python movie_switch.py 出力名 [--preview|--length]
"""
import sys
from eng import *
from movie_defend import front, back, kick, actors, stamp, dim, freeze_fx, gate, dist_bar, DGRN, DYEL
from movie_odango import ring_pulse
from movie_dribble import coach, PUR
from movie_aim import lead_ball, bounds

SECTIONS = ["失敗例", "なぜ起きた？", "改善メニュー", "ポイント・声かけ", "アレンジ", "改善後", "まとめ"]
TITLE = "{取られたあと}足が止まる…原因と改善メニュー"
RED2 = (0.92, 0.32, 0.36)

# ================= 試合シーン（黄は上を攻める。自分のゴールは下） =================
Y7_0 = (0.50, 0.74)
STEAL = (0.50, 0.57)
B4_0 = (0.52, 0.48)
B4_RUN = (0.56, 0.92)
Y9, Y8, Y10, B2, B5, B3, GK = (0.60, 0.30), (0.24, 0.56), (0.80, 0.52), (0.30, 0.36), (0.72, 0.34), (0.44, 0.30), (0.5, 0.05)


def match_base(ctx, cam=(1.18, (0.52, 0.62))):
    V.set_cam(cam[0], cam[1])
    draw_grass(ctx)
    match_lines(ctx)


def others():
    return [("P", Y9, dict(team="Y", num="9")), ("P", Y8, dict(team="Y", num="8")), ("P", Y10, dict(team="Y", num="10")),
            ("P", B2, dict(team="B", num="2")), ("P", B5, dict(team="B", num="5")), ("P", B3, dict(team="B", num="3")),
            ("P", GK, dict(team="B", num="1"))]


def y7_path(t):
    return kf(t, [(0, Y7_0), (1.2, (0.50, 0.62))])


def shot_fail(ctx, lt, sh):
    match_base(ctx)
    td = sh.L(1) + 1.6                      # 取られる
    y7 = y7_path(lt) if lt < td else (0.50, 0.62)
    b4 = kf(lt, [(0, B4_0), (td - 0.6, B4_0), (td, (0.51, 0.585)), (td + 0.5, (0.54, 0.64)), (td + 2.6, B4_RUN)])
    b = lead_ball(y7_path, min(lt, 1.15)) if lt < td else lead_ball(lambda x: kf(x, [(td, (0.51, 0.585)), (td + 0.5, (0.54, 0.64)), (td + 2.6, B4_RUN)]), lt)
    actors(ctx, others() + [("P", y7, dict(team="Y", num="7", glow=RED if lt > sh.L(2) else None)),
                            ("P", b4, dict(team="B", num="4")), ("B", b, {})])
    stamp(ctx, "取られた！", lt, td + 0.1, RED, 700, sh.L(2))
    if lt > sh.L(2) + 0.3:
        callout(ctx, "その場で見送る…", y7, dy=-110, col=RED, size=32)
    title_card(ctx, lt, "01", "試合中の失敗例", dur=0.7, col=(0.75, 0.18, 0.2))


def shot_why(ctx, lt, sh):
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    z = kf(lt, [(0.2, 1.18), (1.0, 1.35)])
    f = kf(lt, [(0.2, (0.52, 0.62)), (1.0, (0.52, 0.68))])
    match_base(ctx, (z, f))
    y7 = (0.50, 0.62)
    b4a = (0.52, 0.60)
    b4 = b4a if lt < l2 else kf(lt, [(l2 + 0.2, b4a), (l2 + 1.4, (0.55, 0.84))])
    if l1 <= lt < l2:
        dist_bar(ctx, y7, b4a, GRN, prog=eio((lt - l1 - 0.2) / 0.4))
    if l2 <= lt < l3:
        dist_bar(ctx, y7, b4, RED, prog=1.0)
    if lt >= l3:
        arrow(ctx, straight(front(y7, (0.01, 0)), (0.54, 0.76)), ACC, 10, prog=eio((lt - l3 - 0.1) / 0.5))
        if lt > l3 + 1.4:
            arrow(ctx, bez(front(y7, (-0.01, 0)), (0.44, 0.74), (0.48, 0.92)), GRN, 10, dash=[20, 12], prog=eio((lt - l3 - 1.4) / 0.6))
    if lt >= l4:
        ground_ring(ctx, y7, 0.05 * (1 + 0.1 * math.sin(lt * 6)), ACC, 1.0, fill=0.2, dash=[10, 8], t=lt)
    items = others() + [("P", y7, dict(team="Y", num="7", glow=ACC if lt >= l3 else None)), ("P", b4, dict(team="B", num="4"))]
    items.append(("B", back(b4), {}))
    actors(ctx, items)
    if l1 + 0.5 <= lt < l2:
        callout(ctx, "まだ届く距離", y7, dy=-120, col=DGRN, size=32)
    if l2 + 0.8 <= lt < l3:
        callout(ctx, "止まっている間に前へ", b4, dy=-100, col=RED, size=30)
    if l3 + 0.5 <= lt:
        callout(ctx, "すぐ取り返す", (0.56, 0.74), dy=-90, col=DYEL, size=28)
    if l3 + 1.9 <= lt:
        callout(ctx, "ゴール側へ戻る", (0.44, 0.88), dy=-70, col=DGRN, size=28)
    if lt >= l4 + 0.3:
        pill(ctx, "取られた直後の{一歩目}", 540, 1250, 40, PUR)
    freeze_fx(ctx, lt, 0.15)
    title_card(ctx, lt, "02", "なぜ起きた？", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= メニュー① 奪ったら逆へ、1対1 =================
GT, GB = (0.5, 0.18), (0.5, 0.94)    # 黄が攻める上 / 青が攻める下


def court1(ctx, wb=0.16, vb=0.94):
    bounds(ctx, v0=0.14, v1=0.97)
    gate(ctx, GT[0], GT[1], 0.16, YEL)
    gate(ctx, GB[0], vb, wb, BLU)


def m1_pos(t, mode):
    y = lambda x: kf(x, [(0, (0.5, 0.86)), (1.2, (0.5, 0.62))])
    if mode == "stop":     # 取られて止まる → 青が下のゲートへ
        d = kf(t, [(0, (0.5, 0.48)), (1.0, (0.5, 0.56)), (1.4, (0.53, 0.64)), (3.0, (0.5, 0.95))])
        a = y(min(t, 1.2))
        b = lead_ball(y, t) if t < 1.2 else back(d)
        return a, d, b
    # すぐ取り返す → 黄が上のゲートへ
    d = kf(t, [(0, (0.5, 0.48)), (1.0, (0.5, 0.56)), (1.4, (0.53, 0.64)), (1.9, (0.54, 0.70)), (2.3, (0.56, 0.72))])
    a = kf(t, [(0, (0.5, 0.86)), (1.2, (0.5, 0.62)), (1.4, (0.51, 0.63)), (1.9, (0.53, 0.66)), (3.6, (0.5, 0.16))])
    if t < 1.2:
        b = lead_ball(y, t)
    elif t < 1.9:
        b = back(d)
    else:
        b = lead_ball(lambda x: kf(x, [(1.9, (0.53, 0.66)), (3.6, (0.5, 0.16))]), t)
    return a, d, b


def shot_m1(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.56))
    draw_grass(ctx)
    court1(ctx)
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    if lt < l2:
        actors(ctx, [("P", (0.5, 0.86), dict(team="Y")), ("P", (0.5, 0.48), dict(team="B")), ("B", front((0.5, 0.86)), {})])
        if lt > l1 + 0.6:
            k = clamp((lt - l1 - 0.6) / 0.3)
            pill(ctx, "黄が攻めるゲート", 540, V.P(*GT)[1] - 60, 26, DYEL, INK, alpha=k)
            pill(ctx, "青が攻めるゲート", 540, V.P(*GB)[1] + 46, 26, BLU, alpha=k)
    elif lt < l4:
        mode, rt = ("stop", l2) if lt < l3 else ("go", l3)
        t = lt - rt
        a, d, b = m1_pos(t, mode)
        actors(ctx, [("P", a, dict(team="Y", glow=RED if mode == "stop" and t > 1.3 else (ACC if mode == "go" and 1.2 < t < 2.0 else None))),
                     ("P", d, dict(team="B")), ("B", b, {})])
        if mode == "stop":
            if 1.4 < t:
                callout(ctx, "止まると…", a, col=RED, size=26)
            stamp(ctx, "青 1点！", lt, rt + 2.9, BLU, 760, l3)
        else:
            if 1.2 < t < 2.2:
                callout(ctx, "すぐ取り返す！", a, col=DGRN, size=26)
            stamp(ctx, "黄 1点！", lt, rt + 3.4, DYEL, 760)
    else:
        a, d = (0.5, 0.62), (0.53, 0.66)
        ground_ring(ctx, a, 0.05 * (1 + 0.1 * math.sin(lt * 6)), ACC, 1.0, fill=0.2, dash=[10, 8], t=lt)
        arrow(ctx, straight(front(a, (0.01, 0)), (0.53, 0.68)), ACC, 10, prog=eio((lt - l4 - 0.2) / 0.5))
        actors(ctx, [("P", a, dict(team="Y", glow=ACC)), ("P", d, dict(team="B")), ("B", back(d), {})])
        if lt > l4 + 0.5:
            callout(ctx, "取られた瞬間に動く", a, dy=-110, col=DYEL, size=28)
    pill(ctx, "メニュー①　奪ったら逆へ、1対1", 540, 345, 32, (0.12, 0.62, 0.32))
    title_card(ctx, lt, "03", "改善メニュー", "3つまとめて紹介", dur=1.6)


def m1_sfx(sh):
    a, b = sh.L(2), sh.L(3)
    return [(a, "whistle"), (a + 1.2, "pop"), (a + 2.9, "ding"), (b, "whistle"), (b + 1.2, "pop"), (b + 1.9, "pop"), (b + 3.4, "ding")]


# ================= メニュー② ボール出しからの1対1シュート =================
GOAL2 = (0.5, 0.16)
LINE_V = 0.92
P1, P2, CP2 = (0.42, 0.88), (0.58, 0.88), (0.5, 0.97)


def court2(ctx):
    bounds(ctx, v0=0.12, v1=0.97)
    mini_goal(ctx, GOAL2[0], GOAL2[1], 0.20, YEL)
    gline(ctx, wline((0.12, LINE_V), (0.88, LINE_V)), BLU, 8, 0.9, [24, 14])


def m2_pos(t):
    """コーチが転がす → 黄が先に触ってゴールへ → 青が奪ってスタートラインへ"""
    y = kf(t, [(0, P1), (0.5, P1), (1.5, (0.48, 0.60)), (2.4, (0.50, 0.42)), (2.6, (0.51, 0.41)), (4.2, (0.47, 0.70))])
    bl = kf(t, [(0, P2), (0.5, P2), (1.6, (0.54, 0.62)), (2.4, (0.51, 0.45)), (4.0, (0.52, 0.94))])
    if t < 0.5:
        b = front(CP2)
    elif t < 1.4:
        b = kf(t, [(0.5, front(CP2)), (1.4, (0.49, 0.58))], ease=eout)
    elif t < 2.4:
        b = lead_ball(lambda x: kf(x, [(1.4, (0.48, 0.61)), (2.4, (0.50, 0.42))]), t)
    else:
        b = back(bl)
    return y, bl, b


def shot_m2(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.55))
    draw_grass(ctx)
    court2(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    rt = l2
    t = max(0.0, lt - rt) if lt < l3 else 4.2
    y, bl, b = m2_pos(t)
    if lt >= l3:
        arrow(ctx, bez(front(y), (0.46, 0.80), (0.51, 0.88)), ACC, 10, dash=[20, 12], prog=eio((lt - l3 - 0.2) / 0.6))
    actors(ctx, [("P", y, dict(team="Y", glow=ACC if lt >= l3 else None)), ("P", bl, dict(team="B")), ("B", b, {})])
    coach(ctx, CP2)
    if l1 + 0.6 <= lt < l2:
        k = clamp((lt - l1 - 0.6) / 0.3)
        pill(ctx, "ゴール", 540, V.P(*GOAL2)[1] - 70, 26, DYEL, INK, alpha=k)
        pill(ctx, "スタートライン", 860, V.P(0.5, LINE_V)[1] - 40, 24, BLU, alpha=k)
    if rt + 1.5 < lt < rt + 2.4:
        callout(ctx, "先に触った", y, col=DYEL, size=26)
    stamp(ctx, "青 1点！", lt, rt + 4.0, BLU, 760, l3)
    if lt > l3 + 0.5:
        callout(ctx, "取られても、取り返しに行ける", y, dy=-110, col=DYEL, size=28)
    pill(ctx, "メニュー②　ボール出しからの1対1シュート", 540, 345, 30, (0.12, 0.62, 0.32))


def m2_sfx(sh):
    a = sh.L(2)
    return [(a + 0.5, "kick"), (a + 2.4, "pop"), (a + 4.0, "ding")]


# ================= メニュー③ 得点したら、すぐ守る2対2 =================
GTOP, GBOT = (0.5, 0.13), (0.5, 0.96)
CP3 = (0.08, 0.58)


def court3(ctx):
    bounds(ctx, v0=0.13, v1=0.96)
    mini_goal(ctx, GTOP[0], GTOP[1], 0.18, (1, 1, 1))
    mini_goal(ctx, GBOT[0], GBOT[1], 0.18, (1, 1, 1), facing=-1)


def m3_state(lt, sh):
    l2, l3 = sh.L(2), sh.L(3)
    t2, t3 = lt - l2, lt - l3
    # 黄2人：上へシュート → 下がって守る
    y1 = kf(lt, [(0, (0.42, 0.42)), (l2 + 0.6, (0.46, 0.26)), (l3 + 0.4, (0.46, 0.26)), (l3 + 2.4, (0.44, 0.70))])
    y2 = kf(lt, [(0, (0.62, 0.40)), (l2 + 0.6, (0.60, 0.30)), (l3 + 0.4, (0.60, 0.30)), (l3 + 2.2, (0.58, 0.78))])
    # 青2人：失点 → 外へ
    b1 = kf(lt, [(0, (0.46, 0.30)), (l2 + 1.4, (0.46, 0.30)), (l2 + 3.2, (0.95, 0.40))])
    b2 = kf(lt, [(0, (0.58, 0.24)), (l2 + 1.4, (0.58, 0.24)), (l2 + 3.4, (0.95, 0.50))])
    # 赤2人：待機 → 入る → 下のゴールへ
    r1 = kf(lt, [(0, (0.05, 0.42)), (l2 + 1.6, (0.05, 0.42)), (l3 + 0.2, (0.26, 0.44)), (l3 + 2.6, (0.40, 0.66))])
    r2 = kf(lt, [(0, (0.05, 0.50)), (l2 + 1.6, (0.05, 0.50)), (l3 + 0.2, (0.30, 0.56)), (l3 + 2.6, (0.36, 0.78))])
    if lt < l2:
        b = front((0.42, 0.42))
    elif lt < l2 + 0.6:
        b = kf(lt, [(l2, front((0.42, 0.42))), (l2 + 0.6, (0.50, 0.11))], ease=eout)
    elif lt < l3 + 0.3:
        b = front(CP3)
    elif lt < l3 + 1.0:
        b = kf(lt, [(l3 + 0.3, front(CP3)), (l3 + 1.0, (0.27, 0.46))], ease=eout)
    else:
        b = lead_ball(lambda x: kf(x, [(l3 + 1.0, (0.27, 0.46)), (l3 + 2.6, (0.40, 0.66))]), lt)
    return y1, y2, b1, b2, r1, r2, b


def shot_m3(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.55))
    draw_grass(ctx)
    court3(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    y1, y2, b1, b2, r1, r2, b = m3_state(lt, sh)
    if lt > l3 + 1.6:
        for p in (y1, y2):
            vision(ctx, p, b, 40, 0.3, ACC, 0.25)
    actors(ctx, [("P", y1, dict(team="Y", glow=ACC if lt > l3 + 1.0 else None)), ("P", y2, dict(team="Y", glow=ACC if lt > l3 + 1.0 else None)),
                 ("P", b1, dict(team="B")), ("P", b2, dict(team="B")),
                 ("P", r1, dict(team="R")), ("P", r2, dict(team="R")), ("B", b, {})])
    coach(ctx, CP3)
    if l1 + 0.8 <= lt < l2:
        k = clamp((lt - l1 - 0.8) / 0.3)
        pill(ctx, "黄", V.P(0.52, 0.42)[0], V.P(0.52, 0.42)[1] + 50, 26, DYEL, INK, alpha=k)
        pill(ctx, "青", V.P(0.52, 0.27)[0], V.P(0.52, 0.27)[1] - 70, 26, BLU, alpha=k)
        pill(ctx, "待機", V.P(0.05, 0.46)[0] + 60, V.P(0.05, 0.46)[1] + 60, 26, RED2, alpha=k)
    stamp(ctx, "黄 1点！", lt, l2 + 0.6, DYEL, 760, l2 + 2.2)
    if l2 + 1.8 < lt < l3:
        callout(ctx, "失点した青は交代", (0.80, 0.40), dy=-80, col=BLU, size=26)
    if l3 + 1.2 < lt:
        callout(ctx, "得点した直後に守る", y2, dy=-100, col=DGRN, size=26)
    pill(ctx, "メニュー③　得点したら、すぐ守る2対2", 540, 345, 30, (0.12, 0.62, 0.32))


def m3_sfx(sh):
    return [(sh.L(2), "kick"), (sh.L(2) + 0.6, "ding"), (sh.L(3) + 0.3, "kick")]


# ================= ポイント・声かけ =================
def shot_points(ctx, lt, sh):
    V.__init__(ytop=820, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    court1(ctx)
    l1, l2 = sh.L(1), sh.L(2)
    a, d = (0.5, 0.62), (0.53, 0.68)
    if lt >= l1:
        ground_ring(ctx, a, 0.05 * (1 + 0.1 * math.sin(lt * 6)), ACC, 1.0, fill=0.2, dash=[10, 8], t=lt)
    if lt >= l2:
        arrow(ctx, straight(front(a, (0.01, 0)), (0.53, 0.70)), ACC, 9, prog=eio((lt - l2 - 0.2) / 0.5))
        arrow(ctx, bez(front(a, (-0.01, 0)), (0.42, 0.74), (0.48, 0.90)), GRN, 9, dash=[20, 12], prog=eio((lt - l2 - 1.8) / 0.6))
    actors(ctx, [("P", a, dict(team="Y", glow=ACC if lt >= l1 else None)), ("P", d, dict(team="B")), ("B", back(d), {})])
    cards = [(l1, "見る", ["奪われた{直後の一歩}"], YEL),
             (l2, "選ぶ", ["{すぐ取り返し}に行けたか", "間に合わなければ{ゴール側へ戻れた}か"], (0.55, 0.8, 1.0))]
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
            if lt > t0 + 0.4 + i * 1.6:
                aa = clamp((lt - t0 - 0.4 - i * 1.6) / 0.25)
                ctx.arc(110, ry, 20, 0, 2 * math.pi); ctx.set_source_rgba(*col, aa); ctx.fill()
                text(ctx, "✓", 110, ry - 2, 28, INK, True, None, alpha=aa)
                text(ctx, r, 150, ry, 40, WHT, True, None, anchor="l", alpha=aa, maxw=860)
        y += hgt + 15
    title_card(ctx, lt, "04", "意識するポイント・声かけ", dur=0.8, col=PUR)


def shot_coach(ctx, lt, sh):
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    court1(ctx)
    actors(ctx, [("P", (0.5, 0.62), dict(team="Y")), ("P", (0.53, 0.68), dict(team="B")), ("B", back((0.53, 0.68)), {})])
    dim(ctx, 0.45)
    pill(ctx, "声かけは、場面に合うほうを{1つ}", 540, 360, 40, PUR)
    qs = [("相手がまだ隣なら", "いまなら、\n{ボールに届きそう}？"), ("前へ出られていたら", "どこに戻れば、\n{ゴールへの道}をふさげる？")]
    for i, (tag, q) in enumerate(qs):
        t0 = sh.L(i + 1)
        if lt < t0:
            continue
        a = clamp((lt - t0) / 0.25)
        y = 500 + i * 360 + (1 - a) * 30
        x = 90 if i % 2 == 0 else 150
        rrect(ctx, x, y, 840, 250, 40)
        ctx.set_source_rgba(1, 1, 1, 0.97 * a); ctx.fill()
        ctx.new_path(); ctx.move_to(x + 60, y + 248); ctx.line_to(x + 110, y + 248); ctx.line_to(x + 50, y + 285); ctx.close_path()
        ctx.fill()
        pill(ctx, tag, x + 30, y + 4, 26, PUR, anchor="l", alpha=a)
        text(ctx, q, x + 420, y + 135, 48, INK, True, None, alpha=a, hl=(0.85, 0.2, 0.25), maxw=780)


# ================= アレンジ =================
def shot_arrange(ctx, lt, sh):
    l1, l2 = sh.L(1), sh.L(2)
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    wb = 0.16 + 0.10 * eio((lt - l1 - 0.8) / 1.0) - 0.10 * eio((lt - l2 - 0.2) / 0.6)
    vb = 0.94 + 0.10 * eio((lt - l2 - 0.8) / 1.0)
    bounds(ctx, v0=0.14, v1=0.97 + 0.10 * eio((lt - l2 - 0.8) / 1.0))
    gate(ctx, GT[0], GT[1], 0.16, YEL)
    gate(ctx, GB[0], vb, wb, BLU)
    actors(ctx, [("P", (0.5, 0.62), dict(team="Y")), ("P", (0.53, 0.68), dict(team="B")), ("B", back((0.53, 0.68)), {})])
    pill(ctx, "負荷を上げる", 300, 370, 36, DYEL, INK, alpha=clamp((lt - l1) / 0.3))
    pill(ctx, "負荷を下げる", 780, 370, 36, BLU, alpha=clamp((lt - l2) / 0.3))
    if lt >= l1 + 0.3:
        k = clamp((lt - l1 - 0.3) / 0.25)
        panel(ctx, 50, 430, 500, 130, 0.88 * k, 22, border=YEL)
        text(ctx, "相手が攻める\nゲートを{広く}", 300, 495, 36, WHT, True, None, alpha=k, hl=YEL, maxw=460)
    if lt >= l2 + 0.3:
        k = clamp((lt - l2 - 0.3) / 0.25)
        panel(ctx, 590, 430, 440, 130, 0.88 * k, 22, border=(0.5, 0.7, 1))
        text(ctx, "ゲートを{遠く}して\n戻る時間を作る", 810, 495, 36, WHT, True, None, alpha=k, hl=(0.55, 0.8, 1.0), maxw=410)
    title_card(ctx, lt, "05", "アレンジ方法", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= 改善後 =================
def shot_after(ctx, lt, sh):
    match_base(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    td = l1 + 1.4
    y7 = y7_path(lt) if lt < td else kf(lt, [(td, (0.50, 0.62)), (l2 + 0.2, (0.50, 0.62)), (l2 + 1.0, (0.53, 0.74)), (l3 + 1.6, (0.56, 0.80))])
    bp = [(td, (0.51, 0.585)), (l2 + 0.2, (0.53, 0.63)), (l2 + 1.1, (0.58, 0.68)), (l3 + 0.6, (0.70, 0.70)), (l3 + 1.8, (0.80, 0.76))]
    b4 = kf(lt, [(0, B4_0), (td - 0.6, B4_0)] + bp)
    b = lead_ball(y7_path, min(lt, 1.15)) if lt < td else lead_ball(lambda x: kf(x, bp), lt)
    if l2 < lt < l3 + 0.4:
        arrow(ctx, bez(front((0.50, 0.62)), (0.50, 0.70), (0.53, 0.76)), GRN, 10, prog=eio((lt - l2) / 0.5))
    if l3 < lt:
        arrow(ctx, bez(front((0.58, 0.68)), (0.66, 0.66), (0.80, 0.74)), RED, 9, dash=[16, 12], prog=eio((lt - l3) / 0.6))
    actors(ctx, others() + [("P", y7, dict(team="Y", num="7", glow=ACC if lt > l2 else None)),
                            ("P", b4, dict(team="B", num="4")), ("B", b, {})])
    if l2 + 0.3 < lt < l3:
        callout(ctx, "すぐゴール側へ一歩", y7, dy=-110, col=DGRN, size=30)
    if l3 + 0.4 < lt:
        callout(ctx, "まっすぐ進めない", b4, dy=-100, col=RED, size=28)
    stamp(ctx, "進路を変えた！", lt, l3 + 1.0, DGRN, 700)
    title_card(ctx, lt, "06", "改善後のイメージ", dur=0.7, col=(0.1, 0.6, 0.3))


# ================= まとめ =================
def shot_summary(ctx, lt, sh):
    match_base(ctx)
    actors(ctx, others() + [("P", (0.50, 0.62), dict(team="Y", num="7")), ("P", (0.53, 0.63), dict(team="B", num="4")), ("B", back((0.53, 0.63)), {})])
    dim(ctx, 0.62)
    cards = [(sh.L(1), "一歩目", "取られた直後に\n{一歩動けた}か", YEL),
             (sh.L(2), "その一歩で", "相手の前進を\n{遅らせた}か", (0.55, 0.8, 1.0))]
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
        ("ドリブルで運んでいたボールを、取られてしまいました。", "ドリブル中に{取られた}", 0.3, 3.0),
        ("取られた子は、その場で、相手を見送ってしまいます。", "その場で{見送る}…", 0.3, 3.4),
    ], shot_fail, lead=0.8, tail=0.8))
    S.append(Shot("なぜ起きた？", [
        ("取られた瞬間、まだ間に合う場所は、どこだったのか。止めて見てみましょう。", "まだ間に合う場所は？", 0.5),
        ("奪われた瞬間は、まだ、横から届く距離でした。", "まだ{届く距離}だった", 0.5),
        ("でも、立ち止まっている間に、相手は前へ出てしまいました。", "止まっている間に{前へ}", 0.6),
        ("すぐ取り返しに行く道と、先に、ゴール側へ戻る道がありました。", "{取り返す}か{戻る}か", 0.6, 4.2),
        ("大事なのは、取られた直後の、一歩目です。", "大事なのは{一歩目}", 0.5, 2.8),
    ], shot_why, lead=0.9, sfx=[(0.15, "freeze")]))
    S.append(Shot("改善メニュー", [
        ("これを改善するメニューを、三つ紹介します。", "改善メニューを{3つ}紹介"),
        ("一つ目は、奪ったら逆へ、いったいいち。両はしにゲートを置き、きいろは上、青は下を攻めます。", "黄は上・青は下を攻める", 0.3),
        ("きいろが取られても、プレーは続きます。青は、下のゲートを通れば一点。", "奪った青は{下のゲート}で1点", 0.3, 3.8),
        ("きいろも、取り返して、上のゲートを通れば一点です。", "黄も{取り返せば}1点", 0.3, 4.0),
        ("取られた瞬間に、すぐ動けるかが、ポイントです。", "取られた瞬間に{動く}", 0.3, 2.8),
    ], shot_m1, lead=1.9))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("二つ目は、ボール出しからの、いったいいち、シュート。二人で横に並び、コーチが前へ、ボールを転がします。", "コーチが{前へ転がす}", 0.3),
        ("先に触った子は、ゴールへ。もう一人は、奪って、スタートラインまで運べば一点。", "奪って{スタートライン}で1点", 0.3, 4.4),
        ("先に触った子も、取られたあとに、取り返しに行けます。", "取られたあとも{プレーは続く}", 0.3, 3.0),
    ], shot_m2, lead=0.2))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("三つ目は、得点したら、すぐ守る、にたいに。両はしにミニゴールを置き、ふたり組を、三チーム作ります。", "2人組×{3チーム}", 0.3),
        ("得点したチームは残り、失点したチームと、待っていたチームが交代します。", "{得点}したチームは残る", 0.3, 3.6),
        ("コーチが、入ってきたチームへ、すぐ次のボールを入れます。得点した直後の二人が、守れるかを試します。", "得点した直後に{守れるか}", 0.3, 3.8),
    ], shot_m3, lead=0.2))
    S.append(Shot("ポイント・声かけ", [
        ("練習中に、意識するポイントです。", ""),
        ("見るのは、奪われた直後の、一歩です。", "", 0.5, 2.6),
        ("すぐ取り返しに行けたか。間に合わなければ、ゴール側へ戻れたか。", "", 0.5, 4.0),
    ], shot_points, lead=0.9))
    S.append(Shot("ポイント・声かけ", [
        ("声かけは、場面に合うほうを、一つだけ。", ""),
        ("相手がまだ隣なら、いまなら、ボールに届きそう？", "", 1.0),
        ("前へ出られていたら、どこに戻れば、ゴールへの道を、ふさげる？", "", 1.0),
    ], shot_coach, lead=0.3))
    S.append(Shot("アレンジ", [
        ("慣れてきたら、アレンジで負荷を変えましょう。", "慣れてきたら{負荷}を変える"),
        ("負荷を上げるなら、相手が攻めるゲートを、広げます。", "", 0.4, 3.2),
        ("負荷を下げるなら、ゲートを遠くにして、戻る時間を作ります。", "", 0.4, 3.4),
    ], shot_arrange, lead=0.8))
    S.append(Shot("改善後", [
        ("練習を重ねると、試合ではこう変わります。", "試合ではこう変わる"),
        ("同じ場面で、ボールを取られても、", "同じ場面で{取られても}", 0.2, 2.2),
        ("すぐに、ゴール側へ、一歩戻ります。", "すぐ{ゴール側へ一歩}", 0.2, 2.2),
        ("相手は、まっすぐ進めず、外へ向きを変えました。", "相手は{外へ}", 0.4, 3.0),
    ], shot_after, lead=0.8))
    S.append(Shot("まとめ", [
        ("まとめです。", ""),
        ("取られた直後に、一歩動けたか。", "", 0.5),
        ("その一歩で、相手の前進を、遅らせたか。", "", 0.5),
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
            s.sfx = [(0.2, "whistle"), (s.L(1) + 1.6, "miss")]
        elif s.drawf is shot_after:
            s.sfx = [(s.L(1) + 1.4, "pop"), (s.L(3) + 1.0, "ding")]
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
