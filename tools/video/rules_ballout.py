"""ルール解説5｜このボール、もう出た？（JFA第9・15条）
他の反則・中断がない場合。真上から見たボールのふちで判定する。
寄りの図：ボール直径22cm・ライン幅12cmの比に合わせる（ボール半径70px → ライン幅約76px）。
"""
from rules_common import *

LX0, LX1 = 560, 636           # タッチラインの内側の端・外側の端
BY = 900
BR = 70


def zoom_base(ctx):
    grass(ctx, 140)
    ctx.rectangle(LX0, 330, LX1 - LX0, 1130); ctx.set_source_rgba(1, 1, 1, 0.95); ctx.fill()
    text(ctx, "ピッチの中", 290, 420, 40, WHT, True, INK)
    text(ctx, "外", 860, 420, 40, WHT, True, INK)
    text(ctx, "タッチライン", (LX0 + LX1) / 2, 1420, 26, WHT, True, INK)


def edge_guide(ctx, bx, col, a=1.0):
    line2(ctx, (bx - BR, BY - 140), (bx - BR, BY + 140), col, 5, a, [10, 8])


def s1(ctx, lt, sh):
    zoom_base(ctx)
    bx = lerp((330, 0), (LX0 + 10, 0), eout(clamp((lt - 0.8) / 2.0)))[0]
    ball2(ctx, bx, BY, BR)
    label(ctx, "真上から判定", lt, 0.9)


def s2(ctx, lt, sh):
    zoom_base(ctx)
    bx = LX1 + 40                 # 中心は線の外、ふちは線にかかる
    ball2(ctx, bx, BY, BR)
    ctx.arc(bx, BY, 7, 0, 2 * math.pi); ctx.set_source_rgba(*RED, 1); ctx.fill()
    tag(ctx, "中心は外", bx + 110, BY - 120, (0.75, 0.18, 0.2), 24)
    if lt > 1.6:
        edge_guide(ctx, bx, MGRN)
        tag(ctx, "ふちが線にかかっている", bx - 230, BY + 190, MGRN, 26)
    stamp2(ctx, "まだイン（プレー続行）", lt, 3.0, MGRN, y=1240, size=46)
    label(ctx, "ボールのふちに注目")


def s3(ctx, lt, sh):
    zoom_base(ctx)
    bx = lerp((LX1 + 40, 0), (LX1 + BR + 30, 0), eout(clamp((lt - 0.6) / 1.4)))[0]
    ball2(ctx, bx, BY, BR)
    edge_guide(ctx, bx, ACC if bx - BR > LX1 else MGRN)
    stamp2(ctx, "アウト", lt, 2.2, (0.85, 0.2, 0.25), y=1240)
    label(ctx, "全部が線の外へ")


def s4(ctx, lt, sh):
    grass(ctx, 140)
    TL = 700                      # 引きの図：タッチライン
    wl(ctx, (TL, 330), (TL, 1450), 7)
    text(ctx, "外", 860, 420, 36, WHT, True, INK)
    y7, b3 = (430, 880), (760, 1060)
    cross = (TL, 960)
    b = lerp((y7[0] + 30, y7[1] + 20), (TL + 50, 980), eout(clamp((lt - 0.5) / 1.2)))
    pl(ctx, *y7, "Y", "7", glow=ACC if lt < 2.5 else None)
    tag(ctx, "最後に触った", y7[0], y7[1] - 80, (0.55, 0.42, 0.0), 24)
    bp = lerp((900, 1180), (TL + 40, cross[1] + 60), eio(clamp((lt - 2.4) / 1.2)))
    pl(ctx, *bp, "B", "3")
    ball2(ctx, *b, 18)
    if lt > 1.7:
        ctx.arc(*cross, 26, 0, 2 * math.pi); ctx.set_source_rgba(*ACC, 0.9); ctx.set_line_width(6); ctx.stroke()
        tag(ctx, "越えた場所", cross[0] - 150, cross[1], (0.55, 0.42, 0.0), 24)
    stamp2(ctx, "青のスローイン", lt, 3.8, BLU, y=1300, size=50)
    label(ctx, "タッチラインを越えた場所")


def s5(ctx, lt, sh):
    zoom_base(ctx)
    # 浮いたボール：空中で全体が線を越え、内側に落ちる（真上から：影とボール）
    k = clamp((lt - 0.4) / 3.0)
    path = qbez((300, 1250), (1150, 900), (420, 560))
    i = int(k * (len(path) - 1)); bpos = path[i]
    sh_pos = (bpos[0] + 30, bpos[1] + 40)
    for j in range(0, i, 3):
        ctx.arc(*path[j], 6, 0, 2 * math.pi); ctx.set_source_rgba(1, 1, 1, 0.5); ctx.fill()
    ctx.arc(*sh_pos, BR * 0.7, 0, 2 * math.pi); ctx.set_source_rgba(0, 0, 0, 0.18); ctx.fill()
    ball2(ctx, *bpos, BR * 0.8)
    if lt > 1.6:
        far = max(path, key=lambda p: p[0])
        ctx.arc(far[0], far[1], BR * 0.8, 0, 2 * math.pi); ctx.set_source_rgba(*ACC, 0.9); ctx.set_line_width(5)
        ctx.set_dash([10, 8]); ctx.stroke(); ctx.set_dash([])
        tag(ctx, "空中で全部が外", far[0] + 0, far[1] - 120, (0.55, 0.42, 0.0), 24)
    if lt > 3.4:
        tag(ctx, "落ちた場所は中でも…", 300, 600, (0.30, 0.34, 0.42), 24)
        stamp2(ctx, "アウト", lt, 3.8, (0.85, 0.2, 0.25), y=1240)
    label(ctx, "空中でも同じ判定")


def shots():
    return [
        Shot("場面", [("横の白い線をボールが越えそう。もうスローインかな？　真上から見てみよう。", "もう{スローイン}？", 0.6)], s1, lead=0.9, sfx=[(0.8, "kick")]),
        Shot("判定", [("ボールの中心は外でも、丸いふちがまだ線にかかっている。ここではプレーは続くよ。", "ふちが線にかかる → {プレー続行}", 0.6, 4.0)], s2, lead=0.9, sfx=[(0.3, "freeze")]),
        Shot("判定", [("もう少し転がして、ボールが丸ごとタッチラインを越えた。ここで初めて外に出たことになる。", "ボール{全体}が外に出たらアウト", 0.6, 3.4)], s3, lead=0.3, sfx=[(2.2, "whistle")]),
        Shot("確認", [("最後に触ったのは黄色の七番。だから青のスローイン。ボールが線を越えた場所から始めるよ。", "最後は黄色 → {青のスローイン}", 0.6, 4.6)], s4, lead=0.9, sfx=[(0.5, "kick"), (3.8, "ding")]),
        Shot("確認", [("浮いたボールでも考え方は同じ。見るのは地面に落ちた場所より先に、ボール全体が線を越えたかどうかだよ。", "空中でも、{ボール全体}で判定", 0.6, 4.6)], s5, lead=0.3, tail=1.0,
             sfx=[(0.4, "kick"), (3.8, "whistle")]),
    ]


if __name__ == "__main__":
    run("このボール、{もう出た}？", shots())
