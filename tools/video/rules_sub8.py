"""ルール解説4｜８人制の交代、どこから入る？（JFA 8人制第1・3条）
ベンチ側の中央から各3m。フィールド選手が出てから入る例と、GKの手続を区別。大会要項を確認。
ピッチは縦置き（左のタッチラインがベンチ側）。
"""
from rules_common import *

L, R, T, B = 210, 960, 400, 1440      # 8人制ピッチ（縦置き）
MID = (T + B) / 2
PXM = (B - T) / 68.0                   # 1m あたりの画素（長さ68m）
ZH = 3 * PXM
BENCH = [(110, MID - 150), (110, MID + 150)]


def pitch8(ctx, zone=0.0):
    grass(ctx, 140)
    rect(ctx, L, T, R, B, 5)
    wl(ctx, (L, MID), (R, MID))
    ctx.arc((L + R) / 2, MID, 95, 0, 2 * math.pi); ctx.set_source_rgba(1, 1, 1, 0.9); ctx.set_line_width(5); ctx.stroke()
    for y0, s in ((T, 1), (B, -1)):
        rect(ctx, (L + R) / 2 - 200, min(y0, y0 + s * 190), (L + R) / 2 + 200, max(y0, y0 + s * 190), 5)
        rect(ctx, (L + R) / 2 - 60, min(y0, y0 - s * 30), (L + R) / 2 + 60, max(y0, y0 - s * 30), 5)
    # ベンチ
    for bx, by in BENCH:
        rrect(ctx, bx - 40, by - 90, 80, 180, 14); ctx.set_source_rgba(0.25, 0.27, 0.32, 0.85); ctx.fill()
    text(ctx, "ベンチ", 110, MID - 260, 24, WHT, True, INK)
    if zone:
        wl(ctx, (L, MID - ZH), (L, MID + ZH), 16, ACC, zone)
        for y in (MID - ZH, MID + ZH):
            wl(ctx, (L - 22, y), (L + 22, y), 6, ACC, zone)


def s1(ctx, lt, sh):
    pitch8(ctx)
    p = lerp((110, MID + 300), (L + 80, MID + 300), eio(clamp((lt - 1.0) / 1.6)))
    for i, (x, y) in enumerate([(420, 640), (700, 760), (520, 1050), (800, 1200), (360, 1250)]):
        pl(ctx, x, y, "Y" if i % 2 == 0 else "B", "")
    pl(ctx, *p, "Y", "8")
    if lt > 1.6:
        text(ctx, "？", p[0] + 50, p[1] - 60, 64, ACC, True, INK)
    label(ctx, "ＪＦＡ８人制｜フィールド選手の交代", lt, 0.9)


def s2(ctx, lt, sh):
    k = clamp((lt - 0.4) / 0.5)
    pitch8(ctx, zone=k)
    if k > 0:
        tag(ctx, "３ｍ", L + 70, MID - ZH / 2, (0.55, 0.42, 0.0), 26, alpha=k)
        tag(ctx, "３ｍ", L + 70, MID + ZH / 2, (0.55, 0.42, 0.0), 26, alpha=k)
        tag(ctx, "交代ゾーン（合計６ｍ）", 560, MID + 150, (0.55, 0.42, 0.0), 30, alpha=clamp((lt - 2.0) / 0.4))
    label(ctx, "黄色の区間が交代ゾーン")


def swap(ctx, lt, t0):
    out_p = lerp((L + 120, MID + 20), (110, MID + 20), eio(clamp((lt - t0) / 1.2)))
    in_p = lerp((110, MID - 40), (L + 120, MID - 40), eio(clamp((lt - t0 - 1.8) / 1.2)))
    pl(ctx, *out_p, "Y", "7")
    pl(ctx, *in_p, "Y", "8")
    return out_p, in_p


def s3(ctx, lt, sh):
    pitch8(ctx, zone=1.0)
    o, i = swap(ctx, lt, 0.6)
    if 0.6 < lt < 2.4:
        tag(ctx, "① ７番が出る", 520, MID + 20, (0.30, 0.34, 0.42), 26)
    if lt > 2.4:
        tag(ctx, "② 出たのを見て８番が入る", 560, MID - 40, MGRN, 26)
    label(ctx, "７番が出て、８番が入る")


def s4(ctx, lt, sh):
    pitch8(ctx, zone=1.0)
    swap(ctx, lt, 0.3)
    b = (560 + 180 * math.sin(lt * 1.3), 820 + 260 * math.sin(lt * 0.9))
    for i, (x, y) in enumerate([(420, 640), (700, 760), (800, 1200), (360, 1250)]):
        pl(ctx, x, y, "Y" if i % 2 == 0 else "B", "")
    ball2(ctx, *b, 18)
    tag(ctx, "プレー中でも交代ＯＫ", 600, 520, MGRN, 28)
    if lt > 2.6:
        tag(ctx, "大会の交代方法は試合前に確認", 600, 1320, (0.30, 0.34, 0.42), 26, alpha=clamp((lt - 2.6) / 0.3))
    label(ctx, "フィールド選手の交代")


def s5(ctx, lt, sh):
    pitch8(ctx, zone=0.4)
    ball_p = lerp((700, 1100), (R + 60, 1180), eout(clamp((lt - 0.4) / 0.8)))
    ball2(ctx, *ball_p, 18)
    pl(ctx, (L + R) / 2, B - 60, "Y", "GK")
    ref = (560, 900)
    pl(ctx, *ref, "R", "主審", r=40)
    if lt > 1.4:
        tag(ctx, "プレーが止まった", 800, 1250, (0.30, 0.34, 0.42), 24)
    if lt > 2.4:
        arrow2(ctx, seg((330, B - 80), (ref[0] - 40, ref[1] + 50)), ACC, 7, prog=clamp((lt - 2.4) / 0.6), dash=[14, 10])
        tag(ctx, "主審に伝える", 330, 1180, (0.55, 0.42, 0.0), 26)
    stamp2(ctx, "承認を受けてＧＫ交代", lt, 4.0, MGRN, size=46)
    label(ctx, "ＧＫは主審の承認を受ける")


def shots():
    return [
        Shot("場面", [("八人制の試合で、次は自分の番。ベンチの目の前から、そのまま入っていいのかな？", "交代の{場所}は？", 0.6)], s1, lead=0.9),
        Shot("判定", [("フィールドプレーヤーが使うのは、ベンチ側の交代ゾーン。中央の線から左右に三メートルずつ、合わせて六メートルだよ。", "中央から左右に{３ｍずつ}", 0.6)], s2, lead=0.9),
        Shot("判定", [("先に、交代する選手がゾーンから外に出る。出たのを見てから、次の選手が同じゾーンから入ろう。", "{先に出る} → 次の選手が入る", 0.6, 4.4)], s3, lead=0.3),
        Shot("確認", [("この方式ならプレー中でも交代できるよ。大会で使う交代の方法は、試合前に確認しておこう。", "プレー中も交代{ＯＫ}", 0.6)], s4, lead=0.9),
        Shot("確認", [("キーパーの交代は別。ボールが外に出るなど、プレーが止まったときに主審へ伝えて、承認を受けてね。", "ＧＫ交代は{主審の承認}", 0.6, 5.0)], s5, lead=0.3, tail=1.0,
             sfx=[(1.2, "whistle"), (4.0, "ding")]),
    ]


if __name__ == "__main__":
    run("８人制の交代、{どこから}入る？", shots())
