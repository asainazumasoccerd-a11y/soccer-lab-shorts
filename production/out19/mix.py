"""声・効果音・伴奏を合成して1本の音声にする。外部音源は使わない（効果音と楽器の作り方は production/test-g/mix.py を流用）
 python mix.py WORKフォルダ"""
import json,os,subprocess,sys,wave
import numpy as np
from scipy.signal import butter,sosfilt
import film
W=sys.argv[1];SR=48000;N=int(film.TOTAL*SR);R=np.random.default_rng(19);V=json.load(open(f'{W}/voice/voice.json'))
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
F['pop']=lambda:(sweep(420,760,.09)*np.exp(-T(.09)*30)*.6,.5)                         # 印が出る
F['find']=lambda:(sum(pad(np.sin(2*np.pi*f*T(.5))*np.exp(-T(.5)*7),d,int(.6*SR)) for f,d in((784,0),(1175,.07)))*.3,.6)   # 見つけた
F['bad']=lambda:(sweep(200,120,.45)*np.exp(-T(.45)*6)*.7+pad(sweep(150,95,.4)*np.exp(-T(.4)*6)*.6,.05,int(.45*SR)),.7)
S0=film.START
# (場面, 秒, 音, 大きさ, 左右)
CUE=[('watch',.45,'pop',.5,.1),('watch',1.65,'find',.7,.1),('watch',.9,'touch',.4,-.1),('watch',2.3,'touch',.4,-.1),('watch',4.9,'open',.6,0),('watch',5.2,'pop',.6,.1),
('fail',.3,'touch',.5,-.2),('fail',.9,'touch',.5,-.1),('fail',1.72,'kick',.9,.1),('fail',1.76,'bad',.8,0),('fail',2.3,'touch',.6,.3),('fail',2.8,'touch',.4,.5),
('dark',.1,'open',.5,0),('dark',.6,'pop',.7,0),('dark',4.0,'open',.4,0),('dark',4.25,'pop',.7,0),
('back',.3,'pop',.4,0),('back',1.35,'open',.6,.2),('back',1.7,'find',.8,.2),
('blind',.15,'open',.6,0),('blind',1.0,'kick',.9,0),('blind',2.35,'pop',.7,-.3),('blind',3.3,'trap',.9,.3),('blind',4.3,'find',.8,0),
('step',.8,'pop',.6,-.2),('step',1.2,'kick',.9,.1),('step',2.2,'pop',.7,.2),('step',2.75,'pop',.6,.1),('step',3.25,'trap',.8,-.4),
('go',.2,'pop',.6,-.2),('go',.95,'trap',.9,.1),('go',1.2,'open',.5,.1),('go',1.6,'touch',.7,.1),('go',2.3,'touch',.7,.1),
('d1',.2,'pop',.6,-.3),('d1',1.9,'kick',.8,-.2),('d1',2.0,'pop',.4,0),('d1',2.95,'trap',.8,.4),('d1',4.1,'trap',.8,0),
('d2',.2,'pop',.6,-.3),('d2',.8,'pop',.5,.1),('d2',2.35,'kick',.9,0),('d2',3.35,'trap',.7,-.4),
('coach',1.1,'kick',.9,0),('coach',1.25,'find',.8,.1),('coach',1.9,'step',.6,.2),
('home',1.0,'pop',.5,-.3),('home',1.8,'touch',.7,-.3),('home',2.7,'find',.8,.3),('home',4.0,'pop',.6,.3),('home',6.05,'pop',.7,-.1),('home',6.55,'step',.8,-.1)]
for n,t,k,v,pn in CUE:x,g=F[k]();put('sfx',x*R.uniform(.95,1.05),S0[n]+t,g*v,pn)
sp=np.zeros(N+SR*3);SAY=[(k,S0[n]+t) for n,_,l in film.SHOTS for k,t in l]
for k,t in SAY:
    x=np.load(f'{W}/voice/{k}.npy').astype(float);x=flt(x,80,'high');x/=np.sqrt(np.mean(x[np.abs(x)>.01]**2));put('voice',x,t,.125*{'s1':.9,'s2':.92}.get(k,1),{'p':.12,'s':-.1,'c':.15}.get(k[0],0));i=int(t*SR);sp[i:i+len(x)]=1
fade=lambda x,a=.004,r=.05:x*np.minimum(1,np.arange(len(x))/(a*SR))*np.minimum(1,np.arange(len(x))[::-1]/(r*SR))
def mus(x,t,g,pan=0):put('mus',x,max(t+R.normal(0,.004),0),g*R.uniform(.93,1.06),pan)
def ep(n,t,d,g,pan=0):f=m(n);k=T(d);mus(fade((np.sin(2*np.pi*f*k+.7*np.exp(-k*5)*np.sin(2*np.pi*f*k))+.12*np.sin(4*np.pi*f*k)*np.exp(-k*4))*np.exp(-k*1.5),.008,.12),t,g,pan)
def gt(n,t,g,pan=0):mus(fade(flt(pluck(m(n),1.0,.12,.994),2600)),t,g,pan)
def bs(n,t,d,g):k=T(d);mus(fade((np.sin(2*np.pi*m(n)*k)+.18*np.sin(4*np.pi*m(n)*k))*np.exp(-k*1.6),.01,.08),t,g)
def shk(t,g):mus(flt(noise(.07),[4500,9000],'band')*np.sin(np.pi*T(.07)/.07)**2,t,g,.25)
def soft(t,g):mus(thump(95,48,.2,18),t,g)
# 和音：Cmaj7 / Am7 / Fmaj7 / G6   旋律は少なめに
CH=[(36,(55,59,64),(60,64,67,71)),(33,(55,60,64),(57,60,64,67)),(29,(53,57,64),(57,60,65,69)),(31,(55,59,64),(55,59,62,67))]
n=round(film.TOTAL/(60/92*4));bar=film.TOTAL/n;print('小節',n,'テンポ',round(240/bar,1))
d0,d1,u1=S0['dark'],S0['back'],S0['step']
for b in range(n):
    t=b*bar;r,c,a=CH[b%4] if b<n-1 else CH[0];q=bar/8;mid=t+bar*.5;low=d0-.4<mid<d1;full=mid>u1 or mid<d0
    for i,x in enumerate(c):ep(x-(12 if low else 0),t+.012*i,bar*.98,.10 if low else .13,(-.3,0,.3)[i])          # 見えていない場面は低く静かに
    if b==n-1:bs(36,t,bar*.9,.2);break
    bs(r+12 if r<33 else r,t,bar*.45,.20 if full else .13)
    if low:continue
    for i in range(8):
        tt=t+i*q
        if full or i%2==0:gt(a[(0,2,1,3,2,1,3,2)[i]]+(12 if i in(3,6) and full else 0),tt,.10 if i%2==0 else .07,(-1)**i*.35)
        if full:
            shk(tt,.05 if i%2 else .03)
            if i in(0,4):soft(tt,.22)
            if i==5:bs(r+12 if r<33 else r,tt,q*1.6,.11)
x=flt(noise(N/SR+1),[200,800],'band')[:N];put('amb',x,0,.018)
SG,MG=.22,.60
e=np.convolve(sp,np.ones(9600)/9600,'same')[:,None];duck=1-.45*e
y=(buf['voice']+buf['sfx']*SG+buf['mus']*MG*duck+buf['amb'])[:N]
k=int(.35*SR);y[-k:]*=np.linspace(1,0,k)[:,None]**.7;y[:240]*=np.linspace(0,1,240)[:,None]
def lufs(p):
    o=subprocess.run(['ffmpeg','-hide_banner','-i',p,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr;s=o[o.rindex('Summary'):];return float(s.split('I:')[1].split()[0]),float(s.split('Peak:')[1].split()[0])
def save(z,p=f'{W}/mix.wav'):
    with wave.open(p,'wb') as f:f.setnchannels(2);f.setsampwidth(2);f.setframerate(SR);f.writeframes((np.clip(z,-1,1)*32767).astype('<i2').tobytes())
g=1
for _ in range(5):
    z=y*g;k=.42;z=np.where(np.abs(z)>k,np.sign(z)*(k+(.62-k)*np.tanh((np.abs(z)-k)/(.62-k))),z);save(z);l,pk=lufs(f'{W}/mix.wav');g*=10**((-15-l)/20)
print('LUFS',l,'peak',pk)
bg=(buf['sfx']*SG+buf['mus']*MG*duck)[:N].mean(1);vv=buf['voice'][:N].mean(1);db=lambda x:10*np.log10(np.mean(x**2)+1e-12)
B1,V1=flt(bg,[300,4000],'band'),flt(vv,[300,4000],'band');sl=lambda k,t:slice(int(t*SR),int((t+V[k]['d'])*SR))
print('声-伴奏(dB)',{k:round(db(V1[sl(k,t)])-db(B1[sl(k,t)]),1) for k,t in SAY})
