"""v1 完成動画 (out9) の音声と字幕の出るコマから実測した、チャンクごとの時刻。
音声は v1 をそのまま使うので合成し直さない。文言は shorts09/script.py と同じ。
(文番号, チャンク番号, 開始, 終了)"""
import importlib.util, os
_p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shorts09", "script.py")
_s = importlib.util.spec_from_file_location("script09", _p)
SC = importlib.util.module_from_spec(_s); _s.loader.exec_module(SC)

DUR = 1378 / 30
T = [
    (0, 0, 0.82, 2.26), (0, 1, 2.56, 3.98),
    (1, 0, 4.78, 5.88), (1, 1, 6.18, 6.77),
    (2, 0, 8.15, 8.55), (2, 1, 8.87, 10.11), (2, 2, 10.24, 11.18),
    (3, 0, 12.00, 12.77), (3, 1, 13.09, 13.50), (3, 2, 13.82, 14.77),
    (4, 0, 16.12, 16.88), (4, 1, 17.22, 19.02), (4, 2, 19.33, 20.42), (4, 3, 20.54, 21.20), (4, 4, 21.35, 22.25),
    (5, 0, 23.60, 24.62), (5, 1, 24.75, 25.73), (5, 2, 26.04, 26.75), (5, 3, 26.87, 27.98),
    (6, 0, 29.35, 29.78), (6, 1, 30.10, 31.00), (6, 2, 31.14, 32.12),
    (7, 0, 32.93, 33.90), (7, 1, 34.21, 35.75), (7, 2, 36.05, 37.19),
    (8, 0, 38.56, 39.81), (8, 1, 40.12, 40.79),
    (9, 0, 41.62, 42.95),
]
CH = [dict(sent=a, chunk=b, start=s, end=e, text=SC.SENTENCES[a][b][0], show=SC.SENTENCES[a][b][1]) for a, b, s, e in T]
assert [(c["sent"], c["chunk"]) for c in CH] == [(i, j) for i, x in enumerate(SC.SENTENCES) for j in range(len(x))]


def cs(si, ci=0):
    return next(c["start"] for c in CH if c["sent"] == si and c["chunk"] == ci)


SCENE_T = [0.0] + [cs(si) - 0.5 for si in SC.SCENE_START_SENT[1:]] + [DUR]
