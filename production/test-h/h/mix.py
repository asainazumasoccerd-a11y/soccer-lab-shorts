# 音：声＋環境音＋足音・ボール音＋映画的な劇伴。すべてこのファイル内で合成（外部音源なし）
import json,wave,subprocess,sys,numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
import edit as E,shots as X
S=E.S;SR=48000;N=int(E.TOTAL/30*SR);PAD=SR*4;R=np.random.default_rng(3);B={k:np.zeros((N+PAD,2)) for k in('voice','sfx','mus','amb')}
T=lambda d:np.arange(int(d*SR))/SR
nz=lambda d:R.standard_normal(int(d*SR))
def flt(x,f,k='low',o=2):return sosfilt(butter(o,np.array(f)/(SR/2),k,output='sos'),x,axis=0)
def put(b,x,t,g=1.,pan=0.):
    i=int(t*SR);x=x[max(0,-i):];i=max(i,0);x=x[:len(B[b])-i]
    if x.ndim==1:x=np.stack([x*np.sqrt((1-pan)/2),x*np.sqrt((1+pan)/2)],1)*1.41
    B[b][i:i+len(x)]+=x*g
def sweep(a,b,d,p=1):t=T(d);f=a+(b-a)*(t/d)**p;return np.sin(2*np.pi*np.cumsum(f)/SR)
# 屋外グラウンドの響き（短い反射と遠い尾）
ir=nz(1.6)*np.exp(-T(1.6)*4.2);ir=flt(ir,[250,3800],'band');ir2=flt(nz(1.6)*np.exp(-T(1.6)*4.4),[250,3800],'band');IR=np.stack([ir,ir2],1);IR/=np.sqrt((IR**2).sum(0))
def verb(x,g):
    y=np.stack([fftconvolve(x[:,c],IR[:,c])[:len(x)] for c in(0,1)],1);return x+y*g
grass=lambda d,k:flt(nz(d),[1800,7500],'band')*np.exp(-T(d)*k)*(.6+.4*np.abs(flt(nz(d),60)*8).clip(0,1.5))
def step(s=1.):d=.16*s;return sweep(120/s,55/s,d,.4)*np.exp(-T(d)*38/s)*.6+grass(d,28/s)*.32
def kick(s=1.):d=.22*s;return sweep(260/s,75/s,d,.3)*np.exp(-T(d)*24/s)+flt(nz(d),[500/s,2800/s],'band')*np.exp(-T(d)*85/s)*.55+grass(d,30)*.12
def trap(s=1.):d=.18*s;return sweep(210/s,95/s,d,.4)*np.exp(-T(d)*32/s)*.9+flt(nz(d),[400/s,1800/s],'band')*np.exp(-T(d)*60/s)*.3+grass(d,24)*.2
def net():d=.7;return flt(nz(d),[1400,6000],'band')*np.sin(np.pi*np.clip(T(d)/d,0,1))**.5*np.exp(-T(d)*5)*(.7+.3*np.sin(T(d)*160))
def roll(d):return flt(nz(d),[300,1500],'band')*np.sin(np.pi*T(d)/d)**.5*(.7+.3*np.sin(T(d)*38))
def whoosh(d,lo,hi):
    t=T(d)/d;x=nz(d);o=np.zeros(len(x))
    for i in range(9):f=lo*(hi/lo)**np.sin(np.pi*(i+.5)/9);o+=flt(x,[f*.7,f*1.35],'band')*np.exp(-((t*9-i-.5)**2)/1.3)
    return o*np.sin(np.pi*t)**1.5
def boom(d=2.2,a=78,b=30):return sweep(a,b,d,.35)*np.exp(-T(d)*2.2)
def riser(d):t=T(d)/d;return flt(nz(d),[900,7000],'band')*t**3*.5+sweep(180,720,d,2)*t**3*.18
D=X.build(E.L);t0=lambda s:E.T0[s]/30
def when(s,te):
    d=D[s];f=np.arange(0,d['n'],.25);v=np.array([d['time'](x) for x in f])-te;k=np.where(np.sign(v[1:])!=np.sign(v[:-1]))[0];return None if not len(k) else (t0(s)+f[k[0]]/30,abs(d['time'](f[k[0]]+.5)-d['time'](f[k[0]]-.5))*30)
M,SE,K,TP=X.J('hero_M'),X.J('hero_S'),X.J('kick'),X.J('hero_P')['trap']
# 足音：つま先が地面に着く瞬間を骨格から拾う
def feet(n):
    z=np.load(X.C+n+'_sk.npz');o=[]
    for s in('Left','Right'):
        q=z[s+'ToeBase'];v=np.linalg.norm(np.gradient(q[:,:2],axis=0),axis=1)*60;c=(v<.55)&(q[:,2]<q[:,2].min()+.05);o+=[i/60 for i in range(6,len(c)) if c[i] and not c[i-6:i].any()]
    return sorted(o)
FT={}
for s,d in D.items():
    for ch,tk in d['cast']:
        if tk.split('_')[1] in('L','W','P'):continue
        FT.setdefault(tk,feet(tk))
        for e in FT[tk]:
            w=when(s,e)
            if not w or s=='F':continue
            sp=max(w[1],.25);g=.30 if ch=='opp' else .24
            if s=='C':g=.10
            if s=='G':g=.42
            put('sfx',step(min(1/sp,2.6)),w[0],g*R.uniform(.8,1.1),-.35 if ch=='opp' and s=='G' else R.uniform(-.2,.2))
def ev(s,e,fn,g):
    w=when(s,e)
    if w:put('sfx',fn(min(1/max(w[1],.25),2.4)),w[0],g)
for s in('B','C'):ev(s,M['trap']-2.1,kick,.32)
ev('D',M['trap'],trap,.85);ev('D',M['poke'],kick,1.0);ev('I',SE['touch'],trap,.85);ev('I',SE['touch']-1.75,kick,.3)
for e in json.load(open(X.C+'touch.json'))[1:]:ev('J',e,trap,.5);ev('I',e,trap,.5)
ev('K',K['kick'],kick,1.25);w=when('K',K['hit']);put('sfx',net(),w[0]-.01,1.0);put('sfx',boom(1.2,95,40),when('K',K['kick'])[0],.5);ev('N',TP,trap,.85);ev('N',TP-2.1,kick,.28)
put('sfx',roll(1.7),t0('C')+.3,.16);put('sfx',roll(1.5),t0('N')+.4,.12)
# 首振りの風切りと布ずれ
for s,l in(('A',(4.75,5.65)),('O',(1.75+0,2.75,)),('F2',(SE['look'][0]+.05,SE['look'][2]+.05))):
    for e in l:
        w=when(s,e)
        if w:put('sfx',whoosh(.42,350,1500),w[0],.20)
put('sfx',whoosh(.5,250,1300),t0('G')+.22,.42,-.3);put('sfx',whoosh(.7,250,1600),t0('G')+2.42,.45,.3);put('sfx',whoosh(.4,400,1800),t0('N1')-.12,.22)
# 目線カット：鼓動と沈む低音
def beat(g,t):put('sfx',sweep(72,42,.16,.5)*np.exp(-T(.16)*20),t,g);put('sfx',sweep(62,38,.18,.5)*np.exp(-T(.18)*20),t+.20,g*.7)
for i in range(3):beat(.75,t0('C')+.12+i*.72)
for i in range(6):beat(.6,t0('G')+.1+i*.82)
put('sfx',boom(),t0('C')-.02,.8);put('sfx',boom(),t0('G')-.02,.75);put('sfx',boom(1.8),when('D',M['poke'])[0],.7);put('sfx',boom(1.6,70,34),t0('H'),.4)
# 巻き戻し
d=1.15;x=nz(d);t=T(d)/d;rv=flt(x,[500,4200],'band')*(.3+.7*(np.sin(2*np.pi*np.cumsum(9+30*np.sin(np.pi*t))/SR)>0))*np.sin(np.pi*t)**.6*.5+sweep(300,1500,d,.8)*np.sin(np.pi*t)*.10;put('sfx',rv,t0('F')-.03,.42);put('sfx',riser(.9)[::1],t0('F2')-.9,.35)
# ---- 環境音：夕方の風、虫の声、遠くの街 ----
n=N+SR;w=flt(np.stack([nz(n/SR),nz(n/SR)],1),[90,520],'band');lf=.75+.25*np.sin(2*np.pi*np.arange(len(w))/SR*2/(E.TOTAL/30))[:,None];w*=lf;w/=w.std();c=flt(np.stack([nz(n/SR),nz(n/SR)],1),[50,140],'band');c/=c.std()
tt=np.arange(len(w))/SR;ins=sum(np.sin(2*np.pi*f*tt)*(np.clip(np.sin(2*np.pi*r*tt+p),0,1)**2)*(.6+.4*np.sin(2*np.pi*q*tt+p)) for f,r,q,p in((4120,13,.31,0),(4480,11,.23,2),(3890,15,.19,4)))
am=w*.010+c*.006;am[:,0]+=ins[:len(am)]*.0011;am[:,1]+=np.roll(ins,900)[:len(am)]*.0011;u=np.linspace(0,1,SR)[:,None];am[:SR]=am[:SR]*np.sqrt(u)+am[N:N+SR]*np.sqrt(1-u);am=am[:N]
gA=np.ones(N)
for s in('C','G'):a,b=int(t0(s)*SR),int((t0(s)+E.L[s]/30)*SR);gA[a:b]=.18
gA=np.convolve(np.pad(gA,4800,mode='edge'),np.ones(9600)/9600,'same')[4800:-4800][:N];B['amb'][:N]=am*gA[:,None]
# ---- 劇伴：Dマイナー。柔らかいピアノと弦の広がり、低い脈。見る場面で音数を消し、入れ替わりから開ける ----
hz=lambda n:440*2**((n-69)/12)
def piano(n,d,v=1.):
    f=hz(n);t=T(d);x=sum(np.sin(2*np.pi*f*h*np.sqrt(1+.0004*h*h)*t+R.uniform(0,6))*np.exp(-t*(1.1+.5*h))*a for h,a in enumerate((1,.42,.2,.09,.05),1));return x*np.minimum(t/.006,1)*np.minimum((d-t)/.15,1).clip(0,1)*v+flt(nz(d),[200,900],'band')*np.exp(-t*60)*.05
def strg(n,d,a=.8,r=1.2,br=1800):
    f=hz(n);t=T(d);x=np.zeros((len(t),2))
    for k in range(5):
        for c in(0,1):
            ph=f*(1+R.normal(0,.0022))*t+R.random()+.0009*np.sin(2*np.pi*(4.6+k*.2)*t);x[:,c]+=2*(ph%1)-1
    x=flt(x,br)*.2;e=np.minimum(t/a,1)*np.clip((d-t)/r,0,1);return x*(e*e*(3-2*e))[:,None]
bars=16;bar=N/SR/bars;CH=[(38,(57,62,65),(74,77,81)),(34,(58,62,65),(74,77,82)),(41,(57,60,65),(72,77,81)),(36,(55,60,64),(72,76,79))]
sees=[(t0('C')-.1,t0('D')),(t0('G')-.1,t0('H'))];ins_=lambda t:any(a<=t<b for a,b in sees)
for b in range(bars):
    t=b*bar;r,c,m=CH[b%4];late=t>=t0('I')-.4 and t<t0('O')-.5
    for i,x in enumerate(c):
        if not ins_(t+bar*.4):put('mus',strg(x,bar*1.5,.7,1.1,2100 if late else 1300),t,.085 if late else .06)
    put('mus',strg(r,bar*1.4,.5,1.,420),t,.16 if late else .12)
    for j in range(8):
        q=t+j*bar/8
        if ins_(q):
            continue
        if j in((0,3,6) if not late else(0,2,3,5,6)):put('mus',piano(m[(j+b)%3]-(0 if j%2 else 12),2.2,.9),q+R.normal(0,.006),.105 if j==0 else .075,(-.3,.3)[j%2])
        if late:put('mus',sweep(95,46,.22,.4)*np.exp(-T(.22)*16),q,.26 if j%4==0 else 0);put('mus',flt(nz(.06),[5000,10000],'band')*np.exp(-T(.06)*70),q,.05 if j%2 else .025,.3)
        elif b>=1 and j%4==0:put('mus',sweep(80,42,.3,.4)*np.exp(-T(.3)*12),q,.14)
for a,b in sees: # 見る場面は高い弦だけが細く鳴る
    for n_,g in((81,.030),(86,.018)):put('mus',strg(n_,b-a+.6,.5,.6,3800),a,g)
B['mus']=verb(B['mus'],.35)
# ---- 声 ----
sp=np.zeros(N+PAD)
for k,s,a in E.SAY:
    x=np.load(S+f'voice/voice/{k}.npy').astype(float);x=flt(x,75,'high');x/=np.sqrt(np.mean(x[np.abs(x)>.01]**2));kid=k[0]=='s';g=(.115 if kid else .125)*{'s5':1.5,'n1':1.12}.get(k,1);x=x+.12*flt(x,[2500,6000],'band');y=np.stack([x,x],1)*g;i=int((t0(s)+a)*SR);y=np.concatenate([y,np.zeros((SR,2))]);y=verb(y,.16 if kid else .025);B['voice'][i:i+len(y)]+=y;sp[i:i+len(x)]=1
B['sfx']=verb(B['sfx'],.14)
for k in('mus','sfx'):B[k][:PAD]+=B[k][N:N+PAD]
e=np.convolve(sp,np.ones(7200)/7200,'same')[:N,None];mg,sg=.60,.24;y=(B['voice'][:N]+B['sfx'][:N]*sg*(1-.30*e)+B['mus'][:N]*mg*(1-.48*e)+B['amb'][:N])
def lufs(p):
    o=subprocess.run(['ffmpeg','-hide_banner','-i',p,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr;s=o[o.rindex('Summary'):];return float(s.split('I:')[1].split()[0]),float(s.split('Peak:')[1].split()[0])
def save(z,p):
    with wave.open(p,'wb') as f:f.setnchannels(2);f.setsampwidth(2);f.setframerate(SR);f.writeframes((np.clip(z,-1,1)*32767).astype('<i2').tobytes())
g=1
for _ in range(6):
    z=y*g;k=.5;z=np.where(np.abs(z)>k,np.sign(z)*(k+.27*np.tanh((np.abs(z)-k)/.27)),z);save(z,S+'mix.wav');l,pk=lufs(S+'mix.wav');g*=10**((-15-l)/20)
print('LUFS',l,'peak',pk,{k:round(20*np.log10(np.sqrt(np.mean(v[:N]**2))+1e-9),1) for k,v in B.items()})
bg=(B['sfx'][:N]*sg*(1-.3*e)+B['mus'][:N]*mg*(1-.48*e)).mean(1);f=lambda x:flt(x,[300,4000],'band');b1,v1=f(bg),f(B['voice'][:N].mean(1));db=lambda x:10*np.log10(np.mean(x**2)+1e-12)
print('声-伴奏dB',{k:round(db(v1[(i:=int((t0(s)+a)*SR)):i+int(E.V[k]['d']*SR)])-db(b1[i:i+int(E.V[k]['d']*SR)]),1) for k,s,a in E.SAY})
