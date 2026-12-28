"""公式ページの画面（Apple 2011年プレスリリース / OpenAI「Introducing ChatGPT」）を画像にする。
HTML と CSS を公式サイトから取得し、スクリプトを外して手元の Chromium で描画する（文言は書き換えない）。
使い方: python3 capture.py <raw_dir>   → apple-page.png / oai-page.png"""
import os, re, subprocess, sys, tempfile
from urllib.parse import urljoin
RAW = os.path.abspath(sys.argv[1])
PAGES = [("apple-page.png", "https://www.apple.com/newsroom/2011/10/04Apple-Launches-iPhone-4S-iOS-5-iCloud/", 900),
         ("oai-page.png", "https://openai.com/index/chatgpt/", 640)]
JS = """const{chromium}=require('playwright');(async()=>{const[,f,o,h]=process.argv,b=await chromium.launch(),p=await b.newPage({viewport:{width:430,height:+h},deviceScaleFactor:3});
await p.goto('file://'+f,{waitUntil:'domcontentloaded'});await p.waitForTimeout(1500);await p.screenshot({path:o});await b.close()})()"""


def get(u):
    return subprocess.run(["curl", "-sSfL", "-m", "40", "-A", "Mozilla/5.0", u], check=True, capture_output=True).stdout


for name, url, height in PAGES:
    with tempfile.TemporaryDirectory() as d:
        h = get(url).decode()
        links = dict.fromkeys(re.findall(r'<link[^>]+href="([^"]+\.css[^"]*)"', h))
        for i, c in enumerate(links):
            open(f"{d}/{i}.css", "wb").write(get(urljoin(url, c.replace("&amp;", "&"))))
            h = h.replace(c, f"{i}.css")
        h = re.sub(r"<script.*?</script>", "", h, flags=re.S)
        h = re.sub(r'<nav id="globalnav".*?</nav>', "", h, flags=re.S)  # スクリプト無しでは崩れる共通メニューを外す
        open(f"{d}/index.html", "w").write(h)
        subprocess.run(["node", "-e", JS, f"{d}/index.html", f"{RAW}/{name}", str(height)], check=True)
