"""キャラが部品・字幕の帯に重ならないかを調べる。動画を渡すと、#16 とキャラ周辺以外が同じか、音声が同一かも調べる。
使い方: python3 check.py <work_dir> [out_mp4]"""
import glob, hashlib, json, math, subprocess, sys
import numpy as np
from render import R, SRC, NQ, flask, os, Image

W, H = R.W, R.H
bad, box = 0, {}
rects = {}
for p in glob.glob(os.path.join(R.WORK, "ui", "*.rects.json")):
    rects.update(json.load(open(p)))
for n, rs in sorted(rects.items()):
    here = n.split(".")[0]
    pose, x, y, w = R.SPOTS[here]
    m = np.zeros((H, W), bool)
    for dy in (-19, -5, 0, 5):
        g = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        X, Y = R.pt(x, y)
        R.place(g, flask(pose, round(w * R.Z)), X, Y + dy)
        m |= np.asarray(g)[..., 3] > 100
    ys, xs = np.where(m)
    box[here] = (xs.min(), ys.min(), xs.max(), ys.max())
    k = int(m[1470:].sum())
    for a, b, c, d in rs:
        (x0, y0), (x1, y1) = R.pt(a, b), R.pt(c, d)
        k += int(m[max(0, round(y0)):round(y1), max(0, round(x0)):round(x1)].sum())
    bad += k
    if k or n.endswith("p0"):
        print(f"{n:9} overlap={k} x {xs.min()}-{xs.max()} y {ys.min()}-{ys.max()}")
print("重なり", bad)
if len(sys.argv) > 2:
    def frames(p):
        q = subprocess.Popen(["ffmpeg", "-v", "error", "-i", p, "-vf", "select=not(mod(n\\,10)),scale=540:960,format=gray", "-fps_mode", "vfr", "-f", "rawvideo", "-"], stdout=subprocess.PIPE)
        while len(b := q.stdout.read(540 * 960)) == 540 * 960:
            yield np.frombuffer(b, np.uint8).reshape(960, 540).astype(int)
    worst = (0, 0)
    for i, (a, b) in enumerate(zip(frames(SRC), frames(sys.argv[2]), strict=True)):
        d = np.abs(a - b)
        if i * 10 >= NQ:
            d[430:735, 130:400] = 0  # キャラの余白（元の動画の y 860-1470）
            # 全体の一部が揃って違えば部品のずれ。圧縮の揺れは数値が小さい
        worst = max(worst, (int(np.percentile(d, 99.9)), i * 10))
    print("キャラ周辺以外の輝度差 99.9%点の最大", worst)
    h = [hashlib.md5(subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-map", "0:a", "-c", "copy", "-f", "adts", "-"], capture_output=True).stdout).hexdigest() for p in (SRC, sys.argv[2])]
    print("音声ビット一致", h[0] == h[1], h[0])
    bad += h[0] != h[1] or worst[0] > 12
sys.exit(bad > 0)
