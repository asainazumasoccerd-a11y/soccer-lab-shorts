"""カット割り・字幕・書き出し。 python film.py --t 1.0 2.0 …（静止画） / python film.py（全編）"""
import json,os,sys,subprocess,argparse,numpy as np,cv2
from pathlib import Path
from multiprocessing import get_context
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import puppet as P
cv2.setNumThreads(1); ss=P.ss; W,H=1080,1920; R=Path(__file__).resolve().parent.parent; WK=Path(os.environ['C_WORK']); BGD=Path(os.environ.get('C_BG',WK/'bg')); TTF=Path(os.environ['C_TTF'])
TL=json.loads((WK/'timeline.json').read_text()); L={l['id']:l for l in TL['lines']}; T={k:l['t'] for k,l in L.items()}; E={k:l['t']+l['d'] for k,l in L.items()}; END=TL['total']; NF=int(END*30)
INK=(58,38,34); CR=(255,250,240); HOT=(255,214,74); RED=(222,72,56); COL=dict(e=(52,112,190),b=(86,84,96)); TEAL=(66,156,142)
# ---------- 部品 ----------
_c={}
def font(s,w='Black'):
    k=('f',s,w)
    if k not in _c: _c[k]=ImageFont.truetype(str(TTF/f'{w}.ttf'),s)
    return _c[k]
def bg(n,blur=0):
    k=('b',n,blur)
    if k not in _c:
        a=cv2.resize(cv2.imread(str(BGD/f'{n}.png'))[...,::-1].astype('f4')/255,(1300,2311),interpolation=cv2.INTER_CUBIC); _c[k]=cv2.GaussianBlur(a,(0,0),blur) if blur else a
    return _c[k]
def drawbg(n,z=1.,cx=540,cy=1100,dx=0,dy=0,blur=0,tint=(1,1,1)):
    q=1300/1080; M=np.float32([[z*1/q,0,cx*(1-z)+dx],[0,z/q,cy*(1-z)+dy]]); return cv2.warpAffine(bg(n,blur),M,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)*np.array(tint,'f4')
def desk(o,x,y,k,tint=(1,1,1)):
    """机の層。x=中央, y=脚もと, k=1で横幅約820px"""
    if 'desk' not in _c: a=cv2.imread(str(BGD/'desk.png'),-1)[...,[2,1,0,3]].astype('f4')/255; a[...,:3]*=a[...,3:]; _c['desk']=a
    a=_c['desk']; q=a.shape[1]/1080; M=np.float32([[k/q,0,x-540*k],[0,k/q,y-1664*k]]); b=cv2.warpAffine(a,M,(W,H),flags=cv2.INTER_AREA if k<1.4 else cv2.INTER_LINEAR); o[:]=b[...,:3]*np.array(tint,'f4')+o*(1-b[...,3:])
def paste(o,im,x,y,al=1.,sc=1.,rot=0.):
    """im(RGBA u1)を中心(x,y)に"""
    if al<=0: return
    h,w=im.shape[:2]
    if sc!=1. or rot: D=int(np.hypot(w,h)*max(1,sc))+4; M=cv2.getRotationMatrix2D((w/2,h/2),rot,sc); M[:,2]+=(D/2-w/2,D/2-h/2); f=im.astype('f4'); f[...,:3]*=f[...,3:]/255; f=cv2.warpAffine(f,M,(D,D),flags=cv2.INTER_LINEAR); h=w=D
    else: f=im.astype('f4'); f[...,:3]*=f[...,3:]/255
    X,Y=int(round(x-w/2)),int(round(y-h/2)); a,b,c,d=max(0,X),max(0,Y),min(W,X+w),min(H,Y+h)
    if c<=a or d<=b: return
    f=f[b-Y:d-Y,a-X:c-X]/255*al; o[b:d,a:c]=f[...,:3]+o[b:d,a:c]*(1-f[...,3:])
def back(x,o=1.6): x=min(1,max(0,x)); return 1+(o+1)*(x-1)**3+o*(x-1)**2
def popin(o,im,x,y,t,t0,t1=1e9,rot=0.,d=.24):
    if t<t0 or t>=t1: return
    u=(t-t0)/d; paste(o,im,x,y,min(1,u*2.5)*min(1,(t1-t)/.12),.72+.28*back(u) if u<1 else 1.,rot)
def shade(im,r=14,dy=10,a=110):
    s=Image.new('RGBA',im.size,(0,0,0,0)); s.paste((40,24,16,a),(0,dy),im.getchannel('A')); s.putalpha(Image.eval(s.getchannel('A'),lambda v:v*a//255 if v>a else v)); return Image.alpha_composite(s.filter(ImageFilter.GaussianBlur(r)),im)
def plate(k,w,h,fill,line=None,lw=7,rad=40):
    im=Image.new('RGBA',(w+80,h+80),(0,0,0,0)); d=ImageDraw.Draw(im); d.rounded_rectangle((40,40,40+w,40+h),rad,fill=fill,outline=line,width=lw if line else 0); return shade(im)
def chip(tx,fill=INK,fg=CR,s=64):
    k=('chip',tx,fill,s)
    if k not in _c: w=int(font(s).getlength(tx))+76; im=plate(0,w,int(s*1.62),fill,rad=int(s*.81)); ImageDraw.Draw(im).text((40+w/2,40+s*.80),tx,font=font(s),fill=fg,anchor='mm'); _c[k]=np.array(im)
    return _c[k]
def portrait(who,x0,y0,s):
    k=('po',who)
    if k not in _c:
        im=Image.open(P.CUT/f'{who}.png').crop((x0,y0,x0+s,y0+s)).resize((260,260),Image.LANCZOS); im=im.filter(ImageFilter.UnsharpMask(1,40,0)); b=Image.new('RGBA',(340,340),(0,0,0,0)); ImageDraw.Draw(b).ellipse((30,30,310,310),fill=CR); d=Image.new('RGBA',(340,340),(0,0,0,0)); ImageDraw.Draw(d).ellipse((40,40,300,300),fill=(176,196,212))
        d.alpha_composite(im,(40,40)); m=Image.new('L',(1360,1360),0); ImageDraw.Draw(m).ellipse((160,160,1200,1200),fill=255); d.putalpha(m.resize((340,340),Image.LANCZOS)); b.alpha_composite(d); _c[k]=np.array(shade(b))
    return _c[k]
def note(lines,w,h,head=None,s=58,col=TEAL):
    """紙の札。上に色帯"""
    k=('note',tuple(lines),w,h)
    if k not in _c:
        im=plate(0,w,h,(255,253,247),rad=26); d=ImageDraw.Draw(im); y=40
        if head: d.rounded_rectangle((40,40,40+w,128),26,fill=col); d.rectangle((40,90,40+w,128),fill=col); d.text((40+w/2,84),head,font=font(44),fill=(255,255,255),anchor='mm'); y=128
        n=len(lines); lh=int(s*1.4); y0=(y+40+h)/2-(n-1)*lh/2
        for i,l in enumerate(lines): rich(d,40+w/2,y0+i*lh,l,s)
        _c[k]=np.array(im)
    return _c[k]
def segs(s): return [(x,i%2==1) for i,x in enumerate(s.split('*')) if x]
def rich(d,cx,y,s,sz,c0=INK,c1=RED):
    f=font(sz); x=cx-sum(f.getlength(a) for a,_ in segs(s))/2
    for a,h in segs(s): d.text((x,y),a,font=f,fill=c1 if h else c0,anchor='lm'); x+=f.getlength(a)
# ---------- 字幕 ----------
# id, 種類(n=語り e/b=吹き出し), 行[(文字,句番号)], 終わり, 中心x, 上端y, 大きさ, しっぽx
C=[('e1','e',[('今、いいかな…',0)],T['b1']-.05,735,470,70,800),
('b1','b',[('はぁ……',0)],T['e2']-.05,330,390,70,330),
('e2','e',[('あ、あとにします！',0)],E['e2']+.12,660,390,70,780),
('n1','n',[('話す内容は、',0),('*あるんです*',2)],T['n2']-.12,540,215,88,0),
('n2','n',[('相談は、*1件*。',0),('*3分*ですむ話',2)],T['n3']-.27,540,215,88,0),
('n3','n',[('言えない原因は、',0),('*今いいか*を、',2)],T['n4']-.08,540,215,88,0),
('n4','n',[('顔色から、',0),('*ひとりで当てている*こと',1)],T['e3']-.32,540,215,80,0),
('e3','e',[('また、',0),('言えなかった…',1)],T['n5']-.25,600,260,78,650),
('n5','n',[('でも、顔に答えは、',0),('*書いてありません*',3)],T['n6']-.12,540,215,84,0),
('n6','n',[('当てつづけるかぎり、',0),('正解は、*来ないまま*',2)],T['n7']-.12,540,215,84,0),
('n7','n',[('だから当てずに、',0),('*相手に選んでもらう*',1)],T['n8']-.25,540,215,84,0),
('n8','n',[('予定を知っている相手に、',0),('*材料*を渡せば、',4),('答えられます',6)],T['n10']-.25,540,205,76,0),
('n10','n',[('渡すのは、*3つ*',0)],T['w1']-.30,540,203,92,0),
('w1','n',[('*なぜ効くのか*',0)],T['w2']-.08,540,235,120,0),
('w2','n',[('「今いい？」だけだと、',0),('相手は*予定を組み立て直す*',2)],T['w3']-.1,540,215,74,0),
('w3','n',[('候補が*2つ*なら、',0),('*選ぶだけ*ですむ',2)],T['w4']-.2,540,215,84,0),
('w4','n',[('選ぶのは*相手*だから、',0),('割り込まれた感じが、',3),('*残りにくい*',5)],T['w5']-.1,540,205,80,0),
('w5','n',[('断るときも、',0),('*代わりの時刻*を出しやすい',2)],T['w6']-.2,540,215,72,0),
('w6','n',[('3分と先に言えば、',0),('*終わりが見えて*、',3),('*受け入れやすい*',5)],T['n14']-.35,540,205,82,0),
('e4','e',[('見積もりの件で、',0),('3分だけ、',2),('相談があります。',3)],T['e5']-.06,470,190,74,330),
('e5','e',[('今と夕方、',0),('どちらがいいですか？',2)],E['e5']+.22,560,240,74,330),
('b2','b',[('今は、無理だな。',0)],E['b2']+.2,540,175,84,600),
('b3','b',[('16時なら、',0),('空いてる。',2)],T['n15']-.25,540,165,84,600),
('n15','n',[('すぐ聞いてもらえるとは、',0),('かぎりません',3)],T['n16']-.1,540,215,78,0),
('n16','n',[('でも、',0),('*失敗じゃない*',1)],T['n17']-.12,540,215,88,0),
('n17','n',[('時刻が決まって、',0),('待つ時間に、',2),('*終わり*ができました',4)],T['b4']-.35,540,205,82,0),
('b4','b',[('で、どうした？',0)],E['b4']+.12,640,330,78,760),
('n18','n',[('急ぎのときは、',0),('選択肢ではなく、',2),('*期限*を添えます',3)],T['n19']-.35,540,205,82,0),
('n19','n',[('止めて、',0),('*そのまま使ってください*',1)],END+1,540,130,74,0)]
def caplayers(i):
    k=('cap',i)
    if k in _c: return _c[k]
    id,kd,ls,_,cx,y,sz,tx=C[i]; f=font(sz); lh=int(sz*1.32); ws=[sum(f.getlength(a) for a,_ in segs(s)) for s,_ in ls]; assert max(ws)<960,(id,max(ws)); out=[]
    if kd!='n':
        w=int(max(ws))+110; h=lh*len(ls)+50; im=Image.new('RGBA',(W,h+130),(0,0,0,0)); d=ImageDraw.Draw(im); x0=cx-w/2; assert x0>=30 and x0+w<=1050,(id,x0,w); tx=min(max(tx,x0+90),x0+w-90); d.rounded_rectangle((x0,30,x0+w,30+h),46,fill=CR,outline=COL[kd],width=7)
        dr=26 if tx>=cx else -26; tp=[(tx-30,24+h),(tx+dr,30+h+50),(tx+30,24+h)]; d.polygon(tp,fill=CR); d.line(tp,fill=COL[kd],width=7,joint='curve'); d.rectangle((tx-26,18+h,tx+26,25+h),fill=CR); out.append((np.array(shade(im)),y-30,None))
    for j,((s,p),wd) in enumerate(zip(ls,ws)):
        im=Image.new('RGBA',(W,lh+60),(0,0,0,0)); x=cx-wd/2
        if kd=='n':
            g=Image.new('RGBA',im.size,(0,0,0,0)); st=int(sz*.13); xx=x
            for a,h in segs(s): ImageDraw.Draw(g).text((xx,28),a,font=f,fill=(30,16,10,150),stroke_width=st+2,stroke_fill=(30,16,10,150)); ImageDraw.Draw(im).text((xx,20),a,font=f,fill=INK,stroke_width=st,stroke_fill=INK); xx+=f.getlength(a)
            im=Image.alpha_composite(g.filter(ImageFilter.GaussianBlur(9)),im)
        d=ImageDraw.Draw(im)
        for a,h in segs(s): d.text((x,20),a,font=f,fill=(HOT if h else CR) if kd=='n' else (RED if h else INK)); x+=f.getlength(a)
        out.append((np.array(im),y+j*lh-20+(25 if kd!='n' else 0),T[id]+L[id]['ph'][p]-.06))
    _c[k]=out; return out
def captions(o,t):
    for i,c in enumerate(C):
        t0=T[c[0]]+L[c[0]]['ph'][c[2][0][1]]-.10
        if not t0<=t<c[3]: continue
        fo=min(1,(c[3]-t)/.1)
        for im,y,tj in caplayers(i):
            tj=t0 if tj is None else tj; u=(t-tj)/.18
            if u>0: paste(o,im,540,y+im.shape[0]/2+12*(1-min(1,u)),min(1,u*2.4)*fo,.9+.1*back(u) if u<1 else 1.)
# ---------- 演技 ----------
def talk(t,*ids):
    for k in ids:
        l=L[k]; i=(t-l['t'])*30
        if 0<=i<len(l['env']): e=l['env']; j=int(i); f=i-j; v=e[j]*(1-f)+e[min(j+1,len(e)-1)]*f; return float(np.clip(v/ (max(e)*.62),0,1))**.8
    return 0.
def blk(t,s=0.):
    p=2.7; u=(t+s)%p; return float(np.clip(1.25-abs(u-1.3)/.075*.75,0,1)) if abs(u-1.3)<.13 else 0.
def title(o,t,t1):
    k='title'
    if k not in _c:
        a=[]
        for s,sz,c in(('忙しそうな人に',98,CR),('話しかけられない',120,HOT)):
            im=Image.new('RGBA',(W,200),(0,0,0,0)); g=im.copy(); ImageDraw.Draw(g).text((540,112),s,font=font(sz),anchor='mm',fill=(30,16,10,150),stroke_width=20,stroke_fill=(30,16,10,150)); im=g.filter(ImageFilter.GaussianBlur(9)); ImageDraw.Draw(im).text((540,100),s,font=font(sz),anchor='mm',fill=c,stroke_width=16,stroke_fill=INK); a.append(np.array(im))
        _c[k]=a
    al=min(1,(t1-t)/.12)
    if al>0:
        for im,y in zip(_c[k],(205,345)): paste(o,im,540,y,al)
def cards(o,t,a):
    D=[('話しかけるとき',['○○の件で、*3分だけ*相談があります。','*今と夕方*、どちらがいいですか？'],TEAL),('「今は無理」と言われたら',['では、*何時ごろ*なら大丈夫ですか？'],(224,140,60)),('急ぎのとき',['急ぎで*1つだけ*です。','今日中に、○○の確認が必要です。'],(206,84,72))]
    y=[560,875,1165]; hh=[285,205,285]; y=[518,808,1098]
    for i,(h,l,c) in enumerate(D): popin(o,note(l,960,hh[i]-20 if len(l)>1 else 205,h,48,c),540,y[i]+(0 if i!=1 else -8),t,a+.15+i*.38,rot=0)
NT=(.60,.65,.85)
BLUE=(52,112,190); ORG=(224,120,50)   # 青＝判断材料の先渡し, 橙＝選択肢の提示
def disc(n,s=84):
    k=('disc',n,s)
    if k not in _c: im=Image.new('RGBA',(s+40,s+40),(0,0,0,0)); d=ImageDraw.Draw(im); d.ellipse((20,20,20+s,20+s),fill=ORG if n==3 else BLUE,outline=CR,width=6); d.text((20+s/2,20+s/2),str(n),font=font(int(s*.58)),fill=(255,255,255),anchor='mm'); _c[k]=np.array(shade(im,8,5))
    return _c[k]
STEP=[('何の件か','「見積もりの件で」','n11',445),('何分かかるか','「3分だけ、相談があります」','n12',652),('今と夕方、どちらがいいか','「どちらがいいですか？」','n13',1000)]
def tech(tx,sub,col):
    k=('tech',tx)
    if k not in _c:
        im=plate(0,900,122,col,rad=34); d=ImageDraw.Draw(im); w=font(38).getlength('技術')+36; d.rounded_rectangle((68,72,68+w,130),29,fill=CR); d.text((68+w/2,101),'技術',font=font(38),fill=col,anchor='mm'); x=68+w+26; d.text((x,101),tx,font=font(60),fill=(255,255,255),anchor='lm')
        if sub: d.text((x+font(60).getlength(tx)+12,103),sub,font=font(32),fill=(255,255,255),anchor='lm')
        _c[k]=np.array(im)
    return _c[k]
def steps(o,t):
    for i,(h,ex,id,y) in enumerate(STEP):
        k=('step',i)
        if k not in _c:
            im=plate(0,900,186,(255,253,247),rad=34); d=ImageDraw.Draw(im); d.text((200,98),h,font=font(58 if len(h)<9 else 54),fill=INK,anchor='lm'); d.text((200,174),ex,font=font(42),fill=ORG if i==2 else BLUE,anchor='lm'); im.alpha_composite(Image.fromarray(disc(i+1,100)),(50,64)); _c[k]=np.array(im)
        popin(o,_c[k],540,y,t,T[id]-.1)
    popin(o,tech('判断材料の先渡し','',BLUE),540,820,t,T['t1']+L['t1']['ph'][1]-.12); popin(o,tech('選択肢の提示','（選ばせる聞き方）',ORG),540,1168,t,T['t2']+L['t2']['ph'][1]-.12)
def flat(k,w,h,fn):
    if k not in _c: im=plate(0,w,h,(255,253,247),rad=30); fn(ImageDraw.Draw(im)); _c[k]=np.array(im)
    return _c[k]
def mech(o,t,n,a,b): popin(o,chip(f'仕組み {n}',INK,CR,46),710,150,t,a,b)
def label(o,t,tx,a,b,x=540,col=(224,120,50)): popin(o,chip(tx,col,CR,46),x,150,t,a,b)
def frame(t):
    z=lambda a,b,k=.05:1+k*ss(a-.3,b+.3,t); r=P.render
    A1=E['e2']+.25; A2=T['n3']-.25; A3=T['n4']-.10; A4=T['e3']-.30; A5=T['n5']-.25; A6=T['n8']-.25; A7=T['n10']-.25; AW=T['w1']-.30; AX=T['w2']-.15; AY=T['w4']-.25; AZ=T['w6']-.25; A8=T['n14']-.32; A9=E['e5']+.24; A10=E['b2']+.22; A11=T['b3']-.12; A12=T['n15']-.25; A13=T['b4']-.35; A14=T['n18']-.30; A15=T['n19']-.35
    if t<A1:      # 掴み
        q=z(0,A1); o=drawbg('am',q*1.02,dx=-20); sg=t>=T['b1']-.12; by=lambda y:1000+(y+60-1000)*q; bx=lambda x:540+(x-540)*q
        r(o,'b_sigh' if sg else 'b_angry',bx(345),by(1470),.66*q,t,talk=talk(t,'b1')*.8,blink=blk(t,.4),pop=t-T['b1']+.12 if sg else 9,shadow=False,rot=2.5*ss(T['b1'],T['b1']+.5,t) if sg else 0,tint=(.98,.98,.98)); desk(o,bx(350),by(1540),.80*q)
        pn=t>=T['e2']-.10; run=ss(E['e2']-.35,A1,t); hop=abs(np.sin((t-E['e2'])*11))*46*(run>0)
        r(o,'e_panic' if pn else 'e_phone',bx(755)+run*760-26*(1-ss(0,.35,t)),by(1690)-hop,.80*q,t,talk=talk(t,'e1','e2'),blink=0 if pn else blk(t,.2),pop=t-T['e2']+.10 if pn else 9,shake=.8*ss(T['b1'],T['b1']+.2,t) if not pn else 1.2,lean=.10*run); title(o,t,T['b1']-.25)
    elif t<A2:    # 1 問題：話す内容はある
        q=z(A1,A2,.07); o=drawbg('am',1.25*q,cx=760,cy=900,blur=3); r(o,'e_phone',440,2010,1.08*q,t,blink=blk(t,.9),pop=t-A1,rot=-1); label(o,t,'問題',A1+.05,A2)
        popin(o,note(['見積もり','の件'],340,300,'相談 1件',66),835,860,t,T['n1']+L['n1']['ph'][2]-.1,rot=-5+1.5*np.sin(t*3)); popin(o,chip('3分',RED,CR,100),850,1120,t,T['n2']+L['n2']['ph'][2]-.08,rot=4+1.5*np.sin(t*3+1))
    elif t<A3:    # 2 原因：顔色を見て
        q=z(A2,A3); o=drawbg('noon',q*1.02); r(o,'b_angry',455,1610,.77*q,t,blink=blk(t,.7),shadow=False); desk(o,470,1690,.96*q); r(o,'e_tap',1240-300*ss(A2+.05,A2+.45,t),1790,.80,t,lean=-.10,blink=blk(t,1.4)); label(o,t,'原因',A2+.05,A4+9,400); popin(o,chip('12:40',INK,CR,46),660,150,t,A2+.05)
        popin(o,chip('今、いい？',CR,(52,112,190),62),835,735,t,T['n3']+L['n3']['ph'][2]-.05,rot=-3)
    elif t<A4:    # 夕方：寄る
        q=1+.45*ss(T['n4']+L['n4']['ph'][1]-.15,T['n4']+L['n4']['ph'][1]+.22,t)+.06*ss(A3,A4,t); o=drawbg('eve',1+(q-1)*.5,cy=900); by=lambda y:800+(y-760)*q
        r(o,'b_angry',540+(455-540)*q,by(1590),.77*q,t,blink=blk(t,.35),shadow=False,tint=(1.02,.94,.86),rot=-1.5); desk(o,540+(470-540)*q,by(1670),.96*q,(1.02,.92,.82)); r(o,'e_tap',1260-330*ss(A3,A3+.3,t),1850,.64,t,tint=(1.02,.94,.86),lean=-.08); label(o,t,'原因',0,99,400); popin(o,chip('17:10',INK,CR,46),660,150,t,A3+.02); popin(o,chip('今…？',CR,(52,112,190),56),900,900,t,A3+.35,rot=3)
    elif t<A6:    # 夜
        up=ss(T['n7']+1.0,T['n7']+1.5,t); nt=np.array(NT)*(1-up)+np.array([.98,.95,.92])*up
        if t<A5:
            q=z(A4,A5,.08); o=drawbg('night',q*1.03); desk(o,540+(330-540)*q,1000+(1480-1000)*q,.72*q,(.47,.47,.54)); r(o,'e_phone',540+(700-540)*q,1000+(1700-1000)*q,.82*q,t,talk=talk(t,'e3')*.7,blink=blk(t,.1),tint=NT,glow=.55,rot=-1.5*ss(T['e3'],E['e3'],t),br=1.5); label(o,t,'原因',0,99,400); popin(o,chip('20:10',(40,52,92),CR,46),660,150,t,A4+.05)
        else:
            q=z(A5,A6,.06); st=t>=T['n7']-.12; o=drawbg('night',1.2*q,cx=640,cy=1000,blur=3,tint=(1+.35*up,)*3); r(o,'e_fist' if st else 'e_phone',540,1910,.83*q,t,blink=blk(t,.5),tint=nt if st else NT,glow=0 if st else .55,pop=t-T['n7']+.12 if st else 9)
            for i,(w,a) in enumerate((('b_angry',(470,250,640)),('b_sigh',(290,240,640)),('b_base',(430,270,600)))):
                fl=ss(T['n7']+.45+.08*i,T['n7']+.95+.08*i,t); popin(o,portrait(w,*a),230+310*i+(i-1)*600*fl,585+40*(i!=1)-1000*fl,t,T['n5']+.05+.28*i,rot=(i-1)*40*fl+2*np.sin(t*2.6+i)); popin(o,chip('？',RED,CR,56),310+310*i,490+40*(i!=1),t,T['n5']+L['n5']['ph'][3]-.05+.1*i,T['n7']+.4)
            if not st: label(o,t,'原因',0,T['n7']-.12)
            else: label(o,t,'考え方',T['n7']-.10,99,col=TEAL)
            t0=T['n7']+L['n7']['ph'][2]-.10; popin(o,chip('今',(255,250,240),(52,112,190),130),300,600,t,t0,rot=-3+1.2*np.sin(t*3)); popin(o,chip('夕方',(255,250,240),(224,120,50),130),745,600,t,t0+.18,rot=3+1.2*np.sin(t*3+1))
    elif t<A7:    # 3 なぜ効くか：予定を知っているのは相手
        q=z(A6,A7,.05); o=drawbg('am2',1.15*q,cx=760,cy=800,blur=2); g=t>=T['n8']+L['n8']['ph'][6]-.1; r(o,'b_smile' if g else 'b_angry',345,1700,.90*q,t,blink=blk(t,.4),shadow=False,pop=t-T['n8']-L['n8']['ph'][6]+.1 if g else t-A6); desk(o,400,1790,1.04*q); label(o,t,'考え方',0,99,col=TEAL)
        popin(o,note(['10時 会議','13時 来客','*16時 空き*'],390,400,'上司の予定',62),815,790,t,T['n8']+.05,T['n8']+L['n8']['ph'][4]-.1,rot=3+np.sin(t*2.4)); f=ss(T['n8']+L['n8']['ph'][4],T['n8']+L['n8']['ph'][4]+.55,t); popin(o,note(['何の件','何分','*今か夕方か*'],390,400,'判断の材料',62),1060-245*f,1000-210*f,t,T['n8']+L['n8']['ph'][4]-.06,rot=8-10*f)
    elif t<AW:    # 4 手順と、使っている技術
        o=drawbg('am2',1.1,blur=22)*.55+.45*np.array([.97,.93,.86],'f4'); label(o,t,'手順',A7+.05,99,col=TEAL); steps(o,t); r(o,'e_fist',540,2040,.50,t,pop=t-A7-.1,blink=blk(t,.3),shadow=False)
    elif t<AX:    # なぜ効くのか
        o=drawbg('am2',1.1,blur=22)*.55+.45*np.array([.97,.93,.86],'f4'); r(o,'e_tap',540,1990,.80,t,pop=t-AW,blink=blk(t,.3),shadow=False); popin(o,chip('？',RED,CR,120),835,690,t,AW+.12,rot=8)
    elif t<AY:    # 仕組み1：組み立て直す → 選ぶだけ
        g=t>=T['w3']-.08; q=z(AX,AY,.05); o=drawbg('am2',1.15*q,cx=760,cy=800,blur=2); r(o,'b_thumb' if t>=T['w3']+L['w3']['ph'][2]-.05 else 'b_sigh',365,1700,.88*q,t,blink=blk(t,.8),shadow=False,pop=t-T['w3']-L['w3']['ph'][2]+.05 if t>=T['w3']+L['w3']['ph'][2]-.05 else t-AX,rot=0 if g else 2*np.sin(t*2.5)); desk(o,385,1790,1.04*q); label(o,t,'なぜ効くのか',0,99,350,TEAL); mech(o,t,1,AX+.05,AY)
        popin(o,note(['会議のあと？','来客の前？','*いつなら…？*'],400,400,'相手の頭の中',58,(120,116,130)),815,790,t,T['w2']+L['w2']['ph'][2]-.05,T['w3']-.1,rot=3*np.sin(t*7)); c0=T['w3']+L['w3']['ph'][1]-.1; pk=ss(T['w3']+L['w3']['ph'][2],T['w3']+L['w3']['ph'][2]+.25,t); popin(o,chip('今',CR,(52,112,190),104),835,640,t,c0,rot=-3); paste(o,chip('夕方',CR,(224,120,50),104),835,865,min(1,max(0,(t-c0-.12)*6)),1+.18*pk,3)
        if pk>0: paste(o,chip('こっち',ORG,CR,50),835,1030,pk)
    elif t<AZ:    # 仕組み2：選ぶのは相手
        g=t>=T['w5']-.08; q=z(AY,AZ,.05); o=drawbg('am2',1.2*q,cx=300,cy=900,blur=4); r(o,'b_smile',540,2080,.86*q,t,blink=blk(t,.4),pop=t-AY,shadow=False); label(o,t,'なぜ効くのか',0,99,350,TEAL); mech(o,t,2,0,99)
        def f1(d): rich(d,420,122,'相手が*自分で選んだ時間*',56); rich(d,420,206,'だから、守りやすい',50)
        def f2(d): rich(d,420,122,'今は無理。',54); rich(d,420,206,'*でも、この時刻なら*',58)
        popin(o,flat('m2a',760,250,f1),540,680,t,T['w4']+L['w4']['ph'][2]+.3,T['w5']-.08); popin(o,flat('m2b',760,250,f2),540,680,t,T['w5']+L['w5']['ph'][2]-.1)
    elif t<A8:    # 仕組み3：終わりが見える
        q=z(AZ,A8,.05); o=drawbg('am2',1.2*q,cx=300,cy=900,blur=4); r(o,'b_smile' if t>=T['w6']+L['w6']['ph'][5]-.05 else 'b_angry',540,2230,.86*q,t,blink=blk(t,.9),pop=t-T['w6']-L['w6']['ph'][5]+.05 if t>=T['w6']+L['w6']['ph'][5]-.05 else t-AZ,shadow=False); label(o,t,'なぜ効くのか',0,99,350,TEAL); mech(o,t,3,0,99)
        # 長さの帯：終わりが見えない／3分で終わる
        def g1(d):
            d.text((80,88),'「ちょっといいですか」',font=font(42),fill=INK,anchor='lm')
            for i in range(60): v=int(150+95*(i/59)); d.rectangle((80+i*11,124,80+i*11+11,164),fill=(v,v-2,min(255,v+4)))
            d.text((815,144),'終わりは？',font=font(44),fill=RED,anchor='mm')
        def g2(d): d.text((80,88),'「3分だけ」',font=font(42),fill=INK,anchor='lm'); d.rounded_rectangle((80,124,360,164),12,fill=BLUE); d.rectangle((360,104,368,172),fill=INK); d.polygon([(368,104),(424,120),(368,136)],fill=ORG); d.text((445,144),'ここで終わり',font=font(44),fill=BLUE,anchor='lm')
        popin(o,flat('m3a',920,150,g1),540,625,t,AZ+.12); popin(o,flat('m3b',920,150,g2),540,805,t,T['w6']+L['w6']['ph'][1]+.2)
    elif t<A9:    # 5 次の日、使ってみる
        g=t>=T['e4']-.22; q=z(A8,A9,.08); o=drawbg('am2',q*1.02); by=lambda y:1050+(y-1050)*q; bx=lambda x:540+(x-540)*q
        r(o,'b_angry',bx(735),by(1430),.64*q,t,blink=blk(t,.2),shadow=False); desk(o,bx(725),by(1500),.78*q); s0=ss(A8,A8+.5,t); hop=abs(np.sin((t-A8)*11))*34*(1-s0)
        r(o,'e_fist' if g else 'e_phone',bx(330)-420*(1-s0),by(1690)-hop,.80*q,t,flip=True,talk=talk(t,'e4','e5'),blink=blk(t,.9),pop=t-T['e4']+.22 if g else 9,rot=1.5*np.sin(t*2.2) if g else 0); popin(o,chip('次の日',TEAL,CR,96),540,330,t,T['n14']-.1,T['e4']-.12)
    elif t<A10:   # 沈黙 → 今は無理
        q=1+.13*ss(A9,T['b2'],t); o=drawbg('am2',1.35*q,cx=760,cy=700,blur=3); r(o,'b_angry',520,2230,1.27*q,t,talk=talk(t,'b2'),blink=blk(t,(1.3-(A9+.35))%2.7),shadow=False,rot=-2*ss(A9,T['b2'],t),br=.6)
        if t<T['b2']-.12:
            for i in range(3): popin(o,chip('・'*(i+1),CR,INK,92),540,235,t,A9+.06+.18*i,A9+.06+.18*(i+1) if i<2 else T['b2']-.12,d=.1)
    elif t<A11: q=z(A10,A11); o=drawbg('am2',1.3*q,cx=300,cy=800,blur=3); r(o,'e_panic',540,1960,1.0*q,t,flip=True,pop=t-A10,shake=2.2,shadow=False)
    elif t<A12: q=z(A11,A12); o=drawbg('am2',1.35*q,cx=760,cy=700,blur=3); r(o,'b_smile',530,2280,1.26*q,t,talk=talk(t,'b3'),blink=blk(t,.4),pop=t-A11,shadow=False,rot=1.5); popin(o,chip('代わりの時刻が出た',TEAL,CR,56),540,1560,t,T['b3']+L['b3']['ph'][2]+.25)
    elif t<A13:   # 6 結果
        q=z(A12,A13,.06); o=drawbg('am2',1.15*q,cx=300,cy=900,blur=2); w=t>=T['n16']+L['n16']['ph'][1]-.1; label(o,t,'結果',A12+.05,99,col=TEAL); r(o,'e_happy' if w else 'e_tap',400,1830,.90*q,t,pop=t-(T['n16']+L['n16']['ph'][1]-.1 if w else A12),blink=blk(t,.2),br=1.6 if w else 1)
        popin(o,note(['今 … 無理','*16時 … 空き*'],420,300,'上司の答え',60),800,790,t,A12+.3,T['n17']-.1,rot=4+1.2*np.sin(t*2.4)); popin(o,note(['見積もり 3分','*16時に話す*'],440,330,'よてい',58),800,820,t,T['n17']+.05,rot=4+1.2*np.sin(t*2.4))
    elif t<A14:
        q=z(A13,A14,.08); o=drawbg('pm2',q*1.02,tint=(1.03,.99,.93)); by=lambda y:1050+(y-1050)*q; bx=lambda x:540+(x-540)*q; wt=(1.02,.98,.93)
        r(o,'b_smile',bx(735),by(1450),.66*q,t,talk=talk(t,'b4'),blink=blk(t,.9),shadow=False,tint=wt); desk(o,bx(725),by(1500),.78*q,wt); r(o,'e_fist',bx(330),by(1690),.80*q,t,flip=True,blink=blk(t,1.9),tint=wt); popin(o,chip('16:00',TEAL),540,230,t,A13+.05)
    elif t<A15:   # 7 例外
        q=z(A14,A15,.05); o=drawbg('am2',1.2*q,cx=300,cy=900,blur=4); r(o,'e_fist',540,2130,.80*q,t,blink=blk(t,.3),pop=t-A14,shadow=False); label(o,t,'例外',A14+.05,99,col=RED); popin(o,note(['急ぎで1つだけです。','*今日中に*、見積もりの','確認が必要です。'],800,410,'急ぎのとき',62,RED),540,805,t,T['n18']+L['n18']['ph'][2]+.35)
    else:
        o=drawbg('am2',1.1,blur=22)*.55+.45*np.array([.97,.93,.86],'f4'); cards(o,t,A15-.12); r(o,'e_wave',540,2010,.50,t,pop=t-A15-.2,shadow=False)
    o=np.clip(o,0,1)*VG
    for c in(A7,AW,A15): o=o+(1-o)*.75*max(0,1-abs(t-c)/.10) if abs(t-c)<.10 else o
    captions(o,t)
    # 吹き出しの中の①②③：手順との対応を見せる
    if A8<=t<A9:
        for n,x,y,t0,t1 in((1,112,264,T['e4'],T['e5']-.06),(2,112,361,T['e4']+L['e4']['ph'][2],T['e5']-.06),(3,142,314,T['e5'],E['e5']+.22)): popin(o,disc(n,72),x,y,t,t0,t1)
    return (np.clip(o,0,1)*255+.5).astype('u1')
yy,xx=np.mgrid[0:H,0:W].astype('f4'); VG=(1-.10*np.clip(((xx/W-.5)**2+(yy/H-.5)**2)*1.7-.2,0,1)/.5)[...,None]
def part(a):
    i,f0,f1,out=a; p=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-preset','medium','-crf','16','-threads','1','-pix_fmt','yuv420p','-vf','scale=out_color_matrix=bt709','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',out],stdin=subprocess.PIPE)
    for f in range(f0,f1): p.stdin.write(frame(f/30).tobytes())
    p.stdin.close(); assert p.wait()==0; print('part',i,flush=True); return out
def still(a): t,p=a; Image.fromarray(frame(t)).save(p); return p
if __name__=='__main__':
    ap=argparse.ArgumentParser(); ap.add_argument('--t',nargs='*',type=float); ap.add_argument('--sheet'); a=ap.parse_args(); ctx=get_context('spawn')
    with ctx.Pool(4) as pool:
        if a.t:
            d=WK/'st'; d.mkdir(exist_ok=True); ps=pool.map(still,[(t,str(d/f'{t:.2f}.png')) for t in a.t],1)
            if a.sheet:
                n=len(ps); c=min(n,7); sh=Image.new('RGB',(c*290,-(-n//c)*514))
                for i,p in enumerate(ps): sh.paste(Image.open(p).resize((286,508),Image.LANCZOS),(i%c*290,i//c*514))
                sh.save(a.sheet)
        else:
            K=24; ps=pool.map(part,[(i,NF*i//K,NF*(i+1)//K,str(WK/f'p{i:02d}.mp4')) for i in range(K)],1); (WK/'l.txt').write_text(''.join(f"file '{p}'\n" for p in ps))
            subprocess.run(['ffmpeg','-y','-v','error','-f','concat','-safe','0','-i',str(WK/'l.txt'),'-c','copy',str(WK/'silent.mp4')],check=True); print('OK',NF/30)
