"""ルール解説3｜ゴール前の四角、名前は？（JFA第1・12・16条）
大きい四角、小さい四角、境界線の順に示す。キャッチする例は相手のシュート。
"""
from rules_common import *

GK = (610, 590)


def base(ctx, pa=0.0, ga=0.0):
    grass(ctx, 140)
    goal_end(ctx, hl_pa=pa, hl_ga=ga)


def s1(ctx, lt, sh):
    p = 0.5 + 0.5 * math.sin(lt * 4)
    base(ctx, pa=0.5 * p if lt > 1.0 else 0, ga=0.5 * (1 - p) if lt > 1.0 else 0)
    pl(ctx, *GK, "B", "1")
    label(ctx, "どちらの四角まで？", lt, 0.9)


def s2(ctx, lt, sh):
    k = clamp((lt - 0.2) / 0.4)
    base(ctx, pa=k)
    pl(ctx, *GK, "B", "1")
    tag(ctx, "ペナルティーエリア", 540, PA[2] + 50, (0.55, 0.42, 0.0), 32, alpha=k)
    if lt > 2.0:
        # 線の上のボール：まだ中
        ball2(ctx, PA[1], 650, 20)
        tag(ctx, "線の上も中", PA[1] + 0, 610 - 50, MGRN, 24)
    if lt > 3.6:
        tag(ctx, "見るのはボールの位置", 540, 1300, (0.30, 0.34, 0.42), 28, alpha=clamp((lt - 3.6) / 0.3))
    label(ctx, "大きい四角")


def s3(ctx, lt, sh):
    k = clamp((lt - 0.2) / 0.4)
    base(ctx, ga=k)
    tag(ctx, "ゴールエリア", 540, GA[2] + 46, (0.55, 0.42, 0.0), 32, alpha=k)
    spots = [(430, 470), (560, 490), (GA[1], 470)]
    for i, sp in enumerate(spots):
        if lt > 1.4 + i * 0.5:
            ball2(ctx, *sp, 18, alpha=clamp((lt - 1.4 - i * 0.5) / 0.3))
    if lt > 2.8:
        tag(ctx, "この中か線の上から、ゴールキック", 540, 820, MGRN, 28)
    label(ctx, "小さい四角")


def s4(ctx, lt, sh):
    base(ctx)
    k1 = clamp((lt - 0.3) / 0.5)
    line2(ctx, (X0, GL), (lerp((X0, 0), (X1, 0), k1)[0], GL), ACC, 14, 1.0)
    if k1 > 0.9:
        tag(ctx, "ゴールライン（端から端まで）", 540, GL + 300 - 250, (0.55, 0.42, 0.0), 26)
    k2 = clamp((lt - 2.6) / 0.5)
    if k2 > 0:
        line2(ctx, (X0, GL), (X0, lerp((0, GL), (0, 1450), k2)[1]), GRN, 14, 1.0)
        line2(ctx, (X1, GL), (X1, lerp((0, GL), (0, 1450), k2)[1]), GRN, 14, 1.0)
        tag(ctx, "タッチライン", 220, 1100, MGRN, 28, alpha=k2)
        tag(ctx, "タッチライン", 860, 1100, MGRN, 28, alpha=k2)
    label(ctx, "フィールドの境界線")


def s5(ctx, lt, sh):
    base(ctx, pa=0.5, ga=0.25)
    catch = (GK[0] + 30, GK[1] - 6)
    b = lerp((850, 1080), catch, eout(clamp((lt - 0.8) / 1.0)))
    pl(ctx, 850, 1120, "Y", "9")
    pl(ctx, *GK, "B", "1", glow=GRN if lt > 1.8 else None)
    ball2(ctx, *b, 20)
    if lt > 1.8:
        tag(ctx, "小さい四角の外", GK[0] + 140, GK[1] - 40, (0.30, 0.34, 0.42), 24)
        tag(ctx, "大きい四角の中", GK[0] + 140, GK[1] + 20, (0.55, 0.42, 0.0), 24)
    stamp2(ctx, "キャッチＯＫ", lt, 3.2, MGRN)
    label(ctx, "相手のシュート")


def shots():
    return [
        Shot("場面", [("ゴール前には二つの四角があります。キーパーが相手のシュートを手で扱えるのは、どちらの範囲までかを確認します。", "手を使えるのは{どちらまで}", 0.6)], s1, lead=0.9),
        Shot("判定", [("大きい方がペナルティーエリアです。自陣のゴール前では、このエリアの線の上まで手を使えます。判断の基準はボールの位置です。", "大きい四角＝{ペナルティーエリア}", 0.6)], s2, lead=0.9),
        Shot("判定", [("小さい方はゴールエリアです。ゴールキックは、このエリアの中か線の上の、どこからでも蹴れます。", "小さい四角＝{ゴールエリア}", 0.6)], s3, lead=0.3),
        Shot("確認", [("ゴールがある側の端は、端から端までがゴールラインです。長い方の線はタッチラインです。", "{ゴールライン}と{タッチライン}", 0.6)], s4, lead=0.9),
        Shot("確認", [("小さい四角の外で、相手のシュートをキャッチした場面です。ボールは大きい四角の中にあるので、問題ありません。", "大きい四角の中だから{ＯＫ}", 0.6, 4.2)], s5, lead=0.3, tail=1.0,
             sfx=[(0.8, "kick"), (3.2, "ding")]),
    ]


if __name__ == "__main__":
    run("ゴール前の四角、{名前は}？", shots())
