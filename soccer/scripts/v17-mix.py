# 17本目の音：声＋音楽＋効果音をすべてコードで作って混ぜる（笛だけ実録CC0。実写・外部音源の追加なし）→ public/voice/17-feet.wav（48kHz ステレオ、約-15 LUFS）
import json, os, re, subprocess, wave
import numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); SR = 48000
T = json.load(open(f'{R}/src/v17/timing.json')); EV = json.load(open(f'{R}/public/voice/17-feet.events.json')); S = {l['id']: l['start'] for l in T['lines']}; EN = {l['id']: l['end'] for l in T['lines']}
D = T['duration']; N = int(D * SR); rng = np.random.default_rng(17)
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
def step(g=1): t = tt(.2); return np.sin(2 * np.pi * (70 * t + 2.2 * (1 - np.exp(-t * 50)))) * np.exp(-t * 26) * .8 + bandp(noise(.2), 900, 6000) * np.minimum(1, t / .012) * np.exp(-t * 24) * .8
def slam(): t = tt(.7); return np.sin(2 * np.pi * (52 * t + 4.5 * (1 - np.exp(-t * 40)))) * np.exp(-t * 7) + .7 * bandp(noise(.7), 250, 3200) * np.exp(-t * 22) + .16 * sum(np.sin(2 * np.pi * f * t) for f in (311, 467, 733)) * np.exp(-t * 9)
def chime(b, t, ms, g=.06, d=.06): [put(b, t + i * d, pluck(m, 1.7), g, i / max(1, len(ms) - 1) * 1.4 - .7, .9) for i, m in enumerate(ms)]
c = tt(D); e = EV
# 夜の校庭の空気。暗くなる場面では消える
amb = bandp(noise(D), 150, 900)[:len(c)] * .016 + np.sin(2 * np.pi * 3900 * c) * (np.sin(2 * np.pi * 19 * c) > 0) * (np.sin(2 * np.pi * .7 * c) > -.1) * .003
put(fx, 0, amb * np.interp(c, [0, S['sign'], S['feet'] - .2, e['T_RUN'], e['T_RUN'] + .5, D], [1, 1, 0, 0, 1, 1]))
# 冒頭：踏み出す足 → 扉があく → 声 → 声が届くころに閉まる
put(fx, e['T_STEP0'], step(), .75, .3, .25); put(fx, e['T_STEP0'] - .12, whoosh(.3, 500, 6000), .07, -.4, .5); chime(mus, e['T_STEP0'], [74, 81, 86], .05)
put(mus, 0, pad([38, 45, 53, 57], e['T_SHUT'] + .1, .05, .1, 6), .06, rev=.2); n = 0; t = EN['shout'] + .1
while t < e['T_SHUT'] - .05: put(fx, t, hat(), .16, (-1) ** n * .3); t += max(.07, .2 - n * .012); n += 1
u = tt(e['T_SHUT'] - EN['shout']); put(fx, EN['shout'], bandp(rng.standard_normal(len(u)), 90, 700) * (u / u[-1]) ** 1.5, .12)
put(fx, e['T_SHUT'], slam(), .62, -.2, .45); put(fx, e['T_STEAL'], ball(), .5); put(fx, e['T_STEAL'], boom(1.1), .4, rev=.4); put(mus, S['shut'], pad([37, 44, 52], S['sign'] - S['shut'], .1, .3, 7), .06)
# 巻き戻し
a = S['sign'] - .25; d = 1.5; x = np.zeros(int((d + 1.2) * SR))
for i, m in enumerate([81, 77, 74, 69, 65, 62, 57]): q = pluck(m); k = int(i * d / 7 * SR); x[k:k + len(q)] += q[:len(x) - k]
put(fx, a, x[::-1][:int(d * SR)], .05, rev=.3); u = tt(d); put(fx, a, np.sin(2 * np.pi * (260 * u + 300 * u ** 2)) * (np.sin(2 * np.pi * 21 * u) > 0) * np.minimum(1, (d - u) * 9), .02)
# 相手の足 → ボールだけの視界：低音と心音。目を上げるまで音も狭い
put(fx, S['feet'] - .16, boom(), .5, rev=.4); put(mus, S['feet'] - .1, pad([38, 45], S['only'] - S['feet'], .2, .3, 9), .075); put(mus, S['only'] - .12, pad([36, 43], e['T_FOOT'] - S['only'] + .1, .3, .1, 5), .07)
t = S['only'] + .1
while t < e['T_FOOT'] - .35: put(fx, t, kick(), .27); put(fx, t + .17, kick(), .16); t += .74
put(fx, S['up'] + .55, whoosh(.8, 300, 5000), .08, rev=.6); put(mus, S['up'] + 1.2, pad([57, 64, 69], e['T_FOOT'] - S['up'] - 1.1, .5, .05, 5), .04, rev=.5)
# 1歩 → 時間が止まる → 扉
put(fx, e['T_FOOT'], step(), 1.0, .25, .5); put(fx, e['T_FOOT'], boom(2.0), .42, rev=.5); chime(mus, e['T_FOOT'], [86], .05); put(mus, e['T_FOOT'] + .1, pad([62, 69, 76], e['T_OPEN'] - e['T_FOOT'], .4, .1, 3), .035, rev=.8)
put(fx, e['T_OPEN'] - .7, whoosh(.75, 400, 7000), .12, rev=.6); put(mus, e['T_OPEN'], pad([43, 50, 59, 62, 66, 69, 74], S['drill'] - e['T_OPEN'], .05, .7, 7), .12, rev=.6); put(fx, e['T_OPEN'], boom(1.6), .3, rev=.4); chime(mus, e['T_OPEN'], [62, 66, 69, 74, 78, 81, 86], .06)
# 走り出してからは軽いビート（124BPM）
B = 60 / 124; ch = [[50, 62, 66, 69], [55, 62, 67, 71], [47, 59, 62, 66], [45, 61, 64, 69]]
def groove(a, b, full=True):
    n = 0; t = a
    while t < b - .05:
        c4 = ch[(n // 4) % 4]; put(mus, t, kick(), .27); put(mus, t + B / 2, hat(), .1, .3); put(mus, t + B * .75, hat(), .05, -.3)
        if n % 2: put(mus, t, clap(), .11, rev=.4)
        put(mus, t, pluck(c4[0] - 12, .5), .15)
        if full: [put(mus, t + j * B / 4, pluck(c4[k] + 12, .6), .032, (j - 1.5) * .35, .4) for j, k in enumerate((1, 2, 3, 2))]
        n += 1; t += B
groove(e['T_RUN'], S['after'] - .1); put(mus, S['after'] - .1, pad([43, 50, 59, 62, 66], S['again'] - S['after'], .1, .6, 6), .08, rev=.5)
put(fx, e['T_FOOT2'], step(), .7, .2, .3); chime(mus, e['T_FOOT2'], [74, 81, 86], .05); put(fx, e['T_FAKE'], step(), .5, -.2, .2); put(fx, e['T_FAKE'] + .1, slam(), .2, -.3, .3); put(fx, e['T_REAL'], step(), .75, .2, .3); chime(mus, e['T_REAL'], [74, 81, 86], .05)
# もう一度：最後の和音は冒頭の和音へつながる
put(mus, S['again'] - .3, pad([38, 45, 53, 57], D - S['again'] + .35, .6, .01, 6), .06, rev=.2); put(fx, S['again'] - .3, whoosh(.35, 300, 5000), .08, rev=.4); put(fx, L2, boom(1.0), .25) if (L2 := next(l for l in T['lines'] if l['id'] == 'watch')['cap'][1]['start']) else None
# 足音・ボール・得点・笛
for t, i in e['steps']:
    if min(abs(t - e[k]) for k in ('T_STEP0', 'T_FOOT', 'T_FOOT2', 'T_FAKE', 'T_REAL')) > .08: put(fx, t, step(), .1 if i == 0 else .13, .2 if i else -.1)
for t in e['kicks']: put(fx, t, ball(), .42, rev=.12)
for k in ('T_LINE', 'T_LINE2', 'T_LINE3', 'T_LINE4'): put(fx, e[k], boom(.7), .22); chime(fx, e[k] + .02, [74, 78, 81, 86], .08)
w = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{R}/assets/whistle/218318_splicesound_referee-whistle-blow-gymnasium.wav', '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout, '<i2') / 32768
o = np.argmax(np.abs(w) > .1 * np.abs(w).max()); w = w[o:o + int(.36 * SR)] * np.clip((.36 - tt(.36)) / .08, 0, 1); put(fx, S['drill'] - .4, w / np.abs(w).max(), .13, rev=.3)
# 残響（指数減衰のノイズを畳み込む）
L = len(wet) + 2 * SR; ir = rng.standard_normal((2 * SR, 2)) * np.exp(-tt(2.) * 3.6)[:, None]; ir = np.stack([bandp(ir[:, k], 200, 5000) for k in (0, 1)], 1); ir /= np.sqrt((ir ** 2).sum(0))
rv = np.stack([np.fft.irfft(np.fft.rfft(wet[:, k], L) * np.fft.rfft(ir[:, k], L), L) for k in (0, 1)], 1)[:len(wet)]
v = np.load(f'{R}/public/voice/17-feet.voice.npy').astype(float); v = np.pad(v, (0, len(mus) - len(v)))
for l in T['lines']: # 選手とコーチの声には外の響きを足す
    if l['who'] != 'N': a, b = int(l['start'] * SR), int(l['end'] * SR); x = v[a:b] * 1.15; v[a:b] = x; [put(fx, l['start'] + dl, x, gg, pn) for dl, gg, pn in ((.09, .22, -.6), (.17, .14, .6), (.29, .08, 0))]
k = int(.03 * SR); e = np.convolve(np.abs(v), np.ones(k) / k, 'same'); on = np.clip(e / .03, 0, 1); k = int(.18 * SR); on = np.convolve(on, np.ones(k) / k, 'same'); duck = 1 - .55 * on
y = (mus + rv * .8) * duck[:, None] * 1.25 + fx * (1 - .25 * on)[:, None] + v[:, None] * 1.0; y = y[:N]; y[-int(.03 * SR):] *= np.linspace(1, 0, int(.03 * SR))[:, None]
raw = f'{R}/public/voice/17-feet.raw.wav'; out = f'{R}/public/voice/17-feet.wav'; y *= .5 / np.abs(y).max()
with wave.open(raw, 'wb') as f: f.setparams((2, 2, SR, 0, 'NONE', '')); f.writeframes((y * 32767).astype('<i2').tobytes())
I = lambda p: float(re.findall(r'I:\s+(-?[\d.]+) LUFS', subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', p, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr)[-1])
g = 0
for _ in range(3): g += -15 - I(out if _ else raw); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', raw, '-af', f'volume={g:.2f}dB,alimiter=limit=0.84:level=false:attack=3:release=60', '-ar', str(SR), out])
os.remove(raw); print('LUFS', I(out), 'gain', round(g, 1)); sg = lambda a: 20 * np.log10(np.sqrt(np.mean(a[:N][on[:N] > .5] ** 2)) + 1e-9); print('声/それ以外 dB', round(sg(v), 1), round(sg((y / (.5 / 1)).sum(1) * 0 + ((mus + rv * .8) * duck[:, None] * 1.25 + fx * (1 - .25 * on)[:, None])[:N].mean(1)), 1))
