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
('n1','n',[('相談したいことは、',0),('*ひとつだけ*',3)],T['n2']-.22,540,215,88,0),
('n2','n',[('お昼。',0),('*けわしい顔*',1)],T['n3']-.2,540,235,88,0),
('n3','n',[('夕方。',0),('*もっと*、けわしい顔',1)],T['n4']-.42,540,235,88,0),
('n4','n',[('そして今日も、',0),('*言えないまま*',2)],T['e3']-.15,540,215,88,0),
('e3','e',[('3分で、すむ話',0),('なのに…',2)],T['n5']-.25,540,250,78,600),
('n5','n',[('いつなら話せるか、',0),('顔を見ても、*わからない*',2)],T['n6']-.12,540,170,80,0),
('n6','n',[('だから、',0),('*当てるのをやめて*',1)],T['n6']+L['n6']['ph'][4]-.10,540,190,88,0),
('n6','n',[('相手に、',4),('*選んでもらいます*',5)],T['n7']-.3,540,190,88,0),
('e4','e',[('見積もりの件で、',0),('3分だけ、',2),('相談があります。',3)],T['e5']-.06,430,190,74,330),
('e5','e',[('今と夕方、',0),('どちらがいいですか？',2)],E['e5']+.25,520,240,74,330),
('b2','b',[('今は、無理だな。',0)],E['b2']+.2,540,175,84,600),
('b3','b',[('16時なら、',0),('空いてる。',2)],T['n8']-.25,540,165,84,600),
('n8','n',[('すぐ聞いてもらえるとは、',0),('かぎりません',3)],T['n9']-.12,540,190,78,0),
('n9','n',[('でも、待つ時間に、',0),('*終わり*ができました',3)],T['b4']-.35,540,190,84,0),
('b4','b',[('で、どうした？',0)],E['b4']+.15,640,330,78,760),
('e6','e',[('はい！ ここの',0),('金額なんですが…',2)],E['e6']+.12,450,260,74,330),
('n10','n',[('止めて、',0),('*そのまま使ってください*',1)],T['n11']-.35,540,130,74,0),
('n11','n',[('声をかけにくい日は、',0),('同じ文を、*チャットで*',3)],END+1,540,175,82,0)]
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
def frame(t):
    z=lambda a,b,k=.05:1+k*ss(a-.3,b+.3,t); r=P.render
    A1=E['e2']+.25; A2=T['n2']-.22; A3=T['n3']-.22; A4=T['n4']-.42; A5=T['n5']-.25; A6=T['n7']-.3; A7=E['e5']+.27; A8=E['b2']+.22; A9=T['b3']-.12; A10=T['n8']-.25; A11=T['b4']-.40; A12=T['n10']-.40; A13=T['n11']-.35
    if t<A1:      # 掴み
        q=z(0,A1); o=drawbg('am',q*1.02,dx=-20); sg=t>=T['b1']-.12
        by=lambda y:1000+(y+60-1000)*q; bx=lambda x:540+(x-540)*q
        r(o,'b_sigh' if sg else 'b_angry',bx(345),by(1470),.66*q,t,talk=talk(t,'b1')*.8,blink=blk(t,.4),pop=t-T['b1']+.12 if sg else 9,shadow=False,rot=2.5*ss(T['b1'],T['b1']+.5,t) if sg else 0,tint=(.98,.98,.98)); desk(o,bx(350),by(1540),.80*q)
        pn=t>=T['e2']-.10; run=ss(E['e2']-.35,A1,t); hop=abs(np.sin((t-E['e2'])*11))*46*(run>0)
        r(o,'e_panic' if pn else 'e_phone',bx(755)+run*760-26*(1-ss(0,.35,t)),by(1690)-hop,.80*q,t,talk=talk(t,'e1','e2'),blink=0 if pn else blk(t,.2),pop=t-T['e2']+.10 if pn else 9,shake=.8*ss(T['b1'],T['b1']+.2,t) if not pn else 1.2,lean=.10*run); title(o,t,T['b1']-.25)
    elif t<A2:    # 相談したいこと
        q=z(A1,A2); o=drawbg('am',1.25*q,cx=760,cy=900,blur=3); r(o,'e_phone',470,2010,1.12*q,t,blink=blk(t,.9),pop=t-A1,rot=-1); popin(o,note(['見積もり','の件'],330,300,'相談',66),845,900,t,T['n1']+L['n1']['ph'][3]-.1,rot=-5+1.5*np.sin(t*3))
    elif t<A3:    # 昼
        q=z(A2,A3); o=drawbg('noon',q*1.02); r(o,'b_angry',455,1590,.77*q,t,blink=blk(t,.7),shadow=False); desk(o,470,1670,.96*q); u=ss(A2+.15,A2+.5,t)-ss(A3-.62,A3-.34,t); r(o,'e_tap',1240-300*u,1790,.80,t,lean=-.10*u,blink=blk(t,1.4)); popin(o,chip('12:40'),540,170,t,A2+.02)
    elif t<A4:    # 夕方：もっと寄る
        q=1+.55*ss(T['n3']+L['n3']['ph'][1]-.15,T['n3']+L['n3']['ph'][1]+.22,t)+.06*ss(A3,A4,t); o=drawbg('eve',1+(q-1)*.5,cy=900); by=lambda y:760+(y-760)*q
        r(o,'b_angry',540+(455-540)*q,by(1590),.77*q,t,blink=blk(t,.35),shadow=False,tint=(1.02,.94,.86),rot=-1.5); desk(o,540+(470-540)*q,by(1670),.96*q,(1.02,.92,.82)); u=ss(A3+.1,A3+.4,t)-ss(T['n3']+1.75,T['n3']+2.1,t); r(o,'e_panic',1260-330*u,1830,.62,t,tint=(1.02,.94,.86),shake=1.5,lean=-.08*u); popin(o,chip('17:10'),540,170,t,A3+.02)
    elif t<A6:    # 夜
        up=ss(T['n6']+1.95,T['n6']+2.5,t); nt=np.array(NT)*(1-up)+np.array([.98,.95,.92])*up
        if t<A5:
            q=z(A4,A5,.10); o=drawbg('night',q*1.03); desk(o,540+(330-540)*q,1000+(1480-1000)*q,.72*q,(.47,.47,.54)); r(o,'e_phone',540+(700-540)*q,1000+(1700-1000)*q,.82*q,t,talk=talk(t,'e3')*.7,blink=blk(t,.1),tint=NT,glow=.55,rot=-1.5*ss(T['n4'],E['e3'],t),br=1.5); popin(o,chip('20:10',(40,52,92)),320,620,t,A4+.15,T['e3']-.2)
        else:
            q=z(A5,A6,.06); st=t>=T['n6']-.12; o=drawbg('night',1.2*q,cx=640,cy=1000,blur=3,tint=(1+.35*up,)*3); r(o,'e_fist' if st else 'e_phone',540,1900,.83*q,t,blink=blk(t,.5),tint=nt if st else NT,glow=0 if st else .55,pop=t-T['n6']+.12 if st else 9)
            for i,(w,a) in enumerate((('b_angry',(470,250,640)),('b_sigh',(290,240,640)),('b_base',(430,270,600)))):
                t0=T['n5']+.25+.42*i; fl=ss(T['n6']+.55+.09*i,T['n6']+1.1+.09*i,t); popin(o,portrait(w,*a),230+310*i+(i-1)*500*fl,555+40*(i!=1)-1000*fl,t,t0,rot=(i-1)*40*fl+2*np.sin(t*2.6+i))
                popin(o,chip('？',RED,CR,56),310+310*i,460+40*(i!=1),t,T['n5']+L['n5']['ph'][4]-.05+.1*i,T['n6']+.5)
            t0=T['n6']+L['n6']['ph'][5]-.12; popin(o,chip('今',(255,250,240),(52,112,190),130),300,590,t,t0,rot=-3+1.2*np.sin(t*3)); popin(o,chip('夕方',(255,250,240),(224,120,50),130),745,590,t,t0+.22,rot=3+1.2*np.sin(t*3+1))
    elif t<A7:    # 次の日
        g=t>=T['e4']-.25; q=z(A6,A7,.08); o=drawbg('am2',q*1.02); by=lambda y:1050+(y-1050)*q; bx=lambda x:540+(x-540)*q
        r(o,'b_angry',bx(735),by(1430),.64*q,t,blink=blk(t,.2),shadow=False); desk(o,bx(725),by(1500),.78*q); s0=ss(A6,A6+.55,t); hop=abs(np.sin((t-A6)*11))*34*(1-s0)
        r(o,'e_fist' if g else 'e_phone',bx(330)-420*(1-s0),by(1690)-hop,.80*q,t,flip=True,talk=talk(t,'e4','e5'),blink=blk(t,.9),pop=t-T['e4']+.25 if g else 9,rot=1.5*np.sin(t*2.2) if g else 0); popin(o,chip('次の日',TEAL,CR,96),540,330,t,T['n7']-.1,T['e4']-.12)
    elif t<A8:    # 沈黙 → 今は無理
        q=1+.13*ss(A7,T['b2'],t); o=drawbg('am2',1.35*q,cx=760,cy=700,blur=3); r(o,'b_angry',520,2230,1.27*q,t,talk=talk(t,'b2'),blink=blk(t,(1.3-(A7+.45))%2.7),shadow=False,rot=-2*ss(A7,T['b2'],t),br=.6)
        if t<T['b2']-.15:
            for i in range(3): popin(o,chip('・'*(i+1),CR,INK,92),540,235,t,A7+.12+.24*i,A7+.12+.24*(i+1) if i<2 else T['b2']-.12,d=.12)
    elif t<A9: q=z(A8,A9); o=drawbg('am2',1.3*q,cx=300,cy=800,blur=3); r(o,'e_panic',540,1960,1.0*q,t,flip=True,pop=t-A8,shake=2.2,shadow=False)
    elif t<A10: q=z(A9,A10); o=drawbg('am2',1.35*q,cx=760,cy=700,blur=3); r(o,'b_smile',530,2280,1.26*q,t,talk=talk(t,'b3'),blink=blk(t,.4),pop=t-A9,shadow=False,rot=1.5)
    elif t<A11:
        q=z(A10,A11,.06); o=drawbg('am2',1.15*q,cx=300,cy=900,blur=2); w=t>=T['n9']-.1; r(o,'e_happy' if w else 'e_tap',400,1800,.92*q,t,pop=t-(T['n9']-.1 if w else A10),blink=blk(t,.2),br=1.6 if w else 1); popin(o,note(['見積もり 3分','*16時に話す*'],440,330,'よてい',58),800,790,t,T['n9']+L['n9']['ph'][3]-.1,rot=4+1.2*np.sin(t*2.4))
    elif t<A12:
        th=t>=E['e6']+.02; q=z(A11,A12,.08); o=drawbg('pm2',q*1.02,tint=(1.03,.99,.93)); by=lambda y:1050+(y-1050)*q; bx=lambda x:540+(x-540)*q; wt=(1.02,.98,.93)
        r(o,'b_thumb' if th else 'b_smile',bx(735),by(1450),.66*q,t,talk=talk(t,'b4'),blink=0 if th else blk(t,.9),shadow=False,pop=t-E['e6']-.02 if th else 9,tint=wt); desk(o,bx(725),by(1500),.78*q,wt)
        r(o,'e_happy' if t>=E['e6']+.30 else 'e_fist',bx(330),by(1690),.80*q,t,flip=True,talk=talk(t,'e6'),blink=blk(t,1.9),pop=t-E['e6']-.30 if t>=E['e6']+.30 else 9,tint=wt); popin(o,chip('16:00',TEAL),540,230,t,A11+.05,T['e6']-.1)
    elif t<A13:
        o=drawbg('am2',1.1,blur=22)*.55+.45*np.array([.97,.93,.86],'f4'); cards(o,t,A12); r(o,'e_wave',540,2010,.50,t,pop=t-A12-.2,shadow=False)
    else:
        q=z(A13,END,.05); o=drawbg('am',1.2*q,cx=700,cy=900,blur=4); r(o,'e_tap',400,2130,.98*q,t,blink=blk(t,.3),pop=t-A13,shadow=False)
        popin(o,bubble(),650,615,t,T['n11']+L['n11']['ph'][3]-.1); popin(o,chip('保存して、明日の1枚に',TEAL,CR,54),690,1600,t,E['n11']+.10)
    # 仕上げ：周辺減光、場面のつなぎの白み
    o=np.clip(o,0,1)*VG
    for c in(A6,A12): o=o+(1-o)*.75*max(0,1-abs(t-c)/.10) if abs(t-c)<.10 else o
    captions(o,t); return (np.clip(o,0,1)*255+.5).astype('u1')
def bubble():
    k='chat'
    if k not in _c:
        s=50; ls=['見積もりの件で、','*3分だけ*相談があります。','*今と夕方*、','どちらがいいですか？']; w,h=690,330; im=Image.new('RGBA',(w+110,h+100),(0,0,0,0)); d=ImageDraw.Draw(im); d.rounded_rectangle((40,40,40+w,40+h),44,fill=(214,240,216)); d.polygon([(110,36+h),(80,40+h+46),(180,36+h)],fill=(214,240,216))
        for i,l in enumerate(ls):
            x=84
            for a,hh in segs(l): d.text((x,84+i*70),a,font=font(s),fill=RED if hh else INK,anchor='lm'); x+=font(s).getlength(a)
        _c[k]=np.array(shade(im))
    return _c[k]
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
