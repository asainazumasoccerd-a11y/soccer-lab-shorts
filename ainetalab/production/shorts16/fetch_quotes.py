"""OpenAI公式発表ページに埋め込みの公式デモ映像（Vimeo、所有者 OpenAI）を取得し、使う区間だけ30fpsの連番にする（#16 だけの例外。生ファイルはコミットしない）
出典: https://openai.com/index/introducing-gpt-live-1-2/   使い方: python3 fetch_quotes.py <work_dir> [名前...]"""
import base64, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin

PAGE = "https://openai.com/index/introducing-gpt-live-1-2/"
VIDEOS = {  # 名前: Vimeo の ID と、発表ページの埋め込みURLにある h
    "live": ("1256367054", "8c7fb239cd"),     # Live Video in ChatGPT Voice
    "bay": ("1256546185", "4713576429"),      # Exploring a bay view with ChatGPT
    "pancake": ("1256506725", "ea4d102828"),  # Making pancakes with ChatGPT
    "menu": ("1256506722", "23c96ffe6d"),     # Translating a menu with ChatGPT
}


def get(url):
    return subprocess.run(["curl", "-sSfL", "--compressed", "--retry", "3", "-m", "90", "-A", "Mozilla/5.0", "-e", PAGE, url], check=True, capture_output=True).stdout


def fetch(name, work):
    raw, out = os.path.join(work, "raw", name + ".mp4"), os.path.join(work, "clips", name)
    if not os.path.exists(raw):
        i, h = VIDEOS[name]
        s = get(f"https://player.vimeo.com/video/{i}?h={h}").decode()
        cfg = json.JSONDecoder().raw_decode(s, re.search(r"playerConfig\s*=\s*", s).end())[0]
        assert cfg["video"]["owner"]["name"] == "OpenAI", cfg["video"]["owner"]
        cd = cfg["request"]["files"]["dash"]["cdns"]["akfire_interconnect_quic"]
        url = cd.get("avc_url") or cd["url"]
        d = json.loads(get(url))
        vs = [v for v in d["video"] if v["codecs"].startswith("avc") and v["height"] <= 1080]
        v = max(vs, key=lambda v: (v["height"], v["bitrate"]))
        base = urljoin(urljoin(url, d.get("base_url", "")), v.get("base_url", ""))
        with ThreadPoolExecutor(6) as ex:
            seg = list(ex.map(lambda x: get(urljoin(base, x["url"])), v["segments"]))
        os.makedirs(os.path.dirname(raw), exist_ok=True)
        with open(raw + ".part", "wb") as f:
            f.write(base64.b64decode(v["init_segment"])); f.writelines(seg)
        os.rename(raw + ".part", raw)
    if not os.path.exists(os.path.join(out, "done")):
        os.makedirs(out, exist_ok=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-an", "-vf", "fps=30", "-q:v", "2", os.path.join(out, "%05d.jpg")], check=True)
        open(os.path.join(out, "done"), "w").close()
    print("ready", name, len(os.listdir(out)) - 1)


if __name__ == "__main__":
    with ThreadPoolExecutor(2) as ex:
        list(ex.map(lambda n: fetch(n, sys.argv[1]), sys.argv[2:] or VIDEOS))
