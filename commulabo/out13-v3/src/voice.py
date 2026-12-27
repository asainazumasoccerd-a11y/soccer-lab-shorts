"""台本 → VOICEVOX音声 + timeline.json。 python voice.py（C_TOOLS=道具, C_WORK=作業フォルダ）"""
import json,os,wave,numpy as np
from pathlib import Path
from voicevox_core.blocking import Onnxruntime,OpenJtalk,Synthesizer,VoiceModelFile
T=Path(os.environ['C_TOOLS']); W=Path(os.environ['C_WORK']); W.mkdir(exist_ok=True)
N,EF,EB,BO=10,12,33,11   # 雨晴はう / 白上虎太郎 ふつう・びくびく / 玄野武宏
# id, 声, 読み, 前の間(秒), 話速, 高さ
L=[
# 掴み
('e1',EB,'今、いい、かな…',.25,1.12,.02),
('b1',BO,'はあ…',.30,.85,-.05),
('e2',EB,'あっ、あとにします！',.30,1.15,.03),
# 1 問題：話す内容はある
('n1',N,'話す内容は、あるんです。',.50,1.2,0),
('n2',N,'相談は一件。三分ですむ話。',.30,1.2,0),
# 2 原因：ひとりで当てている
('n3',N,'言えない原因は、今いいかを、',.50,1.2,0),
('n4',N,'顔色から、ひとりで当てていること。',.22,1.2,0),
('e3',EB,'また、言えなかった…',.55,1.05,.02),
('n5',N,'でも、顔に答えは書いてありません。',.50,1.2,0),
('n6',N,'当てつづけるかぎり、正解は来ないまま。',.30,1.2,0),
# 3 原則：相手に選んでもらう
('n7',N,'だから当てずに、相手に選んでもらう。',.50,1.2,0),
('n8',N,'予定を知っている相手に、材料を渡せば、答えられます。',.40,1.2,0),
# 4 手順：3点セット
('n10',N,'渡すのは三つ。',.45,1.2,0),
('n11',N,'何の件か。',.28,1.2,0),
('n12',N,'何分かかるか。',.28,1.2,0),
('t1',N,'これが判断材料の先渡し。',.22,1.2,0),
('n13',N,'今と夕方、どちらがいいか。',.32,1.2,0),
('t2',N,'これが選択肢の提示。',.22,1.2,0),
# 4b なぜ効くのか：仕組み1〜3
('w1',N,'なぜ効くのか。',.50,1.2,0),
('w2',N,'今いい、だけだと、相手は予定を組み立て直す。',.25,1.2,0),
('w3',N,'候補が二つなら、選ぶだけですむ。',.22,1.2,0),
('w4',N,'選ぶのは相手だから、割り込まれた感じが、残りにくい。',.42,1.2,0),
('w5',N,'断るときも、代わりの時刻を出しやすい。',.22,1.2,0),
('w6',N,'三分と先に言えば、終わりが見えて、受け入れやすい。',.42,1.2,0),
# 5 適用
('n14',N,'次の日。',.60,1.2,0),
('e4',EF,'見積もりの件で、三分だけ、相談があります。',.40,1.14,.02),
('e5',EF,'今と夕方、どちらがいいですか？',.20,1.08,.02),
('b2',BO,'今は、無理だな。',.80,1.04,-.05),
('b3',BO,'十六時なら、空いてる。',.65,1.06,-.04),
# 6 結果：時刻が決まる
('n15',N,'すぐ聞いてもらえるとは、かぎりません。',.55,1.2,0),
('n16',N,'でも、失敗じゃない。',.25,1.2,0),
('n17',N,'時刻が決まって、待つ時間に終わりができました。',.30,1.2,0),
('b4',BO,'で、どうした？',.60,1.06,-.04),
# 7 例外：期限を添える
('n18',N,'急ぎのときは、選択肢ではなく、期限を添えます。',.55,1.2,0),
('n19',N,'止めて、そのまま使ってください。',1.7,1.2,0),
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
json.dump(dict(total=round(t+2.0,2),lines=out),open(W/'timeline.json','w')); print('TOTAL',t+2.0)
