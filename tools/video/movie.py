import sys
from eng import *

SECTIONS = ["失敗例", "なぜ起きた？", "改善メニュー", "ポイント・声かけ", "アレンジ", "改善後", "まとめ"]
TITLE = "スペースへのパスが{取られる}…原因と改善メニュー"


# ---------- helpers ----------
def front(p, d=(0.0, -0.028)):
    return (p[0] + d[0], p[1] + d[1])


def kick(lt, t0, t1, a, b):
    if lt <= t0:
        return a
    if lt >= t1:
        return b
    return lerp(a, b, (lt - t0) / (t1 - t0))


def actors(ctx, items):
    """items: (kind, (u,v), opts) を奥から描く"""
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


# ================= 試合シーン（失敗例・原因・改善後で共通） =================
Y7_0, Y7_1 = (0.42, 0.82), (0.44, 0.66)
Y10_0, Y10_on = (0.70, 0.52), (0.74, 0.46)
Y10_good = (0.85, 0.60)
Y9 = (0.50, 0.28)
B4_0, B4_on = (0.58, 0.50), (0.60, 0.555)
B2, B5, GK = (0.30, 0.52), (0.42, 0.30), (0.5, 0.05)


def match_base(ctx, cam=(1.22, (0.58, 0.58))):
    V.set_cam(cam[0], cam[1])
    draw_grass(ctx)
    match_lines(ctx)


def shot_fail(ctx, lt, sh):
    match_base(ctx)
    tk = sh.L(1, 1.4)          # パスを出す瞬間
    ti = tk + 0.55             # カット
    y7 = kf(lt, [(0, Y7_0), (tk, Y7_1)])
    y10 = kf(lt, [(0, Y10_0), (tk - 0.6, Y10_on)])
    b4 = kf(lt, [(0, B4_0), (tk, B4_0), (ti, B4_on), (ti + 2.0, (0.62, 0.92))])
    y9 = kf(lt, [(0, (0.48, 0.36)), (tk, Y9)])
    b5 = kf(lt, [(0, (0.44, 0.36)), (tk, B5)])
    if lt < tk:
        bp = front(y7)
    elif lt < ti:
        bp = kick(lt, tk, ti, front(Y7_1), front(B4_on, (0, 0.0)))
    else:
        bp = front(b4, (0, 0.03))
    if tk - 0.1 < lt < ti + 0.4:
        arrow(ctx, straight(front(Y7_1), Y10_on), (1, 1, 1), 8, alpha=0.55, dash=[20, 16])
    y7r = kf(lt, [(0, Y7_1), (ti, Y7_1), (ti + 2.0, (0.52, 0.86))]) if lt > tk else y7
    y10r = kf(lt, [(0, Y10_on), (ti, Y10_on), (ti + 2.0, (0.70, 0.72))]) if lt > tk else y10
    actors(ctx, [("P", y7r, dict(team="Y", num="7")), ("P", y10r, dict(team="Y", num="10")),
                 ("P", y9, dict(team="Y", num="9")), ("P", b4, dict(team="B", num="4")),
                 ("P", B2, dict(team="B", num="2")), ("P", b5, dict(team="B", num="5")),
                 ("P", GK, dict(team="B", num="1")), ("B", bp, {})])
    if lt > ti:
        callout(ctx, "カット！", b4, col=RED, alpha=clamp((lt - ti) / 0.2) * clamp((ti + 1.6 - lt) / 0.3))
    title_card(ctx, lt, "01", "試合中の失敗例", dur=0.7, col=(0.75, 0.18, 0.2))


def shot_why(ctx, lt, sh):
    z = kf(lt, [(0.2, 1.22), (1.0, 1.5)])
    focus = kf(lt, [(0.2, (0.58, 0.58)), (1.0, (0.63, 0.58))])
    match_base(ctx, (z, focus))
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    y10 = Y10_on if lt < l3 + 0.3 else kf(lt, [(l3 + 0.3, Y10_on), (l3 + 1.5, Y10_good)])
    # 1) 出し手の目線
    if l1 <= lt < l2:
        vision(ctx, Y7_1, Y10_on, 16, 0.45, (1, 1, 1), 0.3 * clamp((lt - l1) / 0.4))
    # 2) ボールと相手のライン
    if l2 <= lt:
        a = clamp((lt - l2) / 0.4) * (1 - 0.6 * clamp((lt - l3) / 0.4))
        arrow(ctx, straight(front(Y7_1), Y10_on), RED, 12, prog=eio((lt - l2) / 0.8), alpha=a, head=False)
    # 3) ずれた位置
    if lt >= l3:
        a = clamp((lt - l3) / 0.4)
        ground_ring(ctx, Y10_good, 0.07, GRN, a, dash=[14, 10], t=lt)
        if lt > l3 + 1.3:
            arrow(ctx, straight(front(Y7_1), Y10_good), GRN, 12, prog=eio((lt - l3 - 1.3) / 0.6), dash=[24, 14])
    items = [("P", Y7_1, dict(team="Y", num="7", glow=ACC if l1 <= lt < l2 else None)),
             ("P", y10, dict(team="Y", num="10", glow=ACC if l2 <= lt else None)),
             ("P", Y9, dict(team="Y", num="9")), ("P", B4_0 if lt < l1 else B4_0, dict(team="B", num="4", glow=RED if lt >= l1 else None)),
             ("P", B2, dict(team="B", num="2")), ("P", B5, dict(team="B", num="5")), ("B", front(Y7_1), {})]
    if lt >= l3 + 0.3:
        items.append(("P", Y10_on, dict(team="Y", ghost=True)))
    actors(ctx, items)
    if l1 + 0.6 <= lt < l2:
        callout(ctx, "相手が見えていない", B4_0, col=RED)
        callout(ctx, "仲間だけ見ている", Y7_1, dy=-100, col=(0.35, 0.38, 0.45))
    if l2 + 0.8 <= lt < l3:
        callout(ctx, "ライン上で待っている", Y10_on, col=RED)
    if lt >= l3 + 1.5:
        callout(ctx, "ここなら通る", Y10_good, col=(0.1, 0.6, 0.3))
    freeze_fx(ctx, lt, 0.15)
    title_card(ctx, lt, "02", "なぜ起きた？", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= メニュー① 2対1 ラインゴール =================
G1 = dict(u0=0.12, u1=0.88, v0=0.15, v1=0.92)


def grid(ctx, lt, g, reveal=0.0, goals=True, line_col=YEL, def_line=False, top_w=1.0, goal_alpha=1.0):
    a = clamp((lt - reveal) / 0.4)
    for i, (u, v) in enumerate([(g["u0"], g["v0"]), (g["u1"], g["v0"]), (g["u0"], g["v1"]), (g["u1"], g["v1"])]):
        if lt > reveal + i * 0.08:
            uu = u
            if v == g["v0"]:
                uu = 0.5 + (u - 0.5) * top_w
            cone(ctx, uu, v)
    gline(ctx, wline((g["u0"], g["v0"]), (g["u0"], g["v1"])), WHT, 4, 0.35 * a, [12, 14])
    gline(ctx, wline((g["u1"], g["v0"]), (g["u1"], g["v1"])), WHT, 4, 0.35 * a, [12, 14])
    ua, ub = 0.5 + (g["u0"] - 0.5) * top_w, 0.5 + (g["u1"] - 0.5) * top_w
    gline(ctx, wline((ua, g["v0"]), (ub, g["v0"])), line_col, 9, 0.95 * a, [26, 14])
    if goals:
        mini_goal(ctx, 0.27, g["v1"] + 0.02, col=BLU, alpha=a * goal_alpha)
        mini_goal(ctx, 0.73, g["v1"] + 0.02, col=BLU, alpha=a * goal_alpha)
    if def_line:
        gline(ctx, wline((g["u0"], g["v1"]), (g["u1"], g["v1"])), BLU, 9, 0.95 * def_line, [26, 14])


def m1_positions(lt, sh, rep_t, mode):
    """mode 'atk' 攻撃クリア / 'def' 守備クリア。rep_t=開始時刻"""
    t = lt - rep_t
    D0, A10, A20 = (0.5, 0.07), (0.38, 1.09), (0.62, 1.09)
    tp = 0.3          # 守備→攻撃へのパス
    tr = tp + 0.9     # 受ける
    d = kf(t, [(0, D0), (tr, D0), (tr + 1.0, (0.44, 0.58))])
    a1 = kf(t, [(0, A10), (tr - 0.3, (0.38, 0.95)), (tr + 1.0, (0.40, 0.76))])
    if mode == "atk":
        a2 = kf(t, [(0, A20), (tr, (0.62, 0.92)), (tr + 1.0, (0.72, 0.70))])
        tk = tr + 1.3
        a2 = kf(t, [(0, A20), (tr, (0.62, 0.92)), (tr + 1.0, (0.72, 0.70)), (tk + 0.5, (0.72, 0.66)),
                    (tk + 2.2, (0.70, 0.08))])
        d = kf(t, [(0, D0), (tr, D0), (tr + 1.0, (0.44, 0.58)), (tk + 0.5, (0.50, 0.60)), (tk + 2.0, (0.60, 0.30))])
        if t < tp:
            b = front(D0, (0, 0.03))
        elif t < tr:
            b = kick(t, tp, tr, front(D0, (0, 0.03)), front((0.38, 0.95)))
        elif t < tk:
            b = front(a1)
        elif t < tk + 0.5:
            b = kick(t, tk, tk + 0.5, front((0.40, 0.76)), front((0.72, 0.66)))
        else:
            b = front(a2)
        ev = dict(kicks=[tp, tk], clear=tk + 1.9)
    else:
        a2 = kf(t, [(0, A20), (tr, (0.62, 0.92)), (tr + 1.0, (0.50, 0.40))])  # 相手の真後ろ＝ライン上
        tk = tr + 1.2
        ti = tk + 0.35
        d = kf(t, [(0, D0), (tr, D0), (tr + 1.0, (0.46, 0.56)), (ti, (0.465, 0.53)), (ti + 1.0, (0.34, 0.78))])
        if t < tp:
            b = front(D0, (0, 0.03))
        elif t < tr:
            b = kick(t, tp, tr, front(D0, (0, 0.03)), front((0.38, 0.95)))
        elif t < tk:
            b = front(a1)
        elif t < ti:
            b = kick(t, tk, ti, front((0.40, 0.76)), (0.462, 0.555))
        elif t < ti + 1.0:
            b = front(d, (0, 0.03))
        else:
            b = kick(t, ti + 1.0, ti + 1.5, front((0.34, 0.78), (0, 0.03)), (0.28, 0.955))
        ev = dict(kicks=[tp, tk, ti + 1.0], clear=ti + 1.5, cut=ti)
    return d, a1, a2, b, ev, tk


def shot_m1(ctx, lt, sh):
    V.set_cam(0.86, (0.5, 0.66))
    draw_grass(ctx)
    grid(ctx, lt, G1, reveal=sh.L(1) - 0.3)
    r1, r2 = sh.L(2), sh.L(3)
    if lt < r1:
        d, a1, a2, b = (0.5, 0.07), (0.38, 1.09), (0.62, 1.09), (0.5, 0.10)
        items = [("P", d, dict(team="B")), ("P", a1, dict(team="Y")), ("P", a2, dict(team="Y")), ("B", b, {})]
        actors(ctx, items)
        if lt > sh.L(1) + 0.4:
            a = clamp((lt - sh.L(1) - 0.4) / 0.3)
            pill(ctx, "攻撃2人（ここで待つ）", 540, V.P(0.5, 1.09)[1] + 62, 30, (0.75, 0.55, 0.0), alpha=a)
            pill(ctx, "守備1人（ボールを持って待つ）", 540, V.P(0.5, 0.07)[1] - 80, 30, BLU, alpha=a)
            pill(ctx, "攻撃：ドリブル通過ライン", 540, V.P(0.5, 0.15)[1] + 60, 30, (0.75, 0.55, 0.0), alpha=a)
            pill(ctx, "守備のゴール×2", 540, V.P(0.5, 0.92)[1] - 70, 30, BLU, alpha=a)
    else:
        mode, rt = ("atk", r1) if lt < r2 else ("def", r2)
        d, a1, a2, b, ev, tk = m1_positions(lt, sh, rt, mode)
        t = lt - rt
        if mode == "atk" and tk - 0.6 < t < tk + 0.6:
            arrow(ctx, straight(front(a1), (0.72, 0.66)), GRN, 10, prog=eio((t - tk + 0.6) / 0.5), dash=[22, 14])
        if mode == "def" and tk - 0.6 < t < tk + 0.5:
            arrow(ctx, straight(front(a1), a2), RED, 10, prog=eio((t - tk + 0.6) / 0.5), head=False)
        actors(ctx, [("P", d, dict(team="B")), ("P", a1, dict(team="Y")), ("P", a2, dict(team="Y")), ("B", b, {})])
        if mode == "atk":
            stamp(ctx, "攻撃クリア！", lt, rt + ev["clear"], (0.85, 0.6, 0.0), 760)
        else:
            if ev["cut"] < t < ev["cut"] + 1.0:
                callout(ctx, "ライン上で待っていた", a2, col=RED, size=32)
            stamp(ctx, "守備クリア！", lt, rt + ev["clear"], BLU, 760)
    pill(ctx, "メニュー①　2対1 ラインゴールゲーム", 540, 345, 34, (0.12, 0.62, 0.32))
    title_card(ctx, lt, "03", "改善メニュー", "3つまとめて紹介", dur=1.6)


def m1_sfx(sh):
    out = []
    for rt, mode in ((sh.L(2), "atk"), (sh.L(3), "def")):
        class _S: pass
        _, _, _, _, ev, _ = m1_positions(rt, sh, rt, mode)
        out += [(rt + k, "kick") for k in ev["kicks"]]
        out.append((rt + ev["clear"], "ding"))
        if "cut" in ev:
            out.append((rt + ev["cut"], "miss"))
    return out


# ================= メニュー② 3対1 鳥かご =================
SQ = (0.25, 0.75, 0.22, 0.78)


def shot_m2(ctx, lt, sh):
    V.set_cam(1.0, (0.5, 0.5))
    draw_grass(ctx)
    u0, u1, v0, v1 = SQ
    for p in [(u0, v0), (u1, v0), (u0, v1), (u1, v1)]:
        cone(ctx, *p)
    gline(ctx, [(u0, v0), (u1, v0), (u1, v1), (u0, v1), (u0, v0)], WHT, 4, 0.45, [12, 12])
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    A1, A2, A3 = (0.5, v1), (u0, 0.5), (u1, 0.5)
    D = (0.5, 0.5)
    cnt = 0
    a2 = A2
    d = D
    a3 = A3
    # L1: パス回し  A1→A3→A1→A2
    seq = [(l1 + 0.6, A1, A3), (l1 + 1.6, A3, (0.5, v1)), (l1 + 2.6, (0.5, v1), A2)]
    b = front(A1, (0, -0.03))
    for t0, a, bb in seq:
        if lt >= t0:
            cnt += 1
            b = kick(lt, t0, t0 + 0.6, front(a, (0, -0.02)), front(bb, (0, -0.02)))
    dd = kf(lt, [(l1, D), (l1 + 0.9, (0.6, 0.55)), (l1 + 1.9, (0.52, 0.62)), (l1 + 2.9, (0.42, 0.55))])
    d = dd
    if lt >= l2:
        # A2(ボール) → A1 に出したいが、間に相手。A1 が横へ動いて受ける
        d = kf(lt, [(l2, (0.42, 0.55)), (l2 + 0.6, (0.40, 0.64))])
        a1 = kf(lt, [(l2, (0.5, v1)), (l2 + 1.4, (0.5, v1)), (l2 + 2.2, (0.66, v1))])
        tk = l2 + 2.5
        b = front(A2, (0, -0.02)) if lt < tk else kick(lt, tk, tk + 0.6, front(A2, (0, -0.02)), front((0.66, v1), (0, -0.02)))
        if lt < tk:
            col = RED if lt < l2 + 1.9 else GRN
            tgt = a1
            arrow(ctx, straight(front(A2), tgt), col, 10, head=col == GRN, dash=None if col == RED else [22, 14],
                  alpha=clamp((lt - l2 - 0.5) / 0.3))
        cnt = 3 + (1 if lt >= tk else 0)
    else:
        a1 = (0.5, v1)
    if lt >= l3:
        # A1 → A3 へのパスをカット → 交代
        a1 = (0.66, v1)
        tk = l3 + 0.4
        d = kf(lt, [(l3, (0.40, 0.64)), (l3 + 0.9, (0.70, 0.56))])
        b = kick(lt, tk, tk + 0.55, front(a1, (0, -0.02)), (0.705, 0.585))
        if lt > tk + 0.55:
            b = front(d, (0, 0.02))
        cnt = 4
        sw = l3 + 1.6
        if lt > sw:
            k = eio((lt - sw) / 1.0)
            d_new = lerp((0.70, 0.56), A3, k)
            a3_new = lerp(A3, (0.5, 0.5), k)
            d, a3 = a3_new, d_new
            b = (0.6, 0.6) if lt < sw + 1 else front(A1, (0, -0.03))
    items = [("P", a1, dict(team="Y")), ("P", a2, dict(team="Y")), ("P", a3, dict(team="Y")), ("P", d, dict(team="B")), ("B", b, {})]
    if lt >= l3 + 1.6:
        # 交代後：もとの守備は外（黄）、取られた選手が中（青）
        items = [("P", a1, dict(team="Y")), ("P", a2, dict(team="Y")), ("P", a3, dict(team="Y")), ("P", d, dict(team="B")), ("B", b, {})]
    actors(ctx, items)
    # パスカウンター
    panel(ctx, 300, 400, 480, 84, 0.8, 42)
    text(ctx, "パス", 370, 442, 34, WHT, True, None)
    for i in range(5):
        on = i < min(cnt, 5)
        ctx.arc(460 + i * 66, 442, 22, 0, 2 * math.pi)
        ctx.set_source_rgba(*(ACC if on else (1, 1, 1)), 1 if on else 0.2); ctx.fill()
    if l2 + 0.6 < lt < l2 + 1.9:
        callout(ctx, "間に相手", (0.40, 0.64), col=RED, size=32)
    if l3 + 0.95 < lt < l3 + 2.6:
        stamp(ctx, "取られたら交代", lt, l3 + 0.95, BLU, 760, l3 + 2.6)
    pill(ctx, "メニュー②　3対1 鳥かご", 540, 345, 34, (0.12, 0.62, 0.32))


def m2_sfx(sh):
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    return [(l1 + 0.6, "kick"), (l1 + 1.6, "kick"), (l1 + 2.6, "kick"), (l2 + 2.5, "kick"), (l2 + 3.1, "pop"),
            (l3 + 0.4, "kick"), (l3 + 0.95, "miss")]


# ================= メニュー③ 3対2 ラインゴール =================
G3 = dict(u0=0.08, u1=0.92, v0=0.15, v1=0.92)


def shot_m3(ctx, lt, sh):
    V.set_cam(1.0, (0.5, 0.55))
    draw_grass(ctx)
    grid(ctx, lt, G3, reveal=-1)
    l1, l2 = sh.L(1), sh.L(2)
    t = lt - l1
    D1_0, D2_0 = (0.42, 0.07), (0.58, 0.07)
    tp, tr = 0.4, 1.3
    d1 = kf(t, [(0, D1_0), (tr, D1_0), (tr + 1.2, (0.50, 0.62))])
    d2 = kf(t, [(0, D2_0), (tr, D2_0), (tr + 1.2, (0.34, 0.55))])
    a1 = kf(t, [(0, (0.30, 1.02)), (tr + 1.2, (0.24, 0.66))])   # 左：D2 の影
    a2 = kf(t, [(0, (0.50, 1.02)), (tr, (0.5, 0.92)), (tr + 1.2, (0.50, 0.78))])
    a3 = kf(t, [(0, (0.70, 1.02)), (tr + 1.2, (0.70, 0.70)), (l2 - l1 + 0.3, (0.70, 0.70)), (l2 - l1 + 1.0, (0.80, 0.62))])
    tk = l2 - l1 + 1.4
    a3 = kf(t, [(0, (0.70, 1.02)), (tr + 1.2, (0.70, 0.70)), (l2 - l1 + 0.3, (0.70, 0.70)), (l2 - l1 + 1.0, (0.80, 0.62)),
                (tk + 0.6, (0.80, 0.60)), (tk + 2.4, (0.76, 0.08))])
    d1 = kf(t, [(0, D1_0), (tr, D1_0), (tr + 1.2, (0.50, 0.62)), (tk + 0.6, (0.56, 0.62)), (tk + 2.2, (0.66, 0.32))])
    if t < tp:
        b = front(D1_0, (0, 0.03))
    elif t < tr:
        b = kick(t, tp, tr, front(D1_0, (0, 0.03)), front((0.5, 0.92)))
    elif t < tk:
        b = front(a2)
    elif t < tk + 0.6:
        b = kick(t, tk, tk + 0.6, front((0.50, 0.78)), front((0.80, 0.60)))
    else:
        b = front(a3)
    if tr + 1.2 < t < tk:
        arrow(ctx, straight(front(a2), a1), RED, 9, head=False, alpha=0.9)
        arrow(ctx, straight(front(a2), a3), GRN, 9, dash=[22, 14], alpha=clamp((t - (l2 - l1 + 1.0)) / 0.3))
    actors(ctx, [("P", d1, dict(team="B")), ("P", d2, dict(team="B")), ("P", a1, dict(team="Y")),
                 ("P", a2, dict(team="Y")), ("P", a3, dict(team="Y")), ("B", b, {})])
    if tr + 1.4 < t < tk:
        callout(ctx, "影に入っている", a1, col=RED, size=30)
    if l2 - l1 + 1.0 < t < tk + 0.3:
        callout(ctx, "空いている", a3, col=(0.1, 0.6, 0.3), size=30)
    stamp(ctx, "攻撃クリア！", lt, l1 + tk + 2.1, (0.85, 0.6, 0.0), 760)
    pill(ctx, "メニュー③　3対2 ラインゴールゲーム", 540, 345, 34, (0.12, 0.62, 0.32))


def m3_sfx(sh):
    l1, l2 = sh.L(1), sh.L(2)
    tk = l2 - l1 + 1.4
    return [(l1 + 0.4, "kick"), (l1 + tk, "kick"), (l1 + tk + 2.1, "ding")]


# ================= ポイント =================
def m1_freeze_scene(ctx, ytop=760):
    V.__init__(ytop=ytop, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    grid(ctx, 99, G1)


def shot_points(ctx, lt, sh):
    m1_freeze_scene(ctx)
    l1, l2 = sh.L(1), sh.L(2)
    A1, A2on, A2good, D = (0.40, 0.76), (0.50, 0.42), (0.74, 0.62), (0.46, 0.58)
    if l1 <= lt < l2:
        ang = kf(lt, [(l1 + 0.3, (0.62, 0.40)), (l1 + 1.4, D)])
        vision(ctx, A1, ang, 30, 0.5, ACC, 0.32)
    a2 = A2on if lt < l2 + 1.8 else kf(lt, [(l2 + 1.8, A2on), (l2 + 2.8, A2good)])
    if lt >= l2:
        arrow(ctx, straight(front(A1), A2on), RED, 10, head=False, prog=eio((lt - l2) / 0.6),
              alpha=1 - 0.6 * clamp((lt - l2 - 1.8) / 0.4))
    if lt >= l2 + 2.8:
        ground_ring(ctx, A2good, 0.07, GRN, clamp((lt - l2 - 2.8) / 0.3), dash=[14, 10], t=lt)
        arrow(ctx, straight(front(A1), A2good), GRN, 10, dash=[22, 14], prog=eio((lt - l2 - 2.8) / 0.6))
    items = [("P", A1, dict(team="Y", glow=ACC if l1 <= lt < l2 else None)), ("P", D, dict(team="B")),
             ("P", a2, dict(team="Y", glow=ACC if lt >= l2 else None)), ("B", front(A1), {})]
    if lt >= l2 + 1.8:
        items.append(("P", A2on, dict(team="Y", ghost=True)))
    actors(ctx, items)
    # カード
    cards = [(l1, "ボールを持った選手", ["守る{相手の位置}を見ているか", "見た上で{ドリブルかパスか}判断できているか"], YEL),
             (l2, "ボールを受ける選手", ["ボールと相手の{ライン上}にいないか", "パスをもらえる{スペース}にいるか"], (0.55, 0.8, 1.0))]
    y = 330
    for t0, head, rows, col in cards:
        if lt < t0:
            continue
        a = clamp((lt - t0) / 0.3)
        panel(ctx, 50, y, 980, 200, 0.88 * a, 26, border=col)
        pill(ctx, head, 80, y + 2, 30, shade(col, 0.75), INK, anchor="l", alpha=a)
        for i, r in enumerate(rows):
            ry = y + 74 + i * 72
            if lt > t0 + 0.5 + i * 1.6:
                aa = clamp((lt - t0 - 0.5 - i * 1.6) / 0.25)
                ctx.arc(110, ry, 20, 0, 2 * math.pi); ctx.set_source_rgba(*col, aa); ctx.fill()
                text(ctx, "✓", 110, ry - 2, 28, INK, True, None, alpha=aa)
                text(ctx, r, 150, ry, 40, WHT, True, None, anchor="l", alpha=aa, maxw=860)
        y += 215
    title_card(ctx, lt, "04", "意識するポイント・声かけ", dur=0.8, col=(0.45, 0.3, 0.85))


def shot_coach(ctx, lt, sh):
    m1_freeze_scene(ctx, ytop=860)
    actors(ctx, [("P", (0.40, 0.76), dict(team="Y")), ("P", (0.46, 0.58), dict(team="B")),
                 ("P", (0.50, 0.42), dict(team="Y")), ("B", front((0.40, 0.76)), {})])
    dim(ctx, 0.45)
    pill(ctx, "声かけは「問いかけ」で", 540, 360, 40, (0.45, 0.3, 0.85))
    qs = ["今ドリブルした時、\n{相手の位置}は見れていた？", "なぜ相手に\nボールを{取られた}と思う？", "ボールを受ける位置は、\n{そこ以外}にない？"]
    for i, q in enumerate(qs):
        t0 = sh.L(i + 1)
        if lt < t0:
            continue
        a = clamp((lt - t0) / 0.25)
        y = 520 + i * 270 + (1 - a) * 30
        x = 90 if i % 2 == 0 else 150
        rrect(ctx, x, y, 840, 220, 40)
        ctx.set_source_rgba(1, 1, 1, 0.97 * a); ctx.fill()
        ctx.new_path(); ctx.move_to(x + 60, y + 218); ctx.line_to(x + 110, y + 218); ctx.line_to(x + 50, y + 262); ctx.close_path()
        ctx.fill()
        pill(ctx, "コーチ", x + 30, y + 4, 26, (0.45, 0.3, 0.85), anchor="l", alpha=a)
        text(ctx, q, x + 420, y + 120, 50, INK, True, None, alpha=a, hl=(0.85, 0.2, 0.25), maxw=780)


# ================= アレンジ =================
def shot_arrange(ctx, lt, sh):
    l1, l2 = sh.L(1), sh.L(2)
    V.__init__(ytop=820, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    top_w = kf(lt, [(l1 + 2.0, 1.0), (l1 + 3.0, 0.6)])
    goal_a = 1 - clamp((lt - l2 - 0.6) / 0.6)
    grid(ctx, 99, G1, top_w=top_w, goal_alpha=goal_a, def_line=clamp((lt - l2 - 1.0) / 0.5))
    actors(ctx, [("P", (0.40, 0.76), dict(team="Y")), ("P", (0.66, 0.70), dict(team="Y")),
                 ("P", (0.46, 0.50), dict(team="B")), ("B", front((0.40, 0.76)), {})])
    pill(ctx, "攻撃に負荷", 300, 370, 36, (0.85, 0.6, 0.0), INK, alpha=clamp((lt - l1) / 0.3))
    pill(ctx, "守備に負荷", 780, 370, 36, BLU, alpha=clamp((lt - l2) / 0.3))
    atk = [("タッチ制限", "例：2タッチまで"), ("ラインの幅をせまく", ""), ("時間制限", "例：10秒以内")]
    for i, (a, b) in enumerate(atk):
        t0 = l1 + 0.3 + i * 1.5
        if lt < t0:
            continue
        k = clamp((lt - t0) / 0.25)
        panel(ctx, 50, 430 + i * 118, 500, 100, 0.88 * k, 22, border=YEL)
        text(ctx, a, 300, 466 + i * 118, 38, WHT, True, None, alpha=k, maxw=460)
        if b:
            text(ctx, b, 300, 508 + i * 118, 26, (0.85, 0.85, 0.9), True, None, alpha=k)
    if lt >= l2:
        k = clamp((lt - l2) / 0.25)
        panel(ctx, 590, 430, 440, 220, 0.88 * k, 22, border=(0.5, 0.7, 1))
        text(ctx, "守備も\n{ドリブル通過}で\nクリア", 810, 540, 40, WHT, True, None, alpha=k, hl=(0.55, 0.8, 1.0))
    title_card(ctx, lt, "05", "アレンジ方法", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= 改善後 =================
def shot_after(ctx, lt, sh):
    match_base(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    if lt < l3:
        # 受け手がライン上から外れる → 出し手が相手を見てパス
        t = lt - l1
        y10 = kf(t, [(-1, Y10_on), (0.2, Y10_on), (1.2, Y10_good), (2.6, Y10_good), (4.6, (0.74, 0.30))])
        tk = 2.0
        y7 = Y7_1
        b4 = kf(t, [(-1, B4_0), (1.6, B4_0), (2.6, (0.66, 0.45))])
        if t < tk:
            b = front(Y7_1)
        elif t < tk + 0.6:
            b = kick(t, tk, tk + 0.6, front(Y7_1), front(Y10_good))
        else:
            b = front(y10)
        if 0.4 < t < tk:
            tgt = kf(t, [(0.4, Y10_good), (1.1, B4_0), (1.6, B4_0), (1.9, Y10_good)])
            vision(ctx, Y7_1, tgt, 30, 0.42, ACC, 0.32)
        if 1.2 < t < tk + 0.4:
            arrow(ctx, straight(front(Y7_1), Y10_good), GRN, 10, dash=[22, 14], prog=eio((t - 1.2) / 0.5))
        items = [("P", y7, dict(team="Y", num="7")), ("P", y10, dict(team="Y", num="10")),
                 ("P", Y9, dict(team="Y", num="9")), ("P", b4, dict(team="B", num="4")),
                 ("P", B2, dict(team="B", num="2")), ("P", B5, dict(team="B", num="5")),
                 ("P", GK, dict(team="B", num="1")), ("B", b, {})]
        actors(ctx, items)
        if 0.6 < t < 1.7:
            callout(ctx, "相手を見る", Y7_1, col=(0.75, 0.55, 0.0))
        if 1.0 < t < 2.4:
            callout(ctx, "ライン上から外れる", Y10_good, col=(0.1, 0.6, 0.3), size=32)
        stamp(ctx, "パスが通った！", lt, l1 + tk + 0.7, (0.1, 0.6, 0.3), 760, l3 - 0.2)
    else:
        # 相手が受け手に寄ったら、自分で運ぶ
        t = lt - l3
        b4 = kf(t, [(0, B4_0), (0.9, (0.74, 0.54))])
        y10 = Y10_good
        y7 = kf(t, [(0, Y7_1), (1.4, Y7_1), (3.6, (0.54, 0.34))])
        if 0.2 < t < 1.4:
            vision(ctx, Y7_1, kf(t, [(0.2, Y10_good), (0.9, (0.55, 0.40))]), 30, 0.42, ACC, 0.32)
        if 1.0 < t < 2.4:
            arrow(ctx, bez(front(Y7_1), (0.46, 0.50), (0.54, 0.34)), GRN, 11, prog=eio((t - 1.0) / 0.5))
        actors(ctx, [("P", y7, dict(team="Y", num="7")), ("P", y10, dict(team="Y", num="10")),
                     ("P", Y9, dict(team="Y", num="9")), ("P", b4, dict(team="B", num="4")),
                     ("P", B2, dict(team="B", num="2")), ("P", B5, dict(team="B", num="5")),
                     ("P", GK, dict(team="B", num="1")), ("B", front(y7), {})])
        if 0.9 < t < 2.4:
            callout(ctx, "寄ってきた", b4, col=RED, size=32)
        stamp(ctx, "ドリブルを選択！", lt, l3 + 2.2, (0.85, 0.6, 0.0), 760)
    title_card(ctx, lt, "06", "改善後のイメージ", dur=0.7, col=(0.1, 0.6, 0.3))


# ================= まとめ =================
def shot_summary(ctx, lt, sh):
    match_base(ctx)
    actors(ctx, [("P", Y7_1, dict(team="Y", num="7")), ("P", Y10_good, dict(team="Y", num="10")),
                 ("P", B4_0, dict(team="B", num="4")), ("B", front(Y7_1), {})])
    dim(ctx, 0.62)
    cards = [(sh.L(1), "ボールを持っている選手", "{相手の位置}を見て\n判断できているか", YEL),
             (sh.L(2), "ボールを受ける選手", "受けられる{スペース}を\n見つけられているか", (0.55, 0.8, 1.0))]
    for i, (t0, head, body, col) in enumerate(cards):
        if lt < t0:
            continue
        a = clamp((lt - t0) / 0.3)
        y = 440 + i * 360 + (1 - a) * 40
        panel(ctx, 60, y, 960, 300, 0.92 * a, 34, border=col)
        pill(ctx, head, 540, y, 36, shade(col, 0.8), INK, alpha=a)
        text(ctx, body, 540, y + 165, 62, WHT, True, None, alpha=a, maxw=880)
    if lt > sh.L(3):
        a = clamp((lt - sh.L(3)) / 0.3)
        pill(ctx, "練習と試合で、見てあげてください", 540, 1200, 38, (0.12, 0.62, 0.32), alpha=a)
    title_card(ctx, lt, "07", "まとめ", dur=0.6, col=(0.12, 0.62, 0.32))


# ================= 台本 =================
def build(out):
    S = []
    S.append(Shot("失敗例", [
        ("試合でよくある、この場面。", "試合でよくある場面"),
        ("スペースにいる仲間へ、パス。ところが…", "スペースの仲間へパス…", 0.3, 3.0),
        ("間にいた相手に、取られてしまいました。", "間にいた{相手}に取られた"),
    ], shot_fail, lead=0.9, tail=0.5))
    S.append(Shot("なぜ起きた？", [
        ("なぜ取られたのか。止めて見てみましょう。", "止めて見てみよう", 0.6),
        ("パスを出した選手は、仲間だけを見ていて、間にいる相手の位置を、つかめていませんでした。", "{相手の位置}をつかめていない", 1.0),
        ("そして仲間も、ボールと相手を結んだ、ライン上で、パスをもらおうとしていました。", "仲間も{ライン上}で待っていた", 1.0),
        ("少しずれるだけで、パスコースは空いていたんです。", "少しずれれば{空いていた}", 0.6, 3.2),
    ], shot_why, lead=0.9, sfx=[(0.15, "freeze")]))
    m1 = Shot("改善メニュー", [
        ("この二つを改善するメニューを、三つ紹介します。", "改善メニューを{3つ}紹介"),
        ("一つ目は、二対一のラインゴールゲーム。攻撃の二人と守備の一人は、それぞれ反対側で待ち、守備からのパスでスタートします。",
         "守備からのパスでスタート"),
        ("攻撃は、どちらかが反対側のラインを、ドリブルで通過したらクリア。", "ドリブルで通過 → {攻撃クリア}", 0.3, 5.6),
        ("守備は、ボールを奪って、反対側の二つのゴールにシュートできたらクリアです。", "奪ってシュート → {守備クリア}", 0.3, 5.0),
    ], shot_m1, lead=1.9)
    S.append(m1)
    m2 = Shot("改善メニュー", [
        ("", ""),
        ("二つ目は、三対一の鳥かご。三人でパスを回して、五本つながったら一点。", "5本つながれば{1点}", 0.3, 3.6),
        ("受ける選手は、ボールとの間に相手が入ったら、横に動いて、パスコースを作ります。", "間に入られたら{横に動く}", 0.3, 3.6),
        ("取られたら、取られた選手が守備と交代です。", "取られたら守備と交代", 0.3, 3.0),
    ], shot_m2, lead=0.2)
    S.append(m2)
    m3 = Shot("改善メニュー", [
        ("", ""),
        ("三つ目は、三対二のラインゴールゲーム。ルールは一つ目と同じで、見る相手と仲間が増えます。", "見る相手と仲間が{増える}"),
        ("受ける二人が、相手の影に入らず、違う場所でパスを待てるかがポイントです。", "影に入らず{違う場所}で待つ", 0.3, 5.2),
    ], shot_m3, lead=0.2)
    S.append(m3)
    S.append(Shot("ポイント・声かけ", [
        ("練習中に、意識するポイントです。", ""),
        ("ボールを持った選手は、守る相手の位置を見ているか。見た上で、ドリブルかパスかを、判断できているか。", "", 0.6),
        ("受ける仲間は、ボールと相手のライン上にいないか。パスをもらえるスペースにいるか。", "", 0.6, 4.6),
    ], shot_points, lead=1.0))
    S.append(Shot("ポイント・声かけ", [
        ("声かけは、答えを教えるより、問いかけで。", ""),
        ("今ドリブルした時、相手の位置は見れていた？", "", 1.4),
        ("なぜ、相手にボールを取られたと思う？", "", 1.4),
        ("ボールを受ける位置は、そこ以外にない？", "", 1.2),
    ], shot_coach, lead=0.3))
    S.append(Shot("アレンジ", [
        ("慣れてきたら、アレンジで負荷を変えましょう。", "慣れてきたら{負荷}を変える"),
        ("攻撃に負荷をかけるなら、タッチ数の制限、通過するラインの幅をせまくする、時間制限。", "", 0.4, 4.8),
        ("守備に負荷をかけるなら、守備もシュートではなく、ドリブル通過でクリアにします。", "", 0.5),
    ], shot_arrange, lead=0.9))
    S.append(Shot("改善後", [
        ("練習を重ねると、試合ではこう変わります。", "試合ではこう変わる"),
        ("受ける仲間は、ライン上から外れて、", "受け手は{ライン上}から外れる", 0.2),
        ("相手の位置を見た選手から、パスが通ります。", "相手を見て{パス}", 0.4, 3.2),
        ("相手が仲間に寄ってきたら、今度は自分でドリブル。判断を変えられるようになります。", "寄ってきたら{ドリブル}", 0.4, 4.0),
    ], shot_after, lead=0.9))
    S.append(Shot("まとめ", [
        ("まとめです。", ""),
        ("ボールを持っている選手は、相手の位置を見て、判断できているか。", "", 0.6),
        ("ボールを受ける選手は、受けられるスペースを、見つけられているか。", "", 0.6),
        ("この二つを、練習と試合で、見てあげてください。", "", 0.4, 3.2),
    ], shot_summary, lead=0.8, tail=1.2))
    mv = Movie(TITLE, SECTIONS, S, out)
    return mv


def add_sfx(mv):
    """L 時刻が決まった後に SE を足す（build 前に一度タイミングだけ計算）"""
    pass


if __name__ == "__main__":
    out = sys.argv[1]
    mv = build(out)
    # 1回目：タイミング計算のためだけに build
    mv.build()
    sh = {id(s): s for s in mv.shots}
    for s in mv.shots:
        if s.drawf is shot_fail:
            tk = s.L(1, 1.4)
            s.sfx = [(0.2, "whistle"), (tk, "kick"), (tk + 0.55, "miss")]
        elif s.drawf is shot_m1:
            s.sfx = [(t, k) for t, k in m1_sfx(s)]
        elif s.drawf is shot_m2:
            s.sfx = m2_sfx(s)
        elif s.drawf is shot_m3:
            s.sfx = m3_sfx(s)
        elif s.drawf is shot_after:
            s.sfx = [(s.L(1) + 2.0, "kick"), (s.L(1) + 2.7, "ding"), (s.L(3) + 2.2, "ding")]
        if s.drawf in (shot_fail, shot_why, shot_m1, shot_points, shot_arrange, shot_after, shot_summary):
            s.sfx = s.sfx + [(0.0, "whoosh")]
    if "--preview" in sys.argv:
        mv.build()
        ts = []
        for s in mv.shots:
            ts += [s.start + s.T * k for k in (0.2, 0.45, 0.7, 0.92)]
        print(mv.render(preview=ts))
    else:
        print(mv.render(), round(mv.total, 1))
