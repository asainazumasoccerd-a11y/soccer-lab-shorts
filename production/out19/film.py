"""19本目「ワンツー」の演技・カメラ・時間割。描画ソフトに依存しない純粋な計算だけを置く。

座標: ゴールは +Y。主役は +Y へ攻める。方位 a(度) は -Y が0、+X が90、+Y が180。
ワンツーの一連の動きは 1 つだけ作り（PLAY）、場面ごとにカメラと再生の速さを変えて使い回す。
"""
import math
import numpy as np
from scipy.interpolate import PchipInterpolator

FPS, W, H = 30, 1080, 1920
RAD = math.radians
smooth = lambda x: float(np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1)))

# ---------------------------------------------------------------- 時間割: (名前, 長さ, [(台詞, 開始)])
SHOTS = [
    ("watch", 7.3, [("c0", .15), ("n0", 3.1)]),
    ("fail", 3.2, [("n1", .15)]),
    ("dark", 6.9, [("n2", .15), ("n3", 3.65)]),
    ("back", 3.1, [("n4", .15)]),
    ("blind", 5.1, [("n5", .1)]),
    ("step", 4.9, [("n6", .3), ("n7", 2.05)]),
    ("go", 3.0, [("n8", .1)]),
    ("d1", 4.6, [("n9", .1)]),
    ("d2", 4.2, [("n10", .1), ("c1", 2.35)]),
    ("coach", 3.2, [("n11", .1)]),
    ("home", 8.2, [("n12", .1), ("p1", 4.0), ("s1", 6.05)]),
]
STEP = dict(watch=-1, fail=0, dark=1, back=2, blind=2, step=3, go=3, d1=4, d2=4, coach=4, home=5)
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


# ================================================================ ワンツーの一連の動き（PLAY）。どの場面もこれを使う
T_PASS, T_WALL, T_GET = 1.2, 1.97, 2.72                                 # 出す・壁に当たる・受ける
MATE, MATE_YAW = np.array([-5.4, 4.6]), 94.
SPACE = np.array([1.3, 8.9])
p_hero = Run([(0, 0, -3.4), (1.2, 0, 0), (1.45, .7, .8), (1.95, 2.5, 3.6), (2.72, 1.6, 8.4), (3.3, .9, 11.2), (4.2, .4, 14.2)], 4.4, smile=.8, kick=T_PASS, blinks=(.5, 2.9))
p_opp = Run([(0, .3, 9.4), (1.2, 0, 4.5), (1.9, -.6, 3.8), (2.4, -1.0, 3.9), (3.0, -.9, 5.3), (4.2, -.6, 9.6)], 4.4, amp=.32, blinks=(.8, 2.2))
_touch = local(MATE, RAD(MATE_YAW), FOOT)


def p_ball(t):
    if t < T_PASS:
        return dribble(p_hero, t)
    if t < T_WALL:
        a = dribble(p_hero, T_PASS); u = (t - T_PASS) / (T_WALL - T_PASS); return a + (_touch - a) * (1.12 * u - .12 * u * u)
    if t < T_GET:
        b = dribble(p_hero, T_GET); u = (t - T_WALL) / (T_GET - T_WALL); return _touch + (b - _touch) * (1.12 * u - .12 * u * u)
    return dribble(p_hero, t)


p_mate = Stand(4.6, pos=tuple(MATE), yaw=MATE_YAW, recv=T_WALL, head=[(0, -44), (1.7, -40), (2.0, 8), (2.4, 34), (4.4, 50)], blinks=(1.0, 3.1), smile=[(0, 1)])
_ahead = lambda t: np.array(p_hero(t)["pos"][:2]) + np.array([0, 6.])
p_look = Gaze(p_hero, lambda t: np.array(p_opp(t)["pos"][:2]) if t < .75 else MATE if t < 1.32 else SPACE + [0, 3] if t < 1.75 else p_ball(t) if t < 2.8 else _ahead(t), 4.4, lim=95)
o_look = Gaze(p_opp, p_ball, 4.4)
_m_look = Gaze(p_opp, p_ball, 4.4, lag=.03, soft=.14)                    # 相手の目線カメラ用。少しゆっくり追う


def play(tau, opp=True):
    A = dict(hero=p_hero(tau), mate=p_mate(tau))
    A["hero"]["head_tw"] = p_look.at(tau)[0]; A["hero"]["happy"] = 0
    if opp:
        A["opp"] = p_opp(tau); A["opp"]["head_tw"] = o_look.at(tau)[0]
        A["opp"]["eye"] = 1 + .2 * smooth((tau - 2.2) / .3); A["opp"]["smile"] = -.7 * smooth((tau - 2.2) / .3)
    return A, p_ball(tau)


def clock(n, t):
    """場面の秒 → PLAY の秒（ゆっくり見せる）"""
    k = dict(blind=[(0, .8), (1.0, 1.2), (3.6, 2.1), (4.3, 2.62), (5.1, 3.3)], step=[(0, .5), (1.2, 1.2), (2.1, 1.45), (4.5, 2.42), (4.9, 2.52)],
             go=[(0, 2.3), (.95, 2.72), (3.0, 4.0)], d1=[(0, .1), (1.9, 1.2), (4.1, 2.72), (4.6, 3.1)], d2=[(0, .05), (2.35, 1.2), (4.2, 2.75)],
             coach=[(0, .75), (1.1, 1.2), (2.6, 1.72), (3.2, 2.05)])[n]
    return float(PchipInterpolator(*zip(*k))(min(t, k[-1][0])))


# ================================================================ 各場面
# 0 冒頭: ピッチ脇のコーチから見た全体。人の並びは「原因」と同じで、味方は相手の奥で空いている
TOUCH, T_HIDE = 10.6, 4.9                                               # タッチライン（この場面だけ描く）、子どもの見える範囲に切り替わる秒
_w_hero = Run([(0, 0, -6.6), (3.3, 0, -3.9), (7.3, 0, -2.7)], 7.6, blinks=(1.3, 4.4), smile=.8)
_w_opp = Run([(0, .1, 12.0), (3.3, .1, 6.6), (7.3, 0, 4.6)], 7.6, amp=.30, blinks=(2.2, 5.2))
_w_mate = Stand(7.6, pos=(.75, 14.5), yaw=0, blinks=(1.6, 5.), smile=[(0, 1), (5.0, 1), (5.4, -.3)],
                arms=[(0, (.42, .42, .1, .1)), (1.5, (.42, .42, .1, .1)), (1.8, (.5, 2.3, .1, .1)), (4.7, (.5, 2.3, .1, .1)), (5.1, (.42, .42, .1, .1)), (9, (.42, .42, .1, .1))])
_w_coach = Stand(7.6, pos=(11.7, -15.9), yaw=math.degrees(azimuth((11.7, -15.9), (0, 5))), scale=1.18, bounce=.3, arms=[(0, (.46, .46, .2, .2))],
                 head=[(0, 10), (1.2, 10), (1.8, -8), (3.6, -8), (4.8, 14), (7.6, 14)])
_w_ball = lambda t: dribble(_w_hero, t)

# 1 問題: 一人で向かっていき、取られる
_f_hero = Run([(0, 0, -5.4), (1.0, 0, -2.0), (1.6, 0, -.35), (1.95, .05, .05), (3.2, .25, .35)], 3.4, blinks=(.6, 2.75))
_f_opp = Run([(0, .2, 8.0), (1.0, .1, 4.4), (1.65, .05, 2.75), (1.9, -.3, 2.6), (2.4, -2.0, 3.4), (3.2, -5.4, 6.2)], 3.4, amp=.34)


def _f_ball(t):
    if t < 1.72:
        return dribble(_f_hero, t)
    a = dribble(_f_hero, 1.72); u = smooth((t - 1.72) / .45)
    return a + (dribble(_f_opp, t, 1.35) - a) * u + np.array([-.55, -.75]) * math.sin(math.pi * u)      # 相手の足をよけて回り込む


# 2 原因: 同じ場面を選手の目で。相手しか見えていない
D_MATE = (.75, 14.5)
_d_hero = Run([(0, 0, -5.0), (3.4, 0, -2.4), (6.9, 0, -.5)], 7.2)
_d_opp = Run([(0, .3, 12.0), (3.3, .1, 6.6), (6.9, 0, 4.1)], 7.2, blinks=(1.4, 4.4), amp=.26)
_d_mate = Stand(7.2, pos=D_MATE, yaw=0, blinks=(2., 5.))
_d_ball = lambda t: dribble(_d_hero, t, 2.75)                                # 目線の画面に入るよう、少し前に置く

# 3 原則: 寄せてくるほど、背中が空く
B_SPACE = np.array([.3, 8.6])
_b_hero = Run([(0, 0, -3.6), (3.1, 0, -.6)], 3.4, blinks=(1.2,))
_b_opp = Run([(0, .2, 9.6), (2.2, 0, 4.4), (3.1, 0, 3.7)], 3.4, amp=.32, blinks=(1.6,))
_b_ball = lambda t: dribble(_b_hero, t)

# 5 練習
CONE = (-.4, 3.9)
MARKS = [CONE, (-1.7, -2.2), (1.7, -2.2), (-5.9, 6.7), (-5.9, 2.5)]       # 相手役・出発点・壁役の立つ場所
COACH = (4.3, -3.4)
_up = lambda a: [(0, (.42, .42, .1, .15)), (a, (.42, .42, .1, .15)), (a + .3, (.5, .9, .1, 1.5)), (9, (.5, .9, .1, 1.5))]
_c_yaw = math.degrees(azimuth(COACH, (0, 2)))
_r_coach = Stand(5, pos=COACH, yaw=_c_yaw, scale=1.18, bounce=.4, blinks=(1.8,), arms=_up(2.25))
_k_coach = Stand(5, pos=COACH, yaw=_c_yaw, scale=1.18, bounce=.3, arms=[(0, (.46, .46, .2, .2))])

# 6 まとめ: 声かけ
_h_hero = Stand(9, pos=(-.35, -.9), yaw=16, head=[(0, 0), (.3, -22), (1.8, -22), (2.2, 24), (9, 24)], blinks=(1.0, 3.0, 5.2), hop=6.2, happy=6.05,
                look=[(0, (0, .06)), (9, (0, .06))])
_h_par = Stand(9, pos=(2.15, .9), yaw=-32, scale=1.2, bounce=.35, head=[(0, 0), (.4, -14), (9, -14)], blinks=(1.6, 3.4, 6.0),
               lean=[(0, (0, -.08)), (3.8, (0, -.08)), (4.2, (-.03, -.28)), (5.8, (-.03, -.24)), (6.3, (0, -.1))], happy=6.4, look=[(0, (-.05, -.08))])
_h_coach = Stand(9, pos=(-2.75, 1.1), yaw=34, scale=1.2, bounce=.35, head=[(0, 0), (.4, 12), (9, 12)], blinks=(2.1, 4.4, 7.0), look=[(0, (.05, -.08))], happy=6.6)


def frame(f):
    """1コマ分の状態"""
    n, t = locate(f)
    s = dict(shot=n, t=t, tau=None, actors={}, ball=None, cone=None, fan="hero", space=0., space_at=SPACE, marks=(), eye=None)
    A = s["actors"]
    if n in ("blind", "step", "go", "d1", "d2", "coach"):
        tau = s["tau"] = clock(n, t); q, s["ball"] = play(tau, n != "d1"); A.update(q)
    if n == "watch":
        A["hero"], A["opp"], A["mate"], A["coach"] = _w_hero(t), _w_opp(t), _w_mate(t), _w_coach(t); s["ball"] = _w_ball(t)
        s["wedge"], s["touch"] = smooth((t - T_HIDE) / .5), True
        k = smooth(t / 7.3); s["cam"] = cam((14.25 - .4 * k, -27 + .8 * k, 9.2 - .2 * k), (2.3, -.1, 0), 46.5)
    elif n == "fail":
        A["hero"], A["opp"] = _f_hero(t), _f_opp(t); s["ball"] = _f_ball(t); P = A["hero"]
        k = smooth((t - 1.72) / .2); P["smile"], P["eye"] = 1 - 1.9 * k, 1 + .3 * k * (1 - .7 * smooth((t - 2.3) / .4))
        P["head_tw"] = RAD(42) * smooth((t - 1.95) / .5); P["lean"] = (P["lean"][0], P["lean"][1] + .22 * k * (1 - smooth((t - 2.1) / .5)))
        A["opp"]["head_tw"] = 0.
        y = float(keys(t, [(0, -2.0), (1.7, .7), (3.2, 1.5)])); x = -.7 * smooth((t - 1.9) / 1.2)
        s["cam"] = orbit(134, 18.5 - 1.6 * smooth(t / 2.2), 6.6, (x, y, 1.9), 43)
    elif n == "dark":
        A["hero"], A["opp"], A["mate"] = _d_hero(t), _d_opp(t), _d_mate(t); s["ball"] = _d_ball(t); s["eye"] = 180.
        s["cam"] = eye_cam(A["hero"]["pos"], 180 + .8 * math.sin(t * 1.7), float(keys(t, [(0, -14), (3.4, -13), (6.9, -11)])), 84)
    elif n == "back":
        A["hero"], A["opp"] = _b_hero(t), _b_opp(t); s["ball"] = _b_ball(t)
        s["space"], s["space_at"] = smooth((t - 1.25) / .5), B_SPACE
        k = smooth(t / 3.1); s["cam"] = orbit(25 - 4 * k, 20.5, 12.0, (.3, 3.3, .4), 46)
    elif n == "blind":
        az = s["eye"] = math.degrees(_m_look.at(tau)[1])
        s["cam"] = eye_cam(A["opp"]["pos"], az, float(keys(t, [(0, -18), (1.0, -22), (1.5, -33), (2.2, -31), (2.9, -21), (3.4, -20), (4.2, -12)])), 84)
        s["space"] = smooth((t - 2.6) / .4)
    elif n == "step":
        k = smooth(t / 4.9); s["cam"] = cam((-1.0, -14.6 + .8 * k, 18.0 - .5 * k), (-1.2, 4.6 + .3 * k, 0), 50)
        s["space"] = smooth((t - 2.6) / .35); s["cone"], s["fan"] = .95 * smooth((t - 1.4) / .4), "opp"
    elif n == "go":
        h = A["hero"]["pos"]; s["space"] = 1 - smooth((t - 1.0) / .6)
        s["cam"] = cam((h[0] * .5 + 4.6, h[1] + 12.6 - 1.4 * smooth(t / 3), 5.4), (h[0] * .7 - .4, h[1] - .3, 1.7), 40)
    elif n in ("d1", "d2"):
        k = smooth(t / 4.6); s["marks"] = MARKS if n == "d1" else MARKS[1:]
        if n == "d2": A["coach"] = _r_coach(t)
        s["cam"] = orbit(154 - 4 * k, 21.5, 11.0, (-1.1, 3.2, .9), 46) if n == "d1" else orbit(19 - 3 * k, 22, 11.5, (-.5, 2.6, .8), 46)
    elif n == "coach":
        A["coach"] = _k_coach(t); s["marks"] = MARKS[1:]; k = smooth(t / 3.2)
        s["cam"] = cam((3.9, -13.6 + .4 * k, 6.6), (1.1, 1.2, 1.9), 41); s["space"] = .8 * smooth((t - 1.2) / .4)
    else:
        A["hero"], A["parent"], A["coach"] = _h_hero(t), _h_par(t), _h_coach(t); s["ball"] = np.array([.75, -2.4])
        k = smooth(t / 8.2); s["cam"] = orbit(3 - 5 * k, 19.6 - .9 * k, 5.4, (-.25, 0, 2.7), 40)
    return s


def thumb():
    """サムネイル: 抜け出す主役、ボールを出した先を見たままの相手"""
    h = Run([(0, 0, 9), (1, -.5, 0), (2, -1, -9)], 2, amp=.30, smile=1.)(1.03); h["pos"], h["yaw"], h["head_tw"] = (-1.05, -.6, 0), RAD(8), RAD(6)
    o = Stand(1, bounce=0, arms=[(0, (.62, .62, .15, .15))], smile=[(0, -.6)])(.9); o["pos"], o["yaw"], o["head_tw"], o["eye"] = (.45, 5.2, 0), RAD(30), RAD(22), 1.1
    m = Stand(1, bounce=0, look=[(0, (-.05, -.06))])(.9); m["pos"], m["yaw"], m["head_tw"] = (2.35, 1.3, 0), RAD(-30), RAD(-14)
    return dict(shot="thumb", t=0, tau=None, actors=dict(hero=h, opp=o, mate=m), ball=np.array([-1.0, -2.45]), cone=None, fan="hero", space=0., space_at=SPACE, marks=(), eye=None,
                cam=orbit(5, 13.4, 4.4, (.35, .2, 2.75), 41))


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
