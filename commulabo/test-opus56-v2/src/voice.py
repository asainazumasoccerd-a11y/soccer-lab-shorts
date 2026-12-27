"""台本 → VOICEVOX音声 + .work/timeline.json（場面の時刻と口パク用の音量）"""
import json, io, wave, sys, numpy as np
from pathlib import Path
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
R=Path(__file__).resolve().parent.parent; T=R/'.tools'; W=R/'.work'; W.mkdir(exist_ok=True)
N,FUTSU,WAI,BIKU=10,12,32,33   # 雨晴はう / 白上虎太郎 ふつう・わーい・びくびく
# id, style, 読み, 前の間(秒), 話速, 高さ
L=[
('n1',N,'返してない連絡、ありませんか？',.35,1.05,0),
('m1',BIKU,'ううー…',.15,.85,.06),
('n2',N,'はじまりは、うれしい連絡でした。',.75,1.08,0),
('m2',WAI,'わあー！',.25,1.0,.07),
('n3',N,'ちゃんと返したいから、',.3,1.08,0),
('m3',FUTSU,'あとで！',.1,1.0,.08),
('n4',N,'三日たって。',.85,1.05,0),
('n5',N,'一週間たって。',.9,1.05,0),
('n6',N,'ひと月たつころには、',.9,1.02,0),
('m4',BIKU,'むぎゅうー…',.75,.9,.07),
('n7',N,'重いのは、だらしないからじゃなくて。',.7,1.0,0),
('n8',N,'大事にしたかったから、かもしれません。',.35,.97,0),
('n9',N,'でも、石をどけてみると。',.7,1.0,0),
('n10',N,'届いていたのは、これだけ。',2.1,1.0,0),
('m5',FUTSU,'あれえ？',.35,.95,.08),
('n11',N,'だから返すのも、ふたことで大丈夫。',.8,1.05,0),
('n12',N,'ごめんは、一回。',.5,1.05,0),
('n13',N,'うれしかった、を、ひとこと。',1.3,1.05,0),
('n14',N,'言い訳は、なくていいんです。',1.3,1.05,0),
('n15',N,'ここで止めて、そのまま使ってください。',1.2,1.05,0),
('n16',N,'傷つけてくる人には、返さなくて大丈夫。',5.6,1.02,0),
('m6',WAI,'えーいっ！',1.6,1.0,.07),
('n17',N,'返事が来るかは、わかりません。',1.5,1.0,0),
('n18',N,'でも、石は、おりました。',.6,.98,0),
('n19',N,'今日は、下書きだけでも、はなまるです。',1.1,1.0,0),
]
CF=W/'voice_cache.json'; C=json.loads(CF.read_text()) if CF.exists() else {}   # 変わった行だけ合成し直す
o=Onnxruntime.load_once(filename=str(next(T.glob('voicevox_onnx*/lib/libvoicevox_onnxruntime.so*'))))
s=Synthesizer(o,OpenJtalk(str(T/'open_jtalk_dic_utf_8-1.11')))
for v in ('0','9'):
    with VoiceModelFile.open(str(T/f'{v}.vvm')) as m: s.load_voice_model(m)
t=0; out=[]; SR=48000
for id,st,tx,gap,sp,pi in L:
    key=[st,tx,sp,pi]
    if C.get(id,{}).get('key')!=key or not (W/f'{id}.wav').exists():
     q=s.create_audio_query(tx,st); q.speed_scale=sp; q.pitch_scale=pi; q.output_sampling_rate=SR
     q.pre_phoneme_length=.03; q.post_phoneme_length=.06
     if st==N: q.intonation_scale=.95
     b=s.synthesis(q,st); (W/f'{id}.wav').write_bytes(b); C[id]=dict(key=key,kana=q.kana)
    b=(W/f'{id}.wav').read_bytes()
    a=np.frombuffer(wave.open(io.BytesIO(b)).readframes(10**9),np.int16)/32768
    d=len(a)/SR; t+=gap; h=SR//30
    env=[round(float(np.sqrt(np.mean(a[i:i+h]**2))),3) for i in range(0,len(a),h)]
    out.append(dict(id=id,t=round(t,3),d=round(d,3),env=env,kana=C[id]['kana'])); print(id,round(t,2),round(d,2),C[id]['kana']); t+=d
CF.write_text(json.dumps(C,ensure_ascii=False)); total=round(t+2.6,2)
json.dump(dict(total=total,fps=30,lines=out),open(W/'timeline.json','w'),ensure_ascii=False); print('TOTAL',total)
