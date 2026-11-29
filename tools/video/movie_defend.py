"""サッカーラボ 2本目：守備でボールを取れない（v001）
使い方：VOICE_DIR=voice python movie_defend.py 出力名 [--preview]
        python movie_defend.py --narration > narration_defend_v001.txt
"""
import sys
from eng import *

SECTIONS = ["失敗例", "なぜ起きた？", "改善メニュー", "ポイント・声かけ", "アレンジ", "改善後", "まとめ"]
TITLE = "守備でボールを{取れない}…原因と改善メニュー"
DGRN = (0.1, 0.6, 0.3)
DYEL = (0.85, 0.6, 0.0)


# ---------- helpers ----------
def front(p, d=(0.0, -0.028)):
    return (p[0] + d[0], p[1] + d[1])


def back(p):
    """守備がボールを運ぶとき（手前向き）"""
    return front(p, (0.0, 0.03))


def kick(lt, t0, t1, a, b):
    if lt <= t0:
        return a
    if lt >= t1:
        return b
    return lerp(a, b, (lt - t0) / (t1 - t0))


def actors(ctx, items):
    for kind, p, o in sorted(items, key=lambda x: x[1][1]):
        if kind == "P":
            player(ctx, p[0], p[1], o["team"], o.get("num", ""), o.get("alpha", 1), o.get("glow"), o.get("ghost", False))
        elif kind == "B":
            ball(ctx, p[0], p[1], o.get("alpha", 1))


def stamp(ctx, s, lt, t0, col=GRN, y=880, t1=None):
    if lt < t0 or (t1 and lt > t1):
        return
    k = eout((lt - t0) / 0.25)
    a = clamp((t1 - lt) / 0.3) if t1 else 1
    sc = 1.6 - 0.6 * k
    ctx.save(); ctx.translate(540, y); ctx.scale(sc, sc); ctx.rotate(-0.06)
    pill(ctx, s, 0, 0, 64, col, WHT if col != ACC else INK, alpha=k * a)
    ctx.restore()


def dim(ctx, a):
    ctx.rectangle(0, 0, W, H); ctx.set_source_rgba(0.02, 0.03, 0.05, a); ctx.fill()


def freeze_fx(ctx, lt, t0):
    if lt < t0:
        return
    k = clamp((lt - t0) / 0.2)
    flash = max(0, 1 - (lt - t0) / 0.25)
    ctx.rectangle(0, 0, W, H); ctx.set_source_rgba(1, 1, 1, 0.35 * flash); ctx.fill()
    ctx.rectangle(0, 300, W, 1160); ctx.set_source_rgba(0.1, 0.15, 0.3, 0.12 * k); ctx.fill()
    pill(ctx, "一時停止", 900, 340, 30, (0.85, 0.15, 0.2), alpha=k)


def stance(ctx, p, deg, col=WHT, alpha=1.0, L=0.05):
    """守備の体の向き：足を結ぶ線（0度＝正面＝横一直線）"""
    if alpha <= 0:
        return
    a = math.radians(deg)
    d = (L * math.cos(a), L * math.sin(a) * 0.8)
    q0, q1 = (p[0] - d[0], p[1] - d[1]), (p[0] + d[0], p[1] + d[1])
    gline(ctx, [q0, q1], INK, 16, 0.5 * alpha)
    gline(ctx, [q0, q1], col, 9, alpha)
    for q in (q0, q1):
        x, y = V.P(*q)
        ctx.arc(x, y, 9 * V.s(q[1]), 0, 2 * math.pi); ctx.set_source_rgba(*col, alpha); ctx.fill()


def gate(ctx, u, v, w=0.12, col=BLU, alpha=1.0):
    cone(ctx, u - w / 2, v, alpha=alpha)
    cone(ctx, u + w / 2, v, alpha=alpha)
    gline(ctx, wline((u - w / 2, v), (u + w / 2, v), 6), col, 8, 0.9 * alpha, [16, 10])


def dist_bar(ctx, a, b, col=RED, alpha=1.0, prog=1.0):
    arrow(ctx, straight(a, b), col, 8, prog=prog, alpha=alpha, head=False, dash=[10, 10])
    for p in (a, b):
        x, y = V.P(*p)
        ctx.arc(x, y, 9 * V.s(p[1]), 0, 2 * math.pi); ctx.set_source_rgba(*col, alpha); ctx.fill()


# ================= 試合シーン =================
Y6 = (0.30, 0.98)               # パスを出す味方
Y7_0 = (0.48, 0.90)             # 7番が受ける位置
Y9, B2, B5, GK = (0.30, 0.26), (0.30, 0.42), (0.76, 0.30), (0.5, 0.05)
B4_0 = (0.54, 0.40)             # 4番（守備）の最初の位置
# 失敗：寄せが遅い → 飛び込み
Y7_dive = (0.52, 0.66)
B4_slow = (0.54, 0.48)
B4_dive = (0.53, 0.61)
B4_over = (0.48, 0.72)
Y7_past1, Y7_past2 = (0.70, 0.58), (0.66, 0.30)
# 改善後：すぐ寄せる → 止まる → 外へ追い込む
B4_stop = (0.53, 0.76)
Y7_good = (0.50, 0.85)


def match_base(ctx, cam=(1.22, (0.56, 0.62))):
    V.set_cam(cam[0], cam[1])
    draw_grass(ctx)
    match_lines(ctx)


def fail_pos(lt, sh):
    tp = 0.5                    # 6番→7番のパス
    tr = tp + 0.8               # 7番が受ける
    tl = sh.L(1)                # 「寄せが遅れて」
    td = sh.L(2)                # 「飛び込んで」
    y7 = kf(lt, [(0, Y7_0), (tr, Y7_0), (tr + 0.4, (0.48, 0.86)), (td - 0.1, Y7_dive),
                 (td + 0.5, Y7_past1), (td + 1.8, Y7_past2)])
    b4 = kf(lt, [(0, B4_0), (tr + 0.6, B4_0), (tl + 1.8, B4_slow), (td - 0.1, B4_dive), (td + 0.6, B4_over)])
    if lt < tp:
        b = front(Y6)
    elif lt < tr:
        b = kick(lt, tp, tr, front(Y6), front(Y7_0))
    else:
        b = front(y7)
    return y7, b4, b, dict(tp=tp, tr=tr, td=td)


def shot_fail(ctx, lt, sh):
    match_base(ctx)
    y7, b4, b, ev = fail_pos(lt, sh)
    if ev["tr"] < lt < sh.L(2) - 0.2:
        dist_bar(ctx, front(b4, (0, 0.03)), front(y7, (0, -0.02)), RED, 0.7 * clamp((lt - sh.L(1)) / 0.3))
    actors(ctx, [("P", Y6, dict(team="Y", num="6")), ("P", y7, dict(team="Y", num="7")),
                 ("P", Y9, dict(team="Y", num="9")), ("P", b4, dict(team="B", num="4")),
                 ("P", B2, dict(team="B", num="2")), ("P", B5, dict(team="B", num="5")),
                 ("P", GK, dict(team="B", num="1")), ("B", b, {})])
    if sh.L(1) + 0.4 < lt < sh.L(2) - 0.2:
        callout(ctx, "寄せが遅い", b4, col=RED, size=34)
    td = ev["td"]
    if td - 0.1 < lt < td + 1.2:
        callout(ctx, "飛び込んだ", b4, col=RED, size=34)
    stamp(ctx, "かわされた！", lt, td + 0.9, RED, 760)
    title_card(ctx, lt, "01", "試合中の失敗例", dur=0.7, col=(0.75, 0.18, 0.2))


def fail_sfx(sh):
    return [(0.2, "whistle"), (0.5, "kick"), (sh.L(2) + 0.4, "miss")]


def shot_why(ctx, lt, sh):
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    if lt < l1 + 0.2:
        z, f = kf(lt, [(0.2, 1.22), (1.0, 1.18)]), (0.54, 0.64)
    elif lt < l4:
        z, f = kf(lt, [(l2 - 0.4, 1.18), (l2 + 0.4, 1.6)]), kf(lt, [(l2 - 0.4, (0.54, 0.64)), (l2 + 0.4, (0.53, 0.64))])
    else:
        z, f = kf(lt, [(l4, 1.6), (l4 + 0.8, 1.25)]), kf(lt, [(l4, (0.53, 0.64)), (l4 + 0.8, (0.56, 0.68))])
    match_base(ctx, (z, f))
    y7, b4 = Y7_dive, B4_dive
    # 1) 寄せが遅い：受けた瞬間の距離
    if l1 <= lt < l2:
        a = clamp((lt - l1) / 0.4)
        dist_bar(ctx, back(B4_0), front(Y7_0, (0, -0.02)), RED, a, prog=eio((lt - l1) / 0.8))
        if lt > l1 + 1.2:
            arrow(ctx, straight(front(Y7_0, (0, -0.06)), front(Y7_dive, (0, 0.03))), YEL, 10,
                  prog=eio((lt - l1 - 1.2) / 0.6), alpha=0.9)
    # 2) 止まれずに飛び込む
    if l2 <= lt < l3:
        a = clamp((lt - l2) / 0.4)
        arrow(ctx, straight(B4_dive, (0.52, 0.76)), RED, 12, prog=eio((lt - l2 - 0.3) / 0.6), alpha=a)
    # 3) 正面を向いている：左右どちらにも抜かれる
    if l3 <= lt < l4:
        a = clamp((lt - l3) / 0.4)
        stance(ctx, B4_dive, 0, RED, a)
        arrow(ctx, bez(front(Y7_dive), (0.40, 0.60), (0.42, 0.48)), RED, 10, prog=eio((lt - l3 - 0.3) / 0.6), alpha=a)
        arrow(ctx, bez(front(Y7_dive), (0.66, 0.60), (0.64, 0.48)), RED, 10, prog=eio((lt - l3 - 0.3) / 0.6), alpha=a)
    # 4) 改善：すぐ寄せて、手前で止まり、斜めに構える
    if lt >= l4:
        a = clamp((lt - l4 - 0.8) / 0.4)
        arrow(ctx, straight(back(B4_0), front(B4_stop, (0, -0.04))), GRN, 10, dash=[22, 14],
              prog=eio((lt - l4 - 0.8) / 0.8), alpha=a)
        if lt > l4 + 1.8:
            k = clamp((lt - l4 - 1.8) / 0.3)
            ground_ring(ctx, B4_stop, 0.065, GRN, k, dash=[14, 10], t=lt)
            stance(ctx, B4_stop, -35, GRN, k)
        if lt > l4 + 2.8:
            arrow(ctx, bez(front(Y7_good), (0.62, 0.86), (0.78, 0.80)), GRN, 10, dash=[22, 14],
                  prog=eio((lt - l4 - 2.8) / 0.6))
    items = [("P", Y6, dict(team="Y", num="6")), ("P", Y9, dict(team="Y", num="9")),
             ("P", B2, dict(team="B", num="2")), ("P", B5, dict(team="B", num="5"))]
    if lt < l4:
        items += [("P", y7, dict(team="Y", num="7", glow=ACC if l2 <= lt < l3 else None)),
                  ("P", b4, dict(team="B", num="4", glow=RED if lt >= l2 else None)), ("B", front(y7), {})]
        if l1 <= lt < l2:
            items += [("P", Y7_0, dict(team="Y", ghost=True)), ("P", B4_0, dict(team="B", ghost=True))]
    else:
        items += [("P", Y7_good, dict(team="Y", num="7")), ("P", B4_stop, dict(team="B", num="4", glow=GRN)),
                  ("B", front(Y7_good), {}), ("P", B4_0, dict(team="B", ghost=True))]
    actors(ctx, items)
    if l1 + 0.8 <= lt < l2:
        callout(ctx, "受けた時、まだ遠い", B4_0, col=RED, size=34)
    if l1 + 1.8 <= lt < l2:
        callout(ctx, "前を向いて加速", Y7_0, dy=-100, col=DYEL, size=32)
    if l2 + 0.6 <= lt < l3:
        callout(ctx, "止まれない", B4_dive, dy=-120, col=RED, size=34)
        callout(ctx, "ボールは足元", Y7_dive, dy=-110, col=DYEL, size=30)
    if l3 + 0.6 <= lt < l4:
        callout(ctx, "正面を向いている", B4_dive, dy=-120, col=RED, size=34)
    if lt >= l4 + 2.0:
        callout(ctx, "手前で止まって構える", B4_stop, dy=-120, col=DGRN, size=32)
    freeze_fx(ctx, lt, 0.15)
    title_card(ctx, lt, "02", "なぜ起きた？", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= 練習コート =================
G1 = dict(u0=0.18, u1=0.82, v0=0.15, v1=0.94)
GATES1 = (0.34, 0.68)


def court(ctx, g, alpha=1.0, top_w=1.0, gates=GATES1, gate_w=0.12, top_col=YEL):
    for (u, v) in [(g["u0"], g["v0"]), (g["u1"], g["v0"]), (g["u0"], g["v1"]), (g["u1"], g["v1"])]:
        uu = 0.5 + (u - 0.5) * top_w if v == g["v0"] else u
        cone(ctx, uu, v, alpha=alpha)
    gline(ctx, wline((g["u0"], g["v0"]), (g["u0"], g["v1"])), WHT, 4, 0.35 * alpha, [12, 14])
    gline(ctx, wline((g["u1"], g["v0"]), (g["u1"], g["v1"])), WHT, 4, 0.35 * alpha, [12, 14])
    ua, ub = 0.5 + (g["u0"] - 0.5) * top_w, 0.5 + (g["u1"] - 0.5) * top_w
    gline(ctx, wline((ua, g["v0"]), (ub, g["v0"])), top_col, 9, 0.95 * alpha, [26, 14])
    for u in gates:
        gate(ctx, u, g["v1"], gate_w, BLU, alpha)


# ---- メニュー① 1対1 ラインゴール ----
D0_1, A0_1 = (0.5, 0.08), (0.5, 1.04)


def m1_pos(t, mode):
    tp, tr = 0.3, 1.2
    if mode == "atk":
        # 守備の寄せが遅い → 攻撃がかわして通過
        a = kf(t, [(0, A0_1), (tr, (0.5, 1.0)), (tr + 1.2, (0.50, 0.64)), (tr + 1.7, (0.33, 0.52)), (tr + 3.0, (0.32, 0.08))])
        d = kf(t, [(0, D0_1), (tr + 0.4, D0_1), (tr + 1.2, (0.50, 0.50)), (tr + 1.5, (0.51, 0.58)), (tr + 2.0, (0.53, 0.64))])
        if t < tp:
            b = back(D0_1)
        elif t < tr:
            b = kick(t, tp, tr, back(D0_1), front((0.5, 1.0)))
        else:
            b = front(a)
        ev = dict(kicks=[tp], clear=tr + 2.75, miss=tr + 1.6)
        ang = 0
    else:
        # すぐ寄せて止まる → 外へ追い込む → 足から離れた瞬間に奪う → 門を通過
        ts = tr + 1.7     # 奪う
        a = kf(t, [(0, A0_1), (tr, (0.5, 1.0)), (tr + 0.6, (0.50, 0.88)), (tr + 1.4, (0.64, 0.84)), (ts, (0.66, 0.83))])
        d = kf(t, [(0, D0_1), (tp + 0.1, D0_1), (tr + 0.5, (0.51, 0.76)), (tr + 0.7, (0.51, 0.77)),
                   (tr + 1.4, (0.60, 0.79)), (ts, (0.67, 0.80)), (ts + 1.2, (0.68, 0.99))])
        if t < tp:
            b = back(D0_1)
        elif t < tr:
            b = kick(t, tp, tr, back(D0_1), front((0.5, 1.0)))
        elif t < tr + 1.4:
            b = front(a)
        elif t < ts:
            b = kick(t, tr + 1.4, ts, front((0.64, 0.84)), (0.675, 0.81))   # 大きく出たボール
        else:
            b = back(d)
        ev = dict(kicks=[tp, tr + 1.4], clear=ts + 1.05, steal=ts)
        ang = -35
    return a, d, b, ev, ang


def shot_m1(ctx, lt, sh):
    V.set_cam(0.86, (0.5, 0.64))
    draw_grass(ctx)
    court(ctx, G1, clamp((lt - sh.L(1) + 0.3) / 0.4))
    r1, r3, r4 = sh.L(2), sh.L(3), sh.L(4)
    if lt < r1:
        actors(ctx, [("P", D0_1, dict(team="B")), ("P", A0_1, dict(team="Y")), ("B", back(D0_1), {})])
        if lt > sh.L(1) + 0.4:
            k = clamp((lt - sh.L(1) - 0.4) / 0.3)
            pill(ctx, "守備1人（ボールを持って待つ）", 540, V.P(0.5, 0.08)[1] - 80, 30, BLU, alpha=k)
            pill(ctx, "攻撃：ドリブル通過ライン", 540, V.P(0.5, 0.15)[1] + 60, 30, DYEL, alpha=k)
            pill(ctx, "守備：奪ってこの門を通過", 540, V.P(0.5, 0.94)[1] - 70, 30, BLU, alpha=k)
            pill(ctx, "攻撃1人", 540, V.P(0.5, 1.04)[1] + 62, 30, DYEL, alpha=k)
    elif lt < r4:
        mode, rt = ("atk", r1) if lt < r3 else ("def", r3)
        a, d, b, ev, ang = m1_pos(lt - rt, mode)
        t = lt - rt
        if mode == "def" and 1.6 < t < 3.0:
            stance(ctx, d, ang, GRN, clamp((t - 1.6) / 0.3))
        actors(ctx, [("P", d, dict(team="B")), ("P", a, dict(team="Y")), ("B", b, {})])
        if mode == "atk":
            if ev["miss"] - 0.3 < t < ev["miss"] + 0.9:
                callout(ctx, "寄せが遅い", d, col=RED, size=30)
            stamp(ctx, "攻撃クリア！", lt, rt + ev["clear"], DYEL, 760)
        else:
            if 1.3 < t < 2.4:
                callout(ctx, "すぐ寄せて止まる", d, col=DGRN, size=30)
            if ev["steal"] - 0.1 < t < ev["steal"] + 0.9:
                callout(ctx, "離れた瞬間！", d, col=BLU, size=30)
            stamp(ctx, "守備クリア！", lt, rt + ev["clear"], BLU, 760)
    else:
        # ポイント：止まる位置
        a, d, b, ev, ang = m1_pos(2.8, "def")
        ground_ring(ctx, (0.51, 0.77), 0.065, GRN, clamp((lt - r4) / 0.3), dash=[14, 10], t=lt)
        stance(ctx, (0.51, 0.77), -35, GRN, clamp((lt - r4) / 0.3))
        dist_bar(ctx, back(D0_1), (0.51, 0.74), GRN, clamp((lt - r4) / 0.3), prog=eio((lt - r4) / 0.8))
        actors(ctx, [("P", (0.51, 0.77), dict(team="B", glow=GRN)), ("P", (0.50, 0.88), dict(team="Y")),
                     ("B", front((0.50, 0.88)), {})])
        if lt > r4 + 0.6:
            callout(ctx, "ボールの手前で止まる", (0.51, 0.77), dy=-120, col=DGRN, size=32)
    pill(ctx, "メニュー①　1対1 ラインゴールゲーム", 540, 345, 34, (0.12, 0.62, 0.32))
    title_card(ctx, lt, "03", "改善メニュー", "3つまとめて紹介", dur=1.6)


def m1_sfx(sh):
    out = []
    for rt, mode in ((sh.L(2), "atk"), (sh.L(3), "def")):
        _, _, _, ev, _ = m1_pos(0, mode)
        out += [(rt + k, "kick") for k in ev["kicks"]]
        out.append((rt + ev["clear"], "ding"))
        if "miss" in ev:
            out.append((rt + ev["miss"], "miss"))
        if "steal" in ev:
            out.append((rt + ev["steal"], "pop"))
    return out


# ---- メニュー② 2つの門の1対1 ----
G2 = dict(u0=0.15, u1=0.85, v0=0.15, v1=0.95)
GT2 = ((0.30, 0.18), (0.70, 0.18))
A0_2, D0_2 = (0.5, 0.95), (0.5, 0.46)


def court2(ctx, alpha=1.0, block=0.0):
    g = G2
    for (u, v) in [(g["u0"], g["v0"]), (g["u1"], g["v0"]), (g["u0"], g["v1"]), (g["u1"], g["v1"])]:
        cone(ctx, u, v, alpha=alpha)
    gline(ctx, wline((g["u0"], g["v0"]), (g["u0"], g["v1"])), WHT, 4, 0.35 * alpha, [12, 14])
    gline(ctx, wline((g["u1"], g["v0"]), (g["u1"], g["v1"])), WHT, 4, 0.35 * alpha, [12, 14])
    for i, (u, v) in enumerate(GT2):
        gate(ctx, u, v, 0.16, YEL, alpha * (1 - 0.6 * block if i == 0 else 1))
    gline(ctx, wline((g["u0"], g["v1"]), (g["u1"], g["v1"])), BLU, 9, 0.95 * alpha, [26, 14])


def m2_pos(t, mode):
    if mode == "atk":
        # 守備が正面で待つ → 攻撃は左の門へ
        a = kf(t, [(0, A0_2), (1.0, (0.50, 0.66)), (1.5, (0.34, 0.52)), (2.6, (0.30, 0.12))])
        d = kf(t, [(0, D0_2), (1.0, (0.50, 0.54)), (1.6, (0.47, 0.54))])
        ev = dict(clear=2.3, miss=1.4)
        b = front(a)
        ang = 0
    else:
        # 斜めに構えて左の門をふさぐ → 右へ追い込む → 奪ってスタートラインへ
        ts = 2.4
        a = kf(t, [(0, A0_2), (1.0, (0.50, 0.70)), (1.9, (0.64, 0.64)), (ts, (0.68, 0.60))])
        d = kf(t, [(0, D0_2), (0.8, (0.44, 0.56)), (1.9, (0.58, 0.54)), (ts, (0.68, 0.56)), (ts + 1.4, (0.70, 0.99))])
        if t < 1.9:
            b = front(a)
        elif t < ts:
            b = kick(t, 1.9, ts, front((0.64, 0.64)), (0.685, 0.585))
        else:
            b = back(d)
        ev = dict(clear=ts + 1.2, steal=ts)
        ang = 35
    return a, d, b, ev, ang


def shot_m2(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.58))
    draw_grass(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    rd = l2 - 0.3
    court2(ctx, 1.0, clamp((lt - rd - 0.8) / 0.4) if lt >= rd else 0)
    if lt < l1 + 0.9:
        actors(ctx, [("P", D0_2, dict(team="B")), ("P", A0_2, dict(team="Y")), ("B", front(A0_2), {})])
        if lt > l1:
            k = clamp((lt - l1) / 0.3)
            pill(ctx, "攻撃：どちらかの門を通過", 540, V.P(0.5, 0.18)[1] - 70, 30, DYEL, alpha=k)
            pill(ctx, "守備：奪ってこのラインを通過", 540, V.P(0.5, 0.95)[1] + 70, 30, BLU, alpha=k)
    else:
        mode, rt = ("atk", l1 + 0.9) if lt < rd else ("def", rd)
        t = lt - rt
        a, d, b, ev, ang = m2_pos(t, mode)
        if mode == "atk" and t < 1.4:
            stance(ctx, d, 0, (0.8, 0.85, 0.95), clamp(t / 0.3))
        if mode == "def":
            stance(ctx, d, ang, GRN, clamp((t - 0.6) / 0.3) * clamp((2.5 - t) / 0.3))
            if 0.9 < t < 2.2:
                arrow(ctx, bez(front(a), (0.60, 0.66), (0.70, 0.30)), GRN, 9, dash=[20, 12], prog=eio((t - 0.9) / 0.5), alpha=0.9)
        actors(ctx, [("P", d, dict(team="B")), ("P", a, dict(team="Y")), ("B", b, {})])
        if mode == "atk":
            if 0.9 < t < 1.9:
                callout(ctx, "正面だと左右どちらも空く", d, col=RED, size=28)
            stamp(ctx, "攻撃クリア！", lt, rt + ev["clear"], DYEL, 760)
        else:
            if 0.8 < t < 1.9:
                callout(ctx, "左の門をふさぐ", d, col=DGRN, size=30)
            if ev["steal"] - 0.1 < t < ev["steal"] + 0.9:
                callout(ctx, "追い込んで奪う", d, col=BLU, size=30)
            stamp(ctx, "守備クリア！", lt, rt + ev["clear"], BLU, 760)
    pill(ctx, "メニュー②　2つの門の1対1", 540, 345, 34, (0.12, 0.62, 0.32))


def m2_sfx(sh):
    l1, l2 = sh.L(1), sh.L(2)
    ra, rd = l1 + 0.9, l2 - 0.3
    _, _, _, ea, _ = m2_pos(0, "atk")
    _, _, _, ed, _ = m2_pos(0, "def")
    return [(ra + ea["miss"], "miss"), (ra + ea["clear"], "ding"),
            (rd + 1.9, "kick"), (rd + ed["steal"], "pop"), (rd + ed["clear"], "ding")]


# ---- メニュー③ 2対2 ラインゴール ----
G3 = dict(u0=0.10, u1=0.90, v0=0.15, v1=0.94)
GATES3 = (0.30, 0.70)


def shot_m3(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.6))
    draw_grass(ctx)
    court(ctx, G3, gates=GATES3)
    l1, l2 = sh.L(1), sh.L(2)
    t = lt - l1
    D1_0, D2_0, A1_0, A2_0 = (0.42, 0.08), (0.58, 0.08), (0.38, 1.04), (0.62, 1.04)
    tp, tr = 0.4, 1.3
    tc = l2 - l1           # 「一人目が寄せて…」
    ts = tc + 2.4          # 2人目が奪う
    a1 = kf(t, [(0, A1_0), (tr, (0.38, 0.98)), (tc + 0.8, (0.40, 0.80)), (tc + 1.8, (0.48, 0.70)), (ts, (0.52, 0.68))])
    a2 = kf(t, [(0, A2_0), (tr, (0.62, 1.0)), (tc + 1.0, (0.72, 0.78))])
    d1 = kf(t, [(0, D1_0), (tp + 0.1, D1_0), (tr + 0.7, (0.40, 0.70)), (tc + 1.8, (0.42, 0.66)), (ts + 0.5, (0.44, 0.66))])
    d2 = kf(t, [(0, D2_0), (tr, D2_0), (tr + 1.0, (0.56, 0.56)), (tc + 1.8, (0.52, 0.60)), (ts, (0.53, 0.64)),
                (ts + 1.4, (0.68, 0.99))])
    if t < tp:
        b = back(D1_0)
    elif t < tr:
        b = kick(t, tp, tr, back(D1_0), front((0.38, 0.98)))
    elif t < ts - 0.3:
        b = front(a1)
    elif t < ts:
        b = kick(t, ts - 0.3, ts, front(a1), (0.53, 0.66))
    else:
        b = back(d2)
    if tc + 0.3 < t < ts:
        stance(ctx, d1, 35, GRN, clamp((t - tc - 0.3) / 0.3))
        ground_ring(ctx, d2, 0.06, (0.55, 0.8, 1.0), clamp((t - tc - 1.0) / 0.3), dash=[12, 10], t=lt)
    actors(ctx, [("P", d1, dict(team="B", num="1")), ("P", d2, dict(team="B", num="2")),
                 ("P", a1, dict(team="Y")), ("P", a2, dict(team="Y")), ("B", b, {})])
    if tc + 0.3 < t < ts - 0.2:
        callout(ctx, "1人目：寄せる", d1, col=DGRN, size=28)
    if tc + 1.1 < t < ts - 0.2:
        callout(ctx, "2人目：カバー", d2, dy=-100, col=(0.25, 0.45, 0.85), size=28)
    if ts - 0.1 < t < ts + 1.0:
        callout(ctx, "2人で奪う", d2, col=BLU, size=30)
    stamp(ctx, "守備クリア！", lt, l1 + ts + 1.2, BLU, 760)
    pill(ctx, "メニュー③　2対2 ラインゴールゲーム", 540, 345, 34, (0.12, 0.62, 0.32))


def m3_sfx(sh):
    l1, l2 = sh.L(1), sh.L(2)
    ts = l2 - l1 + 2.4
    return [(l1 + 0.4, "kick"), (l1 + ts, "pop"), (l1 + ts + 1.2, "ding")]


# ================= ポイント =================
def freeze_scene(ctx, ytop=760):
    V.__init__(ytop=ytop, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    court(ctx, G1)


def shot_points(ctx, lt, sh):
    freeze_scene(ctx)
    l1, l2 = sh.L(1), sh.L(2)
    A, Dfar, Dstop = (0.50, 0.86), (0.5, 0.20), (0.51, 0.70)
    d = Dstop if lt >= l1 + 0.8 else kf(lt, [(l1 - 0.2, Dfar), (l1 + 0.8, Dstop)])
    if lt >= l1:
        arrow(ctx, straight(back(Dfar), front(Dstop, (0, -0.04))), GRN, 10, dash=[22, 14], prog=eio((lt - l1) / 0.8),
              alpha=1 - 0.6 * clamp((lt - l2) / 0.4))
    if lt >= l1 + 2.0:
        ground_ring(ctx, Dstop, 0.065, GRN, clamp((lt - l1 - 2.0) / 0.3), dash=[14, 10], t=lt)
    if lt >= l2:
        stance(ctx, Dstop, 35, GRN, clamp((lt - l2) / 0.3))
        arrow(ctx, bez(front(A), (0.62, 0.86), (0.74, 0.78)), GRN, 10, dash=[22, 14], prog=eio((lt - l2 - 0.4) / 0.6))
    items = [("P", d, dict(team="B", glow=GRN if lt >= l1 else None)), ("P", A, dict(team="Y")), ("B", front(A), {})]
    if lt >= l1:
        items.append(("P", Dfar, dict(team="B", ghost=True)))
    actors(ctx, items)
    cards = [(l1, "寄せ方", ["パスが出たら{すぐ寄せて}いるか", "ボールの手前で{止まって構えて}いるか"], (0.55, 0.8, 1.0)),
             (l2, "奪い方", ["体を{斜め}にして、行かせる方向を決めているか", "ボールが足から{離れた瞬間}に足を出しているか"], YEL)]
    y = 330
    for t0, head, rows, col in cards:
        if lt < t0:
            continue
        a = clamp((lt - t0) / 0.3)
        panel(ctx, 50, y, 980, 200, 0.88 * a, 26, border=col)
        pill(ctx, head, 80, y + 2, 30, shade(col, 0.75), INK, anchor="l", alpha=a)
        for i, r in enumerate(rows):
            ry = y + 74 + i * 72
            if lt > t0 + 0.5 + i * 1.8:
                aa = clamp((lt - t0 - 0.5 - i * 1.8) / 0.25)
                ctx.arc(110, ry, 20, 0, 2 * math.pi); ctx.set_source_rgba(*col, aa); ctx.fill()
                text(ctx, "✓", 110, ry - 2, 28, INK, True, None, alpha=aa)
                text(ctx, r, 150, ry, 40, WHT, True, None, anchor="l", alpha=aa, maxw=860)
        y += 215
    title_card(ctx, lt, "04", "意識するポイント・声かけ", dur=0.8, col=(0.45, 0.3, 0.85))


def shot_coach(ctx, lt, sh):
    freeze_scene(ctx, ytop=900)
    actors(ctx, [("P", (0.50, 0.86), dict(team="Y")), ("P", (0.51, 0.70), dict(team="B")), ("B", front((0.50, 0.86)), {})])
    dim(ctx, 0.45)
    pill(ctx, "声かけは「問いかけ」で", 540, 360, 40, (0.45, 0.3, 0.85))
    qs = ["もっと{早く寄せる}には、\nどうしたらいい？", "どこで止まっていたら、\n{抜かれなかった}と思う？",
          "{どっちに}行かせたかった？", "いつ足を出したら、\n{取れそう}？"]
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
        pill(ctx, "コーチ", x + 30, y + 4, 26, (0.45, 0.3, 0.85), anchor="l", alpha=a)
        text(ctx, q, x + 420, y + 112, 48, INK, True, None, alpha=a, hl=(0.85, 0.2, 0.25), maxw=780)


# ================= アレンジ =================
def shot_arrange(ctx, lt, sh):
    l1, l2 = sh.L(1), sh.L(2)
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    top_w = kf(lt, [(l1 + 1.6, 1.0), (l1 + 2.6, 0.6)])
    court(ctx, G1, top_w=top_w)
    dpos = kf(lt, [(l2 + 0.6, (0.5, 0.12)), (l2 + 1.6, (0.5, -0.10))])
    actors(ctx, [("P", (0.50, 0.86), dict(team="Y")), ("P", dpos, dict(team="B")), ("B", front((0.50, 0.86)), {})]
           + ([("P", (0.70, 0.90), dict(team="Y", alpha=clamp((lt - l2 - 2.6) / 0.4)))] if lt > l2 + 2.6 else []))
    pill(ctx, "攻撃に負荷", 300, 370, 36, DYEL, INK, alpha=clamp((lt - l1) / 0.3))
    pill(ctx, "守備に負荷", 780, 370, 36, BLU, alpha=clamp((lt - l2) / 0.3))
    atk = [("時間制限", "例：10秒以内"), ("ラインの幅をせまく", "")]
    for i, (a, b) in enumerate(atk):
        t0 = l1 + 0.3 + i * 1.4
        if lt < t0:
            continue
        k = clamp((lt - t0) / 0.25)
        panel(ctx, 50, 430 + i * 130, 500, 110, 0.88 * k, 22, border=YEL)
        text(ctx, a, 300, 470 + i * 130, 38, WHT, True, None, alpha=k, maxw=460)
        if b:
            text(ctx, b, 300, 512 + i * 130, 26, (0.85, 0.85, 0.9), True, None, alpha=k)
    dfs = [("スタート位置を{遠く}", "寄せる距離が長くなる"), ("攻撃を{1人増やす}", "1対2で守る")]
    for i, (a, b) in enumerate(dfs):
        t0 = l2 + 0.3 + i * 2.0
        if lt < t0:
            continue
        k = clamp((lt - t0) / 0.25)
        panel(ctx, 590, 430 + i * 130, 440, 110, 0.88 * k, 22, border=(0.5, 0.7, 1))
        text(ctx, a, 810, 470 + i * 130, 36, WHT, True, None, alpha=k, hl=(0.55, 0.8, 1.0), maxw=410)
        text(ctx, b, 810, 512 + i * 130, 26, (0.85, 0.85, 0.9), True, None, alpha=k)
    title_card(ctx, lt, "05", "アレンジ方法", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= 改善後 =================
def after_pos(lt, sh):
    tp = sh.L(1) - 0.2          # パスが出る
    tr = tp + 0.8
    tz = sh.L(2)                # 止まって外へ
    ts = sh.L(3) + 0.3          # 奪う
    y7 = kf(lt, [(0, Y7_0), (tr, Y7_0), (tr + 0.5, Y7_good), (tz + 0.4, Y7_good), (tz + 2.0, (0.68, 0.82)), (ts, (0.72, 0.80))])
    b4 = kf(lt, [(0, B4_0), (tp + 0.1, B4_0), (tr + 0.4, B4_stop), (tz + 0.4, B4_stop), (tz + 2.0, (0.64, 0.76)),
                 (ts, (0.74, 0.77)), (ts + 1.6, (0.70, 0.98))])
    if lt < tp:
        b = front(Y6)
    elif lt < tr:
        b = kick(lt, tp, tr, front(Y6), front(Y7_0))
    elif lt < ts - 0.4:
        b = front(y7)
    elif lt < ts:
        b = kick(lt, ts - 0.4, ts, front((0.71, 0.81)), (0.745, 0.79))
    else:
        b = back(b4)
    return y7, b4, b, dict(tp=tp, tr=tr, tz=tz, ts=ts)


def shot_after(ctx, lt, sh):
    match_base(ctx, (1.22, (0.58, 0.70)))
    y7, b4, b, ev = after_pos(lt, sh)
    if ev["tp"] < lt < ev["tr"] + 0.6:
        arrow(ctx, straight(back(B4_0), front(B4_stop, (0, -0.04))), GRN, 10, dash=[22, 14],
              prog=eio((lt - ev["tp"]) / 0.6), alpha=clamp((ev["tr"] + 0.6 - lt) / 0.3))
    if ev["tz"] < lt < ev["ts"] + 0.2:
        stance(ctx, b4, -35, GRN, clamp((lt - ev["tz"]) / 0.3))
        if lt > ev["tz"] + 0.3:
            arrow(ctx, bez(front(Y7_good), (0.62, 0.86), (0.78, 0.80)), GRN, 9, dash=[20, 12],
                  prog=eio((lt - ev["tz"] - 0.3) / 0.6), alpha=clamp((ev["tz"] + 2.0 - lt) / 0.3))
    actors(ctx, [("P", Y6, dict(team="Y", num="6")), ("P", y7, dict(team="Y", num="7")),
                 ("P", Y9, dict(team="Y", num="9")), ("P", b4, dict(team="B", num="4", glow=GRN if lt > ev["tp"] else None)),
                 ("P", B2, dict(team="B", num="2")), ("P", B5, dict(team="B", num="5")),
                 ("P", GK, dict(team="B", num="1")), ("B", b, {})])
    if ev["tp"] + 0.3 < lt < ev["tz"]:
        callout(ctx, "すぐ寄せる", b4, col=DGRN, size=32)
    if ev["tz"] + 0.2 < lt < ev["ts"] - 0.3:
        callout(ctx, "外へ追い込む", b4, col=DGRN, size=32)
    stamp(ctx, "奪った！", lt, ev["ts"] + 0.1, BLU, 760)
    title_card(ctx, lt, "06", "改善後のイメージ", dur=0.7, col=(0.1, 0.6, 0.3))


# ================= まとめ =================
def shot_summary(ctx, lt, sh):
    match_base(ctx, (1.22, (0.58, 0.70)))
    actors(ctx, [("P", Y7_good, dict(team="Y", num="7")), ("P", B4_stop, dict(team="B", num="4")), ("B", front(Y7_good), {})])
    dim(ctx, 0.62)
    cards = [(sh.L(1), "寄せる選手", "{すぐ寄せて}、止まって\n構えられているか", (0.55, 0.8, 1.0)),
             (sh.L(2), "奪う選手", "行かせる方向を決めて、\n{奪うタイミング}を待てているか", YEL)]
    for i, (t0, head, body, col) in enumerate(cards):
        if lt < t0:
            continue
        a = clamp((lt - t0) / 0.3)
        y = 440 + i * 360 + (1 - a) * 40
        panel(ctx, 60, y, 960, 300, 0.92 * a, 34, border=col)
        pill(ctx, head, 540, y, 36, shade(col, 0.8), INK, alpha=a)
        text(ctx, body, 540, y + 165, 56, WHT, True, None, alpha=a, maxw=880)
    if lt > sh.L(3):
        a = clamp((lt - sh.L(3)) / 0.3)
        pill(ctx, "練習と試合で、見てあげてください", 540, 1200, 38, (0.12, 0.62, 0.32), alpha=a)
    title_card(ctx, lt, "07", "まとめ", dur=0.6, col=(0.12, 0.62, 0.32))


# ================= 台本 =================
# (ナレーション, 字幕, 次の行までの間, 最低の長さ)
def shots():
    S = []
    S.append(Shot("失敗例", [
        ("試合でよくある、この場面。", "試合でよくある場面"),
        ("相手がボールを持っているのに、守備の寄せが遅れて…", "守備の寄せが{遅れて}…", 0.2, 3.4),
        ("慌てて飛び込んだところを、かわされてしまいました。", "飛び込んで{かわされた}"),
    ], shot_fail, lead=0.9, tail=0.8))
    S.append(Shot("なぜ起きた？", [
        ("なぜ取れなかったのか。止めて見てみましょう。", "止めて見てみよう", 0.6),
        ("まず、ボールに寄せるのが遅く、相手に、前を向いてスピードに乗る時間を、あたえていました。", "{寄せが遅く}、前を向かれた", 1.0),
        ("そして、慌てて近づいたので、止まれないまま、ボールが足元にあるうちに、足を出していました。", "止まれずに{飛び込んだ}", 1.0),
        ("体も正面を向いていて、右にも左にも、抜かれる形でした。", "{正面}を向いていた", 1.0),
        ("早く寄せて、手前で止まり、体を斜めにして構えれば、外へ追い込んで、奪うチャンスが生まれます。", "早く寄せて{止まって構える}", 0.6, 5.0),
    ], shot_why, lead=0.9, sfx=[(0.15, "freeze")]))
    S.append(Shot("改善メニュー", [
        ("これを改善するメニューを、三つ紹介します。", "改善メニューを{3つ}紹介"),
        ("一つ目は、いったいいちのラインゴールゲーム。守備が、反対側にいる攻撃へパスを出して、スタートします。", "守備からのパスでスタート"),
        ("攻撃は、反対側のラインを、ドリブルで通過したらクリア。", "ドリブルで通過 → {攻撃クリア}", 0.3, 5.0),
        ("守備は、ボールを奪って、攻撃側にある二つの門の、どちらかをドリブルで通ったらクリアです。", "奪って門を通過 → {守備クリア}", 0.3, 4.6),
        ("パスを出したら、すぐに寄せて、ボールの手前で止まる。これがポイントです。", "すぐ寄せて{手前で止まる}", 0.4, 3.6),
    ], shot_m1, lead=1.9))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("二つ目は、二つの門を使った、いったいいち。攻撃は、左右どちらかの門を、ドリブルで通ったらクリア。", "どちらかの門 → {攻撃クリア}", 0.3, 5.4),
        ("守備は、体を斜めにして、片方の門をふさぎ、もう片方へ追い込みます。", "体を{斜め}にして追い込む", 0.2),
        ("奪って、スタートのラインをドリブルで越えたら、守備のクリアです。", "奪ってライン通過 → {守備クリア}", 0.3, 3.6),
    ], shot_m2, lead=0.2))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("三つ目は、二対二のラインゴールゲーム。ルールは、一つ目と同じです。", "ルールは①と同じ"),
        ("一人目がボールに寄せて、二人目は、その斜め後ろでカバー。二人で奪えるかが、ポイントです。", "1人目が寄せ、{2人目がカバー}", 0.3, 5.4),
    ], shot_m3, lead=0.2))
    S.append(Shot("ポイント・声かけ", [
        ("練習中に、意識するポイントです。", ""),
        ("寄せる選手は、パスが出たら、すぐ寄せているか。ボールの手前で、止まって構えられているか。", "", 0.6, 5.2),
        ("体を斜めにして、行かせる方向を決めているか。ボールが足から離れた瞬間に、足を出せているか。", "", 0.6, 5.0),
    ], shot_points, lead=1.0))
    S.append(Shot("ポイント・声かけ", [
        ("声かけは、答えを教えるより、問いかけで。", ""),
        ("もっと早く寄せるには、どうしたらいい？", "", 1.3),
        ("どこで止まっていたら、抜かれなかったと思う？", "", 1.3),
        ("どっちに、いかせたかった？", "", 1.3),
        ("いつ足を出したら、取れそう？", "", 1.2),
    ], shot_coach, lead=0.3))
    S.append(Shot("アレンジ", [
        ("慣れてきたら、アレンジで負荷を変えましょう。", "慣れてきたら{負荷}を変える"),
        ("攻撃に負荷をかけるなら、時間制限や、通過するラインの幅をせまくします。", "", 0.4, 3.6),
        ("守備に負荷をかけるなら、守備のスタート位置を遠くして、寄せる距離を長くする。攻撃を一人増やして、いったいにで守る。", "", 0.5, 4.6),
    ], shot_arrange, lead=0.9))
    S.append(Shot("改善後", [
        ("練習を重ねると、試合ではこう変わります。", "試合ではこう変わる"),
        ("パスが出たら、すぐに寄せて、", "パスが出たら{すぐ寄せる}", 0.2, 2.2),
        ("手前で止まり、体を斜めにして、外へ追い込みます。", "止まって、{外へ追い込む}", 0.3, 2.6),
        ("ボールが足から離れた瞬間に、奪いました。", "離れた瞬間に{奪う}", 0.4, 3.0),
    ], shot_after, lead=0.9))
    S.append(Shot("まとめ", [
        ("まとめです。", ""),
        ("寄せる選手は、すぐ寄せて、止まって構えられているか。", "", 0.6),
        ("奪う選手は、行かせる方向を決めて、奪うタイミングを待てているか。", "", 0.6),
        ("この二つを、練習と試合で、見てあげてください。", "", 0.4, 3.2),
    ], shot_summary, lead=0.8, tail=1.2))
    return S


SFX = {shot_m1: m1_sfx, shot_m2: m2_sfx, shot_m3: m3_sfx, shot_fail: fail_sfx}
WHOOSH = (shot_fail, shot_why, shot_m1, shot_points, shot_arrange, shot_after, shot_summary)

if __name__ == "__main__":
    if "--narration" in sys.argv:
        for s in shots():
            for ln in s.lines:
                if ln[0]:
                    print(ln[0])
        sys.exit()
    out = sys.argv[1]
    mv = Movie(TITLE, SECTIONS, shots(), out)
    mv.build()   # 1回目：タイミング計算
    for s in mv.shots:
        if s.drawf in SFX:
            s.sfx = SFX[s.drawf](s)
        elif s.drawf is shot_after:
            ts = s.L(3) + 0.3
            s.sfx = [(s.L(1) - 0.2, "kick"), (ts, "pop"), (ts + 0.3, "ding")]
        if s.drawf in WHOOSH:
            s.sfx = s.sfx + [(0.0, "whoosh")]
    if "--preview" in sys.argv:
        mv.build()
        ts = []
        for s in mv.shots:
            ts += [s.start + s.T * k for k in (0.2, 0.45, 0.7, 0.92)]
        print(mv.render(preview=ts))
    else:
        print(mv.render(), round(mv.total, 1))
