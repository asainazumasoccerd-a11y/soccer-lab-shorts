"""サッカーラボ 技術解説｜インサイドキックをどう見せる？（試作 v001）
原稿：scripts/2026-12-01_series-pilot.md（読み上げは引用部分のみ）
表現：足元の試作（pilot_inside_test.py）で、真上から見た図が靴とボールが重ならず接触面を読めたので採用。
足の内側は静止画、パスの方向と届いた足は俯瞰図で示す。
使い方：VOICE_DIR=voice python pilot_inside.py 出力名 [--preview|--length]
"""
from pilot import *

SERIES, TITLE = "技術解説", "インサイドキックをどう見せる？"
EW = 0.86      # 内側の線の位置（靴幅の半分に対する比）


def face_ang(d):
    """右足の内側の面が向く方向 d に合わせた靴の向き（つま先）"""
    return math.atan2(d[0], -d[1])


def kick_pose(ctx, t, bx, by, sc, target=None, hl=1.0, tc=1.0, show_center=True, plant=True, roll=True, speed=1.0):
    """真上から見たインサイドキック。t<tc で振り、tc で接触、その後ボールが target へ転がる"""
    L, Wd, r = 150 * sc, 60 * sc, 32 * sc
    d = (0.0, -1.0) if target is None else (target[0] - bx, target[1] - by)
    n = math.hypot(*d); d = (d[0] / n, d[1] / n)
    a = face_ang(d)
    # 接触時の靴の中心：内側の線の中ほど（-0.05L）がボールの真後ろ
    back = (-d[0], -d[1])
    edge_c = (bx + back[0] * r, by + back[1] * r)
    off = rot((-0.05 * L, -(Wd / 2) * EW), a)
    f1 = (edge_c[0] - off[0], edge_c[1] - off[1])
    f0 = (f1[0] + back[0] * 230 * sc, f1[1] + back[1] * 230 * sc)
    if t < 0.4:
        f = f0
    elif t < tc:
        f = lerp(f0, f1, eio((t - 0.4) / (tc - 0.4)))
    else:
        f = lerp(f1, (f1[0] + d[0] * 50 * sc, f1[1] + d[1] * 50 * sc), eout(clamp((t - tc) / 0.4)))
    if plant:
        side = (-d[1], d[0])   # 左手側
        p = (bx + side[0] * -110 * sc + back[0] * -10 * sc, by + side[1] * -110 * sc + back[1] * -10 * sc)
        shoe(ctx, p[0], p[1], math.atan2(d[1], d[0]), "L", L=L, Wd=Wd)
    shoe(ctx, f[0], f[1], a, "R", hl=hl, L=L, Wd=Wd)
    if t < tc or not roll:
        b = (bx, by)
    else:
        k = eout(clamp((t - tc) / (1.3 / speed)))
        tg = target if target else (bx, by - 600 * sc)
        b = lerp((bx, by), tg, k)
    ball2(ctx, b[0], b[1], r, center=show_center and t < tc + 0.5)
    if tc - 0.05 <= t < tc + 0.4:
        ctx.arc(edge_c[0], edge_c[1], 16 * sc, 0, 2 * math.pi)
        ctx.set_source_rgba(1, 1, 1, 0.9 * (1 - (t - tc + 0.05) / 0.45)); ctx.set_line_width(5); ctx.stroke()
    return b, f, a, edge_c


# ---------- 1. 冒頭：足元の寄り（タイトルを重ねる） ----------
def shot_open(ctx, lt, sh):
    grass(ctx)
    t = (lt - 0.5) % 2.8 if lt > 0.5 else 0
    kick_pose(ctx, t, 560, 1060, 1.6)


# ---------- 2. 足の内側（静止画） ----------
def shot_part(ctx, lt, sh):
    grass(ctx)
    k = clamp((lt - 0.3) / 0.4)
    shoe(ctx, 540, 1000, -math.pi / 2, "R", hl=k, L=420, Wd=168)
    arrow2(ctx, seg((250, 860), (430, 960)), INSIDE, 10, prog=k)
    tag(ctx, "足の内側", 260, 820, (0.55, 0.42, 0.0), 38, alpha=k)
    tag(ctx, "右足を真上から", 540, 1280, (0.30, 0.34, 0.42), 28)
    pill(ctx, "静止画", 960, 330, 24, (0.30, 0.34, 0.42))


# ---------- 3. 使う場面（俯瞰図） ----------
K0, RCV = (540, 1360), (540, 560)


def player_top(ctx, c, face, col=ATT, sc=0.75, hlR=False, labels=False):
    """真上から：体と両足。face：向いている方向（単位ベクトル）"""
    a = math.atan2(face[1], face[0])
    side = (-face[1], face[0])   # 右手側（画面座標で向きに対して右）
    rf = (c[0] + side[0] * 44, c[1] + side[1] * 44)
    lf = (c[0] - side[0] * 44, c[1] - side[1] * 44)
    body(ctx, c[0] - face[0] * 10, c[1] - face[1] * 10, a, alpha=0.35, col=col)
    shoe(ctx, lf[0], lf[1], a, "L", L=150 * sc, Wd=60 * sc)
    shoe(ctx, rf[0], rf[1], a, "R", L=150 * sc, Wd=60 * sc)
    if hlR:
        ctx.arc(rf[0], rf[1], 52, 0, 2 * math.pi); ctx.set_source_rgba(*INSIDE, 0.9); ctx.set_line_width(6); ctx.stroke()
    if labels:
        tag(ctx, "右足", rf[0] - 70 * (1 if side[0] < 0 else -1), rf[1] - 70, (0.55, 0.42, 0.0), 24)
        tag(ctx, "左足", lf[0] + 70 * (1 if side[0] < 0 else -1), lf[1] - 70, (0.30, 0.34, 0.42), 24)
    return rf, lf


def rcv_right_foot():
    face = (0.0, 1.0)
    side = (-face[1], face[0])
    return (RCV[0] + side[0] * 44, RCV[1] + side[1] * 44 + 80)


def shot_scene(ctx, lt, sh):
    grass(ctx)
    tgt = rcv_right_foot()
    player_top(ctx, RCV, (0.0, 1.0), col=ATT)
    t = (lt - 0.4) % 3.2 if lt > 0.4 else 0
    body(ctx, K0[0] - 30, K0[1] - 60, -math.pi / 2, alpha=0.35, col=ATT)
    kick_pose(ctx, t, K0[0], K0[1] - 90, 0.75, target=tgt, hl=0.8, show_center=False)
    k = clamp((lt - 0.8) / 0.4)
    tag(ctx, "近くの味方の足元へ", 540, 430, (0.12, 0.62, 0.32), 30, alpha=k)


# ---------- 4〜6. 見本（寄り） ----------
BX, BY, SC = 560, 1020, 1.55


def shot_stand(ctx, lt, sh):
    grass(ctx)
    L, Wd = 150 * SC, 60 * SC
    p_end = (BX - 110 * SC, BY + 10 * SC)
    p = lerp((p_end[0], p_end[1] + 380), p_end, eio(clamp((lt - 0.3) / 0.9)))
    ball2(ctx, BX, BY, 32 * SC)
    shoe(ctx, p[0], p[1], -math.pi / 2, "L", L=L, Wd=Wd)
    if lt > 1.3:
        tag(ctx, "止まったボールの横", 540, 700, (0.30, 0.34, 0.42), 30, alpha=clamp((lt - 1.3) / 0.3))


def shot_point(ctx, lt, sh):
    grass(ctx)
    L, Wd, r = 150 * SC, 60 * SC, 32 * SC
    shoe(ctx, BX - 110 * SC, BY + 10 * SC, -math.pi / 2, "L", L=L, Wd=Wd)
    ball2(ctx, BX, BY, r)
    # 右足：つま先を前 → 外へ
    k = eio(clamp((lt - 0.3) / 0.9))
    a = lerp((-math.pi / 2, 0), (0.0, 0), k)[0]
    f = (BX + 0.05 * L, BY + r + 160 * SC)
    shoe(ctx, f[0], f[1], a, "R", hl=clamp((lt - 1.3) / 0.4) * (0.75 + 0.25 * math.sin(lt * 6)), L=L, Wd=Wd)
    if lt > 1.3:
        ep = inside_edge_pts(f[0], f[1], a, L, Wd, "R")
        m = ep[len(ep) // 2]
        arrow2(ctx, seg((m[0] - 300, m[1] - 170), (m[0] - 30, m[1] - 18)), INSIDE, 9, prog=clamp((lt - 1.3) / 0.4))
    if lt > 0.9:
        tag(ctx, "つま先を外へ", f[0] + 60, f[1] + 150, (0.30, 0.34, 0.42), 28, alpha=clamp((lt - 0.9) / 0.3))
    if lt > 1.9:
        bubble(ctx, "今日は{ここ}で蹴るよ", 330, 620, w=520, size=42, alpha=clamp((lt - 1.9) / 0.3), tail=(-40, 0))


def shot_contact(ctx, lt, sh):
    grass(ctx)
    t = lt - 0.5
    kick_pose(ctx, max(0.0, t) if t < 2.2 else 2.2, BX, BY, SC, hl=1.0, tc=1.0)
    if 0.4 < lt < 1.6:
        tag(ctx, "ボールの真ん中", BX + 230, BY - 60, (0.55, 0.42, 0.0), 28)
    if lt > 1.6:
        tag(ctx, "向かいの味方へ", 540, 430, (0.12, 0.62, 0.32), 30, alpha=clamp((lt - 1.6) / 0.3))


# ---------- 7〜9. 引き：受け手まで ----------
def shot_wide(ctx, lt, sh, freeze=False, ask=False, link=False):
    grass(ctx)
    tgt = rcv_right_foot()
    player_top(ctx, RCV, (0.0, 1.0), col=ATT, hlR=ask or link, labels=ask or link)
    if freeze:
        t = 2.6
    else:
        t = min(2.6, max(0.0, lt - 0.4))
    body(ctx, K0[0] - 30, K0[1] - 60, -math.pi / 2, alpha=0.35, col=ATT)
    b, f, a, ec = kick_pose(ctx, t, K0[0], K0[1] - 90, 0.75, target=tgt, hl=1.0, show_center=False)
    if link:
        k = clamp((lt - 0.4) / 0.6)
        arrow2(ctx, seg(ec, (tgt[0], tgt[1] + 40)), INSIDE, 8, prog=k, dash=[22, 14])
        tag(ctx, "当てた場所", ec[0] + 180, ec[1] + 20, (0.55, 0.42, 0.0), 28, alpha=k)
        tag(ctx, "転がった方向", 760, 900, (0.55, 0.42, 0.0), 28, alpha=clamp((lt - 1.2) / 0.4))
    if ask:
        bubble(ctx, "ボールは味方の\n{どっちの足}に届いた？", 540, 1000, w=760, size=44, alpha=clamp((lt - 0.3) / 0.3))


def shot_w1(ctx, lt, sh):
    shot_wide(ctx, lt, sh)


def shot_w2(ctx, lt, sh):
    shot_wide(ctx, lt, sh, freeze=True, ask=True)


def shot_w3(ctx, lt, sh):
    shot_wide(ctx, lt, sh, freeze=True, link=True)


def shots():
    return [
        S("本編", [("「インサイドで蹴ろう」と言う前に、選手に足のどこを見せていますか。", "「インサイドで蹴ろう」と言う前に、\n選手に足のどこを見せていますか。", 0.5, 4.6)],
          shot_open, capy=1660, lead=0.6),
        S("本編", [("インサイドキックは、足の内側でボールを蹴る技術です。", "インサイドキックは、\n足の内側でボールを蹴る技術です。", 0.5)], shot_part, capy=1600, lead=0.3),
        S("本編", [("近くの味方の足元へ、方向を合わせてパスを転がしたい場面で使えます。", "近くの味方の足元へ、\n方向を合わせてパスを転がしたい場面で使えます。", 0.5, 4.2)],
          shot_scene, capy=1680, lead=0.3),
        S("本編", [("見本では、まず止まったボールの横に立ちます。", "見本では、まず\n止まったボールの横に立ちます。", 0.4, 2.8)], shot_stand, capy=1640, lead=0.3),
        S("本編", [("蹴る足のつま先を外に向け、靴の内側を指して「今日はここで蹴るよ」。", "蹴る足のつま先を外に向け、\n靴の内側を指して\n「今日はここで蹴るよ」。", 0.6, 4.4)],
          shot_point, capy=1660, lead=0.3),
        S("本編", [("その面でボールの真ん中を捉え、向かいの味方に転がします。", "その面でボールの真ん中を捉え、\n向かいの味方に転がします。", 0.5, 3.4)], shot_contact, capy=1660, lead=0.3),
        S("本編", [("次は少し離れて、受け手まで見せましょう。", "次は少し離れて、\n受け手まで見せましょう。", 0.6, 3.4)], shot_w1, capy=1720, lead=0.4),
        S("本編", [("選手には「ボールは味方のどっちの足に届いた？」。", "選手には\n「ボールは味方のどっちの足に届いた？」。", 1.0, 3.6)], shot_w2, capy=1720, lead=0.3),
        S("本編", [("当てた場所と、実際に転がった方向を結びつけます。", "当てた場所と、\n実際に転がった方向を結びつけます。", 0.6, 3.4)], shot_w3, capy=1720, lead=0.3, tail=1.2),
    ]


if __name__ == "__main__":
    run_pilot(SERIES, TITLE, shots)
