"""AIネタラボ Shorts #8 の映像を描画して、音声と合わせて mp4 にする。
使い方: python3 render.py <work_dir> <out_mp4> [--stills t1,t2,...]
work_dir に tts.py の voice.wav / timeline.json がある前提。図・アイコン・効果音はすべてコード生成。
音声まわり（効果音・ラウドネス調整・エンコード）は shorts06・07 と同じ処理。シーンの描画は #7 の部品を流用し、#8 用に書いた。
"""
import json, os, sys, subprocess, math, wave, random
from functools import lru_cache
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from gfx import *  # noqa
import script as SC

FPS = 30
WORK = sys.argv[1] if len(sys.argv) > 1 else "work"
TL = json.load(open(os.path.join(WORK, "timeline.json")))
DUR = TL["duration"]
CH = TL["chunks"]
NSC = len(SC.SCENE_START_SENT)


def cs(si, ci=0):
    """文 si・チャンク ci の開始時刻"""
    for c in CH:
        if c["sent"] == si and c["chunk"] == ci:
            return c["start"]
    raise KeyError((si, ci))


SCENE_T = [0.0] + [cs(si) - 0.5 for si in SC.SCENE_START_SENT[1:]] + [DUR]
FADE = 0.25

SUB_BREAK = {
    "クレームやお断りのメールを": ["クレームや", "お断りのメールを"],
}

SFX = []
AI_COLS = [EMERALD, YELLOW, CORAL]

# 100枚のカード: 10x10 の格子。どの AI が出したか、採点で何段目まで残ったか
rng = random.Random(7)
CARD_AI = [i % 3 for i in range(100)]
rng.shuffle(CARD_AI)
_order = list(range(100))
rng.shuffle(_order)
SURV = {}  # 何個目の基準まで通過したか (0..3)。3 = 最終10個
for k, idx in enumerate(_order):
    SURV[idx] = 3 if k < 10 else 2 if k < 24 else 1 if k < 48 else 0
FINAL = sorted(i for i in range(100) if SURV[i] == 3)

GRID_X0, GRID_DX = CX - 4.5 * 80, 80


# ---------------------------------------------------------------- sprites
@lru_cache(None)
def spr_ai(k, size=170):
    """汎用のAIアイコン（実在サービスのロゴは使わない）。k で色と目の形を変える"""
    col = AI_COLS[k]
    im = canvas(size, size + 30)
    d = ImageDraw.Draw(im)
    # アンテナ
    d.line((s(size / 2), s(30), s(size / 2), s(8)), fill=col, width=s(8))
    d.ellipse((s(size / 2 - 11), s(0), s(size / 2 + 11), s(22)), fill=col)
    d.rounded_rectangle((0, s(28), s(size) - 1, s(size + 28) - 1), radius=s(size * 0.28), fill=col)
    ey = 28 + size * 0.42
    for ex in (size * 0.32, size * 0.68):
        if k == 0:
            d.ellipse((s(ex - 15), s(ey - 15), s(ex + 15), s(ey + 15)), fill=NAVY)
        elif k == 1:
            d.rounded_rectangle((s(ex - 18), s(ey - 8), s(ex + 18), s(ey + 8)), radius=s(8), fill=NAVY)
        else:
            d.arc((s(ex - 17), s(ey - 12), s(ex + 17), s(ey + 18)), 200, 340, fill=NAVY, width=s(8))
    d.rounded_rectangle((s(size * 0.33), s(28 + size * 0.68), s(size * 0.67), s(28 + size * 0.76)), radius=s(5), fill=NAVY)
    return im


@lru_cache(None)
def spr_card_small(k, state="on", w=64, h=44):
    """アイデアカード（線2本のメモ）。state: on / off / win"""
    col = AI_COLS[k]
    if state == "off":
        im = rrect(w, h, 8, fill=(22, 30, 54), outline=(40, 52, 80), width=2)
        return im
    fill = PAPER if state != "win" else YELLOW
    im = rrect(w, h, 8, fill=fill)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, s(7), s(h) - 1), fill=col if state != "win" else NAVY)
    lc = (150, 160, 180) if state != "win" else NAVY
    d.rounded_rectangle((s(14), s(h * 0.30), s(w - 10), s(h * 0.30 + 6)), radius=s(3), fill=lc)
    d.rounded_rectangle((s(14), s(h * 0.60), s(w * 0.62), s(h * 0.60 + 6)), radius=s(3), fill=lc)
    return im


def grid_pos(i, y0, dy=58):
    r, c = divmod(i, 10)
    return GRID_X0 + c * GRID_DX, y0 + r * dy


@lru_cache(None)
def spr_header(text, col=YELLOW, size=66):
    t = text_img(text, size, col, "Black")
    im = Image.new("RGBA", (t.width, t.height + s(20)), (0, 0, 0, 0))
    im.alpha_composite(t, (0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((s(4), t.height + s(4), t.width - s(4), t.height + s(14)), radius=s(5), fill=col)
    return im


@lru_cache(None)
def spr_big(lines, size=118):
    imgs = [rich_text(list(l), size, "Black", stroke=8, stroke_fill=NAVY) for l in lines]
    gap = s(14)
    w = max(i.width for i in imgs)
    h = sum(i.height for i in imgs) + gap * (len(imgs) - 1)
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    y = 0
    for i in imgs:
        im.alpha_composite(i, ((w - i.width) // 2, y))
        y += i.height + gap
    return im


@lru_cache(None)
def spr_bubble(right, w=240):
    col = EMERALD if right else (200, 210, 230)
    im = canvas(w + 20, 90)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((s(10), 0, s(w + 10), s(70)), radius=s(30), fill=col)
    tx = w - 20 if right else 40
    d.polygon([(s(tx), s(64)), (s(tx + (16 if right else -16)), s(88)), (s(tx + (-14 if right else 14)), s(64))], fill=col)
    for k in range(3):
        d.ellipse((s(w / 2 - 22 + k * 22 + 10 - 6), s(35 - 6), s(w / 2 - 22 + k * 22 + 10 + 6), s(35 + 6)), fill=NAVY)
    return im


@lru_cache(None)
def spr_block(col):
    return rrect(70, 38, 8, fill=col)


def draw_clock(d, cx, cy, r, col, width=8):
    d.ellipse((s(cx - r), s(cy - r), s(cx + r), s(cy + r)), outline=col, width=s(width))
    d.line((s(cx), s(cy), s(cx), s(cy - r * 0.6)), fill=col, width=s(width))
    d.line((s(cx), s(cy), s(cx + r * 0.45), s(cy + r * 0.2)), fill=col, width=s(width))


def draw_face(d, cx, cy, r, col, width=8):
    d.ellipse((s(cx - r * 0.62), s(cy - r * 0.8), s(cx + r * 0.62), s(cy + r * 0.6)), outline=col, width=s(width))
    d.chord((s(cx - r), s(cy + r * 0.45), s(cx + r), s(cy + r * 1.9)), 180, 360, outline=col, width=s(width))


def draw_box(d, cx, cy, r, col, width=8):
    d.rectangle((s(cx - r * 0.8), s(cy - r * 0.45), s(cx + r * 0.8), s(cy + r * 0.75)), outline=col, width=s(width))
    d.line((s(cx - r * 0.95), s(cy - r * 0.45), s(cx - r * 0.6), s(cy - r * 0.8), s(cx + r * 0.6), s(cy - r * 0.8), s(cx + r * 0.95), s(cy - r * 0.45)), fill=col, width=s(width), joint="curve")
    d.line((s(cx), s(cy - r * 0.45), s(cx), s(cy + r * 0.1)), fill=col, width=s(width))


def draw_slash(d, cx, cy, r, col, width=9):
    d.line((s(cx - r * 0.85), s(cy - r * 0.85), s(cx + r * 0.85), s(cy + r * 0.85)), fill=col, width=s(width))

@lru_cache(None)
def spr_check_badge():
    im = canvas(60, 60)
    d = ImageDraw.Draw(im)
    d.ellipse((0, 0, s(60) - 1, s(60) - 1), fill=EMERALD)
    draw_check(d, 30, 31, 34, NAVY, width=8)
    return im


@lru_cache(None)
def spr_coin(r, col=YELLOW):
    im = canvas(2 * r, 2 * r)
    d = ImageDraw.Draw(im)
    d.ellipse((0, 0, s(2 * r) - 1, s(2 * r) - 1), fill=col)
    d.ellipse((s(r * 0.22), s(r * 0.22), s(r * 1.78), s(r * 1.78)), outline=NAVY, width=s(max(2, r * 0.1)))
    t = text_img("¥", r * 1.1, NAVY, "Black")
    im.alpha_composite(t, ((im.width - t.width) // 2, (im.height - t.height) // 2))
    return im


@lru_cache(None)
def spr_tag(col):
    """値札（売る）"""
    im = canvas(170, 140)
    d = ImageDraw.Draw(im)
    d.polygon([(s(20), s(40)), (s(60), s(10)), (s(150), s(10)), (s(150), s(130)), (s(60), s(130)), (s(20), s(100))], fill=col)
    d.ellipse((s(42), s(60), s(62), s(80)), fill=NAVY)
    t = text_img("¥", 64, NAVY, "Black")
    im.alpha_composite(t, (s(105) - t.width // 2, s(70) - t.height // 2))
    return im


@lru_cache(None)
def spr_flag():
    im = canvas(70, 150)
    d = ImageDraw.Draw(im)
    d.rectangle((s(8), s(5), s(16), s(150) - 1), fill=WHITE)
    for r in range(4):
        for c in range(3):
            if (r + c) % 2 == 0:
                d.rectangle((s(16 + c * 16), s(5 + r * 14), s(32 + c * 16), s(19 + r * 14)), fill=WHITE)
    d.rectangle((s(16), s(5), s(64), s(61)), outline=WHITE, width=s(2))
    return im

@lru_cache(None)
def spr_sub(text):
    t = text.rstrip("、。")
    return subtitle_img(SUB_BREAK.get(t, [t]))


def pop(t, t0, dur=0.38):
    return ease_back(prog(t, t0, dur))


@lru_cache(None)
def spr_me():
    R = 110
    im = canvas(2 * R, 2 * R)
    d = ImageDraw.Draw(im)
    d.ellipse((0, 0, s(2 * R) - 1, s(2 * R) - 1), fill=PANEL, outline=YELLOW, width=s(8))
    draw_person(d, R, R + 10, R * 1.2, WHITE)
    return im


@lru_cache(None)
def spr_chip(text, col):
    return spr_pill_(text, col)


@lru_cache(None)
def spr_pill_(text, fill, size=44):
    t = text_img(text, size, NAVY, "Black")
    w, h = t.width / S + 56, size * 1.6
    im = rrect(w, h, h / 2, fill=fill)
    im.alpha_composite(t, ((im.width - t.width) // 2, (im.height - t.height) // 2))
    return im


# 自分に合うかどうか: 8枚中3枚が合う
FIT_CARDS = [(CX - 330, 660, 0, False), (CX - 110, 620, 1, True), (CX + 110, 620, 2, False), (CX + 330, 660, 0, True),
             (CX - 360, 1110, 1, False), (CX + 360, 1110, 2, False), (CX - 170, 1180, 2, True), (CX + 170, 1180, 1, False)]

# ---------------------------------------------------------------- #8 sprites
def yen(v):
    return f"{int(round(v)):,}円"


A_PRICE, A_N = SC.PLAN_A
B_PRICE, B_N = SC.PLAN_B
T_PRICE, T_N = SC.TRIAL
A_TOTAL, B_TOTAL = A_PRICE * A_N, B_PRICE * B_N
A_FEE, B_FEE = A_TOTAL * SC.FEE, B_TOTAL * SC.FEE
A_NET, B_NET = A_TOTAL - A_FEE, B_TOTAL - B_FEE
FEE_PCT = f"{round(SC.FEE * 100)}%"
assert (A_TOTAL, A_FEE, A_NET) == (20000, 4400, 15600)
assert A_NET < SC.GOAL <= B_NET

PICK = 3  # 10枚のうち選んだカード（シーン1・2・7とサムネで共通）


def row_pos(j):
    return CX - 4.5 * 88 + j * 88


def draw_pencil(d, cx, cy, L, col, ang=-40, width=26):
    a = math.radians(ang)
    ux, uy = math.cos(a), math.sin(a)
    nx, ny = -uy, ux
    hw = width / 2
    p0 = (cx - ux * L / 2, cy - uy * L / 2)
    p1 = (cx + ux * (L / 2 - width), cy + uy * (L / 2 - width))
    tip = (cx + ux * L / 2, cy + uy * L / 2)
    body = [(p0[0] + nx * hw, p0[1] + ny * hw), (p1[0] + nx * hw, p1[1] + ny * hw),
            (p1[0] - nx * hw, p1[1] - ny * hw), (p0[0] - nx * hw, p0[1] - ny * hw)]
    d.polygon([(s(x), s(y)) for x, y in body], fill=col)
    d.polygon([(s(p1[0] + nx * hw), s(p1[1] + ny * hw)), (s(tip[0]), s(tip[1])), (s(p1[0] - nx * hw), s(p1[1] - ny * hw))], fill=(240, 200, 150))
    d.ellipse((s(tip[0] - 5), s(tip[1] - 5), s(tip[0] + 5), s(tip[1] + 5)), fill=NAVY)
    e = (p0[0] - ux * 14, p0[1] - uy * 14)
    d.polygon([(s(p0[0] + nx * hw), s(p0[1] + ny * hw)), (s(p0[0] - nx * hw), s(p0[1] - ny * hw)),
               (s(e[0] - nx * hw), s(e[1] - ny * hw)), (s(e[0] + nx * hw), s(e[1] + ny * hw))], fill=CORAL)


@lru_cache(None)
def spr_job(w=380, h=240):
    """選んだ仕事のカード: メール＋ペン（文章を直す）"""
    im = rrect(w, h, 26, fill=YELLOW)
    d = ImageDraw.Draw(im)
    d.rectangle((0, s(26), s(16), s(h - 26)), fill=NAVY)
    draw_envelope(d, w * 0.42, h * 0.5, w * 0.46, h * 0.5, NAVY, width=9, fill=PAPER)
    draw_pencil(d, w * 0.72, h * 0.46, 150, EMERALD, ang=-55, width=28)
    return im


def zigzag_rect(x0, y0, x1, y1, step=26, amp=11):
    pts = []
    n = int((x1 - x0) / step)
    for i in range(n + 1):
        pts.append((x0 + (x1 - x0) * i / n, y0 - (amp if i % 2 else 0)))
    m = int((y1 - y0) / step)
    for i in range(1, m + 1):
        pts.append((x1 + (amp if i % 2 else 0), y0 + (y1 - y0) * i / m))
    for i in range(1, n + 1):
        pts.append((x1 - (x1 - x0) * i / n, y1 + (amp if i % 2 else 0)))
    for i in range(1, m):
        pts.append((x0 - (amp if i % 2 else 0), y1 - (y1 - y0) * i / m))
    return pts


@lru_cache(None)
def spr_mail(kind):
    """メール。sharp = 角のあるきつい文、round = 角を丸めた文"""
    w, h = 560, 210
    im = canvas(w + 30, h + 30)
    d = ImageDraw.Draw(im)
    ox, oy = 15, 15
    if kind == "sharp":
        pts = zigzag_rect(ox + 6, oy + 6, ox + w - 6, oy + h - 6)
        d.polygon([(s(x), s(y)) for x, y in pts], fill=PANEL, outline=CORAL, width=s(5))
        lc = CORAL
    else:
        d.rounded_rectangle((s(ox), s(oy), s(ox + w), s(oy + h)), radius=s(70), fill=PANEL, outline=EMERALD, width=s(6))
        lc = (220, 228, 240)
    draw_envelope(d, ox + 115, oy + h / 2, 120, 86, WHITE if kind == "round" else (220, 228, 240), width=7)
    x0 = ox + 210
    for k, ln in enumerate((280, 230, 300)):
        y = oy + 58 + k * 47
        if kind == "sharp":
            seg = [(x0 + i * 20, y + (-7 if i % 2 else 7)) for i in range(ln // 20 + 1)]
            d.line([(s(x), s(y_)) for x, y_ in seg], fill=lc, width=s(7), joint="curve")
        else:
            d.rounded_rectangle((s(x0), s(y - 7), s(x0 + ln), s(y + 7)), radius=s(7), fill=lc)
    return im


@lru_cache(None)
def spr_emote(kind, R=74):
    """受け取った人の顔。angry / smile"""
    im = canvas(2 * R + 10, 2 * R + 10)
    d = ImageDraw.Draw(im)
    col = CORAL if kind == "angry" else EMERALD
    c = R + 5
    d.ellipse((s(5), s(5), s(2 * R + 5), s(2 * R + 5)), fill=col)
    for sx in (-1, 1):
        ex = c + sx * R * 0.36
        d.ellipse((s(ex - 9), s(c - 14), s(ex + 9), s(c + 4)), fill=NAVY)
        if kind == "angry":
            d.line((s(ex - 22 * sx), s(c - 40), s(ex + 18 * sx), s(c - 24)), fill=NAVY, width=s(8))
    if kind == "angry":
        d.arc((s(c - 30), s(c + 22), s(c + 30), s(c + 62)), 200, 340, fill=NAVY, width=s(8))
    else:
        d.arc((s(c - 34), s(c - 10), s(c + 34), s(c + 40)), 20, 160, fill=NAVY, width=s(8))
    return im


@lru_cache(None)
def spr_arrow_down(col=EMERALD, h=90):
    ar = canvas(60, h)
    d = ImageDraw.Draw(ar)
    d.line((s(30), s(0), s(30), s(h - 35)), fill=col, width=s(10))
    d.polygon([(s(5), s(h - 40)), (s(30), s(h - 2)), (s(55), s(h - 40))], fill=col)
    return ar


@lru_cache(None)
def spr_row(left, right, rcol, kind="plain"):
    """計算の1行。left: ((text,color),...)、right: 右寄せの金額"""
    w, h = 820, 104
    oc = {"plain": LINE, "fee": CORAL, "net": YELLOW, "good": EMERALD}[kind]
    im = rrect(w, h, 24, fill=PANEL, outline=oc, width=4 if kind != "plain" else 3)
    a = rich_text(list(left), 52, "Black")
    im.alpha_composite(a, (s(34), s(h / 2) - a.height // 2))
    b = text_img(right, 58, rcol, "Black")
    im.alpha_composite(b, (s(w - 34) - b.width, s(h / 2) - b.height // 2))
    return im


BAR_X0, BAR_W, BAR_MAX = CX - 380, 760, 26000


def bar_px(v):
    return BAR_W * v / BAR_MAX


def draw_money_bar(f, t, y, total, fee, t_in, t_fee, t_judge, ok, alpha=1.0):
    """手数料で減る棒グラフ。total の棒から手数料ぶん(右端)が外れ、残りと「月2万円」の線を比べる"""
    pin = ease_out(prog(t, t_in, 0.5))
    if pin <= 0:
        return
    a = alpha * pin
    track = rrect(BAR_W + 16, 84, 20, fill=(22, 30, 54), outline=LINE, width=2)
    place(f, track, BAR_X0 + BAR_W / 2, y, alpha=a)
    net = total - fee
    grow = ease_out(prog(t, t_in, 0.7))
    wn = bar_px(net) * grow if t < t_fee else bar_px(net)
    wtot = bar_px(total) * grow
    pf = ease_in_out(prog(t, t_fee, 0.7))
    # 手元に残るぶん
    keep_w = min(wtot, bar_px(net))
    if keep_w > 2:
        col = YELLOW if t < t_judge else (EMERALD if ok else YELLOW)
        place(f, rrect(keep_w, 64, 14, fill=col), BAR_X0 + keep_w / 2, y, alpha=a)
    # 手数料ぶん: 赤くなって下に落ちる
    if wtot > bar_px(net):
        fw = wtot - bar_px(net)
        col = lerp_col(YELLOW, CORAL, clamp(pf * 3))
        place(f, rrect(fw, 64, 14, fill=col), BAR_X0 + bar_px(net) + fw / 2, y + 110 * pf ** 2,
              alpha=a * (1 - clamp((pf - 0.6) / 0.4)), rotate=-14 * pf)
        if pf > 0.05:
            lab = text_img(f"手数料 −{yen(fee)}", 40, CORAL, "Black")
            place(f, lab, BAR_X0 + bar_px(net) + fw / 2, y + 74, alpha=a * clamp(pf * 4) * (1 - clamp((pf - 0.8) / 0.2)))
    # 月2万円の線
    gx = BAR_X0 + bar_px(SC.GOAL)
    gl = canvas(10, 130)
    ImageDraw.Draw(gl).rounded_rectangle((0, 0, s(10) - 1, s(130) - 1), radius=s(5), fill=WHITE)
    place(f, gl, gx, y, alpha=a)
    place(f, text_img("月2万円", 40, WHITE, "Black"), gx, y - 94, alpha=a)
    # 判定
    pj = pop(t, t_judge, 0.4)
    if pj > 0:
        if ok:
            place(f, spr_pill_("届く", EMERALD), gx, y + 100, scale=pj, alpha=alpha)
        else:
            gap = canvas(bar_px(SC.GOAL - net), 64)
            gd = ImageDraw.Draw(gap)
            for k in range(0, int(bar_px(SC.GOAL - net)), 22):
                gd.line((s(k), s(32), s(k + 12), s(32)), fill=CORAL, width=s(6))
            place(f, gap, BAR_X0 + bar_px(net) + bar_px(SC.GOAL - net) / 2, y, alpha=alpha * clamp(pj))
            place(f, spr_pill_("届かない", CORAL), BAR_X0 + bar_px(net) + bar_px(SC.GOAL - net) / 2 - 10, y + 100,
                  scale=pj, alpha=alpha)


@lru_cache(None)
def spr_ticket(price, col, w=192, h=124, label=""):
    im = rrect(w, h, 22, fill=col)
    d = ImageDraw.Draw(im)
    d.ellipse((s(-14), s(h / 2 - 14), s(14), s(h / 2 + 14)), fill=NAVY)
    d.ellipse((s(w - 14), s(h / 2 - 14), s(w + 14), s(h / 2 + 14)), fill=NAVY)
    t = text_img(price, 40, NAVY, "Black")
    im.alpha_composite(t, ((im.width - t.width) // 2, s(h * 0.5) - t.height // 2 + (s(14) if label else 0)))
    if label:
        l = text_img(label, 30, NAVY, "Black")
        im.alpha_composite(l, ((im.width - l.width) // 2, s(10)))
    return im


@lru_cache(None)
def spr_check_item(label, state):
    """チェック項目。state: done / todo"""
    w, h = 820, 130
    oc = EMERALD if state == "done" else YELLOW
    im = rrect(w, h, 30, fill=PANEL, outline=oc, width=5 if state == "todo" else 3)
    d = ImageDraw.Draw(im)
    bx, by, b = 74, h / 2, 64
    if state == "done":
        d.rounded_rectangle((s(bx - b / 2), s(by - b / 2), s(bx + b / 2), s(by + b / 2)), radius=s(14), fill=EMERALD)
        draw_check(d, bx, by + 2, 40, NAVY, width=9)
    else:
        d.rounded_rectangle((s(bx - b / 2), s(by - b / 2), s(bx + b / 2), s(by + b / 2)), radius=s(14), outline=YELLOW, width=s(6))
    t = text_img(label, 60, WHITE if state == "todo" else (205, 214, 230), "Black")
    im.alpha_composite(t, (s(140), s(h / 2) - t.height // 2))
    return im


@lru_cache(None)
def spr_lock(col=YELLOW):
    im = canvas(90, 110)
    d = ImageDraw.Draw(im)
    d.arc((s(20), s(4), s(70), s(70)), 180, 360, fill=col, width=s(10))
    d.line((s(25), s(37), s(25), s(50)), fill=col, width=s(10))
    d.line((s(65), s(37), s(65), s(50)), fill=col, width=s(10))
    d.rounded_rectangle((s(8), s(48), s(82), s(106)), radius=s(12), fill=col)
    d.ellipse((s(37), s(62), s(53), s(78)), fill=NAVY)
    d.rectangle((s(42), s(72), s(48), s(92)), fill=NAVY)
    return im


# ---------------------------------------------------------------- scenes
def ten_cards(f, t, y, t_in, t_pick, lift=40, fade_others=0.6, job_morph=False):
    pin = ease_out(prog(t, t_in, 0.4))
    pick = ease_out(prog(t, t_pick, 0.5))
    for j, i in enumerate(FINAL):
        x = row_pos(j)
        if j == PICK:
            continue
        p = ease_out(prog(t, t_in + j * 0.05, 0.35))
        place(f, spr_card_small(CARD_AI[i], "on"), x, y - (1 - p) * 30, scale=1.25, alpha=p * (1 - fade_others * pick))
    p = ease_out(prog(t, t_in + PICK * 0.05, 0.35))
    x = row_pos(PICK)
    place(f, spr_card_small(CARD_AI[FINAL[PICK]], "win" if pick > 0 else "on"), x, y - (1 - p) * 30 - lift * pick,
          scale=1.25 + 0.4 * pick, alpha=p)
    return pin


def scene1(f, t):
    """前回、10個に絞った"""
    ta, tb = 0.1, cs(0, 2)
    for k, x in enumerate((CX - 270, CX, CX + 270)):
        t0 = ta + k * 0.15
        place(f, spr_ai(k, 130), x, 600 + math.sin(t * 3 + k) * 4, scale=pop(t, t0, 0.45))
        SFX.append(t0)
    # 10枚が2段で並ぶ
    for j, i in enumerate(FINAL):
        r, c = divmod(j, 5)
        tj = 0.5 + j * 0.12
        p = ease_out(prog(t, tj, 0.4))
        if p <= 0:
            continue
        x, y = CX - 2 * 165 + c * 165, 870 + r * 140
        place(f, spr_card_small(CARD_AI[i], "on"), x, y - (1 - p) * 50, scale=2.0 * (0.6 + 0.4 * p), alpha=p)
        if j % 3 == 0:
            SFX.append(tj)
    pb = pop(t, tb - 0.05, 0.45)
    if pb > 0:
        big = spr_big(((("10個", YELLOW), ("に絞った", WHITE)),), size=112)
        place(f, big, CX, 380, scale=0.6 + 0.4 * pb, alpha=clamp(pb * 1.5))
        SFX.append(tb - 0.05)


def scene2(f, t):
    """選んだのは文章を直す仕事 → 角を丸めて書き直す"""
    t0 = SCENE_T[1]
    t_pick, t_job = cs(1, 0) + 0.3, cs(1, 3) - 0.05
    t_mail, t_round = cs(2, 0) - 0.1, cs(2, 1) - 0.05
    # 前半: 10枚から1枚 → 仕事のカード
    outA = 1 - ease_out(prog(t, t_mail - 0.3, 0.3))
    if outA > 0:
        lay = Image.new("RGBA", f.size, (0, 0, 0, 0))
        ten_cards(lay, t, 560, t0 + 0.05, t_pick, lift=50, fade_others=0.7)
        place(f, lay, W / 2, H / 2, alpha=outA)
        SFX.append(t_pick)
        pj = pop(t, t_pick + 0.4, 0.5)
        if pj > 0:
            place(f, spr_arrow_down(YELLOW, 110), row_pos(PICK) + (CX - row_pos(PICK)) * pj, 700, alpha=outA * clamp(pj))
            place(f, spr_job(), CX, 920, scale=pj, alpha=outA)
            SFX.append(t_pick + 0.4)
        # 怒らせずに → 怒った顔に×、言いたいことを伝える → 吹き出し
        pa = pop(t, cs(1, 1), 0.35)
        if pa > 0:
            place(f, spr_emote("angry", 60), CX - 300, 1200, scale=pa, alpha=outA)
            sl = canvas(140, 140)
            draw_slash(ImageDraw.Draw(sl), 70, 70, 70, WHITE, width=12)
            place(f, sl, CX - 300, 1200, scale=pa, alpha=outA)
            SFX.append(cs(1, 1))
        pc = pop(t, cs(1, 2), 0.35)
        if pc > 0:
            place(f, spr_bubble(True, 200), CX + 260, 1190, scale=pc, alpha=outA)
            SFX.append(cs(1, 2))
        pb = pop(t, t_job, 0.45)
        if pb > 0:
            big = spr_big(((("文章を直す", YELLOW),), (("仕事", WHITE),)), size=104)
            place(f, big, CX, 340, scale=0.6 + 0.4 * pb, alpha=clamp(pb * 1.5) * outA)
            SFX.append(t_job)
    # 後半: きついメール → 角を丸めたメール
    pB = ease_out(prog(t, t_mail, 0.35))
    if pB <= 0:
        return
    place(f, spr_job(), CX, 370, scale=0.55, alpha=pB)
    place(f, spr_mail("sharp"), CX - 70, 700 - (1 - pB) * 30, alpha=pB)
    place(f, spr_emote("angry"), CX + 330, 700, scale=pop(t, t_mail + 0.3, 0.4))
    SFX.extend([t_mail, t_mail + 0.3])
    pr = ease_out(prog(t, t_round, 0.45))
    if pr > 0:
        place(f, spr_arrow_down(EMERALD), CX - 70, 885, alpha=pr)
        place(f, spr_mail("round"), CX - 70, 1070 - (1 - pr) * 30, alpha=pr)
        place(f, spr_emote("smile"), CX + 330, 1070, scale=pop(t, t_round + 0.35, 0.4))
        SFX.extend([t_round, t_round + 0.35])
        pb = pop(t, t_round + 0.15, 0.45)
        big = spr_big(((("角を丸めて", YELLOW), ("書き直す", WHITE)),), size=84)
        place(f, big, CX, 1290, scale=0.6 + 0.4 * pb, alpha=clamp(pb * 1.5))


def scene3(f, t):
    """保険の仕事でやってきた交渉の経験が、そのまま使える"""
    t0 = SCENE_T[2]
    t_ins, t_neg, t_use = cs(3, 0), cs(3, 1), cs(3, 2)
    place(f, spr_me(), CX, 560, scale=pop(t, t0 + 0.05, 0.45) * 0.85)
    SFX.append(t0 + 0.05)
    p1 = pop(t, t_ins + 0.1, 0.4)
    place(f, spr_pill_("保険の仕事", (205, 214, 230), size=54), CX, 760, scale=p1)
    SFX.append(t_ins + 0.1)
    p2 = pop(t, t_neg - 0.05, 0.4)
    if p2 > 0:
        place(f, spr_bubble(False, 170), CX - 260, 470, scale=p2)
        place(f, spr_bubble(True, 170), CX + 260, 470, scale=pop(t, t_neg + 0.15, 0.4))
        place(f, spr_arrow_down(GREY, 70), CX, 850, alpha=clamp(p2))
        place(f, spr_pill_("交渉の経験", YELLOW, size=60), CX, 950, scale=p2)
        SFX.extend([t_neg - 0.05, t_neg + 0.15])
    p3 = ease_out(prog(t, t_use - 0.05, 0.4))
    if p3 > 0:
        place(f, spr_arrow_down(EMERALD, 80), CX, 1050, alpha=p3)
        place(f, spr_job(), CX - 60, 1225, scale=0.8 * (0.7 + 0.3 * p3), alpha=p3)
        pb = pop(t, t_use + 0.1, 0.45)
        big = spr_big(((("そのまま", WHITE),), (("使える", EMERALD),)), size=78)
        place(f, big, CX + 270, 1225, scale=0.6 + 0.4 * pb, alpha=clamp(pb * 1.5))
        place(f, spr_check_badge(), CX + 70, 1150, scale=pop(t, t_use + 0.4, 0.3))
        SFX.extend([t_use - 0.05, t_use + 0.4])


ROW_Y = [560, 680, 800]


def calc_rows(f, t, price, n, total, fee, net, t_rows, alpha=1.0, good=False):
    rows = [
        ((((yen(price), WHITE), (" × ", GREY), (f"{n}件", WHITE))), yen(total), WHITE, "plain"),
        ((("手数料 ", WHITE), (FEE_PCT, CORAL)), f"−{yen(fee)}", CORAL, "fee"),
        ((("手元に残るお金", YELLOW),), yen(net), EMERALD if good else YELLOW, "good" if good else "net"),
    ]
    for (left, right, rc, kind), y, tr in zip(rows, ROW_Y, t_rows):
        p = ease_out(prog(t, tr, 0.4))
        if p <= 0:
            continue
        place(f, spr_row(tuple(left), right, rc, kind), CX - (1 - p) * 300, y, alpha=p * alpha)
        SFX.append(tr)


def scene4(f, t):
    """手数料で減る: 5,000円×4件"""
    t0 = SCENE_T[3]
    t_fee = cs(4, 2) - 0.05
    t_r = [cs(5, 0) - 0.05, cs(5, 0) + 0.85, cs(5, 1)]
    t_judge = cs(5, 2) + 0.2
    # 値札 → 手数料
    out_tag = 1 - ease_out(prog(t, t_r[0] - 0.3, 0.3))
    if out_tag > 0:
        pt = pop(t, t0 + 0.1, 0.45)
        place(f, spr_tag(YELLOW), CX - 110, 860, scale=pt * 1.5, alpha=out_tag)
        SFX.append(t0 + 0.1)
        pf = ease_out(prog(t, t_fee + 0.2, 0.5))
        if pf > 0:
            # 値札から小さいコインが抜けていく
            for k in range(3):
                pk = ease_out(prog(t, t_fee + 0.2 + k * 0.15, 0.6))
                place(f, spr_coin(30, CORAL), CX + 30 + pk * 220, 860 - 60 + k * 60, alpha=out_tag * (1 - pk * 0.6) * clamp(pk * 4))
            SFX.append(t_fee + 0.2)
    pb = pop(t, t_fee, 0.45)
    if pb > 0:
        big = spr_big(((("手数料", CORAL), ("で減る", WHITE)),), size=104)
        place(f, big, CX, 380, scale=0.6 + 0.4 * pb, alpha=clamp(pb * 1.5))
        SFX.append(t_fee)
    calc_rows(f, t, A_PRICE, A_N, A_TOTAL, A_FEE, A_NET, t_r)
    draw_money_bar(f, t, 1060, A_TOTAL, A_FEE, t_r[0] + 0.1, t_r[1] + 0.1, t_judge, ok=False)
    if t >= t_r[1] + 0.1:
        SFX.append(t_r[1] + 0.1)
    if t >= t_judge:
        SFX.append(t_judge)


@lru_cache(None)
def spr_prev_row():
    w, h = 820, 76
    im = rrect(w, h, 20, fill=(20, 28, 52), outline=LINE, width=2)
    a = rich_text([(f"{yen(A_PRICE)}なら", GREY)], 40, "Black")
    im.alpha_composite(a, (s(30), s(h / 2) - a.height // 2))
    b = rich_text([(yen(A_NET), GREY)], 44, "Black")
    im.alpha_composite(b, (s(w - 110) - b.width, s(h / 2) - b.height // 2))
    d = ImageDraw.Draw(im)
    cx, cy = w - 55, h / 2
    d.line((s(cx - 16), s(cy - 16), s(cx + 16), s(cy + 16)), fill=CORAL, width=s(8))
    d.line((s(cx - 16), s(cy + 16), s(cx + 16), s(cy - 16)), fill=CORAL, width=s(8))
    return im


def scene5(f, t):
    """本命 6,500円×4件、最初の3件だけ3,000円"""
    t0 = SCENE_T[4]
    t_main = cs(6, 1) - 0.05
    t_r = [t_main, t_main + 0.7, t_main + 1.4]
    t_judge = t_main + 2.1
    t_trial, t_tr2 = cs(7, 0) - 0.05, cs(7, 1) - 0.05
    place(f, spr_prev_row(), CX, 300, alpha=ease_out(prog(t, t0 + 0.05, 0.4)))
    ph = ease_out(prog(t, t_main - 0.1, 0.4))
    if ph > 0:
        place(f, spr_header("本命"), CX, 430, alpha=ph)
        SFX.append(t_main - 0.1)
    calc_rows(f, t, B_PRICE, B_N, B_TOTAL, B_FEE, B_NET, t_r, good=True)
    draw_money_bar(f, t, 1000, B_TOTAL, B_FEE, t_r[0] + 0.1, t_r[1] + 0.1, t_judge, ok=True)
    if t >= t_r[1] + 0.1:
        SFX.append(t_r[1] + 0.1)
    if t >= t_judge:
        SFX.append(t_judge)
    # 最初の3件だけ 3,000円
    pt = ease_out(prog(t, t_trial, 0.4))
    if pt > 0:
        lab = rich_text([("最初の3件だけ", WHITE)], 50, "Black")
        place(f, lab, CX - 120, 1250, alpha=pt)
        place(f, spr_pill_("実績作り", EMERALD, size=42), CX + 270, 1250, scale=pop(t, t_tr2, 0.4))
        SFX.extend([t_trial, t_tr2])
        for k in range(T_N):
            pk = pop(t, t_tr2 + 0.15 + k * 0.18, 0.35)
            place(f, spr_ticket(yen(T_PRICE), (205, 214, 230), label=f"{k + 1}件目"), CX - 330 + k * 205, 1390, scale=pk)
            if k == 0:
                SFX.append(t_tr2 + 0.15)
        p4 = pop(t, t_tr2 + 0.8, 0.35)
        place(f, spr_ticket(yen(B_PRICE), YELLOW, label="4件目から"), CX + 310, 1390, scale=p4)
        if p4 > 0:
            SFX.append(t_tr2 + 0.8)


def scene6(f, t):
    """売る前に、会社の副業ルールの確認"""
    t0 = SCENE_T[5]
    t_rule, t_go = cs(8, 1) - 0.1, cs(9, 0) - 0.05
    items = [("売る仕事を選ぶ", "done"), ("値段を決める", "done"), ("会社の副業ルール", "todo")]
    for k, (label, st) in enumerate(items):
        tk = t0 + 0.1 + k * 0.25 if st == "done" else t_rule
        p = ease_out(prog(t, tk, 0.4))
        if p <= 0:
            continue
        y = 520 + k * 170
        sc = 1.0
        if st == "todo":
            sc = 1 + 0.03 * math.sin(max(0, t - t_rule) * 5) * (t < t_go + 2)
        place(f, spr_check_item(label, st), CX + (1 - p) * 300, y, alpha=p, scale=sc)
        SFX.append(tk)
    pl = pop(t, t_rule + 0.5, 0.4)
    if pl > 0:
        place(f, spr_lock(), CX + 330, 860, scale=pl * 0.8)
        SFX.append(t_rule + 0.5)
    pb = pop(t, t_go, 0.45)
    if pb > 0:
        big = spr_big(((("確認してから", YELLOW),), (("出す", WHITE),)), size=104)
        place(f, big, CX, 1170, scale=0.6 + 0.4 * pb, alpha=clamp(pb * 1.5))
        SFX.append(t_go)


def scene7(f, t):
    ta, tb = cs(10, 0), cs(10, 1)
    t0 = SCENE_T[6]
    ten_cards(f, t, 560, t0 + 0.1, tb, lift=40, fade_others=0.6)
    place(f, spr_ai(0, 90), CX - 300, 400, scale=pop(t, t0 + 0.1) * 0.9)
    place(f, spr_ai(1, 90), CX, 400, scale=pop(t, t0 + 0.2) * 0.9)
    place(f, spr_ai(2, 90), CX + 300, 400, scale=pop(t, t0 + 0.3) * 0.9)
    pa = pop(t, ta - 0.1, 0.5)
    if pa > 0:
        big = spr_big(((("アイデア出しは", WHITE), ("AI", EMERALD)),), size=96)
        place(f, big, CX, 880, scale=0.6 + 0.4 * pa, alpha=clamp(pa * 1.5))
        SFX.append(ta - 0.1)
    pb = pop(t, tb - 0.05, 0.5)
    if pb > 0:
        big = spr_big(((("選ぶのは", WHITE), ("自分", YELLOW)),), size=118)
        place(f, big, CX, 1060, scale=0.6 + 0.4 * pb, alpha=clamp(pb * 1.5))
        SFX.append(tb - 0.05)
        pt = ease_out(prog(t, tb + 1.4, 0.5))
        place(f, text_img("AIネタラボ", 44, GREY, "Bold"), CX, 1290, alpha=pt)


SCENES = [scene1, scene2, scene3, scene4, scene5, scene6, scene7]

assert len(SCENES) == NSC

_BG = None


def scene_at(t):
    return max(i for i in range(NSC) if SCENE_T[i] <= t)


def frame(n):
    global _BG
    if _BG is None:
        _BG = background()
    t = n / FPS
    f = _BG.copy()
    k = scene_at(t)
    st, en = SCENE_T[k], SCENE_T[k + 1]
    a = 1.0
    if k > 0:
        a = min(a, prog(t, st, FADE))
    if k < NSC - 1:
        a = min(a, 1 - prog(t, en - FADE, FADE))
    if a >= 0.999:
        SCENES[k](f, t)
    else:
        layer = Image.new("RGBA", f.size, (0, 0, 0, 0))
        SCENES[k](layer, t)
        place(f, layer, W / 2, H / 2, alpha=a)
    for i, c in enumerate(CH):
        if not c["show"]:
            continue
        nxt = CH[i + 1] if i + 1 < len(CH) else None
        end = nxt["start"] - 0.02 if nxt and nxt["sent"] == c["sent"] else c["end"] + 0.25
        if c["start"] - 0.05 <= t < end:
            p = ease_out(prog(t, c["start"] - 0.05, 0.12))
            place(f, spr_sub(c["text"]), CX, 1530 + (1 - p) * 12, alpha=p)
    return f.convert("RGB").reduce(S).tobytes()


def sfx_times():
    SFX.clear()
    dummy = Image.new("RGBA", (8, 8))
    for n in range(int(DUR * FPS)):
        t = n / FPS
        SCENES[scene_at(t)](dummy, t)
    ts = sorted(set(round(x, 2) for x in SFX if 0 <= x < DUR))
    out = []
    for x in ts:
        if not out or x - out[-1] > 0.12:
            out.append(x)
    return out


def make_audio(out_wav):
    sr = 48000
    with wave.open(os.path.join(WORK, "voice.wav")) as w:
        v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        vsr = w.getframerate()
    v = np.interp(np.arange(int(len(v) * sr / vsr)) / sr, np.arange(len(v)) / vsr, v)
    n = int(DUR * sr) + sr
    mix = np.zeros(n, np.float32)
    mix[: len(v)] += v
    tt = np.arange(int(0.09 * sr)) / sr
    blip = (np.sin(2 * np.pi * 1320 * tt) * 0.6 + np.sin(2 * np.pi * 660 * tt) * 0.4) * np.exp(-tt * 45) * 0.08
    for x in sfx_times():
        i = int(x * sr)
        mix[i: i + len(blip)] += blip[: max(0, min(len(blip), n - i))]
    with wave.open(out_wav, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(mix[: int(DUR * sr)], -1, 1) * 32767).astype(np.int16).tobytes())


def measure(path):
    err = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    summ = err[err.rindex("Summary:"):]
    return float(summ.split("I:")[1].split()[0]), float(summ.split("Peak:")[1].split()[0])


def loudnorm(src, dst, target=-15.0):
    """ゲイン＋リミッター（上限 約-2.6dBFS。AAC後のトゥルーピークを-1dBTP未満にするため #7 の 0.83 から下げた）で統合ラウドネスを target に合わせる"""
    gain = target - measure(src)[0]
    for _ in range(8):
        af = f"volume={gain:.2f}dB,aresample=192000,alimiter=limit=0.74:attack=1:release=60:level=false,aresample=48000"
        subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", src, "-af", af, dst], check=True)
        i, pk = measure(dst)
        print(f"loudness gain={gain:+.2f}dB -> I={i} LUFS, peak={pk} dBFS", flush=True)
        if abs(i - target) <= 0.2:
            break
        gain += target - i


def main():
    out = sys.argv[2]
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    mix, norm = os.path.join(WORK, "mix.wav"), os.path.join(WORK, "mix_norm.wav")
    make_audio(mix)
    loudnorm(mix, norm)
    nframes = int(round(DUR * FPS))
    ff = subprocess.Popen(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                           "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-i", norm, "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
                           "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", out],
                          stdin=subprocess.PIPE)
    with Pool(os.cpu_count()) as pool:
        for i, buf in enumerate(pool.imap(frame, range(nframes), chunksize=6)):
            ff.stdin.write(buf)
            if i % 300 == 0:
                print(f"frame {i}/{nframes}", flush=True)
    ff.stdin.close()
    ff.wait()
    print("done", out)


if __name__ == "__main__":
    if len(sys.argv) > 3 and sys.argv[3] == "--stills":
        for tt in sys.argv[4].split(","):
            n = int(float(tt) * FPS)
            Image.frombytes("RGB", (W, H), frame(n)).save(os.path.join(WORK, f"still_{float(tt):05.1f}.png"))
    else:
        main()
