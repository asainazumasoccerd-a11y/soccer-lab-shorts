"""背景のマグカップにある店名風の文字を、左右の陶器の色でならして消す（素材の原本は変えない）。使い方: python3 bgfix.py <work_dir>"""
import sys
import numpy as np
from PIL import Image
f = sys.argv[1] + "/bg/bg-desk-evening.jpg"
a = np.asarray(Image.open(f).convert("RGB"), np.float32).copy()
x0, x1, y0, y1 = 926, 974, 1321, 1361
L, R = a[y0:y1, x0 - 5:x0].mean(1), a[y0:y1, x1:x1 + 5].mean(1)
sm = lambda v: np.stack([np.convolve(np.pad(v[:, c], 4, "edge"), np.ones(9) / 9, "valid") for c in range(3)], 1)
k = np.linspace(0, 1, x1 - x0)[None, :, None]
g = np.random.default_rng(0).normal(0, 1.5, (y1 - y0, x1 - x0, 1))
a[y0:y1, x0:x1] = sm(L)[:, None] * (1 - k) + sm(R)[:, None] * k + g
Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(f, quality=96)
