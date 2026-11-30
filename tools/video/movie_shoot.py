"""サッカーラボ 7本目：ゴール前まで行けたのに、足にうまく当たらない（v001・ショート＝3分以内）
原稿：GPT案⑥（マスター採用）。門→ゲート表記。
使い方：VOICE_DIR=voice python movie_shoot.py 出力名 [--preview|--length]
"""
import sys
from eng import *
from movie_defend import front, back, kick, actors, stamp, dim, freeze_fx, gate, dist_bar, DGRN, DYEL
from movie_odango import ring_pulse
from movie_dribble import coach, PUR
from movie_aim import lead_ball, bounds

SECTIONS = ["失敗例", "なぜ起きた？", "改善メニュー", "ポイント・声かけ", "アレンジ", "改善後", "まとめ"]
TITLE = "{シュートが}足にうまく当たらない…原因と改善メニュー"

# ================= 試合シーン（右から斜めのパス → ゴール前に走り込む） =================
Y10_0 = (0.80, 0.30)
Y7_0 = (0.44, 0.50)
MEET = (0.515, 0.215)                 # ボールが来る場所
Y9, Y8, B2, B5, B3, B4, GK = (0.30, 0.34), (0.40, 0.62), (0.34, 0.24), (0.64, 0.20), (0.70, 0.40), (0.56, 0.44), (0.5, 0.05)
BAD = [(0.455, 0.42), (0.47, 0.36), (0.485, 0.30), (0.50, 0.245)]          # 同じ大きさの歩幅のまま
GOOD = [(0.455, 0.42), (0.47, 0.36), (0.478, 0.32), (0.484, 0.29), (0.488, 0.265)]  # 最後の二歩を小さく


def match_base(ctx, cam=(1.5, (0.52, 0.30))):
    V.set_cam(cam[0], cam[1])
    draw_grass(ctx)
    match_lines(ctx)


def others():
    return [("P", Y9, dict(team="Y", num="9")), ("P", Y8, dict(team="Y", num="8")),
            ("P", B2, dict(team="B", num="2")), ("P", B5, dict(team="B", num="5")), ("P", B3, dict(team="B", num="3")),
            ("P", B4, dict(team="B", num="4")), ("P", GK, dict(team="B", num="1"))]


def steps(ctx, pts, n, col=WHT, a=0.8, hi=None):
    """足あと（歩幅の目印）"""
    for i, p in enumerate(pts[:n]):
        x, y = V.P(*p)
        s = V.s(p[1])
        c = hi if (hi and i >= len(pts) - 2) else col
        ctx.save(); ctx.translate(x + (8 if i % 2 else -8) * s, y); ctx.scale(1, 0.5)
        ctx.arc(0, 0, 11 * s, 0, 2 * math.pi); ctx.restore()
        ctx.set_source_rgba(*c, a); ctx.fill()


def run_path(pts, t0, t1):
    keys = [(t0 + (t1 - t0) * i / (len(pts) - 1), p) for i, p in enumerate(pts)]
    return lambda t: kf(t, [(t0 - 0.6, Y7_0)] + keys, ease=lambda x: x)


def shot_fail(ctx, lt, sh):
    match_base(ctx)
    tk = sh.L(2) + 1.3                      # 足に当たる
    tp = tk - 1.7                           # 10番のパス
    f = run_path(BAD, tk - 1.6, tk)
    y7 = f(lt)
    if lt < tp:
        b = front(Y10_0, (-0.02, 0))
    elif lt < tk:
        b = kf(lt, [(tp, front(Y10_0, (-0.02, 0))), (tk, (0.515, 0.225))], ease=lambda x: x)
    else:
        b = kf(lt, [(tk, (0.515, 0.225)), (tk + 0.8, (0.66, 0.24))], ease=eout)
    n = sum(1 for i in range(len(BAD)) if lt >= tk - 1.6 + 1.6 * i / (len(BAD) - 1))
    steps(ctx, BAD, n, a=0.6)
    if sh.L(1) + 0.3 < lt < tk:
        arrow(ctx, straight(front(Y7_0), (0.51, 0.25)), GRN, 9, dash=[20, 12], prog=eio((lt - sh.L(1) - 0.3) / 0.6), alpha=0.8)
    actors(ctx, others() + [("P", Y10_0, dict(team="Y", num="10")), ("P", y7, dict(team="Y", num="7")), ("B", b, {})])
    if sh.L(1) + 0.6 < lt < tk:
        callout(ctx, "いい場所に走れた", y7, dy=-110, col=DGRN, size=30)
    if tk + 0.2 < lt:
        callout(ctx, "足先でかすった…", (0.64, 0.24), dy=-90, col=RED, size=30)
    stamp(ctx, "横へ転がった！", lt, tk + 0.5, RED, 1150)
    title_card(ctx, lt, "01", "試合中の失敗例", dur=0.7, col=(0.75, 0.18, 0.2))


def shot_why(ctx, lt, sh):
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    z = kf(lt, [(0.2, 1.5), (1.0, 2.3)])
    f = kf(lt, [(0.2, (0.52, 0.30)), (1.0, (0.50, 0.30))])
    match_base(ctx, (z, f))
    y7, bl = BAD[-1], (0.515, 0.225)
    if l1 <= lt:
        steps(ctx, BAD, len(BAD), a=0.85, hi=(RED if lt >= l2 else None))
    else:
        steps(ctx, BAD, len(BAD), a=0.6)
    if l3 <= lt:
        dist_bar(ctx, front(y7, (0.0, -0.012)), bl, RED, prog=eio((lt - l3 - 0.2) / 0.4))
    if l4 <= lt:
        ring_pulse(ctx, BAD[-1], lt, ACC, 1.0, 0.03)
    actors(ctx, others() + [("P", y7, dict(team="Y", num="7", glow=ACC if lt >= l1 else None)), ("B", bl, {})])
    if l1 + 0.6 <= lt < l2:
        callout(ctx, "いい場所に走れた", y7, dy=-150, col=DGRN, size=34)
    if l2 + 0.5 <= lt < l4:
        callout(ctx, "歩幅が同じまま", BAD[1], dy=-80, col=RED, size=32)
    if l3 + 0.6 <= lt < l4:
        callout(ctx, "ボールが近すぎる", bl, dy=-110, col=RED, size=32)
    if lt >= l4 + 0.3:
        pill(ctx, "直したいのは{最後の一歩}", 540, 1250, 40, PUR)
    freeze_fx(ctx, lt, 0.15)
    title_card(ctx, lt, "02", "なぜ起きた？", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= メニュー① 歩いて、横パスをゲートへ =================
G1 = (0.5, 0.30)
CP1 = (0.86, 0.60)
K1 = (0.5, 0.90)


def shot_m1(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.56))
    draw_grass(ctx)
    bounds(ctx)
    gate(ctx, *G1, 0.30, YEL)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    rp = l1 + 2.6                     # コーチが転がす
    tk = rp + 3.0                     # 蹴る
    kpts = [(0.5, 0.86), (0.495, 0.78), (0.49, 0.71), (0.488, 0.665), (0.486, 0.64)]
    k = run_path(kpts, rp + 0.6, tk)(lt) if lt > rp + 0.6 else K1
    if lt < rp:
        b = front(CP1, (-0.03, 0))
    elif lt < tk:
        b = kf(lt, [(rp, front(CP1, (-0.03, 0))), (tk, (0.515, 0.60))], ease=lambda x: x)
    else:
        b = kf(lt, [(tk, (0.515, 0.60)), (tk + 0.9, (0.50, 0.22))], ease=eout)
    if lt > rp + 0.6:
        n = sum(1 for i in range(len(kpts)) if lt >= rp + 0.6 + (tk - rp - 0.6) * i / (len(kpts) - 1))
        steps(ctx, kpts, n, a=0.7, hi=GRN if lt > tk else None)
    actors(ctx, [("P", k, dict(team="Y")), ("B", b, {})])
    coach(ctx, CP1)
    if l1 + 0.8 <= lt < rp:
        kk = clamp((lt - l1 - 0.8) / 0.3)
        pill(ctx, "広めのゲート", 540, V.P(*G1)[1] - 60, 26, DYEL, INK, alpha=kk)
        callout(ctx, "横からゆっくり", CP1, dy=-120, col=PUR, size=26)
    if rp + 1.2 < lt < tk:
        callout(ctx, "歩いて合わせる", k, dy=-110, col=DGRN, size=26)
    stamp(ctx, "1点！", lt, tk + 0.8, DGRN, 760, l3 + 0.4)
    if lt > l3 + 0.3:
        kk = clamp((lt - l3 - 0.3) / 0.3)
        pill(ctx, "左右から試す", 540, 760, 44, PUR, alpha=kk)
        arrow(ctx, straight((0.84, 0.66), (0.62, 0.66)), PUR, 8, dash=[16, 10], alpha=kk)
        arrow(ctx, straight((0.16, 0.66), (0.38, 0.66)), PUR, 8, dash=[16, 10], alpha=kk)
    pill(ctx, "メニュー①　歩いて、横パスをゲートへ", 540, 345, 32, (0.12, 0.62, 0.32))
    title_card(ctx, lt, "03", "改善メニュー", "3つまとめて紹介", dur=1.6)


def m1_sfx(sh):
    rp = sh.L(1) + 2.6
    return [(rp, "kick"), (rp + 3.0, "kick"), (rp + 3.8, "ding")]


# ================= メニュー② マーカーを回ってシュート =================
MK = (0.5, 0.50)
GOAL = (0.5, 0.14)


def m2_kid(t):
    return kf(t, [(0, (0.5, 0.88)), (1.4, (0.52, 0.58)), (2.0, (0.60, 0.48)), (2.6, (0.53, 0.40)), (3.2, (0.49, 0.36))])


def shot_m2(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.55))
    draw_grass(ctx)
    bounds(ctx, v0=0.12)
    mini_goal(ctx, GOAL[0], GOAL[1], 0.22, YEL)
    cone(ctx, *MK, col=(0.25, 0.75, 1.0))
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    rt = l2
    t = max(0.0, lt - rt)
    k = m2_kid(t)
    ts, tsh = 2.6, 3.2                        # 最後のタッチ / シュート
    if t < ts:
        b = lead_ball(m2_kid, t)
    elif t < tsh:
        b = kf(t, [(ts, lead_ball(m2_kid, ts)), (tsh, (0.485, 0.325))], ease=eout)
    else:
        b = kf(t, [(tsh, (0.485, 0.325)), (tsh + 0.5, (0.46, 0.12))], ease=eout)
    if lt >= l3:
        dist_bar(ctx, front((0.49, 0.36), (0, -0.01)), (0.485, 0.325), GRN, prog=1.0)
    actors(ctx, [("P", k, dict(team="Y", glow=ACC if lt >= l3 else None)), ("B", b if lt < l3 else (0.485, 0.325), {})])
    if l1 + 0.6 <= lt < l2:
        pill(ctx, "マーカー", V.P(*MK)[0], V.P(*MK)[1] + 46, 26, (0.15, 0.5, 0.85), alpha=clamp((lt - l1 - 0.6) / 0.3))
    if rt + ts - 0.2 < lt < rt + tsh + 0.2:
        callout(ctx, "最後のタッチで置く", k, dy=-110, col=DGRN, size=26)
    stamp(ctx, "ゴール！", lt, rt + tsh + 0.5, DGRN, 760, l3)
    if lt > l3 + 0.4:
        callout(ctx, "タッチから{足に当たるまで}", (0.485, 0.33), dy=-130, col=DYEL, size=28)
    pill(ctx, "メニュー②　マーカーを回ってシュート", 540, 345, 32, (0.12, 0.62, 0.32))


def m2_sfx(sh):
    a = sh.L(2)
    return [(a, "whistle"), (a + 2.6, "kick"), (a + 3.2, "kick"), (a + 3.7, "ding")]


# ================= メニュー③ 横パスからシュートする1対1 =================
A3, D3, CP3 = (0.50, 0.60), (0.68, 0.76), (0.88, 0.50)
GDEF = (0.5, 0.94)


def court3(ctx, d0=D3):
    bounds(ctx, v0=0.12)
    mini_goal(ctx, GOAL[0], GOAL[1], 0.22, YEL)
    gate(ctx, *GDEF, 0.18, BLU)


def m3_pos(t, mode, d0=D3):
    tp = 0.2
    if mode == "atk":      # 一度置いてシュート
        a = kf(t, [(0, A3), (1.2, (0.50, 0.56)), (1.8, (0.49, 0.48))])
        d = kf(t, [(0, d0), (2.0, (0.56, 0.54))])
        if t < 1.2:
            b = kf(t, [(tp, front(CP3, (-0.03, 0))), (1.2, (0.515, 0.54))], ease=lambda x: x)
        elif t < 1.8:
            b = kf(t, [(1.2, (0.515, 0.54)), (1.6, (0.49, 0.45))], ease=eout)
        else:
            b = kf(t, [(1.8, (0.49, 0.45)), (2.3, (0.44, 0.12))], ease=eout)
        return a, d, b, dict(score=2.3)
    # 近すぎて足元に入り、守りに奪われる
    a = kf(t, [(0, A3), (1.2, (0.51, 0.545)), (1.6, (0.52, 0.55))])
    d = kf(t, [(0, d0), (1.4, (0.55, 0.57)), (3.0, (0.52, 0.93))])
    if t < 1.2:
        b = kf(t, [(tp, front(CP3, (-0.03, 0))), (1.2, (0.515, 0.54))], ease=lambda x: x)
    elif t < 1.5:
        b = kf(t, [(1.2, (0.515, 0.54)), (1.5, (0.55, 0.57))])
    else:
        b = back(d)
    return a, d, b, dict(score=2.8)


def shot_m3(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.55))
    draw_grass(ctx)
    court3(ctx)
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    if lt < l2:
        actors(ctx, [("P", A3, dict(team="Y")), ("P", D3, dict(team="B")), ("B", front(CP3, (-0.03, 0)), {})])
        if lt > l1 + 0.5:
            k = clamp((lt - l1 - 0.5) / 0.3)
            pill(ctx, "攻め（中央）", V.P(*A3)[0] - 150, V.P(*A3)[1] + 10, 26, DYEL, INK, alpha=k)
            pill(ctx, "守り（ななめ後ろ）", V.P(*D3)[0], V.P(*D3)[1] + 56, 26, BLU, alpha=k)
            pill(ctx, "守りのゲート", 540, V.P(*GDEF)[1] + 46, 26, BLU, alpha=k)
    elif lt < l4:
        mode, rt = ("atk", l2) if lt < l3 else ("def", l3)
        t = lt - rt
        a, d, b, ev = m3_pos(t, mode)
        actors(ctx, [("P", a, dict(team="Y")), ("P", d, dict(team="B")), ("B", b, {})])
        if mode == "atk":
            if 1.1 < t < 1.9:
                callout(ctx, "一度置いて", a, col=DGRN, size=26)
            stamp(ctx, "攻め1点！", lt, rt + ev["score"], DYEL, 760, l3)
        else:
            if 1.1 < t < 1.9:
                callout(ctx, "近すぎて足元に…", a, col=RED, size=26)
            stamp(ctx, "守り1点！", lt, rt + ev["score"], BLU, 760)
    else:
        a, d, bl = (0.50, 0.56), (0.60, 0.62), (0.49, 0.47)
        dist_bar(ctx, front(a, (0, -0.01)), bl, GRN)
        arrow(ctx, straight(bl, (0.44, 0.16)), GRN, 10, dash=[20, 12], prog=eio((lt - l4 - 0.3) / 0.6))
        actors(ctx, [("P", a, dict(team="Y", glow=ACC)), ("P", d, dict(team="B")), ("B", bl, {})])
        if lt > l4 + 0.5:
            callout(ctx, "ボールとの{距離}を合わせる", a, dy=-110, col=DYEL, size=28)
    coach(ctx, CP3)
    pill(ctx, "メニュー③　横パスからシュートする1対1", 540, 345, 30, (0.12, 0.62, 0.32))


def m3_sfx(sh):
    ra, rd = sh.L(2), sh.L(3)
    return [(ra + 0.2, "kick"), (ra + 1.2, "kick"), (ra + 1.8, "kick"), (ra + 2.3, "ding"),
            (rd + 0.2, "kick"), (rd + 1.4, "pop"), (rd + 2.8, "ding")]


# ================= ポイント・声かけ =================
def shot_points(ctx, lt, sh):
    V.__init__(ytop=820, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    bounds(ctx)
    gate(ctx, *G1, 0.30, YEL)
    l1, l2 = sh.L(1), sh.L(2)
    kpts = [(0.5, 0.86), (0.495, 0.78), (0.49, 0.71), (0.488, 0.665), (0.486, 0.64)]
    k, bl = kpts[-1], (0.515, 0.60)
    steps(ctx, kpts, len(kpts), a=0.8, hi=ACC if lt >= l1 else None)
    if lt >= l1:
        vision(ctx, CP1, k, 30, 0.45, (0.85, 0.6, 1.0), 0.3)
    if lt >= l2:
        dist_bar(ctx, front(k, (0, -0.01)), bl, GRN, prog=eio((lt - l2 - 0.2) / 0.4))
    actors(ctx, [("P", k, dict(team="Y")), ("B", bl, {})])
    coach(ctx, CP1)
    cards = [(l1, "見る位置", ["{横から}見る", "{最後の二歩}を見る"], (0.85, 0.6, 1.0)),
             (l2, "見ること", ["ボールとの{距離}", "蹴り足を{振れる場所}でさわれたか"], YEL)]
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
    gate(ctx, *G1, 0.30, YEL)
    actors(ctx, [("P", (0.486, 0.64), dict(team="Y")), ("B", (0.515, 0.60), {})])
    dim(ctx, 0.45)
    pill(ctx, "声かけは「問いかけ」で", 540, 360, 40, PUR)
    qs = ["今のボール、体に\n{近かった}？{遠かった}？", "次の一本は、\n{何を}変えてみる？", "「少し離れて入る」\n→ {やってみよう}！"]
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
    d0 = kf(lt, [(l2 + 0.6, D3), (l2 + 1.4, (0.72, 0.84))])
    court3(ctx)
    if l1 + 0.4 <= lt < l2:
        u = 0.5 + 0.5 * math.sin((lt - l1) * 3.0)
        arrow(ctx, straight(front(CP3, (-0.03, 0)), (0.53, 0.58)), (YEL[0], YEL[1] * (0.6 + 0.4 * u), YEL[2]), 10, dash=[18, 10], prog=1.0)
    actors(ctx, [("P", A3, dict(team="Y")), ("P", d0, dict(team="B")), ("B", front(CP3, (-0.03, 0)), {})])
    coach(ctx, CP3)
    pill(ctx, "攻めに負荷", 300, 370, 36, DYEL, INK, alpha=clamp((lt - l1) / 0.3))
    pill(ctx, "守りに負荷", 780, 370, 36, BLU, alpha=clamp((lt - l2) / 0.3))
    if lt >= l1 + 0.3:
        k = clamp((lt - l1 - 0.3) / 0.25)
        panel(ctx, 50, 430, 500, 130, 0.88 * k, 22, border=YEL)
        text(ctx, "横パスの\n{速さ}を変える", 300, 495, 36, WHT, True, None, alpha=k, hl=YEL, maxw=460)
    if lt >= l2 + 0.3:
        k = clamp((lt - l2 - 0.3) / 0.25)
        panel(ctx, 590, 430, 440, 130, 0.88 * k, 22, border=(0.5, 0.7, 1))
        text(ctx, "守りのスタートを\n{一歩うしろ}に", 810, 495, 36, WHT, True, None, alpha=k, hl=(0.55, 0.8, 1.0), maxw=410)
    if lt >= l3:
        pill(ctx, "両方が成立する{距離}を探る", 540, 640, 40, PUR, alpha=clamp((lt - l3) / 0.3))
    title_card(ctx, lt, "05", "アレンジ方法", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= 改善後 =================
def shot_after(ctx, lt, sh):
    match_base(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    tk = l3 + 0.3
    tp = tk - 1.9
    f = run_path(GOOD, tk - 1.8, tk)
    y7 = f(lt)
    if lt < tp:
        b = front(Y10_0, (-0.02, 0))
    elif lt < tk:
        b = kf(lt, [(tp, front(Y10_0, (-0.02, 0))), (tk, MEET)], ease=lambda x: x)
    else:
        b = kf(lt, [(tk, MEET), (tk + 0.6, (0.565, 0.01))], ease=eout)
    n = sum(1 for i in range(len(GOOD)) if lt >= tk - 1.8 + 1.8 * i / (len(GOOD) - 1))
    steps(ctx, GOOD, n, a=0.7, hi=GRN)
    actors(ctx, others() + [("P", Y10_0, dict(team="Y", num="10")), ("P", y7, dict(team="Y", num="7", glow=ACC if lt > l1 else None)), ("B", b, {})])
    if l2 < lt < tk:
        callout(ctx, "最後の二歩を小さく", y7, dy=-110, col=DGRN, size=30)
    if tk + 0.2 < lt:
        callout(ctx, "ねらった側へ", (0.56, 0.06), dy=-80, col=DGRN, size=30)
    stamp(ctx, "ゴール！", lt, tk + 0.6, DGRN, 1150)
    title_card(ctx, lt, "06", "改善後のイメージ", dur=0.7, col=(0.1, 0.6, 0.3))


# ================= まとめ =================
def shot_summary(ctx, lt, sh):
    match_base(ctx)
    steps(ctx, GOOD, len(GOOD), a=0.6, hi=GRN)
    actors(ctx, others() + [("P", Y10_0, dict(team="Y", num="10")), ("P", GOOD[-1], dict(team="Y", num="7")), ("B", MEET, {})])
    dim(ctx, 0.62)
    cards = [(sh.L(1), "最後の二歩", "最後の二歩で\n{ボールに合わせられた}か", YEL),
             (sh.L(2), "触る場所", "蹴り足を{振れる場所}で\nさわれたか", (0.55, 0.8, 1.0))]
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
        ("右からの斜めのパスに、ゴール前へ、走り込めました。", "ゴール前へ{走り込めた}", 0.2, 2.6),
        ("ところが、ボールが体の近くまで来てしまい、足先でかすって、横へ転がりました。", "足先で{かすった}…"),
    ], shot_fail, lead=0.8, tail=0.8))
    S.append(Shot("なぜ起きた？", [
        ("いい場所に走れたのに、最後の一歩で、何が起きたのか。止めて見てみましょう。", "最後の一歩で何が起きた？", 0.5),
        ("いい場所までは、走れていました。", "走り込みは{よかった}", 0.5),
        ("でも、走ってきた歩幅のまま、ボールに近づいて、", "歩幅が{同じまま}", 0.4),
        ("蹴り足を振る、すき間が、小さくなっていました。", "振る{すき間}がない", 0.6),
        ("直したいのは、この、最後の一歩です。", "直したいのは{最後の一歩}", 0.5, 2.8),
    ], shot_why, lead=0.9, sfx=[(0.15, "freeze")]))
    S.append(Shot("改善メニュー", [
        ("これを改善するメニューを、三つ紹介します。", "改善メニューを{3つ}紹介"),
        ("一つ目は、歩いて、横パスをゲートへ。広めのゲートを正面に置き、コーチが横から、ゆっくり転がします。", "コーチが{横から}ゆっくり"),
        ("子どもは歩いて入り、自分が蹴りやすい位置で合わせます。ゲートを通れば一点。", "{蹴りやすい位置}で合わせる", 0.3, 4.6),
        ("左右どちらからも、試してみましょう。", "{左右}から試す", 0.3, 2.6),
    ], shot_m1, lead=1.9))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("二つ目は、マーカーを回ってシュート。ゴール前に、マーカーを一つ置きます。", "ゴール前に{マーカー}", 0.3),
        ("ドリブルで、好きな側を回り、最後のタッチで、蹴りやすい場所へボールを出して、シュート。", "最後のタッチで{蹴りやすい場所}へ", 0.3, 4.2),
        ("最後のタッチから、足に当たるまでを、横から見てあげましょう。", "{横から}見てあげる", 0.3, 3.0),
    ], shot_m2, lead=0.2))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("三つ目は、横パスからシュートする、いったいいち。攻めは中央、守りは、ななめうしろからスタート。", "攻めは中央・守りは{ななめ後ろ}", 0.3),
        ("コーチの横パスで開始。攻めは、直接打っても、一度置いてもよく、ゴールで一点。", "直接でも{置いても}OK", 0.3, 3.4),
        ("守りは、奪って、手前のゲートへ運べば一点です。", "奪って運べば{守り1点}", 0.3, 3.4),
        ("ボールとの距離を合わせて、打てるかが、ポイントです。", "ボールとの{距離}を合わせる", 0.3, 3.0),
    ], shot_m3, lead=0.2))
    S.append(Shot("ポイント・声かけ", [
        ("練習中に、意識するポイントです。", ""),
        ("コーチは、横から、最後の二歩を見ます。", "", 0.5, 3.4),
        ("見るのは、ボールとの距離と、蹴り足を振れる場所で、さわれたかです。", "", 0.5, 3.8),
    ], shot_points, lead=0.9))
    S.append(Shot("ポイント・声かけ", [
        ("声かけは、答えを教えるより、問いかけで。", ""),
        ("今のボール、体に近かった？遠かった？", "", 1.0),
        ("次の一本は、何を変えてみる？", "", 1.0),
        ("少し離れて入る、など、本人が選んだことを、一つ試します。", "", 1.0),
    ], shot_coach, lead=0.3))
    S.append(Shot("アレンジ", [
        ("慣れてきたら、アレンジで負荷を変えましょう。", "慣れてきたら{負荷}を変える"),
        ("攻めに負荷をかけるなら、横パスの速さを、変えます。", "", 0.4, 3.0),
        ("守りに負荷をかけるなら、守りのスタートを、一歩うしろに。", "", 0.4, 3.0),
        ("シュートと守り、両方が成立する距離を、探りましょう。", "", 0.4),
    ], shot_arrange, lead=0.8))
    S.append(Shot("改善後", [
        ("練習を重ねると、試合ではこう変わります。", "試合ではこう変わる"),
        ("同じ横パス。走り込む場所も同じです。", "同じ{横パス}", 0.2),
        ("最後の二歩を、小さく合わせると、", "最後の二歩を{小さく}", 0.2, 1.8),
        ("足を自然に振れて、ボールがねらった側へ、転がります。", "ねらった側へ{シュート}", 0.4, 3.0),
    ], shot_after, lead=0.8))
    S.append(Shot("まとめ", [
        ("まとめです。", ""),
        ("最後の二歩で、ボールに合わせられたか。", "", 0.5),
        ("蹴り足を振れる場所で、さわれたか。", "", 0.5),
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
            s.sfx = [(0.2, "whistle"), (s.L(2) + 1.3 - 1.7, "kick"), (s.L(2) + 1.3, "miss")]
        elif s.drawf is shot_after:
            s.sfx = [(s.L(3) + 0.3 - 1.9, "kick"), (s.L(3) + 0.3, "kick"), (s.L(3) + 0.9, "ding")]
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
