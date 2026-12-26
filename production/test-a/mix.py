# 音：足音・ボール・衣ずれは絵の時刻に合わせて生成。環境音と、軽い爪弾きの音楽。声が主役になるよう下げる
import json, os, re, subprocess, wave, io, urllib.request, urllib.parse
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
R = os.path.dirname(os.path.abspath(__file__)); SR = 48000; E = os.environ.get('VOICEVOX_URL', 'http://localhost:50021')
tm = json.load(open(f'{R}/timing.json')); shots = json.load(open(f'{R}/build/events.json')); N = int(tm['duration'] * SR); L = {l['id']: l for l in tm['lines']}; T = lambda k: L[k]['start']; rng = np.random.default_rng(4)
bus = {k: np.zeros((N + SR * 4, 2)) for k in ('amb', 'fx', 'mus')}
def put(b, t, x, g=1, pan=0):
    i = int(max(t, 0) * SR); x = x[:len(bus[b]) - i]; a = (np.clip(pan, -1, 1) + 1) * np.pi / 4; bus[b][i:i + len(x)] += x[:, None] * g * np.array([np.cos(a), np.sin(a)]) * 1.414
def flt(x, lo=None, hi=None, o=2):
    if lo: x = sosfilt(butter(o, lo, 'hp', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(o, hi, 'lp', fs=SR, output='sos'), x)
    return x
tt = lambda d: np.arange(int(d * SR)) / SR; ns = lambda d: rng.standard_normal(int(d * SR))
def step(sp): d = .11 + .03 * rng.random(); e = np.exp(-tt(d) * (42 - 3 * min(sp, 5))) * np.minimum(1, tt(d) / .004); x = flt(ns(d), 240, 1500 + 900 * rng.random()) * e; g = flt(ns(d), 2500, 7000) * (rng.random(len(e)) < .06) * e * 2.2; return x * .8 + g + .5 * np.sin(2 * np.pi * (95 - 200 * tt(d)) * tt(d)) * e
def thump(p=1): t = tt(.2); return np.sin(2 * np.pi * (78 * t + 7 * (1 - np.exp(-t * 34)))) * np.exp(-t * 24) + flt(ns(.2), 500, 3200) * np.exp(-t * 130) * 1.1 * p
def swish(d=.18, f=1500): t = tt(d); e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2; return flt(ns(d), f * .7, f * 1.7) * e
def pop(f0, f1, d=.09): t = tt(d); return np.sin(2 * np.pi * (f0 * t + (f1 - f0) * t * t / (2 * d))) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** .6
def wood(f): t = tt(.12); return (np.sin(2 * np.pi * f * t) + .4 * np.sin(2 * np.pi * f * 2.76 * t)) * np.exp(-t * 48)
# 環境音：風、すずめ、遠くの子どもの声
w = flt(ns(tm['duration'] + 1), 120, 700); lf = np.interp(np.arange(len(w)) / SR, np.arange(0, 46, 1.7), .5 + .5 * rng.random(len(np.arange(0, 46, 1.7)))); put('amb', 0, w * lf, .010); put('amb', 0, np.roll(flt(ns(tm['duration'] + 1), 120, 700), 9999) * lf[::-1], .007, .5)
t = .4
while t < tm['duration'] - 1:
    p, f, n = rng.uniform(-.8, .8), rng.uniform(3300, 4700), rng.integers(1, 5)
    for i in range(n): d = rng.uniform(.045, .09); u = tt(d); put('amb', t + i * rng.uniform(.1, .17), np.sin(2 * np.pi * (f * u + rng.uniform(-9000, 6000) * u * u)) * np.sin(np.pi * u / d) ** 2, rng.uniform(.006, .018), p)
    t += rng.uniform(.7, 2.6)
def vv(text, pitch, sp=1.1):
    q = json.loads(urllib.request.urlopen(urllib.request.Request(f'{E}/audio_query?' + urllib.parse.urlencode(dict(speaker=12, text=text)), method='POST')).read()); q.update(pitchScale=pitch, speedScale=sp, intonationScale=1.4, outputSamplingRate=SR)
    a = wave.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(f'{E}/synthesis?speaker=12', data=json.dumps(q).encode(), headers={'Content-Type': 'application/json'}, method='POST')).read())); return np.frombuffer(a.readframes(a.getnframes()), '<i2') / 32768
ir = rng.standard_normal((int(.7 * SR), 2)) * np.exp(-tt(.7) * 8)[:, None]; ir[:int(.02 * SR)] *= .2; ir = np.stack([flt(ir[:, k], 200, 2600) for k in (0, 1)], 1); ir /= np.sqrt((ir ** 2).sum(0))
for t, s, p, pan in [(.25, 'こっち、こっち！', .06, -.6), (4.9, 'ナイス！', -.05, .7), (9.6, 'いけー！', .09, .4), (15.1, 'もういっかい！', .03, -.7), (19.6, 'おーい！', .1, .6), (26.4, 'まってー！', -.02, -.5), (31.4, 'ナイスパス！', .07, .7), (35.1, 'またあした！', .02, -.7)]: put('amb', t, fftconvolve(flt(vv(s, p), 350, 1700), ir[:, 0])[:3 * SR], .035, pan)
# 絵に合わせた音
for s in shots:
    for t, sp, d, pan in s['ev']: put('fx', t, step(sp), np.clip(.05 + .035 * sp, 0, .2) * min(1.3, 2.6 / max(d, 1.2)), pan * 1.6)
    for k in s['kick']: put('fx', k, thump(), .5)
for t in (2.55, T('red') + .42, T('blue') + .62, T('turn') + .97): put('fx', t, thump(.4), .22)
for i, t in enumerate((.86, 1.02, 1.18, 1.34, 1.5)): put('fx', t - .09, swish(.15, 1300 + 200 * (i % 2)), .10, .3 * (-1) ** i)
h = T('only') + .1
for i, t in enumerate((.3, .7, 1.08)): put('fx', h + t - .13, swish(.3, 800), .10, .4 * (-1) ** i)
put('fx', 2.95, swish(.2, 1000), .2); put('fx', 2.97, thump(1.2), .4)
b = T('blind') + .45; put('fx', b - .14, swish(.22, 900), .14, .4); put('fx', b, pop(330, 760, .11), .13, .4)
e = T('eh'); put('fx', e + .02, pop(420, 900, .08), .10)
for i in range(4): put('fx', e + .8 + i * .12, flt(ns(.07), 1800, 5200) * np.sin(np.pi * tt(.07) / .07) ** 2, .05, -.3)
for t, f in ((T('cone') + 1.0, 520), (T('cone') + 1.5, 660), (T('call') + 1.08, 520), (T('blue') - .57, 660)): put('fx', t - .1, swish(.16, 1500), .09); put('fx', t + .03, pop(f, f * 1.5, .09), .12)
put('fx', T('swap') + .72, swish(.3, 700), .12, -.4)
for t in (T('back') - .4, T('turn') - .45, T('call') + .92): put('fx', t, swish(.2, 1100), .10)
put('fx', T('came') - .02, swish(.18, 1200), .1)
# 音楽：爪弾き（強さと間合いを少しばらつかせる）。コーチが聞く所で止まり、練習で戻る
def pluck(f, d=1.1, br=.5):
    n = int(SR / f); b = flt(ns(n / SR + .001), None, 3800)[:n]; b -= b.mean(); y = np.zeros(int(d * SR)); a = b.copy(); k = 0
    while k < len(y): m = min(n, len(y) - k); y[k:k + m] = a[:m]; a = .996 * (br * a + (1 - br) * np.roll(a, 1)); k += n
    return y / (np.abs(y).max() + 1e-9) * np.minimum(1, (d - tt(d)[:len(y)]) / .1)
mf = lambda m: 440 * 2 ** ((m - 69) / 12); CH = [(48, 64, 67, 72), (45, 60, 64, 69), (41, 60, 65, 69), (43, 59, 62, 67)]; BT = 60 / 106
def music(t0, t1, start=0, end=True):
    t = t0; i = start
    while t < t1 - .05:
        c = CH[(i // 8) % 4]; h = rng.normal(0, .009); g = rng.uniform(.8, 1.1)
        if i % 8 == 0 or (i % 8 == 5 and rng.random() < .6): put('mus', t + h, pluck(mf(c[0]), 1.2, .55), .13 * g)
        n = [None, 1, 2, 3, None, 2, 3, 1][i % 8]
        if n is not None and rng.random() < .93: put('mus', t + h, pluck(mf(c[n]), .9), .095 * g, .25 * (n - 2))
        if i % 4 == 2: put('mus', t + h, flt(ns(.05), 3000, 9000) * np.exp(-tt(.05) * 90), .025, .3)
        t += BT / 2; i += 1
    if end:
        for j, m in enumerate((48, 60, 64, 67, 72)): put('mus', t1 + j * .028, pluck(mf(m), 2.2, .52), .11)
music(.15, T('ask') - 1.0, 0, False); put('mus', T('ask') - .75, pluck(mf(47), 1.4, .55), .12); put('mus', T('eh') + 1.25, wood(880), .10, -.2); put('mus', T('eh') + 1.45, wood(700), .10, .2)
music(T('make') - .1, T('instead') - .9); music(T('ask2') + .3 + .55, tm['duration'] - 1.45)
for j, m in enumerate((76, 72, 74, 67)): u = tt(2.4); put('amb', T('instead') - .3 + j * .62, fftconvolve(sum(a * np.sin(2 * np.pi * mf(m) * r * u) * np.exp(-u * k) for a, r, k in ((1, 1, 1.6), (.5, 2.0, 2.4), (.25, 3.01, 4))), ir[:, 1])[:4 * SR], .012, -.5) # 遠くの学校のチャイム
v = np.zeros(N + SR * 4); x = np.load(f'{R}/build/voice.npy'); v[:len(x)] = x; v = flt(v, 85); far = np.zeros_like(v) # 子どもとコーチは少し屋外の響き、語りは近く
for l in tm['lines']:
    if l['who'] != 'N': a, b = int(l['start'] * SR), int(l['end'] * SR) + 2000; far[a:b] += v[a:b]
rv = np.stack([fftconvolve(far, ir[:, k])[:len(v)] for k in (0, 1)], 1) * .22
k = int(.03 * SR); e = np.convolve(np.abs(v), np.ones(k) / k, 'same'); on = np.clip(e / .03, 0, 1); k = int(.2 * SR); on = np.convolve(on, np.ones(k) / k, 'same')
bg = bus['mus'] * (1 - .5 * on)[:, None] + bus['amb'] + bus['fx'] * (1 - .3 * on)[:, None]; y = (bg + rv + v[:, None])[:N]; f = int(.35 * SR); y[-f:] *= np.linspace(1, 0, f)[:, None] ** .7
raw, out = f'{R}/build/raw.wav', f'{R}/build/mix.wav'; y *= .5 / np.abs(y).max()
with wave.open(raw, 'wb') as fo: fo.setparams((2, 2, SR, 0, 'NONE', '')); fo.writeframes((y * 32767).astype('<i2').tobytes())
I = lambda p: float(re.findall(r'I:\s+(-?[\d.]+) LUFS', subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', p, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr)[-1])
g = 0
for i in range(3): g += -15 - I(out if i else raw); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', raw, '-af', f'volume={g:.2f}dB,alimiter=limit=0.82:level=false:attack=3:release=60', '-ar', str(SR), out])
rms = lambda a, m: 20 * np.log10(np.sqrt(np.mean(a[m] ** 2)) + 1e-9); m = on[:N] > .5; q = on[:N] < .05
print('LUFS', I(out)); print('声がある所：声', round(rms(v[:N], m), 1), 'それ以外', round(rms((bg[:N]).mean(1), m), 1)); print('声がない所：音楽', round(rms(bus['mus'][:N].mean(1), q), 1), '環境', round(rms(bus['amb'][:N].mean(1), q), 1), '効果音', round(rms(bus['fx'][:N].mean(1), q), 1))
