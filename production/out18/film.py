"""18本目の演技・カメラ・時間割。描画ソフトに依存しない純粋な計算だけを置く。

座標: 主役は原点で -Y（パスの出し手）を向く。主役の左手 = +X。方位 a(度) は正面0、左回り+。
"""
import math
import numpy as np
from scipy.interpolate import PchipInterpolator

FPS, W, H = 30, 1080, 1920
RAD = math.radians
smooth = lambda x: float(np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1)))

# ---------------------------------------------------------------- 時間割: (名前, 長さ, [(台詞, 開始)])
SHOTS = [
    ("fail", 3.2, [("n1", .15)]),
    ("dark", 5.7, [("n2", .15), ("n3", 2.9)]),
    ("turn", 2.8, [("n4", .1)]),
    ("scan", 4.2, [("n5a", .15), ("n5b", 1.75), ("n5c", 2.75)]),
    ("time", 6.2, [("n6", .1), ("n7", 2.8)]),
    ("go", 3.1, [("n8", .1)]),
    ("drill", 7.0, [("n9", .1), ("n10", 1.95), ("s1", 5.95)]),
    ("coach", 3.9, [("n11", .1)]),
    ("home", 7.3, [("n12", .1), ("p1", 2.7), ("s2", 4.95)]),
]
STEP = dict(fail=0, dark=1, turn=2, scan=2, time=3, go=3, drill=4, coach=4, home=5)
STEPS = ["問題", "原因", "原則", "手順", "練習", "まとめ"]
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
    def __init__(self, path, dur, scale=1., smile=0., amp=.30, face=None, head=((0, 0),), arms=None, blinks=()):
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


def rolling(t, recv, v, slow=.0):
    """右足の正面へ転がり、足元で止まる"""
    if t < recv:
        d = recv - t
        return np.array([FOOT[0], FOOT[1] - (v * d + slow * d * d)])
    d = t - recv
    return np.array([FOOT[0] + .03 * smooth(d / .5), FOOT[1] + .42 * (1 - math.exp(-(d / .17) ** 1.5)) - .05 * smooth((d - .3) / .5)])


def cam(pos, to, vfov):
    return dict(pos=np.array(pos, float), to=np.array(to, float), vfov=float(vfov))


def orbit(az, d, h, to, vfov):
    """az=0 で主役の正面から。+で主役の左手側へ回る"""
    q = direction(az)
    return cam((to[0] + q[0] * d, to[1] + q[1] * d, h), to, vfov)


def eye_cam(az, pitch, vfov=74, off=.95, z=2.62):
    """選手の目線。頭の中心から off だけ前に出した位置"""
    q = direction(az); p = np.array([*(q * off), z]); r = RAD(pitch)
    return cam(p, p + np.array([q[0] * math.cos(r), q[1] * math.cos(r), math.sin(r)]), vfov)


def project(c, p):
    f = c["to"] - c["pos"]; f = f / np.linalg.norm(f)
    r = np.cross(f, [0, 0, 1.]); r /= np.linalg.norm(r); u = np.cross(r, f)
    d = np.asarray(p, float) - c["pos"]; z = d @ f
    k = H / 2 / math.tan(RAD(c["vfov"]) / 2)
    return (W / 2 + k * (d @ r) / max(z, .05), H / 2 - k * (d @ u) / max(z, .05), z)


# ================================================================ 各場面
OPP, MATE, SPACE = np.array([4.3, 3.7]), np.array([-9.0, 2.6]), np.array([-6.0, -.1])
PASSER = (-.1, -12.6)

# 1 問題: 気づかず受けて取られる
_f_hero = Stand(4, head=[(0, 0), (1.75, 0), (1.95, 20), (2.3, -34), (3.2, -48)], recv=1.45, blinks=(.6, 2.75), smile=[(0, 1), (1.65, 1), (1.85, -.9)],
                eye=[(1.7, 1), (1.85, 1.35), (2.5, 1.05)], lean=[(0, (0, -.08)), (1.7, (0, -.2)), (1.95, (-.05, .24)), (2.4, (0, .02)), (3.2, (0, -.14))],
                squash=[(0, 1)], look=[(0, (0, -.08)), (1.7, (0, -.1)), (2, (0, 0))])
_f_opp = Run([(0, 5.0, 7.0), (.8, 3.2, 3.2), (1.45, 1.9, .1), (1.9, .95, -1.75), (2.4, -1.5, -2.9), (3.2, -5.6, -4.6)], 3.4, amp=.34)
_f_pass = Stand(4, pos=PASSER, yaw=180)


def _f_ball(t):
    if t < 1.86:
        return rolling(t, 1.45, 4.2)
    a = rolling(1.86, 1.45, 4.2); i = _f_opp(t); y = i["yaw"]; p = np.array(i["pos"][:2]) + 1.5 * np.array([math.sin(y), -math.cos(y)])
    return a + (p - a) * smooth((t - 1.86) / .35)


# 2 原因: 同じ場面を選手の目で。ボールしか見えていない
D_RECV = 4.75
_d_opp = Run([(0, 7.6, 9.6), (2.5, 5.0, 5.2), (4.0, 3.2, 1.4), (4.75, 2.2, -1.0), (5.15, .95, -2.3), (5.75, -1.6, -3.6)], 6, amp=.34)
_d_pass = Stand(6, pos=PASSER, yaw=180, head=[(0, 0)])


def _d_ball(t):
    if t < 4.98:
        return rolling(t, D_RECV, 1.6, .07)
    a = rolling(4.98, D_RECV, 1.6, .07); i = _d_opp(t); y = i["yaw"]; p = np.array(i["pos"][:2]) + 1.4 * np.array([math.sin(y), -math.cos(y)])
    return a + (p - a) * smooth((t - 4.98) / .3)


# 3 原則: 首を振る（外から）
_t_hero = Stand(3, head=[(0, 0), (.55, 0), (.75, -14), (.82, -14), (1.12, 112), (1.5, 118), (1.62, 118), (1.95, -100), (2.35, -108), (2.8, -108)],
                blinks=(.95, 1.78), smile=[(0, .8), (.9, .2)], eye=[(.9, 1), (1.2, 1.18)])
_t_opp = Run([(0, 7.4, 8.4), (2.8, 5.2, 5.0)], 3)

# 3 原則: 首を振る（選手の目線）
SCAN = [(0, 0), (.12, 0), (.55, 128), (1.42, 131), (1.95, -106), (2.45, -107), (2.95, -96), (4.2, -95)]
_s_opp = Run([(0, 6.0, 5.4), (1.6, OPP[0], OPP[1])], 5, blinks=(.9,))
_s_mate = Stand(5, pos=MATE, yaw=math.degrees(math.atan2(-MATE[0], MATE[1])), blinks=(2.0,),
                arms=[(0, (.5, .5, .1, .1)), (1.7, (.5, .5, .1, .1)), (2.0, (.5, .35, .1, 2.45)), (5, (.5, .35, .1, 2.45))])

# 4 手順: 転がっている間に見る（上から）
E_PASS, E_RECV = .75, 5.75
E_HEAD = [(0, 0), (1.55, 0), (1.7, -10), (2.05, 118), (2.95, 120), (3.4, -108), (4.25, -108), (4.7, 0), (6.2, 0)]
_e_hero = Stand(7, head=E_HEAD, recv=E_RECV, blinks=(1.9, 3.2, 4.5))
_e_opp = Run([(0, 6.0, 9.0), (3, 4.9, 5.6), (6.2, 3.4, 3.0)], 7)
_e_mate = Stand(7, pos=(-4.7, 5.6), yaw=math.degrees(math.atan2(4.7, 5.6)), blinks=(3.,))
_e_pass = Stand(7, pos=(-.02, -10.9), yaw=180, squash=[(0, 1), (.45, .95), (.75, 1.03), (1.1, 1)], recv=None)


def _e_ball(t):
    y0 = -9.55
    if t < E_PASS:
        return np.array([FOOT[0], y0])
    if t < E_RECV:
        u = (t - E_PASS) / (E_RECV - E_PASS)
        return np.array([FOOT[0], y0 + (FOOT[1] - y0) * (1.12 * u - .12 * u * u)])
    return rolling(t, E_RECV, 1.4)


# 4 手順の結果: 空いている方へ運ぶ
_g_hero_a = Stand(1.2, head=[(0, 0), (.25, 0), (.6, -45)], recv=.3, blinks=(.1,))
_g_run = Run([(0, 0, 0), (.62, 0, 0), (1.1, -.9, -.25), (1.8, -3.2, -.2), (2.5, -5.6, .3), (3.1, -7.4, .9)], 3.4, smile=1.)
_g_opp = Run([(0, 3.6, 3.6), (.7, 2.4, 2.0), (1.3, 1.5, 1.1), (2.0, .2, 1.3), (3.1, -2.2, 1.6)], 3.4)
_g_mate = Stand(4, pos=(-10.6, 5.6), yaw=55, arms=[(0, (.5, .35, .1, 2.45))])


def _g_hero(t):
    if t < .62:
        return _g_hero_a(t)
    P = _g_run(t); k = smooth((t - .62) / .45)                            # 正面(0度)から進行方向へ回り込む
    y = P["yaw"]; P["yaw"] = y * k
    P["head_tw"] = RAD(-45) * (1 - k); P["chest_tw"] += RAD(-15) * (1 - k)
    P["happy"] = 0
    return P


def _g_ball(t):
    if t < .62:
        return rolling(t, .3, 3.2)
    a = rolling(.62, .3, 3.2); P = _g_run(t); y = P["yaw"]; q = np.array([math.sin(y), -math.cos(y)])
    touch = .22 * abs(math.sin(math.tau * .5 * (_g_run.s[int(t / _g_run.dt)] * .55 / .6)))
    p = np.array(P["pos"][:2]) + q * (1.42 + touch)
    return a + (p - a) * smooth((t - .62) / .5)


# 5 練習: 色呼びドリル
COACH = (2.5, 5.0)
_c_yaw = math.degrees(math.atan2(-COACH[0], COACH[1]))
R_RECV = 6.55
_r_hero = Stand(8, head=[(0, 0), (4.15, 0), (4.3, -14), (4.62, 126), (5.35, 128), (5.7, 0), (8, 0)], recv=R_RECV, blinks=(1.2, 3.1, 4.45, 5.55),
                eye=[(4.5, 1), (4.7, 1.2), (5.4, 1.15), (5.7, 1)], happy=6.85, smile=[(0, 1)])
_up = (.25, .62, .1, 2.6)
_r_coach = Stand(8, pos=COACH, yaw=_c_yaw, scale=1.18, bounce=.4, blinks=(1.8, 5.0),
                 arms=[(0, (.42, .42, .1, .15)), (2.75, (.42, .42, .1, .15)), (3.15, _up), (8, _up)])
_r_ball = lambda t: rolling(t, R_RECV, 3.0, .35)

# 5 コーチの視点（コーチの肩ごし）
K_RECV = 3.55
K_YAW, K_COACH = -19., (2.75, 5.0)                                  # パスが斜めから来る。ボールが主役の体に隠れないように
_k_rot = lambda p: np.array([p[0] * math.cos(RAD(K_YAW)) - p[1] * math.sin(RAD(K_YAW)), p[0] * math.sin(RAD(K_YAW)) + p[1] * math.cos(RAD(K_YAW))])
_k_hero = Stand(5, yaw=K_YAW, head=[(0, 0), (1.35, 0), (1.5, -12), (1.85, 128), (2.75, 130), (3.1, 0), (5, 0)], recv=K_RECV, blinks=(.7, 1.65, 2.95), eye=[(1.7, 1), (1.9, 1.2), (3, 1)])
_k_coach = Stand(5, pos=K_COACH, yaw=_c_yaw, scale=1.18, bounce=.3, arms=[(0, (.46, .46, .2, .2)), (5, (.46, .46, .2, .2))], head=[(0, 0), (.3, 6), (5, 6)])
_k_ball = lambda t: _k_rot(rolling(t, K_RECV, 2.7, .0))
_k_pass = Stand(5, pos=tuple(_k_rot((-.1, -12.6))), yaw=180 + K_YAW)

# 6 まとめ: 保護者の声かけ
_h_hero = Stand(8, pos=(-1.35, 0), yaw=38, head=[(0, 0), (.3, 18), (3.2, 18), (3.6, 4), (4.2, 20), (8, 20)], blinks=(1.0, 3.0, 4.3), hop=5.05, happy=4.95,
                look=[(0, (.03, .05)), (3.2, (.03, .05)), (3.6, (-.08, .10)), (4.3, (.03, .05))])
_h_par = Stand(8, pos=(1.45, .55), yaw=-40, scale=1.2, bounce=.35, head=[(0, 0), (.4, -14), (8, -14)], blinks=(1.6, 3.6, 6.0),
               lean=[(0, (0, -.08)), (2.5, (0, -.08)), (2.9, (-.03, -.30)), (4.7, (-.03, -.26)), (5.2, (0, -.1))],
               happy=5.35, look=[(0, (-.05, -.08))])


def frame(f):
    """1コマ分の状態"""
    n, t = locate(f)
    s = dict(shot=n, t=t, actors={}, ball=None, cone=None, space=0., card=None, eye=None)
    A = s["actors"]
    if n == "fail":
        A["hero"], A["opp"], A["passer"] = _f_hero(t), _f_opp(t), _f_pass(t)
        s["ball"] = _f_ball(t)
        k = smooth(t / 3.2)
        s["cam"] = orbit(-17 + 3 * k, 14.2 - .8 * k, 5.6, (.35 - .5 * smooth((t - 1.9) / 1.1), .2, 1.55), 37)
    elif n == "dark":
        A["opp"], A["passer"], A["hero"] = _d_opp(t), _d_pass(t), rest()
        s["ball"] = _d_ball(t); b = s["ball"]
        seen = _d_ball(min(t, 5.0)); d = np.hypot(*(seen - np.array([0, -.95])))
        s["eye"] = 0.
        s["cam"] = eye_cam(float(keys(t, [(4.9, -math.degrees(math.atan2(.42, 1.0)) * .35), (5.4, -8)])), float(np.interp(d, [.5, 2, 5, 12], [-60, -40, -21, -12])))
    elif n == "turn":
        A["hero"], A["opp"] = _t_hero(t), _t_opp(t)
        s["ball"] = rolling(t, 4.2, 2.6)
        s["cone"] = smooth(t / .3) * .9
        k = smooth(t / 2.8)
        s["cam"] = orbit(20 - 5 * k, 12.6 - .6 * k, 5.4, (.1, -.1, 1.75), 38)
    elif n == "scan":
        az = float(keys(t, SCAN)); s["eye"] = az
        A["opp"], A["mate"], A["passer"], A["hero"] = _s_opp(t), _s_mate(t), _d_pass(t), rest()
        s["ball"] = rolling(t, 5.2, 1.75)
        s["space"] = smooth((t - 2.75) / .35)
        s["cam"] = eye_cam(az, float(keys(t, [(0, -14), (.5, -9), (1.9, -8), (2.5, -8), (2.95, -15), (4.2, -15)])))
    elif n == "time":
        A["hero"], A["opp"], A["mate"], A["passer"] = _e_hero(t), _e_opp(t), _e_mate(t), _e_pass(t)
        s["ball"] = _e_ball(t)
        s["cone"] = .9
        s["space"], s["space_at"], s["space_r"] = smooth((t - 3.4) / .4), (-4.1, .9), .72
        k = smooth(t / 6.2)
        s["cam"] = cam((0, -20.0 + .8 * k, 19.0 - .6 * k), (0, 1.0 + .3 * k, 0), 52)
    elif n == "go":
        A["hero"], A["opp"], A["mate"] = _g_hero(t), _g_opp(t), _g_mate(t)
        s["ball"] = _g_ball(t)
        s["space"] = 1 - .4 * smooth((t - 2) / .8)
        x = float(keys(t, [(.2, -.5), (3.3, -6.9)]))
        s["cam"] = cam((x + 1.2, -15.0, 6.6), (x, .3, 1.35), 40)
    elif n == "drill":
        A["hero"], A["coach"] = _r_hero(t), _r_coach(t)
        s["ball"] = _r_ball(t)
        s["card"] = smooth((t - 2.75) / .3)
        k = smooth(t / 7)
        s["cam"] = orbit(8 - 2 * k, 15.4 - .9 * k, 5.4, (1.15, .6, 1.95), 37)
    elif n == "coach":
        A["hero"], A["coach"], A["passer"] = _k_hero(t), _k_coach(t), _k_pass(t)
        s["ball"] = _k_ball(t); s["cone"] = .8
        k = smooth(t / 3.9)
        s["cam"] = cam((.9, 14.6 - .5 * k, 6.0), (.0, 0, 2.35), 37)
    else:
        A["hero"], A["parent"] = _h_hero(t), _h_par(t)
        s["ball"] = np.array([-.35, -1.75])
        k = smooth(t / 7.3)
        s["cam"] = orbit(4 - 6 * k, 13.4 - .9 * k, 4.6, (.05, 0, 2.75), 40)
    return s


def thumb():
    """サムネイル: 気づいていない主役と、すぐ後ろの相手"""
    h = Stand(1, look=[(0, (-.03, -.10))], bounce=0, lean=[(0, (.0, -.10))], arms=[(0, (.62, .62, .15, .15))])(.9)
    h["pos"], h["yaw"], h["head_tw"] = (-.75, 0, 0), RAD(8), RAD(4)
    h["foot_r"] = (-.43, -.20, .10, .26, -.06)
    o = Run([(0, 6, 9), (1, 1.5, 3.0), (2, -.4, -1)], 2, amp=.34)(1.0)
    o["yaw"] = RAD(-14); o["smile"] = -.5; o["eye"] = 1.15
    return dict(shot="thumb", t=0, actors=dict(hero=h, opp=o), ball=np.array([-1.0, -1.75]), cone=None, space=0., card=None, eye=None,
                cam=orbit(6, 11.6, 3.9, (.12, .2, 2.35), 41))


def roll_angle(f):
    if f < 0:
        return .5, np.array([0, 1.])
    """ボールの回転（場面の始めから進んだ距離ぶん）と進む向き"""
    n, _ = locate(f); f0 = int(math.ceil(START[n] * FPS - 1e-3)); a, d = 0., np.array([0, 1.])
    p = None
    for g in range(f0, f + 1):
        q = frame_ball(g)
        if p is not None and np.linalg.norm(q - p) > 1e-4:
            a += np.linalg.norm(q - p) / .33; d = (q - p) / np.linalg.norm(q - p)
        p = q
    return a, d


_cache = {}


def frame_ball(f):
    if f not in _cache:
        _cache[f] = np.asarray(frame(f)["ball"], float)
    return _cache[f]


if __name__ == "__main__":
    print("total", TOTAL, N)
    for n, d, l in SHOTS:
        print(n, START[n], int(round(START[n] * FPS)), l)
