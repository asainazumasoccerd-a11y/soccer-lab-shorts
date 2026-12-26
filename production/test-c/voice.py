# VOICEVOX で行ごとに合成 → voice/*.wav と voice/voice.json（長さ・口パク用の音量）
import json,io,wave,urllib.request as U,urllib.parse as P,os
import numpy as np
os.chdir(os.path.dirname(os.path.abspath(__file__))); os.makedirs('voice',exist_ok=True)
E='http://localhost:50021/'
def post(p,b=None,**q): return U.urlopen(U.Request(E+p+'?'+P.urlencode(q),data=json.dumps(b).encode() if b else b'',headers={'Content-Type':'application/json'},method='POST')).read()
out={}
for k,l in json.load(open('lines.json')).items():
    q=json.loads(post('audio_query',speaker=l['sp'],text=l.get('say',l['t'])))
    if 'kana' in l: q['accent_phrases']=json.loads(post('accent_phrases',speaker=l['sp'],text=l['kana'],is_kana='true'))
    q.update(speedScale=l['speed'],pauseLengthScale=l.get('pau',.55),prePhonemeLength=.02,postPhonemeLength=.05,intonationScale=l.get('into',1.25),pitchScale=l.get('pitch',0),outputSamplingRate=48000)
    w=wave.open(io.BytesIO(post('synthesis',q,speaker=l['sp']))); x=np.frombuffer(w.readframes(w.getnframes()),'<i2')/32768.
    np.save(f'voice/{k}.npy',x.astype('f4')); n=1600
    e=[float(np.sqrt(np.mean(x[i:i+n]**2))) for i in range(0,len(x),n)]; m=max(e)
    out[k]=dict(d=round(len(x)/48000,3),env=[round(v/m,2) for v in e]); print(k,out[k]['d'],q['kana'])
json.dump(out,open('voice/voice.json','w'))
