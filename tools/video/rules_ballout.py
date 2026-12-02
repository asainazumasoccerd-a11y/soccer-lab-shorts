"""ルール解説5｜このボール、もう出た？（JFA第9・15条）
他の反則・中断がない場合。真上から見たボールのふちで判定する。
v002：試合の失敗例と同じ遠近ピッチ・ボールで描く。寄りの場面はカメラを大きく寄せ、ボール直径22cm・ライン幅12cmの比に近づける。
"""
from rules_common import *

ZOOM = 5.6
FOC = (0.5, 0.55)          # 寄りの場面：タッチラインを画面の中央（u=0.5）に置いて縦にまっすぐ見せる


def zoom_view():
    V.set_cam(ZOOM, FOC)
    # 画面上の1pxに当たる u, v を注視点付近で求め、平面座標（画面ピクセル相当）→ (u, v) の対応を作る
    e = 1e-4
    ku = (V.P(FOC[0] + e, FOC[1])[0] - V.P(*FOC)[0]) / e
    kv = (V.P(FOC[0], FOC[1] + e)[1] - V.P(*FOC)[1]) / e
    cx, cy = V.P(*FOC)
    set_view((ZOOM, FOC), (cx, cx + 1000, FOC[0], FOC[0] + 1000 / ku, cy, cy + 1000, FOC[1], FOC[1] + 1000 / kv))
    return ku


def zoom_base(ctx):
    ku = zoom_view()
    draw_grass(ctx)
    cx = V.P(*FOC)[0]
    # ライン幅12cm：ボール半径（14*s px）＝11cm として幅を合わせる
    r = 14 * V.s(FOC[1])
    lw = r * 12 / 11
    gline(ctx, wline((FOC[0], -0.3), (FOC[0], 1.3)), WHT, lw / V.zoom, 0.95)
    global LX0, LX1, R_
    LX0, LX1, R_ = cx - lw / 2, cx + lw / 2, r
    text(ctx, "ピッチの中", 290, 430, 40, WHT, True, INK)
    text(ctx, "外", 900, 430, 40, WHT, True, INK)
    text(ctx, "タッチライン", cx, 1420, 26, WHT, True, INK)


BY = 900


def edge_guide(ctx, bx, col, a=1.0):
    line2(ctx, (bx - R_, BY - 140), (bx - R_, BY + 140), col, 5 / ZOOM, a, [10 / ZOOM, 8 / ZOOM])


def s1(ctx, lt, sh):
    zoom_base(ctx)
    bx = lerp((330, 0), (LX0 + 10, 0), eout(clamp((lt - 0.8) / 2.0)))[0]
    ball2(ctx, bx, BY)
    label(ctx, "真上から判定", lt, 0.9)


def s2(ctx, lt, sh):
    zoom_base(ctx)
    bx = LX1 + R_ * 0.55               # 中心は線の外、ふちは線にかかる
    ball2(ctx, bx, BY)
    cx, cy = SP((bx, BY)); cy -= 13 * V.s(FOC[1])
    ctx.arc(cx, cy, 8, 0, 2 * math.pi); ctx.set_source_rgba(*RED, 1); ctx.fill()
    tag(ctx, "中心は外", bx + 140, BY - 150, (0.75, 0.18, 0.2), 24)
    if lt > 1.6:
        edge_guide(ctx, bx, MGRN)
        tag(ctx, "ふちが線にかかっている", bx - 260, BY + 200, MGRN, 26)
    stamp2(ctx, "まだイン（プレー続行）", lt, 3.0, MGRN, y=1260, size=46)
    label(ctx, "ボールのふちに注目")


def s3(ctx, lt, sh):
    zoom_base(ctx)
    bx = lerp((LX1 + R_ * 0.55, 0), (LX1 + R_ + 40, 0), eout(clamp((lt - 0.6) / 1.4)))[0]
    ball2(ctx, bx, BY)
    edge_guide(ctx, bx, ACC if bx - R_ > LX1 else MGRN)
    stamp2(ctx, "アウト", lt, 2.2, (0.85, 0.2, 0.25), y=1260)
    label(ctx, "全部が線の外へ")


def s4(ctx, lt, sh):
    set_view((1.0, (0.62, 0.55)), (70, 1010, 0.0, 1.0, 420, 1450, 0.0, 1.08))
    draw_grass(ctx)
    TL = 1010
    line2(ctx, (TL, 330), (TL, 1500), WHT, 7)
    line2(ctx, (70, 1380), (TL, 1380), WHT, 6)
    wtext(ctx, "外", 1110, 600, 36)
    y7, b3 = (760, 880), (1150, 1120)
    cross = (TL, 960)
    b = lerp((y7[0] + 30, y7[1] + 20), (TL + 50, 980), eout(clamp((lt - 0.5) / 1.2)))
    pl(ctx, *y7, "Y", "7", glow=ACC if lt < 2.5 else None)
    tag(ctx, "最後に触った", y7[0], y7[1] - 90, (0.55, 0.42, 0.0), 24)
    bp = lerp(b3, (TL + 40, cross[1] + 60), eio(clamp((lt - 2.4) / 1.2)))
    pl(ctx, *bp, "B", "3")
    ball2(ctx, *b)
    if lt > 1.7:
        ring(ctx, *cross, 30, ACC, 0.9, width=6)
        tag(ctx, "越えた場所", cross[0] - 170, cross[1], (0.55, 0.42, 0.0), 24)
    stamp2(ctx, "青のスローイン", lt, 3.8, BLU, y=1300, size=50)
    label(ctx, "タッチラインを越えた場所")


def s5(ctx, lt, sh):
    zoom_base(ctx)
    # 浮いたボール：空中で全体が線を越え、内側に落ちる（真上から：ボールと地面の影）
    k = clamp((lt - 0.4) / 3.0)
    far_x = LX1 + R_ + 70
    path = qbez((300, 1250), (2 * far_x - 360, 900), (420, 560))
    i = int(k * (len(path) - 1)); bp = path[i]
    for j in range(0, i, 3):
        cx, cy = SP(path[j]); ctx.arc(cx, cy, 6, 0, 2 * math.pi); ctx.set_source_rgba(1, 1, 1, 0.5); ctx.fill()
    h = math.sin(math.pi * k) * 0.9                    # 高さ（影のずれ）
    sx, sy = SP((bp[0] + 40 * h, bp[1] + 70 * h))
    ctx.save(); ctx.translate(sx, sy); ctx.scale(1, 0.5); ctx.arc(0, 0, R_ * 0.9, 0, 2 * math.pi); ctx.restore()
    ctx.set_source_rgba(0, 0, 0, 0.22); ctx.fill()
    ball2(ctx, *bp)
    if lt > 1.6:
        far = max(path, key=lambda p: p[0])
        fx, fy = SP(far); fy -= 13 * V.s(FOC[1])
        ctx.arc(fx, fy, R_ + 6, 0, 2 * math.pi); ctx.set_source_rgba(*ACC, 0.9); ctx.set_line_width(5)
        ctx.set_dash([10, 8]); ctx.stroke(); ctx.set_dash([])
        tag(ctx, "空中で全部が外", far[0], far[1] - 150, (0.55, 0.42, 0.0), 24)
    if lt > 3.4:
        tag(ctx, "落ちた場所は中でも…", 300, 620, (0.30, 0.34, 0.42), 24)
        stamp2(ctx, "アウト", lt, 3.8, (0.85, 0.2, 0.25), y=1260)
    label(ctx, "空中でも同じ判定")


def shots():
    return [
        Shot("場面", [("ボールがタッチラインを越えそうな場面です。スローインになるかどうかを、真上から確認します。", "スローインになる{タイミング}", 0.6)], s1, lead=0.9, sfx=[(0.8, "kick")]),
        Shot("判定", [("ボールの中心は外に出ていても、丸いふちがまだ線にかかっています。この時点では、プレーは続きます。", "ふちが線にかかる → {プレー続行}", 0.6, 4.0)], s2, lead=0.9, sfx=[(0.3, "freeze")]),
        Shot("判定", [("さらに転がり、ボール全体がタッチラインを越えました。ここで初めて、外に出たことになります。", "ボール{全体}が外に出たらアウト", 0.6, 3.4)], s3, lead=0.3, sfx=[(2.2, "whistle")]),
        Shot("確認", [("最後に触ったのはきいろの七番なので、青のスローインです。ボールが線を越えた場所から再開します。", "最後は黄色 → {青のスローイン}", 0.6, 4.6)], s4, lead=0.9, sfx=[(0.5, "kick"), (3.8, "ding")]),
        Shot("確認", [("浮いたボールも考え方は同じです。地面に落ちた場所ではなく、空中でボール全体が線を越えたかどうかで判断します。", "空中でも、{ボール全体}で判定", 0.6, 4.6)], s5, lead=0.3, tail=1.0,
             sfx=[(0.4, "kick"), (3.8, "whistle")]),
    ]


if __name__ == "__main__":
    run("このボール、{もう出た}？", shots())
