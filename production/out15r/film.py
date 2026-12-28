"""15本目リメイク「ペナルティーキック、キーパーはどこまで出られる？」: 演技・カメラ・時間割。描画ソフトに依存しない純粋な計算だけを置く。

座標: ゴールの中心が原点。ゴールラインは X 軸（y=0）、ピッチは y<0。キーパーは -Y（方位0）を向く。
方位 a(度) は -Y が0、+X が90、+Y が180。縮尺は 1m = 2.2（ゴール幅7.32m = 16.1、高さ2.44m = 5.37、マークまで11m = 24.2）。ボールだけ見やすく大きめ。
"""
import math
import numpy as np
from scipy.interpolate import PchipInterpolator

FPS, W, H = 30, 1080, 1920
RAD = math.radians
smooth = lambda x: float(np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1)))

# ---------------------------------------------------------------- 時間割: (名前, 長さ, [(台詞, 開始)])
SHOTS = [
    ("watch", 6.15, [("c0", .35), ("n0", 3.05)]),          # n0 は次の場面へ続けて話す
    ("eye", 2.6, []),
    ("kick", 2.0, [("n1", .75)]),
    ("save", 4.5, [("n1b", .4), ("r1", 1.5), ("g1", 2.75)]),
    ("rule", 8.4, [("n2", .2), ("n3", 3.1)]),
    ("judge", 12.1, [("n4", .5), ("n5", 3.45), ("n6", 6.3), ("n7", 8.35)]),
    ("after", 6.9, [("n8", .3), ("n9", 4.0)]),
    ("home", 8.7, [("n10", .2), ("c1", 4.5), ("g2", 6.6)]),
]
STEP = dict(watch=-1, eye=-1, kick=0, save=0, rule=1, judge=2, after=3, home=4)
STEPS = ["問題", "原則", "判定", "蹴った後", "まとめ"]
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


def azimuth(a, b):
    return math.atan2(b[0] - a[0], -(b[1] - a[1]))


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


# ================================================================ ゴール前の寸法
M = 2.2
LINE, BR = .24, .33                                                     # 線の太さ、ボールの半径
GW, GH = 7.32 * M / 2, 2.44 * M                                         # ゴールの半分の幅、高さ
MARK = np.array([0., -11 * M])
HEEL, TOE = .31, -.65                                                   # 足首から見た、かかととつま先の先端（mascot.py の靴の寸法）
FLY = .75                                                               # 蹴ってから届くまでの秒
HOLD = np.array([0, -1.19, 1.44])                                       # 両手で止めたボールの位置（キーパーから見て）
deg = lambda a, b: math.degrees(azimuth(a, b))


class Keeper:
    """両足の置き場所を先に決め、体はその間に遅れてついていく。足は地面に固定され、すべらない。
    足の動き = [(始め, 終わり, y, 浮かせる高さ, つま先, 途中の持ち上げ)]。y は足首のピッチ座標"""
    READY = (.95, .95, .45, .45)
    CATCH = (-.18, -.18, 1.92, 1.92)

    def __init__(self, dur, l0, r0, left=(), right=(), x=0., scale=1., arms=((0, READY),), smile=((0, .4),), eye=((0, 1),), look=((0, (0, 0)),),
                 head=((0, 0),), lean=((0, (0, -.14)),), squash=((0, .97),), blinks=(), bounce=1., happy=None, hop=None, off=((0, 0),)):
        self.__dict__.update(locals())
        self.B = spring(lambda t: (self.foot(t, "l")[0] + self.foot(t, "r")[0]) / 2 * .98 + float(keys(t, off)), dur, 3.6, .8)
        self.A = spring(lambda t: keys(t, arms), dur, 3.6, .55)
        self.L = spring(lambda t: keys(t, lean), dur, 3.0, .55)
        if hop is not None: squash = list(squash) + [(hop - .2, 1), (hop - .06, .90), (hop + .08, 1.07), (hop + .22, 1.03), (hop + .36, .92), (hop + .55, 1)]
        self.S = spring(lambda t: keys(t, squash), dur, 7, .5)
        self.H = spring(lambda t: keys(t, head), dur, 5, .6)

    def foot(self, t, side):
        """(y, z, つま先上げ)"""
        q = np.array([self.l0 if side == "l" else self.r0, 0., 0.])
        for a, b, y, z, p, h in (self.left if side == "l" else self.right):
            if t >= b: q = np.array([y, z, p]); continue
            if t > a:
                u = (t - a) / (b - a); e = smooth(u); q = q + (np.array([y, z, p]) - q) * e
                q[1] += h * math.sin(math.pi * u); q[2] += -.5 * h * math.sin(math.tau * u)
            break
        return q

    def y(self, t): return float(self.B(t))

    def __call__(self, t):
        P = rest(scale=self.scale); by = self.y(t); a = self.A(t); b = self.bounce * abs(math.sin(math.pi * t * 2.2))
        air = .34 * max(0, 1 - ((t - self.hop - .14) / .17) ** 2) if self.hop is not None else 0
        bend = lambda v: .15 - .89 * min(1, max(0, (v - .45) / 1.47))      # 前へ伸ばすほど、腕を下へ丸めてボールを抱える
        P["pos"] = (self.x, by, air)
        for s, k in ((1, "l"), (-1, "r")):
            y, z, p = self.foot(t, k); P["foot_" + k] = (s * .46, (y - by) / self.scale, z, p - .9 * air, s * .08)
        P["squash"] = float(self.S(t)) + .02 * b; P["hip"] = (0, 0, (P["squash"] - 1) * 1.1 + .03 * b)
        P["arm_l"], P["arm_r"] = (a[0] + .06 * b, a[2], bend(a[2])), (a[1] + .06 * b, a[3], bend(a[3]))
        P["lean"] = tuple(self.L(t)); P["head_tw"] = RAD(float(self.H(t))); P["chest_tw"] = .3 * P["head_tw"]
        P["look"] = tuple(keys(t, self.look)); P["smile"], P["eye"] = float(keys(t, self.smile)), float(keys(t, self.eye))
        P["eye_open"] = min([1.] + [abs(t - q) / .07 for q in self.blinks])
        if self.happy is not None:
            P["happy"] = int(t >= self.happy); P["grin"] = float(keys(t, [(self.happy - .02, 0), (self.happy + .1, .8), (self.happy + .3, 1), (self.happy + 1.2, .85)]))
        return P

    def feet(self, t):
        """画面の印と検査に使う、両足の (x, かかとy, つま先y, 高さ)"""
        return {k: (self.x + s * .46 * self.scale, q[0] + HEEL * self.scale, q[0] + TOE * self.scale, q[1]) for s, k in ((1, "l"), (-1, "r")) for q in [self.foot(t, k)]}


def kick(P, t, t0, k=1.):
    """右足で前へ蹴る"""
    d = t - t0; w = smooth((d + .5) / .15) * (1 - smooth((d - .35) / .3))
    q = keys(d, [(-.5, (-.42, 0, 0, 0, 0)), (-.18, (-.40, .55, .42, -.6, 0)), (0, (-.32, -.42, .07, .12, 0)), (.14, (-.30, -.86, .42, .55, 0)), (.4, (-.36, -.2, .05, .1, 0))])
    P["foot_r"] = tuple((1 - w) * np.array(P["foot_r"]) + w * q)
    P["lean"] = (P["lean"][0], P["lean"][1] + float(keys(d, [(-.5, 0), (-.18, .12), (.1, -.16), (.6, 0)])) * k)
    P["hip"] = (.10 * w, 0, P["hip"][2]); P["arm_l"] = (P["arm_l"][0] + .25 * w, .9 * w, .2); P["arm_r"] = (P["arm_r"][0] + .1 * w, -.7 * w, .2)
    return P


SPOT = MARK - np.array([.3, 1.5])                                       # 蹴る子の立ち位置
BACK = SPOT + np.array([-1.5, -4.2])


def kicker(tk, dur):
    r = Run([(0, *BACK), (tk - 1.35, *(BACK + [.04, .1])), (tk - .3, *SPOT), (dur, *(SPOT + [0, .05]))], dur + .3, amp=.32, smile=.6, face=(tk - .5, 180))
    return lambda t: kick(r(t), t, tk)


def flight(t, tk, end):
    u = min(1., max(0., (t - tk) / FLY)); q = np.array([*MARK, BR]); e = np.asarray(end, float)
    p = q + (e - q) * u; p[2] += 1.5 * u * (1 - u)
    return p


def shot(t, tk, kp):
    """蹴られて、キーパーの両手に収まるまで"""
    tc = tk + FLY; hold = lambda u: np.array([kp.x, kp.y(u), 0]) + HOLD * kp.scale
    return flight(t, tk, hold(tc)) if t < tc else hold(t)


# ---------------------------------------------------------------- 1-2 冒頭: 横から見るコーチ → キーパーの目線
_step = lambda a, y1, y2: dict(left=[(a, a + .24, y1, 0, 0, .32)], right=[(a + .2, a + .46, y2, 0, 0, .32)])
_w_kp = Keeper(6.6, .02, .05, **_step(.45, -1.75, -2.0), blinks=(2.6, 4.7))
COACH0 = (-9.2, -6.15)
_w_coach = Stand(7, pos=COACH0, yaw=deg(COACH0, (0, -1.2)), scale=1.18, bounce=.3, arms=[(0, (.46, .46, .2, .2)), (.3, (.46, .46, .2, .2)), (.7, (.6, .5, 1.25, .1)), (2.7, (.6, .5, 1.25, .1)), (3.1, (.46, .46, .2, .2))])
_e_kick = Run([(0, *BACK), (.7, *BACK + [.02, .05]), (2.6, *(BACK + (SPOT - BACK) * .55))], 3., amp=.3, smile=.6)

# ---------------------------------------------------------------- 3 問題: 蹴られる前に出て、止める
TK = 1.5
_k_kp = Keeper(2.4, .02, .05, **_step(.72, -1.75, -2.0))
_k_hero = kicker(TK, 2.4)
T1 = -.4                                                                # 次の場面で、蹴った時刻
_s_kp = Keeper(5, -1.75, -2.0, left=[(.05, .3, -2.35, 0, 0, .25)], arms=[(0, Keeper.READY), (.02, Keeper.READY), (.3, Keeper.CATCH), (9, Keeper.CATCH)],
               lean=[(0, (0, -.14)), (.3, (0, -.12)), (.45, (0, .10)), (.95, (0, -.02)), (9, (0, -.02))], bounce=.25,
               smile=[(0, .4), (.4, .4), (.7, 1.2), (1.5, 1.2), (1.75, -.7), (9, -.7)], eye=[(0, 1), (1.5, 1), (1.7, 1.3), (2.2, 1.12), (9, 1.12)],
               head=[(0, 0), (1.55, 0), (1.85, 42), (4.0, 42)], squash=[(0, .97), (.3, .97), (.42, .92), (.7, 1.0)], blinks=(1.2, 3.3))
REF = (3.5, -3.4)
_s_ref = Stand(5, pos=REF, yaw=-22, scale=1.12, bounce=.3, blinks=(1.0, 3.2), squash=[(0, 1), (1.25, 1), (1.35, .95), (1.55, 1.03), (1.8, 1)], head=[(0, -30), (9, -30)],
               arms=[(0, (.42, .42, .1, .1)), (1.25, (.42, .42, .1, .1)), (1.5, (.5, .5, .1, 2.5)), (2.7, (.5, .5, .1, 2.5)), (3.0, (.5, .5, .1, 1.15)), (9, (.5, .5, .1, 1.15))])

# ---------------------------------------------------------------- 4 原則: ラインへ戻る
_r_kp = Keeper(8.8, -1.75, -2.0, left=[(.75, 1.05, -.6, 0, 0, .25), (1.4, 1.7, .02, 0, 0, .22)], right=[(.45, .75, -1.0, 0, 0, .25), (1.08, 1.38, .05, 0, 0, .25)],
               arms=[(0, (.42, .42, .1, .1)), (2.0, (.42, .42, .1, .1)), (2.5, Keeper.READY)], look=[(0, (0, -.13)), (2.4, (0, -.13)), (2.7, (0, 0))],
               lean=[(0, (0, -.3)), (2.4, (0, -.3)), (2.8, (0, -.14))], bounce=.6, blinks=(2.55, 4.6, 6.9), smile=[(0, 0), (2.4, 0), (2.8, 1)])

# ---------------------------------------------------------------- 5 判定: 蹴る瞬間の足を、横から
CASE = [0., 3.15, 6.0, 8.0]                                              # 触れている / 真上 / 後方 / 両足とも前
_j_kp = Keeper(12.5, -1.45, .06, left=[(3.15, 3.45, -1.15, 0, 0, .2), (6.0, 6.35, .95, 0, 0, .3), (8.0, 8.3, -1.35, 0, 0, .35)],
               right=[(3.15, 3.5, .02, .46, -.12, 0), (6.1, 6.45, 1.0, 0, 0, .1), (8.2, 8.5, -1.85, 0, 0, .35)], bounce=.35, blinks=(1.5, 4.6, 7.2, 10.6),
               smile=[(0, 1), (8.4, 1), (8.8, -.5)])

# ---------------------------------------------------------------- 6 蹴った後は前へ
TA = 2.75
_a_kp = Keeper(7.3, -1.1, .06, x=-.2, right=[(TA + .05, TA + .25, -2.3, 0, 0, .3), (TA + .42, TA + .62, -4.7, 0, 0, .3)], left=[(TA + .22, TA + .45, -3.6, 0, 0, .3), (TA + .62, TA + .82, -5.1, 0, 0, .2)],
               arms=[(0, Keeper.READY), (TA + .3, Keeper.READY), (TA + .66, Keeper.CATCH), (9, Keeper.CATCH)], lean=[(0, (0, -.14)), (TA, (0, -.16)), (TA + .3, (0, -.32)), (TA + .8, (0, .08)), (TA + 1.3, (0, -.03))],
               blinks=(1.2, 5.2), smile=[(0, .6), (TA + .8, .6), (TA + 1.0, 1.2)], happy=TA + 1.5, squash=[(0, .97), (TA + .7, .97), (TA + .82, .91), (TA + 1.1, 1.)])

# ---------------------------------------------------------------- 7 まとめ
_h_kp = Stand(9.2, pos=(-1.3, -4.6), yaw=16, head=[(0, 0), (4.4, 0), (4.8, 30), (6.3, 30), (6.7, 0), (9.6, 0)], blinks=(1.0, 3.0, 5.6), hop=6.8, happy=6.6, look=[(0, (0, .02))])
_h_coach = Stand(9.2, pos=(2.35, -2.3), yaw=-12, scale=1.2, bounce=.35, head=[(0, 0), (.4, -14), (9, -14)], blinks=(2.1, 4.1, 7.4), happy=6.9, look=[(0, (-.04, -.08))],
                 arms=[(0, (.42, .42, .1, .1)), (4.4, (.42, .42, .1, .1)), (4.75, (.5, .6, .1, 1.2)), (6.2, (.5, .6, .1, 1.2)), (6.6, (.42, .42, .1, .1))])
_h_par = Stand(9.2, pos=(-4.3, -2.4), yaw=30, scale=1.2, bounce=.35, head=[(0, 0), (.4, 14), (9, 14)], blinks=(1.6, 3.4, 6.0), happy=6.95, look=[(0, (.05, -.08))])
KP = dict(watch=_w_kp, kick=_k_kp, save=_s_kp, rule=_r_kp, judge=_j_kp, after=_a_kp)


def ball(n, t):
    if n == "kick": return shot(t, TK, _k_kp) if t < TK + .5 else flight(t, TK, (_s_kp.x, -3.3, 1.3))
    if n == "save": return shot(t, T1, _s_kp)
    if n == "after": return shot(t, TA, _a_kp)
    if n == "home": return np.array([.75, -5.6, BR])
    return np.array([*MARK, BR])


def frame(f):
    """1コマ分の状態。line=ゴールラインの光、wall=ラインの真上の光"""
    n, t = locate(f)
    s = dict(shot=n, t=t, actors={}, ball=ball(n, t), line=0., wall=0., feet=KP[n].feet(t) if n in KP else None)
    A = s["actors"]; q = smooth(t / DUR[n])
    if n in KP: A["gk"] = KP[n](t)
    if n == "watch":
        A["coach"] = _w_coach(t); s["line"] = .8 * smooth((t - .9) / .3)
        s["cam"] = cam((-15.4 + .4 * q, -6.9 + .1 * q, 7.4 - .2 * q), (0, -1.75, 1.75), 37 - q)
    elif n == "eye":
        A["hero"] = _e_kick(t); s["cam"] = cam((.3, -2.6, 2.75), (-.65, -24, 1.3), 28 - 2.5 * q)
    elif n == "kick":
        A["hero"] = _k_hero(t); s["line"] = .55; s["cam"] = cam((3.6 - .2 * q, -46 + .8 * q, 11.5), (-.15, -13, 2.0), 28 - q)
    elif n == "save":
        A["ref"] = _s_ref(t); s["line"] = .55; s["cam"] = cam((-3.2 + .3 * q, -21 + .8 * q, 6.4), (1.45, -2.0, 1.9), 38)
    elif n == "rule":
        s["line"] = smooth((t - 1.2) / .4) * (.88 + .12 * math.sin(t * 4)); s["cam"] = cam((-8.2 + .5 * q, -9.6 + .3 * q, 7.0 - .2 * q), (.2, -.7, .75), 37)
    elif n == "judge":
        s["line"] = .9; s["wall"] = smooth((t - 3.4) / .3) * (1 - smooth((t - 5.8) / .3))
        s["cam"] = cam((-9.6 + .3 * q, -4.1, 4.5), (0, -.72, .45), 49)
    elif n == "after":
        k = smooth((t - TA - .1) / .8); s["line"] = .8
        s["cam"] = cam((-8.6, -12.6 - 1.8 * k, 6.2), (-.75 + .15 * k, -.75 - 2.75 * k, .95), 40)
    else:
        A["gk"], A["parent"], A["coach"] = _h_kp(t), _h_par(t), _h_coach(t); s["line"] = .5
        s["cam"] = cam((4.6 - .6 * q, -22.8 + .9 * q, 6.6), (-.75, -3.4, 2.5), 45)
    return s


def thumb():
    """サムネイル: 両足とも前に出て止めたキーパーと、手を上げる審判"""
    k = Keeper(1, -2.6, -3.1, arms=[(0, Keeper.CATCH)], smile=[(0, -.8)], eye=[(0, 1.3)], bounce=0, lean=[(0, (0, .04))], squash=[(0, 1)], x=-.4)
    P = k(.5); P["head_tw"] = RAD(-6)
    r = Stand(1, bounce=0, scale=1.12, arms=[(0, (.5, .5, 2.5, .1))])(.9); r["pos"], r["yaw"], r["head_tw"] = (2.75, .5, 0), RAD(-14), RAD(-10)
    return dict(shot="thumb", t=0, actors=dict(gk=P, ref=r), ball=np.array([k.x, k.y(.5), 0]) + HOLD, feet=k.feet(.5), line=1., wall=0., cam=cam((-5.4, -14.6, 5.6), (.55, -1.7, 2.75), 38))


def roll_angle(f):
    """ボールの回転（場面の始めから進んだ距離ぶん）と進む向き"""
    a, d = .5, np.array([0, 1.])
    if f < 0: return a, d
    n, _ = locate(f); p = None
    for g in range(int(math.ceil(START[n] * FPS - 1e-3)), f + 1):
        t = locate(g)[1]; q = ball(n, t)[:2]; tc = dict(save=T1, after=TA).get(n, 9) + FLY
        if p is not None and t < tc and np.linalg.norm(q - p) > 1e-4: a += .35 * np.linalg.norm(q - p) / BR; d = (q - p) / np.linalg.norm(q - p)
        p = q
    return a, d
