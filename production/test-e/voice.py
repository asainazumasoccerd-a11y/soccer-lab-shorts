# VOICEVOX CORE で行ごとに合成 → voice/*.npy（48kHz）と voice/voice.json（長さ・口の形を選ぶための音量）
import json,io,wave,os
import numpy as np
from voicevox_core.blocking import Onnxruntime,OpenJtalk,Synthesizer,VoiceModelFile
os.chdir(os.path.dirname(os.path.abspath(__file__)));os.makedirs('voice',exist_ok=True);B='.voicevox/'
S=Synthesizer(Onnxruntime.load_once(filename=B+'voicevox_onnxruntime-linux-x64-1.17.3/lib/libvoicevox_onnxruntime.so.1.17.3'),OpenJtalk(B+'open_jtalk_dic_utf_8-1.11'))
for i in(4,9,15):S.load_voice_model(VoiceModelFile.open(f'{B}{i}.vvm'))
out={}
for k,l in json.load(open('lines.json')).items():
    q=S.create_audio_query_from_kana(l['kana'],l['sp']) if 'kana' in l else S.create_audio_query(l.get('say',l['t']),l['sp'])
    for a in q.accent_phrases:
        m=a.pause_mora
        if isinstance(m,dict):m['vowel_length']*=l.get('pau',.55)
        elif m:m.vowel_length*=l.get('pau',.55)
    q.speed_scale=l['speed'];q.pre_phoneme_length=.02;q.post_phoneme_length=.05;q.intonation_scale=l.get('into',1.25);q.pitch_scale=l.get('pitch',0);q.output_sampling_rate=48000
    w=wave.open(io.BytesIO(S.synthesis(q,l['sp'])));x=np.frombuffer(w.readframes(w.getnframes()),'<i2')/32768.
    np.save(f'voice/{k}.npy',x.astype('f4'));n=1600;e=[float(np.sqrt(np.mean(x[i:i+n]**2))) for i in range(0,len(x),n)];m=max(e)
    out[k]=dict(d=round(len(x)/48000,3),env=[round(v/m,2) for v in e]);print(k,out[k]['d'],q.kana)
json.dump(out,open('voice/voice.json','w'))
