"""サッカーラボ 基礎力向上｜切り返した後の「次の一歩」を見る（試作 v001）
原稿：scripts/2026-12-01_series-pilot.md（読み上げは引用部分のみ）
成功例と横に流れる例は、同じ画角・同じ速さで再生し、切り返し直後の一歩の着地で止める。
使い方：VOICE_DIR=voice python pilot_cut.py 出力名 [--preview|--length]
"""
from pilot import *

SERIES, TITLE = "基礎力向上", "切り返した後の「次の一歩」を見る"
CONE = (540, 430)
R = 30
STEP = 0.42          # 1歩の時間（歩く〜軽く走る速さ）
NAPP = 5             # 切り返しまでの歩数（最後は左足、右足で切り返す）
Y0 = 1330
STRIDE = 118


def lerp2(a, b, k):
    return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)


def run_state(t, fail=False, mirror=False):
    """t 秒時点の 左足・右足・ボール・体の向き。mirror=True で左右反転（戻り：左足で右へ）"""
    tc = NAPP * STEP
    def fpos(k, side):
        return (505 if side == "L" else 575, Y0 - STRIDE * k)
    # 接近：k 歩目は L,R,L,R…
    Lp, Rp = fpos(0, "L"), fpos(-0.5, "R")
    La = Ra = -math.pi / 2
    for k in range(NAPP):
        side = "L" if k % 2 == 0 else "R"
        t0 = k * STEP
        kk = eio(clamp((t - t0) / (STEP * 0.75)))
        if t >= t0:
            if side == "L":
                Lp = lerp2(fpos(k - 2 if k >= 2 else 0, "L") if k >= 2 else fpos(0, "L"), fpos(k, "L"), kk) if k > 0 else fpos(0, "L")
            else:
                Rp = lerp2(fpos(k - 2, "R") if k >= 2 else fpos(-0.5, "R"), fpos(k, "R"), kk)
    prog = min(t, tc) / tc
    ball_c = (548, Y0 - 170 - (STRIDE * (NAPP - 1)) * prog)
    if t < tc:
        ball = ball_c
        ang = -math.pi / 2
        u = -1
    else:
        u = t - tc
        b0 = ball_c
        # 右足：ボールの右側へ（内側がボールの右面に当たる）
        cp = (b0[0] + R + 30 * 0.86 + 2, b0[1] + 0.05 * 150 * 0)   # 内側の線の中心がボールの右端に来る位置
        contact_foot = (b0[0] + R + 26, b0[1] + 8)
        Rp = lerp2(Rp, contact_foot, eio(clamp(u / 0.3)))
        dist = 430 if fail else 230
        if u < 0.3:
            ball = b0
        else:
            k = eout(clamp((u - 0.3) / (0.6 if not fail else 0.7)))
            ball = (b0[0] - dist * k, b0[1] - 40 * k)
            if fail and u > 1.0:
                ball = (b0[0] - dist - 60 * clamp((u - 1.0) / 0.8), b0[1] - 40 - 6 * clamp((u - 1.0) / 0.8))
            if not fail and u > 1.15:
                k2 = eout(clamp((u - 1.15) / 0.7))
                ball = (b0[0] - dist - 130 * k2, b0[1] - 40 - 10 * k2)
        # 軸足（左）を左へ
        plant = (b0[0] - 95, b0[1] + 50)
        Lp = lerp2(Lp, plant, eio(clamp((u - 0.45) / 0.3)))
        La = -math.pi / 2 + (-0.55) * eio(clamp((u - 0.45) / 0.3))
        # 次の一歩（右足）：成功例のボールの右側に着地
        land = (b0[0] - 230 + R + 80, b0[1] - 40)
        if u >= 0.8:
            Rp = lerp2(contact_foot, land, eio(clamp((u - 0.8) / 0.3)))
        Ra = -math.pi / 2 + (-math.pi / 2) * eio(clamp((u - 0.3) / 0.8))
        ang = -math.pi / 2 - (math.pi / 2) * eio(clamp((u - 0.2) / 0.8))
        if fail and u > 1.5:      # 追いかける
            c = clamp((u - 1.5) / 1.2)
            Lp = (Lp[0] - 260 * c, Lp[1] - 20 * c); Rp = (Rp[0] - 260 * c, Rp[1] - 20 * c)
    if mirror:
        Lp, Rp = (1080 - Rp[0], Rp[1]), (1080 - Lp[0], Lp[1])
        La, Ra = math.pi - Ra, math.pi - La
        ball = (1080 - ball[0], ball[1])
        ang = math.pi - ang
    return Lp, Rp, La, Ra, ball, ang, u


def draw_run(ctx, t, fail=False, hl_cut=False, mark=False, mirror=False):
    Lp, Rp, La, Ra, ball, ang, u = run_state(t, fail, mirror)
    mid = ((Lp[0] + Rp[0]) / 2, (Lp[1] + Rp[1]) / 2)
    body(ctx, mid[0] - 22 * math.cos(ang), mid[1] - 22 * math.sin(ang), ang, alpha=0.30)
    cutting = 0.15 < u < 0.7
    shoe(ctx, Lp[0], Lp[1], La, "L" if not mirror else "R")
    shoe(ctx, Rp[0], Rp[1], Ra, "R" if not mirror else "L", hl=1.0 if (hl_cut and cutting) else 0.0)
    ball2(ctx, *ball, r=R)
    if mark and u >= 1.1:
        land = Rp if not mirror else Lp
        k = clamp((u - 1.1) / 0.25)
        col = (0.95, 0.25, 0.25) if fail else GRN
        ctx.arc(land[0], land[1], 92, 0, 2 * math.pi); ctx.set_source_rgba(*col, 0.9 * k); ctx.set_line_width(6)
        ctx.set_dash([14, 10]); ctx.stroke(); ctx.set_dash([])
        line2(ctx, land, ball, col, 7, k, [16, 10])
    return Lp, Rp, ball, u


CAM = (1.4, (390, 880))


def scene(ctx):
    grass(ctx)
    ctx.translate(540, 900); ctx.scale(CAM[0], CAM[0]); ctx.translate(-CAM[1][0], -CAM[1][1])
    cone2(ctx, *CONE)


def unscene(ctx):
    ctx.identity_matrix()


TC = NAPP * STEP
FREEZE = TC + 1.1     # 次の一歩の着地


def shot_open(ctx, lt, sh):
    scene(ctx)
    t = max(0.0, lt - 0.4)
    draw_run(ctx, min(t, FREEZE + 0.8))


def shot_demo(ctx, lt, sh):
    scene(ctx)
    t0 = sh.L(1) - 0.2
    t = clamp(lt - t0, 0, FREEZE) if lt < t0 + FREEZE + 0.05 else FREEZE
    Lp, Rp, ball, u = draw_run(ctx, t, hl_cut=True, mark=True)
    unscene(ctx)
    if 0.15 < u < 0.8:
        tag(ctx, "右足の内側で左へ", 760, 1380, (0.55, 0.42, 0.0), 32)
    if u >= 1.1:
        tag(ctx, "次の一歩で、もう一度触る", 540, 1380, (0.12, 0.62, 0.32), 34)
        freeze_mark(ctx, lt, t0 + FREEZE, "着地で止める", y=300)


def shot_fail(ctx, lt, sh):
    scene(ctx)
    t0 = 0.3
    if lt < t0 + FREEZE:
        t = max(0.0, lt - t0)
    elif lt < t0 + FREEZE + 2.0:
        t = FREEZE
    else:
        t = FREEZE + (lt - t0 - FREEZE - 2.0)
    Lp, Rp, ball, u = draw_run(ctx, min(t, FREEZE + 2.6), fail=True, mark=True)
    unscene(ctx)
    if FREEZE <= lt - t0 < FREEZE + 2.0:
        freeze_mark(ctx, lt, t0 + FREEZE, "着地で止める", y=300)
        tag(ctx, "横に蹴りすぎ：一歩では届かない", 540, 1380, (0.75, 0.18, 0.2), 30)
    if lt - t0 > FREEZE + 2.0:
        tag(ctx, "ボールを追いかける", 540, 1380, (0.75, 0.18, 0.2), 30)


def shot_compare(ctx, lt, sh):
    grass(ctx)
    for i, fail in enumerate((False, True)):
        y0 = 330 + i * 640
        ctx.save()
        rrect(ctx, 30, y0, 1020, 610, 26); ctx.clip()
        ctx.translate(540, y0 + 330); ctx.scale(1.25, 1.25); ctx.translate(-380, -run_state(FREEZE)[4][1] - 20)
        draw_run(ctx, FREEZE + 0.3, fail=fail, mark=True)
        ctx.restore()
        rrect(ctx, 30, y0, 1020, 610, 26); ctx.set_source_rgba(1, 1, 1, 0.5); ctx.set_line_width(3); ctx.stroke()
        tag(ctx, "次の一歩で触れる" if not fail else "横に流れて届かない", 230, y0 + 40, (0.12, 0.62, 0.32) if not fail else (0.75, 0.18, 0.2), 28)
    pill(ctx, "同じ画角・同じ速さ／着地で止めた場面", 540, 290, 26, (0.30, 0.34, 0.42))
    if lt > 0.8:
        pill(ctx, "※この近い距離の練習での見どころ", 540, 1620 - 30, 24, (0.30, 0.34, 0.42), alpha=clamp((lt - 0.8) / 0.3))


def shot_drill(ctx, lt, sh):
    grass(ctx)
    l1, l2, l3 = sh.L(1), sh.L(2), sh.L(3)
    cone2(ctx, 540, 520, 1.2)
    st = (540, 1450)
    disc(ctx, *st, (0.30, 0.34, 0.42), "", r=16)
    tag(ctx, "スタート", 540, 1510, (0.30, 0.34, 0.42), 26)
    tag(ctx, "一人一球", 540, 330, (0.12, 0.62, 0.32), 32, alpha=clamp(lt / 0.3))
    if lt > l1:
        k = clamp((lt - l1 - 0.2) / 1.4)
        arrow2(ctx, seg(st, (540, 760)), INSIDE, 10, prog=k)
        if lt > l1 + 1.6:
            arrow2(ctx, qbez((540, 760), (540, 700), (330, 690)), INSIDE, 10, prog=clamp((lt - l1 - 1.6) / 0.8))
            tag(ctx, "手前で左に切り返す", 640, 820, (0.55, 0.42, 0.0), 26)
    if lt > l2:
        arrow2(ctx, seg((330, 690), (120, 680)), GRN, 10, prog=clamp((lt - l2 - 0.2) / 0.8), dash=[18, 12])
        tag(ctx, "次の一歩で触って左へ", 260, 610, (0.12, 0.62, 0.32), 26)
    if lt > l3:
        k = clamp((lt - l3 - 0.2) / 1.2)
        arrow2(ctx, seg((560, 1450), (560, 780)), (0.55, 0.8, 1.0), 8, prog=k, dash=[14, 10], alpha=0.9)
        if lt > l3 + 1.2:
            arrow2(ctx, qbez((560, 780), (560, 720), (760, 700)), (0.55, 0.8, 1.0), 8, prog=clamp((lt - l3 - 1.2) / 0.8), alpha=0.9)
            tag(ctx, "戻りは逆の足（左足の内側で右へ）", 760, 620, (0.25, 0.45, 0.8), 24)


def shot_ask(ctx, lt, sh):
    scene(ctx)
    draw_run(ctx, FREEZE + 0.3, fail=True, mark=True)
    unscene(ctx)
    dim2(ctx, 0.35)
    bubble(ctx, "次の一歩で、\n{もう一回触れる}かな？", 540, 1150, w=760, size=48, alpha=clamp((lt - 0.4) / 0.3), tail=(0, 0))
    tag(ctx, "ボールが遠くに出る選手に", 540, 980, (0.30, 0.34, 0.42), 28)


def shot_speed(ctx, lt, sh):
    grass(ctx)
    l1 = sh.L(1)
    unscene(ctx)
    if lt < l1:
        sp = 0.6
        t = max(0.0, (lt - 0.3) * sp)
        tag(ctx, "歩く速さ", 540, 300, (0.30, 0.34, 0.42), 32)
    else:
        sp = 1.35
        t = max(0.0, (lt - l1 - 0.2) * sp)
        tag(ctx, "続けて触れたら、近づく速さを上げる", 540, 300, (0.12, 0.62, 0.32), 30)
    scene(ctx)
    draw_run(ctx, min(t, FREEZE + 0.6), hl_cut=True)
    unscene(ctx)


def shots():
    return [
        S("本編", [("今日伸ばすのは、ドリブルの向きを変えた後も、続けてボールを運ぶ力です。", "今日伸ばすのは、\nドリブルの向きを変えた後も、\n続けてボールを運ぶ力です。", 0.5, 4.8)],
          shot_open, capy=1680, lead=0.6),
        S("本編", [("まず見本です。", "まず見本です。", 0.3),
                   ("右足の内側で左に切り返し、次の一歩でもう一度ボールに触ります。", "右足の内側で左に切り返し、\n次の一歩でもう一度ボールに触ります。", 0.8, 4.6)],
          shot_demo, capy=1680, lead=0.3),
        S("本編", [("よくあるのが、向きは変えられたのに、横に蹴りすぎてボールを追いかける形です。", "よくあるのが、\n向きは変えられたのに、\n横に蹴りすぎてボールを追いかける形です。", 0.8, 6.4)],
          shot_fail, capy=1680, lead=0.3),
        S("本編", [("コーチは、切り返した直後の一歩に注目してください。", "コーチは、\n切り返した直後の一歩に注目してください。", 0.8, 3.6)], shot_compare, capy=1720, lead=0.3),
        S("本編", [("練習は一人一球。", "練習は一人一球。", 0.3),
                   ("正面にコーンを一つ置き、そこまで運んだら、手前で左に切り返します。", "正面にコーンを一つ置き、\nそこまで運んだら、\n手前で左に切り返します。", 0.4, 3.0),
                   ("次の一歩で触って、そのまま左へ。", "次の一歩で触って、\nそのまま左へ。", 0.4, 1.4),
                   ("戻りは逆の足で試します。", "戻りは逆の足で試します。", 0.8, 2.4)], shot_drill, capy=1680, lead=0.3),
        S("本編", [("ボールが遠くに出る選手には、「次の一歩で、もう一回触れるかな？」。", "ボールが遠くに出る選手には、\n「次の一歩で、もう一回触れるかな？」", 0.8, 4.4)], shot_ask, capy=1700, lead=0.3),
        S("本編", [("まずは歩く速さで。", "まずは歩く速さで。", 0.4, 4.6),
                   ("続けて触れるようになったら、コーンに近づく速さを上げます。", "続けて触れるようになったら、\nコーンに近づく速さを上げます。", 0.6, 3.6)],
          shot_speed, capy=1700, lead=0.3, tail=1.0),
    ]


if __name__ == "__main__":
    run_pilot(SERIES, TITLE, shots)
