"""全フレームの幾何チェック: ボールと靴のすき間、靴の床へのめり込み、相手と主役の距離"""
import math
import numpy as np
import scene
from mascot import Mascot

scene.build_stage(1, 10)
h, o = Mascot("h"), Mascot("o", "red", "11")
c, s = math.cos(scene.HERO_YAW), math.sin(scene.HERO_YAW)


def shoes(m):
    out = []
    for L in m.limbs:
        for p, v in L["shoe"]:
            a = np.empty(len(v) * 3, np.float32); p.ob.data.vertices.foreach_get("co", a); out.append(a.reshape(-1, 3))
    return np.vstack(out)


gap, floor = [], []
for f in range(scene.N):
    t = f / scene.FPS
    h.pose(scene.hero_pose(t)); o.pose(scene.opp_pose(t))
    q = scene.ball_local(t); b = np.array([q[0] * c - q[1] * s, q[0] * s + q[1] * c, .33])
    H = shoes(h)
    gap.append(np.linalg.norm(H - b, axis=1).min() - .33); floor.append(min(H[:, 2].min(), shoes(o)[:, 2].min()))
gap, floor = np.array(gap), np.array(floor)
for f in range(93, 113):
    print(f, round(float(gap[f]), 3), end=" | ")
print("\nmin gap", gap.min(), gap.argmin(), "min floor", floor.min(), floor.argmin())
