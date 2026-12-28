"""3D部分の描画。 python render.py --out DIR [--frames 1,30] [--scale 75] [--samples 4]"""
import argparse, math, os, time
import bpy
import numpy as np
from mathutils import Matrix, Vector
import film
from mascot import COL, Ball, Mascot, lin

RAD = math.radians
COL["ref"] = "#D2B94E"                                              # 審判の服
KIT = dict(hero=("green", "07"), opp=("red", "11"), opp2=("red", "10"), opp3=("red", "17"), mate=("navy", "17"), passer=("navy", "10"),
           coach=("coach", ""), parent=("parent", ""), ref=("ref", ""))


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
    o = bpy.data.objects.new("key", l); sc.collection.objects.link(o); o.rotation_euler = Vector((-6, 7, -13)).to_track_quat("-Z", "Y").to_euler()
    l = bpy.data.lights.new("fill", "AREA"); l.shape = "DISK"; l.size = 8; l.energy = 420; l.color = lin("#EAF2F5")[:3]; l.use_shadow = False
    o = bpy.data.objects.new("fill", l); sc.collection.objects.link(o); o.location = (10, -12, 8)
    o.rotation_euler = (Vector((0, -1, 1.5)) - o.location).to_track_quat("-Z", "Y").to_euler()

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
    # コーナーが原点。ゴールライン（y=0, x>0）、タッチライン（x=0, y<0）、コーナーアーク、ペナルティーエリア。線の幅は LINE
    hw = film.LINE / 2; on = lambda v: step(v, -.008, .008); both = lambda *v: v[0] if len(v) == 1 else mth("MULTIPLY", v[0], both(*v[1:]))
    neg = lambda v: mth("MULTIPLY", v, -1); inx, iny = on(mth("ADD", x, hw)), on(mth("SUBTRACT", hw, y))
    rad = mth("SQRT", mth("ADD", mth("POWER", x, 2), mth("POWER", y, 2)))
    ls = [both(line(y, hw), inx), both(line(x, hw), iny), both(line(mth("SUBTRACT", rad, film.R - hw), hw - .007), inx, iny)]
    gx = sum(film.GOAL) / 2; box = mth("MAXIMUM", mth("SUBTRACT", mth("ABSOLUTE", mth("SUBTRACT", x, gx)), 14), mth("SUBTRACT", neg(y), 12)); ls.append(both(line(box, hw), iny))
    m_ = ls[0]
    for v in ls[1:]: m_ = mth("MAXIMUM", m_, v)
    col = mix(m_, col, "#F6F5EE")
    nt.links.new(col, b.inputs["Base Color"])
    haze = "#EFECE4"
    em = N_("ShaderNodeEmission"); em.inputs[0].default_value = lin(haze); ms = N_("ShaderNodeMixShader")
    far = mth("SQRT", mth("ADD", mth("POWER", mth("SUBTRACT", x, 14), 2), mth("POWER", mth("ADD", y, 12), 2)))
    nt.links.new(step(far, 36, 62), ms.inputs[0]); nt.links.new(b.outputs[0], ms.inputs[1]); nt.links.new(em.outputs[0], ms.inputs[2])
    nt.links.new(ms.outputs[0], nt.nodes["Material Output"].inputs[0]); g.data.materials.append(m)

    # 遠くの丸い木立とゴール: 首を振ったとき、景色が流れて向きが分かるように
    rng = np.random.default_rng(7)
    mats = [flat(f"tree{i}", c)[0] for i, c in enumerate(("#CBD6C5", "#C0CEBB", "#D3DCCD"))]
    for i in range(46):
        a = i / 46 * math.tau + rng.uniform(-.05, .05); d = rng.uniform(50, 57); s = rng.uniform(2.8, 5.0)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1, location=(14 + math.sin(a) * d, -12 - math.cos(a) * d, s * .55))
        t = bpy.context.object; t.scale = (s * 1.15, s * 1.15, s); t.data.materials.append(mats[i % 3]); t.visible_shadow = False
        for p in t.data.polygons: p.use_smooth = True
    white, _ = flat("post", "#FAF8F2")
    g0, g1 = film.GOAL; Hg, D = 5.2, 3.2
    for a, c, q in (((g0, 0, 0), (g0, 0, Hg), .15), ((g1, 0, 0), (g1, 0, Hg), .15), ((g0, 0, Hg), (g1, 0, Hg), .15), ((g0, D, 0), (g0, 0, Hg), .06), ((g1, D, 0), (g1, 0, Hg), .06), ((g0, D, 0), (g1, D, 0), .06)):
        a, c = Vector(a), Vector(c)
        bpy.ops.mesh.primitive_cylinder_add(radius=q, depth=(c - a).length + .2, location=(a + c) / 2, rotation=(c - a).to_track_quat("Z", "Y").to_euler())
        bpy.context.object.data.materials.append(white)
    # コーナーフラッグ: ポストは動かない。布だけ少し揺らす
    def solid(name, c, rough=.6):
        m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = lin(c); b.inputs["Roughness"].default_value = rough; return m
    bpy.ops.mesh.primitive_cylinder_add(radius=.075, depth=4.9, location=(0, 0, 2.45)); p = bpy.context.object; p.data.materials.append(solid("pole", "#F4F1E4"))
    for q in p.data.polygons: q.use_smooth = True
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.11, location=(0, 0, 4.93)); bpy.context.object.data.materials.append(p.data.materials[0])
    me = bpy.data.meshes.new("flag"); nx, nz = 15, 9; me.from_pydata([(0, 0, 0)] * (nx * nz), [], grid(nx, nz)); me.materials.append(solid("flag", "#DE7B3C", .8)); me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    flag = bpy.data.objects.new("flag", me); sc.collection.objects.link(flag)
    # コーナーエリア（黄色の光）
    th = np.linspace(0, math.pi / 2, 40); rs = np.linspace(0, film.R, 14); co = np.array([[r_ * math.cos(u), -r_ * math.sin(u), .02] for r_ in rs for u in th])
    mt, k1 = flat("area", "#FFCF33", 1.02, "attr"); area = mesh("area", co, grid(14, 40), mt, np.repeat(np.linspace(.42, .62, 14), 40))
    c = bpy.data.cameras.new("c"); c.sensor_fit = "VERTICAL"; c.sensor_height = 24; c.clip_end = 200
    co = bpy.data.objects.new("c", c); sc.collection.objects.link(co); sc.camera = co
    return sc, co, flag, area, k1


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
    sc, co, flag, area, k1 = build(a.samples, a.scale)
    M, ball = {}, Ball(film.BR); more = [Ball(film.BR) for _ in range(2)]; os.makedirs(a.out, exist_ok=True)
    for f in [int(x) for x in a.frames.split(",")] if a.frames else range(film.N):
        t0 = time.time(); s = film.frame(f) if f >= 0 else film.thumb()      # -1 はサムネイル
        for k, P in s["actors"].items():
            if k not in M: M[k] = Mascot(k, *KIT[k])
            M[k].pose(P)
        for k, m in M.items(): show(m, k in s["actors"])
        c = s["cam"]; co.location = c["pos"]; co.rotation_euler = Vector(c["to"] - c["pos"]).to_track_quat("-Z", "Y").to_euler()
        co.data.lens = 12 / math.tan(RAD(c["vfov"]) / 2); co.data.clip_start = .15
        r, d = film.roll_angle(f); b = s["ball"]
        ball.ob.matrix_world = Matrix.Translation((*b, .33)) @ Matrix.Rotation(r, 4, Vector((-d[1], d[0], 0))) @ Matrix.Rotation(.6, 4, Vector((1, .3, .5)).normalized())
        for i, o in enumerate(more):
            o.ob.hide_render = i >= len(s["balls"])
            if i < len(s["balls"]): o.ob.matrix_world = Matrix.Translation((*s["balls"][i], film.BR)) @ Matrix.Rotation(1.1 + i, 4, Vector((.4, 1, .2)).normalized())
        area.hide_render = s["area"] < .01; k1.default_value = s["area"]
        T = max(0, f) / film.FPS; u, v = np.meshgrid(np.linspace(0, 1, 15), np.linspace(0, 1, 9), indexing="ij"); w = .13 * u * np.sin(5.2 * u - 4.2 * T + .8 * v)
        d = np.array([.94, .34]); fl = np.stack([.07 * d[0] + 1.55 * u * d[0] - w * d[1], .07 * d[1] + 1.55 * u * d[1] + w * d[0], 4.75 - 1.05 * v - .08 * u ** 2], -1)
        flag.data.vertices.foreach_set("co", fl.astype(np.float32).ravel()); flag.data.update()
        sc.render.filepath = os.path.join(a.out, f"f{f:04d}.png" if f >= 0 else "thumb.png"); bpy.ops.render.render(write_still=True)
        print(f"FRAME {f} {time.time() - t0:.2f}s", flush=True)


if __name__ == "__main__":
    main()
