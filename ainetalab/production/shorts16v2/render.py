"""Shorts #16 v2: #16 の映像のキャラクターだけをフラスコ型に差し替える。場面・字幕・図解は ../shorts16/render.py をそのまま使う。
引用映像の区間は out16 の完成動画のコマをそのまま使い、音声は out16 の音声トラックを無変換でコピーする。
使い方: python3 render.py <work_dir> <out_mp4> [--stills t1,t2,...]"""
import os, subprocess, sys
from functools import lru_cache
from multiprocessing import Pool

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "shorts16"))
import importlib.util
_sp = importlib.util.spec_from_file_location("render16", os.path.join(HERE, "..", "shorts16", "render.py"))
R = importlib.util.module_from_spec(_sp)
_sp.loader.exec_module(R)
from PIL import Image, ImageFilter

SRC = os.path.join(R.ROOT, "out16", "ainetalab-gptlive-news-shorts.mp4")
CHAR = os.path.join(R.ROOT, "assets-v4", "character")
NQ = next(n for n in range(10 ** 4) if n / R.FPS >= R.QUOTES[-1][1])  # 引用映像のコマ数

# 置き場所: (ポーズ, 表示面での中心x, 中心y, 高さ)。ポーズの割り当ては #16 と同じ
R.SPOTS = {
    "news": ("surprise", 186, 438, 106),
    "turn": ("think", 186, 416, 148),
    "dup": ("point", 186, 438, 106),
    "yoga": ("surprise", 186, 439, 100),
    "call": ("normal", 186, 437, 106),
    "cam": ("point", 186, 439, 100),
    "plan": ("think", 186, 431, 116),
    "end": ("wave", 186, 437, 106),
}


@lru_cache(None)
def flask(name, height):
    """透過済みのフラスコ。height は本体（星の先〜靴底）の表示の高さ。中心は胴体に合わせる"""
    im = Image.open(os.path.join(CHAR, f"flask-{name}.png")).convert("RGBA")
    k = height / 1440
    im = im.crop((690 - 640, 157 - 80, 690 + 640, 1597 + 80))  # 胴体の中心 x=690
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    sh = Image.new("RGBA", im.size, R.NAVY + (0,))
    r = max(3, height // 50)
    sh.putalpha(im.getchannel("A").filter(ImageFilter.GaussianBlur(r)).point(lambda v: int(v * .32)))
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.alpha_composite(sh, (0, r // 2))
    out.alpha_composite(im)
    return out


R.jolly = flask


def frame(n):
    return R.compose(n / R.FPS).tobytes()


def still(t):
    R.compose(t).save(os.path.join(R.WORK, f"still_{t:05.2f}.png"))


def main(out):
    n, size = round(R.DUR * R.FPS), R.W * R.H * 3
    dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", SRC, "-frames:v", str(NQ), "-vf", "scale=in_color_matrix=bt709", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{R.W}x{R.H}", "-r", str(R.FPS), "-i", "-",
                           "-i", SRC, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
                           "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-vf", "scale=out_color_matrix=bt709",
                           "-c:a", "copy", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    for _ in range(NQ):
        b = dec.stdout.read(size)
        assert len(b) == size
        ff.stdin.write(b)
    dec.wait()
    with Pool(os.cpu_count()) as pool:
        for buf in pool.imap(frame, range(NQ, n), chunksize=6):
            ff.stdin.write(buf)
    ff.stdin.close()
    assert ff.wait() == 0
    print("done", out, n, "quote frames", NQ)


if __name__ == "__main__":
    if len(sys.argv) > 3 and sys.argv[3] == "--stills":
        with Pool(os.cpu_count()) as pool:
            pool.map(still, [float(x) for x in sys.argv[4].split(",")])
    else:
        main(sys.argv[2])
