# 音：絵のタイミング(voice/cues.json)に合わせて、声・効果音・小さな劇伴を合成する。外部音源は使わない
import json,wave,os,subprocess,sys
import numpy as np
from scipy.signal import butter,sosfilt,resample_poly
os.chdir(os.path.dirname(os.path.abspath(__file__)));SR=48000;C=json.load(open('voice/cues.json'));N=int(C['total']*SR);R=np.random.default_rng(5)
buf={k:np.zeros((N+SR*3,2)) for k in('voice','sfx','mus','amb')}
def put(b,x,t,g=1,pan=0):
    i=int(t*SR)
    if i<0:x=x[-i:];i=0
    x=x[:len(buf[b])-i];buf[b][i:i+len(x),0]+=x*g*np.sqrt((1-pan)/2)*1.41;buf[b][i:i+len(x),1]+=x*g*np.sqrt((1+pan)/2)*1.41
T=lambda d:np.arange(int(d*SR))/SR
noise=lambda d:R.standard_normal(int(d*SR))
flt=lambda x,f,k='low',o=2:sosfilt(butter(o,np.array(f)/(SR/2),k,output='sos'),x)
def sweep(f0,f1,d,p=1):t=T(d);f=f0+(f1-f0)*(t/d)**p;return np.sin(2*np.pi*np.cumsum(f)/SR)
def thump(f0,f1,d,k):return sweep(f0,f1,d,.4)*np.exp(-T(d)*k)
def whoosh(d,lo,hi):
    x=noise(d);t=T(d)/d;e=np.sin(np.pi*t**.7)**2;out=np.zeros(len(x));B=8
    for i in range(B):
        a=np.exp(-((t*B-i-.5)**2)/1.2);f=lo*(hi/lo)**(np.sin(np.pi*(i+.5)/B));out+=flt(x,[f*.75,f*1.3],'band')*a
    return out*e
def pluck(f,d=.5,b=.5,dec=.996):
    n=int(SR/f);t=np.zeros(int(d*SR));s=flt(R.uniform(-1,1,n*2),2500+3500*b)[n:];s=s-s.mean()
    for i in range(0,len(t),n):
        m=min(n,len(t)-i);t[i:i+m]=s[:m];s=dec*.5*(s+np.roll(s,1))
    return t/np.max(np.abs(t)+1e-9)
def pad(x,a,n):return np.pad(x,(int(a*SR),max(0,n-len(x)-int(a*SR))))[:n]
m=lambda n:440*2**((n-69)/12)
# ---- 効果音：短く小さく。ブロックらしい硬さは「コトッ」程度に残す ----
def tick(f,d=.06):return flt(noise(d),[900,4200],'band')*np.exp(-T(d)*150)*.5+np.sin(2*np.pi*f*T(d))*np.exp(-T(d)*95)*.5
def kick(g):return thump(170,65,.16,26)+flt(noise(.16),[700,2600],'band')*np.exp(-T(.16)*75)*.5*g
F={'step':lambda:(tick(620)*.5+pad(thump(210,120,.05,60),0,int(.06*SR)),.45),
'kick':lambda:(kick(1),.8),'shot':lambda:(kick(1.5)+pad(thump(120,45,.3,14)*.6,0,int(.16*SR)),1.0),
'trap':lambda:(thump(210,95,.12,34)+.25*flt(noise(.12),[600,2000],'band')*np.exp(-T(.12)*60),.75),
'touch':lambda:(thump(220,110,.1,42)+.2*flt(noise(.1),2000)*np.exp(-T(.1)*70),.6),
'sit':lambda:(pad(thump(120,50,.25,16),0,int(.3*SR))+pad(tick(700)*.6,.04,int(.3*SR))+pad(tick(560)*.4,.12,int(.3*SR)),.9),
'turn':lambda:(pad(tick(1050)*.6,0,int(.2*SR))+pad(tick(1250)*.8,.11,int(.2*SR)),.75),
'open':lambda:(whoosh(.55,300,1500)*.35+pad(sweep(330,494,.5)*np.sin(np.pi*T(.5)/.5)**2*.35,.05,int(.6*SR))[:int(.55*SR)],.55),
'net':lambda:(flt(noise(.45),[1500,5200],'band')*np.sin(np.pi*T(.45)/.45)**.6*np.exp(-T(.45)*6),.6)}
for s in C['sfx']:x,g=F[s['n']]();put('sfx',x*R.uniform(.94,1.05),s['t'],g*s['v'],R.uniform(-.1,.1))
sp=np.zeros(N+SR*3)
for s in C['say']:
    x=np.load(f"voice/{s['k']}.npy").astype(float);x=flt(x,80,'high');x/=np.sqrt(np.mean(x[np.abs(x)>.01]**2));put('voice',x,s['t'],.125*{'s5':.88,'s6':.92,'s7':.92}.get(s['k'],1),{'hero':-.06}.get(s['w'],0));i=int(s['t']*SR);sp[i:i+len(x)]=1
# ---- 劇伴：電子ピアノと爪弾きの、ゆっくりした4小節の繰り返し（このファイル内で作曲・合成）----
S={k:(a,a+d) for k,a,d in C['shots']}
fade=lambda x,a=.004,r=.05:x*np.minimum(1,np.arange(len(x))/(a*SR))*np.minimum(1,np.arange(len(x))[::-1]/(r*SR))
def mus(x,t,g,pan=0):put('mus',x,max(t+R.normal(0,.004),0),g*R.uniform(.93,1.06),pan)
def ep(n,t,d,g,pan=0):f=m(n);k=T(d);mus(fade((np.sin(2*np.pi*f*k+.7*np.exp(-k*5)*np.sin(2*np.pi*f*k))+.12*np.sin(4*np.pi*f*k)*np.exp(-k*4))*np.exp(-k*1.5),.008,.12),t,g,pan)
def gt(n,t,g,pan=0):mus(fade(flt(pluck(m(n),1.0,.12,.994),2600)),t,g,pan)
def bs(n,t,d,g):k=T(d);mus(fade((np.sin(2*np.pi*m(n)*k)+.18*np.sin(4*np.pi*m(n)*k))*np.exp(-k*1.6),.01,.08),t,g)
def shk(t,g):mus(flt(noise(.07),[4500,9000],'band')*np.sin(np.pi*T(.07)/.07)**2,t,g,.25)
def soft(t,g):mus(thump(95,48,.2,18),t,g)
# 和音：Cmaj7 / Am7 / Fmaj7 / G6   旋律は少なめに
CH=[(36,(55,59,64),(60,64,67,71)),(33,(55,60,64),(57,60,64,67)),(29,(53,57,64),(57,60,65,69)),(31,(55,59,64),(55,59,62,67))]
# ループ用：全体の長さをちょうど小節の整数倍にし、はみ出した余韻は冒頭へ重ねる
n=round(C['total']/(60/88*4)/4)*4;bar=C['total']/n;t1,t2,e0=S['pov'][0],S['bird'][0],S['end'][0]
print('小節',n,'テンポ',round(240/bar,1))
for b in range(n):
    t=b*bar;r,c,a=CH[b%4];q=bar/8;mid=t+bar*.5;see=t1-.8<mid<t2;full=t2<mid<e0
    for i,x in enumerate(c):ep(x,t+.012*i,bar*.98,.13,(-.3,0,.3)[i])
    if see: # 「見る」場面：爪弾きと拍を止め、高い音の広がりだけにする
        for i,x in enumerate(c):ep(x+12,t+.10+.16*i,bar*.9,.055,(.35,-.35,0)[i])
    bs(r+12 if r<33 else r,t,bar*.45,.20 if full else .13)
    for i in range(8):
        tt=t+i*q
        if not see and (full or i%2==0):gt(a[(0,2,1,3,2,1,3,2)[i]]+(12 if i in(3,6) and full else 0),tt,.10 if i%2==0 else .07,(-1)**i*.35)
        if full:
            shk(tt,.05 if i%2 else .03)
            if i in(0,4):soft(tt,.22)
            if i==5:bs(r+12 if r<33 else r,tt,q*1.6,.11)
for k in('mus','sfx'):buf[k][:SR*3]+=buf[k][N:N+SR*3];buf[k][N:]=0
x=flt(noise(N/SR+1),[200,800],'band')[:N+SR//2];w=np.linspace(0,1,SR//2);x[:SR//2]=x[:SR//2]*np.sqrt(w)+x[N:]*np.sqrt(1-w);put('amb',x[:N],0,.020)
SG,MG=.20,.62
e=np.convolve(sp,np.ones(9600)/9600,'same')[:,None];duck=1-.45*e
y=buf['voice']+buf['sfx']*SG+buf['mus']*MG*duck+buf['amb'];y=y[:N]
def lufs(p):
    o=subprocess.run(['ffmpeg','-hide_banner','-i',p,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr;s=o[o.rindex('Summary'):];return float(s.split('I:')[1].split()[0]),float(s.split('Peak:')[1].split()[0])
def save(z,p='voice/mix.wav'):
    with wave.open(p,'wb') as f:f.setnchannels(2);f.setsampwidth(2);f.setframerate(SR);f.writeframes((np.clip(z,-1,1)*32767).astype('<i2').tobytes())
g=1
for _ in range(5):
    z=y*g;k=.52;z=np.where(np.abs(z)>k,np.sign(z)*(k+(.76-k)*np.tanh((np.abs(z)-k)/(.76-k))),z);save(z);l,pk=lufs('voice/mix.wav');g*=10**((-15-l)/20)
print('LUFS',l,'peak',pk);
for k in buf:print(k,round(20*np.log10(np.sqrt(np.mean(buf[k]**2))+1e-9),1))
# 声の聞こえやすさの目安：台詞ごとに、300〜4000Hzでの声と（効果音＋劇伴）の差
bg=(buf['sfx']*SG+buf['mus']*MG*duck)[:N].mean(1)if len(e)>=N else 0;vv=buf['voice'][:N].mean(1);db=lambda x:10*np.log10(np.mean(x**2)+1e-12)
B1,V1=flt(bg,[300,4000],'band'),flt(vv,[300,4000],'band')
print('声-伴奏(dB)',{s['k']:round(db(V1[int(s['t']*SR):int(s['t']*SR)+len(np.load('voice/'+s['k']+'.npy'))])-db(B1[int(s['t']*SR):int(s['t']*SR)+len(np.load('voice/'+s['k']+'.npy'))]),1) for s in C['say']})
