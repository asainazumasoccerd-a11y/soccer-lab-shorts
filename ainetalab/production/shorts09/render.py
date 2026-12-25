"""AIネタラボ Shorts #9 の映像を描画して、音声と合わせて mp4 にする。
使い方: python3 render.py <work_dir> <out_mp4> [--stills t1,t2,...]
work_dir に tts.py の voice.wav / timeline.json がある前提。図・アイコン・効果音はすべてコード生成。
音声まわり（効果音・ラウドネス調整・エンコード）と共通の部品は #8 と同じもの。シーンの描画は #9 用に書いた。
"""
import json, os, sys, subprocess, math, wave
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
    "質問することじゃありません": ["質問することじゃ", "ありません"],
    "今日やることと締め切りを": ["今日やることと", "締め切りを"],
    "台本から作る手配まで任せて": ["台本から", "作る手配まで任せて"],
}

SFX = []
AI_COLS = [EMERALD, YELLOW, CORAL]


# ---------------------------------------------------------------- 共通の部品（#8 と同じ）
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


def draw_clock(d, cx, cy, r, col, width=8):
    d.ellipse((s(cx - r), s(cy - r), s(cx + r), s(cy + r)), outline=col, width=s(width))
    d.line((s(cx), s(cy), s(cx), s(cy - r * 0.6)), fill=col, width=s(width))
    d.line((s(cx), s(cy), s(cx + r * 0.45), s(cy + r * 0.2)), fill=col, width=s(width))


@lru_cache(None)
def spr_check_badge():
    im = canvas(60, 60)
    d = ImageDraw.Draw(im)
    d.ellipse((0, 0, s(60) - 1, s(60) - 1), fill=EMERALD)
    draw_check(d, 30, 31, 34, NAVY, width=8)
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
def spr_pill_(text, fill, size=44):
    t = text_img(text, size, NAVY, "Black")
    w, h = t.width / S + 56, size * 1.6
    im = rrect(w, h, h / 2, fill=fill)
    im.alpha_composite(t, ((im.width - t.width) // 2, (im.height - t.height) // 2))
    return im


@lru_cache(None)
def spr_arrow_down(col=EMERALD, h=90):
    ar = canvas(60, h)
    d = ImageDraw.Draw(ar)
    d.line((s(30), s(0), s(30), s(h - 35)), fill=col, width=s(10))
    d.polygon([(s(5), s(h - 40)), (s(30), s(h - 2)), (s(55), s(h - 40))], fill=col)
    return ar


# ---------------------------------------------------------------- #9 の部品
SOFT = (205, 214, 230)


def fly(t, t0, dur=0.4):
    return ease_out(prog(t, t0, dur))


def big(f, t, t0, lines, y, size, alpha=1.0):
    """大文字をポンと出す"""
    p = pop(t, t0, 0.45)
    if p > 0:
        place(f, spr_big(lines, size=size), CX, y, scale=0.6 + 0.4 * p, alpha=clamp(p * 1.5) * alpha)
        SFX.append(t0)


def draw_cross(d, cx, cy, r, col, width=12):
    d.line((s(cx - r), s(cy - r), s(cx + r), s(cy + r)), fill=col, width=s(width))
    d.line((s(cx - r), s(cy + r), s(cx + r), s(cy - r)), fill=col, width=s(width))


@lru_cache(None)
def spr_cross(r=60, width=16):
    im = canvas(2 * r + 20, 2 * r + 20)
    draw_cross(ImageDraw.Draw(im), r + 10, r + 10, r, CORAL, width)
    return im


@lru_cache(None)
def spr_say(text, fill=PAPER, size=48, tail="l"):
    """文字入りの吹き出し。tail: しっぽの向き l / r"""
    t = text_img(text, size, NAVY, "Black")
    w, h = t.width / S + 64, size * 1.9
    im = canvas(w, h + 26)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, s(w) - 1, s(h)), radius=s(34), fill=fill)
    tx = 62 if tail == "l" else w - 62
    k = -1 if tail == "l" else 1
    d.polygon([(s(tx - 18), s(h - 4)), (s(tx + 18), s(h - 4)), (s(tx + 22 * k), s(h + 24))], fill=fill)
    im.alpha_composite(t, ((im.width - t.width) // 2, s(h / 2) - t.height // 2))
    return im


@lru_cache(None)
def spr_plan(done=0, w=440, h=430):
    """段取り表: 3つの手順が線でつながる。done = 済んだ数"""
    im = rrect(w, h, 34, fill=PANEL, outline=YELLOW, width=6)
    d = ImageDraw.Draw(im)
    x, y0, dy = 82, 92, 123
    d.line((s(x), s(y0), s(x), s(y0 + 2 * dy)), fill=LINE, width=s(10))
    for k in range(3):
        y = y0 + k * dy
        ok = k < done
        d.ellipse((s(x - 36), s(y - 36), s(x + 36), s(y + 36)), fill=EMERALD if ok else PANEL, outline=EMERALD if ok else GREY, width=s(6))
        if ok:
            draw_check(d, x, y + 2, 38, NAVY, width=9)
        c = SOFT if ok else LINE
        ln = (230, 170, 210)[k]
        d.rounded_rectangle((s(150), s(y - 24), s(150 + ln), s(y - 6)), radius=s(9), fill=c)
        d.rounded_rectangle((s(150), s(y + 8), s(150 + ln * 0.62), s(y + 22)), radius=s(7), fill=LINE)
    return im


@lru_cache(None)
def spr_sun(r=70):
    R = r * 1.75
    im = canvas(2 * R, 2 * R)
    d = ImageDraw.Draw(im)
    for k in range(12):
        a = k * math.pi / 6
        d.line((s(R + math.cos(a) * r * 1.25), s(R + math.sin(a) * r * 1.25),
                s(R + math.cos(a) * r * 1.62), s(R + math.sin(a) * r * 1.62)), fill=YELLOW, width=s(10))
    d.ellipse((s(R - r), s(R - r), s(R + r), s(R + r)), fill=YELLOW)
    return im


def icon_pencil(d, cx, cy, c):
    d.rounded_rectangle((s(cx - 26), s(cy - 32), s(cx + 26), s(cy + 32)), radius=s(7), outline=c, width=s(6))
    for k, ln in enumerate((30, 30, 18)):
        d.line((s(cx - 15), s(cy - 14 + k * 15), s(cx - 15 + ln), s(cy - 14 + k * 15)), fill=c, width=s(5))


def icon_play(d, cx, cy, c):
    d.rounded_rectangle((s(cx - 36), s(cy - 27), s(cx + 36), s(cy + 27)), radius=s(10), outline=c, width=s(6))
    d.polygon([(s(cx - 9), s(cy - 14)), (s(cx + 15), s(cy)), (s(cx - 9), s(cy + 14))], fill=c)


def icon_cart(d, cx, cy, c):
    d.line([(s(cx - 40), s(cy - 26)), (s(cx - 26), s(cy - 26)), (s(cx - 14), s(cy + 12)), (s(cx + 26), s(cy + 12)),
            (s(cx + 36), s(cy - 14)), (s(cx - 21), s(cy - 14))], fill=c, width=s(6), joint="curve")
    for dx in (-8, 20):
        d.ellipse((s(cx + dx - 7), s(cy + 20), s(cx + dx + 7), s(cy + 34)), fill=c)


ICONS = {"pencil": icon_pencil, "play": icon_play, "cart": icon_cart}


@lru_cache(None)
def spr_item(label, icon, col, tag=None, w=820, h=140):
    """今日の一覧の1行"""
    im = rrect(w, h, 30, fill=PANEL, outline=col, width=4)
    d = ImageDraw.Draw(im)
    ICONS[icon](d, 82, h / 2, col)
    t = text_img(label, 60, WHITE, "Black")
    im.alpha_composite(t, (s(152), s(h / 2) - t.height // 2))
    if tag:
        p = spr_pill_(tag, CORAL, size=38)
        im.alpha_composite(p, (s(w - 30) - p.width, s(h / 2) - p.height // 2))
    return im


@lru_cache(None)
def spr_film(w=330, h=400):
    """できた動画（縦画面＋再生ボタン）"""
    im = rrect(w, h, 30, fill=PAPER)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((s(18), s(18), s(w - 18), s(h - 18)), radius=s(18), fill=PANEL)
    cx, cy = w / 2, h / 2 - 16
    d.ellipse((s(cx - 62), s(cy - 62), s(cx + 62), s(cy + 62)), fill=EMERALD)
    d.polygon([(s(cx - 20), s(cy - 32)), (s(cx + 36), s(cy)), (s(cx - 20), s(cy + 32))], fill=NAVY)
    d.rounded_rectangle((s(48), s(h - 66), s(w - 48), s(h - 54)), radius=s(6), fill=LINE)
    d.rounded_rectangle((s(48), s(h - 66), s(w * 0.6), s(h - 54)), radius=s(6), fill=EMERALD)
    return im


@lru_cache(None)
def spr_thumb(w=330, h=400):
    """サムネイル（大きい文字と絵の1枚）"""
    im = rrect(w, h, 30, fill=PAPER)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((s(18), s(18), s(w - 18), s(h - 18)), radius=s(18), fill=PANEL)
    d.rounded_rectangle((s(52), s(64), s(w - 52), s(100)), radius=s(10), fill=WHITE)
    d.rounded_rectangle((s(52), s(122), s(w - 96), s(158)), radius=s(10), fill=YELLOW)
    place(im, spr_ai(0, 120), w / 2, 272)
    return im


@lru_cache(None)
def spr_bell(col=YELLOW):
    im = canvas(130, 140)
    d = ImageDraw.Draw(im)
    d.ellipse((s(55), s(4), s(75), s(24)), fill=col)
    d.pieslice((s(25), s(16), s(105), s(96)), 180, 360, fill=col)
    d.rectangle((s(25), s(56), s(105), s(98)), fill=col)
    d.rounded_rectangle((s(10), s(92), s(120), s(110)), radius=s(9), fill=col)
    d.chord((s(48), s(98), s(82), s(132)), 0, 180, fill=col)
    return im


CAL_W, CAL_H = 720, 470
CAL_COLS, CAL_ROWS = 7, 4


def cal_xy(k):
    r, c = divmod(k, CAL_COLS)
    return 60 + c * 100, 132 + r * 92


@lru_cache(None)
def spr_calendar():
    im = rrect(CAL_W, CAL_H, 34, fill=PANEL, outline=LINE, width=4)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, s(CAL_W) - 1, s(66)), radius=s(34), fill=EMERALD)
    d.rectangle((0, s(34), s(CAL_W) - 1, s(66)), fill=EMERALD)
    for x in (170, CAL_W - 170):
        d.rounded_rectangle((s(x - 9), s(12), s(x + 9), s(50)), radius=s(9), fill=NAVY)
    for k in range(CAL_COLS * CAL_ROWS):
        x, y = cal_xy(k)
        d.rounded_rectangle((s(x - 40), s(y - 36), s(x + 40), s(y + 36)), radius=s(12), fill=(40, 52, 84))
    return im


@lru_cache(None)
def spr_talk(k, w=470, h=92):
    """1日ぶんの会話"""
    im = rrect(w, h, 18, fill=PAPER)
    d = ImageDraw.Draw(im)
    t = text_img(f"{k}日目", 34, NAVY, "Black")
    im.alpha_composite(t, (s(22), s(h / 2) - t.height // 2))
    a, b = ((150, 190), (110, 220), (170, 160), (130, 200))[(k - 1) % 4]
    d.rounded_rectangle((s(160), s(22), s(160 + a), s(40)), radius=s(9), fill=(196, 204, 222))
    d.rounded_rectangle((s(w - 22 - b), s(54), s(w - 22), s(72)), radius=s(9), fill=EMERALD)
    return im


@lru_cache(None)
def spr_node(done):
    im = canvas(84, 84)
    d = ImageDraw.Draw(im)
    d.ellipse((s(3), s(3), s(81), s(81)), fill=EMERALD if done else PANEL, outline=EMERALD if done else GREY, width=s(6))
    if done:
        draw_check(d, 42, 44, 44, NAVY, width=10)
    return im


def hline(f, x0, x1, y, col, width=10, alpha=1.0):
    if x1 - x0 >= 2:
        place(f, rrect(x1 - x0, width, width / 2, fill=col), (x0 + x1) / 2, y, alpha=alpha)


def ai_bob(t):
    return math.sin(t * 3) * 5


# ---------------------------------------------------------------- scenes
def scene1(f, t):
    """質問ではなく、毎日の段取りを任せる"""
    t_no, t_plan, t_do = cs(0, 1), cs(1, 0) - 0.05, cs(1, 1) - 0.05
    # 自分とAI
    place(f, spr_me(), CX - 290, 1130, scale=0.75 + 0.25 * pop(t, 0.0, 0.4))
    place(f, spr_ai(0, 210), CX + 290, 1120 + ai_bob(t), scale=0.75 + 0.25 * pop(t, 0.1, 0.4))
    SFX.append(0.1)
    # 質問の吹き出し → ×
    out = 1 - fly(t, t_plan - 0.3, 0.3)
    if out > 0:
        p = pop(t, 0.35, 0.4)
        place(f, spr_say("これって何？", size=66), CX - 90, 800, scale=p, alpha=out)
        SFX.append(0.35)
        px = pop(t, t_no + 0.45, 0.35)
        if px > 0:
            place(f, spr_cross(95, 24), CX - 90, 790, scale=px, alpha=out)
            SFX.append(t_no + 0.45)
    # 段取り表が自分からAIへ渡る
    if t >= t_plan:
        p = pop(t, t_plan, 0.4)
        mv = ease_in_out(prog(t, t_do + 0.05, 0.6))
        n = sum(t >= t_do + 0.75 + k * 0.25 for k in range(3))
        place(f, spr_plan(n), lerp(CX - 200, CX + 180, mv), 790 - 40 * math.sin(math.pi * mv), scale=p * 0.95)
        SFX.append(t_plan)
        for k in range(n):
            SFX.append(t_do + 0.75 + k * 0.25)
        big(f, t, t_plan, ((("毎日の", WHITE), ("段取り", YELLOW), ("を", WHITE)),), 370, 104)
        big(f, t, t_do, ((("任せる", EMERALD),),), 500, 104)


def scene2(f, t):
    """朝のまとめ"""
    t0 = SCENE_T[1]
    t_list = cs(2, 1)
    # 朝日が昇る
    up = fly(t, t0 + 0.1, 0.9)
    sky = Image.new("RGBA", (s(420), s(210)), (0, 0, 0, 0))
    place(sky, spr_sun(62), 210, 250 - 130 * up, rotate=t * 8 % 360)
    place(f, sky, CX - 200, 395, alpha=clamp(up * 3))
    hline(f, CX - 380, CX - 20, 502, LINE, 8, clamp(up * 3))
    place(f, spr_ai(0, 170), CX + 260, 415 + ai_bob(t), scale=pop(t, t0 + 0.35, 0.45))
    SFX.append(t0 + 0.35)
    ph = fly(t, t_list - 0.05)
    if ph > 0:
        place(f, spr_header("今日やること"), CX, 625, alpha=ph)
        SFX.append(t_list - 0.05)
    rows = [("試験勉強", "pencil", YELLOW, "締め切り"), ("動画", "play", EMERALD, "締め切り"), ("買い物リスト", "cart", SOFT, None)]
    for k, (lab, ic, col, tag) in enumerate(rows):
        y = 790 + k * 172
        # 名前が読まれるまでは、うすい空の行だけ見せる
        pe = fly(t, t_list + 0.15 + k * 0.15)
        tk = cs(3, k) - 0.05
        p = fly(t, tk, 0.35)
        if p < 1:
            place(f, rrect(820, 140, 30, fill=(20, 28, 52), outline=LINE, width=3), CX, y, alpha=pe * (1 - p))
        if p > 0:
            place(f, spr_item(lab, ic, col, tag), CX - (1 - p) * 120, y, alpha=p)
            SFX.append(tk)


def scene3(f, t):
    """動画作り: 台本から作る手配まではAI、僕は確認だけ"""
    t0 = SCENE_T[2]
    t_auto, t_v, t_s, t_ok = cs(4, 1), cs(4, 2) + 0.3, cs(4, 3), cs(4, 4) - 0.05
    # 上段: AI の担当
    place(f, spr_ai(0, 150), CX - 325, 450 + ai_bob(t), scale=pop(t, t0 + 0.1, 0.45))
    SFX.append(t0 + 0.1)
    labels, xs = ("台本", "作る手配"), (CX - 90, CX + 240)
    for k, (lab, x) in enumerate(zip(labels, xs)):
        tk = t_auto + 0.05 + k * 0.6
        p = pop(t, tk, 0.4)
        if p <= 0:
            continue
        if k:
            place(f, spr_arrow_down(EMERALD, 80).rotate(90, expand=True), CX + 38, 455, alpha=clamp(p))
        place(f, spr_pill_(lab, EMERALD, size=52), x, 455, scale=p)
        place(f, spr_check_badge(), x + (75 if k == 0 else 125), 405, scale=pop(t, tk + 0.45, 0.3) * 0.9)
        SFX.extend([tk, tk + 0.45])
    # 中段: できあがったものが下りてくる
    pa = fly(t, t_v - 0.2)
    if pa > 0:
        place(f, spr_arrow_down(EMERALD, 110), CX, 610, alpha=pa)
    for x, spr, lab, tk in ((CX - 200, spr_film(), "できた動画", t_v), (CX + 200, spr_thumb(), "サムネイル", t_s)):
        p = fly(t, tk, 0.45)
        if p <= 0:
            continue
        place(f, spr, x, 900 - (1 - p) * 90, alpha=p)
        place(f, text_img(lab, 52, WHITE, "Black"), x, 1145, alpha=p)
        place(f, spr_check_badge(), x + 140, 725, scale=pop(t, t_ok + 0.35, 0.3) * 1.4)
        SFX.append(tk)
    if t >= t_ok + 0.35:
        SFX.append(t_ok + 0.35)
    # 下段: 僕は確認するだけ
    p = pop(t, t_ok, 0.4)
    if p > 0:
        place(f, spr_me(), CX - 330, 1330, scale=p * 0.7)
        place(f, spr_big(((("確認", YELLOW), ("するだけ", WHITE)),), size=98), CX + 90, 1330, scale=0.6 + 0.4 * p, alpha=clamp(p * 1.5))
        SFX.append(t_ok)


def scene4(f, t):
    """予約や締め切りを覚えて、時期が来たら声をかける"""
    t0 = SCENE_T[3]
    t_pin, t_mem, t_run, t_call = cs(5, 0), cs(5, 1), cs(5, 2) - 0.1, cs(5, 3) - 0.05
    cy = 880
    place(f, spr_calendar(), CX, cy, scale=0.9 + 0.1 * pop(t, t0 + 0.05, 0.4), alpha=fly(t, t0 + 0.05, 0.3))
    SFX.append(t0 + 0.05)

    def at(k):
        x, y = cal_xy(k)
        return CX - CAL_W / 2 + x, cy - CAL_H / 2 + y

    # 今日の印が進む
    day0, day1 = 8, 18
    d = day0 + (day1 - day0) * prog(t, t_run, 0.75)
    k = int(d + 1e-6)
    if t >= t0 + 0.3:
        x, y = at(k)
        place(f, rrect(88, 80, 16, outline=WHITE, width=7), x, y, alpha=fly(t, t0 + 0.3))
    # 予約・締め切りの札がカレンダーに入る
    for j, (lab, col, day, sx, tk) in enumerate((("予約", YELLOW, 18, CX - 210, t_pin), ("締め切り", CORAL, 24, CX + 170, t_pin + 0.4))):
        p = pop(t, tk, 0.35)
        if p <= 0:
            continue
        SFX.append(tk)
        mv = ease_in_out(prog(t, t_mem + j * 0.15, 0.5))
        x, y = at(day)
        if mv < 1:
            place(f, spr_pill_(lab, col, size=58), lerp(sx, x, mv), lerp(545, y, mv), scale=p * lerp(1, 0.35, mv), alpha=1 - 0.5 * mv)
        else:
            hit = day == 18 and t >= t_run + 0.75
            sc = 1 + 0.12 * math.sin((t - t_run) * 10) if hit else 1
            place(f, rrect(70, 62, 12, fill=col), x, y, scale=sc)
            SFX.append(t_mem + j * 0.15 + 0.5)
    # AI が声をかける
    place(f, spr_ai(0, 180), CX - 290, 1270 + ai_bob(t), scale=pop(t, t0 + 0.2, 0.45))
    p = pop(t, t_run + 0.75, 0.4)
    if p > 0:
        place(f, spr_bell(), CX - 150, 1190, scale=p * 0.85, rotate=16 * math.sin((t - t_run) * 22) * max(0, 1 - (t - t_run - 0.75) / 1.6))
        SFX.append(t_run + 0.75)
    p = pop(t, t_call, 0.4)
    if p > 0:
        place(f, spr_say("そろそろ予約の時期です", size=45), CX + 130, 1310, scale=p)
        SFX.append(t_call)
    ph = fly(t, t_mem + 0.35)
    place(f, spr_big(((("AIが", WHITE), ("覚えておく", YELLOW)),), size=88), CX, 420, alpha=ph)


def scene5(f, t):
    """コツは毎日話すこと"""
    t0 = SCENE_T[4]
    t_one, t_end, t_day, t_know, t_lead = cs(6, 1), cs(6, 2), cs(7, 0) - 0.05, cs(7, 1), cs(7, 2) - 0.05
    ph = pop(t, cs(6, 0) - 0.05, 0.4)
    if t < t_day:
        place(f, spr_header("コツ", size=100), CX, 400, scale=ph)
        SFX.append(cs(6, 0) - 0.05)
    # 前半: 1回だけ聞いて終わり → ×
    outA = 1 - fly(t, t_day - 0.3, 0.3)
    if outA > 0:
        place(f, spr_me(), CX - 280, 820, scale=pop(t, t0 + 0.2, 0.4), alpha=outA)
        place(f, spr_ai(0, 200), CX + 280, 810, scale=pop(t, t0 + 0.3, 0.4), alpha=outA)
        p = pop(t, t_one, 0.4)
        if p > 0:
            place(f, spr_say("1回だけ", size=62), CX - 20, 660, scale=p, alpha=outA)
            SFX.append(t_one)
        p = pop(t, t_end + 0.1, 0.35)
        if p > 0:
            place(f, spr_cross(85, 24), CX, 830, scale=p, alpha=outA)
            SFX.append(t_end + 0.1)
    if t < t_day:
        return
    # 後半: 毎日話す → 予定と好みを覚える → 先回り
    big(f, t, t_day, ((("毎日", YELLOW), ("話す", WHITE)),), 360, 118)
    for k in range(4):
        tk = t_day + 0.15 + k * 0.2
        p = fly(t, tk, 0.35)
        if p > 0:
            place(f, spr_talk(k + 1), CX - 150, 540 + k * 108 - (1 - p) * 30, alpha=p)
            SFX.append(tk)
    place(f, spr_ai(0, 190), CX + 285, 640 + ai_bob(t), scale=pop(t, t_day + 0.2, 0.4))
    for j, (lab, tk) in enumerate((("予定", t_know + 0.35), ("好み", t_know + 0.75))):
        p = pop(t, tk, 0.35)
        if p > 0:
            place(f, spr_pill_(lab, YELLOW, size=42), CX + 205 + j * 148, 822, scale=p)
            SFX.append(tk)
    # 先回り: 僕より先に AI が道の先を片づける
    pl = fly(t, t_lead - 0.35)
    if pl <= 0:
        return
    y, xs = 1290, (CX - 110, CX + 110, CX + 330)
    hline(f, CX - 340, CX + 370, y, LINE, 12, pl)
    run = ease_in_out(prog(t, t_lead + 0.05, 1.0))
    rx = lerp(CX - 180, CX + 330, run)
    hline(f, CX - 340, rx, y, EMERALD, 12, pl)
    for x in xs:
        done = rx >= x - 5
        place(f, spr_node(done), x, y, alpha=pl)
        if done:
            SFX.append(round(t_lead + 0.05 + (x - CX + 180) / 510, 2))
    place(f, spr_ai(0, 120), rx, y - 125 - abs(math.sin(run * math.pi * 3)) * 26, alpha=pl)
    place(f, spr_me(), CX - 340, y - 20, scale=0.55, alpha=pl)


def scene6(f, t):
    """頼むのは作業じゃなく、段取りごと"""
    t0 = SCENE_T[5]
    ta, tb, tc = cs(8, 0) - 0.05, cs(8, 1) - 0.05, cs(9, 0)
    big(f, t, ta, ((("頼むのは", WHITE), ("作業", GREY), ("じゃなく", WHITE)),), 400, 82)
    big(f, t, tb, ((("段取り", YELLOW), ("ごと", WHITE)),), 550, 142)
    place(f, spr_me(), CX - 300, 1150, scale=pop(t, t0 + 0.1, 0.4) * 0.95)
    place(f, spr_ai(0, 200), CX + 300, 1140 + ai_bob(t), scale=pop(t, t0 + 0.2, 0.4))
    SFX.append(t0 + 0.1)
    p = pop(t, tb + 0.1, 0.4)
    if p > 0:
        n = sum(t >= tb + 0.6 + k * 0.25 for k in range(3))
        place(f, spr_plan(n), CX, 890, scale=p * 0.85)
        for k in range(n):
            SFX.append(tb + 0.6 + k * 0.25)
    place(f, text_img("AIネタラボ", 44, GREY, "Bold"), CX, 1370, alpha=fly(t, tc + 0.9, 0.5))


SCENES = [scene1, scene2, scene3, scene4, scene5, scene6]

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


# リミッターだけで持ち上げると +18dB 押し込むことになり声が歪みやすいので、#9 では手前で山をならす
COMP = "acompressor=threshold=-26dB:ratio=4:attack=2:release=90:knee=4"


def loudnorm(src, dst, target=-15.0):
    """ゲイン＋リミッター（上限 約-2.6dBFS。AAC後のトゥルーピークを-1dBTP未満にするため #7 の 0.83 から下げた値）で統合ラウドネスを target に合わせる"""
    gain = target - measure(src)[0]
    for _ in range(8):
        af = f"{COMP},volume={gain:.2f}dB,aresample=192000,alimiter=limit=0.74:attack=1:release=60:level=false,aresample=48000"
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
