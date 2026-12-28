"""14本目リメイク「コーナーキックの置き方」: 演技・カメラ・時間割。描画ソフトに依存しない純粋な計算だけを置く。

座標: コーナーが原点。ゴールラインは +X へ、タッチラインは -Y へ延びる（ピッチは x>0, y<0）。
方位 a(度) は -Y が0、+X が90、+Y が180。縮尺は 1m = 3（ボール半径 11cm = .33、コーナーエリア半径 1m = 3、9.15m = 27.45）。
"""
import math
import numpy as np
from scipy.interpolate import PchipInterpolator

FPS, W, H = 30, 1080, 1920
RAD = math.radians
smooth = lambda x: float(np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1)))

# ---------------------------------------------------------------- 時間割: (名前, 長さ, [(台詞, 開始)])
SHOTS = [
    ("watch", 4.75, [("c0", .15), ("n0", 2.75)]),          # n0 は次の場面へ続けて話す
    ("eye", 2.95, []),
    ("stop", 4.1, [("n1", .15), ("r1", 1.7)]),
    ("place", 8.2, [("n2", .2), ("n3", 2.9)]),
    ("look", 10.2, [("n4", .15), ("n5", 2.95), ("n6", 4.55), ("n7", 7.65)]),
    ("dist", 5.7, [("n8", .15)]),
    ("start", 5.9, [("n9", .2), ("n10", 3.25)]),
    ("home", 9.2, [("n11", .15), ("c1", 4.7), ("s1", 6.75)]),
]
STEP = dict(watch=-1, eye=-1, stop=0, place=1, look=2, dist=2, start=3, home=4)
STEPS = ["問題", "原則", "判定", "開始", "まとめ"]
START, _t = {}, 0.
for _n, _d, _l in SHOTS:
    START[_n] = _t; _t += _d
DUR = {n: d for n, d, _ in SHOTS}
TOTAL = _t
N = int(round(TOTAL * FPS))


def locate(f):
    t = f / FPS + 1e-6
    for n, d, _ in SHOTS:
        if t < START[n] + d:
            return n, t - START[n]
    return n, d


def keys(t, ks):
    if t <= ks[0][0]:
        return np.asarray(ks[0][1], float)
    for (a, x), (b, y) in zip(ks, ks[1:]):
        if t <= b:
            return np.asarray(x, float) + (np.asarray(y, float) - np.asarray(x, float)) * smooth((t - a) / (b - a))
    return np.asarray(ks[-1][1], float)


def spring(target, dur, f, z, dt=1 / 240):
    """目標値を遅れて追い、少し行き過ぎて戻る（フォロースルー）"""
    w = math.tau * f; y = np.asarray(target(0), float); v = np.zeros_like(y); out = []
    for i in range(int(dur / dt) + 10):
        out.append(y.copy()); v = v + dt * (w * w * (np.asarray(target(i * dt), float) - y) - 2 * z * w * v); y = y + dt * v
    return lambda t: out[min(len(out) - 1, max(0, int(round(t / dt))))]


def direction(a):
    return np.array([math.sin(RAD(a)), -math.cos(RAD(a))])


def rest(**kw):
    P = dict(pos=(0, 0, 0), yaw=0., scale=1., hip=(0, 0, 0), squash=1., lean=(0, 0), pelvis_tw=0., chest_tw=0., head_tw=0.,
             look=(0, 0), eye=1., eye_open=1., happy=0, grin=0., smile=1.,
             arm_l=(.42, 0, .1), arm_r=(.42, 0, .1), foot_l=(.42, 0, 0, 0, .10), foot_r=(-.42, 0, 0, 0, -.10))
    P.update(kw)
    return P


# ---------------------------------------------------------------- 立ったままの演技
class Stand:
    """首振り・受ける・喜ぶ。head=[(秒, 度)]、recv=ボールに触れる秒"""
    def __init__(self, dur, head=((0, 0),), recv=None, yaw=0., blinks=(), scale=1., pos=(0, 0), arms=None, smile=((0, 1),),
                 look=None, lean=((0, (0, -.08)),), squash=((0, 1),), hop=None, happy=None, eye=((0, 1),), bounce=1., lid=((0, 1),)):
        self.__dict__.update(locals())
        hd = lambda t: keys(t, head)
        self.H = spring(hd, dur, 5.0, .6)
        self.C = spring(lambda t: .34 * hd(t), dur, 3.4, .6)
        self.B = spring(lambda t: .10 * hd(t), dur, 3.0, .7)
        self.L = spring(lambda t: keys(t, lean) + np.array([.10, .10]) * abs(hd(t)) / 125 * np.array([np.sign(hd(t)), 1]), dur, 3.4, .5)
        if recv is not None:
            squash = list(squash) + [(recv - .25, .975), (recv, .96), (recv + .22, .93), (recv + .42, 1.0)]
            squash = [k for k in squash if k[0] >= 0]
        if hop is not None:
            squash = list(squash) + [(hop - .2, 1), (hop - .06, .90), (hop + .08, 1.07), (hop + .22, 1.03), (hop + .36, .92), (hop + .55, 1)]
        self.S = spring(lambda t: keys(t, squash), dur, 7, .5)

        def arm(t):
            v = abs(hd(t + .06) - hd(t - .06)) / .12 / 400             # 首を速く回すと腕が開く
            o = .42 + .38 * min(1, v)
            a = np.array([o, o, .08, .08])
            if recv is not None:
                a += np.array([.36, .36, .2, -.25]) * smooth((t - recv + .5) / .3) * (1 - smooth((t - recv - .1) / .3))
            if hop is not None:
                a = keys(t, [(hop - .25, a), (hop - .06, (.36, .36, -.35, -.35)), (hop + .1, (1.05, 1.05, .35, .35)), (hop + .4, (.6, .6, .1, .1)),
                             (hop + .8, (.42, .42, .06, .06))]) if t > hop - .25 else a
            if arms is not None:
                a = keys(t, arms)
            return a
        self.A = spring(arm, dur, 2.9, .5)

    def __call__(self, t):
        h = float(self.H(t)); hd = lambda q: float(keys(q, self.head))
        P = rest(yaw=RAD(self.yaw), scale=self.scale)
        moving = min(1, abs(hd(t + .05) - hd(t - .05)) / 12)
        bob = self.bounce * (1 - moving) * abs(math.sin(math.pi * t * 2.3)) * (1 if self.recv is None or t < self.recv - .3 else 0)
        air = .34 * max(0, 1 - ((t - self.hop - .14) / .17) ** 2) if self.hop is not None else 0
        P["pos"] = (*self.pos, air)
        P["head_tw"], P["chest_tw"], P["pelvis_tw"] = RAD(h), RAD(float(self.C(t))), RAD(float(self.B(t)))
        P["squash"] = float(self.S(t)) + .016 * bob
        P["hip"] = (0, 0, (P["squash"] - 1) * 1.1 + .03 * bob)
        P["lean"] = tuple(self.L(t))
        a = self.A(t)
        P["arm_l"], P["arm_r"] = (a[0] + .04 * bob, a[2], .12), (a[1] + .04 * bob, a[3], .12)
        turn = .32 * float(self.B(t)) / 12.5
        lift = moving * .09
        P["foot_l"] = (.42, .06 * turn, lift if h < 0 else 0, 0, .10 + turn * (.6 if h > 0 else 1))
        P["foot_r"] = (-.42, 0, lift if h > 0 else 0, 0, -.10 + turn * (1 if h > 0 else .6))
        if self.recv is not None:
            d = t - self.recv
            q = keys(d, [(-.40, (0, 0, 0, 0)), (-.22, (-.01, -.22, .22, .10)), (-.08, (-.01, -.42, .10, .34)), (-.02, (-.01, -.42, .10, .34)),
                         (.20, (0, -.09, .03, .12)), (.36, (0, 0, 0, 0))])
            fr = P["foot_r"]; P["foot_r"] = (fr[0] + q[0], fr[1] + q[1], fr[2] + q[2], fr[3] + q[3], fr[4] + .06 * (q[1] < -.05))
            P["hip"] = (.11 * smooth((d + .45) / .25) * (1 - smooth((d - .25) / .25)), 0, P["hip"][2])
        if air > 0:
            for f in ("foot_l", "foot_r"):
                q = P[f]; P[f] = (*q[:3], -.9 * air, q[4])
        lead = np.clip((hd(t + .14) - h) / 60, -1, 1)                    # 目線は頭より先に動く
        P["look"] = (.17 * lead + (0 if self.look is None else float(keys(t, self.look)[0])), (-.02 if self.look is None else float(keys(t, self.look)[1])))
        P["eye_open"] = min([float(keys(t, self.lid))] + [abs(t - b) / .07 for b in self.blinks])
        P["eye"] = float(keys(t, self.eye)); P["smile"] = float(keys(t, self.smile))
        if self.happy is not None:
            P["happy"] = int(t >= self.happy)
            P["grin"] = float(keys(t, [(self.happy - .02, 0), (self.happy + .1, .8), (self.happy + .3, 1), (self.happy + 1.2, .85)]))
        return P


# ---------------------------------------------------------------- 走る演技
class Run:
    """通過点 [(秒, x, y)] をなめらかに走る。歩幅は進んだ距離に合わせ、足をすべらせない"""
    def __init__(self, path, dur, scale=1., smile=0., amp=.30, face=None, head=((0, 0),), arms=None, blinks=(), kick=None):
        self.__dict__.update(locals())
        p = np.array(path, float); T = p[:, 0]
        fx, fy = PchipInterpolator(T, p[:, 1]), PchipInterpolator(T, p[:, 2])
        self.dt = 1 / 120; t = np.arange(0, dur + .2, self.dt); q = np.clip(t, T[0], T[-1])
        xy = np.stack([fx(q), fy(q)], -1)
        k = np.ones(13) / 13
        xy = np.stack([np.convolve(np.pad(xy[:, i], 6, "edge"), k, "valid") for i in (0, 1)], -1)
        v = np.gradient(xy, self.dt, axis=0); sp = np.linalg.norm(v, axis=1)
        self.xy, self.sp, self.s = xy, sp, np.cumsum(sp) * self.dt
        yaw = np.arctan2(v[:, 0], -v[:, 1])
        good = np.where(sp > .4)[0]                                # 止まっている間の向きは、前後の動きから補う
        yaw = np.interp(np.arange(len(t)), good, np.unwrap(yaw[good]))
        if face is not None:                                       # (秒, 度): 止まったあとの向き
            w = np.array([smooth((u - face[0]) / .4) for u in t]); yaw = yaw * (1 - w) + RAD(face[1]) * w
        self.yaw = np.stack([np.convolve(np.pad(yaw, 12, "edge"), np.ones(25) / 25, "valid")], -1)[:, 0]

    def __call__(self, t):
        i = min(len(self.sp) - 1, max(0, int(round(t / self.dt))))
        go = smooth(self.sp[i] / 1.6); fast = smooth(self.sp[i] / 6)
        amp = self.amp * go * (1 + .45 * fast); ph = self.s[i] * .55 / (2 * self.amp * (1 + .45 * fast) + 1e-6)

        def foot(p):
            p %= 1
            if p < .55:
                return -amp + 2 * amp * p / .55, 0., 0.
            q = (p - .55) / .45
            return amp - 2 * amp * smooth(q), .75 * amp * math.sin(math.pi * q), -.5 * amp * math.sin(math.tau * q)
        P = rest(yaw=float(self.yaw[i]), scale=self.scale, smile=self.smile)
        P["foot_l"], P["foot_r"] = (.40, *foot(ph), .06), (-.40, *foot(ph + .5), -.06)
        if self.kick is not None:                                  # 右足の内側で、左の味方へ出す
            d = t - self.kick; w = smooth((d + .26) / .12) * (1 - smooth((d - .10) / .14))
            q = keys(d, [(-.26, (-.42, .30, .20, -.25, -.3)), (-.12, (-.44, .34, .26, -.3, -.8)), (0, (-.36, -.40, .10, .10, -.85)), (.12, (-.22, -.52, .24, .15, -.7))])
            P["foot_r"] = tuple((1 - w) * np.array(P["foot_r"]) + w * q)
        s = math.sin(math.tau * ph); bob = abs(math.cos(math.tau * ph + .4)) * amp
        idle = (1 - go) * abs(math.sin(math.pi * t * 2.1))
        P["pos"] = (*self.xy[i], 0.)
        P["hip"] = (0, 0, .25 * bob + .03 * idle); P["squash"] = 1 - .03 * go + .16 * bob + .016 * idle
        P["pelvis_tw"], P["chest_tw"] = .35 * amp * s, -.5 * amp * s
        P["head_tw"] = RAD(float(keys(t, self.head)))
        P["lean"] = (.10 * s * go, -.05 - .20 * go - .08 * fast)
        P["arm_l"], P["arm_r"] = (.5, 1.9 * amp * s, .25), (.5, -1.9 * amp * s, .25)
        if self.arms is not None:
            a = keys(t, self.arms); P["arm_r"] = (P["arm_r"][0] + a[0], P["arm_r"][1] + a[1], .1)
        P["eye_open"] = min([1.] + [abs(t - b) / .07 for b in self.blinks])
        return P


# ---------------------------------------------------------------- ボール
FOOT = np.array([-.42, -1.37])


def local(pos, yaw, p):
    """体から見た位置 p を、ピッチの座標へ"""
    c, s = math.cos(yaw), math.sin(yaw)
    return np.array([pos[0] + p[0] * c - p[1] * s, pos[1] + p[0] * s + p[1] * c])


def dribble(run, t, ahead=1.42, side=-.2):
    """走る人の前を、歩幅に合わせて少しずつ転がるボール"""
    P = run(t); k = abs(math.sin(math.tau * .5 * (run.s[min(len(run.s) - 1, int(t / run.dt))] * .55 / .6)))
    return local(P["pos"], P["yaw"], (side, -(ahead + .2 * k)))


def azimuth(a, b):
    return math.atan2(b[0] - a[0], -(b[1] - a[1]))


class Gaze:
    """target(t) を少し遅れて目で追う。体に対する首の角度と、目線の方位"""
    def __init__(self, run, target, dur, lim=112, lag=.10, soft=.16):
        self.dt = 1 / 60; T = np.arange(0, dur, self.dt); az, yaw = [], []
        for t in T:
            P = run(t); az.append(azimuth(P["pos"], target(max(0, t - lag)))); yaw.append(P["yaw"])
        az, yaw = np.unwrap(az), np.unwrap(yaw); d = az - yaw; d -= math.tau * round(d[0] / math.tau)
        n = max(1, int(soft / self.dt)) | 1; g = lambda x: np.convolve(np.pad(x, n // 2, "edge"), np.ones(n) / n, "valid")
        self.tw, self.az = g(np.clip(d, -RAD(lim), RAD(lim))), g(az)

    def at(self, t):
        i = min(len(self.tw) - 1, max(0, int(round(t / self.dt)))); return float(self.tw[i]), float(self.az[i])


def cam(pos, to, vfov):
    return dict(pos=np.array(pos, float), to=np.array(to, float), vfov=float(vfov))


def orbit(az, d, h, to, vfov):
    """az=0 で主役の正面から。+で主役の左手側へ回る"""
    q = direction(az)
    return cam((to[0] + q[0] * d, to[1] + q[1] * d, h), to, vfov)


def eye_cam(at, az, pitch, vfov=74, off=.95, z=2.62):
    """選手の目線。頭の中心から off だけ前に出した位置"""
    q = direction(az); p = np.array([*(np.array(at[:2]) + q * off), z]); r = RAD(pitch)
    return cam(p, p + np.array([q[0] * math.cos(r), q[1] * math.cos(r), math.sin(r)]), vfov)


def project(c, p):
    f = c["to"] - c["pos"]; f = f / np.linalg.norm(f)
    r = np.cross(f, [0, 0, 1.]); r /= np.linalg.norm(r); u = np.cross(r, f)
    d = np.asarray(p, float) - c["pos"]; z = d @ f
    k = H / 2 / math.tan(RAD(c["vfov"]) / 2)
    return (W / 2 + k * (d @ r) / max(z, .05), H / 2 - k * (d @ u) / max(z, .05), z)


# ================================================================ コーナーの寸法と、ボールの置き場所
R, LINE = 3.0, .24                                                      # コーナーエリアの半径（線の外側まで）、線の太さ
BR = .33
FAR = R + 9.15 * 3                                                      # 相手が離れる線（アークから9.15m）
pol = lambda r, a: np.array([r * math.cos(RAD(a)), -r * math.sin(RAD(a))])     # a=0 がゴールライン、90 がタッチライン
B_NG = pol(4.1, 70)                                                     # アークの外
B_OK = pol(1.92, 76)                                                    # エリアの中
B_END = B_OK + np.array([.86, 0.])                                      # 短く蹴った後（エリアの中のまま）
JUDGE = [pol(1.75, 40), pol(3.08, 48), pol(4.0, 68)]                    # 中 / 一部がライン / すき間あり
REACH = np.array([1.5, -.3])                                            # +X を向いて蹴る子から見たボールの位置
GOAL = (32., 44.)


def edge_gap(b):
    """アークの外側の縁から、ボールの縁までのすき間。負なら線の上か内側"""
    return float(np.hypot(*b)) - BR - R


def kick(P, t, t0, k=1.):
    """右足で前へ軽く蹴る"""
    d = t - t0; w = smooth((d + .5) / .15) * (1 - smooth((d - .35) / .3))
    q = keys(d, [(-.5, (-.42, 0, 0, 0, 0)), (-.18, (-.40, .42, .30, -.45, 0)), (0, (-.32, -.42, .07, .12, 0)), (.16, (-.30, -.72, .24, .40, 0)), (.4, (-.36, -.2, .05, .1, 0))])
    P["foot_r"] = tuple((1 - w) * np.array(P["foot_r"]) + w * q)
    P["lean"] = (P["lean"][0], P["lean"][1] + float(keys(d, [(-.5, 0), (-.18, .10), (.1, -.14), (.6, 0)])) * k)
    P["hip"] = (.10 * w, 0, P["hip"][2]); P["arm_l"] = (P["arm_l"][0] + .25 * w, .9 * w, .2); P["arm_r"] = (P["arm_r"][0] + .1 * w, -.7 * w, .2)
    return P


deg = lambda a, b: math.degrees(azimuth(a, b))

# ---------------------------------------------------------------- 1-2 冒頭: コーチの目線 → 蹴る子の目線
H_NG = B_NG - REACH
COACH0, REF0 = (-2.0, -13.0), (2.75, 1.35)
_w_hero = Stand(8, pos=tuple(H_NG), yaw=90, blinks=(1.1, 3.6), bounce=.8, head=[(0, 6), (1.4, 6), (1.8, -8), (9, -8)])
_w_coach = Stand(8, pos=COACH0, yaw=deg(COACH0, (1, -3)), scale=1.18, bounce=.3, arms=[(0, (.46, .46, .2, .2)), (.3, (.46, .46, .2, .2)), (.7, (.5, .6, .1, 1.25)), (9, (.5, .6, .1, 1.25))])
_ref_wait = Stand(8, pos=(7.0, 2.2), yaw=60, scale=1.12, bounce=.4, blinks=(2.0,))
BOX = dict(mate=((34.5, -8.5), -84), passer=((39.5, -6.5), -88), opp=((31.6, -4.6), -80), opp2=((36.8, -3.6), -90))      # ゴール前。相手は9.15mより遠い
_box = {k: Stand(9, pos=p, yaw=a, bounce=1.3, blinks=(.9 + i * .35, 2.4), arms=[(0, (.42, .42, .1, .1)), (.4, (.42, .42, .1, .1)), (.7, (.5, 2.3, .1, .1)), (9, (.5, 2.3, .1, .1))] if k == "mate" else None)
        for i, (k, (p, a)) in enumerate(BOX.items())}

# ---------------------------------------------------------------- 3 問題: そのまま蹴ろうとして、止められる
_s_run = Run([(0, H_NG[0] - 3.3, H_NG[1] - 1.1), (.35, H_NG[0] - 3.0, H_NG[1] - 1.0), (1.45, H_NG[0] - .55, H_NG[1] - .1), (1.75, H_NG[0] - .42, H_NG[1] - .05), (4.2, H_NG[0] - .42, H_NG[1] - .05)], 4.4,
             smile=1., amp=.28, blinks=(.6, 2.7, 3.7), face=(1.85, 64))
_s_ref = Stand(4.4, pos=REF0, yaw=deg(REF0, (1.2, -5.2)), scale=1.12, bounce=.3, blinks=(1.0, 3.2), squash=[(0, 1), (1.45, 1), (1.55, .95), (1.75, 1.03), (2.0, 1)],
               arms=[(0, (.42, .42, .1, .1)), (1.45, (.42, .42, .1, .1)), (1.7, (.5, .5, .1, 2.5)), (2.7, (.5, .5, .1, 2.5)), (3.0, (.5, .5, .1, 1.15)), (9, (.5, .5, .1, 1.15))])

# ---------------------------------------------------------------- 4 原則: 転がして、エリアの中へ置き直す
_dir = (B_OK - B_NG) / np.linalg.norm(B_OK - B_NG)
_p0, _p1 = B_NG - 1.55 * _dir, B_OK - 1.62 * _dir
_p_run = Run([(0, *(_p0 - .5 * _dir)), (.3, *(_p0 - .25 * _dir)), (1.55, *_p1), (1.8, *(_p1 + [.12, 0])), (3.0, 3.5, -3.1), (8.4, 3.5, -3.1)], 8.6, amp=.2, smile=1., face=(3.0, -55), blinks=(2.6, 4.9, 7.1))


def _p_ball(t):
    return B_NG + (B_OK - B_NG) * smooth((t - .3) / 1.35)


# ---------------------------------------------------------------- 5 判定: 三つの置き方を真上から
_l_hero = Stand(10.4, pos=(-2.0, -1.5), yaw=62, bounce=.4, lean=[(0, (0, -.3))], look=[(0, (0, -.12))], blinks=(1.0,))
_l_ref = Stand(10.4, pos=(2.6, 2.1), yaw=-8, scale=1.12, bounce=.3, lean=[(0, (0, -.3))], look=[(0, (0, -.12))], blinks=(1.3,))

# ---------------------------------------------------------------- 6 相手との距離
H_OK = B_OK - REACH
_OPP = dict(opp=(33, 20.5, .0), opp2=(45.5, 18.0, .15), opp3=(58, 21.0, .3))      # 角度、はじめの距離、歩き出しの遅れ


def _walk(a, r0, d):
    p, q = pol(r0, a), pol(FAR + 1.5, a)
    return Run([(0, *p), (.5 + d, *(p + (q - p) * .02)), (3.0 + d, *q), (6, *q)], 6.2, amp=.28, face=(3.05 + d, deg(q, (0, 0))), blinks=(1.5 + d, 4.4 + d), smile=.4)


_d_opp = {k: _walk(*v) for k, v in _OPP.items()}
_d_hero = Stand(6, pos=tuple(H_OK), yaw=72, bounce=.6, blinks=(1.8, 4.0))

# ---------------------------------------------------------------- 7 開始: エリアの中で短く動いても始まる
T_KICK = 1.25
_k_hero = Stand(6.2, pos=tuple(H_OK), yaw=90, bounce=.5, blinks=(.6, 2.6), head=[(0, -14), (1.7, -14), (2.3, -34), (9, -34)], look=[(0, (0, -.12)), (1.6, (0, -.12)), (2.2, (0, 0)), (9, (0, 0))], happy=3.9)


def _k_ball(t):
    u = min(1, max(0, (t - T_KICK) / 1.1)); return B_OK + (B_END - B_OK) * (1 - (1 - u) ** 2)


# ---------------------------------------------------------------- 8 まとめ
_h_hero = Stand(9.6, pos=(-1.6, -1.5), yaw=22, head=[(0, 0), (4.6, 0), (5.0, 26), (6.6, 26), (7.0, 4), (9.6, 4)], blinks=(1.0, 3.0, 5.6), hop=7.0, happy=6.85, look=[(0, (0, .02))])
_h_coach = Stand(9.6, pos=(2.45, 1.1), yaw=-12, scale=1.2, bounce=.35, head=[(0, 0), (.4, -16), (9, -16)], blinks=(2.1, 4.4, 7.4), happy=7.2, look=[(0, (-.04, -.08))],
                 arms=[(0, (.42, .42, .1, .1)), (4.6, (.42, .42, .1, .1)), (4.95, (.5, .6, .1, 1.2)), (6.4, (.5, .6, .1, 1.2)), (6.8, (.42, .42, .1, .1)), (9.6, (.42, .42, .1, .1))])
_h_par = Stand(9.6, pos=(-4.3, .7), yaw=30, scale=1.2, bounce=.35, head=[(0, 0), (.4, 14), (9, 14)], blinks=(1.6, 3.4, 6.0), happy=7.3, look=[(0, (.05, -.08))])


def frame(f):
    """1コマ分の状態"""
    n, t = locate(f)
    s = dict(shot=n, t=t, actors={}, ball=None, balls=(), area=0.)
    A = s["actors"]
    if n == "watch":
        A["hero"], A["coach"], A["ref"] = _w_hero(t), _w_coach(t), _ref_wait(t); s["ball"] = B_NG
        k = smooth(t / 4.75); s["cam"] = cam((-7.4 + .3 * k, -20.2 + .7 * k, 9.6 - .2 * k), (1.75, -2.2, .4), 44)
    elif n == "eye":
        for k, v in _box.items(): A[k] = v(t)
        s["ball"] = B_NG; q = smooth(t / 2.95)
        s["cam"] = cam((H_NG[0] + .9, H_NG[1], 2.7), (30, -5.6 + .4 * math.sin(t * 1.3), 2.5), 38 - 2.5 * q)
    elif n == "stop":
        A["hero"], A["ref"] = _s_run(t), _s_ref(t); s["ball"] = B_NG; P = A["hero"]
        k = smooth((t - 1.72) / .2); P["smile"], P["eye"] = 1 - 1.7 * k, 1 + .3 * k * (1 - .7 * smooth((t - 2.5) / .4))
        P["head_tw"] = RAD(float(keys(t, [(1.75, 0), (2.05, 34), (2.9, 34), (3.2, -6)]))); P["look"] = (0, -.12 * smooth((t - 2.95) / .3)); P["lean"] = (P["lean"][0], P["lean"][1] + .22 * k * (1 - smooth((t - 2.2) / .5)))
        q = smooth(t / 4.1); s["cam"] = cam((11.9 - .7 * q, -15.6 + .7 * q, 5.8), (1.3, -1.75, 1.7), 43)
    elif n == "place":
        A["hero"] = _p_run(t); s["ball"] = _p_ball(t); A["hero"]["happy"] = 0
        A["hero"]["look"] = (0, -.1 * (1 - smooth((t - 3.0) / .3)))
        q = smooth(t / 8.2); s["cam"] = cam((-8.2 + .5 * q, -8.6 + .3 * q, 9.4 - .3 * q), (1.5, -2.3, .35), 45); s["area"] = smooth((t - .75) / .5) * (.86 + .14 * math.sin(t * 4))
    elif n == "look":
        A["hero"], A["ref"] = _l_hero(t), _l_ref(t); s["ball"] = JUDGE[0]; s["balls"] = JUDGE[1:]; s["area"] = .55
        k = smooth((t - .5) / 1.9); q = smooth((t - 2.4) / 7.6)
        a = RAD(38 + 48 * k); d = 15.5 - 1.2 * k - .5 * q; to = np.array([1.3 + .62 * k, -1.4 - .5 * k - .2 * q, .9 * (1 - k)])
        s["cam"] = cam((to[0] + 3.2 * (1 - k), to[1] - d * math.cos(a), to[2] + d * math.sin(a)), to, 38 - 7 * k)
    elif n == "dist":
        A["hero"] = _d_hero(t); s["ball"] = B_OK
        for k, v in _d_opp.items(): A[k] = v(t)
        q = smooth(t / 5.7); s["cam"] = cam((-8.6 + .4 * q, 6.4 - .3 * q, 12.6 + .5 * q), (12.2, -12.7, -.9), 54)
    elif n == "start":
        A["hero"] = kick(_k_hero(t), t, T_KICK); s["ball"] = _k_ball(t); s["area"] = .75 * smooth((t - 3.1) / .4)
        q = smooth(t / 5.9); s["cam"] = cam((6.6 - .3 * q, -10.6 + .3 * q, 6.0), (.35, -1.8, .75), 42)
    else:
        A["hero"], A["parent"], A["coach"] = _h_hero(t), _h_par(t), _h_coach(t); s["ball"] = np.array([.85, -2.05]); s["area"] = .7 * smooth((t - 2.0) / .5)
        k = smooth(t / 9.2); s["cam"] = cam((4.6 - .6 * k, -19.6 + .9 * k, 6.6), (-.75, -.4, 2.5), 45)
    return s


def thumb():
    """サムネイル: アークの外に置いたボール、驚く主役、手を上げる審判"""
    h = Stand(1, bounce=0, smile=[(0, -.7)], eye=[(0, 1.25)], arms=[(0, (.95, .95, .25, .25))], look=[(0, (.0, -.10))], lean=[(0, (0, .08))])(.9); h["pos"], h["yaw"], h["head_tw"] = (.1, -2.6, 0), RAD(26), RAD(8)
    r = Stand(1, bounce=0, scale=1.12, arms=[(0, (.5, .5, .1, 2.5))])(.9); r["pos"], r["yaw"], r["head_tw"] = (3.0, 1.1, 0), RAD(-4), RAD(-10)
    return dict(shot="thumb", t=0, actors=dict(hero=h, ref=r), ball=np.array([2.2, -4.1]), balls=(), area=.8, cam=cam((4.7, -15.6, 6.2), (1.45, -1.9, 2.95), 38))


def roll_angle(f):
    """ボールの回転（場面の始めから進んだ距離ぶん）と進む向き"""
    if f < 0:
        return .5, np.array([0, 1.])
    n, _ = locate(f); f0 = int(math.ceil(START[n] * FPS - 1e-3)); a, d = 0., np.array([0, 1.])
    p = None
    for g in range(f0, f + 1):
        q = frame_ball(g)
        if p is not None and np.linalg.norm(q - p) > 1e-4:
            a += np.linalg.norm(q - p) / BR; d = (q - p) / np.linalg.norm(q - p)
        p = q
    return a, d


def frame_ball(g):
    n, t = locate(g)
    return dict(place=_p_ball, start=_k_ball).get(n, lambda t: np.zeros(2))(t)
