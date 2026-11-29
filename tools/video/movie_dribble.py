"""サッカーラボ 4本目：相手に向かってドリブルして取られる（v001・ショート＝3分以内）
使い方：VOICE_DIR=voice python movie_dribble.py 出力名 [--preview|--length]
"""
import sys
from eng import *
from movie_defend import front, back, kick, actors, stamp, dim, freeze_fx, gate, DGRN, DYEL
from movie_odango import ring_pulse

SECTIONS = ["失敗例", "なぜ起きた？", "改善メニュー", "ポイント・声かけ", "アレンジ", "改善後", "まとめ"]
TITLE = "{相手に向かって}ドリブル…原因と改善メニュー"
PUR = (0.45, 0.3, 0.85)

# ================= 試合シーン =================
Y6 = (0.30, 0.96)
Y7_0 = (0.48, 0.86)             # 7番が受ける位置
Y7_hit = (0.50, 0.60)           # 相手の目の前
B4 = (0.50, 0.50)               # 正面の相手
Y10 = (0.80, 0.52)              # 空いている仲間
SPACE = (0.24, 0.52)            # 空いているスペース
Y9, B2, B5, B3, GK = (0.56, 0.24), (0.30, 0.34), (0.70, 0.32), (0.64, 0.44), (0.5, 0.05)


def match_base(ctx, cam=(1.22, (0.54, 0.60))):
    V.set_cam(cam[0], cam[1])
    draw_grass(ctx)
    match_lines(ctx)


def others(glow=None):
    g = glow or {}
    return [("P", Y6, dict(team="Y", num="6")), ("P", Y9, dict(team="Y", num="9")),
            ("P", Y10, dict(team="Y", num="10", glow=g.get("Y10"))), ("P", B2, dict(team="B", num="2")),
            ("P", B5, dict(team="B", num="5")), ("P", B3, dict(team="B", num="3")), ("P", GK, dict(team="B", num="1"))]


def shot_fail(ctx, lt, sh):
    match_base(ctx)
    tp, tr = 0.4, 1.2
    td = sh.L(2) + 0.2          # 取られる
    y7 = kf(lt, [(0, Y7_0), (tr, Y7_0), (td - 0.1, Y7_hit), (td + 1.0, (0.50, 0.66))])
    b4 = kf(lt, [(0, B4), (td - 0.5, B4), (td, (0.50, 0.56)), (td + 1.2, (0.42, 0.80))])
    if lt < tp:
        b = front(Y6)
    elif lt < tr:
        b = kick(lt, tp, tr, front(Y6), front(Y7_0))
    elif lt < td:
        b = front(y7)
    else:
        b = back(b4)
    if tr < lt < td:
        vision(ctx, y7, front(y7, (0, -0.06)), 30, 0.06, (1.0, 0.45, 0.45), 0.5)
    actors(ctx, others() + [("P", y7, dict(team="Y", num="7")), ("P", b4, dict(team="B", num="4")), ("B", b, {})])
    if sh.L(1) + 0.3 < lt < td:
        callout(ctx, "下を向いたまま", y7, col=RED, size=32)
    stamp(ctx, "取られた！", lt, td + 0.4, RED, 760)
    title_card(ctx, lt, "01", "試合中の失敗例", dur=0.7, col=(0.75, 0.18, 0.2))


def shot_why(ctx, lt, sh):
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    z = kf(lt, [(0.2, 1.22), (1.0, 1.5), (l2, 1.5), (l2 + 0.8, 1.1)])
    f = kf(lt, [(0.2, (0.54, 0.60)), (1.0, (0.50, 0.58)), (l2, (0.50, 0.58)), (l2 + 0.8, (0.52, 0.62))])
    match_base(ctx, (z, f))
    y7 = Y7_hit if lt < l2 else Y7_0
    glow = {}
    if l1 <= lt < l2:
        vision(ctx, Y7_hit, front(Y7_hit, (0, -0.06)), 30, 0.06, (1.0, 0.45, 0.45), 0.6 * clamp((lt - l1) / 0.4))
    if l2 <= lt < l3:
        a = clamp((lt - l2 - 0.6) / 0.4)
        ring_pulse(ctx, Y10, lt, GRN, a, 0.07)
        ring_pulse(ctx, SPACE, lt, GRN, a, 0.08)
        ring_pulse(ctx, B4, lt, RED, a, 0.07)
    if lt >= l3:
        a = clamp((lt - l3) / 0.4)
        vision(ctx, Y7_0, (0.50, 0.40), 110, 0.45, ACC, 0.28 * a)
        if lt > l3 + 0.8:
            arrow(ctx, bez(front(Y7_0), (0.32, 0.76), SPACE), GRN, 11, prog=eio((lt - l3 - 0.8) / 0.6))
        if lt > l3 + 1.6:
            arrow(ctx, straight(front(Y7_0), Y10), GRN, 10, dash=[22, 14], prog=eio((lt - l3 - 1.6) / 0.6))
        glow = {"Y10": GRN}
    items = others(glow) + [("P", y7, dict(team="Y", num="7", glow=RED if l1 <= lt < l2 else (ACC if lt >= l3 else None))),
                            ("P", B4, dict(team="B", num="4")), ("B", front(y7), {})]
    actors(ctx, items)
    if l1 + 0.6 <= lt < l2:
        callout(ctx, "ボールしか見えていない", Y7_hit, dy=-120, col=RED, size=34)
    if l2 + 0.8 <= lt < l3:
        callout(ctx, "空いている仲間", Y10, dy=-90, col=DGRN, size=28)
        callout(ctx, "空いているスペース", SPACE, dy=-90, col=DGRN, size=28)
        callout(ctx, "正面に相手", B4, dy=-90, col=RED, size=28)
    if lt >= l3 + 0.6:
        callout(ctx, "顔を上げて選ぶ", Y7_0, dy=-110, col=DYEL, size=30)
    freeze_fx(ctx, lt, 0.15)
    title_card(ctx, lt, "02", "なぜ起きた？", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= メニュー① 合図ドリブル =================
SQ = (0.15, 0.85, 0.18, 0.92)
HOME = [(0.25, 0.30), (0.50, 0.26), (0.75, 0.32), (0.30, 0.55), (0.55, 0.52), (0.78, 0.60),
        (0.24, 0.80), (0.50, 0.82), (0.74, 0.84)]
GROUPS = [(0.30, 0.38), (0.70, 0.40), (0.50, 0.76)]
COACH = (0.5, 0.06)


def wander(i, lt):
    h = HOME[i]
    return (h[0] + 0.05 * math.sin(lt * 1.3 + i * 1.7), h[1] + 0.04 * math.cos(lt * 1.1 + i * 2.3))


def group_pos(i):
    c = GROUPS[i % 3]
    k = i // 3
    off = [(-0.04, 0.02), (0.04, 0.02), (0.0, -0.035)][k]
    return (c[0] + off[0], c[1] + off[1])


def coach(ctx, lt, sign=None, a=1.0):
    x, y = V.P(*COACH)
    ctx.arc(x, y - 30, 30, 0, 2 * math.pi); ctx.set_source_rgba(*PUR, a); ctx.fill()
    text(ctx, "C", x, y - 32, 30, WHT, True, None, alpha=a)
    if sign:
        rrect(ctx, x + 50, y - 110, 230, 110, 26); ctx.set_source_rgba(1, 1, 1, 0.97 * a); ctx.fill()
        text(ctx, sign[0], x + 165, y - 55, 52, sign[1], True, None, alpha=a)


def shot_m1(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.55))
    draw_grass(ctx)
    u0, u1, v0, v1 = SQ
    for p in [(u0, v0), (u1, v0), (u0, v1), (u1, v1)]:
        cone(ctx, *p)
    gline(ctx, [(u0, v0), (u1, v0), (u1, v1), (u0, v1), (u0, v0)], WHT, 4, 0.45, [12, 12])
    l2, l3, l4 = sh.L(2), sh.L(3), sh.L(4)
    tg = l2 + 0.6               # 指の合図
    tb = l3 - 0.2               # 散らばる
    ts = l3 + 0.9               # マーカーの合図
    items = []
    for i in range(9):
        w = wander(i, lt)
        if tg <= lt < tb + 0.8:
            k = eio((lt - tg - 0.3) / 0.9) * (1 - eio((lt - tb) / 0.8))
            p = lerp(w, group_pos(i), k)
        elif lt >= ts:
            p = wander(i, ts)
        else:
            p = w
        items += [("P", p, dict(team="Y")), ("B", front(p), {})]
    sign = None
    if tg <= lt < tb:
        sign = ("指 3本", INK)
    elif lt >= ts:
        sign = ("マーカー", (1.0, 0.45, 0.05))
    if l4 <= lt:
        for i in (0, 4, 8):
            vision(ctx, wander(i, ts), COACH, 30, 0.35, ACC, 0.25)
    actors(ctx, items)
    coach(ctx, lt, sign)
    if tg + 1.0 < lt < tb:
        stamp(ctx, "3人で集まる！", lt, tg + 1.0, DYEL, 1380, tb)
    if lt > ts + 0.2 and lt < l4:
        stamp(ctx, "ストップ！", lt, ts + 0.2, (0.9, 0.35, 0.05), 1380)
    if lt >= l4 + 0.4:
        callout(ctx, "顔を上げて合図を見る", wander(4, ts), dy=-100, col=DYEL, size=30)
    pill(ctx, "メニュー①　合図ドリブル（指の数で集まる・マーカーで止まる）", 540, 345, 28, (0.12, 0.62, 0.32))
    title_card(ctx, lt, "03", "改善メニュー", "3つまとめて紹介", dur=1.6)


def m1_sfx(sh):
    return [(sh.L(2) + 0.6, "whistle"), (sh.L(2) + 1.6, "ding"), (sh.L(3) + 0.9, "whistle"), (sh.L(3) + 1.1, "pop")]


# ================= メニュー②③ のコート =================
C2 = dict(u0=0.15, u1=0.85, v0=0.14, v1=0.95)


def court(ctx, gates, gw=0.16):
    g = C2
    for (u, v) in [(g["u0"], g["v0"]), (g["u1"], g["v0"]), (g["u0"], g["v1"]), (g["u1"], g["v1"])]:
        cone(ctx, u, v)
    gline(ctx, wline((g["u0"], g["v0"]), (g["u0"], g["v1"])), WHT, 4, 0.35, [12, 14])
    gline(ctx, wline((g["u1"], g["v0"]), (g["u1"], g["v1"])), WHT, 4, 0.35, [12, 14])
    gline(ctx, wline((g["u0"], g["v1"]), (g["u1"], g["v1"])), BLU, 9, 0.95, [26, 14])
    for u in gates:
        gate(ctx, u, 0.16, gw, YEL)


def labels(ctx, lt, t0, t1, atk="攻め：ゴールをドリブルで通過"):
    if t0 <= lt < t1:
        k = clamp((lt - t0) / 0.3)
        pill(ctx, atk, 540, V.P(0.5, 0.16)[1] - 64, 28, DYEL, INK, alpha=k)
        pill(ctx, "守り：奪ってこのラインを越える", 540, V.P(0.5, 0.95)[1] + 60, 28, BLU, alpha=k)


# ---- メニュー② 1対1・ゴール2つ ----
def m2_pos(t, mode):
    A0, D0 = (0.5, 0.94), (0.5, 0.48)
    if mode == "atk":
        # 顔を上げて、守りが寄った反対へ
        a = kf(t, [(0, A0), (1.0, (0.50, 0.70)), (1.8, (0.66, 0.50)), (2.8, (0.70, 0.10))])
        d = kf(t, [(0, D0), (0.8, (0.42, 0.52)), (1.8, (0.48, 0.46))])
        return a, d, front(a), dict(clear=2.5)
    # 下を向いて正面へ → 奪われる
    a = kf(t, [(0, A0), (1.4, (0.50, 0.58)), (2.0, (0.50, 0.62))])
    d = kf(t, [(0, D0), (1.2, (0.50, 0.50)), (1.5, (0.50, 0.55)), (2.8, (0.44, 0.99))])
    b = front(a) if t < 1.5 else back(d)
    return a, d, b, dict(steal=1.5, clear=2.6)


def shot_m2(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.56))
    draw_grass(ctx)
    court(ctx, (0.30, 0.70))
    l1, l2 = sh.L(1), sh.L(2)
    rd = l2 + 0.2
    mode, rt = ("atk", l1 + 0.6) if lt < rd else ("def", rd)
    t = max(0, lt - rt)
    a, d, b, ev = m2_pos(t, mode)
    if mode == "atk" and 0.6 < t < 1.8:
        vision(ctx, a, (0.6, 0.2), 90, 0.4, ACC, 0.28)
    if mode == "def" and 0.4 < t < 1.5:
        vision(ctx, a, front(a, (0, -0.06)), 30, 0.06, (1.0, 0.45, 0.45), 0.5)
    actors(ctx, [("P", a, dict(team="Y")), ("P", d, dict(team="B")), ("B", b, {})])
    labels(ctx, lt, l1, l1 + 2.2)
    if mode == "atk":
        if 1.0 < t < 2.0:
            callout(ctx, "寄った反対へ", a, col=DGRN, size=28)
        stamp(ctx, "攻めクリア！", lt, rt + ev["clear"], DYEL, 760, rd)
    else:
        if 0.6 < t < 1.5:
            callout(ctx, "下を向いて正面へ…", a, col=RED, size=28)
        stamp(ctx, "守りの得点！", lt, rt + ev["clear"], BLU, 760)
    pill(ctx, "メニュー②　1対1・ゴール2つ", 540, 345, 32, (0.12, 0.62, 0.32))


def m2_sfx(sh):
    l1, l2 = sh.L(1), sh.L(2)
    ra, rd = l1 + 0.6, l2 + 0.2
    return [(ra + 2.5, "ding"), (rd + 1.5, "pop"), (rd + 2.6, "ding")]


# ---- メニュー③ 1対2・ゴール1つ ----
def m3_pos(t):
    A0 = (0.5, 0.94)
    d1 = kf(t, [(0, (0.38, 0.46)), (1.2, (0.42, 0.60)), (2.0, (0.44, 0.58))])
    d2 = kf(t, [(0, (0.62, 0.40)), (1.2, (0.56, 0.48)), (2.2, (0.60, 0.40))])
    a = kf(t, [(0, A0), (1.2, (0.50, 0.74)), (2.0, (0.68, 0.60)), (2.8, (0.62, 0.30)), (3.6, (0.50, 0.08))])
    return a, d1, d2, dict(clear=3.3)


def shot_m3(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.56))
    draw_grass(ctx)
    court(ctx, (0.50,), gw=0.20)
    l1, l3 = sh.L(1), sh.L(2)
    rt = l1 + 0.6
    t = max(0, lt - rt) if lt < l3 else 1.4
    a, d1, d2, ev = m3_pos(t)
    if lt >= l3:
        vision(ctx, a, (0.66, 0.30), 70, 0.45, ACC, 0.3)
        ring_pulse(ctx, (0.68, 0.58), lt, GRN, 1.0, 0.06)
        arrow(ctx, bez(front(a), (0.68, 0.66), (0.66, 0.40)), GRN, 10, dash=[20, 12], prog=eio((lt - l3 - 0.4) / 0.6))
    elif 0.6 < t < 2.0:
        vision(ctx, a, (0.6, 0.3), 90, 0.42, ACC, 0.28)
    actors(ctx, [("P", a, dict(team="Y", glow=ACC if lt >= l3 else None)), ("P", d1, dict(team="B")),
                 ("P", d2, dict(team="B")), ("B", front(a), {})])
    labels(ctx, lt, l1, l1 + 2.0)
    if lt < l3:
        stamp(ctx, "攻めクリア！", lt, rt + ev["clear"], DYEL, 760, l3)
    elif lt > l3 + 0.5:
        callout(ctx, "空いているところを探す", (0.68, 0.58), dy=-90, col=DGRN, size=28)
    pill(ctx, "メニュー③　1対2・ゴール1つ", 540, 345, 32, (0.12, 0.62, 0.32))


def m3_sfx(sh):
    return [(sh.L(1) + 0.6 + 3.3, "ding")]


# ================= ポイント・声かけ =================
def shot_points(ctx, lt, sh):
    V.__init__(ytop=820, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    court(ctx, (0.30, 0.70))
    l1, l2 = sh.L(1), sh.L(2)
    a, d = (0.50, 0.74), (0.44, 0.50)
    if lt >= l1:
        vision(ctx, a, (0.55, 0.30), 100, 0.5, ACC, 0.3)
    if lt >= l2:
        ring_pulse(ctx, (0.70, 0.16), lt, GRN, 1.0, 0.07)
        arrow(ctx, bez(front(a), (0.68, 0.62), (0.70, 0.22)), GRN, 10, dash=[20, 12], prog=eio((lt - l2 - 0.3) / 0.6))
    actors(ctx, [("P", a, dict(team="Y", glow=ACC if lt >= l1 else None)), ("P", d, dict(team="B")), ("B", front(a), {})])
    cards = [(l1, "見る", ["ドリブルの{前に}仲間と相手を見ているか", "ドリブル{中も}顔を上げているか"], YEL),
             (l2, "選ぶ", ["相手の{いないほう}へ運べているか", "相手が来たら{パス}に切り替えられるか"], (0.55, 0.8, 1.0))]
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
    court(ctx, (0.30, 0.70))
    actors(ctx, [("P", (0.50, 0.74), dict(team="Y")), ("P", (0.44, 0.50), dict(team="B")), ("B", front((0.50, 0.74)), {})])
    dim(ctx, 0.45)
    pill(ctx, "声かけは「問いかけ」で", 540, 360, 40, PUR)
    qs = ["ドリブルを始める前に、\n{何が見えてた}？", "{相手}は、どこにいた？", "{空いていた}のは、どっち？", "{仲間}は、どこにいた？"]
    for i, q in enumerate(qs):
        t0 = sh.L(i + 1)
        if lt < t0:
            continue
        a = clamp((lt - t0) / 0.25)
        y = 470 + i * 255 + (1 - a) * 30
        x = 90 if i % 2 == 0 else 150
        rrect(ctx, x, y, 840, 205, 40)
        ctx.set_source_rgba(1, 1, 1, 0.97 * a); ctx.fill()
        ctx.new_path(); ctx.move_to(x + 60, y + 203); ctx.line_to(x + 110, y + 203); ctx.line_to(x + 50, y + 240); ctx.close_path()
        ctx.fill()
        pill(ctx, "コーチ", x + 30, y + 4, 26, PUR, anchor="l", alpha=a)
        text(ctx, q, x + 420, y + 112, 48, INK, True, None, alpha=a, hl=(0.85, 0.2, 0.25), maxw=780)


# ================= アレンジ =================
def shot_arrange(ctx, lt, sh):
    l1, l2 = sh.L(1), sh.L(2)
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    gw = 0.16 - 0.06 * eio((lt - l1 - 1.0) / 1.0) + 0.10 * eio((lt - l2 - 0.6) / 1.0)
    court(ctx, (0.30, 0.70), gw=gw)
    dpos = kf(lt, [(l1 + 2.2, (0.50, 0.48)), (l1 + 3.0, (0.50, 0.62)), (l2 + 1.8, (0.50, 0.62)), (l2 + 2.6, (0.50, 0.36))])
    actors(ctx, [("P", (0.50, 0.90), dict(team="Y")), ("P", dpos, dict(team="B")), ("B", front((0.50, 0.90)), {})])
    pill(ctx, "攻めに負荷", 300, 370, 36, DYEL, INK, alpha=clamp((lt - l1) / 0.3))
    pill(ctx, "守りに負荷", 780, 370, 36, BLU, alpha=clamp((lt - l2) / 0.3))
    atk = [("ゴールをせまく", ""), ("守りを近くからスタート", ""), ("時間制限", "例：5秒以内")]
    for i, (a, b) in enumerate(atk):
        t0 = l1 + 0.3 + i * 1.0
        if lt < t0:
            continue
        k = clamp((lt - t0) / 0.25)
        panel(ctx, 50, 430 + i * 118, 500, 100, 0.88 * k, 22, border=YEL)
        text(ctx, a, 300, 470 + i * 118, 34, WHT, True, None, alpha=k, maxw=460)
        if b:
            text(ctx, b, 300, 510 + i * 118, 24, (0.85, 0.85, 0.9), True, None, alpha=k)
    dfs = [("ゴールを{広く}", ""), ("守りを{遠く}からスタート", "")]
    for i, (a, b) in enumerate(dfs):
        t0 = l2 + 0.3 + i * 1.4
        if lt < t0:
            continue
        k = clamp((lt - t0) / 0.25)
        panel(ctx, 590, 430 + i * 130, 440, 110, 0.88 * k, 22, border=(0.5, 0.7, 1))
        text(ctx, a, 810, 485 + i * 130, 34, WHT, True, None, alpha=k, hl=(0.55, 0.8, 1.0), maxw=410)
    title_card(ctx, lt, "05", "アレンジ方法", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= 改善後 =================
def shot_after(ctx, lt, sh):
    match_base(ctx)
    tp, tr = 0.4, 1.2
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    y7 = kf(lt, [(0, Y7_0), (l2, Y7_0), (l2 + 1.4, (0.30, 0.64)), (l3 + 1.6, (0.27, 0.47))])
    b4 = kf(lt, [(0, B4), (l2 + 0.6, B4), (l2 + 1.6, (0.46, 0.56)), (l3 + 1.6, (0.44, 0.55))])
    if lt < tp:
        b = front(Y6)
    elif lt < tr:
        b = kick(lt, tp, tr, front(Y6), front(Y7_0))
    else:
        b = front(y7)
    if l1 - 0.2 < lt < l2 + 0.4:
        vision(ctx, Y7_0, (0.50, 0.40), 110, 0.45, ACC, 0.3)
    if l2 < lt < l2 + 1.6:
        arrow(ctx, bez(front(Y7_0), (0.34, 0.78), (0.30, 0.62)), GRN, 10, prog=eio((lt - l2) / 0.6))
    actors(ctx, others({"Y10": GRN} if l1 < lt < l2 + 0.4 else None) +
           [("P", y7, dict(team="Y", num="7", glow=ACC if lt > l1 - 0.2 else None)), ("P", b4, dict(team="B", num="4")), ("B", b, {})])
    if l1 < lt < l2:
        callout(ctx, "受ける前に見る", Y7_0, dy=-110, col=DYEL, size=30)
    if l2 + 0.3 < lt < l3:
        callout(ctx, "相手のいないほうへ", y7, col=DGRN, size=30)
    stamp(ctx, "前へ運べた！", lt, l3 + 0.6, DGRN, 1150)
    title_card(ctx, lt, "06", "改善後のイメージ", dur=0.7, col=(0.1, 0.6, 0.3))


# ================= まとめ =================
def shot_summary(ctx, lt, sh):
    match_base(ctx)
    actors(ctx, others() + [("P", Y7_0, dict(team="Y", num="7")), ("P", B4, dict(team="B", num="4")), ("B", front(Y7_0), {})])
    dim(ctx, 0.62)
    cards = [(sh.L(1), "見る", "ドリブルの前と最中に、\n{仲間と相手}を見ているか", YEL),
             (sh.L(2), "選ぶ", "{相手のいないほう}へ\n運べているか", (0.55, 0.8, 1.0))]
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
        ("ボールを受けて、そのまま前へドリブル。", "受けてそのまま{ドリブル}", 0.2, 2.4),
        ("目の前にいた相手に、取られてしまいました。", "目の前の{相手}に取られた"),
    ], shot_fail, lead=0.8, tail=0.8))
    S.append(Shot("なぜ起きた？", [
        ("なぜ取られたのか。止めて見てみましょう。", "止めて見てみよう", 0.5),
        ("ドリブル中、ボールしか見えていませんでした。", "{ボールしか}見えていない", 0.6),
        ("ドリブルの前にも、仲間や相手の位置を、見られていませんでした。", "前にも{仲間と相手}を見ていない", 0.8),
        ("顔を上げていれば、空いているほうへ運ぶか、パスかを選べたんです。", "顔を上げれば{選べた}", 0.5, 3.6),
    ], shot_why, lead=0.9, sfx=[(0.15, "freeze")]))
    S.append(Shot("改善メニュー", [
        ("これを改善するメニューを、三つ紹介します。", "改善メニューを{3つ}紹介"),
        ("一つ目は、あいずドリブル。全員ボールを持って、自由にドリブルします。", "全員で{自由にドリブル}"),
        ("コーチが指で数を出したら、その人数で集まります。", "指の数の{人数で集まる}", 0.3, 3.2),
        ("マーカーを上げたら、その場でボールを止めます。", "マーカーで{止まる}", 0.3, 2.8),
        ("顔を上げていないと、合図に気づけません。", "顔を上げないと{気づけない}", 0.3, 2.6),
    ], shot_m1, lead=1.9))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("二つ目は、いったいいち、ゴール二つ。攻めはどちらかのゴールを、ドリブルで通過したらクリア。", "どちらかのゴール → {攻めクリア}", 0.3, 4.0),
        ("守りは、奪ってスタートのラインを、ドリブルで越えたら得点です。", "奪ってライン → {守りの得点}", 0.3, 3.4),
    ], shot_m2, lead=0.2))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("三つ目は、いったいに、ゴール一つ。ルールは二つ目と同じで、守りが二人になります。", "守りが{2人}", 0.3, 4.4),
        ("二人の相手を見て、空いているところを探せるかが、ポイントです。", "{空いているところ}を探す", 0.3),
    ], shot_m3, lead=0.2))
    S.append(Shot("ポイント・声かけ", [
        ("練習中に、意識するポイントです。", ""),
        ("ドリブルの前に、仲間と相手を見ているか。ドリブル中も、顔を上げているか。", "", 0.5, 3.8),
        ("相手のいないほうへ運べているか。相手が来たら、パスに切り替えられるか。", "", 0.5, 3.8),
    ], shot_points, lead=0.9))
    S.append(Shot("ポイント・声かけ", [
        ("声かけは、答えを教えるより、問いかけで。", ""),
        ("ドリブルを始める前に、何が見えてた？", "", 1.0),
        ("相手は、どこにいた？", "", 1.0),
        ("空いていたのは、どっち？", "", 1.0),
        ("仲間は、どこにいた？", "", 1.0),
    ], shot_coach, lead=0.3))
    S.append(Shot("アレンジ", [
        ("慣れてきたら、アレンジで負荷を変えましょう。", "慣れてきたら{負荷}を変える"),
        ("攻めに負荷をかけるなら、ゴールをせまく、守りを近くからスタート、時間制限。", "", 0.4, 3.4),
        ("守りに負荷をかけるなら、ゴールを広く、守りを遠くからスタートさせます。", "", 0.4, 3.2),
    ], shot_arrange, lead=0.8))
    S.append(Shot("改善後", [
        ("練習を重ねると、試合ではこう変わります。", "試合ではこう変わる"),
        ("ボールを受ける前に、仲間と相手を見て、", "受ける前に{見る}", 0.2, 2.2),
        ("相手のいないほうへ、ドリブル。", "相手のいないほうへ{運ぶ}", 0.2, 1.8),
        ("取られずに、前へ運べるようになります。", "前へ{運べる}", 0.4, 2.6),
    ], shot_after, lead=0.8))
    S.append(Shot("まとめ", [
        ("まとめです。", ""),
        ("ドリブルの前と最中に、仲間と相手を見られているか。", "", 0.5),
        ("相手のいないほうへ、運べているか。", "", 0.5),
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
            s.sfx = [(0.2, "whistle"), (0.4, "kick"), (s.L(2) + 0.2, "miss")]
        elif s.drawf is shot_after:
            s.sfx = [(0.4, "kick"), (s.L(3) + 0.6, "ding")]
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
