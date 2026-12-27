"""描画前の動きの検査: 人どうしの間隔、走る速さ、ボールと靴の重なり"""
import itertools, numpy as np, film
from mascot import Mascot
import render
M = {}; worst = {}; gap = {}; sp = {}; prev = None; floor = {}
for f in range(film.N):
    s = film.frame(f); n = s["shot"]; A = {k: v for k, v in s["actors"].items() if not (k == "hero" and s["eye"] is not None)}
    for a, b in itertools.combinations(A, 2):
        d = float(np.hypot(*(np.array(A[a]["pos"][:2]) - np.array(A[b]["pos"][:2])))) / ((A[a]["scale"] + A[b]["scale"]) / 2)
        if d < worst.get((n, a, b), (9,))[0]: worst[n, a, b] = (round(d, 2), f)
    b = np.array([*s["ball"], .33])
    for k, P in A.items():
        if k not in M: M[k] = Mascot(k, *render.KIT[k])
        if np.hypot(*(np.array(P["pos"][:2]) - b[:2])) > 2.2: continue
        for l in M[k].limbs: M[k].leg(l, P)
        v = np.vstack([np.array([q.co for q in p.ob.data.vertices]) for l in M[k].limbs for p, _ in l["shoe"][:2]])
        g = float(np.linalg.norm(v - b, axis=1).min() - .33)
        if g < gap.get((n, k), (9,))[0]: gap[n, k] = (round(g, 3), f)
    if prev and prev[0] == n: 
        v = float(np.hypot(*(s["ball"] - prev[1]))) * 30
        if v > sp.get(n, (0,))[0]: sp[n] = (round(v, 1), f)
    prev = (n, s["ball"])
print("間隔(1.7未満で体が接触)", {k: v for k, v in worst.items() if v[0] < 2.2}); print("靴とボールのすき間", gap); print("ボール最高速", sp)
