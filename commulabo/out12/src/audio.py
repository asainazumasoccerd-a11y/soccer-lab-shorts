"""音楽・効果音をすべて計算で作り、声と混ぜる → .work/mix.wav"""
import json,wave,numpy as np
from pathlib import Path
W=Path(__file__).resolve().parent.parent/'.work'; SR=48000
tl=json.loads((W/'timeline.json').read_text()); T={l['id']:l['t'] for l in tl['lines']}; D={l['id']:l['d'] for l in tl['lines']}
n=int(tl['total']*SR); M=np.zeros((n,2)); S=np.zeros((n,2)); V=np.zeros((n,2)); rng=np.random.default_rng(3)
def put(B,x,t,g=1,pan=0):
    i=int(t*SR); x=x[:max(0,n-i)]
    if i<0 or not len(x): return
    B[i:i+len(x),0]+=x*g*np.sqrt((1-pan)/2); B[i:i+len(x),1]+=x*g*np.sqrt((1+pan)/2)
hz=lambda m:440*2**((m-69)/12); tt=lambda d:np.arange(int(d*SR))/SR
def lp(x,f):   # FFTで高域を落とす
    X=np.fft.rfft(x); q=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(X/(1+(q/f)**4),len(x))
C={}
def bell(m,d=1.6):   # オルゴール
    if (m,d) not in C:
        t=tt(d);f=hz(m);C[m,d]=(np.sin(2*np.pi*f*t)*np.exp(-t*3.2)+.35*np.sin(2*np.pi*f*3.98*t)*np.exp(-t*11)+.18*np.sin(2*np.pi*f*2*t)*np.exp(-t*5))*np.minimum(1,t/.003)*np.minimum(1,(d-t)/.05)
    return C[m,d]
def uke(m):
    if ('u',m) not in C:
        t=tt(.9);f=hz(m);C['u',m]=sum(np.sin(2*np.pi*f*k*t)*np.exp(-t*(4+k*2.2))/k**1.3 for k in range(1,7))*np.minimum(1,t/.002)*np.minimum(1,(.9-t)/.05)
    return C['u',m]
def pad(ms,d):
    t=tt(d);e=np.minimum(1,t/.5)*np.minimum(1,(d-t)/.5);return sum(np.sin(2*np.pi*hz(m)*t+.3*np.sin(t*4+m))+.3*np.sin(4*np.pi*hz(m)*t) for m in ms)/len(ms)*e
# --- 音楽 ---
def night(a,b,g=1):   # 重たい夜：ゆっくり、短調
    t=a;i=0;ch=[(57,60,64),(53,57,60),(50,53,57),(52,56,59)]
    while t<b-.3:
        d=min(3.0,b-t);c=ch[i%4]
        put(M,pad([x-12 for x in c],max(1.05,d+.4)),t,.11*g)
        for k,x in enumerate((c[0]+12,c[2]+12,c[1]+24,c[2]+12)):
            if t+k*.75<b:put(M,bell(x),t+k*.75,.085*g,.3*(-1)**k)
        t+=3.0;i+=1
P=[(60,64,67),(57,60,64),(65,69,72),(55,59,62)]; MEL=[76,None,79,76, 72,None,74,76, 77,76,72,None, 74,None,71,None, 76,79,84,None, 81,79,76,None, 77,None,81,79, 79,None,74,None]
def day(a,b,g=1,bt=.56,drum=True):   # 明るい：ウクレレ風＋オルゴール
    t=a;i=0
    while t<b-.1:
        c=P[(i//4)%4]
        if i%4==0:put(M,pad([c[0]-12,c[0]],bt*4+.3),t,.09*g)
        put(M,uke(c[0]-12 if i%2==0 else c[2]-12),t,.12*g)
        for k,o in enumerate((0,.5)):
            if o or i%2:
                for j,x in enumerate(c):put(M,uke(x),t+o*bt+j*.012,.042*g,-.25)
        m=MEL[i%32]
        if m:put(M,bell(m),t,.095*g,.25)
        if drum and i%2:x=rng.normal(size=int(.05*SR))*np.exp(-tt(.05)*90);put(M,x-lp(x,5000),t,.05*g,.1)
        t+=bt;i+=1
E=lambda k:T[k]+D[k]
FZ=T['m1']+.12; BR=E('m5')+.1
def sneak(a,b,g=1,bt=.3):   # 頭の中：つま弾きだけの、こそこそした曲
    seq=[57,None,60,64,None,63,64,None,53,None,57,60,None,59,60,None];t=a;i=0
    while t<b-.1:
        m=seq[i%16]
        if m:put(M,uke(m-(12 if i%8==0 else 0)),t,.16*g,.2*(-1)**i)
        t+=bt;i+=1
day(0,FZ-.1,.9)
put(M,pad((69,76,83),T['n3']-FZ-.6),FZ+.25,.05)          # こおった間は、ほぼ無音
sneak(T['n3']-.3,T['m3']-.5)
sneak(T['k2'],T['n4']-.5,.6,.42)
night(T['n4']-.3,T['p1']-.6,.8)
day(T['p1']-.5,T['k3']-.45,.8,.64,False)
sneak(T['k3']+.7,T['m5']-.3,.6)
put(M,pad((60,67,72),D['m5']+.6),T['m5']-.2,.09)
day(BR,T['n8']-.35,.9)
sneak(T['n8']-.3,T['m6']-.4,.9,.26)
put(M,pad((60,65,69),D['m6']*.5),T['m6']-.1,.09)
day(T['m6']+D['m6']*.4,T['n11']-.4,.9)
day(T['n11']-.35,T['n12']-.4,.7,.62,False)
day(T['n12']-.35,tl['total']-.9,1.0)
for k,m in enumerate((72,76,79,84)): put(M,bell(m,1.2),tl['total']-1.15+k*.08,.1)
# --- 効果音 ---
def sweep(f0,f1,d,p=1): t=tt(d);f=f0*(f1/f0)**((t/d)**p);return np.sin(2*np.pi*np.cumsum(f)/SR)*np.minimum(1,t/.004)*np.minimum(1,(d-t)/.03)
def thud(k): t=tt(.4);x=np.sin(2*np.pi*np.cumsum(55+(120-12*k)*np.exp(-t*28))/SR)*np.exp(-t*9);z=lp(rng.normal(size=len(t)),900)*np.exp(-t*35);return x+z*1.2
def whoosh(d,f=1800): t=tt(d);return lp(rng.normal(size=len(t)),f)*np.sin(np.pi*t/d)**2
def glass(t0,g=1,up=False,n=9):   # 氷の音
    for k in range(n):put(S,bell(rng.integers(96,112),.7),t0+k*(.028 if up else .012)+rng.random()*.02,.09*g,rng.random()*1.2-.6)
    x=tt(.25);z=rng.normal(size=len(x));put(S,(z-lp(z,3500))*np.exp(-x*22),t0,.22*g)
chime=lambda t0,ms,g=.17:[put(S,bell(m,1.8),t0+k*.07,g) for k,m in enumerate(ms)]
popp=lambda t0,k=0,g=.2:put(S,sweep(300+k*60,640+k*90,.12),t0,g)
def typ(a,d,r):
    for k in range(int(d*r)):put(S,sweep(1500+rng.integers(500),900,.025),a+k/r,.07,.2)
popp(.03,2);put(S,sweep(500,900,.09),.72,.18);put(S,sweep(600,1000,.09),.8,.12)
put(S,whoosh(.3,3500),FZ-.12,.5);glass(FZ+.05,1.3,True,14);put(S,thud(1),FZ+.3,.55)
put(S,whoosh(1.8,700),FZ+.6,.12)
for k in range(7):popp(T['n3']-.2+k*.1,k%4,.12)
for k in range(5):put(S,thud(3),E('n3')-1.15+k*.33,.16-.015*k,.3*(-1)**k)
put(S,sweep(520,180,.5),E('m3')+.05,.12)
put(S,sweep(500,150,.7),T['k2']+.3,.12)
for k in range(4):popp(T['m4']+k*.42,k,.22)
for k in range(2):put(S,thud(4),T['p1']-.62+k*.16,.3,.4)
put(S,whoosh(.9,2600),T['p1']+.15,.3,.2);chime(T['n7']-.4,(72,76,79,84,88))
popp(T['k3']-.12,2);glass(T['k3']+D['k3']*.8,.5,True,10)
popp(T['m5']-.5,3);typ(T['m5'],D['m5'],9);glass(T['m5']+D['m5']*.62,.35)
glass(BR,1.6,False,16);put(S,thud(0),BR,.35);chime(BR+.12,(72,76,79,84))
popp(T['k4']-.05,2)
popp(T['n8']+D['n8']*.45,4,.25);chime(T['n8']+D['n8']*.45+.05,(84,88),.12);put(S,sweep(500,240,.35),E('n8')+.12,.14)
a=T['m6']+D['m6']*.4;typ(T['m6'],D['m6'],8);put(S,sweep(260,900,.22),a,.24);chime(a+.45,(76,79,84,88,91),.13)
for k in range(6):put(S,sweep(2400,1700,.06),E('m6')+.12+k*.2,.03,.5)
for k in range(3):popp(T['n11']-.3+k*.2,k)
st=E('n12')-.35;put(S,whoosh(.5),st-.5,.35);put(S,thud(1),st,.45);chime(st+.05,(79,84,88,91))
popp(T['n13']-.15,3);popp(T['m8']-.1,4)
# --- 声 ---
for l in tl['lines']:
    w=wave.open(str(W/f"{l['id']}.wav"));x=np.frombuffer(w.readframes(10**9),np.int16)/32768;r=np.sqrt(np.mean(x[np.abs(x)>.01]**2))
    put(V,x*(.105 if l['id'][0]=='n' else .10)/r*1.41,l['t'])
# こもった残響を音楽と効果音に少し、声が出ている間は音楽を下げる
ir=lp(rng.normal(size=int(1.1*SR)),3500)*np.exp(-tt(1.1)*5);ir/=np.sqrt((ir**2).sum())
def rev(B,g):
    N=1<<int(np.ceil(np.log2(n+len(ir))));return B+g*np.stack([np.fft.irfft(np.fft.rfft(B[:,c],N)*np.fft.rfft(np.roll(ir,c*311),N),N)[:n] for c in(0,1)],1)
e=np.zeros(n)
for l in tl['lines']:e[max(0,int((l['t']-.12)*SR)):int((l['t']+l['d']+.1)*SR)]=1
k=int(.15*SR);cs=np.cumsum(np.pad(e,(k,k)));e=((cs[2*k:]-cs[:-2*k])/(2*k))[:n]
X=rev(M,.25)*(1-.5*e[:,None])*.9+rev(S,.15)*.8+V
X[-int(.8*SR):]*=np.linspace(1,0,int(.8*SR))[:,None]
print('voice',np.sqrt((V[e>.9]**2).mean()),'music under',np.sqrt((M[e>.9]**2).mean())*.45,'peak',abs(X).max())
X=np.tanh(X*1.1/1.0);w=wave.open(str(W/'mix.wav'),'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.clip(X,-.99,.99)*32767).astype('<i2').tobytes())
