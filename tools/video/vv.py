"""VOICEVOX：台本の読み確認(kana) と WAV 書き出し(synth)"""
import json, re, sys, urllib.request, urllib.parse, os
API = "http://127.0.0.1:50021"
def req(path, data=None, ctype="application/json"):
    r = urllib.request.Request(API + path, data=data, method="POST" if data is not None or "query" in path or "synth" in path else "GET")
    if data is not None: r.add_header("Content-Type", ctype)
    return urllib.request.urlopen(r).read()
def sid():
    for s in json.loads(req("/speakers")):
        if s["name"] == "玄野武宏":
            return [x["id"] for x in s["styles"] if x["name"] == "ノーマル"][0]
def lines(movie):
    body = open(movie, encoding="utf-8").read().split("def shots():")[1].split("SFX = ")[0]
    return [m for m in re.findall(r'\("([^"]+)", "', body)]
mode, movie = sys.argv[1], sys.argv[2]
sp = sid(); L = lines(movie)
if mode == "text":
    print("\n".join(L))
for i, t in enumerate(L, 1):
    if mode == "text": break
    q = json.loads(req(f"/audio_query?speaker={sp}&text=" + urllib.parse.quote(t), b""))
    if mode == "kana":
        print(f"{i:02d} {t}\n   {q['kana']}")
    else:
        q["speedScale"] = 1.1
        wav = req(f"/synthesis?speaker={sp}", json.dumps(q).encode())
        os.makedirs(sys.argv[3], exist_ok=True)
        open(os.path.join(sys.argv[3], f"{i:03d}.wav"), "wb").write(wav)
if mode == "synth": print("speaker", sp, "lines", len(L))
