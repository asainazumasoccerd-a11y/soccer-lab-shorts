"""台本 → VOICEVOX音声 + timeline.json。 python voice.py（C_TOOLS=道具, C_WORK=作業フォルダ）"""
import json,os,wave,numpy as np
from pathlib import Path
from voicevox_core.blocking import Onnxruntime,OpenJtalk,Synthesizer,VoiceModelFile
T=Path(os.environ['C_TOOLS']); W=Path(os.environ['C_WORK']); W.mkdir(exist_ok=True)
N,EF,EB,BO=10,12,33,11   # 雨晴はう / 白上虎太郎 ふつう・びくびく / 玄野武宏
# id, 声, 読み, 前の間(秒), 話速, 高さ
L=[
('e1',EB,'今、いい、かな…',.25,1.12,.02),
('b1',BO,'はあ…',.30,.85,-.05),
('e2',EB,'あっ、あとにします！',.30,1.15,.03),
('n1',N,'相談したいことは、ひとつだけ。',.55,1.10,0),
('n2',N,'お昼。けわしい顔。',.50,1.10,0),
('n3',N,'夕方。もっと、けわしい顔。',.50,1.10,0),
('n4',N,'そして今日も、言えないまま。',.80,1.06,0),
('e3',EB,'三分で、すむ話なのに…',.45,1.02,.02),
('n5',N,'いつなら話せるか、顔を見ても、わからない。',.65,1.10,0),
('n6',N,'だから、当てるのをやめて、相手に選んでもらいます。',.45,1.08,0),
('n7',N,'次の日。',.65,1.08,0),
('e4',EF,'見積もりの件で、三分だけ、相談があります。',.60,1.08,.02),
('e5',EF,'今と夕方、どちらがいいですか？',.22,1.06,.02),
('b2',BO,'今は、無理だな。',1.05,1.02,-.05),
('b3',BO,'十六時なら、空いてる。',.85,1.04,-.04),
('n8',N,'すぐ聞いてもらえるとは、かぎりません。',.65,1.10,0),
('n9',N,'でも、待つ時間に、終わりができました。',.40,1.06,0),
('b4',BO,'で、どうした？',.75,1.04,-.04),
('e6',EF,'はい！ここの金額なんですが…',.30,1.12,.02),
('n10',N,'止めて、そのまま使ってください。',.75,1.10,0),
('n11',N,'声をかけにくい日は、同じ文を、チャットで。',5.6,1.08,0),
]
o=Onnxruntime.load_once(filename=str(next(T.glob('voicevox_onnx*/lib/libvoicevox_onnxruntime.so*'))))
s=Synthesizer(o,OpenJtalk(str(T/'open_jtalk_dic_utf_8-1.11')))
for v in('0','3','4','5','9','15'):
    p=T/f'{v}.vvm'
    if p.exists():
        with VoiceModelFile.open(str(p)) as m:
            if any(x.id in(N,EF,EB,BO) for c in m.metas for x in c.styles): s.load_voice_model(m)
t=0;out=[];SR=48000
for id,st,tx,gap,sp,pi in L:
    q=s.create_audio_query(tx,st); q.speed_scale=sp;q.pitch_scale=pi;q.output_sampling_rate=SR;q.pre_phoneme_length=.03;q.post_phoneme_length=.06
    (W/f'{id}.wav').write_bytes(s.synthesis(q,st)); u=.03;ph=[]
    for a in q.accent_phrases:
        ph.append(round(u/sp,3)); u+=sum((m.consonant_length or 0)+m.vowel_length for m in a.moras)
        if a.pause_mora: u+=a.pause_mora['vowel_length'] if isinstance(a.pause_mora,dict) else a.pause_mora.vowel_length
    a=np.frombuffer(wave.open(str(W/f'{id}.wav')).readframes(10**9),np.int16)/32768; d=len(a)/SR;t+=gap;h=SR//30
    out.append(dict(id=id,t=round(t,3),d=round(d,3),ph=ph,env=[round(float(np.sqrt(np.mean(a[i:i+h]**2))),3) for i in range(0,len(a),h)]))
    print(id,round(t,2),round(d,2),q.kana,ph); t+=d
json.dump(dict(total=round(t+1.6,2),lines=out),open(W/'timeline.json','w')); print('TOTAL',t+1.6)
