"""台本 → VOICEVOX音声 + .work/timeline.json（場面の時刻と口パク用の音量）"""
import json, io, wave, sys, numpy as np
from pathlib import Path
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
R=Path(__file__).resolve().parent.parent; T=R/'.tools'; W=R/'.work'; W.mkdir(exist_ok=True)
N,FUTSU,WAI,BIKU,PIKO,KAKU=10,12,32,33,0,11   # 雨晴はう / 白上虎太郎 ふつう・わーい・びくびく / 四国めたん あまあま / 玄野武宏
# id, style, 読み, 前の間(秒), 話速, 高さ
L=[
('k1',KAKU,'モゴさんは、どう思う？',.2,1.12,0),
('m1',BIKU,'あっ…',.45,1.0,.06),
('n1',N,'急に聞かれて、頭が、まっしろ。',0.55,1.08,0),
('n3',N,'言葉が、いっぺんに出ようとして、つまってしまった。',0.6,1.12,0),
('m2',BIKU,'むぐぐー…',.2,1.0,.06),
('m3',BIKU,'と、とくに、ないです…',0.55,1.05,.05),
('k2',KAKU,'では、次へ。',.35,1.12,0),
('n4',N,'なのに、夜になると。',0.6,1.08,0),
('m4',FUTSU,'あ！あれ、言えばよかったあ。',.6,1.05,.06),
('n5',N,'出てくるんですよね。今ごろ。',.6,1.08,0),
('p1',PIKO,'これ、使ってみて。ピコも、よく固まるから。',0.9,1.08,.03),
('n7',N,'答えるかわりに、先に時間をもらう、ことばのしおり。',.6,1.1,0),
('k3',KAKU,'モゴさんは、どう思う？',0.8,1.12,0),
('m5',FUTSU,'少し、考えたいです。最後にもう一度、聞いてもらえますか？',0.85,1.12,.05),
('k4',KAKU,'では、最後に。',.45,1.12,0),
('n8',N,'そのあいだに、ひとつだけ、選びます。',0.6,1.12,0),
('m6',FUTSU,'まだ途中ですが、ここが、気になります！',1.05,1.1,.06),
('n9',N,'うまく言えたかは、わかりません。',.7,1.06,0),
('n10',N,'でも、夜に、持って帰らずにすみました。',.35,1.04,0),
('n11',N,'ここで止めて、そのまま使ってください。',0.75,1.1,0),
('n12',N,'今日のしおりは、ことば帳へ。',4.6,1.08,0),
('m7',WAI,'いちまいめ！',.2,1.0,.07),
('n13',N,'次は、忙しそうな人に、話しかけられない日。',.5,1.12,0),
('m8',WAI,'いっしょに、あつめよ！',.45,1.0,.07),
]
CF=W/'voice_cache.json'; C=json.loads(CF.read_text()) if CF.exists() else {}   # 変わった行だけ合成し直す
o=Onnxruntime.load_once(filename=str(next(T.glob('voicevox_onnx*/lib/libvoicevox_onnxruntime.so*'))))
s=Synthesizer(o,OpenJtalk(str(T/'open_jtalk_dic_utf_8-1.11')))
for v in ('0','4','9'):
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
CF.write_text(json.dumps(C,ensure_ascii=False)); total=round(t+1.25,2)
json.dump(dict(total=total,fps=30,lines=out),open(W/'timeline.json','w'),ensure_ascii=False); print('TOTAL',total)
