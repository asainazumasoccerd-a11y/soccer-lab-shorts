"""テストJ「受ける前の首振り」5秒。 python scene.py --out DIR [--frames 1,30] [--part 0/2] [--scale 50] [--samples 16]"""
import argparse
import math
import os
import time

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

import mascot
from mascot import COL, Ball, Mascot, lin, rest, smooth

FPS, N = 30, 150
RAD = math.radians
HERO_YAW = RAD(12)          # パスが来る方向
T_RECV = 3.20               # ボールが足に触れる時刻


def keys(t, ks):
    """(時刻, 値) をなめらかにつなぐ"""
    if t <= ks[0][0]:
        return np.asarray(ks[0][1], float)
    for (a, x), (b, y) in zip(ks, ks[1:]):
        if t <= b:
            return np.asarray(x, float) + (np.asarray(y, float) - np.asarray(x, float)) * float(smooth((t - a) / (b - a)))
    return np.asarray(ks[-1][1], float)


def spring(target, f, zeta, dt=1 / 240):
    """目標値を追うばね。行き過ぎて戻る＝フォロースルーを作る"""
    n = int(N / FPS / dt) + 8
    w = math.tau * f
    y = np.asarray(target(0), float); v = np.zeros_like(y)
    out = []
    for i in range(n):
        out.append(y.copy())
        v = v + dt * (w * w * (np.asarray(target(i * dt), float) - y) - 2 * zeta * w * v)
        y = y + dt * v
    out = np.array(out)
    return lambda t: out[int(round(t / dt))]


# ---------------------------------------------------------------- 主役の動き
# 頭: 予備動作(逆へ少し) → 後ろへ → 見る → 予備動作 → 前へ
head_t = lambda t: keys(t, [(.50, 0), (.72, -17), (.80, -17), (1.06, 117), (1.42, 117), (1.56, 126), (1.86, 126),
                            (2.0, 131), (2.26, 0), (3.5, 0), (3.75, 16), (5, 14)])
chest_t = lambda t: keys(t, [(.55, 0), (.78, -7), (.86, -7), (1.16, 40), (1.9, 42), (2.04, 45), (2.36, 0), (5, 0)])
pelvis_t = lambda t: keys(t, [(.9, 0), (1.25, 12), (2.02, 13), (2.42, 0), (5, 0)])
# つぶし・沈み込み
squash_t = lambda t: keys(t, [(.5, 1), (.76, .945), (.98, 1.035), (1.2, 1), (1.84, 1), (1.98, .95), (2.2, 1.03), (2.4, .985),
                              (2.95, .975), (3.2, .96), (3.42, .93), (3.62, 1.0), (3.72, 1), (3.86, .90), (3.98, 1.07),
                              (4.14, 1.03), (4.27, .92), (4.45, 1.0), (5, 1)])
lean_t = lambda t: keys(t, [(0, (0, -.10)), (.55, (0, -.10)), (.78, (-.05, -.16)), (1.1, (.10, .06)), (1.86, (.12, .07)),
                            (2.0, (.12, .02)), (2.3, (0, -.16)), (2.8, (.04, -.12)), (3.1, (.10, .02)), (3.42, (.03, -.22)),
                            (3.72, (0, -.06)), (4.3, (0, -.10)), (4.6, (0, -.03)), (5, (0, -.03))])
S_head, S_chest = spring(head_t, 5.2, .55), spring(chest_t, 3.6, .55)
S_pelvis, S_squash = spring(pelvis_t, 3.2, .7), spring(squash_t, 7, .5)
S_lean = spring(lean_t, 3.6, .5)
# 腕: 胴の回転に遅れてふわっと開く
arm_t = lambda t: keys(t, [(0, (.42, .42, .10, .10)), (.76, (.36, .36, -.1, .15)), (1.05, (.80, .66, -.45, .55)),
                           (1.5, (.52, .50, -.2, .35)), (1.95, (.50, .48, -.2, .3)), (2.2, (.82, .72, .45, -.4)),
                           (2.6, (.52, .52, .1, .1)), (3.2, (.82, .78, .25, -.3)), (3.5, (.60, .6, 0, 0)),
                           (3.84, (.36, .36, -.35, -.35)), (4.0, (1.05, 1.05, .35, .35)), (4.3, (.60, .60, .1, .1)),
                           (4.6, (.44, .44, .06, .06)), (5, (.42, .42, .06, .06))])
S_arm = spring(arm_t, 2.9, .42)
hop = lambda t: .34 * max(0, 1 - ((t - 4.06) / .17) ** 2)


def ball_local(t):
    """主役から見たボール位置（右足の正面へ転がって来る）"""
    y0 = -1.37
    if t < T_RECV:
        d = T_RECV - t
        return np.array([-.42, y0 - (2.9 * d + .75 * d * d), 0])
    d = t - T_RECV                                  # 足を引いて勢いを吸収→足元で静止
    return np.array([-.42 + .03 * float(smooth(d / .5)), y0 + .42 * float(1 - math.exp(-(d / .17) ** 1.5)) - .05 * float(smooth((d - .3) / .5)), 0])


def hero_pose(t):
    P = rest(yaw=HERO_YAW)
    calm = 1 - float(smooth((t - .45) / .2))
    ready = float(smooth((t - 2.3) / .2) * (1 - smooth((t - 2.95) / .15)))
    bob = (calm + .7 * ready) * abs(math.sin(math.pi * t * 2.6))
    air = hop(t)
    P["pos"] = (0, 0, air)
    P["head_tw"], P["chest_tw"], P["pelvis_tw"] = (RAD(float(S(t))) for S in (S_head, S_chest, S_pelvis))
    P["squash"] = float(S_squash(t)) + .018 * bob
    P["hip"] = (float(keys(t, [(2.75, 0), (3.0, .12), (3.45, .10), (3.7, 0)])), 0, (P["squash"] - 1) * 1.1 + .035 * bob)
    P["lean"] = tuple(S_lean(t))
    a = S_arm(t)
    P["arm_l"], P["arm_r"] = (a[0] + .04 * bob, a[2], .12), (a[1] + .04 * bob, a[3], .12)
    # 足: 振り向きで軽く踏みかえ、受ける足を前へ出して引く
    fr = keys(t, [(2.80, (-.42, 0, 0, 0, -.10)), (2.98, (-.43, -.22, .22, .10, -.06)), (3.12, (-.43, -.42, .10, .34, -.02)),
                  (3.18, (-.43, -.42, .10, .34, -.02)), (3.40, (-.42, -.09, .03, .12, -.05)), (3.56, (-.42, 0, 0, 0, -.10))])
    lift = float(smooth((t - .92) / .1) * (1 - smooth((t - 1.12) / .1)) + smooth((t - 2.06) / .1) * (1 - smooth((t - 2.24) / .1)))
    turn = float(keys(t, [(.92, 0), (1.2, .30), (2.06, .30), (2.32, 0)]))
    P["foot_r"] = (fr[0], fr[1], fr[2] + .10 * lift, fr[3], fr[4] + turn)
    P["foot_l"] = (.42, .06 * turn, 0, .0, .10 + turn * .6)
    if air > 0:
        for f in ("foot_l", "foot_r"):
            q = P[f]; P[f] = (*q[:3], -.9 * air, q[4])
    # 目線は頭より先に動く
    P["look"] = tuple(keys(t, [(0, (-.02, -.03)), (.48, (-.02, -.03)), (.66, (-.08, 0)), (.80, (.18, .02)), (1.1, (.03, .02)), (1.4, (0, .02)),
                               (1.5, (.07, .02)), (1.82, (.05, .02)), (1.94, (-.16, 0)), (2.25, (-.10, -.04)), (2.6, (-.06, -.06)),
                               (3.2, (-.10, -.12)), (3.5, (-.06, -.10)), (3.7, (0, 0)), (5, (0, 0))]))
    blink = min([1.] + [abs(t - b) / .07 for b in (.30, .90, 2.10, 3.62)])
    P["eye_open"] = blink
    P["eye"] = float(keys(t, [(1.12, 1), (1.24, 1.22), (1.8, 1.16), (2.1, 1), (2.9, 1.08), (3.3, 1)]))
    P["smile"] = float(keys(t, [(0, 1), (.6, .8), (.9, .1), (2.2, .1), (2.6, .8), (5, 1)]))
    P["happy"] = int(t >= 3.72)
    P["grin"] = float(keys(t, [(3.70, 0), (3.80, .75), (4.0, 1.), (4.6, .85), (5, .85)]))
    return P


# ---------------------------------------------------------------- 相手の動き（後ろから寄せる）
OPP_A, OPP_B = np.array([-4.3, 10.4]), np.array([-1.85, 5.3])


def opp_pose(t):
    D = np.linalg.norm(OPP_B - OPP_A)
    u = min(1, t / 3.0)
    k = 1 - (1 - u) ** 1.7                                  # だんだん減速
    speed = float((1 - u) ** .7)
    pos = OPP_A + (OPP_B - OPP_A) * k
    amp = .30 * float(smooth(speed / .45))
    ph = D * k * .55 / .60
    P = rest(yaw=math.atan2(OPP_B[0] - OPP_A[0], -(OPP_B[1] - OPP_A[1])))

    def foot(p):
        p %= 1
        if p < .55:
            return -amp + 2 * amp * p / .55, 0., 0.
        q = (p - .55) / .45
        return amp - 2 * amp * float(smooth(q)), .75 * amp * math.sin(math.pi * q), .5 * amp * math.sin(math.tau * q) * -1
    a, b = foot(ph), foot(ph + .5)
    P["foot_l"], P["foot_r"] = (.40, *a, .06), (-.40, *b, -.06)
    s = math.sin(math.tau * ph)
    bob = abs(math.cos(math.tau * ph + .4)) * amp
    P["pos"] = (*pos, 0)
    P["hip"] = (0, 0, .25 * bob); P["squash"] = 1 - .03 * amp / .3 + .16 * bob
    P["pelvis_tw"], P["chest_tw"] = .35 * amp * s, -.5 * amp * s
    P["lean"] = (.10 * s * amp / .3, -.05 - .28 * speed)
    P["arm_l"], P["arm_r"] = (.5, 1.9 * amp * s, .25), (.5, -1.9 * amp * s, .25)
    P["smile"] = 0.
    P["eye_open"] = min(1, abs(t - 1.5) / .07, abs(t - 3.9) / .07)
    if u >= 1:                                              # 止まったあとの揺り戻し
        d = t - 3.0
        P["lean"] = (0, -.05 - .12 * math.exp(-3 * d) * math.sin(9 * d))
    return P


# ---------------------------------------------------------------- 舞台
def build_stage(samples, scale):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    r = sc.render
    r.engine = "BLENDER_EEVEE"
    r.resolution_x, r.resolution_y, r.resolution_percentage = 1080, 1920, scale
    r.image_settings.file_format = "PNG"
    r.fps = FPS
    sc.view_settings.view_transform = "Standard"
    ev = sc.eevee
    ev.taa_render_samples = samples
    ev.use_raytracing = False
    ev.shadow_ray_count, ev.shadow_step_count = 1, 4
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = lin("#F1EEE6")
    w.node_tree.nodes["Background"].inputs[1].default_value = .62

    def area(loc, to, size, power, col):
        l = bpy.data.lights.new("a", "AREA"); l.shape = "DISK"; l.size = size; l.energy = power; l.color = lin(col)[:3]
        o = bpy.data.objects.new("a", l); sc.collection.objects.link(o)
        o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        return l
    l = bpy.data.lights.new("key", "SUN"); l.energy = 2.3; l.angle = RAD(6); l.use_shadow_jitter = True; l.color = lin("#FFF6E8")[:3]
    o = bpy.data.objects.new("key", l); sc.collection.objects.link(o)
    o.rotation_euler = Vector((6, 8, -13)).to_track_quat("-Z", "Y").to_euler()
    area((10, -4, 6), (0, 1, 1.5), 8, 420, "#EAF2F5").use_shadow = False

    # ピッチ: 淡いセージ色の芝＋白線。奥は背景色へ溶かす
    bpy.ops.mesh.primitive_plane_add(size=900)
    g = bpy.context.object
    m = bpy.data.materials.new("pitch"); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = .95; b.inputs["Specular IOR Level"].default_value = .05
    N_ = nt.nodes.new

    def mth(op, a, c=None):
        n = N_("ShaderNodeMath"); n.operation = op
        for i, v in enumerate((a, c)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: nt.links.new(v, n.inputs[i])
        return n.outputs[0]

    def mix(f, a, c):
        n = N_("ShaderNodeMix"); n.data_type = "RGBA"; nt.links.new(f, n.inputs[0])
        for i, v in ((6, a), (7, c)):
            if isinstance(v, str): n.inputs[i].default_value = lin(v)
            else: nt.links.new(v, n.inputs[i])
        return n.outputs[2]

    def step(x, lo, hi):
        n = N_("ShaderNodeMapRange"); n.interpolation_type = "SMOOTHSTEP"; nt.links.new(x, n.inputs[0])
        n.inputs[1].default_value, n.inputs[2].default_value = lo, hi
        return n.outputs[0]
    geo = N_("ShaderNodeNewGeometry"); sep = N_("ShaderNodeSeparateXYZ"); nt.links.new(geo.outputs["Position"], sep.inputs[0])
    x, y = sep.outputs[0], sep.outputs[1]
    stripe = step(mth("ABSOLUTE", mth("SUBTRACT", mth("FRACT", mth("DIVIDE", mth("ADD", y, 100.6), 6.4)), .5)), .245, .255)
    col = mix(stripe, "#A9BFA6", "#B5C9B0")
    # センターサークルの一部とハーフウェーライン
    rad = mth("SQRT", mth("ADD", mth("POWER", mth("ADD", x, 6.5), 2), mth("POWER", mth("SUBTRACT", y, 7.4), 2)))
    ring = mth("SUBTRACT", 1, step(mth("ABSOLUTE", mth("SUBTRACT", rad, 5.6)), .07, .085))
    half = mth("SUBTRACT", 1, step(mth("ABSOLUTE", mth("SUBTRACT", y, 7.4)), .07, .085))
    col = mix(mth("MAXIMUM", ring, half), col, "#F3F2EA")
    nt.links.new(col, b.inputs["Base Color"])
    em = N_("ShaderNodeEmission"); em.inputs[0].default_value = lin("#EFECE4")
    ms = N_("ShaderNodeMixShader")
    nt.links.new(step(y, 13, 26), ms.inputs[0]); nt.links.new(b.outputs[0], ms.inputs[1]); nt.links.new(em.outputs[0], ms.inputs[2])
    nt.links.new(ms.outputs[0], nt.nodes["Material Output"].inputs[0])
    g.data.materials.append(m)

    cam = bpy.data.cameras.new("c"); cam.sensor_fit = "VERTICAL"; cam.sensor_height = 24; cam.lens = 38
    co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
    return sc, co


def camera(co, t):
    k = float(smooth(t / 4.8))
    az = RAD(44 - 4 * k)
    d = 13.4 - .7 * k
    to = Vector((.14, .30, 1.92 - .1 * k))
    co.location = to + Vector((math.sin(az) * d * .93, -math.cos(az) * d * .93, d * .33))
    co.rotation_euler = (to - co.location).to_track_quat("-Z", "Y").to_euler()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True); ap.add_argument("--frames"); ap.add_argument("--part", default="0/1")
    ap.add_argument("--scale", type=int, default=100); ap.add_argument("--samples", type=int, default=16)
    a = ap.parse_args()
    sc, co = build_stage(a.samples, a.scale)
    hero, opp, ball = Mascot("hero", "green", "07"), Mascot("opp", "red", "11"), Ball(.33)
    i, n = map(int, a.part.split("/"))
    fr = [int(f) for f in a.frames.split(",")] if a.frames else range(N)[i::n]
    c, s = math.cos(HERO_YAW), math.sin(HERO_YAW)
    os.makedirs(a.out, exist_ok=True)
    for f in fr:
        t0 = time.time(); t = f / FPS
        hero.pose(hero_pose(t)); opp.pose(opp_pose(t)); camera(co, t)
        q = ball_local(t)
        roll = (q[1] - ball_local(T_RECV)[1]) / ball.r
        ball.ob.matrix_world = (Matrix.Translation((q[0] * c - q[1] * s, q[0] * s + q[1] * c, ball.r)) @
                                Matrix.Rotation(HERO_YAW, 4, "Z") @ Matrix.Rotation(-roll, 4, "X") @ Quaternion((1, .3, .5), .6).to_matrix().to_4x4())
        sc.render.filepath = os.path.join(a.out, f"f{f:04d}.png")
        bpy.ops.render.render(write_still=True)
        print(f"FRAME {f} {time.time() - t0:.2f}s", flush=True)


if __name__ == "__main__":
    main()
