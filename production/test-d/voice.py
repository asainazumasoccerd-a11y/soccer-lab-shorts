# VOICEVOX CORE で行ごとに合成 → voice/*.npy（48kHz）と voice/voice.json（長さ・口の動き用の音量・字幕の切り替え位置）
import json,io,wave,os,re
import numpy as np
from voicevox_core import AudioQuery
from voicevox_core.blocking import Onnxruntime,OpenJtalk,Synthesizer,VoiceModelFile
os.chdir(os.path.dirname(os.path.abspath(__file__)));os.makedirs('voice',exist_ok=True);B='.voicevox/'
S=Synthesizer(Onnxruntime.load_once(filename=B+'voicevox_onnxruntime-linux-x64-1.17.3/lib/libvoicevox_onnxruntime.so.1.17.3'),OpenJtalk(B+'open_jtalk_dic_utf_8-1.11'))
for i in(4,10,13,14):S.load_voice_model(VoiceModelFile.open(f'{B}{i}.vvm'))
G=lambda o,k:o[k] if isinstance(o,dict) else getattr(o,k)
PITCH={69:.02,70:.02,58:.0};out={}
for k,l in json.load(open('lines.json')).items():
    q=S.create_audio_query_from_kana(l['kana'],l['sp']) if 'kana' in l else S.create_audio_query(l['t'],l['sp'])
    q.speed_scale=l['speed'];q.pre_phoneme_length=.02;q.post_phoneme_length=.05;q.intonation_scale=1.2;q.pitch_scale=PITCH.get(l['sp'],0);q.output_sampling_rate=48000
    w=wave.open(io.BytesIO(S.synthesis(q,l['sp'])));x=np.frombuffer(w.readframes(w.getnframes()),'<i2')/32768.
    np.save(f'voice/{k}.npy',x.astype('f4'));n=1600;e=[float(np.sqrt(np.mean(x[i:i+n]**2))) for i in range(0,len(x),n)];m=max(e)
    # 句切れ（読点の無音）の終わりの時刻
    t=q.pre_phoneme_length/l['speed'];cuts=[]
    for a in q.accent_phrases:
        t+=sum((G(mo,'consonant_length') or 0)+G(mo,'vowel_length') for mo in a.moras)/l['speed']
        pm=a.pause_mora
        if pm:t+=(pm['vowel_length'] if isinstance(pm,dict) else pm.vowel_length)/l['speed'];cuts.append(round(t,2))
    out[k]=dict(d=round(len(x)/48000,3),env=[round(v/m,2) for v in e],cuts=cuts);print(k,out[k]['d'],cuts,q.kana)
json.dump(out,open('voice/voice.json','w'))
