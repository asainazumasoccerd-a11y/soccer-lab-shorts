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
LAND=[T['m3']+D['m3']+.28]+[T[k]+D[k]+.3 for k in('n4','n5','n6')]; OFF=[T['n9']+D['n9']+.15+(3-i)*.36 for i in range(4)]
night(0,T['n2']-.4,.9); day(T['n2']-.3,LAND[0]); night(LAND[0]+.5,T['n9']-.3,.95)
day(OFF[0]+.35,T['n16']-.4,.95); night_end=T['m6']-1.0
for k,c in enumerate([(57,64,69),(53,60,69)]): put(M,pad(c,2.9),T['n16']-.3+k*2.4,.13)
day(T['m6']+D['m6']+.4,T['n19']-.3,.85,.62); day(T['n19']-.1,tl['total']-1.6,.6,.8,False)
for k,m in enumerate((72,76,79,84)): put(M,bell(m,2),tl['total']-1.75+k*.09,.1)
# --- 効果音 ---
def sweep(f0,f1,d,p=1): t=tt(d);f=f0*(f1/f0)**((t/d)**p);return np.sin(2*np.pi*np.cumsum(f)/SR)*np.minimum(1,t/.004)*np.minimum(1,(d-t)/.03)
def thud(k): t=tt(.4);x=np.sin(2*np.pi*np.cumsum(55+(120-12*k)*np.exp(-t*28))/SR)*np.exp(-t*9);z=lp(rng.normal(size=len(t)),900)*np.exp(-t*35);return x+z*1.2
def whoosh(d,f=1800): t=tt(d);return lp(rng.normal(size=len(t)),f)*np.sin(np.pi*t/d)**2
for k,m in enumerate((84,88)): put(S,bell(m,1),T['n2']+.35+k*.1,.26)
for k,a in enumerate(LAND): put(S,sweep(900,260,.32),a-.33,.05);put(S,thud(k),a,.5)
for k,a in enumerate(OFF[::-1]): put(S,sweep(260+k*70,620+k*130,.16),a,.2);put(S,whoosh(.5),a,.28,(-1)**k*.5)
for k,m in enumerate((72,76,79,84,88)): put(S,bell(m,2),OFF[0]+.25+k*.07,.17)
def typ(a,d,r):
    for k in range(int(d*r)):put(S,sweep(1500+rng.integers(500),900,.025),a+k/r,.09,.2)
typ(T['n12']+.1,1.2,10);typ(T['n13']+.1,1.25,8)
put(S,sweep(400,700,.12),T['n14']-.5,.12);put(S,whoosh(.22,5000),T['n14']+D['n14']*.62-.35,.4);put(S,sweep(700,250,.2),T['n14']+D['n14']*.62+.05,.15)
for k in range(3):put(S,sweep(420+k*90,760+k*120,.1),T['n15']-.25+k*.22,.2)
put(S,whoosh(.3),T['n16']-.15,.4);put(S,sweep(300,520,.14),T['n16']-.02,.2)
for k in range(16):put(S,sweep(330+rng.integers(120),210,.05),T['n16']+.5+k*.27+rng.random()*.1,.06,rng.random()*1.2-.6)
put(S,whoosh(1.3,2600),T['m6']+D['m6']*.45,.55,.3)
for k,m in enumerate((84,91)):put(S,bell(m,1.4),T['m6']+D['m6']*.45+1.5+k*.1,.16,.4)
for k in range(3):put(S,thud(2),T['n18']+k*.12,.12,-.4)
a=T['n19']+D['n19']*.62+.18;put(S,thud(0),a,.35);[put(S,bell(m,1.6),a+k*.06,.15) for k,m in enumerate((79,84,88))]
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
