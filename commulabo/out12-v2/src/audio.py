"""音楽（自作の譜面を FluidSynth + FluidR3_GM で演奏）・効果音（計算で合成）・声を混ぜる → mix.wav"""
import json,wave,os,struct,subprocess,sys,numpy as np
from pathlib import Path
R=Path(__file__).resolve().parent.parent; W=Path(os.environ.get('C_WORK',R/'.work')); SR=48000; SF='/usr/share/sounds/sf2/FluidR3_GM.sf2'
tl=json.loads((W/'timeline.json').read_text()); T={l['id']:l['t'] for l in tl['lines']}; E={l['id']:l['t']+l['d'] for l in tl['lines']}; END=tl['total']; n=int(END*SR)
rng=np.random.default_rng(3)
# ---- 譜面（秒で書き、MIDIにする）----
EV=[]   # (時刻, bytes)
CHN=dict(cel=(0,8),piz=(1,45),str=(2,48),mar=(3,12),uke=(4,24),bas=(5,32),fl=(6,73),pno=(7,0),cho=(8,52),harp=(10,46),brush=(9,0))
def note(ch,m,t,d,v):
    if t<0 or t>=END: return
    c=CHN[ch][0]; EV.append((t,bytes([0x90|c,int(m),int(max(1,min(127,v)))]))); EV.append((min(END,t+d),bytes([0x80|c,int(m),0])))
def chord(ch,ms,t,d,v,roll=0): [note(ch,m,t+i*roll,d-i*roll,v) for i,m in enumerate(ms)]
C,F,G,Am,Dm,Em,Fm=(60,64,67),(65,69,72),(67,71,74),(57,60,64),(62,65,69),(64,67,71),(65,68,72)
def groove(a,b,seq,bt=.42,v=1.,mel=None,perc=True):
    """ピチカート＋マリンバの、とことこ歩く曲。はねるリズム"""
    t=a;i=0
    while t<b-.12:
        c=seq[(i//4)%len(seq)]; sw=bt*.62
        note('bas',c[0]-24 if i%2==0 else c[2]-24,t,bt*.8,62*v)
        if i%2: chord('uke',c,t,bt*.5,46*v,.012)
        if t+sw<b-.1: chord('piz',(c[1],c[2]),t+sw,bt*.3,44*v)
        if mel:
            m=mel[i%len(mel)]
            for k,x in enumerate(m if isinstance(m,tuple) else (m,)):
                if x and t+k*sw<b-.1: note('mar',x,t+k*sw,bt*.7,66*v); note('cel',x+12,t+k*sw,bt*.7,40*v)
        if perc:
            note('brush',42 if i%2 else 36,t,.1,(30 if i%2 else 44)*v)
            if t+sw<b-.1: note('brush',42,t+sw,.05,18*v)
        t+=bt;i+=1
M1=[76,(79,76),72,None,74,(77,74),71,None,72,(74,76),77,(76,74),79,None,(74,76),None]
M2=[79,(81,79),76,72,(74,76),77,81,None,(79,77),76,72,(74,76),74,None,72,None]
# 1. 会議（とことこ）→ 固まってぴたっと止まる
a2=T['m1']-.18; groove(0,a2-.02,[C,Am],.40,.92,M1)
chord('str',(71,77,82),a2+.05,.95,58)
# 2. 雪原：広くて、さびしい
sn=T['n1']-.3; s2=T['m3']-.35; ch=[(45,57,64,71),(41,57,64,69),(50,57,65,72),(40,56,64,71)]; t=sn;i=0
while t<s2-.2:
    d=min(2.0,s2-t); chord('str',ch[i%4],t,d+.15,46); chord('cho',ch[i%4][1:],t,d+.1,34)
    for k,x in enumerate((ch[i%4][3]+12,ch[i%4][2]+12,ch[i%4][3]+17,ch[i%4][1]+24)):
        if t+k*.5<s2: note('cel',x,t+k*.5,1.4,50-4*k)
    t+=2.0;i+=1
# 3. 「とくにないです」：ピチカートがとぼとぼ
for k,m in enumerate((69,68,67,66)): note('piz',m-12,T['k2']+.55+k*.24,.3,60-5*k)
note('bas',33,T['k2']+1.6,.8,58)
# 4. 夜
a=E['k2']+.5; w=T['m4']-.1; nt=[(45,60,64),(41,57,60),(43,59,62),(48,60,64)]; t=a;i=0
while t<w-.2: d=min(1.5,w-t); chord('harp',(nt[i%4][0],nt[i%4][1],nt[i%4][2],nt[i%4][1]+12),t,d,52,.17); chord('str',nt[i%4],t,d+.1,32); t+=1.5;i+=1
b=T['p1']-.75; t=w+.45
for k,m in enumerate((57,60,63,57,60,64,56,59,63,57,60,64,69)):
    if t+k*.32<b: note('piz',m,t+k*.32,.25,60); note('bas',m-24,t+k*.32,.25,44)
# 5. ピコとしおり：やさしいワルツ
a=T['p1']-.6; b=T['k3']-.45; t=a;i=0; W3=[C,Em,F,G,C,Am,F,G]; mm=[(79,None,83),(84,None,79),(81,None,77),(79,74,76),(76,None,79),(84,None,88),(86,84,81),(83,None,86)]
while t<b-.1:
    c=W3[i%8]; bt=.40; note('harp',c[0]-12,t,1.2,58); chord('str',(c[0]-12,c[1],c[2]),t,1.25,34)
    for k in(1,2):
        if t+k*bt<b: chord('harp',c[1:],t+k*bt,.6,40,.01)
    for k,x in enumerate(mm[i%8]):
        if x and t+k*bt<b: note('cel',x,t+k*bt,1.,62); note('fl',x,t+k*bt,.38 if mm[i%8][1] or k else .78,40)
    t+=bt*3;i+=1
# 6. もう一度聞かれる → 言えた
groove(T['k3']-.36,E['k3']+.02,[C,Am],.40,.85,M1); chord('str',(69,76,82),E['k3']+.1,T['m5']-E['k3']-.45,46)
a=T['m5']-.12; chord('harp',(48,55,60,64,67,72),a,2.4,62,.05); chord('str',(48,60,64,67),a,2.4,44); chord('str',(53,60,65,69),a+2.4,1.6,46); chord('harp',(53,60,65,69,72),a+2.4,1.5,54,.05); chord('str',(55,62,67,71),a+4.0,E['m5']-a-4.0,48); chord('harp',(55,62,67,71,74),a+4.0,1.2,54,.05)
groove(T['k4']-.15,T['n8']-.7,[C],.40,.9,M2)
# 7. 雪がとける：弦がひらいていく
a=T['n8']-.55; b=T['m6']-.45; pk=T['n8']+1.32
for (t0,c) in ((a,(41,57,60,65)),(a+1.0,(43,59,62,67)),(pk,(48,64,67,72,76))): chord('str',c,t0,(1.02 if t0<pk else b-pk),50+10*(t0-a)/2); chord('cho',c[1:],t0,(1.0 if t0<pk else b-pk),40)
for k in range(14): note('harp',(60,62,64,67,69,72,74,76,79,81,84,86,88,91)[k],pk-1.05+k*.075,.9,44+2*k)
chord('cel',(84,88,91),pk,1.5,64,.03); note('brush',49,pk,1.5,38)
# 8. ここが気になります
a=T['m6']-.35; L=T['m6']+1.38; k=0
while a+k*.21<L-.15: note('piz',(55,57,59,60)[k//2%4],a+k*.21,.15,42+4*k); k+=1
groove(L,T['n9']-.4,[C,F],.40,1.0,M2); note('brush',49,L,1.2,40)
groove(T['n9']-.38,T['n10']-.45,[F,G],.44,.7,M1,False)
# 9. ねむる
a=T['n10']-.35; t=a;i=0; b=T['n11']-.5
while t<b-.2: c=[(41,60,65,69),(43,59,62,67),(48,60,64,67)][i%3]; d=min(1.5,b-t); chord('harp',(c[0],c[1],c[2],c[3],c[2]+12),t,d,50,.18); chord('str',c,t,d+.1,34); note('cel',(81,79,76)[i%3],t+.4,1.2,48); t+=1.5;i+=1
# 10. 文面カード → ことば帳
groove(T['n11']-.45,T['n12']-.3,[C,Am,F,G],.46,.62,M1,False)
groove(T['n12']-.28,E['m8']+.05,[C,F,Am,G],.40,.95,M2); t=E['m8']+.08; chord('piz',(60,67,72,76),t,.4,74); chord('cel',(84,88,91,96),t,1.2,66,.04); note('bas',36,t,.9,70)
def midi(p):
    TPQ=480; TPS=960; q=sorted(EV,key=lambda e:(e[0],e[1][0]>=0x90)); out=b'\x00\xff\x51\x03\x07\xa1\x20'
    for k,(c,pr) in CHN.items():
        if c!=9: out+=bytes([0,0xC0|c,pr])
        out+=bytes([0,0xB0|c,91,dict(str=70,cho=80,cel=60,harp=60).get(k,34)]); out+=bytes([0,0xB0|c,10,dict(piz=44,uke=48,mar=80,cel=84,fl=70,harp=54).get(k,64)])
    last=0
    def vl(x):
        b=[x&127]; x>>=7
        while x: b.insert(0,(x&127)|128); x>>=7
        return bytes(b)
    for t,b in q: k=int(round(t*TPS)); out+=vl(max(0,k-last))+b; last=max(k,last)
    out+=b'\x83\x00\xff\x2f\x00'; Path(p).write_bytes(b'MThd'+struct.pack('>IHHH',6,0,1,TPQ)+b'MTrk'+struct.pack('>I',len(out))+out)
midi(W/'bgm.mid'); subprocess.run(['fluidsynth','-ni','-g','.7','-r',str(SR),'-R','1','-C','0','-F',str(W/'bgm.wav'),SF,str(W/'bgm.mid')],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
def rd(p):
    w=wave.open(str(p)); x=np.frombuffer(w.readframes(10**9),np.int16)/32768; return x.reshape(-1,w.getnchannels())
B=np.zeros((n,2)); x=rd(W/'bgm.wav')[:n]; B[:len(x)]=x; B/=np.sqrt((B**2).mean())
# ---- 効果音 ----
S=np.zeros((n,2)); V=np.zeros((n,2)); tt=lambda d:np.arange(int(d*SR))/SR
def put(X,x,t,g=1,pan=0):
    i=int(t*SR); x=x[:max(0,n-i)]
    if i<0 or not len(x): return
    X[i:i+len(x),0]+=x*g*np.sqrt((1-pan)/2); X[i:i+len(x),1]+=x*g*np.sqrt((1+pan)/2)
def band(x,lo,hi):
    X=np.fft.rfft(x); q=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(X/(1+(q/hi)**4)*(1-1/(1+(q/lo)**4)),len(x))
def nz(d,lo,hi,env): t=tt(d); x=band(rng.normal(size=len(t)),lo,hi); return x/np.abs(x).max()*env(t)
def swish(t,d=.22,g=.3,pan=0,lo=500,hi=4500): put(S,nz(d,lo,hi,lambda x:np.sin(np.pi*x/d)**2),t,g,pan)
def pomf(t,g=.5,pan=0,f=95): x=tt(.35); put(S,np.sin(2*np.pi*np.cumsum(f*(.6+.9*np.exp(-x*30)))/SR)*np.exp(-x*13)+nz(.35,80,900,lambda z:np.exp(-z*24))*.7,t,g,pan)   # ふとん・雪の「ぽふ」
def crunch(t,g=.3,d=.16): put(S,nz(d,900,5200,lambda z:np.exp(-z*18))*(.4+.6*(rng.random(int(d*SR))>.6)),t,g)       # 雪をふむ
def tone(f0,f1,d,g,t,pan=0): x=tt(d); f=f0*(f1/f0)**(x/d); put(S,np.sin(2*np.pi*np.cumsum(f)/SR)*np.minimum(1,x/.005)*np.minimum(1,(d-x)/.04)*np.exp(-x*3/d),t,g,pan)
def wind(a,b,g): d=b-a; x=tt(d); y=band(rng.normal(size=len(x)),180,750); y/=np.abs(y).max(); put(S,y*(.6+.4*np.sin(x*1.3))*np.minimum(1,x/.5)*np.minimum(1,(d-x)/.4),a,g)
def spark(t,k=6,g=.05): [put(S,np.sin(2*np.pi*f*tt(.9))*np.exp(-tt(.9)*6),t+i*.06,g,rng.random()*1.2-.6) for i,f in enumerate(rng.choice([2093,2637,3136,3951,4186,5274],k))]
def tap(t,g=.35,pan=0): put(S,nz(.09,300,3500,lambda z:np.exp(-z*70)),t,g,pan)
for q in('k1','k3'): swish(T[q]+.60,.2,.30,-.5); swish(T[q]+.70,.2,.30,.5); tone(420,620,.10,.10,T[q]+.80)
put(S,nz(1.0,150,1400,lambda z:(z/1.0)**2),T['m1']-.75+.15,.0)
wind(T['m1']-.1,T['m3']-.3,.30); swish(T['n1']-.62,.6,.38,0,300,2500); x=tt(.5); tone(1200,2600,.35,.05,T['m1']-.05)
for k in(.30,.62,.95): crunch(T['n2']-.18+k*1.1,.22)
for k in range(5): crunch(T['m2']-.35+k*.22,.16,.12)
tone(300,180,.35,.10,T['m2']+.75); pomf(T['m2']+.92,.55); crunch(T['m2']+.93,.3,.3)
swish(T['k2']+.35,.25,.24,-.5); swish(T['k2']+.47,.25,.24,.5); pomf(T['k2']+1.35,.5); crunch(T['k2']+1.36,.2)
for i,dl in enumerate((.10,.72,1.30,1.75,2.05)): z=T['m4']+.45+dl; swish(z,.4,.12,0,300,2000); pomf(z+.42,.62,(-.4,.4,0,-.4,.4)[i],88+7*i); pomf(z+.76,.18,0,100)
a=T['p1']-.72; swish(a+.08,.3,.22,.5); pomf(a+.5,.3,.5,120); spark(T['p1']-.05,6,.05); swish(T['n7']-.38,.4,.26,.2,900,7000); spark(T['n7']+.05,9,.05); tap(T['n7']+.1,.12)
wind(E['k3']+.2,T['m5']+.6,.16); swish(T['m5']-.62,.3,.24,.3,900,6000); spark(T['m5']+.5,7,.035); spark(T['m5']+1.6,8,.03)
a=T['n8']-.6; wind(a,a+1.2,.18)
for k in range(12): put(S,(lambda z:np.sin(2*np.pi*(900+500*rng.random())*np.exp(z*2.5)*z)*np.exp(-z*38))(tt(.14)),a+.6+k*.13+rng.random()*.05,.07,rng.random()-.5)  # しずく
for k in range(9): f=rng.uniform(3000,4200); put(S,(lambda z:np.sin(2*np.pi*(f*z+60*np.sin(z*70)/70*4))*np.sin(np.pi*z/.12)**2)(tt(.12)),T['n8']+.9+k*.33+rng.random()*.1,.028,.6*(-1)**k)  # 小鳥
swish(T['n8']+1.25,.3,.24); pomf(T['n8']+1.74,.25); spark(T['n8']+1.4,8,.05)
L=T['m6']+1.38; swish(L-.05,.3,.32); tone(330,880,.18,.10,L); pomf(L+.42,.35); spark(L+.2,9,.05)
for k,p in((.6,-.4),(1.1,.4),(1.7,0)): tone(500,640,.07,.05,T['n9']-.4+k,p)
for i in range(3): z=T['n11']-.5+.12+i*.28; swish(z,.2,.2,0,900,7000); tap(z+.26,.6); pomf(z+.26,.2,0,140)
swish(T['n12']+.15,1.2,.24,-.2,900,7000); tap(T['n12']+1.6,.6,-.3); spark(T['n12']+1.62,8,.05); swish(T['n13']-.1,.55,.24,.4,400,3000); tone(260,420,.4,.05,T['n13'],.4)
for k in(.24,.48,.72,.95,1.2,1.43): pomf(T['m8']+k,.16,.3*(-1)**int(k*10),130)
# ---- 声 ----
for l in tl['lines']:
    x=rd(W/f"{l['id']}.wav")[:,0]; r=np.sqrt(np.mean(x[np.abs(x)>.01]**2)); put(V,x*(.115 if l['id'][0]=='n' else .11)/r*1.41,l['t'])
e=np.zeros(n)
for l in tl['lines']: e[max(0,int((l['t']-.15)*SR)):int((l['t']+l['d']+.12)*SR)]=1
k=int(.18*SR); cs=np.cumsum(np.pad(e,(k,k))); e=((cs[2*k:]-cs[:-2*k])/(2*k))[:n]
ir=band(rng.normal(size=int(.9*SR)),150,4000)*np.exp(-tt(.9)*6); ir/=np.sqrt((ir**2).sum()); N=1<<int(np.ceil(np.log2(n+len(ir))))
S+=.22*np.stack([np.fft.irfft(np.fft.rfft(S[:,c],N)*np.fft.rfft(np.roll(ir,c*311),N),N)[:n] for c in(0,1)],1)
X=B*.052*(1-.50*e[:,None])+S*.55*(1-.25*e[:,None])+V; X[-int(.35*SR):]*=np.linspace(1,0,int(.35*SR))[:,None]
vm=e>.95; print('voice',20*np.log10(np.sqrt((V[vm]**2).mean())),'bgm under',20*np.log10(np.sqrt(((B*.026)[vm]**2).mean())),'sfx',20*np.log10(np.sqrt((S[vm]**2).mean())*.41),'peak',np.abs(X).max())
X=np.tanh(X*1.05); w=wave.open(str(W/'mix.wav'),'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(X,-.99,.99)*32767).astype('<i2').tobytes())
