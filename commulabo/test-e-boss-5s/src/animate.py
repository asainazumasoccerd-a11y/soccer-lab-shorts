"""シートの切り抜き2体を変形アニメーションして背景と合成。 animate.py outdir [t ...]（t省略で全フレーム）"""
import sys,json,os,subprocess,numpy as np,cv2
from multiprocessing import Pool
cv2.setNumThreads(1)
FPS,N,W,H=30,150,1080,1920
L=json.load(open('layout.json')); GY=1605
def load(p): return cv2.imread(p,-1)[...,[2,1,0,3]].astype('f4')/255
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def bump(t,c,w): return float(np.exp(-((t-c)/w)**2))
def blink(t,c,d=.075): return float(np.clip(1.25-abs(t-c)/d*.75,0,1)) if abs(t-c)<d*1.7 else 0.
# まぶた線U, 下まぶたL, 引き伸ばし上端Y0（シート座標）
EYE={'e':[([(477,708),(522,698),(565,692),(577,698)],[(480,711),(487,717),(507,740),(537,749),(571,741),(576,703)],663),
          ([(706,684),(747,688),(827,692)],[(709,690),(717,724),(730,734),(753,739),(783,736),(803,724),(818,697),(824,693)],640)],
     'b':[([(483,671),(530,663),(573,657),(587,664)],[(488,673),(495,676),(510,696),(537,704),(563,698),(583,684),(586,666)],637),
          ([(707,645),(763,642),(830,637)],[(709,647),(723,671),(750,681),(777,682),(803,669),(822,643),(828,639)],612)]}
def curve(p,x): p=np.array(p,float); return np.interp(x,p[:,0],p[:,1])
R=(440,590,960,790)  # 顔クロップ
def lids(img,who,c):
    """c>0:閉じる(1=全閉) c<0:見開く。列ごとの逆写像、2倍で描いて縮小"""
    if abs(c)<.004: return img
    x0,y0,x1,y1=R; q=2
    X,Y=np.meshgrid((np.arange((x1-x0)*q)+.5)/q-.5+x0,(np.arange((y1-y0)*q)+.5)/q-.5+y0); X=X.astype('f4');Y=Y.astype('f4'); SY=Y.copy()
    for Up,Lp,Y0 in EYE[who]:
        xs=X[0]; ins=(xs>Up[0][0])&(xs<Up[-1][0])
        U=curve(Up,xs); Lo=np.maximum(curve(Lp,xs),U)
        op=np.where(ins,Lo-U,0); op=cv2.GaussianBlur(op[None].astype('f4'),(0,0),7*q)[0]  # 開き量を滑らかに
        e=.6 if c>0 else 1.; d=c*op*e; top=U-6; bot=U+5
        up=Y0+(Y-Y0)*(top-Y0)/(top+d-Y0)
        S=np.where(Y<top+d,up,np.where(Y<bot+d,Y-d,Y))
        if c<0: S=np.where((Y>=bot+d)&(Y<Lo),Lo-(Lo-Y)*np.maximum(Lo-bot,.1)/np.maximum(Lo-bot-d,.1),S)
        else:   # 下まぶたも持ち上げ、全閉時に線の位置で合わせる
            K=34.; l0=Lo+3; l1=l0+c*(np.minimum(bot+d,l0)-l0)
            sk=l0+(Y-l1)*K/(l0+K-l1); S=np.where((Y>=bot+d)&(Y>=l1)&(Y<l0+K),sk,S)
        SY=np.where((xs>Up[0][0]-12)&(xs<Up[-1][0]+12)&(Y>Y0)&(Y<Lo+37),S,SY)
    p=cv2.remap(img,X,SY.astype('f4'),cv2.INTER_CUBIC); p=cv2.resize(p,(x1-x0,y1-y0),interpolation=cv2.INTER_AREA)
    o=img.copy(); o[y0:y1,x0:x1]=np.clip(p,0,1); return o
def split_drop(img):
    x0,y0,x1,y1=850,654,910,752; c=img[y0:y1,x0:x1,:3]; v,u=np.mgrid[-1:1:(y1-y0)*1j,-1:1:(x1-x0)*1j]
    hole=(np.abs(u)<.6)&(np.abs(v)<.8)
    ang=ss(1.,.8,np.maximum(np.abs(u)*1.0/.85,np.abs(v)/.95)).astype('f4')[...,None]
    A=np.stack([u**i*v**j for i in range(4) for j in range(4-i)],-1); m=~hole&(c.mean(-1)>.55)
    k,*_=np.linalg.lstsq(A[m],c[m],rcond=None); sk=(A@k).astype('f4')
    delta=(c-sk)*ang; base=img.copy(); base[y0:y1,x0:x1,:3]=c-delta
    return base,delta,(x0,y0)
def G(X,Y,cx,cy,sx,sy): return np.exp(-((X-cx)/sx)**2-((Y-cy)/sy)**2)
def pose(who,t):
    p={}
    if who=='e':
        fr=ss(1.45,1.7,t)                      # 固まる
        p['br']=3.5*np.sin(2*np.pi*t/1.7)*(1-fr)-3*fr+1.2*fr*ss(4.2,4.9,t)
        p['rot']=-1.0*ss(0,1.3,t)+1.6*bump(t,1.62,.13)-.5*ss(2.6,4.6,t)
        p['dy']=3*ss(.1,1.3,t)-6*bump(t,1.62,.13)+3*ss(2.6,4.6,t)
        p['lid']=blink(t,.75)-.30*ss(1.5,1.62,t)*(1-.55*ss(2.6,3.4,t))+(blink(t,3.55)*1.15)
        scan=2.6*np.sin(2*np.pi*t/1.05)*(1-fr); p['ix']=scan+fr*.9*np.sin(2*np.pi*5.5*t)*(1-ss(2.9,3.4,t))
        p['brow']=-7*ss(1.5,1.64,t)+3*ss(2.6,3.4,t)
        p['thumb']=(1-fr)*4.5*max(bump(t,.4,.08),bump(t,1.05,.08))
        p['shk']=fr*ss(1.75,2.1,t)*.9*np.sin(2*np.pi*7.5*t)
        p['ah']=3.5*np.sin(2*np.pi*t/1.9)*(1-fr)+9*np.exp(-max(t-1.6,0)*3)*np.sin((t-1.6)*17)*(t>1.6)
        p['mouth']=1.6*fr*np.sin(2*np.pi*3.2*t)*ss(2.,2.4,t)*(1-ss(3.4,4,t))
    else:
        p['br']=3.2*np.sin(2*np.pi*(t-.4)/2.6)
        p['rot']=-1.7*ss(1.9,3.0,t); p['dy']=5*ss(1.9,3.0,t)
        p['lid']=blink(t,1.25,.085)+blink(t,4.25,.085)+.16*ss(2.2,3.0,t)*(t<4.05 or t>4.45)
        p['ix']=-2.2*ss(2.2,2.6,t); p['brow']=-7*ss(2.5,2.9,t)
        p['tap']=-9*sum(bump(t,c,.075) for c in(.55,.95,1.35,3.15,3.55,3.95))
    return p
def disp(who,p,X,Y):
    dx=np.zeros_like(X); dy=np.zeros_like(X)
    if who=='e':
        s=ss(630,700,X); hm=(1-ss(775,842,Y))*(1-s)+(1-ss(872,950,Y))*s; piv=(700,870)
    else: hm=1-ss(848,935,Y); piv=(690,850)
    a=np.deg2rad(p['rot']); rx,ry=X-piv[0],Y-piv[1]
    dx+=hm*(-a*ry); dy+=hm*(a*rx+p['dy'])
    dy-=p['br']*(1-ss(930,1330,Y))
    if who=='e':
        for cx,cy,s_ in((510,630,1),(748,612,1)): dy+=p['brow']*G(X,Y,cx,cy,75,24)
        for cx,cy in((543,722),(742,712)): dx+=p['ix']*G(X,Y,cx,cy,26,22)
        dx+=p['ah']*G(X,Y,745,205,75,60); dy+=p['mouth']*G(X,Y,655,828,45,14)
        ph=G(X,Y,565,1010,170,190); dx+=p['shk']*ph; dy+=p['thumb']*G(X,Y,640,1040,38,24)
    else:
        dy+=p['brow']*G(X,Y,760,570,80,40)
        for cx,cy in((553,682),(763,664)): dx+=p['ix']*G(X,Y,cx,cy,26,20)
        dy+=p['tap']*G(X,Y,825,962,48,38)
    return dx,dy
def init():
    global E,B,BG,DR,DO
    e=load('src/e.png'); E,DR,DO=split_drop(e); B=load('src/b.png')
    BG=cv2.resize(cv2.imread(os.environ.get('BG','bg.png'))[...,::-1].astype('f4')/255,(1620,2880),interpolation=cv2.INTER_CUBIC)
    import shoes  # 接地影を床に焼き込む
    for who in 'be':
        k,ox,oy=L[who]; q=1.5
        M=np.array([[k*q,0,ox*q],[0,k*q,(oy-GY*k)*q]],'f4')
        for m in shoes.masks(who,E.shape[:2]):
            m[:1565]=0
            f=lambda dy,sx,sy:cv2.GaussianBlur(cv2.warpAffine(m,M+np.array([[0,0,0],[0,0,dy*q]],'f4'),(1620,2880),flags=cv2.INTER_AREA),(0,0),sigmaX=sx,sigmaY=sy)
            sh=(1-.62*np.clip(f(3,4,3)*1.2,0,1))*(1-.42*f(5,20,8)); BG*=(sh[...,None]**np.array([.92,1.,1.06],'f4'))
def sweat(img,t):
    g=ss(2.0,2.65,t)
    if g<=0: return img
    s=1.35*g; dy=-14+4*ss(2.6,3.1,t)+58*ss(3.1,4.75,t); dx=-13*ss(3.1,4.75,t)
    h,w=DR.shape[:2]; o=img.copy(); x0,y0=820,640; ww,hh=130,190
    # 上端アンカーで成長
    M=np.array([[s,0,DO[0]-x0+dx+w/2*(1-s)],[0,s*(1+.1*ss(3.1,3.6,t)),DO[1]-y0+dy+10*(1-s)]],'f4')
    d=cv2.warpAffine(DR,M,(ww,hh),flags=cv2.INTER_LINEAR); o[y0:y0+hh,x0:x0+ww,:3]=np.clip(o[y0:y0+hh,x0:x0+ww,:3]+d*1.25*min(1,g*1.6),0,1); return o
def frame(t):
    z=float(1+.06*ss(-.6,5.6,t)); cx,cy=400,960
    x,y=np.meshgrid(np.arange(W,dtype='f4'),np.arange(H,dtype='f4')); x=(x-cx)/z+cx; y=(y-cy)/z+cy; x=x.astype('f4'); y=y.astype('f4')
    out=cv2.remap(BG,(x+.5)*1.5-.5,(y+.5)*1.5-.5,cv2.INTER_LINEAR)
    for who,img in(('b',B),('e',E)):
        p=pose(who,t); img=lids(img,who,p['lid'])
        if who=='e': img=sweat(img,t)
        k,ox,oy=L[who]; X=(x-ox)/k; Y=(y-oy)/k+GY
        dx,dy=disp(who,p,X,Y)
        pm=np.dstack([img[...,:3]*img[...,3:],img[...,3]])
        c=cv2.remap(pm,(X-dx).astype('f4'),(Y-dy).astype('f4'),cv2.INTER_LINEAR,borderValue=(0,0,0,0))
        rgb=c[...,:3]
        out=rgb+out*(1-c[...,3:])
    return (np.clip(out,0,1)*255+.5).astype('u1')
def job(a):
    i,p=a; cv2.imwrite(p,frame(i/FPS)[...,::-1])
if __name__=='__main__':
    d=sys.argv[1]; os.makedirs(d,exist_ok=True); ts=sys.argv[2:]
    J=[(round(float(t)*FPS),f'{d}/t{t}.png') for t in ts] or [(i,f'{d}/{i:04d}.png') for i in range(N)]
    with Pool(4,init) as P: P.map(job,J,1)
    if not ts: subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate',str(FPS),'-i',f'{d}/%04d.png','-c:v','libx264','-crf','16','-preset','medium','-pix_fmt','yuv420p','-vf','scale=out_color_matrix=bt709:out_range=tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','test.mp4'],check=True)
