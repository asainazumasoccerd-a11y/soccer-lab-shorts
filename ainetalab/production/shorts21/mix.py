"""声＋効果音(コード生成)を -15 LUFS にそろえ、無音動画と合わせる。使い方: python3 mix.py <work_dir> <out_mp4>
圧縮・リミッターの設定は #9〜#16 と同じ。"""
import json, os, subprocess, sys, wave
import numpy as np
W, OUT = sys.argv[1:3]
p = lambda n: os.path.join(W, n)
DUR, EV, SR = json.load(open(p("timeline.json")))["duration"], json.load(open(p("events.json"))), 48000
with wave.open(p("voice.wav")) as w:
    v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768; vsr = w.getframerate()
n = round(DUR * SR)
mix = np.interp(np.arange(n) / SR, np.arange(len(v)) / vsr, v)
tt = np.arange(int(.22 * SR)) / SR
blip = (np.sin(2 * np.pi * 1320 * tt) * .6 + np.sin(2 * np.pi * 660 * tt) * .4) * np.exp(-tt * 45) * .05
ding = (np.sin(2 * np.pi * 1047 * tt) + .7 * np.sin(2 * np.pi * 1568 * np.maximum(tt - .07, 0)) * (tt > .07)) * np.exp(-tt * 18) * .05
for x, s in [(x, ding) for x in EV["ding"]] + [(x, blip) for x in EV["blip"]]:
    i = int(x * SR); mix[i:i + len(s)] += s[:max(0, n - i)]
with wave.open(p("mix.wav"), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())
def measure(f):
    e = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", f, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    e = e[e.rindex("Summary:"):]
    return float(e.split("I:")[1].split()[0]), float(e.split("Peak:")[1].split()[0])
gain = -15 - measure(p("mix.wav"))[0]
for _ in range(8):
    af = f"acompressor=threshold=-26dB:ratio=4:attack=2:release=90:knee=4,volume={gain:.2f}dB,aresample=192000,alimiter=limit=0.74:attack=1:release=60:level=false,aresample=48000"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", p("mix.wav"), "-af", af, p("norm.wav")], check=True)
    i, pk = measure(p("norm.wav"))
    if abs(i + 15) <= .2: break
    gain += -15 - i
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", p("silent.mp4"), "-i", p("norm.wav"), "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", OUT], check=True)
print("final LUFS/peak", measure(OUT))
