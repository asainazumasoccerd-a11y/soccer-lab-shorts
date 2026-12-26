"""音楽・効果音はすべてここで合成（録音素材・音声合成は不使用）。 python3 audio.py out.wav"""
import json,subprocess,sys,wave,os
import numpy as np
SR=44100;here=os.path.dirname(os.path.abspath(__file__))
T=json.loads(subprocess.check_output(['node','-e',f'console.log(JSON.stringify(require("{here}/timeline.js")))']))
N=int(SR*T['dur']);rng=np.random.default_rng(5);mus=np.zeros((N,2));fx=np.zeros((N,2))
def add(b,t,x,g=1,pan=0):
    i=int(t*SR);x=x[:max(0,N-i)];b[i:i+len(x),0]+=x*g*min(1,1-pan);b[i:i+len(x),1]+=x*g*min(1,1+pan)
tt=lambda d:np.arange(int(d*SR))/SR
hz=lambda m:440*2**((m-69)/12)
def band(x,lo,hi):
    X=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/SR);return np.fft.irfft(X/(1+(f/hi)**6)*((f/lo)**4/(1+(f/lo)**4)),len(x))
nz=lambda d,lo,hi:band(rng.standard_normal(int(d*SR)),lo,hi)
def felt(m,d=3.2,v=1):   # フェルトピアノ風
    t=tt(d);f=hz(m);x=np.zeros(len(t))
    for h in range(1,9):
        x+=np.sin(2*np.pi*f*h*np.sqrt(1+.0004*h*h)*t)*np.exp(-t*(1.0+.55*h+(m-50)*.02))*(1/h**1.7)*(.4+.6*v)**(h-1)
    a=nz(.05,150,1400)*np.exp(-tt(.05)*70);x[:len(a)]+=.12*a
    return x*np.minimum(1,t/.006)*np.minimum(1,(d-t)/.4)*v
def pad(ms,d,a=1.2):
    t=tt(d);x=sum(np.sin(2*np.pi*hz(m)*c*t+c*9)*(1+.15*np.sin(2*np.pi*.23*t+m)) for m in ms for c in(.9975,1,1.0025))
    return x/len(ms)/3*np.minimum(1,t/a)*np.minimum(1,(d-t)/a)
def seq(t0,step,notes,g=.3,d=3):
    for i,n in enumerate(notes):
        if n is not None: add(mus,t0+i*step+rng.normal(0,.008),felt(n,d,.75+rng.uniform(-.12,.12)),g,.18*np.sin(i*1.7))
def thud(p=1,d=1.2):
    t=tt(d);return np.sin(2*np.pi*(52*p*t+6*(1-np.exp(-t*18))))*np.exp(-t*4.5)+.35*nz(d,50,420)*np.exp(-t*12)
def tick(f=2200): t=tt(.05);return (np.sin(2*np.pi*f*t)*.5+.5*nz(.05,1500,6000))*np.exp(-t*130)
def tone(m,d=1.2): t=tt(d);return (np.sin(2*np.pi*hz(m)*t)+.2*np.sin(4*np.pi*hz(m)*t))*np.exp(-t*4.5)*np.minimum(1,t/.004)
# 夜の空気と虫の声
add(fx,0,nz(T['dur'],120,700)*.05,.35)
for t0 in np.arange(.4,T['dur']-1.5,2.3):
    if 9.4<t0<17.5 or 35<t0<56: continue
    t=tt(.9);add(fx,t0,np.sin(2*np.pi*4300*t)*(.5+.5*np.sign(np.sin(2*np.pi*26*t)))*np.sin(np.pi*t/.9)**2,.012,.5)
# 1. つぶれている：低い和音
add(mus,0,thud(.9,2),.7);add(mus,0,pad((38,45,53),4.4,.25),.3);seq(.3,.85,(65,64,62,57),.3)
# 2. はじまり：通知音、軽い
for i,m in enumerate((79,84)): add(fx,4.45+i*.12,tone(m),.2,.2)
add(fx,5.15,thud(2.2,.35),.22)
seq(5.4,.5,(62,69,74,None,72,69,65,69),.24)
# 3. 時間が積もる：載るたび低く、濁る
for i,(s,ms) in enumerate(zip(T['stick'],((41,48,57),(40,47,56),(38,45,53,56),(34,41,50,53,57)))):
    add(fx,s+.35,thud(1-.09*i),.45+.12*i);add(mus,s+.2,pad(ms,2.3,.3),.2+.035*i);seq(s+.3,.5,((69,65,64),(68,64,62),(65,62,61),(62,58,57))[i],.25)
    for j in range(8): add(fx,s-.05+j*.25,tick(1500),.05,-.3)       # 時計
# 4. ここだけ、ほぼ静寂 → やさしい言葉でひらく
seq(18.7,1.05,(57,None,62,65),.26)
add(mus,21,pad((41,48,57,60,64),3.2),.22)
def arp(t0,ch,step=.4,g=.21):
    r,*c=ch;add(mus,t0,felt(r,4),.3);seq(t0+step,step,(c[0],c[1],c[2],c[1],c[2],c[0]),g)
arp(23.8,(46,58,62,65));arp(26.2,(48,60,64,67))
# 5. 荷がひとつずつ落ちる：落ちるたび音が上がる
for i,p in enumerate(T['peels']):
    d=.7;add(fx,p,nz(d,200,1500)*np.sin(np.pi*tt(d)/d)**2,.16,(-1)**i*.5);add(fx,p+.85,thud(1.2+.25*i,.6),.28,(-1)**i*.4);add(mus,p+.05,felt((65,69,72,77)[i],3),.36)
add(mus,28.5,pad((41,53,57,60,64),6.4),.22);seq(32.7,.4,(65,69,72,76,77),.26)
# 6. 文面パート：一定のあたたかい伴奏（読む邪魔をしない）
prog=((41,60,65,69),(48,60,64,67),(50,60,65,69),(46,58,62,69))
t=35.2;i=0
while t<67.5:
    arp(t,prog[i%4],.4,.17);add(mus,t,pad([prog[i%4][0]+12]+list(prog[i%4][1:]),3.4),.13)
    if t>61: add(mus,t+.4,felt((81,79,77,74)[i%4],3),.2)
    t+=2.8;i+=1
for s,w in((T['type1'],T['W1']),(T['type2'],T['W2'])):
    for j,c in enumerate(w):
        if c!='\n': add(fx,s+(j+1)/T['CPS'],tick(1900+rng.uniform(-200,200)),.2,.1)
for i in range(3): add(fx,44.8+i*.7,tone(72+(0,4,7)[i],.8),.1)
add(fx,58.8,nz(.6,300,2200)*np.sin(np.pi*tt(.6)/.6),.12,.5);add(fx,59.35,thud(1.8,.4),.25,.4)
# 7. 送る：上へ抜ける音、息をつく
add(fx,61.4,tick(1200),.3)
d=2;t=tt(d);add(fx,61.5,nz(d,500,3500)*np.sin(np.pi*t/d)**2,.12,.3)
for j,m in enumerate((72,77,81,84,89)): add(fx,61.6+j*.28,tone(m,1.6),.085,.1*j)
d=1.5;t=tt(d);add(fx,65.2,nz(d,350,1500)*np.minimum(1,t/.25)*np.exp(-t*2.2),.17)
# 8. 眠る
add(mus,68,pad((41,53,60,65,69),6,1.6),.2);seq(68.6,.62,(69,72,77,None,76,72,69,65),.23,3.5)
for t0 in(69.6,72.1): d=1.6;t=tt(d);add(fx,t0,nz(d,250,900)*np.sin(np.pi*t/d)**2,.05)
ir=rng.standard_normal((int(1.6*SR),2))*np.exp(-np.arange(int(1.6*SR))/SR*4.2)[:,None]
def rev(x,g):
    n=len(x)+len(ir);k=np.stack([band(ir[:,c],120,4500) for c in(0,1)],1)
    return x+g*np.fft.irfft(np.fft.rfft(x,n,axis=0)*np.fft.rfft(k,n,axis=0),n,axis=0)[:len(x)]/np.sqrt((k**2).sum(0))
mix=rev(mus,.32)+rev(fx,.18);mix=np.tanh(mix*1.1);mix*=.85/abs(mix).max()
mix[:900]*=np.linspace(0,1,900)[:,None]
e=int(1.0*SR);mix[-e:]*=np.linspace(1,0,e)[:,None]
w=wave.open(sys.argv[1],'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((mix*32767).astype('<i2').tobytes())
