"""サッカーラボ 3本目：お団子サッカーになってしまう（v001・ショート＝3分以内）
使い方：VOICE_DIR=voice python movie_odango.py 出力名 [--preview]
"""
import sys
from eng import *
from movie_defend import front, back, kick, actors, stamp, dim, freeze_fx, gate, DGRN, DYEL

SECTIONS = ["失敗例", "なぜ起きた？", "改善メニュー", "ポイント・声かけ", "アレンジ", "改善後", "まとめ"]
TITLE = "{お団子サッカー}になる…原因と改善メニュー"


def gate_v(ctx, u, v, w=0.12, col=BLU, alpha=1.0):
    """縦向き（左右の辺）のゲート"""
    cone(ctx, u, v - w / 2, alpha=alpha)
    cone(ctx, u, v + w / 2, alpha=alpha)
    gline(ctx, wline((u, v - w / 2), (u, v + w / 2), 6), col, 8, 0.9 * alpha, [16, 10])


def safe_zone(ctx, z, alpha=1.0, label=True):
    u0, u1, v0, v1 = z
    poly(ctx, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], True)
    ctx.set_source_rgba(1, 1, 1, 0.13 * alpha); ctx.fill()
    gline(ctx, [(u0, v0), (u1, v0), (u1, v1), (u0, v1), (u0, v0)], WHT, 5, 0.8 * alpha, [14, 10])
    if label:
        x, y = V.P((u0 + u1) / 2, v1)
        pill(ctx, "安全エリア", x, y + 26, 24, (0.3, 0.35, 0.42), alpha=0.9 * alpha)


def ring_pulse(ctx, c, lt, col=GRN, a=1.0, r=0.07):
    ground_ring(ctx, c, r * (1 + 0.08 * math.sin(lt * 6)), col, a, dash=[14, 10], t=lt)


# ================= 試合シーン =================
SPREAD = dict(Y7=(0.45, 0.72), Y9=(0.55, 0.34), Y10=(0.76, 0.56), Y8=(0.24, 0.60), Y6=(0.40, 0.92),
              B4=(0.50, 0.44), B5=(0.30, 0.40), B3=(0.70, 0.40), B2=(0.62, 0.64))
CLUMP = dict(Y7=(0.46, 0.65), Y9=(0.52, 0.57), Y10=(0.57, 0.63), Y8=(0.39, 0.61), Y6=(0.45, 0.74),
             B4=(0.48, 0.58), B5=(0.41, 0.56), B3=(0.54, 0.59), B2=(0.51, 0.68))
BALL_C = (0.475, 0.625)
GK = (0.5, 0.05)
SPACE = (0.80, 0.44)


def match_base(ctx, cam=(1.22, (0.52, 0.58))):
    V.set_cam(cam[0], cam[1])
    draw_grass(ctx)
    match_lines(ctx)


def team_items(pos, glow=None, ghost=()):
    items = [("P", GK, dict(team="B", num="1"))]
    for k, p in pos.items():
        items.append(("P", p, dict(team=k[0], num=k[1:], glow=(glow or {}).get(k))))
    return items


def clump_pos(lt, t0, t1):
    return {k: kf(lt, [(t0, SPREAD[k]), (t1, CLUMP[k])]) for k in SPREAD}


def jitter(lt, amp=0.012):
    return (BALL_C[0] + amp * math.sin(lt * 7.3), BALL_C[1] + amp * math.cos(lt * 5.1))


def shot_fail(ctx, lt, sh):
    match_base(ctx)
    t_out = sh.L(2) + 0.3
    pos = clump_pos(lt, 0.4, sh.L(1) + 2.0)
    if lt < sh.L(1) + 1.0:
        b = front(pos["Y7"])
    elif lt < t_out:
        b = jitter(lt)
    else:
        b = kick(lt, t_out, t_out + 0.9, jitter(t_out), (0.55, 1.10))
    actors(ctx, team_items(pos) + [("B", b, {})])
    if sh.L(1) + 1.8 < lt < t_out + 0.2:
        callout(ctx, "お団子！", (0.48, 0.60), dy=-150, col=RED, size=40)
    stamp(ctx, "蹴り出された…", lt, t_out + 0.5, RED, 760)
    title_card(ctx, lt, "01", "試合中の失敗例", dur=0.7, col=(0.75, 0.18, 0.2))


def shot_why(ctx, lt, sh):
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    z = kf(lt, [(0.2, 1.22), (1.0, 1.45), (l2, 1.45), (l2 + 0.8, 1.1)])
    f = kf(lt, [(0.2, (0.52, 0.58)), (1.0, (0.48, 0.62)), (l2, (0.48, 0.62)), (l2 + 0.8, (0.55, 0.50))])
    match_base(ctx, (z, f))
    pos = dict(CLUMP)
    if l1 <= lt < l2 + 0.6:
        a = clamp((lt - l1) / 0.4)
        for k in ("Y7", "Y9", "Y10", "Y8", "Y6"):
            vision(ctx, pos[k], BALL_C, 26, 0.10, (1.0, 0.45, 0.45), 0.35 * a)
    if lt >= l2:
        a = clamp((lt - l2 - 0.4) / 0.4)
        ring_pulse(ctx, SPACE, lt, GRN, a, 0.09)
        ring_pulse(ctx, (0.20, 0.42), lt, GRN, a * 0.8, 0.08)
        if lt > l2 + 1.2:
            arrow(ctx, straight((0.80, 0.40), (0.62, 0.06)), GRN, 10, dash=[22, 14], prog=eio((lt - l2 - 1.2) / 0.6))
    if lt >= l3:
        k = clamp((lt - l3) / 1.0)
        pos["Y10"] = lerp(CLUMP["Y10"], SPACE, eio(k))
        if lt > l3 + 1.0:
            arrow(ctx, straight(front(CLUMP["Y7"]), SPACE), GRN, 10, dash=[22, 14], prog=eio((lt - l3 - 1.0) / 0.5))
    glow = {k: RED for k in ("Y7", "Y9", "Y10", "Y8", "Y6")} if l1 <= lt < l2 else {}
    if lt >= l3:
        glow = {"Y10": GRN}
    items = team_items(pos, glow) + [("B", BALL_C, {})]
    if lt >= l3:
        items.append(("P", CLUMP["Y10"], dict(team="Y", ghost=True)))
    actors(ctx, items)
    if l1 + 0.6 <= lt < l2:
        callout(ctx, "ボールばかり見ている", (0.48, 0.60), dy=-150, col=RED, size=36)
    if l2 + 0.8 <= lt < l3:
        callout(ctx, "空いている", SPACE, dy=-90, col=DGRN, size=32)
        callout(ctx, "ゴールへ向かえる", (0.62, 0.10), dy=-40, col=DGRN, size=28)
    if lt >= l3 + 1.0:
        callout(ctx, "ここにいれば前を向ける", SPACE, dy=-100, col=DGRN, size=30)
    freeze_fx(ctx, lt, 0.15)
    title_card(ctx, lt, "02", "なぜ起きた？", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= 練習コート（ゲート4つ＋安全エリア） =================
C = dict(u0=0.12, u1=0.88, v0=0.12, v1=0.96)
GT = dict(top=(0.5, 0.12), bot=(0.5, 0.96), left=(0.12, 0.54), right=(0.88, 0.54))


def court(ctx, zone, gw=0.16, alpha=1.0, open_hl=None, lt=0):
    u0, u1, v0, v1 = C["u0"], C["u1"], C["v0"], C["v1"]
    gline(ctx, [(u0, v0), (u1, v0), (u1, v1), (u0, v1), (u0, v0)], WHT, 4, 0.35 * alpha, [12, 14])
    safe_zone(ctx, zone, alpha)
    for k, (u, v) in GT.items():
        col = GRN if open_hl == k else YEL
        if k in ("top", "bot"):
            gate(ctx, u, v, gw, col, alpha)
        else:
            gate_v(ctx, u, v, gw, col, alpha)
    if open_hl:
        ring_pulse(ctx, GT[open_hl], lt, GRN, alpha, 0.08)


# ---- メニュー① 空いてるゲートダッシュ ----
Z1 = (0.38, 0.62, 0.42, 0.66)
A1 = [(0.43, 0.48), (0.56, 0.47), (0.45, 0.60), (0.57, 0.60), (0.50, 0.54)]
D1 = dict(top=(0.5, 0.20), left=(0.20, 0.54), right=(0.80, 0.54))


def shot_m1(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.56))
    draw_grass(ctx)
    l1, l2, l2b, l3, l4, l5 = sh.L(1), sh.L(2), sh.L(3), sh.L(4), sh.L(5), sh.L(6)
    open_k = "bot" if lt < l5 + 0.8 else "top"
    court(ctx, Z1, open_hl=open_k if lt >= l2 + 1.0 else None, lt=lt)
    att = list(A1)
    dfn = dict(D1)
    # L3：攻めクリア（下の空いたゲートへ）とタッチ（右へ行ってタッチされる）
    if lt >= l3:
        t = lt - l3
        att[2] = kf(t, [(0.2, A1[2]), (1.6, (0.50, 0.92)), (2.2, (0.50, 1.06))])
        att[3] = kf(t, [(0.6, A1[3]), (1.6, (0.72, 0.58)), (2.4, (0.72, 0.58)), (3.4, A1[3])])
        dfn["right"] = kf(t, [(0.8, D1["right"]), (1.6, (0.75, 0.58)), (2.6, D1["right"])])
    # L5：守りが動けば、別のゲートが空く
    if lt >= l5:
        t = lt - l5
        dfn["top"] = kf(t, [(0.2, D1["top"]), (0.6, (0.70, 0.30)), (1.2, (0.70, 0.78)), (1.6, (0.5, 0.88))])
    items = [("P", p, dict(team="Y")) for p in att] + [("P", p, dict(team="B")) for p in dfn.values()]
    actors(ctx, items)
    if l1 + 0.3 < lt < l3:
        k = clamp((lt - l1 - 0.3) / 0.3)
        pill(ctx, "攻め：安全エリアからスタート", 540, 430, 30, DYEL, INK, alpha=k)
        if lt > l2:
            pill(ctx, "守り3人・ゲート4つ", 540, 486, 28, BLU, alpha=clamp((lt - l2) / 0.3))
        if lt > l2b:
            pill(ctx, "守りは安全エリアに入れない", 540, 542, 28, RED, alpha=clamp((lt - l2b) / 0.3))
    if l3 <= lt < l4:
        t = lt - l3
        stamp(ctx, "クリア！", lt, l3 + 2.0, DYEL, 760, l3 + 3.2)
        if 1.5 < t < 3.0:
            callout(ctx, "タッチ→エリアに戻る", (0.74, 0.58), col=BLU, size=28)
    if l4 <= lt < l5:
        stamp(ctx, "残ったら守りの勝ち", lt, l4 + 0.4, BLU, 760)
    if lt >= l5 + 0.4:
        callout(ctx, "必ずどこかが空く", GT[open_k], dy=-80 if open_k == "top" else -90, col=DGRN, size=30)
    pill(ctx, "メニュー①　ゲートダッシュ（ボールなし）", 540, 345, 32, (0.12, 0.62, 0.32))
    title_card(ctx, lt, "03", "改善メニュー", "3つまとめて紹介", dur=1.6)


def m1_sfx(sh):
    return [(sh.L(4) + 2.0, "ding"), (sh.L(4) + 1.6, "pop"), (sh.L(5) + 0.4, "whistle")]


# ---- メニュー② ゲートドリブル2対2 ----
Z2 = (0.30, 0.70, 0.34, 0.76)


def m2_pos(lt, sh):
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    a1 = kf(lt, [(0, (0.42, 0.50)), (l2, (0.42, 0.50)), (l2 + 0.6, (0.40, 0.62)), (l2 + 1.8, (0.48, 0.90)), (l2 + 2.4, (0.50, 1.04))])
    a2 = kf(lt, [(0, (0.58, 0.60)), (l3, (0.58, 0.60)), (l3 + 0.9, (0.33, 0.58)), (l3 + 1.6, (0.24, 0.56))])
    d1 = kf(lt, [(0, (0.50, 0.22)), (l2 + 0.4, (0.50, 0.22)), (l2 + 0.8, (0.78, 0.30)), (l2 + 1.4, (0.78, 0.80)), (l2 + 1.9, (0.62, 0.88))])
    d2 = kf(lt, [(0, (0.80, 0.54)), (l3, (0.80, 0.54)), (l3 + 0.4, (0.76, 0.27)), (l3 + 1.0, (0.24, 0.27)), (l3 + 1.6, (0.21, 0.52)), (l3 + 1.7, (0.22, 0.56))])
    # ボール：L1 でパス交換、L2 で a1 がドリブル通過、L3 で a2 へパス→ d2 が奪う
    tp1, tp2 = l1 + 0.6, l1 + 2.0
    if lt < tp1:
        b = front((0.42, 0.50))
    elif lt < tp1 + 0.6:
        b = kick(lt, tp1, tp1 + 0.6, front((0.42, 0.50)), front((0.58, 0.60)))
    elif lt < tp2:
        b = front((0.58, 0.60))
    elif lt < tp2 + 0.6:
        b = kick(lt, tp2, tp2 + 0.6, front((0.58, 0.60)), front((0.42, 0.50)))
    elif lt < l3:
        b = front(a1) if lt < l2 + 2.4 else (0.50, 1.06)
    else:
        b = front(a2) if lt < l3 + 1.7 else back(d2)
    return a1, a2, d1, d2, b, dict(tp=[tp1, tp2], clear=l2 + 2.0, steal=l3 + 1.7)


def shot_m2(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.56))
    draw_grass(ctx)
    a1, a2, d1, d2, b, ev = m2_pos(lt, sh)
    court(ctx, Z2)
    if sh.L(3) <= lt < sh.L(3) + 1.7:
        callout(ctx, "エリアを出ると守りが来る", a2, col=RED, size=26)
    if lt >= sh.L(3) and lt < sh.L(3):
        pass
    a2_show = (0.42, 0.50) if lt >= sh.L(2) + 2.4 and lt < sh.L(3) else None
    items = [("P", a1 if lt < sh.L(3) else (0.42, 0.50), dict(team="Y")), ("P", a2, dict(team="Y")),
             ("P", d1, dict(team="B")), ("P", d2, dict(team="B")), ("B", b, {})]
    actors(ctx, items)
    if sh.L(1) <= lt < sh.L(2):
        pill(ctx, "エリア内は守りが入れない・ドリブルもパスも自由", 540, 430, 30, DYEL, INK, alpha=clamp((lt - sh.L(1)) / 0.3))
    stamp(ctx, "攻め1点！", lt, ev["clear"], DYEL, 760, sh.L(3))
    stamp(ctx, "守り1点！", lt, ev["steal"] + 0.1, BLU, 760)
    pill(ctx, "メニュー②　ゲートドリブル 2対2", 540, 345, 32, (0.12, 0.62, 0.32))


def m2_sfx(sh):
    _, _, _, _, _, ev = m2_pos(0, sh)
    return [(t, "kick") for t in ev["tp"]] + [(ev["clear"], "ding"), (ev["steal"], "pop"), (ev["steal"] + 0.1, "ding")]


# ---- メニュー③ 2対1・ゴール2つ ----
G3 = dict(u0=0.12, u1=0.88, v0=0.14, v1=0.96)
GOALS = ((0.30, 0.14), (0.70, 0.14))


def court3(ctx, lt, hl=None):
    g = G3
    for (u, v) in [(g["u0"], g["v0"]), (g["u1"], g["v0"]), (g["u0"], g["v1"]), (g["u1"], g["v1"])]:
        cone(ctx, u, v)
    gline(ctx, wline((g["u0"], g["v0"]), (g["u0"], g["v1"])), WHT, 4, 0.35, [12, 14])
    gline(ctx, wline((g["u1"], g["v0"]), (g["u1"], g["v1"])), WHT, 4, 0.35, [12, 14])
    gline(ctx, wline((g["u0"], g["v1"]), (g["u1"], g["v1"])), BLU, 9, 0.95, [26, 14])
    for i, (u, v) in enumerate(GOALS):
        mini_goal(ctx, u, v, 0.14, col=YEL)
        if hl == i:
            ring_pulse(ctx, (u, v + 0.05), lt, GRN, 1.0, 0.08)


def m3_pos(t, mode):
    if mode == "atk":
        # 守りが左に寄る → 右の仲間へパス → 右のゴール
        a1 = kf(t, [(0, (0.36, 0.94)), (1.2, (0.36, 0.60))])
        a2 = kf(t, [(0, (0.64, 0.94)), (1.2, (0.70, 0.56)), (2.2, (0.70, 0.40))])
        d = kf(t, [(0, (0.5, 0.30)), (1.2, (0.40, 0.48))])
        tk, ts = 1.3, 2.3
        if t < tk:
            b = front(a1)
        elif t < tk + 0.5:
            b = kick(t, tk, tk + 0.5, front((0.36, 0.60)), front((0.70, 0.52)))
        elif t < ts:
            b = front(a2)
        else:
            b = kick(t, ts, ts + 0.5, front((0.70, 0.40)), (0.70, 0.11))
        return a1, a2, d, b, dict(kicks=[tk, ts], goal=ts + 0.5)
    # 守り：2人が同じ側へ寄る（お団子）→ 奪って下のラインへ
    a1 = kf(t, [(0, (0.36, 0.94)), (1.2, (0.42, 0.56))])
    a2 = kf(t, [(0, (0.64, 0.94)), (1.2, (0.48, 0.60))])
    d = kf(t, [(0, (0.5, 0.30)), (1.2, (0.45, 0.50)), (1.6, (0.44, 0.54)), (2.8, (0.40, 0.99))])
    if t < 1.5:
        b = front(a1)
    else:
        b = back(d)
    return a1, a2, d, b, dict(kicks=[], steal=1.5, clear=2.6)


def shot_m3(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.56))
    draw_grass(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    ra, rd = l1 + 0.2, l2 + 2.6
    if lt < l3:
        mode, rt = ("atk", ra) if lt < rd else ("def", rd)
        court3(ctx, lt)
        a1, a2, d, b, ev = m3_pos(max(0, lt - rt), mode)
        actors(ctx, [("P", a1, dict(team="Y")), ("P", a2, dict(team="Y")), ("P", d, dict(team="B")), ("B", b, {})])
        t = lt - rt
        if mode == "atk":
            if 1.0 < t < 1.6:
                arrow(ctx, straight(front(a1), (0.70, 0.52)), GRN, 9, dash=[20, 12], prog=eio((t - 1.0) / 0.3))
            stamp(ctx, "攻めの得点！", lt, rt + ev["goal"], DYEL, 760, rd)
        else:
            if 1.0 < t < 1.8:
                callout(ctx, "2人で寄ってしまう", a2, col=RED, size=28)
            stamp(ctx, "守りの得点！", lt, rt + ev["clear"], BLU, 760)
    else:
        court3(ctx, lt, hl=1)
        a1, a2, d = (0.36, 0.60), (0.70, 0.56), (0.40, 0.48)
        vision(ctx, a1, (0.70, 0.20), 40, 0.45, ACC, 0.3 * clamp((lt - l3) / 0.4))
        actors(ctx, [("P", a1, dict(team="Y", glow=ACC)), ("P", a2, dict(team="Y")), ("P", d, dict(team="B")), ("B", front(a1), {})])
        if lt > l3 + 0.6:
            callout(ctx, "空いたゴール", (0.70, 0.18), dy=-50, col=DGRN, size=30)
    if l1 <= lt < l1 + 1.6:
        k = clamp((lt - l1) / 0.3)
        pill(ctx, "攻め：どちらかのゴール", 540, V.P(0.5, 0.14)[1] - 64, 28, DYEL, INK, alpha=k)
        pill(ctx, "守り：奪ってこのラインを越える", 540, V.P(0.5, 0.96)[1] + 60, 28, BLU, alpha=k)
    pill(ctx, "メニュー③　2対1・ゴール2つ", 540, 345, 32, (0.12, 0.62, 0.32))


def m3_sfx(sh):
    l1, l2 = sh.L(1), sh.L(2)
    ra, rd = l1 + 0.2, l2 + 2.6
    _, _, _, _, ea = m3_pos(0, "atk")
    _, _, _, _, ed = m3_pos(0, "def")
    return [(ra + k, "kick") for k in ea["kicks"]] + [(ra + ea["goal"], "ding"), (rd + ed["steal"], "pop"), (rd + ed["clear"], "ding")]


# ================= ポイント・声かけ =================
def shot_points(ctx, lt, sh):
    V.__init__(ytop=820, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    court3(ctx, lt, hl=1 if lt >= sh.L(1) else None)
    l1, l2 = sh.L(1), sh.L(2)
    a1, d = (0.36, 0.62), (0.40, 0.48)
    a2 = (0.46, 0.62) if lt < l2 + 0.4 else kf(lt, [(l2 + 0.4, (0.46, 0.62)), (l2 + 1.4, (0.72, 0.52))])
    if lt >= l1:
        vision(ctx, a1, (0.70, 0.16), 46, 0.5, ACC, 0.3)
    if lt >= l2 + 1.4:
        ring_pulse(ctx, (0.72, 0.52), lt, GRN, 1.0, 0.06)
    items = [("P", a1, dict(team="Y", glow=ACC if lt >= l1 else None)), ("P", a2, dict(team="Y", glow=GRN if lt >= l2 else None)),
             ("P", d, dict(team="B")), ("B", front(a1), {})]
    if lt >= l2 + 0.4:
        items.append(("P", (0.46, 0.62), dict(team="Y", ghost=True)))
    actors(ctx, items)
    cards = [(l1, "見る", ["ボールだけでなく{顔を上げて}いるか", "{ゴールや空いたゲート}を見ているか"], YEL),
             (l2, "動く", ["ボールに{集まりすぎて}いないか", "{空いている場所}へ動けているか"], (0.55, 0.8, 1.0))]
    y = 330
    for t0, head, rows, col in cards:
        if lt < t0:
            continue
        a = clamp((lt - t0) / 0.3)
        panel(ctx, 50, y, 980, 200, 0.88 * a, 26, border=col)
        pill(ctx, head, 80, y + 2, 30, shade(col, 0.75), INK, anchor="l", alpha=a)
        for i, r in enumerate(rows):
            ry = y + 74 + i * 72
            if lt > t0 + 0.4 + i * 1.4:
                aa = clamp((lt - t0 - 0.4 - i * 1.4) / 0.25)
                ctx.arc(110, ry, 20, 0, 2 * math.pi); ctx.set_source_rgba(*col, aa); ctx.fill()
                text(ctx, "✓", 110, ry - 2, 28, INK, True, None, alpha=aa)
                text(ctx, r, 150, ry, 40, WHT, True, None, anchor="l", alpha=aa, maxw=860)
        y += 215
    title_card(ctx, lt, "04", "意識するポイント・声かけ", dur=0.8, col=(0.45, 0.3, 0.85))


def shot_coach(ctx, lt, sh):
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    court(ctx, Z1)
    actors(ctx, [("P", p, dict(team="Y")) for p in A1] + [("P", p, dict(team="B")) for p in D1.values()])
    dim(ctx, 0.45)
    pill(ctx, "声かけは「問いかけ」で", 540, 360, 40, (0.45, 0.3, 0.85))
    qs = ["{どのゲート}が空いてた？", "ボールのほかに、\n{何が見えてた}？", "みんなが集まってたとき、\n{空いてた場所}はどこ？",
          "ゴールに向かうには、\n{どこにいれば}よかった？"]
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
    k1 = eio((lt - l1 - 1.0) / 1.0)
    k2 = eio((lt - l2 - 0.6) / 1.0)
    zw = lerp(0.20, 0.14, k1)
    zh = lerp(0.21, 0.15, k1)
    zone = (0.5 - zw, 0.5 + zw, 0.55 - zh, 0.55 + zh)
    gw = 0.16 - 0.05 * k1 + 0.09 * k2
    court(ctx, zone, gw=gw)
    items = [("P", (0.44, 0.50), dict(team="Y")), ("P", (0.56, 0.60), dict(team="Y")),
             ("P", (0.50, 0.22), dict(team="B")), ("P", (0.80, 0.54), dict(team="B")), ("B", front((0.44, 0.50)), {})]
    if lt > l2 + 2.4:
        items.append(("P", (0.52, 0.48), dict(team="Y", alpha=clamp((lt - l2 - 2.4) / 0.4))))
    actors(ctx, items)
    pill(ctx, "攻めに負荷", 300, 370, 36, DYEL, INK, alpha=clamp((lt - l1) / 0.3))
    pill(ctx, "守りに負荷", 780, 370, 36, BLU, alpha=clamp((lt - l2) / 0.3))
    atk = [("時間を短く", ""), ("ゲートをせまく", ""), ("安全エリアを小さく", "②で")]
    for i, (a, b) in enumerate(atk):
        t0 = l1 + 0.3 + i * 1.0
        if lt < t0:
            continue
        k = clamp((lt - t0) / 0.25)
        panel(ctx, 50, 430 + i * 118, 500, 100, 0.88 * k, 22, border=YEL)
        text(ctx, a, 300, 470 + i * 118, 36, WHT, True, None, alpha=k, maxw=460)
        if b:
            text(ctx, b, 300, 510 + i * 118, 24, (0.85, 0.85, 0.9), True, None, alpha=k)
    dfs = [("ゲートを{広く}", ""), ("攻めを{1人増やす}", "②を3対2に")]
    for i, (a, b) in enumerate(dfs):
        t0 = l2 + 0.3 + i * 1.8
        if lt < t0:
            continue
        k = clamp((lt - t0) / 0.25)
        panel(ctx, 590, 430 + i * 130, 440, 110, 0.88 * k, 22, border=(0.5, 0.7, 1))
        text(ctx, a, 810, 472 + i * 130, 36, WHT, True, None, alpha=k, hl=(0.55, 0.8, 1.0), maxw=410)
        if b:
            text(ctx, b, 810, 514 + i * 130, 24, (0.85, 0.85, 0.9), True, None, alpha=k)
    title_card(ctx, lt, "05", "アレンジ方法", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= 改善後 =================
def after_ev(sh):
    tk = sh.L(2) + 0.5
    return dict(tk=tk, tr=tk + 0.6, end=sh.L(3) + 2.0)


def shot_after(ctx, lt, sh):
    match_base(ctx)
    ev = after_ev(sh)
    pos = clump_pos(lt, 0.4, sh.L(1) + 1.6)
    # 10番は固まらずにスペースへ
    pos["Y10"] = kf(lt, [(0.4, SPREAD["Y10"]), (sh.L(1) + 1.6, SPACE)])
    if lt > ev["tr"]:
        pos["Y10"] = kf(lt, [(ev["tr"], SPACE), (ev["end"], (0.66, 0.16))])
    if lt < ev["tk"]:
        b = front(pos["Y7"])
    elif lt < ev["tr"]:
        b = kick(lt, ev["tk"], ev["tr"], front(CLUMP["Y7"]), front(SPACE))
    else:
        b = front(pos["Y10"])
    if sh.L(2) - 0.3 < lt < ev["tk"] + 0.3:
        vision(ctx, CLUMP["Y7"], SPACE, 30, 0.40, ACC, 0.32)
        arrow(ctx, straight(front(CLUMP["Y7"]), SPACE), GRN, 10, dash=[22, 14], prog=eio((lt - sh.L(2) + 0.3) / 0.5))
    if lt > ev["tr"] + 0.2:
        arrow(ctx, straight(front(SPACE, (0, -0.06)), (0.64, 0.10)), GRN, 10, prog=eio((lt - ev["tr"] - 0.2) / 0.6),
              alpha=clamp((ev["end"] - lt) / 0.4))
    glow = {"Y10": GRN} if lt > sh.L(1) + 0.4 else {}
    if sh.L(2) - 0.3 < lt < ev["tk"] + 0.3:
        glow["Y7"] = ACC
    actors(ctx, team_items(pos, glow) + [("B", b, {})])
    if sh.L(1) + 0.6 < lt < sh.L(2):
        callout(ctx, "1人がスペースへ", pos["Y10"], col=DGRN, size=30)
    if sh.L(2) < lt < ev["tk"] + 0.2:
        callout(ctx, "顔を上げる", CLUMP["Y7"], dy=-120, col=DYEL, size=30)
    stamp(ctx, "前を向けた！", lt, sh.L(3) + 0.4, DGRN, 760)
    title_card(ctx, lt, "06", "改善後のイメージ", dur=0.7, col=(0.1, 0.6, 0.3))


# ================= まとめ =================
def shot_summary(ctx, lt, sh):
    match_base(ctx)
    pos = dict(CLUMP); pos["Y10"] = SPACE
    actors(ctx, team_items(pos) + [("B", front(CLUMP["Y7"]), {})])
    dim(ctx, 0.62)
    cards = [(sh.L(1), "見る", "ボールばかりでなく、\n{ゴールとスペース}を見ているか", YEL),
             (sh.L(2), "動く", "集まりすぎず、\n{空いている場所}へ動けているか", (0.55, 0.8, 1.0))]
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
        ("ボールの周りに、みんなが集まって…", "ボールの周りに{全員集合}…", 0.2, 3.0),
        ("お団子のまま、相手に蹴り出されてしまいました。", "{お団子}のまま蹴り出された"),
    ], shot_fail, lead=0.8, tail=0.8))
    S.append(Shot("なぜ起きた？", [
        ("なぜ、お団子になるのか。止めて見てみましょう。", "止めて見てみよう", 0.5),
        ("みんなの目が、ボールばかりを見ていて、", "{ボールばかり}見ている", 0.4),
        ("ゴールや、ゴールに向かえるスペースが、見えていませんでした。", "{ゴールとスペース}が見えていない", 0.8),
        ("一人がここにいれば、パスを受けて、前を向けたんです。", "ここにいれば{前を向ける}", 0.5, 3.4),
    ], shot_why, lead=0.9, sfx=[(0.15, "freeze")]))
    S.append(Shot("改善メニュー", [
        ("これを改善するメニューを、三つ紹介します。", "改善メニューを{3つ}紹介"),
        ("一つ目は、ゲートダッシュ。ボールなしのアップです。", "ボールなしのアップ"),
        ("攻めは、真ん中の安全エリアからスタート。守り三人で、四つのゲートを守ります。", "守り{3人}でゲート{4つ}", 0.3),
        ("守りは、安全エリアの中には、はいれません。", "守りは{安全エリアに入れない}", 0.3),
        ("攻めは、ゲートを走り抜けたらクリア。タッチされたら、安全エリアに戻ります。", "走り抜けたら{クリア}", 0.3, 3.8),
        ("時間内に、全員クリアできなければ、守りの勝ち。", "残ったら{守りの勝ち}", 0.3),
        ("守りは一人足りないので、どこかのゲートが、必ず空いています。", "必ず{どこかが空いている}", 0.3, 3.2),
    ], shot_m1, lead=1.9))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("二つ目は、ゲートドリブル、にたいに。一つ目の、ボールありバージョンです。", "①の{ボールあり}版", 0.3, 3.2),
        ("安全エリアの中は守りがはいれず、ドリブルもパスも自由。ゲートをドリブルで通過したら、攻めの一点。", "ゲート通過 → {攻め1点}", 0.3, 3.0),
        ("守りは、ボールを取ったら一点です。", "取ったら → {守り1点}", 0.3, 2.8),
    ], shot_m2, lead=0.2))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("三つ目は、にたいいち、ゴール二つ。", "2対1・ゴール2つ", 0.2),
        ("攻めは、どちらかのゴールに決めたら得点。守りは、奪ってスタートのラインをドリブルで越えたら得点です。", "{両方}に得点の道", 0.3, 5.6),
        ("守りが寄った反対の、空いたゴールを見られるかが、ポイントです。", "{空いたゴール}を見る", 0.3),
    ], shot_m3, lead=0.2))
    S.append(Shot("ポイント・声かけ", [
        ("練習中に、意識するポイントです。", ""),
        ("ボールだけでなく、顔を上げて、ゴールや空いているゲートを見ているか。", "", 0.5, 3.6),
        ("ボールに集まりすぎず、空いている場所へ、動けているか。", "", 0.5, 3.4),
    ], shot_points, lead=0.9))
    S.append(Shot("ポイント・声かけ", [
        ("声かけは、答えを教えるより、問いかけで。", ""),
        ("どのゲートが、空いてた？", "", 1.0),
        ("ボールのほかに、何が見えてた？", "", 1.0),
        ("みんなが集まってたとき、空いてた場所はどこ？", "", 1.0),
        ("ゴールに向かうには、どこにいればよかった？", "", 1.0),
    ], shot_coach, lead=0.3))
    S.append(Shot("アレンジ", [
        ("慣れてきたら、アレンジで負荷を変えましょう。", "慣れてきたら{負荷}を変える"),
        ("攻めに負荷をかけるなら、時間を短く、ゲートをせまく、安全エリアを小さく。", "", 0.4, 3.4),
        ("守りに負荷をかけるなら、ゲートを広くしたり、攻めを一人増やして、さんたいにで行います。", "", 0.4, 3.4),
    ], shot_arrange, lead=0.8))
    S.append(Shot("改善後", [
        ("練習を重ねると、試合ではこう変わります。", "試合ではこう変わる"),
        ("集まりすぎず、一人がスペースへ。", "1人が{スペース}へ", 0.2, 2.2),
        ("顔を上げた選手から、パスが通り、", "顔を上げて{パス}", 0.2),
        ("前を向いて、ゴールへ向かえるようになります。", "前を向いて{ゴールへ}", 0.4, 2.6),
    ], shot_after, lead=0.8))
    S.append(Shot("まとめ", [
        ("まとめです。", ""),
        ("ボールばかりでなく、ゴールとスペースを、見られているか。", "", 0.5),
        ("集まりすぎず、空いている場所へ、動けているか。", "", 0.5),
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
            s.sfx = [(0.2, "whistle"), (s.L(2) + 0.3, "kick"), (s.L(2) + 0.8, "miss")]
        elif s.drawf is shot_after:
            ev = after_ev(s)
            s.sfx = [(ev["tk"], "kick"), (s.L(3) + 0.4, "ding")]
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
