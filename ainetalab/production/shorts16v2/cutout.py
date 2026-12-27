"""フラスコ型キャラの白背景を透過にする。assets-v4/character/src/*.webp（受け取った原本）→ assets-v4/character/flask-*.png
輪郭は背景との差から取り、床の影が混ざる足元だけは5点共通の手描き輪郭を使う。空のガラス部分は半透明にする。
使い方: python3 cutout.py    必要: numpy, opencv-python-headless"""
import os
import cv2
import numpy as np

D = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets-v4", "character"))
CUT = 1322  # これより下は手描き輪郭
OX, OY = 390, 1300  # 下の座標は (390,1300) を原点にした2倍拡大図で拾った値
BASE = [(100, 10), (32, 38), (40, 58), (50, 74), (34, 92), (30, 115), (38, 150), (60, 190), (105, 228), (165, 258), (260, 283), (370, 298), (480, 304), (600, 304), (720, 297), (840, 283),
        (950, 262), (1050, 232), (1110, 198), (1150, 155), (1170, 110), (1174, 70), (1166, 38), (1100, 20), (600, 20)]
LEFT = [(200, 240), (165, 258), (142, 300), (134, 335), (108, 375), (94, 425), (93, 474), (79, 500), (80, 540), (95, 572), (140, 590), (230, 596), (330, 594),
        (420, 578), (470, 555), (493, 525), (502, 485), (500, 455), (494, 440), (497, 390), (490, 340), (474, 300), (400, 270)]
RIGHT = [(760, 270), (700, 298), (688, 345), (685, 395), (686, 410), (678, 430), (678, 468), (695, 498), (740, 520), (830, 540), (930, 551), (1040, 553), (1130, 545),
         (1170, 522), (1185, 480), (1182, 455), (1168, 440), (1168, 390), (1150, 330), (1110, 285), (1062, 262), (1055, 235), (980, 230)]


FLASK = np.array([(436, 716), (840, 654), (900, 700), (1062, 850), (1085, 1050), (1060, 1200), (985, 1318), (700, 1352), (425, 1334), (290, 1150), (290, 1000), (350, 800)])
LIQUID = np.array([(430, 838), (620, 800), (905, 797), (975, 880), (1030, 980), (1040, 1060), (1030, 1150), (990, 1250), (900, 1320), (480, 1320), (370, 1200), (335, 1080), (340, 960), (370, 880)])
TUBE = np.array([(1120, 785), (1290, 795), (1285, 870), (1262, 900), (1225, 1180), (1150, 1210), (1080, 1170), (1115, 880)])


def tube_pose(a):
    """試験管を持つポーズか（黄色い液の位置の色で見分ける）"""
    b, g, r = a[1000:1100, 1150:1190].mean((0, 1))
    return r > 180 and b < 110


def ell(k):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))


def spline(p):
    p = np.array(p, float) / 2 + (OX, OY)
    a, b, c, d = np.roll(p, 1, 0), p, np.roll(p, -1, 0), np.roll(p, -2, 0)
    t = np.linspace(0, 1, 8, endpoint=False)[:, None, None]
    q = .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)
    return np.round(q.transpose(1, 0, 2).reshape(-1, 2) * 16).astype(np.int32)


def cut(a):
    h, w = a.shape[:2]
    b = cv2.GaussianBlur(a, (0, 0), 1.2)
    yy, xx = np.mgrid[0:h, 0:w]
    u, v = xx / w * 2 - 1, yy / h * 2 - 1
    # 背景（ゆるい明暗）を4次式で推定する
    P = np.stack([u ** i * v ** j for i in range(5) for j in range(5 - i)], -1)
    core = (np.abs(b - np.median(b[:200], (0, 1))).max(-1) > 22).astype(np.uint8)
    ok = (cv2.dilate(core, np.ones((61, 61))) == 0) & (yy < 1400) & ((xx + yy * 3) % 7 == 0)
    bg = P @ np.linalg.lstsq(P[ok], b[ok], rcond=None)[0]
    d = np.abs(b - bg).max(-1)
    m = ((d > 5.5) & (yy < 1400)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, ell(9))
    # 星・軸・腕は色が濃いので、すき間に背景が残らないよう厳しめに取る（ガラスとクリーム色の帯は除く）
    soft = np.zeros_like(m)
    cv2.fillPoly(soft, [FLASK], 1)
    soft = cv2.dilate(soft, ell(25))
    soft[(yy > 560) & (yy < 730) & (xx > 390) & (xx < 880)] = 1
    tube = tube_pose(a)
    if tube:
        cv2.fillPoly(soft, [TUBE], 1)
    m[(soft == 0) & (d < 45)] = 0
    c = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
    m = cv2.drawContours(np.zeros_like(m), [c], -1, 1, -1)
    m = cv2.erode(cv2.morphologyEx(m, cv2.MORPH_OPEN, ell(9)), ell(7))
    # 腕は CUT より下に少し垂れるので残す（足元の幅の外側だけ）
    m[(yy >= CUT) & (xx > 405) & (xx < 1000)] = 0
    m[yy >= 1370] = 0
    foot = np.zeros_like(m)
    for p in (BASE, LEFT, RIGHT):
        cv2.fillPoly(foot, [spline(p)], 1, shift=4)
    m |= cv2.erode(foot, ell(3))
    m = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2.2) > .5).astype(np.uint8)
    al = cv2.GaussianBlur(m.astype(np.float32), (0, 0), .9)
    # ふちに混ざった背景色を、すぐ内側の色で置き換える
    inner = cv2.erode(m, ell(5))
    _, lab = cv2.distanceTransformWithLabels(1 - inner, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(inner)
    col = np.zeros((lab.max() + 1, 3), np.float32)
    col[lab[ys, xs]] = a[ys, xs]
    rgb = np.where(inner[..., None] > 0, a, col[lab])
    # 空のガラス: 背景に近い色のところを半透明にし、混ざった背景色を抜く。クリーム色の帯と目は除く
    dg = cv2.GaussianBlur(np.abs(rgb - bg).max(-1), (0, 0), 1.5)
    zone = np.zeros(a.shape[:2], np.float32)
    cv2.fillPoly(zone, [FLASK], 1)
    cv2.fillPoly(zone, [LIQUID], 0)
    if tube:
        cv2.fillPoly(zone, [np.array([(1120, 790), (1285, 800), (1285, 860), (1250, 915), (1130, 905)])], 1)
    for e in ((600, 1005), (872, 975)):
        cv2.ellipse(zone, e, (62, 72), 0, 0, 360, 0, -1)
    zone = cv2.GaussianBlur(zone, (0, 0), 2)
    k = np.clip((dg - 14) / 56, 0, 1)
    g = 1 - zone * .5 * (1 - k * k * (3 - 2 * k))
    rgb = np.clip((rgb - (1 - g[..., None]) * bg) / g[..., None], 0, 255)
    al = al * g
    rgb[al < .004] = 0
    return np.dstack([rgb, al * 255]).round().astype(np.uint8)


if __name__ == "__main__":
    for n in ("normal", "point", "surprise", "think", "wave"):
        im = cut(cv2.imread(os.path.join(D, "src", f"flask-{n}.webp")).astype(np.float32))
        cv2.imwrite(os.path.join(D, f"flask-{n}.png"), im, [cv2.IMWRITE_PNG_COMPRESSION, 9])
        ys, xs = np.nonzero(im[..., 3] > 128)
        print(n, im.shape, "x", xs.min(), xs.max(), "y", ys.min(), ys.max())
