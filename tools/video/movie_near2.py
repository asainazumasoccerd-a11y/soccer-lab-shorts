"""サッカーラボ：ボールを持った味方に近づきすぎる② 仲間との距離がわからない（v002・ショート＝3分以内）
v002：マスター指示でメニューを2つに。①を「2人でボールを運ぶパス」に変更、旧②を削除、
旧③（同じレーン）を②にして、レーンの幅は①でちょうどよかった距離にする。
失敗例・原因：マスター指定（原因②ボールを持っていない時の、仲間との適切な距離が理解できていない）。
試合シーンは movie_near.py（原因①）と共通。メニュー・声かけ・アレンジ：Claude の提案。
使い方：VOICE_DIR=voice python movie_near2.py 出力名 [--preview|--length]
"""
import sys
from eng import *
from movie_defend import front, back, actors, stamp, dim, freeze_fx, dist_bar, DGRN, DYEL
from movie_odango import ring_pulse
from movie_dribble import PUR
from movie_aim import lead_ball, bounds
from movie_near import (match_base, others, shot_fail, frozen, bubbles, summary_frame, run,
                        Y7, Y9_0, Y9_1, B5_0, B5_1, B4_0, B4_1, SECTIONS, MGRN)

TITLE = "{ボールを持った味方}に近づきすぎる…原因②と改善メニュー"
GOOD = (0.48, 0.50)


# ================= なぜ起きた？ =================
def shot_why(ctx, lt, sh):
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    z = kf(lt, [(0.2, 1.2), (1.0, 1.32)])
    match_base(ctx, (z, (0.58, 0.52)))
    if l1 <= lt < l2:
        dist_bar(ctx, Y9_1, Y7, RED, prog=eio((lt - l1 - 0.2) / 0.4))
    if l2 <= lt < l3:
        ring_pulse(ctx, lerp(Y7, Y9_1, 0.5), lt, RED, r=0.085)
        arrow(ctx, straight(front(B4_1, (-0.01, 0.01)), lerp(B4_1, Y9_1, 0.7)), RED, 7, prog=eio((lt - l2 - 0.3) / 0.4))
    if l3 <= lt:
        dist_bar(ctx, GOOD, Y7, GRN, prog=eio((lt - l3 - 0.3) / 0.5))
        for q in (Y7, GOOD):
            arrow(ctx, straight(front(B4_1, (0, 0.01)), lerp(B4_1, q, 0.6)), ACC, 6, dash=[12, 8], prog=eio((lt - l3 - 1.0) / 0.4))
    items = frozen()
    if lt < l3:
        items.append(("P", Y9_1, dict(team="Y", num="9", glow=ACC if lt >= l1 else None)))
    else:
        items += [("P", Y9_1, dict(team="Y", num="9", ghost=True)), ("P", GOOD, dict(team="Y", num="9", glow=GRN))]
    actors(ctx, items)
    if l1 + 0.5 <= lt < l2:
        callout(ctx, "すぐ近くまで来た", Y9_1, dy=-110, col=RED, size=28)
    if l2 + 0.6 <= lt < l3:
        callout(ctx, "相手1人で2人とも守れる", B4_1, dy=-110, col=RED, size=26)
    if l3 + 1.0 <= lt:
        callout(ctx, "どちらを守る？", B4_1, dy=-110, col=DYEL, size=28)
    if lt >= l4 + 0.3:
        pill(ctx, "仲間との{ちょうどいい距離}", 540, 1250, 40, PUR)
    freeze_fx(ctx, lt, 0.15)
    title_card(ctx, lt, "02", "なぜ起きた？", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= メニュー① 2人でボールを運ぶパス =================
# v002：マスター指示。2人でパスをつなぎながら前へ運び、前に運ぶのにちょうどいい距離を考える
def court2(ctx):
    bounds(ctx, v0=0.16, v1=0.94)
    gline(ctx, wline((0.12, 0.16), (0.88, 0.16)), YEL, 9, 0.9)
    gline(ctx, wline((0.12, 0.94), (0.88, 0.94)), BLU, 9, 0.9)


def pair_state(t, half, v0=0.86, speed=0.13, per=1.0):
    """half：2人の横の距離の半分。t 秒で前へ進みながら交互にパス"""
    v = max(0.22, v0 - speed * t)
    p1, p2 = (0.5 - half, v), (0.5 + half, v)
    k = int(t / per)
    f = clamp((t - k * per) / (per * 0.6))
    src, dst = (p1, p2) if k % 2 == 0 else (p2, p1)
    vb = max(0.22, v0 - speed * (k * per)) - 0.03
    vd = max(0.22, v0 - speed * (k * per + per * 0.6)) - 0.03
    b = lerp((src[0], vb), (dst[0], vd), eout(f))
    return p1, p2, b


def shot_m1(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.56))
    draw_grass(ctx)
    court2(ctx)
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    mid = (l2 + l3) / 2
    if lt < l2:
        p1, p2, b = pair_state(0, 0.16)
        col, tag = None, None
    elif lt < mid:
        p1, p2, b = pair_state(lt - l2, 0.035, speed=0.06)
        col, tag = RED, "近すぎ"
    elif lt < l3:
        p1, p2, b = pair_state(lt - mid, 0.36, speed=0.06)
        col, tag = RED, "遠すぎ"
    else:
        p1, p2, b = pair_state(lt - l3, 0.16)
        col, tag = GRN, "ちょうどいい？"
    if col:
        dist_bar(ctx, p1, p2, col, prog=1.0)
    d = (0.5, 0.40) if l2 <= lt < l3 else None
    items = [("P", p1, dict(team="Y")), ("P", p2, dict(team="Y")), ("B", b, {})]
    if d:
        items.append(("P", d, dict(team="B", ghost=True)))
    actors(ctx, items)
    if tag:
        callout(ctx, tag, lerp(p1, p2, 0.5), dy=-120, col=DGRN if col == GRN else RED, size=28)
    if l1 + 0.6 <= lt < l2:
        k = clamp((lt - l1 - 0.6) / 0.3)
        pill(ctx, "2人でパスしながらエンドラインへ", 540, V.P(0.5, 0.16)[1] - 50, 26, DYEL, INK, alpha=k)
    if l2 <= lt < mid:
        pill(ctx, "相手1人に{2人とも}守られる", 540, 1340, 32, RED, alpha=clamp((lt - l2 - 0.4) / 0.3))
    if mid <= lt < l3:
        pill(ctx, "パスが{届かない}・取られやすい", 540, 1340, 32, RED, alpha=clamp((lt - mid - 0.3) / 0.3))
    if l4 <= lt:
        pill(ctx, "ちょうどいい距離を{次のメニュー}で使う", 540, 1340, 32, PUR, alpha=clamp((lt - l4) / 0.3))
    pill(ctx, "メニュー①　2人でボールを運ぶパス", 540, 345, 30, MGRN)
    title_card(ctx, lt, "03", "改善メニュー", "2つまとめて紹介", dur=1.6)


def m1_sfx(sh):
    a = sh.L(3)
    return [(a + 0.0, "kick"), (a + 1.0, "kick"), (a + 2.0, "kick"), (a + 3.0, "kick")]


# ================= メニュー② 同じレーンに入らない3対2 =================
# レーンの幅は、メニュー①でちょうどよかった距離にする（やりながら選手と調整）
LU = (0.373, 0.627)


def court3(ctx, w=0.0):
    court2(ctx)
    for u in (LU[0] - w, LU[1] + w):
        gline(ctx, wline((u, 0.16), (u, 0.94)), WHT, 5, 0.55, [16, 12])


def m2_state(lt, sh):
    t = max(0.0, lt - sh.L(2))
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


def shot_m2(ctx, lt, sh):
    V.set_cam(0.95, (0.5, 0.55))
    draw_grass(ctx)
    l1, l2, l3, l4 = sh.L(1), sh.L(2), sh.L(3), sh.L(4)
    court3(ctx, 0.03 * eio((lt - l4 - 0.6) / 0.8))
    a1, a2, a3, d1, d2, b, t = m2_state(lt, sh)
    if l1 + 1.2 <= lt < l2:
        dist_bar(ctx, (LU[0], 0.86), (LU[1], 0.86), GRN, prog=1.0)
        callout(ctx, "①でちょうどよかった幅", (0.5, 0.86), dy=-80, col=DGRN, size=24)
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
        pill(ctx, "近すぎたら、やりながら{幅を調整}", 540, 1340, 32, PUR, alpha=clamp((lt - l4 - 0.3) / 0.3))
    pill(ctx, "メニュー②　同じレーンに入らない3対2", 540, 345, 30, MGRN)


def m2_sfx(sh):
    a = sh.L(2)
    return [(a + 1.0, "kick"), (a + 3.6, "ding")]


# ================= ポイント・声かけ =================
ST = dict(a1=(0.50, 0.68), a2=(0.26, 0.56), a3=(0.76, 0.54), d1=(0.50, 0.52), d2=(0.62, 0.40))


def st_items(glow=None):
    return [("P", ST["a1"], dict(team="Y")), ("P", ST["a2"], dict(team="Y", glow=glow)), ("P", ST["a3"], dict(team="Y", glow=glow)),
            ("P", ST["d1"], dict(team="B")), ("P", ST["d2"], dict(team="B")), ("B", front(ST["a1"]), {})]


def shot_points(ctx, lt, sh):
    V.__init__(ytop=820, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    court2(ctx)
    l1, l2 = sh.L(1), sh.L(2)
    if lt >= l1:
        for q in (ST["a2"], ST["a3"]):
            dist_bar(ctx, ST["a1"], q, GRN, prog=eio((lt - l1 - 0.3) / 0.4))
    if lt >= l2:
        for q in (ST["a2"], ST["a1"]):
            arrow(ctx, straight(front(ST["d1"], (0, 0.01)), lerp(ST["d1"], q, 0.6)), ACC, 6, dash=[12, 8], prog=eio((lt - l2 - 0.3) / 0.4))
    actors(ctx, st_items(ACC if lt >= l1 else None))
    cards = [(l1, "距離", ["{近すぎず、遠すぎない}距離か"], YEL),
             (l2, "目安", ["相手1人で{2人とも}守れない距離か"], (0.55, 0.8, 1.0))]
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
                text(ctx, r, 150, ry, 38, WHT, True, None, anchor="l", alpha=aa, maxw=860)
        y += hgt + 15
    title_card(ctx, lt, "04", "意識するポイント・声かけ", dur=0.8, col=PUR)


QS = ["相手1人で、\n{2人とも}守れそうだった？", "どこまで離れたら、\n{受けやすい}？", "離れすぎると、\n{どうなる}？"]


def shot_coach(ctx, lt, sh):
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    court2(ctx)
    actors(ctx, st_items())
    dim(ctx, 0.45)
    pill(ctx, "声かけは「問いかけ」で", 540, 360, 40, PUR)
    bubbles(ctx, lt, sh, QS)


# ================= アレンジ（メニュー②：守りの人数） =================
def shot_arrange(ctx, lt, sh):
    l1, l2 = sh.L(1), sh.L(2)
    V.__init__(ytop=900, ybot=1420, wfar=640, wnear=980)
    draw_grass(ctx)
    court3(ctx)
    items = [i for i in st_items() if not (i[0] == "P" and i[2]["team"] == "B")]
    a3 = clamp((lt - l1 - 0.6) / 0.4) * (1 - clamp((lt - l2) / 0.3))
    a2_ = 1 - clamp((lt - l2 - 0.6) / 0.4)
    items += [("P", ST["d1"], dict(team="B")), ("P", ST["d2"], dict(team="B", alpha=max(0.0, a2_)))]
    if a3 > 0:
        items.append(("P", (0.30, 0.42), dict(team="B", alpha=a3)))
    actors(ctx, items)
    pill(ctx, "負荷を上げる", 300, 370, 36, DYEL, INK, alpha=clamp((lt - l1) / 0.3))
    pill(ctx, "負荷を下げる", 780, 370, 36, BLU, alpha=clamp((lt - l2) / 0.3))
    if lt >= l1 + 0.3:
        k = clamp((lt - l1 - 0.3) / 0.25)
        panel(ctx, 50, 430, 500, 130, 0.88 * k, 22, border=YEL)
        text(ctx, "守りを1人増やして\n{3対3}", 300, 495, 36, WHT, True, None, alpha=k, hl=YEL, maxw=460)
    if lt >= l2 + 0.3:
        k = clamp((lt - l2 - 0.3) / 0.25)
        panel(ctx, 590, 430, 440, 130, 0.88 * k, 22, border=(0.5, 0.7, 1))
        text(ctx, "守りを1人にして\n{3対1}", 810, 495, 34, WHT, True, None, alpha=k, hl=(0.55, 0.8, 1.0), maxw=410)
    if lt >= sh.L(3):
        pill(ctx, "変える条件は{1つだけ}", 540, 640, 34, PUR, alpha=clamp((lt - sh.L(3)) / 0.3))
    title_card(ctx, lt, "05", "アレンジ方法", dur=0.7, col=(0.85, 0.45, 0.08))


# ================= 改善後 =================
def shot_after(ctx, lt, sh):
    match_base(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    y9 = kf(lt, [(l1 + 0.3, Y9_0), (l2 + 1.4, GOOD)])
    b5 = kf(lt, [(l1 + 0.3, B5_0), (l3, (0.46, 0.43))])
    b4 = kf(lt, [(l1, B4_0), (l3, (0.72, 0.53))])
    tp = l3 + 0.2
    if lt < tp:
        b = front(Y7, (-0.01, -0.025))
    elif lt < tp + 0.9:
        b = kf(lt, [(tp, front(Y7, (-0.01, -0.025))), (tp + 0.9, front(GOOD, (0.02, 0.01)))], ease=eout)
    else:
        b = front(GOOD, (0.02, 0.0))
    if l2 + 0.6 <= lt < l3 + 0.6:
        dist_bar(ctx, y9, Y7, GRN, prog=1.0)
    if tp <= lt < tp + 1.2:
        arrow(ctx, bez(front(Y7, (-0.02, -0.01)), (0.60, 0.52), front(GOOD, (0.03, 0.02))), ACC, 8, prog=eio((lt - tp) / 0.5))
    actors(ctx, others() + [("P", Y7, dict(team="Y", num="7")), ("P", y9, dict(team="Y", num="9", glow=ACC if lt > l2 else None)),
                            ("P", b5, dict(team="B", num="5")), ("P", b4, dict(team="B", num="4")), ("B", b, {})])
    if l1 + 0.6 < lt < l2:
        callout(ctx, "近づきすぎない", y9, dy=-110, col=DGRN, size=28)
    if l2 + 0.6 < lt < l3:
        callout(ctx, "ちょうどいい距離", y9, dy=-110, col=DGRN, size=28)
    stamp(ctx, "パスがつながった！", lt, tp + 0.9, DGRN, 700)
    title_card(ctx, lt, "06", "改善後のイメージ", dur=0.7, col=(0.1, 0.6, 0.3))


# ================= まとめ =================
def shot_summary(ctx, lt, sh):
    summary_frame(ctx, lt, sh, [(sh.L(1), "距離", "近すぎず、遠すぎない\n{距離}にいたか", YEL),
                                (sh.L(2), "目安", "相手1人で\n{2人とも守れない}距離か", (0.55, 0.8, 1.0))],
                  "原因①「ボール以外を見る」もあわせて")


# ================= 台本 =================
def shots():
    S = []
    S.append(Shot("失敗例", [
        ("試合でよくある、この場面。", "試合でよくある場面"),
        ("右で、七番がボールを持つと、九番の子が、ボールに近づいていきます。", "ボールを持った味方に{近づく}", 0.3, 3.4),
        ("相手もついてきて、パスを出す先がなくなり、取られてしまいました。", "出す先がなく{取られた}", 0.3, 3.6),
    ], shot_fail, lead=0.8, tail=0.8))
    S.append(Shot("なぜ起きた？", [
        ("原因は、二つあります。今回は、二つ目。止めて見てみましょう。", "原因は2つ。今回は{2つ目}", 0.5),
        ("九番は、ボールを持った七番の、すぐ近くまで、来てしまいました。", "{すぐ近く}まで来た", 0.5),
        ("この距離だと、相手一人で、二人とも守れてしまいます。", "相手1人で{2人とも}守れる", 0.6, 3.2),
        ("少し離れていれば、相手は、どちらを守るか、迷います。", "離れていれば{相手が迷う}", 0.6, 3.6),
        ("大事なのは、仲間との、ちょうどいい距離です。", "仲間との{ちょうどいい距離}", 0.5, 2.6),
    ], shot_why, lead=0.9, sfx=[(0.15, "freeze")]))
    S.append(Shot("改善メニュー", [
        ("これを改善するメニューを、二つ紹介します。", "改善メニューを{2つ}紹介"),
        ("一つ目は、二人でボールを運ぶパス。二人で、パスをつなぎながら、エンドラインまで運びます。", "2人で{パスしながら運ぶ}", 0.3),
        ("近すぎると、相手一人に、二人とも守られます。遠すぎると、パスが届かず、取られやすくなります。", "{近すぎ}も{遠すぎ}もダメ", 0.3, 5.0),
        ("前へ運ぶのに、ちょうどいい距離は、どのくらいか。二人で考えながら、進みます。", "ちょうどいい距離を{考えながら}", 0.3, 4.0),
        ("ちょうどよかった距離を、次のメニューで使います。", "次のメニューで{使う}", 0.3, 2.4),
    ], shot_m1, lead=1.9))
    S.append(Shot("改善メニュー", [
        ("", ""),
        ("二つ目は、同じレーンに入らない、さんたいに。コートを縦に、三つのレーンに分けます。レーンの幅は、一つ目で、ちょうどよかった距離にします。", "幅は{①でちょうどよかった距離}", 0.3),
        ("攻めは、同じレーンに、二人は、はいれません。エンドラインを、ドリブルで越えたら一点。", "同じレーンに{2人は入れない}", 0.3, 4.0),
        ("守りは、奪って、スタートラインを越えれば一点です。", "守りは奪って{越えれば}1点", 0.3, 2.8),
        ("やってみて、近すぎると感じたら、やりながら、選手たちと、幅を調整します。", "やりながら{幅を調整}", 0.3, 3.0),
    ], shot_m2, lead=0.2))
    S.append(Shot("ポイント・声かけ", [
        ("練習中に、意識するポイントです。", ""),
        ("見るのは、仲間と、近すぎず、遠すぎない距離か。", "", 0.5, 3.0),
        ("目安は、相手一人で、二人とも守れない距離です。", "", 0.5, 3.4),
    ], shot_points, lead=0.9))
    S.append(Shot("ポイント・声かけ", [
        ("声かけは、答えを教えるより、問いかけで。", ""),
        ("相手一人で、二人とも、守れそうだった？", "", 1.0),
        ("どこまで離れたら、受けやすい？", "", 1.0),
        ("離れすぎると、どうなる？", "", 1.0),
    ], shot_coach, lead=0.3))
    S.append(Shot("アレンジ", [
        ("慣れてきたら、アレンジで負荷を変えましょう。", "慣れてきたら{負荷}を変える"),
        ("負荷を上げるなら、二つ目で、守りを一人増やして、さんたいさん。", "", 0.4, 3.0),
        ("負荷を下げるなら、守りを一人にして、さんたいいち。", "", 0.4, 3.0),
        ("一度に変える条件は、一つだけにしましょう。", "", 0.4, 2.4),
    ], shot_arrange, lead=0.8))
    S.append(Shot("改善後", [
        ("練習を重ねると、試合ではこう変わります。", "試合ではこう変わる"),
        ("同じ場面。九番の子は、近づきすぎず、", "{近づきすぎない}", 0.2, 2.2),
        ("相手一人では守れない距離で、待ちます。", "{ちょうどいい距離}で待つ", 0.2, 2.6),
        ("七番は、そこへパス。囲まれる前に、つながりました。", "{パスがつながった}", 0.4, 2.8),
    ], shot_after, lead=0.8))
    S.append(Shot("まとめ", [
        ("まとめです。", ""),
        ("近すぎず、遠すぎない距離に、いたか。", "", 0.5),
        ("相手一人で、二人とも守れない距離だったか。", "", 0.5),
        ("この二つを、練習と試合で、見てあげてください。", "", 0.4),
        ("一つ目の原因、ボール以外を見ることの動画も、あわせて見てください。", "", 0.4, 3.0),
    ], shot_summary, lead=0.7, tail=1.0))
    return S


SFX = {shot_m1: m1_sfx, shot_m2: m2_sfx}
WHOOSH = (shot_fail, shot_why, shot_m1, shot_points, shot_arrange, shot_after, shot_summary)

if __name__ == "__main__":
    run(TITLE, shots, SFX, WHOOSH, shot_after)
