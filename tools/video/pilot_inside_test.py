"""インサイドキック：足元の短い試作（接触面が読み取れる表現を選ぶ）
A 真上から：靴の内側とボールが重ならず、接点が線で読める
B 後ろから：靴がボールの手前に重なり、当たる面が隠れる
C 横から：足の甲側に見えやすく、内側かどうかが読み取りにくい
"""
from pilot import *

R = 32


def kick_A(ctx, t, cx, cy, sc=1.0):
    """真上から。t：0〜2.4 の1サイクル"""
    bx, by = cx, cy
    L, Wd = 150 * sc, 60 * sc
    r = R * sc
    contact_y = by + r + Wd / 2 * 0.88
    fx0, fy0 = bx + 0.05 * L, by + 260 * sc
    fx1, fy1 = bx + 0.05 * L, contact_y
    tc = 1.0
    if t < 0.4:
        f = (fx0, fy0)
    elif t < tc:
        f = lerp((fx0, fy0), (fx1, fy1), eio((t - 0.4) / (tc - 0.4)))
    else:
        f = lerp((fx1, fy1), (fx1, fy1 - 60 * sc), eout(clamp((t - tc) / 0.4)))
    ball_y = by if t < tc else by - 520 * sc * eout(clamp((t - tc) / 1.2))
    shoe(ctx, bx - 110 * sc, by + 20 * sc, -math.pi / 2, "L", L=L, Wd=Wd)        # 軸足
    shoe(ctx, f[0], f[1], 0.0, "R", hl=1.0, L=L, Wd=Wd)                         # 蹴り足（つま先を外）
    ball2(ctx, bx, ball_y, r, center=True)
    if tc - 0.05 <= t < tc + 0.35:
        ctx.arc(bx, contact_y - Wd / 2 * 0.88, 18 * sc, 0, 2 * math.pi)
        ctx.set_source_rgba(1, 1, 1, 0.9 * (1 - (t - tc + 0.05) / 0.4)); ctx.set_line_width(5); ctx.stroke()


def kick_B(ctx, t, cx, cy):
    """後ろから（蹴る人の背中側）。足が手前、ボールが奥"""
    tc = 1.0
    by = cy - 10
    bs = 1.0 if t < tc else 1.0 - 0.6 * eout(clamp((t - tc) / 1.2))
    bys = by - (0 if t < tc else 150 * eout(clamp((t - tc) / 1.2)))
    ctx.rectangle(0, cy + 60, W, 3); ctx.set_source_rgba(1, 1, 1, 0.25); ctx.fill()
    ball2(ctx, cx, bys, 70 * bs)
    fx = cx + 90 - 90 * eio(clamp((t - 0.4) / 0.6)) if t < tc else cx
    # 靴の裏側（かかと）を手前に：ボールに重なる
    ctx.save(); ctx.translate(fx, cy + 40); ctx.rotate(-0.25)
    rrect(ctx, -55, -95, 110, 160, 40); ctx.set_source_rgba(*SHOE, 1); ctx.fill_preserve()
    ctx.set_source_rgba(*SHOE_EDGE, 1); ctx.set_line_width(4); ctx.stroke()
    rrect(ctx, -40, 10, 80, 45, 18); ctx.set_source_rgba(0.35, 0.37, 0.42, 1); ctx.fill()
    ctx.restore()
    # 脚
    ctx.save(); ctx.translate(fx, cy + 40); ctx.rotate(-0.25)
    ctx.rectangle(-30, -300, 60, 220); ctx.set_source_rgba(0.22, 0.48, 1.0, 0.9); ctx.fill()
    ctx.restore()


def kick_C(ctx, t, cx, cy):
    """横から（右側から）。足の内側は向こう側を向くので見えにくい"""
    tc = 1.0
    gy = cy + 70
    ctx.rectangle(0, gy, W, 3); ctx.set_source_rgba(1, 1, 1, 0.25); ctx.fill()
    bx = cx + 40 if t < tc else cx + 40 + 420 * eout(clamp((t - tc) / 1.2))
    ball2(ctx, bx, gy - 52, 52)
    fx = cx - 220 + 130 * eio(clamp((t - 0.4) / 0.6)) if t < tc else cx - 90 + 30 * eout(clamp((t - tc) / 0.4))
    ctx.save(); ctx.translate(fx, gy - 30)
    rrect(ctx, -80, -30, 160, 55, 26); ctx.set_source_rgba(*SHOE, 1); ctx.fill_preserve()
    ctx.set_source_rgba(*SHOE_EDGE, 1); ctx.set_line_width(4); ctx.stroke()
    ctx.rectangle(-60, -230, 55, 205); ctx.set_source_rgba(0.22, 0.48, 1.0, 0.9); ctx.fill()
    ctx.restore()


def shot_test(ctx, lt, sh):
    grass(ctx)
    t = (lt - 0.6) % 2.6 if lt > 0.6 else 0
    # A
    panel(ctx, 30, 250, 1020, 660, 0.25, 26, border=(1, 1, 1))
    ctx.save(); rrect(ctx, 30, 250, 1020, 660, 26); ctx.clip()
    kick_A(ctx, t, 600, 560, 1.45)
    ctx.restore()
    tag(ctx, "A 真上から", 170, 290, (0.12, 0.62, 0.32))
    text(ctx, "接点が線で見える", 540, 870, 34, WHT, True, INK)
    # B
    panel(ctx, 30, 930, 490, 640, 0.25, 26, border=(1, 1, 1))
    ctx.save(); ctx.rectangle(30, 930, 490, 640); ctx.clip()
    ctx.save(); ctx.translate(275, 1250); ctx.scale(0.62, 0.62); ctx.translate(-540, -1250)
    kick_B(ctx, t, 540, 1250)
    ctx.restore(); ctx.restore()
    tag(ctx, "B 後ろから", 155, 970, (0.45, 0.47, 0.52))
    text(ctx, "靴がボールに重なる", 275, 1530, 30, WHT, True, INK)
    # C
    panel(ctx, 560, 930, 490, 640, 0.25, 26, border=(1, 1, 1))
    ctx.save(); ctx.rectangle(560, 930, 490, 640); ctx.clip()
    ctx.save(); ctx.translate(805, 1250); ctx.scale(0.62, 0.62); ctx.translate(-540, -1250)
    kick_C(ctx, t, 540, 1250)
    ctx.restore(); ctx.restore()
    tag(ctx, "C 横から", 680, 970, (0.45, 0.47, 0.52))
    text(ctx, "内側か甲か分かりにくい", 805, 1530, 30, WHT, True, INK)
    pill(ctx, "インサイドキック 接触面の試作", 540, 200, 34, PUR if False else (0.40, 0.30, 0.75))


def shots():
    return [S("本編", [("", "", 0, 7.2)], shot_test, capy=-200, lead=0.2, tail=0.4)]


if __name__ == "__main__":
    run_pilot("技術解説", "インサイドキック 接触面の試作", shots)
