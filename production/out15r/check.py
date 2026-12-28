"""描画前の検査: 足とラインの位置関係（判定の正しさ）、人どうしの間隔、尺と台詞の重なり。 python check.py [WORKフォルダ]"""
import itertools, json, sys
import numpy as np, film
E = film.LINE / 2


def where(k, t):
    """ライン（y=±E）に対する各足。前=ラインより前に全体がある"""
    r = {}
    for s, (x, heel, toe, z) in film.KP[k].feet(t).items():
        r[s] = "前" if heel < -E else "後ろ" if toe > E else "真上" if z > .05 else "触れている"
    return r


ok = lambda r: any(v != "前" for v in r.values())
C = film.CASE
for name, k, t, want in (("冒頭: コーチが指摘する時", "watch", 1.3, 0), ("問題: 蹴った瞬間", "kick", film.TK, 0), ("判定1", "judge", C[0] + 2, 1), ("判定2", "judge", C[1] + 1.5, 1), ("判定3", "judge", C[2] + 1, 1), ("判定4", "judge", C[3] + 2, 0), ("蹴った後: 蹴った瞬間", "after", film.TA, 1), ("蹴った後: 止めた時", "after", film.TA + film.FLY, 0)):
    r = where(k, t); assert ok(r) == bool(want), (name, r); print(name, r, "→", "OK" if ok(r) else "両足とも前")
w = {}
for f in range(film.N):
    s = film.frame(f); A = s["actors"]
    for a, b in itertools.combinations(A, 2):
        d = float(np.hypot(*(np.array(A[a]["pos"][:2]) - np.array(A[b]["pos"][:2])))) / ((A[a]["scale"] + A[b]["scale"]) / 2)
        if d < w.get((s["shot"], a, b), (99,))[0]: w[s["shot"], a, b] = (round(d, 2), f)
print("間隔（1.7未満で体が接触）", {k: v for k, v in w.items() if v[0] < 3})
if len(sys.argv) > 1:
    V = json.load(open(f"{sys.argv[1]}/voice/voice.json")); L = [(k, film.START[n] + a, film.START[n] + a + V[k]["d"]) for n, _, l in film.SHOTS for k, a in l]
    for (a, _, e), (b, s, _) in zip(L, L[1:]): assert e < s, (a, b)
    print("台詞の重なりなし。最後の台詞の終わり", round(L[-1][2], 2), "/ 尺", round(film.TOTAL, 2))
