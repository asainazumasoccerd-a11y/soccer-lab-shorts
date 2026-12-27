"""バイザーマスコットの3Dモデル（全形状を数式から生成。外部モデル・画像は不使用）。

卵型の1枚の回転体に、バイザー・ユニフォーム・手足を載せる。骨（アーマチュア）は使わず、
毎フレーム頂点を計算して「ねじる・つぶす・しならせる」ので、関節の折れ目が出ない。
座標: 正面=-Y、本人の左手=+X、上=+Z。全高は約3.3。
"""
import math
import bpy
import numpy as np

TAU = math.tau
COL = dict(visor="#2B3335", body="#EAE5D9", trim="#F4F3EE", glow="#BFFBE2",
           green="#468477", navy="#2C4A78", red="#AA4B40",
           coach="#4A4E52", parent="#B48A4A")
Z0, Z1, RM = .47, 3.28, .83           # 体の下端・上端・最大半径（参照画像の実測比）
VC, VA, VB = 2.57, .99, .50           # バイザー中心高さ・横半幅(rad)・縦半幅


def lin(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return tuple(np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)) + (1.,)


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def radius(z):
    z = np.asarray(z, float)
    up = np.clip((z - 2.1) / (Z1 - 2.1), 0, 1)
    dn = np.clip((1.3 - z) / (1.3 - Z0), 0, 1)
    return RM * (1 - up ** 2.2) ** (1 / 2.2) * (1 - dn ** 2.3) ** (1 / 2.3)


def surf(phi, z, off=0.):
    """卵の表面を法線方向に off だけ浮かせた点"""
    phi, z, off = np.broadcast_arrays(np.asarray(phi, float), z, off)
    e = 1e-3
    zc = np.clip(z, Z0 + 2 * e, Z1 - 2 * e)
    s = np.clip((radius(zc + e) - radius(zc - e)) / (2 * e), -6, 6)
    n = 1 / np.sqrt(1 + s * s)
    r = radius(z) + off * n
    return np.stack([np.sin(phi) * r, -np.cos(phi) * r, z - s * n * off], -1)


def neckline(phi):
    return 2.10 - .24 * ((1 + np.cos(phi)) / 2) ** 2


# ---------------------------------------------------------------- メッシュ補助
def grid_faces(m, n, wrap_n=True, wrap_m=False):
    i, j = np.meshgrid(np.arange(m if wrap_m else m - 1), np.arange(n if wrap_n else n - 1), indexing="ij")
    i2, j2 = (i + 1) % m, (j + 1) % n
    return np.stack([i * n + j, i * n + j2, i2 * n + j2, i2 * n + j], -1).reshape(-1, 4)


def material(name, color, rough=.72, emit=0., attr=False):
    key = f"{name}{color}"
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = .3
    if emit:
        b.inputs["Base Color"].default_value = (0, 0, 0, 1)
        b.inputs["Emission Color"].default_value = lin(color)
        b.inputs["Emission Strength"].default_value = emit
    if attr:                                   # 目の周りのにじみ（頂点ごとの光量）
        a = m.node_tree.nodes.new("ShaderNodeAttribute")
        a.attribute_name = "glow"
        b.inputs["Emission Color"].default_value = lin(COL["glow"])
        m.node_tree.links.new(a.outputs["Fac"], b.inputs["Emission Strength"])
    return m


class Part:
    def __init__(self, name, n, faces, mat):
        me = bpy.data.meshes.new(name)
        me.from_pydata(np.zeros((n, 3)).tolist(), [], np.asarray(faces).tolist())
        me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
        me.materials.append(mat)
        self.ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(self.ob)

    def set(self, co):
        me = self.ob.data
        me.vertices.foreach_set("co", np.asarray(co, np.float32).ravel())
        me.update()

    def attr(self, name, v):
        me = self.ob.data
        a = me.attributes.get(name) or me.attributes.new(name, "FLOAT", "POINT")
        a.data.foreach_set("value", np.asarray(v, np.float32))


def resample(p, step=.012, closed=False):
    p = np.asarray(p, float)
    if closed:
        p = np.vstack([p, p[:1]])
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    s = np.linspace(0, d[-1], max(8, int(d[-1] / step)))
    q = np.stack([np.interp(s, d, p[:, k]) for k in range(2)], -1)
    return (q[:-1] if closed else q), s


def ribbon(p, w, closed=False, thick=.018):
    """2D線 -> 丸い断面の帯。戻り値 (uv(M,9,2), 高さ(M,9))"""
    q, s = resample(p, closed=closed)
    t = np.roll(q, -1, 0) - np.roll(q, 1, 0) if closed else np.gradient(q, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    n = np.stack([-t[:, 1], t[:, 0]], -1)
    k = np.ones(len(q))
    if not closed:
        e = np.minimum(s, s[-1] - s)
        k = np.sqrt(np.clip(1 - (1 - np.clip(e / (w / 2), 0, 1)) ** 2, 0, 1))
    a = np.linspace(-1, 1, 9)
    uv = q[:, None] + n[:, None] * (a[None, :, None] * k[:, None, None] * w / 2)
    h = thick * np.maximum(0, 1 - np.abs(a) ** 4)[None] * np.sqrt(k)[:, None]
    return uv, h


def ribbon_faces(m, closed=False):
    return grid_faces(m, 9, False, closed)


def disc(fn, rings=6, seg=40):
    """fn(角度)->2D輪郭 の塗りつぶし。戻り値 (uv, 中心1→縁0)"""
    a = np.arange(seg) / seg * TAU
    r = np.linspace(0, 1, rings)
    return r[:, None, None] * fn(a)[None], np.repeat(1 - r[:, None], seg, 1)


def polar(a, b, e=2.):
    def f(t):
        c, s = np.cos(t), np.sin(t)
        return np.stack([a * np.sign(c) * np.abs(c) ** (2 / e), b * np.sign(s) * np.abs(s) ** (2 / e)], -1)
    return f


def fillet(p, r, n=8):
    p = [np.asarray(q, float) for q in p]
    out = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        u, v = (a - b) / np.linalg.norm(a - b), (c - b) / np.linalg.norm(c - b)
        s = np.linspace(0, 1, n)[:, None]
        out += list((1 - s) ** 2 * (b + u * r) + s ** 2 * (b + v * r) + 2 * s * (1 - s) * b)
    return np.array(out + [p[-1]])


def digit(ch, w, h):
    if ch == "0":
        return polar(w / 2, h / 2, 3.6)(np.linspace(0, TAU, 80, endpoint=False)), True
    if ch == "7":
        return fillet([(-w / 2, h / 2), (w / 2, h / 2), (-w * .12, -h / 2)], w * .12), False
    if ch == "1":
        return fillet([(-w * .3, h * .3), (w * .1, h / 2), (w * .1, -h / 2)], w * .1), False
    raise ValueError(ch)


# ---------------------------------------------------------------- キャラクター
class Mascot:
    def __init__(self, name, kit="green", number="07"):
        self.parts = []      # (Part, 静止形状, "torso"|"head")
        self.name = name
        body, trim = material("body", COL["body"]), material("trim", COL["trim"])
        shirt = material("shirt", COL[kit], .8)
        glow = material("glow", COL["glow"], emit=1.05)
        shoe = material("shoe", COL[kit], .6)
        self.visor_mat = material("visor", COL["visor"], .5, attr=True)

        phi = np.arange(128) / 128 * TAU
        # 体: 継ぎ目のない1枚の卵
        a = np.linspace(-1, 1, 90)
        z = (Z0 + Z1) / 2 + (Z1 - Z0) / 2 * np.sin(a * math.pi / 2)
        self.add("body", surf(phi[None], z[:, None]), body)
        # ユニフォーム（裾は内側に巻き込む）
        nl = neckline(phi)
        t = np.linspace(0, 1, 50)[:, None]
        z = .84 + (nl[None] - .84) * t
        off = .035 + .012 * np.exp(-((z - .87) / .035) ** 2)
        off = np.where(t < .001, -.02, off)
        p = surf(phi[None], z, off)
        rr = np.hypot(p[..., 0], p[..., 1])                    # 裾は体の丸みに沿わせず箱型に
        want = np.maximum(rr, np.where(t < .001, 0, .855 - .03 * smooth((1.15 - z) / .3)))
        p[..., :2] *= (want / rr)[..., None]
        self.shirt_r = .855
        self.add("shirt", p, shirt)
        # 襟
        b = np.arange(12) / 12 * TAU
        self.add("collar", surf(phi[:, None], nl[:, None] + .045 * np.sin(b)[None], .024 + .026 * np.cos(b)[None]),
                 trim, wrap_m=True)

        # 背番号・胸番号・ボール柄のエンブレム（ブランド風マークは入れない）
        def chest(uv, h, base, cphi, cz):
            return surf(cphi + uv[..., 0] / .87, cz + uv[..., 1], base + h)
        for (cp, cz, hh, ww, th, gap) in [(-.46, 1.26, .27, .13, .047, .2), (math.pi, 1.43, .5, .26, .085, .38)]:
            for k, ch in enumerate(number):
                q, cl = digit(ch, ww, hh)
                uv, h = ribbon(q + np.array([(k - .5) * gap, 0]), th, cl, .014)
                self.add("num", chest(uv, h, .034, cp, cz), trim, faces=ribbon_faces(len(uv), cl))
        ex, ez = .60, 1.60
        uv, _ = disc(polar(.105, .105))
        self.add("crest", chest(uv, 0, .04, ex, ez), trim)
        for k in range(6):
            r0 = 0 if k == 0 else .092
            ang = math.pi / 2 + (k - 1) * TAU / 5

            def pent(t, k=k, r0=r0, ang=ang):
                rot = math.pi / 2 if k == 0 else ang + math.pi
                m = (t - rot + TAU / 10) % (TAU / 5) - TAU / 10
                rad = .038 * math.cos(TAU / 10) / np.cos(np.abs(m) - TAU / 10)
                q = np.stack([rad * np.cos(t), rad * np.sin(t)], -1) + r0 * np.array([math.cos(ang), math.sin(ang)])
                n = np.linalg.norm(q, axis=1, keepdims=True)
                return q * np.minimum(1, .1 / np.maximum(n, 1e-6)) - r0 * np.array([math.cos(ang), math.sin(ang)])
            uv, _ = disc(pent, 4, 40)
            uv = uv + r0 * np.array([math.cos(ang), math.sin(ang)])
            self.add("crestp", chest(uv, 0, .046, ex, ez), shirt)
            if k:
                d = np.array([math.cos(ang), math.sin(ang)])
                uv, h = ribbon([d * .036, d * .065], .011, thick=.002)
                self.add("crestl", chest(uv, h, .044, ex, ez), shirt, faces=ribbon_faces(len(uv)))

        # バイザー（フード一体。縁は丸い枠）
        uv, c = disc(polar(VA, VB, 2.35), 40, 120)
        self.vuv = uv.reshape(-1, 2)
        self.visor = self.add("visor", self.onvisor(uv, -.004 + .02 * (1 - (1 - c) ** 6)), self.visor_mat, "head")
        e = polar(1, 1, 2.35)(np.arange(120) / 120 * TAU)
        tube = .028
        g = self.onvisor(e[:, None] * (np.array([VA, VB]) + np.array([tube / .75, tube]) * np.cos(b)[None, :, None]),
                         tube * np.sin(b)[None])
        self.add("rim", g, body, "head", wrap_m=True)

        # 表情（光る点目2つと小さな口だけ）
        self.eyes = [Part("eye", 6 * 40, grid_faces(6, 40), glow) for _ in range(2)]
        n = len(ribbon(self.arc(.1, .05), .03)[0])
        self.arc_n = n
        self.arcs = [Part("arc", n * 9, ribbon_faces(n), glow) for _ in range(3)]
        self.grin = Part("grin", 6 * 40, grid_faces(6, 40), glow)

        # 手足
        self.limbs = []
        for s in (-1, 1):
            L = dict(s=s)
            L["sleeve"] = Part("sleeve", 26 * 40, grid_faces(26, 40), shirt)
            L["cuff"] = Part("cuff", 40 * 12, grid_faces(40, 12, True, True), trim)
            L["hand"] = Part("hand", 30 * 40, grid_faces(30, 40), body)
            L["leg"] = Part("leg", 20 * 40, grid_faces(20, 40), body)
            L["shoe"] = [(Part("shoe", len(v), f, {"k": shoe, "t": trim}[m]), v) for v, f, m in self.shoe(s)]
            self.limbs.append(L)

    def add(self, name, co, mat, grp="torso", faces=None, wrap_m=False):
        m, n = co.shape[:2]
        co = co.reshape(-1, 3)
        p = Part(f"{self.name}_{name}", m * n, grid_faces(m, n, True, wrap_m) if faces is None else faces, mat)
        self.parts.append((p, co, grp))
        return p

    @staticmethod
    def onvisor(uv, off):
        return surf(uv[..., 0], VC + uv[..., 1], off)

    @staticmethod
    def arc(w, bend):
        x = np.linspace(-1, 1, 24)
        return np.stack([x * w, bend * (x * x - .5)], -1)

    @staticmethod
    def shoe(side):
        """足首原点・つま先-Y の靴。(頂点, 面, 材質) のリスト"""
        cy, hl, hw, H = -.17, .48, .335, .47
        t = np.arange(56) / 56 * TAU

        def outline(k):
            q = polar(hw, hl, 2.35)(t)
            q[:, 0] *= 1 - .10 * (q[:, 1] / hl)               # つま先側を少し広く
            return q * k

        def top(x, y):
            u = np.clip(np.abs(x / hw) ** 2.35 + np.abs((y - cy) / hl) ** 2.35, 0, 1)
            return .06 + (H - .06) * (1 - u) ** (1 / 2.35)
        out = []
        h = np.sin(np.linspace(0, math.pi / 2, 24))
        k = (1 - h ** 2.35) ** (1 / 2.35)
        v = np.stack([np.c_[outline(q) + [0, cy], np.full(56, .06 + (H - .06) * a)] for q, a in zip(k, h)])
        out.append((v.reshape(-1, 3), grid_faces(24, 56), "k"))
        prof = [(0, .0), (.98, .0), (1.03, .025), (1.045, .055), (1.03, .085), (.97, .1), (.9, .1)]
        v = np.stack([np.c_[outline(q) + [0, cy], np.full(56, a)] for q, a in prof])
        out.append((v.reshape(-1, 3), grid_faces(len(prof), 56), "t"))
        a = np.linspace(-math.pi / 2, math.pi / 2, 16)[:, None]
        w = np.arange(56)[None] / 56 * TAU
        v = np.stack(np.broadcast_arrays(.23 * np.cos(a) * np.cos(w), -.215 + .15 * np.cos(a) * np.sin(w),
                                         .455 + .085 * np.sin(a)), -1)
        out.append((v.reshape(-1, 3), grid_faces(16, 56), "k"))   # 甲のふくらみ
        uv, h = ribbon([(-.18, -.47), (.18, -.47)], .05, thick=.02)
        v = np.stack([uv[..., 0], uv[..., 1], top(uv[..., 0], uv[..., 1]) + h + .001], -1)
        out.append((v.reshape(-1, 3), ribbon_faces(len(uv)), "t"))
        uv, h = ribbon([(0., .10), (0., .37)], .07, thick=.012)   # 外側の縦線
        z = uv[..., 1]
        k = (1 - np.clip((z - .06) / (H - .06), 0, 1) ** 2.35) ** (1 / 2.35)
        v = np.stack([side * (hw * k + h + .001), cy + .1 + uv[..., 0], z], -1)
        out.append((v.reshape(-1, 3), ribbon_faces(len(uv)), "t"))
        return out

    # ------------------------------------------------------------ 変形
    def twist(self, z, P):
        return P["pelvis_tw"] + (P["chest_tw"] - P["pelvis_tw"]) * smooth((z - .7) / 1.25)

    def deform(self, p, tw, P):
        """ねじり→つぶし→しなり→接地位置"""
        c, s = np.cos(tw), np.sin(tw)
        x, y, z = p[:, 0] * c - p[:, 1] * s, p[:, 0] * s + p[:, 1] * c, p[:, 2]
        q = P["squash"]
        h = np.clip((z - .5) / 2.8, 0, 1.2)
        bulge = 1 / math.sqrt(q)
        bx, by = P["lean"]
        x = x * bulge + bx * h ** 1.5 + P["hip"][0]
        y = y * bulge + by * h ** 1.5 + P["hip"][1]
        z = .5 + (z - .5) * q - .22 * (bx * bx + by * by) * h ** 2 + P["hip"][2]
        # 頭を傾ける方向へ少しお辞儀（しなりに合わせて断面も傾ける）
        z = z + h * .45 * (bx * (p[:, 0] * c - p[:, 1] * s) + by * (p[:, 0] * s + p[:, 1] * c)) * -1
        return self.root(np.stack([x, y, z], -1), P)

    @staticmethod
    def root(p, P):
        c, s = math.cos(P["yaw"]), math.sin(P["yaw"])
        X, Y, Z = P["pos"]
        p = p * P["scale"]                                   # 大人は少し大きく
        return np.stack([p[:, 0] * c - p[:, 1] * s + X, p[:, 0] * s + p[:, 1] * c + Y, p[:, 2] + Z], -1)

    def pose(self, P):
        for part, co, grp in self.parts:
            part.set(self.deform(co, P["head_tw"] if grp == "head" else self.twist(co[:, 2], P), P))
        self.face(P)
        for L in self.limbs:
            self.arm(L, P)
            self.leg(L, P)

    def face(self, P):
        look = np.array(P["look"])
        head = lambda uv, off: self.deform(self.onvisor(uv + look, off).reshape(-1, 3), P["head_tw"], P)
        happy, grin = P["happy"], P["grin"]
        g = np.zeros(len(self.vuv))
        for i, s in enumerate((-1, 1)):
            c = np.array([s * .43, -.03])
            o = 0 if happy else P["eye_open"]
            uv, _ = disc(polar(.075 * P["eye"], .082 * P["eye"] * max(o, .10), 2.1))
            self.eyes[i].set(head(uv * (0 if happy else 1) + c, .0 if happy else .021))
            uv, h = ribbon(self.arc(.105, -.085), .046, thick=.006)
            self.arcs[i].set(head(uv * (1 if happy else 0) + c, .019 * happy + h * happy))
            d = np.linalg.norm((self.vuv - c - look) * [.8, 1], axis=1)
            g += .30 * np.exp(-(d / .085) ** 2) * (.55 if happy else .25 + .75 * o) + .05 * np.exp(-(d / .2) ** 2)
        self.visor.attr("glow", g)
        c = np.array([0, -.15])
        uv, h = ribbon(self.arc(.105, .042 * P["smile"]), .032, thick=.006)
        uv = uv[np.linspace(0, len(uv) - 1, self.arc_n).round().astype(int)]
        h = h[np.linspace(0, len(h) - 1, self.arc_n).round().astype(int)]
        k = 0 if grin > .05 else 1
        self.arcs[2].set(head(uv * k + c, (.019 + h) * k))
        uv, _ = disc(polar(.10, .10, 2.2))
        uv[..., 1] = np.where(uv[..., 1] > 0, uv[..., 1] * .22, uv[..., 1]) * grin
        self.grin.set(head(uv * (1 - k) + c + [0, .02], .021 * (1 - k)))

    def arm(self, L, P):
        s = L["s"]
        A = P["arm_l" if s > 0 else "arm_r"]                 # (開き, 前振り, 曲げ)
        n = 60
        t = np.linspace(0, 1, n)
        ab = A[0] * (1.45 - 1.25 * t)
        sw = A[1] * (.55 + .6 * t) + A[2] * smooth((t - .25) / .6)
        d = np.stack([s * np.sin(ab), -np.cos(ab) * np.sin(sw), -np.cos(ab) * np.cos(sw)], -1)
        base = np.array([s * .60, 0, 1.70])
        c = base + np.vstack([np.zeros(3), np.cumsum((d[1:] + d[:-1]) / 2, 0) / (n - 1) * 1.0])
        u = np.cross(d, [0, 1., 0]); u /= np.linalg.norm(u, axis=1, keepdims=True)
        v = np.cross(d, u)
        w = np.arange(40) / 40 * TAU

        def at(tt, r, along=0.):
            tt, r, along = np.broadcast_arrays(tt, r, along)
            f = lambda a: np.stack([np.interp(tt, t, a[:, k]) for k in range(3)], -1)
            return f(c) + f(d) * along[..., None], f(u), f(v), r[..., None]

        def tube(tt, r):
            C, U, V, R_ = at(tt[:, None], r[:, None])
            return C + R_ * (U * np.cos(w)[None, :, None] + V * np.sin(w)[None, :, None])
        tcuff = .52
        tt = np.linspace(0, tcuff, 26)
        rs = .245 + .055 * tt / tcuff
        rs = rs * np.sqrt(np.clip(1 - (1 - np.clip(tt / .16, 0, 1)) ** 2, .0, 1))
        tw = float(self.twist(np.array(1.7), P))
        put = lambda part, p: part.set(self.deform(p.reshape(-1, 3), tw, P))
        put(L["sleeve"], tube(tt, rs))
        b = np.arange(12) / 12 * TAU
        C, U, V, R_ = at(np.full((40, 12), tcuff), .283 + .03 * np.cos(b)[None], .045 * np.sin(b)[None])
        put(L["cuff"], C + R_ * (U * np.cos(w)[:, None, None] + V * np.sin(w)[:, None, None]))
        e = np.linspace(0, 1, 30)
        tt = .34 + .66 * np.sin(e * math.pi / 2)
        rh = .245 * (1 - np.clip((tt - .6) / .4, 0, 1) ** 2.2) ** (1 / 2.2)
        put(L["hand"], tube(tt, rh))
        L["tip"] = self.deform(c[-1:], tw, P)[0]             # 手の先（カードを持たせる位置）

    def leg(self, L, P):
        s = L["s"]
        F = P["foot_l" if s > 0 else "foot_r"]               # (x, y, z, つま先上げ, 向き)
        cp, sp, cy, sy = math.cos(F[3]), math.sin(F[3]), math.cos(F[4]), math.sin(F[4])

        def place(v):
            y, z = v[:, 1], v[:, 2]
            y, z = y * cp + z * sp, -y * sp + z * cp         # +でつま先が上がる（かかと支点）
            return self.root(np.stack([v[:, 0] * cy - y * sy + F[0], v[:, 0] * sy + y * cy + F[1], z + F[2]], -1), P)
        for part, v in L["shoe"]:
            part.set(place(v))
        hip = self.deform(np.array([[s * .37, 0, .95], [s * .38, 0, .62]]), P["pelvis_tw"], P)
        ank = place(np.array([[0, .02, .52], [0, .02, .28]]))
        q = np.linspace(0, 1, 20)[:, None]
        C = (1 - q) ** 3 * hip[0] + 3 * q * (1 - q) ** 2 * hip[1] + 3 * q * q * (1 - q) * ank[0] + q ** 3 * ank[1]
        w = np.arange(40) / 40 * TAU
        c_, s_ = math.cos(P["yaw"]), math.sin(P["yaw"])
        ring = np.stack([np.cos(w) * c_ - np.sin(w) * s_, np.cos(w) * s_ + np.sin(w) * c_, 0 * w], -1)
        L["leg"].set((C[:, None] + ring[None] * .245 * P["scale"]).reshape(-1, 3))


def rest(**kw):
    P = dict(pos=(0, 0, 0), yaw=0., scale=1., hip=(0, 0, 0), squash=1., lean=(0, 0), pelvis_tw=0., chest_tw=0., head_tw=0.,
             look=(0, 0), eye=1., eye_open=1., happy=0, grin=0., smile=1.,
             arm_l=(.42, 0, .1), arm_r=(.42, 0, .1), foot_l=(.42, 0, 0, 0, .10), foot_r=(-.42, 0, 0, 0, -.10))
    P.update(kw)
    return P


class Ball:
    """切頂二十面体の柄を頂点色で付けた無地のボール（ロゴなし）"""
    def __init__(self, r):
        self.r = r
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=r)
        self.ob = bpy.context.object
        me = self.ob.data
        n = len(me.vertices)
        co = np.empty(n * 3); me.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3) / r
        g = (1 + 5 ** .5) / 2
        V = np.array([p for a in (-1, 1) for b in (-g, g) for p in ((0, a, b), (a, b, 0), (b, 0, a))], float)
        V /= np.linalg.norm(V[0])
        near = V @ V.T > .4
        H = [V[i] + V[j] + V[k] for i in range(12) for j in range(i) for k in range(j)
             if near[i, j] and near[j, k] and near[i, k]]
        H = np.array(H); H /= np.linalg.norm(H, axis=1, keepdims=True)
        d = np.concatenate([co @ V.T / 2.327, co @ H.T / 2.267], 1)
        o = np.argsort(-d, 1)[:, :2]
        gap = np.take_along_axis(d, o, 1); gap = gap[:, 0] - gap[:, 1]
        dark = np.where(o[:, 0] < 12, 1., .45 * smooth(1 - gap / .008))
        a = me.attributes.new("glow", "FLOAT", "POINT"); a.data.foreach_set("value", dark.astype(np.float32))
        me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
        m = bpy.data.materials.new("ball"); m.use_nodes = True
        nt = m.node_tree; b = nt.nodes["Principled BSDF"]
        at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "glow"
        mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
        mix.inputs[6].default_value = lin("#F6F4EE"); mix.inputs[7].default_value = lin(COL["visor"])
        nt.links.new(at.outputs["Fac"], mix.inputs[0]); nt.links.new(mix.outputs[2], b.inputs["Base Color"])
        b.inputs["Roughness"].default_value = .6; b.inputs["Specular IOR Level"].default_value = .3
        me.materials.append(m)
