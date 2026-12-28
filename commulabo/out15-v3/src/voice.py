"""台本 → VOICEVOX音声 + timeline.json。 python voice.py（C_TOOLS=道具, C_WORK=作業フォルダ）"""
import json,os,wave,numpy as np
from pathlib import Path
from voicevox_core.blocking import Onnxruntime,OpenJtalk,Synthesizer,VoiceModelFile
T=Path(os.environ['C_TOOLS']); W=Path(os.environ['C_WORK']); W.mkdir(exist_ok=True)
N,EF,EB,BO=10,12,33,11   # 雨晴はう / 白上虎太郎 ふつう・びくびく / 玄野武宏
CUT=dict(e1=2.66)   # 途中で遮られる声の長さ（秒）
# id, 声, 読み, 前の間(秒), 話速, 高さ
L=[
# 掴み（0〜4秒：長い前置き→「で、結論は？」→固まる）。e1 は CUT 秒で上司に遮られる
('e1',EF,'まず先週の月曜に、打ち合わせがありまして、そのあと部品の件で、先方と電話を',0,1.55,.02),
('b1',BO,'で、結論は？',-.05,1.60,-.03),
# 1 問題
('n1',N,'報告が長いと、結論の前に、遮られます。',.80,1.28,0),
# 2 原因
('n2',N,'原因は、結論を知らないと、材料が何の根拠なのか、分からないこと。',.30,1.27,0),
('n3',N,'材料を先に並べるほど、相手は、置いていかれます。',.22,1.26,0),
# 3 原則
('n4',N,'だから、順番を逆にする。答え、理由、詳細。',.30,1.3,0),
# 4 手順と技術
('t1',N,'一つ目。結論の先出し。',.31,1.22,0),
('s1',EF,'結論から言うと、納期は守れます。',.18,1.25,.02),
('t2',N,'二つ目。材料の後付け。',.26,1.22,0),
('s2',EF,'理由は二つあります。一つ目は、',.18,1.25,.02),
('t3',N,'理由は重要な順に、三つまで。詳細は手元に置いて、聞かれたら出す。',.34,1.32,0),
# 5 なぜ効くか：仕組みは2つ
('w1',N,'なぜ効くのか。',.34,1.2,0),
('w2',N,'結論を先に知ると、相手は、その根拠かどうか、仕分けながら聞ける。',.25,1.26,0),
('w3',N,'詳細を後にすると、深掘りは必要な所だけ。会議の時間も、縮みやすい。',.30,1.27,0),
# 6 適用
('n5',N,'同じ報告を、並べ替えると。',.34,1.25,0),
('e2',EF,'結論から言うと、納期は守れます。',.30,1.2,.02),
('e3',EF,'理由は二つあります。一つ目は、試作が終わったこと。',.16,1.25,.02),
('e4',EF,'二つ目は、部品が届いたこと。',.14,1.25,.02),
('b3',BO,'分かった。検査は、いつ？',.27,1.15,-.04),
('e5',EF,'木曜です。',.28,1.15,.02),
('n6',N,'詳細は、聞かれた分だけ。',.30,1.25,0),
# 7 例外
('n7',N,'例外。結論が、無理なとき。',.32,1.22,0),
('n8',N,'代わりの案を、セットで言う。',.25,1.2,0),
('e6',EF,'結論から言うと、金曜は無理です。月曜なら、出せます。',.22,1.28,.02),
('n9',N,'報告は、答えから。',.36,1.15,0),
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
    a=np.frombuffer(wave.open(str(W/f'{id}.wav')).readframes(10**9),np.int16)/32768
    if id in CUT:
        a=a[:int(CUT[id]*SR)].copy(); k=int(.03*SR); a[-k:]*=np.linspace(1,0,k)
        with wave.open(str(W/f'{id}.wav'),'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a*32767).astype('<i2').tobytes())
    d=len(a)/SR;t+=gap;h=SR//30
    out.append(dict(id=id,t=round(t,3),d=round(d,3),ph=ph,env=[round(float(np.sqrt(np.mean(a[i:i+h]**2))),3) for i in range(0,len(a),h)]))
    print(id,round(t,2),round(d,2),q.kana,ph); t+=d
json.dump(dict(total=round(t+1.15,2),lines=out),open(W/'timeline.json','w')); print('TOTAL',t+1.15)
