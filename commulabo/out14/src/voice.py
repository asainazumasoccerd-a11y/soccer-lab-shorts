"""台本 → VOICEVOX音声 + timeline.json。 python voice.py（C_TOOLS=道具, C_WORK=作業フォルダ）"""
import json,os,wave,numpy as np
from pathlib import Path
from voicevox_core.blocking import Onnxruntime,OpenJtalk,Synthesizer,VoiceModelFile
T=Path(os.environ['C_TOOLS']); W=Path(os.environ['C_WORK']); W.mkdir(exist_ok=True)
N,EF,EB,BO=10,12,33,11   # 雨晴はう / 白上虎太郎 ふつう・びくびく / 玄野武宏
# id, 声, 読み, 前の間(秒), 話速, 高さ
L=[
# 掴み（0〜2秒：問い→「確認します」→止まる）
('b1',BO,'これ今日決められる？',0,1.42,-.03),
('e1',EB,'上司に確認します。',-.05,1.45,.02),
# 1 問題
('n1',N,'確認するのは、悪くない。',.95,1.2,0),
('n2',N,'でも、これだけだと、話が止まります。',.22,1.2,0),
# 2 原因
('n3',N,'原因は、どこまで決まって、いつ返事が来るのか、相手に見えないこと。',.45,1.2,0),
# 3 原則
('n4',N,'だから、決められる範囲と、答える期限を、先に言う。',.45,1.2,0),
# 4 手順と技術
('t1',N,'一つ目。権限範囲の先渡し。',.45,1.2,0),
('s1',EF,'金額は、私の範囲で決められます。納期だけ、確認が要ります。',.22,1.25,.02),
('t2',N,'二つ目。期限の約束。',.32,1.2,0),
('s2',EF,'明日十五時までに、答えます。',.22,1.2,.02),
# 5 なぜ効くか：仕組みは2つ
('w1',N,'なぜ効くのか。',.60,1.2,0),
('w2',N,'範囲が分かれば、決まった分から、先に進められる。',.28,1.2,0),
('w3',N,'期限が分かれば、相手は待つ間の予定を、組みやすい。',.40,1.2,0),
# 6 適用
('n5',N,'同じ会議で、使ってみます。',.55,1.2,0),
('b2',BO,'これ、今日決められる？',.35,1.15,-.04),
('e2',EF,'金額は、私の範囲で決められます。',.30,1.2,.02),
('e3',EF,'納期だけ、確認が要ります。',.16,1.2,.02),
('e4',EF,'明日十五時までに、答えます。',.16,1.15,.02),
('b3',BO,'分かった。金額は、それで進めよう。',.55,1.12,-.04),
('n6',N,'納期は、まだ決まっていない。でも、話は進みました。',.45,1.2,0),
# 7 例外
('n7',N,'例外。自分の範囲が、分からないとき。',.55,1.2,0),
('n8',N,'決められます、とは言わず、期限だけを、約束します。',.25,1.2,0),
('n9',N,'範囲と期限を、先に言う。',.60,1.15,0),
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
