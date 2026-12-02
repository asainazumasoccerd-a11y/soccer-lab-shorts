"""ルール解説2｜バックパス、手で取れる？（JFA第12・13条）
意図した足でのパスと偶然の接触を比較。GKは自陣ペナルティーエリア内かつゴールエリア外。
クリアのキックを明らかに試みた場合の例外はこの場面に含まない。
"""
from rules_common import *

GK = (600, 600)                # ペナルティーエリア内・ゴールエリア外
B4 = (360, 1000)
B3 = (840, 1020)
Y9 = (820, 1240)
GKF = (GK[0] - 10, GK[1] + 46)  # GK の足元


def base(ctx, ball, gk_glow=None):
    grass(ctx, 140)
    goal_end(ctx, hl_pa=0.35)
    pl(ctx, *GK, "B", "1", glow=gk_glow)
    pl(ctx, *B4, "B", "4")
    pl(ctx, *B3, "B", "3")
    pl(ctx, *Y9, "Y", "9")
    ball2(ctx, *ball, r=20)
    tag(ctx, "ペナルティーエリア", 230, PA[2] + 34, (0.55, 0.42, 0.0), 22, alpha=0.9)


def pass_ball(lt, t0, a, b, d=1.0):
    return lerp(a, b, eout(clamp((lt - t0) / d)))


def s1(ctx, lt, sh):
    b = pass_ball(lt, 1.0, (B4[0] + 24, B4[1] - 30), GKF)
    base(ctx, b)
    if lt > 1.0:
        arrow2(ctx, seg((B4[0] + 30, B4[1] - 40), (GKF[0] - 20, GKF[1] + 30)), ACC, 8, prog=clamp((lt - 1.0) / 0.6), dash=[16, 10], alpha=0.8)
    tag(ctx, "味方（青４）が足でパス", B4[0], B4[1] + 70, (0.15, 0.30, 0.70), 24)
    label(ctx, "味方がＧＫをねらってパス", lt, 0.9)


def s2(ctx, lt, sh):
    b = GKF if lt < 1.4 else pass_ball(lt, 1.4, GKF, (B3[0] - 20, B3[1] - 40))
    base(ctx, b, gk_glow=GRN)
    tag(ctx, "手は使わない", GK[0] + 130, GK[1] - 30, (0.75, 0.18, 0.2), 24)
    if lt > 1.4:
        tag(ctx, "足で味方へ", 760, 820, MGRN, 26)
    stamp2(ctx, "プレー続行", lt, 2.6, MGRN)
    label(ctx, "ＧＫが足でパス")


def s3(ctx, lt, sh):
    base(ctx, (GK[0] + 28, GK[1] - 10) if lt > 0.8 else GKF, gk_glow=RED)
    if lt > 0.8:
        tag(ctx, "手で拾うと…", GK[0] + 140, GK[1] - 30, (0.75, 0.18, 0.2), 26)
    stamp2(ctx, "相手の間接フリーキック", lt, 1.2, (0.85, 0.2, 0.25), size=46)
    if lt > 3.0:
        tag(ctx, "後ろに蹴ったことは反則ではない", 540, 1240, (0.30, 0.34, 0.42), 26, alpha=clamp((lt - 3.0) / 0.3))
    label(ctx, "同じボールを手で拾うと…")


def s4(ctx, lt, sh):
    # 相手のシュートが味方の足に偶然当たり、同じ所へ
    hit = (B4[0] + 20, B4[1] - 20)
    if lt < 1.0:
        b = (Y9[0] - 30, Y9[1] - 20)
    elif lt < 1.9:
        b = pass_ball(lt, 1.0, (Y9[0] - 30, Y9[1] - 20), hit, 0.9)
    else:
        b = pass_ball(lt, 1.9, hit, GKF, 1.0)
    base(ctx, b)
    if lt > 1.0:
        arrow2(ctx, seg((Y9[0] - 40, Y9[1] - 30), (hit[0] + 30, hit[1] + 10)), YEL, 7, prog=clamp((lt - 1.0) / 0.6), dash=[14, 10], alpha=0.8)
    if 1.9 < lt:
        tag(ctx, "偶然当たった", B4[0], B4[1] + 70, (0.30, 0.34, 0.42), 24)
    label(ctx, "相手のシュートが偶然当たる")


def s5(ctx, lt, sh):
    base(ctx, (GK[0] + 28, GK[1] - 10), gk_glow=GRN)
    stamp2(ctx, "キャッチＯＫ", lt, 0.6, MGRN)
    if lt > 2.0:
        a = clamp((lt - 2.0) / 0.3)
        panel(ctx, 70, 1290, 940, 140, 0.88 * a, 26, border=ACC)
        text(ctx, "違いは、味方がキーパーへ\n{意図して蹴った}かどうか", 540, 1360, 38, WHT, True, None, alpha=a, hl=ACC)
    label(ctx, "偶然当たったボール")


def shots():
    return [
        Shot("場面", [("味方がキーパーをねらって、足でパスをした場面です。キーパーは自分のペナルティーエリアの中にいます。", "味方がキーパーへ{蹴った}！", 0.6)], s1, lead=0.9, sfx=[(1.0, "kick")]),
        Shot("判定", [("このボールは、キーパーが手で扱えません。足で受けて味方に返せば、プレーは続きます。", "{足で}受けて、味方へ", 0.6, 3.4)], s2, lead=0.9, sfx=[(1.4, "kick")]),
        Shot("判定", [("手で扱った場合は、相手の間接フリーキックです。後ろに蹴ったこと自体は反則ではありません。", "手で拾うと、相手の{間接ＦＫ}", 0.6)], s3, lead=0.3, sfx=[(1.2, "whistle")]),
        Shot("確認", [("次に、相手のシュートが味方の足に偶然当たり、同じ場所に来た場合です。", "相手のシュートが{偶然}当たった場合", 0.6, 3.2)], s4, lead=0.9, sfx=[(1.0, "kick"), (1.9, "pop")]),
        Shot("確認", [("この場合は手で扱えます。違いは、味方がキーパーへ意図して蹴ったかどうかです。", "違いは{意図して}蹴ったか", 0.6, 4.0)], s5, lead=0.3, tail=1.0, sfx=[(0.6, "ding")]),
    ]


if __name__ == "__main__":
    run("バックパス、{手で取れる}？", shots())
