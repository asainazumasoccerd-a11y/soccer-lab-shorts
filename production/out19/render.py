"""3D部分の描画。 python render.py --out DIR [--frames 1,30] [--scale 75] [--samples 4]"""
import argparse, math, os, time
import bpy
import numpy as np
from mathutils import Matrix, Vector
import film
from mascot import COL, Ball, Mascot, lin

RAD = math.radians
KIT = dict(hero=("green", "07"), opp=("red", "11"), mate=("navy", "17"), passer=("navy", "10"), coach=("coach", ""), parent=("parent", ""))


def flat(name, color, strength=1., alpha=None):
    """光に左右されない色。alpha="attr" なら頂点の濃さで透ける"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    e = nt.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = lin(color); e.inputs[1].default_value = strength
    out = nt.nodes["Material Output"]
    if alpha is None:
        nt.links.new(e.outputs[0], out.inputs[0]); return m, None
    a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_name = "a"
    k = nt.nodes.new("ShaderNodeMath"); k.operation = "MULTIPLY"; nt.links.new(a.outputs["Fac"], k.inputs[0])
    tr = nt.nodes.new("ShaderNodeBsdfTransparent"); mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(k.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(e.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    m.surface_render_method = "BLENDED"
    return m, k.inputs[1]


def mesh(name, co, faces, mat, a=None):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(co, float).tolist(), [], np.asarray(faces).tolist()); me.materials.append(mat)
    if a is not None:
        me.attributes.new("a", "FLOAT", "POINT").data.foreach_set("value", np.asarray(a, np.float32))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    o.visible_shadow = False
    return o


def grid(m, n, wrap=False):
    return [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n if wrap else n - 1)]


def build(samples, scale):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; r = sc.render
    r.engine = "BLENDER_EEVEE"; r.resolution_x, r.resolution_y, r.resolution_percentage = film.W, film.H, scale
    r.image_settings.file_format = "PNG"; r.image_settings.compression = 5
    sc.view_settings.view_transform = "Standard"
    ev = sc.eevee; ev.taa_render_samples = samples; ev.use_raytracing = False; ev.shadow_ray_count, ev.shadow_step_count = 1, 4
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = lin("#F1EEE6"); bg.inputs[1].default_value = .62
    nt = w.node_tree; sky = nt.nodes.new("ShaderNodeBackground"); sky.inputs[0].default_value = lin("#EFECE4")      # 見た目の空は、遠景のかすみと同じ色
    lp = nt.nodes.new("ShaderNodeLightPath"); mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lp.outputs["Is Camera Ray"], mx.inputs[0]); nt.links.new(bg.outputs[0], mx.inputs[1]); nt.links.new(sky.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], nt.nodes["World Output"].inputs[0])
    l = bpy.data.lights.new("key", "SUN"); l.energy = 2.3; l.angle = RAD(6); l.use_shadow_jitter = True; l.color = lin("#FFF6E8")[:3]
    o = bpy.data.objects.new("key", l); sc.collection.objects.link(o); o.rotation_euler = Vector((6, 8, -13)).to_track_quat("-Z", "Y").to_euler()
    l = bpy.data.lights.new("fill", "AREA"); l.shape = "DISK"; l.size = 8; l.energy = 420; l.color = lin("#EAF2F5")[:3]; l.use_shadow = False
    o = bpy.data.objects.new("fill", l); sc.collection.objects.link(o); o.location = (10, -4, 6)
    o.rotation_euler = (Vector((0, 1, 1.5)) - o.location).to_track_quat("-Z", "Y").to_euler()

    # ピッチ（テストJの色。遠くは背景色へ溶かす）
    bpy.ops.mesh.primitive_plane_add(size=600); g = bpy.context.object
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
        n = N_("ShaderNodeMapRange"); n.interpolation_type = "SMOOTHSTEP"; nt.links.new(x, n.inputs[0]); n.inputs[1].default_value, n.inputs[2].default_value = lo, hi
        return n.outputs[0]
    line = lambda d, w=.075: mth("SUBTRACT", 1, step(mth("ABSOLUTE", d), w, w + .015))
    geo = N_("ShaderNodeNewGeometry"); sep = N_("ShaderNodeSeparateXYZ"); nt.links.new(geo.outputs["Position"], sep.inputs[0]); x, y = sep.outputs[0], sep.outputs[1]
    stripe = step(mth("ABSOLUTE", mth("SUBTRACT", mth("FRACT", mth("DIVIDE", mth("ADD", y, 198.6), 6.4)), .5)), .245, .255)
    col = mix(stripe, "#A9BFA6", "#B5C9B0")
    box = mth("MAXIMUM", mth("SUBTRACT", mth("ABSOLUTE", x), 11), mth("SUBTRACT", mth("ABSOLUTE", mth("SUBTRACT", y, 18)), 9))       # ゴール前の四角
    circ = mth("SUBTRACT", mth("SQRT", mth("ADD", mth("POWER", x, 2), mth("POWER", mth("ADD", y, 17), 2))), 6.4)                      # センターサークル
    half = mth("ADD", y, 17)
    col = mix(mth("MAXIMUM", line(box), mth("MAXIMUM", line(circ), line(half))), col, "#F3F2EA")
    nt.links.new(col, b.inputs["Base Color"])
    haze = "#EFECE4"
    em = N_("ShaderNodeEmission"); em.inputs[0].default_value = lin(haze); ms = N_("ShaderNodeMixShader")
    far = mth("SQRT", mth("ADD", mth("POWER", x, 2), mth("POWER", y, 2)))
    nt.links.new(step(far, 24, 46), ms.inputs[0]); nt.links.new(b.outputs[0], ms.inputs[1]); nt.links.new(em.outputs[0], ms.inputs[2])
    nt.links.new(ms.outputs[0], nt.nodes["Material Output"].inputs[0]); g.data.materials.append(m)

    # 遠くの丸い木立とゴール: 首を振ったとき、景色が流れて向きが分かるように
    rng = np.random.default_rng(7)
    mats = [flat(f"tree{i}", c)[0] for i, c in enumerate(("#CBD6C5", "#C0CEBB", "#D3DCCD"))]
    for i in range(46):
        a = i / 46 * math.tau + rng.uniform(-.05, .05); d = rng.uniform(36, 41); s = rng.uniform(1.8, 3.3)
        if math.cos(a) < -.955: continue
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1, location=(math.sin(a) * d, -math.cos(a) * d, s * .55))
        t = bpy.context.object; t.scale = (s * 1.15, s * 1.15, s); t.data.materials.append(mats[i % 3]); t.visible_shadow = False
        for p in t.data.polygons: p.use_smooth = True
    white, _ = flat("post", "#FAF8F2")
    for a, c in (((-4, 27, 0), (-4, 27, 3.6)), ((4, 27, 0), (4, 27, 3.6)), ((-4, 27, 3.6), (4, 27, 3.6))):
        a, c = Vector(a), Vector(c)
        bpy.ops.mesh.primitive_cylinder_add(radius=.13, depth=(c - a).length + .2, location=(a + c) / 2, rotation=(c - a).to_track_quat("Z", "Y").to_euler())
        bpy.context.object.data.materials.append(white)

    # 視野の扇（淡い光）
    n, q = 41, 14
    ang = np.linspace(-52, 52, n); rr = np.linspace(.9, 8.5, q)
    co = np.array([[*(film.direction(a) * r), 0] for r in rr for a in ang])
    al = np.array([(1 - (r - .9) / 7.6) ** .8 * min(1, (52 - abs(a)) / 5) for r in rr for a in ang])
    mt, k1 = flat("cone", "#FFF6C2", 1.05, "attr"); cone = mesh("cone", co, grid(q, n), mt, al)
    # 空いている場所（黄色の光る円）
    th = np.arange(72) / 72 * math.tau; rs = [0, .5, .86, .90, .97, 1.]; av = [.42, .42, .5, 1, 1, 0]
    co = np.array([[2.25 * r * math.cos(t), 2.25 * r * math.sin(t), 0] for r in rs for t in th])
    mt, k2 = flat("space", "#FFCF33", 1.05, "attr"); space = mesh("space", co, grid(6, 72, True), mt, np.repeat(av, 72))
    space.location = (*film.SPACE, .035)
    # 冒頭の場面だけで使う: ボールを持つ子に見えている範囲（左右20度）と、タッチライン
    n, q = 21, 10; ang = np.linspace(-20, 20, n); rr = np.linspace(1.2, 9.6, q)
    co = np.array([[*(film.direction(a) * r), 0] for r in rr for a in ang]); al = np.array([(1 - .35 * (r - 1.2) / 8.4) * min(1, (20 - abs(a)) / 2) for r in rr for a in ang])
    mt, k3 = flat("wedge", "#FFF1A8", 1.05, "attr"); wedge = mesh("wedge", co, grid(q, n), mt, al)
    touch = mesh("touch", [(film.TOUCH - .1, -24, .012), (film.TOUCH + .1, -24, .012), (film.TOUCH + .1, 24, .012), (film.TOUCH - .1, 24, .012)], [(0, 1, 2, 3)], flat("touch", "#F3F2EA", .93)[0])
    # 練習用のコーン（オレンジに白い帯、丸い台座）
    prof = [(.52, 0), (.54, .05), (.50, .09), (.34, .10), (.255, .42), (.20, .62), (.12, .92), (.075, 1.02), (0, 1.05)]; marks = []
    pr = np.concatenate([np.linspace(a, b, 5)[:-1] for a, b in zip(prof, prof[1:])] + [np.array([prof[-1]])]); th = np.arange(48) / 48 * math.tau
    for i in range(6):
        me = bpy.data.meshes.new("mark"); fc = grid(len(pr), 48, True)
        me.from_pydata([(q * math.cos(u), q * math.sin(u), z) for q, z in pr for u in th], [], fc)
        for c_ in ("#DE7B3C", "#F4F3EE"):
            m = bpy.data.materials.new("mark"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = lin(c_); b.inputs["Roughness"].default_value = .7; me.materials.append(m)
        for p in me.polygons:
            p.use_smooth = True; p.material_index = int(.42 <= sum(me.vertices[v].co.z for v in p.vertices) / 4 <= .64)
        o = bpy.data.objects.new("mark", me); sc.collection.objects.link(o); marks.append(o)
    c = bpy.data.cameras.new("c"); c.sensor_fit = "VERTICAL"; c.sensor_height = 24; c.clip_end = 200
    co = bpy.data.objects.new("c", c); sc.collection.objects.link(co); sc.camera = co
    return sc, co, cone, k1, space, k2, marks, wedge, k3, touch


def show(m, on):
    obs = [p.ob for p, _, _ in m.parts] + m.eyes_obs()
    for o in obs: o.hide_render = not on


def eyes_obs(self):
    L = [p.ob for p in self.eyes + self.arcs + [self.grin]]
    for l in self.limbs:
        L += [l[k].ob for k in ("sleeve", "cuff", "hand", "leg")] + [p.ob for p, _ in l["shoe"]]
    return L


Mascot.eyes_obs = eyes_obs


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--out", required=True); ap.add_argument("--frames")
    ap.add_argument("--scale", type=int, default=75); ap.add_argument("--samples", type=int, default=4)
    a = ap.parse_args()
    sc, co, cone, k1, space, k2, marks, wedge, k3, touch = build(a.samples, a.scale)
    M, ball = {}, Ball(.33); os.makedirs(a.out, exist_ok=True)
    for f in [int(x) for x in a.frames.split(",")] if a.frames else range(film.N):
        t0 = time.time(); s = film.frame(f) if f >= 0 else film.thumb()      # -1 はサムネイル
        me = {"dark": "hero", "blind": "opp"}.get(s["shot"])      # 目線の主は描かない
        for k, P in s["actors"].items():
            if k not in M: M[k] = Mascot(k, *KIT[k])
            M[k].pose(P)
        for k, m in M.items(): show(m, k in s["actors"] and k != me)
        c = s["cam"]; co.location = c["pos"]; co.rotation_euler = Vector(c["to"] - c["pos"]).to_track_quat("-Z", "Y").to_euler()
        co.data.lens = 12 / math.tan(RAD(c["vfov"]) / 2); co.data.clip_start = .15
        r, d = film.roll_angle(f); b = s["ball"]
        ball.ob.matrix_world = Matrix.Translation((*b, .33)) @ Matrix.Rotation(r, 4, Vector((-d[1], d[0], 0))) @ Matrix.Rotation(.6, 4, Vector((1, .3, .5)).normalized())
        cone.hide_render = not s["cone"]
        if s["cone"]:
            P = s["actors"][s["fan"]]; cone.rotation_euler = (0, 0, P["yaw"] + P["head_tw"]); cone.location = (*P["pos"][:2], .02); k1.default_value = .62 * s["cone"]
        space.hide_render = s["space"] < .01; k2.default_value = s["space"] * (.86 + .14 * math.sin(s["t"] * 7)); g = (.7 + .3 * s["space"]) * s.get("space_r", 1); space.location = (*s.get("space_at", film.SPACE), .035); space.scale = (g, g, 1)
        q = s.get("wedge", 0); wedge.hide_render = q < .01; touch.hide_render = not s.get("touch")
        if q >= .01: P = s["actors"]["hero"]; wedge.location = (*P["pos"][:2], .03); wedge.rotation_euler = (0, 0, RAD(180)); k3.default_value = .7 * q
        for i, o in enumerate(marks):
            o.hide_render = i >= len(s["marks"])
            if not o.hide_render: o.location = (*s["marks"][i], 0); q = 1.55 if tuple(s["marks"][i]) == film.CONE else .8; o.scale = (q, q, q)
        sc.render.filepath = os.path.join(a.out, f"f{f:04d}.png" if f >= 0 else "thumb.png"); bpy.ops.render.render(write_still=True)
        print(f"FRAME {f} {time.time() - t0:.2f}s", flush=True)


if __name__ == "__main__":
    main()
