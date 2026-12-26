# 音：絵のタイミング(voice/cues.json)に合わせて、声・効果音・小さな劇伴を合成する。外部音源は使わない
import json,wave,os,subprocess,sys
import numpy as np
from scipy.signal import butter,sosfilt,resample_poly
os.chdir(os.path.dirname(os.path.abspath(__file__)));SR=48000;C=json.load(open('voice/cues.json'));N=int(C['total']*SR);R=np.random.default_rng(4)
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
def marimba(f,d=.45):t=T(d);return(np.sin(2*np.pi*f*t)*np.exp(-t*9)+.35*np.sin(2*np.pi*f*3.93*t)*np.exp(-t*28))*np.minimum(t*900,1)
def bell(f,d=1.):t=T(d);return sum(a*np.sin(2*np.pi*f*m*t)*np.exp(-t*k) for m,a,k in((1,1,4),(2.76,.5,7),(5.4,.25,11)))
def kickball(g):return thump(190,62,.16,26)+flt(noise(.16),[900,3800],'band')*np.exp(-T(.16)*70)*.8*g
def whistle(): # 笛も合成：2つの近い高音と、玉のころがる震え・息の音
    d=.42;t=T(d);f=2850+60*np.sin(2*np.pi*31*t);x=np.sin(2*np.pi*np.cumsum(f)/SR)+.6*np.sin(2*np.pi*np.cumsum(f*1.035)/SR)
    return (x*(.72+.28*np.sin(2*np.pi*31*t))+.35*flt(noise(d),[2300,4200],'band'))*np.minimum(t*70,1)*np.minimum((d-t)*22,1)*.5
def crowd(d):
    t=T(d);o=np.zeros(len(t))
    for _ in range(14):f=R.uniform(240,520)*(1+.12*np.sin(np.pi*t/d)+.01*np.sin(2*np.pi*R.uniform(4,7)*t));s=np.sign(np.sin(2*np.pi*np.cumsum(f)/SR+R.uniform(0,6)));o+=flt(s,[R.uniform(500,800),R.uniform(1300,2400)],'band')*R.uniform(.5,1)
    return o/10*np.minimum(t*6,1)*(1-t/d)**1.3
F={'step':lambda:(flt(noise(.09),[300,2600],'band')*np.exp(-T(.09)*48)*.9,.5),'kick':lambda:(kickball(1),.9),'trap':lambda:(thump(230,95,.12,34)+.4*flt(noise(.12),[700,2400],'band')*np.exp(-T(.12)*60),.75),
'touch':lambda:(thump(240,110,.1,42)+.3*flt(noise(.1),2500)*np.exp(-T(.1)*70),.6),'dash':lambda:(whoosh(.45,300,1500),1.6),'steal':lambda:(np.concatenate([kickball(1.6),np.zeros(1)])*1.2+0,1.2),
'thud':lambda:(thump(130,42,.3,13)+.6*flt(noise(.3),700)*np.exp(-T(.3)*22),1.1),'boing':lambda:(sweep(180,420,.4,.5)*(1+.5*np.sin(2*np.pi*17*T(.4)))*np.exp(-T(.4)*7)*.6,.6),
'pop':lambda:(sweep(420,1100,.08,.6)*np.exp(-T(.08)*28),.45),'sigh':lambda:(sweep(620,300,.5,.7)*np.sin(np.pi*T(.5)/.5)*(1+.3*np.sin(2*np.pi*6*T(.5)))*.4,.5),
'whip':lambda:(whoosh(.24,700,4200),2.0),'whoosh':lambda:(whoosh(.35,350,2200),2.0),'wobble':lambda:(np.sin(2*np.pi*np.cumsum(330+110*np.sin(2*np.pi*7*T(.55)))/SR)*np.exp(-T(.55)*4)*.5,.45),
'clap':lambda:(sum(np.pad(flt(noise(.12),[900,3200],'band')*np.exp(-T(.12)*45),(int(k*SR),2000-int(k*SR))) for k in(0,.012,.024)),.6),
'heart':lambda:(np.concatenate([thump(75,45,.22,16),thump(68,40,.4,14)*.8,np.zeros(int(.12*SR)),thump(75,45,.22,16),thump(68,40,.4,14)*.8]),1.3),
'ting':lambda:(bell(1960,.8)*.5,.4),'shine':lambda:(sum(np.pad(bell(f,.9),(int(i*.05*SR),12000-int(i*.05*SR))) for i,f in enumerate((1047,1319,1568,2093)))*.3,.6),
'skid':lambda:(flt(noise(.4),[600,3000],'band')*np.linspace(1,0,int(.4*SR))**1.5*.9,.7),'charge':lambda:(sweep(140,460,.5,1.6)*np.linspace(0,1,int(.5*SR))**1.5*.5*(1+.4*np.sin(2*np.pi*22*T(.5))),.5),
'bigkick':lambda:(thump(170,38,.45,9)*1.4+flt(noise(.45),[500,4200],'band')*np.exp(-T(.45)*32)*1.2,1.4),'net':lambda:(flt(noise(.4),[1800,7000],'band')*np.sin(np.pi*T(.4)/.4)**.6*np.exp(-T(.4)*7),1.0),
'whistle':lambda:(whistle(),.3),
'whirl':lambda:(sum(np.pad(whoosh(.2,600+i*120,2600+i*300),(int(i*.13*SR),int((3-i)*.13*SR))) for i in range(4)),1.4),
'pote':lambda:(np.concatenate([thump(300,120,.13,22),thump(240,110,.12,26)*.6]),.9),'stars':lambda:(sum(np.pad(bell(f,.5),(int(i*.11*SR),int((4-i)*.11*SR))) for i,f in enumerate((1568,1319,1760,1480,1661)))*.25,.4),
'squeak':lambda:(sweep(700,1250,.13,.6)*np.sin(np.pi*T(.13)/.13)*.5,.45),'poko':lambda:(np.concatenate([sweep(260,760,.09,.6)*np.exp(-T(.09)*9),sweep(760,620,.07)*np.exp(-T(.07)*30)*.4]),.6),'cheer':lambda:(crowd(1.5),1.0),'freeze':lambda:(sum(np.pad(pluck(f,.3,.9),(0,0)) for f in(740,784)),.35)}
for s in C['sfx']:
    x,g=F[s['n']]();x=x*R.uniform(.92,1.06);put('sfx',x,s['t'],g*s['v'],R.uniform(-.15,.15))
    if s['n']=='steal':put('sfx',whoosh(.3,500,3000),s['t']-.12,1.6)
sp=np.zeros(N+SR*3)
for s in C['say']:
    x=np.load(f"voice/{s['k']}.npy").astype(float);x=flt(x,90,'high');x/=np.sqrt(np.mean(x[np.abs(x)>.01]**2));put('voice',x,s['t'],.125,{'hero':-.06,'mate':.25}.get(s['w'],.05));i=int(s['t']*SR);sp[i:i+len(x)]=1
# --- 劇伴：カットに合わせて構成を変える小編成（ウクレレ・木琴・ベース・手拍子）。発音は少しずつ前後にずらす
S={k:(a,a+d) for k,a,d in C['shots']};m=lambda n:440*2**((n-69)/12);hum=lambda:R.normal(0,.007)
def pz(n,t,g=.2,pan=0,d=.35):put('mus',pluck(m(n),d,.45,.985),max(t+hum(),0),g*R.uniform(.85,1.12),pan)
def mb(n,t,g=.2,pan=.2):put('mus',marimba(m(n)),max(t+hum(),0),g*R.uniform(.85,1.12),pan)
def bs(n,t,g=.3,d=.3):x=np.tanh(1.6*np.sin(2*np.pi*m(n)*T(d)))*np.exp(-T(d)*5)*np.minimum(T(d)*300,1);put('mus',x,max(t+hum(),0),g)
def sh(t,g=.05):put('mus',flt(noise(.06),6000,'high')*np.exp(-T(.06)*60),max(t+hum(),0),g,.3)
def clap(t,g=.16):put('mus',flt(noise(.12),[1000,3000],'band')*np.exp(-T(.12)*38),max(t+hum(),0),g*1.5,-.2)
def strum(ch,t,g=.09):
    for i,n in enumerate(ch):put('mus',pluck(m(n),.55,.6,.993),max(t+i*.011+hum()*.6,0),g*R.uniform(.8,1.15),-.25)
def sneak(a,b): # 忍び足：半音で動くピチカート
    i=0;t=a+.02
    for n in [45,48,50,51,50,48,45,43]*6:
        if t>b-.1:break
        pz(n,t,.34);pz(n+12,t,.14,.2)
        if i%2:mb(n+36,t+.13,.08)
        t+=.262;i+=1
def band(a,b,ch,lead,bpm=132,full=1):
    q=60/bpm;t=a;i=0
    while t<b-.12:
        c=ch[(i//4)%len(ch)]
        if i%4 in(0,2):bs(c[0]-12 if i%4==0 else c[0]-5,t,.3)
        if i%4 in(1,3) and full:clap(t)
        strum(c,t,.085 if i%2 else .11);strum(c[::-1],t+q/2,.05)
        sh(t);sh(t+q/2,.03)
        n=lead[i%len(lead)]
        for k,v in enumerate(n if isinstance(n,tuple) else(n,)):
            if v:mb(v,t+k*q/2,.17)
        t+=q;i+=1
CC,G_,Am,Fc=[60,64,67,72],[55,62,67,71],[57,64,69,72],[53,60,65,69]
sneak(0,2.7);[mb(n,2.76+i*.045,.16) for i,n in enumerate((60,63,66,69,72,75))]
a,b=S['ask'];[pz(n,a+.3+i*.62,.26) for i,n in enumerate((57,60,64,57,60,63,55,59,62))]
a,b=S['demo'];band(a+.05,a+1.35,[CC,G_],[0],116,0);[pz(n,a+1.75+i*.26,.22) for i,n in enumerate((60,64,67))];[pz(n,a+3.75+i*.13,.16) for i,n in enumerate((67,66,65,64))];band(a+5.2,b,[Fc,G_],[(72,76),(79,84)],132)
sneak(S['wide2'][0],S['close'][1]-.35)
a=S['pov'][0];put('mus',sum(np.sin(2*np.pi*m(n)*T(1.1))*np.sin(np.pi*T(1.1)/1.1) for n in(45,52,53))*.05,a);[mb(n,a+1.3+i*.085,.15) for i,n in enumerate((60,64,67,72,76,79,84))]
[pz(n,S['turn'][0]+i*.18,.26) for i,n in enumerate((55,57,59,62))]
band(S['turn'][0]+.88,S['shoot'][0]+.5,[CC,G_,Am,Fc],[(72,76),79,(76,74),72,(74,79),83,(81,79),74],138)
a=S['shoot'][0];band(a+1.72,S['practice'][0]-.05,[Fc,G_,CC],[(84,81),(83,86),88,(86,84)],138)
a,b=S['practice'];band(a+.05,b-.1,[CC,Am,Fc,G_],[72,0,(76,74),0,69,0,(72,74),0],118,0)
sneak(*S['gag'])
# 環境音：風と鳥をうすく
x=flt(noise(N/SR+1),[200,900],'band')*(.6+.4*np.sin(2*np.pi*.13*T(N/SR+1)));put('amb',x,0,.012)
for t in np.arange(.8,N/SR,3.7):
    for k in range(int(R.integers(2,5))):f=R.uniform(3000,4200);put('amb',sweep(f,f*R.uniform(.8,1.2),.07)*np.sin(np.pi*T(.07)/.07),t+R.uniform(0,.8)+k*.11,.018,R.uniform(-.8,.8))
e=np.convolve(sp,np.ones(4800)/4800,'same')[:,None];duck=1-.5*e
y=buf['voice']+buf['sfx']*.21*(1-.25*e)+buf['mus']*.62*duck+buf['amb'];y=y[:N];y[-int(.04*SR):]*=np.linspace(1,0,int(.04*SR))[:,None]
def lufs(p):
    o=subprocess.run(['ffmpeg','-hide_banner','-i',p,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr;s=o[o.rindex('Summary'):];return float(s.split('I:')[1].split()[0]),float(s.split('Peak:')[1].split()[0])
def save(z,p='voice/mix.wav'):
    with wave.open(p,'wb') as f:f.setnchannels(2);f.setsampwidth(2);f.setframerate(SR);f.writeframes((np.clip(z,-1,1)*32767).astype('<i2').tobytes())
g=1
for _ in range(5):
    z=y*g;k=.56;z=np.where(np.abs(z)>k,np.sign(z)*(k+(.74-k)*np.tanh((np.abs(z)-k)/(.74-k))),z);save(z);l,pk=lufs('voice/mix.wav');g*=10**((-15-l)/20)
print('LUFS',l,'peak',pk);
for k in buf:print(k,round(20*np.log10(np.sqrt(np.mean(buf[k]**2))+1e-9),1))
