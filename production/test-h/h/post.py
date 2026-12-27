# 現像：かすみ・光のにじみ・フィルム調の階調・粒子・字幕 → 1080x1920 の動画（区間ごと）
import sys,os,numpy as np,cv2,json,subprocess
from look import rd
import edit as E
from PIL import Image,ImageDraw,ImageFont
S=E.S;W,H=1080,1920;cv2.setNumThreads(2)
LUM=np.array([.2126,.7152,.0722],'f4')
TOP={'H','I','N','D','B','K','C','J'};LOW={'A','O','N1'} # 字幕を上に置くショット
EXP={'A':1.0,'O':1.0}
def gb(x,s):
    k=max(1,int(s/6));y=cv2.resize(x,(W//k,H//k),interpolation=cv2.INTER_AREA) if k>1 else x;y=cv2.GaussianBlur(y,(0,0),s/k);return cv2.resize(y,(W,H),interpolation=cv2.INTER_LINEAR) if k>1 else y
yy,xx=np.mgrid[0:H,0:W].astype('f4');r2=((xx/W-.5)**2*.55+(yy/H-.5)**2*.9);VIG=(1-1.15*r2/.36*.55)[...,None]
def film(x):
    # AgX風：明部の彩度を抜きながら圧縮
    M=np.array([[.842,.0784,.0792],[.0423,.878,.0792],[.0424,.0784,.879]],'f4');x=np.maximum(x,1e-6)@M.T;v=np.clip((np.log2(np.maximum(x,1e-8))+10.5)/(10.5+5.5),0,1);v2=v*v;v4=v2*v2;y=15.5*v4*v2-40.14*v4*v+31.96*v4-6.868*v2*v+.4298*v2+.1191*v-.00232
    I=np.linalg.inv(M);y=np.clip(y@I.T.astype('f4'),0,1);return y
def grade(y):
    l=(y@LUM)[...,None];y=l+(y-l)*1.06;sh=np.clip(1-l*2.6,0,1);hi=np.clip(l*1.7-.7,0,1);y=y+sh*np.array([-.008,.002,.014],'f4')+hi*np.array([.014,.004,-.016],'f4');y=np.clip(y,0,1);y=y+.16*(y*y*(3-2*y)-y);return y
_f={}
def font(s,w='Bold'):return _f.setdefault((s,w),ImageFont.truetype(S+f'fonts/Z-{w}.ttf',s))
def text(im,txt,cy,size,col,a,w='Black',lead=1.32):
    L=txt.split('\n');lay=Image.new('L',(W,H),0);d=ImageDraw.Draw(lay)
    for i,s in enumerate(L):
        y=cy+(i-(len(L)-1)/2)*size*lead;x=W/2;d.text((x,y),s,font=font(size,w),fill=255,anchor='mm')
    m=np.asarray(lay,'f4')/255;sh=np.maximum(cv2.GaussianBlur(m,(0,0),16)*1.5,cv2.GaussianBlur(cv2.dilate(m,np.ones((5,5))),(0,0),3)*1.0);im*=(1-np.clip(sh,0,1)*.62*a)[...,None];m=(m*a)[...,None];im[:]=im*(1-m)+np.array(col,'f4')*m
SB=E.subs()
def frame(shot,f,g,sub=True):
    p=f'{os.environ.get("XD",S+"exr/")}{shot}_{f:04d}.exr';c,z=rd(p);c=np.nan_to_num(np.clip(c,0,300));h0=c.shape[0];c=cv2.resize(c,(W,H),interpolation=cv2.INTER_CUBIC);c=np.maximum(c,0)
    if h0<H: # 拡大で甘くなった分だけ戻す
        b=cv2.GaussianBlur(c,(0,0),1.3);c=np.maximum(c+(c-b)*.55*np.clip(1.5-c,0,1),0)
    z=cv2.resize(np.minimum(np.nan_to_num(z,posinf=300),300),(W,H),interpolation=cv2.INTER_LINEAR);dark=shot in('C','G')
    # 夕方のかすみ：照明の光が空気に散る
    hz=(1-np.exp(-z/150))[...,None]
    if not dark and shot!='H':c=c*(1-hz*.55)+hz*np.array([.115,.105,.12],'f4')*.55
    # レンズのにじみ
    hi=np.minimum(np.maximum(c-1.1,0),40);l=hi@LUM;gl=gb(hi,7)*.055+gb(hi,26)*.045+gb(hi,90)*.045;st=cv2.GaussianBlur(cv2.resize(hi,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),sigmaX=70,sigmaY=.8);gl+=cv2.resize(st,(W,H))*np.array([.6,.75,1.],'f4')*.03
    c=c+gl;m=gb(np.minimum(c,2.5),4);c=c*.93+m*np.array([.085,.066,.06],'f4')
    c=c*VIG*EXP.get(shot,1.)*(1.75 if dark else 1.62);y=grade(film(c))
    if shot=='F': # 巻き戻し：横に流れ、色が少しずれる
        k=np.zeros((1,61),'f4');k[0]=np.hanning(61);k/=k.sum();y2=cv2.filter2D(y,-1,k);R=np.random.default_rng(f);b=np.zeros((H,1,1),'f4')
        for _ in range(5):q=R.integers(0,H-90);b[q:q+R.integers(8,80)]=1
        b=cv2.GaussianBlur(b,(1,9),2).reshape(H,1,1);y=y*(1-.75*b)+y2*.75*b;y=np.stack([np.roll(y[...,0],7,1),y[...,1],np.roll(y[...,2],-7,1)],-1);l=(y@LUM)[...,None];y=l+(y-l)*.45;y*=np.array([.93,1.,1.08],'f4')
    # わずかな色収差と粒子
    s=1.0009;Mx=np.array([[s,0,W/2*(1-s)],[0,s,H/2*(1-s)]],'f4');r=cv2.warpAffine(y[...,0],Mx,(W,H),borderMode=cv2.BORDER_REPLICATE);s=2-s;Mx=np.array([[s,0,W/2*(1-s)],[0,s,H/2*(1-s)]],'f4');b=cv2.warpAffine(y[...,2],Mx,(W,H),borderMode=cv2.BORDER_REPLICATE);y=np.stack([r,y[...,1],b],-1)
    R=np.random.default_rng(1000+g);n=cv2.GaussianBlur(R.standard_normal((H,W),dtype='f4'),(0,0),.8)*1.9;n2=cv2.GaussianBlur(R.standard_normal((H//2,W//2,3),dtype='f4'),(0,0),.7);n2=cv2.resize(n2,(W,H));l=(y@LUM)[...,None];y=y+(n[...,None]*.014+n2*.006)*(.35+1.3*np.sqrt(np.clip(l,0,1))*(1-l*.7));y=np.clip(y,0,1).astype('f4')
    if sub:
        t=g/30
        for a,b,x,k,sh in SB:
            if a-.03<=t<b+.10:
                al=float(np.clip((t-a+.07)/.12,0,1)*np.clip((b+.13-t)/.12,0,1));kid=k[0]=='s';big=k=='n1';cy=(395 if sh in TOP else 1475 if sh in LOW else 1385);text(y,x,cy,(92 if big else 74 if kid else 68),(1,.86,.42) if kid else (1,1,1),al)
        lab={'B':'見なかった時','C':'見なかった時','D':'見なかった時','E':'見なかった時','F2':'見た時','G':'見た時','H':'見た時','I':'見た時','J':'見た時','K':'見た時'}.get(shot)
        if lab:text(y,lab,232,40,(.93,.95,.97),.92,'Bold')
        if shot=='H':
            for q,x,c in LABH(f):text_at(y,x,q,34,c)
    return (np.clip(y,0,1)*255+R.random((H,W,1),dtype='f4')-.5).round().clip(0,255).astype('u1')
def text_at(im,txt,q,size,col):
    x0,y0=q;lay=Image.new('L',(W,H),0);ImageDraw.Draw(lay).text((x0,y0),txt,font=font(size,'Black'),fill=255,anchor='mm');m=np.asarray(lay,'f4')/255;sh=cv2.GaussianBlur(cv2.dilate(m,np.ones((5,5))),(0,0),4);im*=(1-np.clip(sh*1.3,0,1)*.6)[...,None];m=m[...,None];im[:]=im*(1-m)+np.array(col,'f4')*m
def LABH(f):
    import shots as X;sd=X.build(E.L)['H'];n=sd['n'];t=sd['time'](f);k=sd['cam'](f/n,t,f/30);p=np.array(k['p'],float);F=k['lens']/36*H
    pr=lambda w:(W/2+(w[0]-p[0])/(p[2]-w[2])*F,H/2-(w[1]-p[1])/(p[2]-w[2])*F);o=X.sk('opp_S','Hips',sd['time'](n//2));m=X.sk('mate_W','Hips',1.5);h=X.sk('hero_S','Hips',t);q=[pr(o),pr(m),pr(h)];return [((q[0][0],q[0][1]-108),'相手',(1,.45,.38)),((q[1][0]+0,q[1][1]+112),'空いている味方',(.55,1,.65)),((q[2][0]-105,q[2][1]),'自分',(1,1,1))]
if __name__=='__main__':
    if sys.argv[1]=='png': # 確認用
        im=[]
        for a in sys.argv[3:]:s,f=a.split(':');im.append(Image.fromarray(frame(s,int(f),E.T0[s]+int(f))))
        k=float(os.environ.get('K','.35'));w=[i.resize((int(W*k),int(H*k)),Image.LANCZOS) for i in im];c=int(os.environ.get('COL','6'));o=Image.new('RGB',(w[0].width*min(c,len(w)),w[0].height*((len(w)-1)//c+1)))
        for i,x in enumerate(w):o.paste(x,(i%c*x.width,i//c*x.height))
        o.save(sys.argv[2])
    else:
        i0,i1,out=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3];SH_=[(s,f) for s in E.ORDER for f in range(E.L[s])]
        pr=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-preset','slow','-crf','15','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv',out],stdin=subprocess.PIPE)
        for g in range(i0,i1):pr.stdin.write(frame(*SH_[g],g).tobytes())
        pr.stdin.close();pr.wait()
