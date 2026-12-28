"""切り抜いたキャラを変形で動かす（まばたき・口・呼吸・首・着地のつぶれ）"""
import numpy as np,cv2,os
from pathlib import Path
W_=Path(os.environ['C_WORK']); CUT=Path(os.environ.get('C_CUT',W_/'cut'))
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def off(o,*ls): return [[(x+o[0],y+o[1]) for x,y in l] for l in ls]
# 目：[上まぶた, 下まぶた]×2（シート座標）
EYE=dict(
e_phone=[([(477,708),(522,698),(565,692),(577,698)],[(480,711),(487,717),(507,740),(537,749),(571,741),(576,703)]),([(706,684),(747,688),(827,692)],[(709,690),(717,724),(730,734),(753,739),(783,736),(803,724),(818,697),(824,693)])],
b_base=[([(483,671),(530,663),(573,657),(587,664)],[(488,673),(495,676),(510,696),(537,704),(563,698),(583,684),(586,666)]),([(707,645),(763,642),(830,637)],[(709,647),(723,671),(750,681),(777,682),(803,669),(822,643),(828,639)])],
e_panic=[off((440,560),[(20,118),(40,90),(70,72),(100,66),(116,80),(122,100)],[(22,122),(50,145),(80,156),(105,151),(121,126)]),off((440,560),[(262,98),(268,64),(290,51),(330,58),(365,78),(387,95)],[(264,102),(275,130),(295,138),(330,132),(365,112),(385,98)])],
e_fist=[off((420,560),[(10,133),(50,124),(100,122),(110,128)],[(14,136),(30,158),(60,174),(90,178),(105,165),(110,135)]),off((420,560),[(242,108),(270,99),(320,98),(368,101)],[(246,112),(255,140),(285,157),(315,152),(345,130),(364,106)])],
e_tap=[off((400,560),[(30,150),(70,145),(100,138),(120,137)],[(40,155),(60,165),(85,188),(110,192),(119,186)]),off((400,560),[(258,128),(290,132),(330,134),(384,133)],[(262,132),(270,160),(290,176),(318,180),(345,165),(378,138)])],
b_angry=[off((500,540),[(98,95),(140,82),(185,76),(198,80)],[(104,98),(130,110),(160,118),(185,115),(197,90)]),off((500,540),[(315,65),(350,52),(400,50),(435,45)],[(318,70),(340,85),(370,90),(395,82),(412,60),(430,49)])],
b_smile=[off((500,440),[(103,152),(130,130),(165,117),(196,118)],[(110,156),(140,167),(170,165),(195,148)]),off((500,440),[(310,98),(330,82),(365,74),(418,83)],[(313,102),(335,115),(365,112),(390,100),(412,86)])],
b_thumb=[off((320,420),[(48,158),(70,130),(100,115),(130,122),(138,142)],[(50,161),(80,165),(110,161),(132,148),(137,144)]),off((320,420),[(244,98),(260,72),(290,62),(320,68),(342,83)],[(246,102),(270,112),(300,108),(325,92),(340,86)])])
# 口：線, 開きの最大
MOUTH=dict(e_phone=([(613,830),(635,822),(665,825),(697,828)],26),e_fist=(off((420,560),[(138,243),(180,252),(215,245),(252,227)])[0],36),
b_base=([(615,792),(640,784),(665,782),(690,784),(708,785)],28),b_angry=(off((500,540),[(225,228),(250,212),(290,208),(335,214)])[0],30),b_smile=(off((500,440),[(222,255),(260,250),(310,237),(353,215)])[0],34),b_sigh=(off((340,480),[(175,320),(200,301),(262,291)])[0],24))
NECK=dict(b_base=(690,850),b_angry=(760,850),b_smile=(740,765),b_thumb=(700,770),b_sigh=(640,835))
def curve(p,x): p=np.array(p,float); return np.interp(x,p[:,0],p[:,1])
def lids(img,who,c):
    """c:0=開 1=全閉。まぶたの上の肌を列ごとに引きのばす"""
    if c<.01 or who not in EYE: return img
    P=[q for e in EYE[who] for l in e for q in l]; x0,x1=int(min(p[0] for p in P))-24,int(max(p[0] for p in P))+24; y0,y1=int(min(p[1] for p in P))-50,int(max(p[1] for p in P))+50; q=2
    X,Y=np.meshgrid((np.arange((x1-x0)*q)+.5)/q-.5+x0,(np.arange((y1-y0)*q)+.5)/q-.5+y0); SY=Y.copy(); xs=X[0]
    for Up,Lp in EYE[who]:
        ins=(xs>Up[0][0])&(xs<Up[-1][0]); U=curve(Up,xs); Lo=np.maximum(curve(Lp,xs),U); Y0=U-30
        op=cv2.GaussianBlur(np.where(ins,Lo-U,0)[None].astype('f4'),(0,0),7*q)[0]; d=c*op*.72; top=U-6; bot=U+5
        S=np.where(Y<top+d,Y0+(Y-Y0)*(top-Y0)/(top+d-Y0),np.where(Y<bot+d,Y-d,Y)); K=34.; l0=Lo+3; l1=l0+c*(np.minimum(bot+d,l0)-l0)
        S=np.where((Y>=bot+d)&(Y>=l1)&(Y<l0+K),l0+(Y-l1)*K/(l0+K-l1),S)
        SY=np.where((xs>Up[0][0]-12)&(xs<Up[-1][0]+12)&(Y>Y0)&(Y<Lo+37),S,SY)
    p=cv2.resize(cv2.remap(img,X.astype('f4'),SY.astype('f4'),cv2.INTER_CUBIC),(x1-x0,y1-y0),interpolation=cv2.INTER_AREA); o=img.copy(); o[y0:y1,x0:x1]=np.clip(p,0,1); return o
def mouth(img,who,m):
    """口の線を上下に開く。中は暗い赤、下側に舌"""
    if m<.04 or who not in MOUTH: return img
    ln,mx=MOUTH[who]; a,b=ln[0][0],ln[-1][0]; x0,x1=int(a)-20,int(b)+20; ym=int(np.mean([p[1] for p in ln])); y0,y1=ym-50,ym+100
    X,Y=np.meshgrid(np.arange(x0,x1,dtype='f4'),np.arange(y0,y1,dtype='f4')); xs=X[0]; c=(a+b)/2+ (0 if who!='b_smile' else 6); hw=(b-a)/2*.80
    o=mx*m*np.sqrt(np.clip(1-((xs-c)/hw)**2,0,1)); L=curve(ln,xs)+1; up=.22*o; dn=.78*o; T=L-up; Bm=L+dn
    f=70.; S=np.where(Y>Bm,L+(Y-Bm)*f/np.maximum(f-dn,1),np.where(Y<T,Y+up*np.clip(1-(T-Y)/20,0,1),L)); S=np.where((Y>L+f),Y,S)
    P=cv2.remap(img,X,S.astype('f4'),cv2.INTER_LINEAR); al=np.clip(np.minimum(Y-T,Bm-Y)/1.6+.3,0,1)*(o>1.2)
    v=np.clip((Y-T)/np.maximum(o,1),0,1); col=np.array([.36,.09,.08])*(1-v[...,None])+np.array([.55,.17,.15])*v[...,None]
    tg=ss(.55,.75,v+.10*((xs-c)/hw)**2*-1)[...,None]; col=col*(1-tg)+np.array([.86,.42,.38])*tg; al=al[...,None]
    P[...,:3]=P[...,:3]*(1-al)+col*al; r=img.copy(); r[y0:y1,x0:x1]=P; return r
IM={};SH={};FT={}
def load(who):
    if who in IM: return
    im=cv2.imread(str(CUT/f'{who}.png'),-1)[...,[2,1,0,3]].astype('f4')/255; IM[who]=im; a=im[...,3]; ys=np.where(a.max(1)>.5)[0]; yb=ys[-1]; f=a[yb-260:yb].max(0); xs=np.where(f>.5)[0]; FT[who]=((xs[0]+xs[-1])/2,yb-14)
    # 影：足もとの接地影 ＋ 左へ流れる体の影（シートの光の向きに合わせる）
    h,w=a.shape; cx,by=FT[who]; m=a.copy(); m[:by-55]=0; c1=cv2.GaussianBlur(cv2.warpAffine(m,np.float32([[1.02,0,-.02*cx],[0,.55,by*.45+10]]),(w,h)),(0,0),7)
    M=np.float32([[1,.42,-.42*by],[0,.12,by*.88]]); c2=cv2.GaussianBlur(cv2.warpAffine(a,M,(w,h)),(0,0),sigmaX=20,sigmaY=9); c2*=ss(0,240,np.arange(w))[None]*ss(w,w-160,np.arange(w))[None]; SH[who]=np.clip(.62*c1+.34*c2,0,.8).astype('f4')
def render(out,who,x,y,k,t,flip=False,talk=0.,blink=0.,pop=9.,rot=0.,shake=0.,tint=(1,1,1),glow=0.,shadow=True,br=1.,alpha=1.,lean=0.):
    """x,y=足もとの画面座標, k=倍率"""
    load(who); H,W=out.shape[:2]; mz=0.75*(1-talk) if talk>0 else 0.; img=mouth(lids(IM[who],who,blink),who,talk); cx,by=FT[who]; s=-1 if flip else 1; sh,sw=img.shape[:2]
    sq=1-.07*np.exp(-7*pop)*np.cos(20*pop) if pop<1.2 else 1.; kx,ky=k*(2-sq),k*sq
    xs=sorted((x+s*(0-cx)*kx,x+s*(sw-cx)*kx)); x0,x1=max(0,int(xs[0])-10),min(W,int(xs[1])+10); y0,y1=max(0,int(y-by*ky)-10),min(H,int(y+(sh-by)*ky)+5)
    if x1<=x0 or y1<=y0: return
    X,Y=np.meshgrid(np.arange(x0,x1,dtype='f4'),np.arange(y0,y1,dtype='f4')); U=(s*(X-x)/kx+cx).astype('f4'); V=((Y-y)/ky+by).astype('f4')
    if shadow: a=cv2.remap(SH[who],U,V,cv2.INTER_LINEAR)[...,None]*alpha; out[y0:y1,x0:x1]*=1-a*np.array([.93,.96,1.],'f4')
    nx,ny=NECK.get(who,(700,880)); hm=1-ss(ny-55,ny+45,V); a=np.deg2rad(rot+1.1*np.sin(t*1.7+len(who))); rx,ry=U-nx,V-ny
    dx=hm*(-a*ry)+shake*1.6*np.sin(2*np.pi*8*t); dy=hm*(a*rx)-br*3.6*np.sin(2*np.pi*t/2.1)*(1-ss(ny+60,ny+470,V)); dx+=lean*(by-V)*(V<by)
    if who.startswith('e'): dx+=5*np.sin(t*4.1)*np.exp(-((V-250)/110)**2)*(V<400)
    if who=='e_panic' and mz>0: dy-=(V-792)*mz*np.exp(-((U-650)/80)**2-((V-792)/42)**2)   # 開いた口を声に合わせてすぼめる
    if who=='e_wave': dx+=16*np.sin(t*9)*np.exp(-((U-1060)/150)**2-((V-690)/190)**2)
    if who=='e_tap': dy+=9*max(0,np.sin(t*7))*np.exp(-((U-765)/60)**2-((V-985)/50)**2)
    if who=='b_angry': dy-=10*max(0,np.sin(t*8.5))*np.exp(-((U-905)/55)**2-((V-945)/45)**2)
    pm=np.dstack([img[...,:3]*img[...,3:],img[...,3]]); c=cv2.remap(pm,(U-dx).astype('f4'),(V-dy).astype('f4'),cv2.INTER_AREA if k<.5 else cv2.INTER_LINEAR,borderValue=(0,0,0,0))
    f=np.ones(X.shape+(3,),'f4')*np.array(tint,'f4')
    if glow: f+=glow*np.array([.75,.95,1.15],'f4')*np.exp(-((U-570)/210)**2-((V-860)/230)**2)[...,None]
    out[y0:y1,x0:x1]=c[...,:3]*f*alpha+out[y0:y1,x0:x1]*(1-c[...,3:]*alpha)
