"""完成ファイルの検証。 python verify.py（C_WORK に timeline.json があれば時刻の条件も見る）"""
import json,os,re,subprocess,sys,numpy as np
from pathlib import Path
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
D=Path(__file__).resolve().parent.parent; V=str(D/'shorts.mp4'); bad=0
def ck(n,ok,v): global bad; bad+=not ok; print('OK ' if ok else 'NG ',n,':',v)
def run(*a): return subprocess.run(a,capture_output=True,text=True)
for f in('shorts.mp4','thumbnail.png','description.txt','brief.md'): ck('存在 '+f,(D/f).is_file() and (D/f).stat().st_size>0,f'{(D/f).stat().st_size:,} B' if (D/f).exists() else 'なし')
def af(f): return run('ffmpeg','-hide_banner','-nostats','-i',V,'-map','0:a','-af',f,'-f','null','-').stderr
def vf(f): return run('ffmpeg','-hide_banner','-nostats','-i',V,'-map','0:v','-vf',f,'-f','null','-').stderr
with ThreadPoolExecutor(4) as p: P=p.submit(run,'ffprobe','-v','error','-count_packets','-show_streams','-show_format','-of','json',V); L=p.submit(af,'ebur128=peak=true'); S=p.submit(af,'silencedetect=n=-50dB:d=0.8'); B=p.submit(vf,'blackdetect=d=0.05'); P,L,S,B=[x.result() for x in(P,L,S,B)]
j=json.loads(P if isinstance(P,str) else P.stdout); v=next(s for s in j['streams'] if s['codec_type']=='video'); a=next(s for s in j['streams'] if s['codec_type']=='audio'); d=float(j['format']['duration'])
ck('長さ 60〜75秒',60<=d<=75,f'{d:.2f}秒'); ck('解像度',(v['width'],v['height'])==(1080,1920),f"{v['width']}x{v['height']}"); ck('フレームレート',v['r_frame_rate']==v['avg_frame_rate']=='30/1',v['avg_frame_rate'])
ck('映像と音声の長さの差',abs(float(v['duration'])-float(a['duration']))<.1,f"{v['duration']} / {a['duration']}")
i=float(re.findall(r'I:\s+(-[\d.]+) LUFS',L)[-1]); pk=float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS',L)[-1]); ck('音量 -15±0.5 LUFS',abs(i+15)<=.5,f'{i} LUFS'); ck('ピーク -1 dBFS 以下',pk<=-1,f'{pk} dBFS')
ck('0.8秒以上の無音なし','silence_start' not in S,S.count('silence_start')); ck('黒画面なし','black_start' not in B,B.count('black_start'))
# サムネイル：先頭3秒の全コマと画素で比べる
raw=subprocess.run(['ffmpeg','-v','error','-i',V,'-frames:v','90','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout; F=np.frombuffer(raw,np.uint8).reshape(-1,1920,1080,3); T=np.array(Image.open(D/'thumbnail.png').convert('RGB'))
m=[int(np.abs(f.astype(int)-T).max()) for f in F] if T.shape==F.shape[1:] else [999]; k=int(np.argmin(m)); ck('サムネイルは動画の実コマ',m[k]==0,f'{k}コマ目（{k/30:.2f}秒）と画素の最大差 {m[k]}')
s=(D/'description.txt').read_text(); c=s.split('【固定コメント】')[-1]
ck('タイトル','『上司に確認します』で止めない。決められる範囲と期限を先に言う' in s,'一致'); ck('固定コメント',all(x in c for x in('権限範囲の先渡し','期限の約束','金額は私の範囲で決められます。納期だけ確認が要ります。明日15時までに答えます','報告が長いと言われる日')),'技術名2つ・使える文・次回予告')
ck('音声クレジット',all('VOICEVOX:'+x in s for x in('雨晴はう','白上虎太郎','玄野武宏')),'3名')
src=(D/'src/voice.py').read_text()+(D/'src/film.py').read_text()+s; ck('「ありませんか」型の問いかけなし','ありませんか' not in src,'語り・字幕・概要欄')
W=os.environ.get('C_WORK')
if W and (Path(W)/'timeline.json').exists():
    q={l['id']:l for l in json.loads((Path(W)/'timeline.json').read_text())['lines']}; e=lambda x:q[x]['t']+q[x]['d']
    ck('「確認します」が2秒以内に終わる',e('e1')<=2.0,f"問い 0〜{e('b1'):.2f} / 確認します 〜{e('e1'):.2f} / 次の声 {q['n1']['t']:.2f}"); ck('技術名2つと使える文が30秒以内',e('s2')<=30,f"技術1 {q['t1']['t']:.1f} 技術2 {q['t2']['t']:.1f} 使える文の終わり {e('s2'):.1f}秒")
    ck('論理の階段の順',[q[x]['t'] for x in('n1','n3','n4','t1','w1','n5','n7')]==sorted(q[x]['t'] for x in('n1','n3','n4','t1','w1','n5','n7')),' '.join(f"{n}{q[x]['t']:.1f}" for n,x in(('問題','n1'),('原因','n3'),('原則','n4'),('手順と技術','t1'),('なぜ効く','w1'),('適用','n5'),('例外','n7'))))
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',V,'-t','1','-ac','1','-ar','48000','-f','s16le','-'],capture_output=True).stdout,np.int16)/32768; on=int(np.argmax(np.abs(x)>.02))/48000; ck('音声と文字が同時に始まる',on<.1,f'音の出だし {on*1000:.0f}ミリ秒、文字は0コマ目から')
sys.exit(bad>0)
