# v2 の音：声＋音楽＋効果音をすべてコードで作って混ぜる（笛だけ実録CC0）→ public/voice/16-v2.wav（48kHz ステレオ、約-15 LUFS）
import json, os, re, subprocess, wave
import numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); SR = 48000
T = json.load(open(f'{R}/src/v2/timing.json')); EV = json.load(open(f'{R}/public/voice/16-v2.events.json')); S = {l['id']: l['start'] for l in T['lines']}; EN = {l['id']: l['end'] for l in T['lines']}
D = T['duration']; N = int(D * SR); rng = np.random.default_rng(7)
mus = np.zeros((N + 4 * SR, 2)); fx = np.zeros_like(mus); wet = np.zeros_like(mus)
tt = lambda d: np.arange(int(d * SR)) / SR
def put(b, t, x, g=1, pan=0., rev=0.):
    i = int(t * SR); x = x[max(0, -i):]; i = max(0, i); x = x[:len(b) - i]; s = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * g; b[i:i + len(x)] += s
    if rev: wet[i:i + len(x)] += s * rev
def bandp(x, lo, hi): F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(F / (1 + (f / hi) ** 4) * (f / lo) ** 2 / (1 + (f / lo) ** 2), len(x))
noise = lambda d: rng.standard_normal(int(d * SR))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def pluck(m, d=1.1): t = tt(d); f = hz(m); return sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (3.2 + 2.6 * k)) / k ** 1.5 for k in (1, 2, 3, 4, 6)) * np.minimum(1, t / .003)
def pad(ms, d, a=.8, r=1.2, br=5): t = tt(d); e = np.minimum(1, t / a) * np.clip((d - t) / r, 0, 1); return e * sum(np.sin(2 * np.pi * hz(m) * k * t * (1 + dt) + k) / k ** 1.7 for m in ms for k in range(1, br + 1) for dt in (-.0018, .0018)) / len(ms) / 2
def kick(): t = tt(.32); return np.sin(2 * np.pi * (48 * t + 7.5 * (1 - np.exp(-t * 32)))) * np.exp(-t * 13)
def boom(d=1.8): t = tt(d); return np.sin(2 * np.pi * (38 * t + 5 * (1 - np.exp(-t * 14)))) * np.exp(-t * 2.8)
def hat(): return bandp(noise(.06), 7000, 14000) * np.exp(-tt(.06) * 70)
def clap(): return bandp(noise(.2), 900, 5000) * np.exp(-tt(.2) * 26)
def ball(g=1): t = tt(.16); return np.sin(2 * np.pi * (95 * t + 3.4 * (1 - np.exp(-t * 60)))) * np.exp(-t * 32) + .35 * bandp(noise(.16), 500, 3500) * np.exp(-t * 85)
def whoosh(d, lo=300, hi=3500, up=True): x = bandp(noise(d), lo, hi); u = tt(d) / d; return x * (u ** 2.5 if up else (1 - u) ** 2.5) * np.minimum(1, (1 - u) * 14)
# 夕方の空気：風と虫。視野が暗くなる間は消える
amb = bandp(noise(D), 150, 900) * .018 * (1 + .4 * np.sin(2 * np.pi * .13 * tt(D))[:N]); c = tt(D)
amb += np.sin(2 * np.pi * 4150 * c) * (np.sin(2 * np.pi * 23 * c) > 0) * (np.sin(2 * np.pi * .9 * c) > -.2) * .0035
gate = np.interp(c, [0, S['kid'] + .8, S['only'] - .1, EV['reveal'], EV['reveal'] + 1, S['cant'], S['cant'] + .3, S['ask'], D - .3, D], [1, 1, 0, 0, .8, .8, .1, .1, 1, 1]); put(fx, 0, amb * gate)
# 冒頭：明るい和音とプラック（Dメジャー系）
put(mus, 0, pad([50, 57, 62, 66, 69], S['kid'] + 1.4, .05, 1.6), .055, rev=.3)
for i, m in enumerate([78, 74, 81, 74, 78, 73, 76, 69]): put(mus, .05 + i * .5, pluck(m), .035, (-1) ** i * .4, .6)
put(fx, S['only'] - 1.7, whoosh(1.7, 80, 900), .16, rev=.3)
# その子の目：低音と心音だけ
put(fx, S['only'] - .02, boom(), .5, rev=.4); put(mus, S['only'], pad([38, 45], S['back'] - S['only'] + .3, .3, .3, 9), .075)
t = S['only'] + .55; g = .62
while t < EV['steal'] - .1: put(fx, t, kick(), .3); put(fx, t + .17, kick(), .19); t += g; g = max(.36, g * .9)
for i in range(3): put(mus, S['late'] + i * .02, pad([62 + i], EV['steal'] - S['late'], 1.6, .06, 7), .018 * (i + 1), i * .5 - .5, .4)
put(fx, EV['steal'], boom(1.2), .5, rev=.5); put(fx, EV['steal'], clap(), .3, rev=.8); put(fx, EV['steal'], ball(), .4)
# 巻き戻し：プラックを逆再生＋テープの上がり
d = S['before'] - S['back']; x = np.zeros(int((d + 1.2) * SR))
for i, m in enumerate([81, 78, 76, 74, 69, 66, 62, 57]): q = pluck(m); k = int(i * d / 8 * SR); x[k:k + len(q)] += q[:len(x) - k]
put(fx, S['back'] - .2, x[::-1][:int((d + .2) * SR)], .05, rev=.3); u = tt(d); put(fx, S['back'], np.sin(2 * np.pi * (300 * u + 420 * u ** 2)) * (np.sin(2 * np.pi * 19 * u) > 0) * np.minimum(1, (d - u) * 9), .022)
for i in range(int(d / .14)): put(fx, S['back'] + i * .14, bandp(noise(.02), 2500, 7000) * np.exp(-tt(.02) * 200), .16, (-1) ** i * .3)
# 静けさ → 顔を上げた瞬間に和音がひらく
put(mus, S['before'], pad([45, 52], EV['reveal'] - S['before'] + .2, .5, .2, 6), .06); put(fx, EV['reveal'] - .9, whoosh(.95, 400, 7000), .11, rev=.6)
put(mus, EV['reveal'], pad([43, 50, 59, 62, 66, 69, 74], S['drill'] - EV['reveal'], .06, 1.0, 7), .13, rev=.6); put(fx, EV['reveal'], boom(2.2), .34, rev=.4)
for i, m in enumerate([62, 66, 69, 74, 78, 81, 86, 90]): put(mus, EV['reveal'] + .03 + i * .075, pluck(m, 1.8), .06, i / 4 - .9, .9)
# 練習：軽いビート（118BPM）。呼び声の前後はすき間を空ける
B = 60 / 118; ch = [[50, 62, 66, 69], [47, 59, 62, 66], [43, 59, 62, 67], [45, 61, 64, 69]]
def groove(a, b, drums=True):
    n = 0; t = a
    while t < b - .05:
        hole = any(S[k] - .1 < t < EN[k] + .1 for k in ('haru', 'sota')); c4 = ch[(n // 4) % 4]
        if not hole:
            if drums: put(mus, t, kick(), .27); put(mus, t + B / 2, hat(), .1, .3); 
            if drums and n % 2: put(mus, t, clap(), .11, rev=.4)
            put(mus, t, pluck(c4[0] - 12, .5), .15)
            for j, k in enumerate((1, 3, 2, 3)): put(mus, t + j * B / 4, pluck(c4[k] + 12, .6), .034, (j - 1.5) * .35, .4)
        n += 1; t += B
groove(EV['goals'][0], S['drill'] - .02, False); groove(S['drill'], S['cant'] - .02)
# 見ていないと呼べない：また低音だけ → 声で分かる
put(fx, S['cant'], boom(1.4), .33, rev=.3); put(mus, S['cant'], pad([38, 45], S['voice'] - S['cant'] + .9, .1, .3, 8), .07); v = S['voice'] + .65
put(fx, v - .6, whoosh(.65, 400, 7000), .08, rev=.5); put(mus, v, pad([43, 50, 59, 62, 66, 74], S['ask'] - v + .2, .08, .9, 6), .1, rev=.5)
for i, m in enumerate([62, 69, 74, 78, 81]): put(mus, v + i * .08, pluck(m, 1.6), .055, i / 3 - .7, .9)
put(mus, S['ask'] + .3, pad([50, 57, 62, 66, 69], D - S['ask'] - .3, .3, .02), .06, rev=.3); [put(mus, S['ask'] + .5 + i * .12, pluck(m), .05, i * .3 - .4, .7) for i, m in enumerate([74, 78, 81, 86])]
# ボール・ゴールネット・笛
for t, hard in EV['kicks']: put(fx, t, ball(), .62 if hard else .42, rev=.12)
for t in EV['goals']: put(fx, t, bandp(noise(.5), 1200, 7000) * np.exp(-tt(.5) * 9), .2, rev=.4); put(fx, t, boom(.7), .2); [put(fx, t + .04 + i * .06, pluck(m, 1.), .07, rev=.7) for i, m in enumerate([74, 78, 81, 86])]
w = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{R}/assets/whistle/218318_splicesound_referee-whistle-blow-gymnasium.wav', '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout, '<i2') / 32768
o = np.argmax(np.abs(w) > .1 * np.abs(w).max()); w = w[o:o + int(.42 * SR)] * np.clip((.42 - tt(.42)) / .08, 0, 1); put(fx, S['drill'] - .5, w / np.abs(w).max(), .16, rev=.3)
# 残響（指数減衰のノイズを畳み込む）
L = len(wet) + 2 * SR; ir = rng.standard_normal((2 * SR, 2)) * np.exp(-tt(2.) * 3.6)[:, None]; ir = np.stack([bandp(ir[:, k], 200, 5000) for k in (0, 1)], 1); ir /= np.sqrt((ir ** 2).sum(0))
rv = np.stack([np.fft.irfft(np.fft.rfft(wet[:, k], L) * np.fft.rfft(ir[:, k], L), L) for k in (0, 1)], 1)[:len(wet)]
v = np.load(f'{R}/public/voice/16-v2.voice.npy').astype(float); v = np.pad(v, (0, len(mus) - len(v)))
for l in T['lines']: # 選手とコーチの声には外の響きを足す
    if l['who'] != 'N': a, b = int(l['start'] * SR), int(l['end'] * SR); x = v[a:b] * 1.15; v[a:b] = x; [put(fx, l['start'] + dl, x, gg, pn) for dl, gg, pn in ((.09, .22, -.6), (.17, .14, .6), (.29, .08, 0))]
k = int(.03 * SR); e = np.convolve(np.abs(v), np.ones(k) / k, 'same'); on = np.clip(e / .03, 0, 1); k = int(.18 * SR); on = np.convolve(on, np.ones(k) / k, 'same'); duck = 1 - .55 * on
y = (mus + rv * .8) * duck[:, None] * 1.25 + fx * (1 - .25 * on)[:, None] + v[:, None] * 1.0; y = y[:N]; y[-int(.03 * SR):] *= np.linspace(1, 0, int(.03 * SR))[:, None]
raw = f'{R}/public/voice/16-v2.raw.wav'; out = f'{R}/public/voice/16-v2.wav'; y *= .5 / np.abs(y).max()
with wave.open(raw, 'wb') as f: f.setparams((2, 2, SR, 0, 'NONE', '')); f.writeframes((y * 32767).astype('<i2').tobytes())
I = lambda p: float(re.findall(r'I:\s+(-?[\d.]+) LUFS', subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', p, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr)[-1])
g = 0
for _ in range(3): g += -15 - I(out if _ else raw); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', raw, '-af', f'volume={g:.2f}dB,alimiter=limit=0.84:level=false:attack=3:release=60', '-ar', str(SR), out])
os.remove(raw); print('LUFS', I(out), 'gain', round(g, 1)); sg = lambda a: 20 * np.log10(np.sqrt(np.mean(a[:N][on[:N] > .5] ** 2)) + 1e-9); print('声/それ以外 dB', round(sg(v), 1), round(sg((y / (.5 / 1)).sum(1) * 0 + ((mus + rv * .8) * duck[:, None] * 1.25 + fx * (1 - .25 * on)[:, None])[:N].mean(1)), 1))
