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
FZ=E['e1']-.02; H1=T['n1']-.16   # 空気が止まる瞬間 / 掴みの終わり
C=[('b1','b',[('これ、今日決められる？',0)],T['e1']+.02,456,520,66,300),
('e1','e',[('上司に確認します',0)],H1,640,520,72,770),
('n1','n',[('確認するのは、',0),('*悪くない*',3)],T['n2']-.1,540,215,88,0),
('n2','n',[('でも、これだけだと、',0),('*話が止まります*',2)],T['n3']-.22,540,215,88,0),
('n3','n',[('*どこまで*決まって、',1),('*いつ*返事が来るのか、',3),('相手に*見えない*',6)],T['n4']-.22,540,205,78,0),
('n4','n',[('決められる*範囲*と、',1),('答える*期限*を、',3),('*先に言う*',5)],T['t1']-.25,540,205,84,0),
('t1','n',[('先に言うのは、*2つ*',0)],T['w1']-.30,540,215,84,0),
('w1','n',[('*なぜ効くのか*',0)],T['w2']-.12,540,235,120,0),
('w2','n',[('範囲が分かれば、',0),('*決まった分から*、',2),('先に進められる',3)],T['w3']-.22,540,205,80,0),
('w3','n',[('期限が分かれば、',0),('相手は*待つ間の予定*を、',2),('組みやすい',6)],T['n5']-.3,540,205,78,0),
('n5','n',[('同じ会議で、',0),('*使ってみます*',2)],T['b2']-.15,540,215,88,0),
('b2','b',[('これ、今日決められる？',0)],E['b2']+.16,456,430,66,300),
('e2','e',[('金額は、私の範囲で',0),('決められます。',3)],T['e3']-.06,560,255,80,600),
('e3','e',[('納期だけ、',0),('確認が要ります。',1)],T['e4']-.06,560,255,80,600),
('e4','e',[('明日*15時まで*に',0),('答えます。',3)],E['e4']+.24,560,255,84,600),
('b3','b',[('分かった。金額は、',0),('それで進めよう。',2)],E['b3']+.2,540,205,76,560),
('n6','n',[('納期は、まだ',0),('決まっていない',2),('でも、*話は進みました*',4)],T['n7']-.25,540,205,78,0),
('n7','n',[('自分の範囲が、',1),('*分からない*とき',3)],T['n8']-.12,540,215,88,0),
('n8','n',[('「決められます」とは言わず、',0),('*期限だけ*を約束する',3)],T['n9']-.3,540,215,68,0),
('n9','n',[('*範囲と期限*を、',0),('*先に言う*',2)],END+1,540,205,104,0)]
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
        t0=T[c[0]]+L[c[0]]['ph'][c[2][0][1]]-.10 if c[0]!='b1' else -9   # 1コマ目から出す
        if not t0<=t<c[3]: continue
        fo=min(1,(c[3]-t)/.1)
        for im,y,tj in caplayers(i):
            tj=t0 if tj is None or c[0]=='b1' else tj; u=(t-tj)/.18
            if u>0: paste(o,im,540,y+im.shape[0]/2+12*(1-min(1,u)),min(1,u*2.4)*fo,.9+.1*back(u) if u<1 else 1.)
# ---------- 演技 ----------
def talk(t,*ids):
    for k in ids:
        l=L[k]; i=(t-l['t'])*30
        if 0<=i<len(l['env']): e=l['env']; j=int(i); f=i-j; v=e[j]*(1-f)+e[min(j+1,len(e)-1)]*f; return float(np.clip(v/ (max(e)*.62),0,1))**.8
    return 0.
def blk(t,s=0.):
    p=2.7; u=(t+s)%p; return float(np.clip(1.25-abs(u-1.3)/.075*.75,0,1)) if abs(u-1.3)<.13 else 0.
def title(o):
    """結論の先出し。1コマ目から出しておく"""
    if 'title' not in _c:
        a=[]
        for s,sz,c in(('範囲と期限を',128,CR),('先に言う',188,HOT)):
            im=Image.new('RGBA',(W,300),(0,0,0,0)); g=im.copy(); ImageDraw.Draw(g).text((540,162),s,font=font(sz),anchor='mm',fill=(30,16,10,150),stroke_width=24,stroke_fill=(30,16,10,150)); im=g.filter(ImageFilter.GaussianBlur(9)); ImageDraw.Draw(im).text((540,150),s,font=font(sz),anchor='mm',fill=c,stroke_width=18,stroke_fill=INK); a.append(np.array(im))
        _c['title']=a
    for im,y in zip(_c['title'],(190,365)): paste(o,im,540,y)
BLUE=(52,112,190); ORG=(224,120,50); GRY=(120,116,130)   # 青＝権限範囲の先渡し, 橙＝期限の約束
def disc(n,s=84):
    k=('disc',n,s)
    if k not in _c: im=Image.new('RGBA',(s+40,s+40),(0,0,0,0)); d=ImageDraw.Draw(im); d.ellipse((20,20,20+s,20+s),fill=ORG if n==2 else BLUE,outline=CR,width=6); d.text((20+s/2,20+s/2),str(n),font=font(int(s*.58)),fill=(255,255,255),anchor='mm'); _c[k]=np.array(shade(im,8,5))
    return _c[k]
def flat(k,w,h,fn):
    if k not in _c: im=plate(0,w,h,(255,253,247),rad=30); fn(ImageDraw.Draw(im)); _c[k]=np.array(im)
    return _c[k]
def label(o,t,tx,a,b=1e9,x=540,col=TEAL): popin(o,chip(tx,col,CR,46),x,150,t,a,b)
def ph(i,k): return T[i]+L[i]['ph'][k]
TEC=[('決められる所と、要確認を分ける','権限範囲の先渡し',['「金額は私の範囲で決められます。','納期だけ確認が要ります」'],BLUE,'t1','s1',590),('答える日時を、言い切る','期限の約束',['「明日15時までに答えます」'],ORG,'t2','s2',1015)]
def tcards(o,t):
    """手順（やること）→技術名→使える文 を1枚に対応づける"""
    for i,(h,tx,ex,c,a,b,y) in enumerate(TEC):
        hh=424 if i==0 else 346; ty=184; k=('tc',i)
        if k not in _c:
            im=plate(0,920,hh,(255,253,247),rad=34); d=ImageDraw.Draw(im); d.text((158,102),h,font=font(48),fill=INK,anchor='lm'); im.alpha_composite(Image.fromarray(disc(i+1,84)),(40,40)); _c[k]=np.array(im)
            im=plate(0,860,112,c,rad=30); d=ImageDraw.Draw(im); w=font(36).getlength('技術')+34; d.rounded_rectangle((64,69,64+w,123),27,fill=CR); d.text((64+w/2,96),'技術',font=font(36),fill=c,anchor='mm'); d.text((64+w+24,96),tx,font=font(66),fill=(255,255,255),anchor='lm'); _c[k,1]=np.array(im)
            im=Image.new('RGBA',(920,75*len(ex)),(0,0,0,0)); d=ImageDraw.Draw(im); [d.text((460,37+j*70),x,font=font(52),fill=c,anchor='mm') for j,x in enumerate(ex)]; _c[k,2]=np.array(im)
        top=y-hh/2; popin(o,_c[k],540,y,t,T[a]-.1); popin(o,_c[k,1],540,top+184,t,ph(a,1)-.1); popin(o,_c[k,2],540,top+(337 if i==0 else 303),t,T[b]-.08)
def nod(t,t0): u=t-t0; return 4*np.sin(u*9)*np.exp(-u*2.2) if u>0 else 0.
def frame(t):
    z=lambda a,b,k=.05:1+k*ss(a-.3,b+.3,t); r=P.render; t_=t
    B1=T['n2']-.14; B2=T['n3']-.24; B3=T['n4']-.24; B4=T['t1']-.27; B5=T['w1']-.32; B6=T['w2']-.14; B7=T['w3']-.24; B8=T['n5']-.32; B9=T['e2']-.16; B10=E['e4']+.26; B11=T['n6']-.24; B12=T['n7']-.27; B13=T['n9']-.32
    pale=lambda:drawbg('meet',1.1,blur=22)*.55+.45*np.array([.97,.93,.86],'f4')
    def two(t,q,ew,eb=0.,bb=0.,pop=9.,shake=0.,rot=0.,brot=0.,cold=0.):
        """会議の2人：左=上司 右=E、手前に会議テーブル"""
        o=drawbg('meet',q*1.02,cy=1000); C0=np.array([.80,.90,1.04],'f4')*.80; o=o*(1-.85*cold)+o.mean(2,keepdims=True)*C0*.85*cold; by=lambda y:1100+(y-1100)*q; bx=lambda x:540+(x-540)*q
        r(o,'b_base',bx(290),by(1740),.72*q,t,talk=bb,blink=blk(t,.4),shadow=False,rot=brot); r(o,ew,bx(775),by(1740),.72*q,t,talk=eb,blink=0 if ew=='e_panic' else blk(t,.9),pop=pop,shake=shake,shadow=False,rot=rot); desk(o,bx(540),by(1945),1.12*q,tuple(1-cold*(1-C0*.9))); return o
    if t<H1:      # 掴み：問い →「確認します」→ 止まる
        f=min(t,FZ); k=ss(FZ,FZ+.07,t); pn=f>=T['e1']-.06; o=two(f,1+.05*ss(0,FZ,f),'e_panic' if pn else 'e_phone',talk(f,'e1'),talk(f,'b1'),f-T['e1']+.06 if pn else 9,.6 if pn else 0,cold=k)   # 止まる瞬間は背景だけ冷やす（人物の配色は変えない）
        if k>0: popin(o,chip('…',CR,INK,96),165,600,t,FZ+.04,d=.12)
    elif t<B1:    # 1 問題
        q=z(H1,B1,.05); o=drawbg('meet',1.25*q,cx=700,cy=900,blur=3); r(o,'e_phone',540,2020,1.0*q,t,blink=blk(t,.7),pop=t-H1,rot=-1,shadow=False); label(o,t,'問題',H1+.05,col=ORG)
    elif t<B2:
        q=z(B1,B2,.05); o=drawbg('meet',1.25*q,cx=700,cy=900,blur=3); r(o,'e_panic',350,1960,.88*q,t,blink=blk(t,.3),pop=t-B1,shake=.8,shadow=False); label(o,t,'問題',0,col=ORG)
        popin(o,note(['金額 … *？*','納期 … *？*'],400,320,'今日決めること',66,GRY),790,1300,t,B1+.15,rot=3); popin(o,chip('ぜんぶ保留',RED,CR,68),790,1520,t,ph('n2',2)-.08,rot=-3)
    elif t<B3:    # 2 原因：相手から見えない
        q=z(B2,B3,.07); o=drawbg('meet',1.3*q,cx=300,cy=800,blur=3); r(o,'b_base',540,2140,1.02*q,t,blink=blk(t,.4),shadow=False,rot=-2*ss(B2,B3,t),br=.7); label(o,t,'原因',B2+.05,col=ORG)
        popin(o,chip('どこまで？',CR,BLUE,82),310,1450,t,ph('n3',1)+.25,rot=-4+np.sin(t*3)); popin(o,chip('いつ？',CR,ORG,96),800,1560,t,ph('n3',3)+.05,rot=4+np.sin(t*3+1))
    elif t<B4:    # 3 原則
        q=z(B3,B4,.05); o=drawbg('meet',1.2*q,cx=640,cy=1000,blur=4); r(o,'e_fist',540,2080,.92*q,t,blink=blk(t,.5),pop=t-B3,shadow=False); label(o,t,'原則',B3+.05)
        popin(o,chip('範囲',BLUE,CR,118),270,1500,t,ph('n4',2)-.08,rot=-4+np.sin(t*3)); popin(o,chip('期限',ORG,CR,118),810,1500,t,ph('n4',4)-.08,rot=4+np.sin(t*3+1))
    elif t<B5:    # 4 手順と技術
        o=pale(); label(o,t,'手順と技術',B4+.05); tcards(o,t); r(o,'e_fist',540,2050,.56,t,talk=talk(t,'s1','s2'),pop=t-B4-.1,blink=blk(t,.3),shadow=False)
    elif t<B6:    # 5 なぜ効くのか
        o=pale(); r(o,'e_phone',540,1960,.84,t,pop=t-B5,blink=blk(t,.3),shadow=False); popin(o,chip('？',RED,CR,120),865,640,t,B5+.1,rot=8)
    elif t<B7:    # 仕組み1
        q=z(B6,B7,.05); o=drawbg('meet',1.2*q,cx=300,cy=800,blur=3); r(o,'b_base',275,1990,.86*q,t,blink=blk(t,.8),shadow=False,pop=t-B6,rot=nod(t,ph('w2',2))); desk(o,540,2060,1.2*q); label(o,t,'なぜ効くのか',0,x=350); label(o,t,'仕組み 1',B6+.05,x=720,col=INK)
        def f1(d): d.text((80,102),'金額',font=font(66),fill=INK,anchor='lm'); d.text((80,222),'納期',font=font(66),fill=INK,anchor='lm')
        popin(o,flat('m1',480,250,f1),770,1010,t,B6+.2); popin(o,chip('進める',BLUE,CR,56),880,945,t,ph('w2',2)-.05); popin(o,chip('確認中',GRY,CR,50),880,1070,t,ph('w2',2)+.35)
    elif t<B8:    # 仕組み2
        q=z(B7,B8,.04); o=drawbg('meet',1.2*q,cx=300,cy=900,blur=4); r(o,'b_base',540,2330,.84*q,t,blink=blk(t,.9),pop=t-B7,shadow=False,rot=nod(t,ph('w3',6))); label(o,t,'なぜ効くのか',0,x=350); label(o,t,'仕組み 2',B7+.05,x=720,col=INK)
        def g1(d):
            d.text((80,94),'「確認します」',font=font(48),fill=INK,anchor='lm')
            for i in range(60): v=int(150+95*(i/59)); d.rectangle((80+i*10,136,80+i*10+10,178),fill=(v,v-2,min(255,v+4)))
            d.text((805,157),'いつまで？',font=font(44),fill=RED,anchor='mm')
        def g2(d): d.text((80,94),'「明日15時までに答えます」',font=font(48),fill=INK,anchor='lm'); d.rounded_rectangle((80,136,440,178),12,fill=ORG); d.rectangle((440,126,448,188),fill=INK); d.polygon([(448,126),(500,141),(448,156)],fill=RED); d.text((530,157),'ここで返事',font=font(46),fill=ORG,anchor='lm')
        popin(o,flat('m2a',900,166,g1),540,640,t,B7+.15); popin(o,flat('m2b',900,166,g2),540,836,t,ph('w3',2)-.05)
    elif t<B9:    # 6 適用
        q=z(B8,B9,.05); o=two(t,q,'e_phone' if t<T['b2']-.1 else 'e_fist',0,talk(t,'b2'),9 if t<T['b2']-.1 else t-T['b2']+.1); label(o,t,'適用',B8+.05)
    elif t<B10:
        q=z(B9,B10,.08); o=drawbg('meet',1.2*q,cx=640,cy=900,blur=3); r(o,'e_fist',540,2130,.98*q,t,talk=talk(t,'e2','e3','e4'),blink=blk(t,.9),pop=t-B9,shadow=False,rot=1.4*np.sin(t*2.2)); g=T['e4']-.06; label(o,t,'適用',0,x=190); label(o,t,'権限範囲の先渡し',B9+.1,g,620,BLUE); label(o,t,'期限の約束',g,x=560,col=ORG)
    elif t<B11:
        q=z(B10,B11,.05); o=drawbg('meet',1.3*q,cx=300,cy=800,blur=3); r(o,'b_base',540,2230,1.12*q,t,talk=talk(t,'b3'),blink=blk(t,.4),pop=t-B10,shadow=False,rot=nod(t,T['b3'])); label(o,t,'適用',0)
    elif t<B12:
        w=t>=ph('n6',4)-.1; q=z(B11,B12,.05); o=drawbg('meet',1.2*q,cx=640,cy=900,blur=3); r(o,'e_happy' if w else 'e_fist',360,1980,.90*q,t,pop=t-(ph('n6',4)-.1 if w else B11),blink=0 if w else blk(t,.2),br=1.5 if w else 1,shadow=False); label(o,t,'適用',0)
        popin(o,note(['金額 … *進める*','納期 … 明日15時'],520,330,'今日の会議',56),750,1370,t,B11+.2,rot=3+np.sin(t*2.4))
    elif t<B13:   # 7 例外
        g=t>=T['n8']-.12; q=z(B12,B13,.05); o=drawbg('meet',1.2*q,cx=640,cy=900,blur=4); r(o,'e_fist' if g else 'e_phone',540,2100 if not g else 2220,.90*q,t,blink=blk(t,.3),pop=t-(T['n8']-.12 if g else B12),shadow=False); label(o,t,'例外',B12+.05,col=RED)
        if g: popin(o,note(['どこまで決められるかも含めて、','*明日15時まで*に答えます。'],900,300,'範囲が分からないとき',56,RED),540,630,t,ph('n8',3)-.1)
        else: popin(o,chip('私が決めていい？',CR,INK,66),540,1560,t,ph('n7',3),rot=-2)
    else:         # まとめ：使える文をそのまま
        o=pale(); r(o,'e_happy',540,2060,.60,t,pop=t-B13-.1,shadow=False)
        popin(o,note(['金額は私の*範囲*で決められます。','納期だけ確認が要ります。','*明日15時まで*に答えます。'],930,440,'そのまま使える文',56),540,790,t,B13+.12)
    o=np.clip(o,0,1)*VG
    for c in(B4,B5,B13): o=o+(1-o)*.7*max(0,1-abs(t-c)/.10) if abs(t-c)<.10 else o
    if t<H1: title(o)
    captions(o,t)
    if B9<=t<B10:   # 吹き出しに①②：手順と技術との対応
        for n,x,y,t0,t1 in((1,150,262,T['e2'],T['e4']-.06),(2,150,262,T['e4'],E['e4']+.24)): popin(o,disc(n,84),x,y,t,t0,t1)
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
