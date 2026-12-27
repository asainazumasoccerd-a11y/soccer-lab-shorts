"""コマ補間（RIFE）→ 拡大・仕上げ・字幕 → 動画。 python post.py [--fr フォルダ] [--out 出力.mp4] [--shot A1 …]"""
import argparse,json,os,subprocess,math,sys,glob,shutil,numpy as np,cv2
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageFilter
R=Path(__file__).resolve().parent.parent; TOOLS=Path(os.environ.get('C_TOOLS',R/'.tools')); WORK=Path(os.environ.get('C_WORK',R/'.work'))
cv2.setNumThreads(1); W,H=1080,1920
TL=json.loads((WORK/'timeline.json').read_text()); L={l['id']:l for l in TL['lines']}; END=TL['total']; T={k:l['t'] for k,l in L.items()}; E={k:l['t']+l['d'] for k,l in L.items()}
PLAN=json.loads((WORK/'plan.json').read_text()) if (WORK/'plan.json').exists() else None
INK=(62,36,28); CR=(255,250,240); COL=dict(mogo=(236,150,20),kaku=(58,110,196),piko=(30,150,118)); HOT=(255,214,74); RED=(226,74,58)
# id, 種類(話し手 or 語り), 行[(文字, 句の番号)], 終わり, 上端y, 大きさ, 語りの色調(dark=白い画面用)   *…* は強調
C=[('k1','kaku',[('モゴさんは、',0),('どう思う？',1)],None,215,92,0),
('n1','n',[('急に聞かれて、',0),('頭が、*まっしろ*',2)],T['n2']-.18,230,88,1),
('n2','n',[('言いたいことは、',0),('*あるはずなのに*',2)],T['m2']-.05,230,84,1),
('m3','mogo',[('と、とくに、',0),('ないです…',2)],T['k2']-.12,215,84,0),
('k2','kaku',[('では、次へ。',0)],E['k2']+.4,235,84,0),
('n4','n',[('なのに、*夜になると*',0)],T['m4']-.3,240,84,0),
('m4','mogo',[('あ！ あれ、',0),('言えばよかったぁ！',2)],T['n5']-.2,215,80,0),
('n5','n',[('出てくるんですよね。',0),('*今ごろ。*',3)],T['p1']-.72,230,84,0),
('p1','piko',[('これ、使ってみて。',0),('ピコも、よく固まるから',3)],T['n7']-.3,215,72,0),
('n7','n',[('答えるかわりに、',0),('先に*時間をもらう*',2)],T['k3']-.38,190,84,0),
('k3','kaku',[('モゴさんは、',0),('どう思う？',1)],None,215,92,0),
('m5','mogo',[('少し、考えたいです。',0),('最後にもう一度、',2),('聞いてもらえますか？',4)],T['k4']-.18,140,76,0),
('k4','kaku',[('では、最後に。',0)],None,225,84,0),
('n8','n',[('そのあいだに、',0),('*ひとつだけ*、選びます',2)],T['m6']-.38,210,84,0),
('m6','mogo',[('まだ途中ですが、',0),('*ここが、気になります！*',2)],T['n9']-.38,140,76,0),
('n9','n',[('うまく言えたかは、',0),('わかりません',1)],T['n10']-.4,205,84,0),
('n10','n',[('でも、*夜に*',0),('*持って帰らずに*すみました',2)],T['n11']-.5,215,76,0),
('n11','n',[('ここで止めて、',0),('*そのまま使ってください*',2)],T['n12']-.28,125,72,0),
('n12','n',[('今日のしおりは、',0),('*ことば帳*へ',2)],T['n13']-.15,170,84,0),
('n13','n',[('次は、*忙しそうな人*に',0),('*話しかけられない*日',3)],T['m8']-.2,170,80,0),
('m8','mogo',[('いっしょに、あつめよ！',0)],END+1,150,80,0),
('cta','n',[('チャンネル登録で、*次の1枚*へ',0)],END+1,350,60,0)]
_f={}
def font(s):
    if s not in _f: _f[s]=ImageFont.truetype(str(TOOLS/'ttf/MPLUSRounded1c-Black.ttf'),s)
    return _f[s]
def segs(s): return [(x,i%2==1) for i,x in enumerate(s.split('*')) if x]
def width(s,f): return sum(f.getlength(x) for x,_ in segs(s))
_ly={}
def layers(ci):
    """行ごとの画像（RGBA）と、吹き出しの板"""
    if ci in _ly: return _ly[ci]
    id,kind,lines,_,y,sz,dark=C[ci]; f=font(sz); lh=int(sz*1.32); out=[]; ws=[width(s,f) for s,_ in lines]; assert max(ws)<940,(id,max(ws))
    if kind!='n':
        w=int(max(ws))+120; h=lh*len(lines)+54; P=Image.new('RGBA',(W,h+90),(0,0,0,0)); sh=Image.new('RGBA',P.size,(0,0,0,0)); x0=(W-w)//2
        tail={'off':[(W//2+190,h),(W//2+250,h),(W//2+330,h+44)],'kaku':[(W//2-10,h),(W//2+50,h),(W//2+30,h+52)],'mogo':[(W//2-40,h),(W//2+20,h),(W//2-26,h+52)],'piko':[(W//2+190,h),(W//2+250,h),(W//2+262,h+52)]}['off' if id=='k2' else kind]
        for im,c,o in((sh,(40,20,10,120),12),(P,CR+(255,),0)): d=ImageDraw.Draw(im); d.rounded_rectangle((x0,10+o,x0+w,10+h+o),46,fill=c); d.polygon([(a,b+8+o) for a,b in tail],fill=c)
        d.rounded_rectangle((x0,10,x0+w,10+h),46,outline=COL[kind]+(255,),width=7); d.polygon([(a,b+2) for a,b in tail],fill=CR+(255,)); d.line([(tail[0][0],tail[0][1]+8),(tail[2][0],tail[2][1]+8),(tail[1][0],tail[1][1]+8)],fill=COL[kind]+(255,),width=7,joint='curve'); d.rectangle((tail[0][0]+7,h-2,tail[1][0]-7,h+5),fill=CR+(255,))
        P=Image.alpha_composite(sh.filter(ImageFilter.GaussianBlur(12)),P); out.append((np.array(P),y-10,0))
    for i,((s,k),wd) in enumerate(zip(lines,ws)):
        im=Image.new('RGBA',(W,lh+60),(0,0,0,0)); d=ImageDraw.Draw(im); x=(W-wd)/2
        if kind=='n':
            g=Image.new('RGBA',im.size,(0,0,0,0)); gd=ImageDraw.Draw(g); st=int(sz*.13)
            for q,o in((gd,8),(d,0)):
                X=x
                for a,hot in segs(s):
                    if dark: fl,sc=(RED if hot else INK),(255,255,255)
                    else: fl,sc=(HOT if hot else CR),INK
                    if q is gd: q.text((X,20+o),a,font=f,fill=(30,16,10,0 if dark else 150),stroke_width=st+2,stroke_fill=(30,16,10,0 if dark else 150))
                    else: q.text((X,20),a,font=f,fill=fl,stroke_width=st,stroke_fill=sc)
                    X+=f.getlength(a)
            X=x
            for a,hot in segs(s): d.text((X,20),a,font=f,fill=((RED if hot else INK) if dark else (HOT if hot else CR))+(255,)); X+=f.getlength(a)
            im=Image.alpha_composite(g.filter(ImageFilter.GaussianBlur(9)),im); yy=y-20+i*lh
        else:
            for a,hot in segs(s): d.text((x,20),a,font=f,fill=(RED if hot else INK)+(255,)); x+=f.getlength(a)
            yy=y+27+i*lh-20
        t0=T['m8']+.55 if id=='cta' else T[id]+(L[id]['ph'][k] if k<len(L[id]['ph']) else 0); out.append((np.array(im),yy,t0-.06))
    _ly[ci]=out; return out
def paste(F,im,y,al,sc=1.,dy=0):
    if sc!=1.: h,w=im.shape[:2]; im=cv2.warpAffine(im,np.float32([[sc,0,w/2*(1-sc)],[0,sc,h/2*(1-sc)]]),(w,h),flags=cv2.INTER_LINEAR)
    y=int(round(y+dy)); h=im.shape[0]; a=im[...,3:].astype(np.float32)/255*al; F[y:y+h]=F[y:y+h]*(1-a)+im[...,:3].astype(np.float32)*a
def ease(x,o=1.4): x=min(1,max(0,x)); return 1+(o+1)*(x-1)**3+o*(x-1)**2
def captions(F,t):
    for ci,(id,kind,lines,end,*_) in enumerate(C):
        end=end or (T['m1']-.18 if id=='k1' else E[id]+.32); s0=(T['m8']+.55 if id=='cta' else T[id])-.10
        if not s0<=t<end: continue
        out=min(1,(end-t)/.10)
        for j,(im,y,t0) in enumerate(layers(ci)):
            if kind!='n': t0=s0+.04*j
            u=(t-t0)/.20
            if u<=0: continue
            paste(F,im,y,min(1,u*2.2)*out,.86+.14*ease(u),14*(1-min(1,u)))
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); VG=(1-.09*np.clip(((xx/W-.5)**2*1.7+(yy/H-.5)**2*1.7)-.18,0,1)/.5)[...,None]
GR=[np.random.default_rng(i).normal(size=(H//1,W//1,1)).astype(np.float32)*.7 for i in range(4)]
FADE=[(T['n1']-.28,.42,.38,(250,252,255)),(E['k2']+.42,.10,.32,(14,18,44)),(T['n10']-.40,.12,.30,(14,18,44)),(T['n11']-.50,.10,.22,(250,240,226))]   # 時刻, 前, 後, 色
def finish(a,t,fi,cap=True):
    x=cv2.resize(a,(W,H),interpolation=cv2.INTER_LANCZOS4).astype(np.float32); b=cv2.GaussianBlur(x,(0,0),1.5); x=x+(x-b)*.45
    sm=cv2.resize(np.clip(x,0,255),(W//6,H//6),interpolation=cv2.INTER_AREA); g=cv2.GaussianBlur(np.clip(sm-170,0,85)*1.6,(0,0),9); g=cv2.resize(g,(W,H)); x=255-(255-np.clip(x,0,255))*(255-g*.30)/255
    x=x*VG+GR[fi%4]
    for c,p,q,col in FADE:
        k=1-(c-t)/p if c-p<t<c else 1-(t-c)/q if c<=t<c+q else 0
        if k>0: k=k*k*(3-2*k); x=x*(1-k)+np.array(col,np.float32)*k
    if cap: captions(x,t)
    return np.clip(x,0,255).astype(np.uint8)
def load(p): return cv2.cvtColor(cv2.imread(str(p)),cv2.COLOR_BGR2RGB)
def chunk(job):
    out,items=job; p=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-preset','medium','-crf','17','-threads','1','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709',out],stdin=subprocess.PIPE)
    for f,path in items: p.stdin.write(finish(load(path),f/30,f).tobytes())
    p.stdin.close(); assert p.wait()==0; return out
def interp(n,fr,step,K,scr):
    """描いたコマの間を RIFE で補う。戻り：コマ→画像"""
    src=sorted((fr/n).glob('?????.png')); assert len(src)==K,(n,len(src),K); f0=int(src[0].stem); o=scr/n
    if step==1: return {f0+i:p for i,p in enumerate(src)}
    if len(list(o.glob('*.png')))!=K*step:
        o.mkdir(parents=True,exist_ok=True); pad=scr/(n+'_in'); pad.mkdir(exist_ok=True)
        for p in src:   # 幅が半端だと補間コマが斜めにずれるので、32の倍数に広げてから渡し、あとで切り戻す
            m=cv2.imread(str(p)); h,w=m.shape[:2]; cv2.imwrite(str(pad/p.name),cv2.copyMakeBorder(m,0,-h%32,0,-w%32,cv2.BORDER_REPLICATE),[cv2.IMWRITE_PNG_COMPRESSION,1])
        r=next(TOOLS.glob('rife/rife-ncnn-vulkan*/rife-ncnn-vulkan')); subprocess.run([str(r),'-g','-1','-j','2:4:2','-m',str(r.parent/'rife-v4.6'),'-n',str(K*step),'-i',str(pad),'-o',str(o),'-f','%05d.png'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        for i,p in enumerate(sorted(o.glob('*.png'))):
            m=cv2.imread(str(p))[:h,:w]; cv2.imwrite(str(p),m,[cv2.IMWRITE_PNG_COMPRESSION,1])
            if i%step and i//step+1<K:   # 補間コマが前後の絵から大きく外れていたら止める
                A,B=(cv2.imread(str(src[i//step+j])).astype(np.float32) for j in(0,1)); e=np.abs(m-(A+B)/2).mean(); assert e<4+np.abs(A-B).mean(),(n,i,e)
    r=sorted(o.glob('*.png')); return {f0+i:(src[i//step] if i%step==0 else r[i]) for i in range(K*step)}
if __name__=='__main__':
    a=argparse.ArgumentParser(); a.add_argument('--fr',default=str(WORK/'fr')); a.add_argument('--out',default=str(R/'shorts.mp4')); a.add_argument('--shot',nargs='*'); a.add_argument('--norife',action='store_true'); a=a.parse_args(); fr=Path(a.fr); scr=Path(str(fr)+'_mid'); scr.mkdir(exist_ok=True); M=[]
    for n,(f0,f1,step,keys) in PLAN.items():
        if a.shot and n not in a.shot: continue
        if a.norife: src=sorted((fr/n).glob('?????.png')); d={f0+i:src[min(i//step,len(src)-1)] for i in range(len(src)*step)}
        else: d=interp(n,fr,step,len(keys),scr)
        d.update({int(p.stem):p for p in (Path(str(fr)+'_tween')/n).glob('?????.png')})   # 速い動きは本描画のコマで置きかえ
        last=max(k for k in d if k<=keys[-1]); M+=[(f,d[min(f,last)]) for f in range(f0,f1)]
    P=str(scr/'part'); k=8; J=[(f'{P}{i}.mp4',M[len(M)*i//k:len(M)*(i+1)//k]) for i in range(k)]
    with ProcessPoolExecutor(4) as ex: parts=list(ex.map(chunk,J))
    (scr/'l.txt').write_text(''.join(f"file '{p}'\n" for p in parts)); ss=M[0][0]/30; mix=WORK/'mix.wav'
    m=subprocess.run(['ffmpeg','-hide_banner','-i',str(mix),'-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr; I=float([x for x in m.splitlines() if x.strip().startswith('I:')][-1].split()[1]); g=-14-I
    V=['-c:v','libx264','-preset','slow','-b:v','9M','-maxrate','16M','-bufsize','24M','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-passlogfile',str(scr/'x264')]; C=['ffmpeg','-y','-v','error','-f','concat','-safe','0','-i',str(scr/'l.txt')]   # 2パスで約85MB（GitHubの1ファイル100MB未満）
    subprocess.run(C+V+['-pass','1','-an','-f','null','-'],check=True)
    subprocess.run(C+['-ss',str(ss),'-i',str(mix),*V,'-pass','2','-af',f'volume={g:.2f}dB,alimiter=limit=0.80:level=false,aresample=48000','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',a.out],check=True); print('OK',a.out,len(M)/30,'s gain',g)
