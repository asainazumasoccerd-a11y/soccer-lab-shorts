"""台本 → VOICEVOX音声 + timeline.json（カットの時刻・口パク用の音量）"""
import json, io, wave, os, numpy as np
from pathlib import Path
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
R=Path(__file__).resolve().parent.parent; T=Path(os.environ.get('C_TOOLS',R/'.tools')); W=Path(os.environ.get('C_WORK',R/'.work')); W.mkdir(exist_ok=True)
N,FUTSU,WAI,BIKU,PIKO,KAKU=10,12,32,33,0,11   # 雨晴はう / 白上虎太郎 ふつう・わーい・びくびく / 四国めたん あまあま / 玄野武宏
# id, 声, 読み, 前の間(秒), 話速, 高さ
L=[
('k1',KAKU,'モゴさんは、どう思う？',.30,1.12,0),
('m1',BIKU,'あっ…',.55,1.0,.06),
('n1',N,'急に聞かれて、頭が、まっしろ。',.75,1.06,0),
('n2',N,'言いたいことは、あるはずなのに。',.45,1.08,0),
('m2',BIKU,'んんーー…！',.25,1.0,.06),
('m3',BIKU,'と、とくに、ないです…',.95,1.05,.05),
('k2',KAKU,'では、次へ。',.35,1.12,0),
('n4',N,'なのに、夜になると。',1.0,1.06,0),
('m4',FUTSU,'あ！あれ、言えばよかったあ。',.65,1.05,.06),
('n5',N,'出てくるんですよね。今ごろ。',.55,1.06,0),
('p1',PIKO,'これ、使ってみて。ピコも、よく固まるから。',1.0,1.08,.03),
('n7',N,'答えるかわりに、先に時間をもらう、ことばのしおり。',.6,1.1,0),
('k3',KAKU,'モゴさんは、どう思う？',.75,1.12,0),
('m5',FUTSU,'少し、考えたいです。最後にもう一度、聞いてもらえますか？',1.15,1.10,.05),
('k4',KAKU,'では、最後に。',.45,1.12,0),
('n8',N,'そのあいだに、ひとつだけ、選びます。',1.0,1.10,0),
('m6',FUTSU,'まだ途中ですが、ここが、気になります！',1.6,1.1,.06),
('n9',N,'うまく言えたかは、わかりません。',.75,1.06,0),
('n10',N,'でも、夜に、持って帰らずにすみました。',.7,1.04,0),
('n11',N,'ここで止めて、そのまま使ってください。',.9,1.1,0),
('n12',N,'今日のしおりは、ことば帳へ。',4.0,1.08,0),
('n13',N,'次は、忙しそうな人に、話しかけられない日。',.6,1.12,0),
('m8',WAI,'いっしょに、あつめよ！',.4,1.0,.07),
]
KANA={'モゴさんは、どう思う？':"モ'ゴサンワ、ド'オ/オモ'ウ？"}   # 名前のアクセントが割れるのを直す
CF=W/'voice_cache.json'; C=json.loads(CF.read_text()) if CF.exists() else {}
o=Onnxruntime.load_once(filename=str(next(T.glob('voicevox_onnx*/lib/libvoicevox_onnxruntime.so*'))))
s=Synthesizer(o,OpenJtalk(str(T/'open_jtalk_dic_utf_8-1.11')))
for v in ('0','4','9'):
    with VoiceModelFile.open(str(T/f'{v}.vvm')) as m: s.load_voice_model(m)
t=0; out=[]; SR=48000
for id,st,tx,gap,sp,pi in L:
    key=[st,tx,sp,pi,KANA.get(tx,'')]
    if C.get(id,{}).get('key')!=key or not (W/f'{id}.wav').exists():
        q=s.create_audio_query(tx,st)
        if tx in KANA: q=s.create_audio_query_from_kana(KANA[tx],st)
        q.speed_scale=sp; q.pitch_scale=pi; q.output_sampling_rate=SR; q.pre_phoneme_length=.03; q.post_phoneme_length=.06
        if st==N: q.intonation_scale=.95
        (W/f'{id}.wav').write_bytes(s.synthesis(q,st)); C[id]=dict(key=key,kana=q.kana)
        # アクセント句ごとの開始時刻（字幕を声に合わせて出すため）
        u=.03/1; ph=[]
        for a in q.accent_phrases:
            ph.append(round(u/sp,3)); u+=sum((m.consonant_length or 0)+m.vowel_length for m in a.moras)+((a.pause_mora['vowel_length'] if isinstance(a.pause_mora,dict) else a.pause_mora.vowel_length) if a.pause_mora else 0)
        C[id]['ph']=ph
    a=np.frombuffer(wave.open(str(W/f'{id}.wav')).readframes(10**9),np.int16)/32768
    d=len(a)/SR; t+=gap; h=SR//30; env=[round(float(np.sqrt(np.mean(a[i:i+h]**2))),3) for i in range(0,len(a),h)]
    out.append(dict(id=id,t=round(t,3),d=round(d,3),env=env,kana=C[id]['kana'],ph=C[id]['ph'])); print(id,round(t,2),round(d,2),C[id]['kana'],C[id]['ph']); t+=d
CF.write_text(json.dumps(C,ensure_ascii=False)); total=round(t+1.3,2)
json.dump(dict(total=total,fps=30,lines=out),open(W/'timeline.json','w'),ensure_ascii=False); print('TOTAL',total)
