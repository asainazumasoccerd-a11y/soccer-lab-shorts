# 17本目のナレーション合成：行ごとに VOICEVOX で合成し、タイミングを src/v17/timing.json、声だけの音声を public/voice/17-feet.voice.wav に書く
import json, io, wave, urllib.request, urllib.parse, os
from concurrent.futures import ThreadPoolExecutor
import numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
E = os.environ.get('VOICEVOX_URL', 'http://localhost:50021'); SR = 48000
ep = json.load(open(f'{R}/episodes/17-feet.json'))
def post(p, body=None, **q):
    r = urllib.request.Request(f'{E}/{p}?{urllib.parse.urlencode(q)}', data=json.dumps(body).encode() if body else b'', headers={'Content-Type': 'application/json'}, method='POST')
    return urllib.request.urlopen(r).read()
dur = lambda q: sum(sum((m['consonant_length'] or 0) + m['vowel_length'] for m in a['moras']) + (a['pause_mora']['vowel_length'] if a['pause_mora'] else 0) for a in q['accent_phrases'])
def one(l):
    sp = ep['speakers'][l.get('who', 'N')]; say = l.get('say', l['cap'])
    q = json.loads(post('audio_query', speaker=sp['id'], text=''.join(say)))
    for a, b in l.get('kanaFix', []):
        assert a in q['kana'], (a, q['kana'])
        q['accent_phrases'] = json.loads(post('accent_phrases', speaker=sp['id'], text=q['kana'].replace(a, b), is_kana='true')); q['kana'] = q['kana'].replace(a, b)
    parts = [dur(json.loads(post('audio_query', speaker=sp['id'], text=s))) for s in say]
    q.update(speedScale=l.get('speed', sp['speed']), prePhonemeLength=.02, postPhonemeLength=.05, intonationScale=1.15, outputSamplingRate=SR)
    w = wave.open(io.BytesIO(post('synthesis', q, speaker=sp['id'])))
    return q['kana'], parts, np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768
with ThreadPoolExecutor(3) as ex: out = list(ex.map(one, ep['lines']))
t = 0; lines = []; placed = []
for l, (kana, parts, x) in zip(ep['lines'], out):
    t += l['gap']; d = len(x) / SR; c = np.cumsum([0] + parts) / sum(parts)
    lines.append(dict(id=l['id'], who=l.get('who', 'N'), start=round(t, 3), end=round(t + d, 3), cap=[dict(text=s, start=round(t + d * c[i], 3)) for i, s in enumerate(l['cap'])]))
    placed.append((t, x / np.sqrt(np.mean(x[np.abs(x) > .01] ** 2)) * .13)); print(f'{t:6.2f}-{t+d:6.2f} {kana}'); t += d
t += ep['tail']; y = np.zeros(int(t * SR) + SR)
for s, x in placed: i = int(s * SR); y[i:i + len(x)] += x
np.save(f'{R}/public/voice/17-feet.voice.npy', y[:int(t * SR)].astype('f4'))
json.dump(dict(duration=round(t, 3), lines=lines), open(f'{R}/src/v17/timing.json', 'w'), ensure_ascii=False, indent=1); print('total', round(t, 2))
