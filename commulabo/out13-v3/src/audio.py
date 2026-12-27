"""音楽（自作の譜面を FluidSynth + FluidR3 GM で演奏）・効果音（計算で合成）・声を混ぜる → mix.wav"""
import json,wave,os,struct,subprocess,numpy as np
from pathlib import Path
W=Path(os.environ['C_WORK']); SR=48000; SF='/usr/share/sounds/sf2/FluidR3_GM.sf2'
tl=json.loads((W/'timeline.json').read_text()); T={l['id']:l['t'] for l in tl['lines']}; E={l['id']:l['t']+l['d'] for l in tl['lines']}; END=tl['total']; n=int(END*SR); PH={l['id']:l['ph'] for l in tl['lines']}
rng=np.random.default_rng(13)
CH=dict(cel=(0,8),piz=(1,45),str=(2,48),mar=(3,12),gtr=(4,24),bas=(5,32),fl=(6,73),pno=(7,0),harp=(8,46),bsn=(10,70),drm=(9,0)); EV=[]
def note(c,m,t,d,v):
    if 0<=t<END: c=CH[c][0]; EV.extend([(t,bytes([0x90|c,int(m),int(max(1,min(127,v)))])),(min(END,t+d),bytes([0x80|c,int(m),0]))])
def chord(c,ms,t,d,v,roll=0): [note(c,m,t+i*roll,d-i*roll,v) for i,m in enumerate(ms)]
C,F,G,Am,Dm,Em=(60,64,67),(65,69,72),(67,71,74),(57,60,64),(62,65,69),(64,67,71)
def walk(a,b,seq,bt,v,mel=None,ins='mar',perc=1):
    """ピチカートの歩く伴奏"""
    t=a;i=0
    while t<b-.12:
        c=seq[(i//4)%len(seq)]; sw=bt*.6; note('bas',(c[0] if i%2==0 else c[2])-24,t,bt*.8,60*v)
        if i%2: chord('piz',c,t,bt*.4,44*v,.01)
        if mel:
            m=mel[i%len(mel)]
            for k,x in enumerate(m if isinstance(m,tuple) else (m,)):
                if x and t+k*sw<b-.1: note(ins,x,t+k*sw,bt*.7,62*v)
        if perc:
            note('drm',42 if i%2 else 36,t,.1,(28 if i%2 else 42)*v)
            if t+sw<b-.1: note('drm',42,t+sw,.05,16*v)
        t+=bt;i+=1
# 1 掴み：こっそり近づく → ためいき → 逃げる
t=0;i=0
while t<T['b1']-.25: note('piz',(45,48,52,51)[i%4],t,.25,64); note('bsn',(45,48,52,51)[i%4]-12,t,.2,40); t+=.42;i+=1
note('str',44,T['b1']-.05,E['b1']-T['b1']+.2,44); note('str',50,T['b1']-.05,E['b1']-T['b1']+.2,40)
for k in range(9): note('piz',(64,66,67,69,71,72,74,76,79)[k],T['e2']+k*.13,.12,54+3*k)
# 2 問題 → 原因（昼・夕方）
walk(T['n1']-.3,T['n3']-.3,[Am,F],.42,.9,[72,None,(76,74),72,69,None,71,None])
for id,e in(('n3',T['n4']-.15),('n4',T['n4']+PH['n4'][1]-.1)):
    a=T[id]-.2; note('drm',76,a,.1,60); note('drm',77,a+.21,.1,56); t=a+.42;i=0
    while t<e: note('piz',(45,51,50,48)[i%4],t,.2,62); note('bsn',(45,51,50,48)[i%4]-12,t,.18,44); t+=.42;i+=1
a=T['n4']+PH['n4'][1]; chord('str',(38,44,50,56),a,1.4,60); note('bsn',26,a,1.2,66); note('drm',36,a,.3,84)
# 3 夜
a=T['e3']-.25; b=T['n7']-.15; prg=[(45,60,64,71),(41,57,60,67),(43,59,62,69),(40,55,59,66)]; t=a;i=0
while t<b-.2:
    c=prg[i%4]; d=min(1.9,b-t); chord('str',c,t,d+.1,32)
    for k,x in enumerate((c[0],c[2],c[3],c[1]+12)):
        if t+k*.46<b: note('pno',x,t+k*.46,1.2,50-3*k)
    t+=1.9;i+=1
# 4 考え方
a=T['n7']-.1; k=T['n7']+PH['n7'][2]; chord('str',(53,57,60),a,k-a,40); chord('harp',(53,57,60,65),a,1.5,52,.07); chord('str',(48,60,64,67),k,T['n8']-k-.2,50); chord('harp',(48,60,64,67,72,76),k,1.2,62,.06); chord('cel',(84,88,91),k+.3,1.,52,.05)
MM=[76,(79,76),72,None,74,(77,74),71,None,72,(74,76),77,(76,74),79,None,(74,76),None]
walk(T['n8']-.25,T['n10']-.3,[F,G],.44,.7,MM,'cel',0)
walk(T['n10']-.25,T['w1']-.35,[C,Am,F,G],.42,.8,MM); [chord('cel',(84+2*i,91+2*i),T[x]-.05,.7,54) for i,x in enumerate(('n11','n12','n13'))]
# 4b なぜ効くのか：落ち着いて考える
chord('str',(55,62,67),T['w1']-.2,1.0,42); chord('harp',(55,62,67,74),T['w1']-.2,1.0,50,.06)
walk(T['w2']-.25,T['w4']-.3,[Am,F],.44,.62,[69,None,72,None,(76,74),None,72,None],'cel',0); walk(T['w4']-.25,T['w6']-.3,[F,G],.44,.66,[72,None,77,None,(76,74),None,72,None],'cel',0); walk(T['w6']-.25,T['n14']-.4,[C,G],.44,.72,MM,'cel',0)
# 5 次の日 → 言う → 沈黙
walk(T['n14']-.25,T['e4']-.15,[C],.40,.95,MM); a=T['e4']-.12; t=a;i=0
while t<E['e5']: c=[C,Am,F,G][i%4]; d=min(1.7,E['e5']-t); chord('str',(c[0]-12,)+c,t,d,38); [note('gtr',c[j%3],t+j*.42,.5,48) for j in range(4) if t+j*.42<E['e5']]; t+=1.7;i+=1
note('str',86,E['e5']+.1,T['b2']-E['e5']-.2,26); [note('drm',76 if k%2 else 77,E['e5']+.30+k*.18,.1,52) for k in range(3)]
note('bsn',36,T['b2'],.5,64); note('bsn',35,T['b2']+.6,.7,60)
for k in range(5): note('piz',(75,74,73,72,71)[k],E['b2']+.2+k*.09,.1,60)
a=T['b3']-.1; chord('harp',(53,57,60,65,69),a,1.5,56,.05); chord('str',(53,60,65,69),a,1.1,42); chord('str',(55,59,62,67),a+1.1,T['n15']-a-1.3,42)
# 6 結果
a=T['n15']-.25; b=T['b4']-.25; t=a;i=0; mel=[(79,83),(84,79),(81,77),(83,86)]
while t<b-.2:
    c=[C,Am,F,G][i%4]; d=min(1.7,b-t); chord('str',(c[0]-12,c[1],c[2]),t,d+.1,38); [note('harp',(c[0]-12,c[1],c[2],c[1]+12)[j],t+j*.42,.8,50) for j in range(4) if t+j*.42<b]; [note('fl',x,t+j*.85,.8,44) for j,x in enumerate(mel[i%4]) if t+j*.85<b]; t+=1.7;i+=1
# 7 16時 → 例外 → カード
walk(T['b4']-.25,T['n18']-.35,[C],.40,.95,MM); walk(T['n18']-.3,T['n19']-.4,[Am,F],.36,.8,[69,None,(72,71),69]); L=END-1.35; walk(T['n19']-.35,L,[C,Am,F,G],.44,.75,MM,'cel',0)
chord('piz',(48,60,64,67,72),L,.5,70); chord('cel',(84,88,91,96),L,1.3,60,.04); chord('str',(48,60,64,67),L,1.2,40)
def midi(p):
    TPS=960; q=sorted(EV,key=lambda e:(e[0],e[1][0]>=0x90)); o=b'\x00\xff\x51\x03\x07\xa1\x20'
    for k,(c,pr) in CH.items():
        if c!=9: o+=bytes([0,0xC0|c,pr])
        o+=bytes([0,0xB0|c,91,70 if k in('str','cel','harp','pno') else 34,0,0xB0|c,10,dict(piz=46,mar=80,cel=84,fl=72,harp=52,gtr=44).get(k,64)])
    def vl(x):
        b=[x&127]; x>>=7
        while x: b.insert(0,(x&127)|128); x>>=7
        return bytes(b)
    last=0
    for t,b in q: k=max(last,int(round(t*TPS))); o+=vl(k-last)+b; last=k
    o+=b'\x83\x00\xff\x2f\x00'; Path(p).write_bytes(b'MThd'+struct.pack('>IHHH',6,0,1,480)+b'MTrk'+struct.pack('>I',len(o))+o)
midi(W/'bgm.mid'); subprocess.run(['fluidsynth','-ni','-g','.7','-r',str(SR),'-R','1','-C','0','-F',str(W/'bgm.wav'),SF,str(W/'bgm.mid')],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
def rd(p): w=wave.open(str(p)); return (np.frombuffer(w.readframes(10**9),np.int16)/32768).reshape(-1,w.getnchannels())
B=np.zeros((n,2)); x=rd(W/'bgm.wav')[:n]; B[:len(x)]=x; B/=np.sqrt((B**2).mean())
S=np.zeros((n,2)); V=np.zeros((n,2)); tt=lambda d:np.arange(int(d*SR))/SR
def put(X,x,t,g=1,pan=0):
    i=int(t*SR); x=x[:max(0,n-i)]
    if i>=0 and len(x): X[i:i+len(x),0]+=x*g*np.sqrt((1-pan)/2); X[i:i+len(x),1]+=x*g*np.sqrt((1+pan)/2)
def band(x,lo,hi): X=np.fft.rfft(x); q=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(X/(1+(q/hi)**4)*(1-1/(1+(q/lo)**4)),len(x))
def nz(d,lo,hi,env): t=tt(d); x=band(rng.normal(size=len(t)),lo,hi); return x/np.abs(x).max()*env(t)
def swish(t,d=.24,g=.28,pan=0,lo=500,hi=4500): put(S,nz(d,lo,hi,lambda x:np.sin(np.pi*x/d)**2),t,g,pan)
def pop(t,f=520,g=.16,pan=0): x=tt(.09); put(S,np.sin(2*np.pi*np.cumsum(f*(1+.9*x/.09))/SR)*np.exp(-x*32)*np.minimum(1,x/.003),t,g,pan)
def step(t,g=.35,pan=0): put(S,nz(.10,120,1600,lambda z:np.exp(-z*55)),t,g,pan)
def key(t,g=.10,pan=-.3): put(S,nz(.05,900,5200,lambda z:np.exp(-z*110)),t,g*(.7+.6*rng.random()),pan)
def bell(t,f=1318,g=.10): x=tt(1.2); put(S,(np.sin(2*np.pi*f*x)+.4*np.sin(2*np.pi*f*2.76*x)*np.exp(-x*6))*np.exp(-x*4.5),t,g)
def thud(t,g=.6): x=tt(.5); put(S,np.sin(2*np.pi*np.cumsum(60*(1+1.2*np.exp(-x*25)))/SR)*np.exp(-x*8),t,g)
for k in np.arange(.1,T['b1']-.2,.13): key(k)
for k in np.arange(T['n3']-.1,E['n3'],.14): key(k,.07)
swish(T['e2']-.12,.2,.25,.4); [step(E['e2']-.3+k*.14,.4,.3+.1*k) for k in range(5)]
pop(T['n1']+PH['n1'][2]-.08,600); pop(T['n2']+PH['n2'][2]-.06,700)
for id in('n3','n4'): swish(T[id]-.25,.3,.3); step(T[id]+.05,.2,.6)
pop(T['n3']+PH['n3'][2]-.03,520,.14,.4); thud(T['n4']+PH['n4'][1]+.05)
for i in range(3): pop(T['n5']+.07+.28*i,440+70*i,.16,(i-1)*.5); pop(T['n5']+PH['n5'][3]-.03+.1*i,700+90*i,.12,(i-1)*.5)
swish(T['n7']+.5,.5,.32,0,400,3500); a=T['n7']+PH['n7'][2]-.08; pop(a,520,.2,-.4); pop(a+.18,660,.2,.4)
pop(T['n8']+.12,600,.16,.4); swish(T['n8']+PH['n8'][4],.5,.24,.4,700,6000); bell(T['n8']+PH['n8'][6]-.08,1174,.08)
for i,x in enumerate(('n11','n12','n13')): swish(T[x]-.18,.2,.18,0,900,7000); step(T[x]-.02,.4)
[(pop(T[x]+PH[x][1]-.08,640,.2),bell(T[x]+PH[x][1]-.06,1318,.07)) for x in('t1','t2')]
pop(T['w1']-.15,480,.2,.3); pop(T['w2']+PH['w2'][2],420,.14,.4); a=T['w3']+PH['w3'][1]-.08; pop(a,520,.18,.4); pop(a+.12,660,.18,.4); bell(T['w3']+PH['w3'][2]+.05,1396,.08)
pop(T['w4']+PH['w4'][2]+.32,560,.16); swish(T['w5']+PH['w5'][2]-.15,.22,.2); pop(T['w6']-.1,440,.14); pop(T['w6']+PH['w6'][1]+.22,620,.18); bell(T['w6']+PH['w6'][5],1396,.08)
for x in('w4','w6'): swish(T[x]-.28,.25,.22)
pop(T['b3']+PH['b3'][2]+.27,640,.16)
bell(T['n14']-.12); [step(T['n14']-.25+k*.26,.3,-.5+.1*k) for k in range(3)]; swish(T['e4']-.24,.18,.2,-.4)
for x in(T['e4'],T['e4']+PH['e4'][2],T['e5']): pop(x+.02,820,.09,-.5)
swish(E['b2']+.18,.2,.26); swish(T['b3']-.15,.25,.2); pop(T['n15']+.05,480,.14,.4); bell(T['n16']+PH['n16'][1]-.05,1318,.08); pop(T['n17']+.07,640,.18,.4); bell(T['b4']-.33,1046)
swish(T['n18']-.28,.25,.24); thud(T['n18']+PH['n18'][2]+.37,.35)
for i in range(3): z=T['n19']-.30+.38*i; swish(z-.05,.2,.18,0,900,7000); step(z+.12,.4)
for l in tl['lines']:
    x=rd(W/f"{l['id']}.wav")[:,0]; r=np.sqrt(np.mean(x[np.abs(x)>.01]**2)); put(V,x*(.075 if l['id']=='b1' else .115)/r*1.41,l['t'])
e=np.zeros(n)
for l in tl['lines']: e[max(0,int((l['t']-.15)*SR)):int((l['t']+l['d']+.12)*SR)]=1
k=int(.18*SR); cs=np.cumsum(np.pad(e,(k,k))); e=((cs[2*k:]-cs[:-2*k])/(2*k))[:n]; e=np.pad(e,(0,n-len(e)))
X=B*.050*(1-.50*e[:,None])+S*.55*(1-.25*e[:,None])+V; X[-int(.35*SR):]*=np.linspace(1,0,int(.35*SR))[:,None]; vm=e>.95; db=lambda a:20*np.log10(np.sqrt((a**2).mean()))
print('voice %.1f bgm %.1f dB'%(db(V[vm]),db((B*.025)[vm]))); X=np.tanh(X*1.05); w=wave.open(str(W/'mix.wav'),'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(X,-.99,.99)*32767).astype('<i2').tobytes())
