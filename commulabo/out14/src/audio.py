"""音楽（自作の譜面を FluidSynth + FluidR3 GM で演奏）・効果音（計算で合成）・声を混ぜる → mix.wav"""
import json,wave,os,struct,subprocess,numpy as np
from pathlib import Path
W=Path(os.environ['C_WORK']); SR=48000; SF='/usr/share/sounds/sf2/FluidR3_GM.sf2'
tl=json.loads((W/'timeline.json').read_text()); T={l['id']:l['t'] for l in tl['lines']}; E={l['id']:l['t']+l['d'] for l in tl['lines']}; END=tl['total']; n=int(END*SR); PH={l['id']:l['ph'] for l in tl['lines']}
rng=np.random.default_rng(14); ph=lambda i,k:T[i]+PH[i][k]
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
MM=[76,(79,76),72,None,74,(77,74),71,None,72,(74,76),77,(76,74),79,None,(74,76),None]; FZ=E['e1']-.02
# 1 掴み：問い → 確認します → 音が消える（時計だけ）→ 結論
for k in range(5): note('piz',(45,48,52,51,48)[k],.04+k*.38,.2,60); note('bsn',(33,36,40,39,36)[k],.04+k*.38,.18,38)
for k in range(2): note('drm',76 if k%2 else 77,FZ+.16+k*.36,.1,62)
# 2 問題 → 原因
walk(T['n1']-.12,T['n2']-.1,[Am],.42,.85,[72,None,(76,74),72])
a=T['n2']-.1; b=ph('n2',2)-.05; t=a;i=0
while t<b: note('piz',(45,51,50,48)[i%4],t,.2,62); note('bsn',(33,39,38,36)[i%4],t,.18,46); t+=.40;i+=1
chord('str',(38,44,50),ph('n2',2),.9,50); note('drm',36,ph('n2',2),.3,80)
t=T['n3']-.2;i=0
while t<T['n4']-.5: note('piz',(45,51,50,48,45,52,51,50)[i%8],t,.2,60); note('bsn',(33,39,38,36)[i%4],t,.18,42); i%2==0 and note('pno',(69,68,67,65)[(i//2)%4],t,.7,40); t+=.42;i+=1
# 3 原則
a=T['n4']-.12; chord('str',(53,57,60),a,2.0,42); chord('harp',(53,57,60,65),a,1.5,52,.07); k=ph('n4',5); chord('str',(55,59,62,67),a+2.0,k-a-2.0,42); chord('str',(48,60,64,67),k,1.0,50); chord('harp',(48,60,64,67,72,76),k,1.2,62,.06); chord('cel',(84,88,91),k+.2,.9,52,.05)
# 4 手順と技術
walk(T['t1']-.25,T['w1']-.4,[C,Am,F,G],.42,.78,MM)
# 5 なぜ効くのか
chord('str',(55,62,67),T['w1']-.25,1.0,42); chord('harp',(55,62,67,74),T['w1']-.25,1.0,50,.06)
walk(T['w2']-.2,T['w3']-.25,[Am,F],.44,.64,[69,None,72,None,(76,74),None,72,None],'cel',0); walk(T['w3']-.2,T['n5']-.4,[F,G],.44,.7,[72,None,77,None,(76,74),None,79,None],'cel',0)
# 6 適用
walk(T['n5']-.25,T['e2']-.2,[C],.40,.9,MM); a=T['e2']-.14; t=a;i=0
while t<E['e4']: c=[C,Am,F,G][i%4]; d=min(1.7,E['e4']-t+.2); chord('str',(c[0]-12,)+c,t,d,38); [note('gtr',c[j%3],t+j*.42,.5,48) for j in range(4) if t+j*.42<E['e4']]; t+=1.7;i+=1
note('str',86,E['e4']+.12,T['b3']-E['e4']-.2,24)
a=T['b3']-.08; b=T['n7']-.35; t=a;i=0; mel=[(79,83),(84,79),(81,77),(83,86)]
while t<b-.3:
    c=[C,F,Am,G][i%4]; d=min(1.7,b-t); chord('str',(c[0]-12,c[1],c[2]),t,d,38); [note('harp',(c[0]-12,c[1],c[2],c[1]+12)[j],t+j*.42,.8,50) for j in range(4) if t+j*.42<b]; t>T['n6']-.5 and [note('fl',x,t+j*.85,.8,44) for j,x in enumerate(mel[i%4]) if t+j*.85<b]; t+=1.7;i+=1
# 7 例外 → まとめ
walk(T['n7']-.25,T['n8']-.1,[Am],.36,.8,[69,None,(72,71),69]); walk(T['n8']-.1,T['n9']-.4,[F,G],.42,.8,MM); L=END-1.3; walk(T['n9']-.3,L,[C,Am,F,G],.44,.75,MM,'cel',0)
chord('piz',(48,60,64,67,72),L,.5,70); chord('cel',(84,88,91,96),L,1.25,60,.04); chord('str',(48,60,64,67),L,1.15,40)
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
thud(FZ+.02,.5); swish(T['e1']-.10,.14,.16,.4)
swish(T['n1']-.24,.2,.24); swish(T['n2']-.22,.2,.22); pop(T['n2']+.03,480,.15,.5); thud(ph('n2',2)-.05,.5)
swish(T['n3']-.32,.25,.24); pop(ph('n3',1)+.27,520,.17,-.4); pop(ph('n3',3)+.07,620,.17,.4)
swish(T['n4']-.32,.25,.24); pop(ph('n4',2)-.06,560,.2,-.4); pop(ph('n4',4)-.06,680,.2,.4)
for a,b in(('t1','s1'),('t2','s2')): swish(T[a]-.18,.2,.18,0,900,7000); step(T[a]-.02,.4); pop(ph(a,1)-.06,640,.2); bell(ph(a,1)-.04,1318,.07); pop(T[b]-.04,820,.09)
pop(T['w1']-.2,480,.2,.3); swish(T['w2']-.24,.22,.2); pop(T['w2']+.1,500,.14,.4); bell(ph('w2',2)-.03,1396,.08); pop(ph('w2',2)+.37,440,.12,.4)
swish(T['w3']-.34,.22,.2); pop(T['w3']-.05,440,.14); pop(ph('w3',2)-.03,620,.18); bell(ph('w3',6),1396,.08)
swish(T['n5']-.4,.25,.24); swish(T['e2']-.24,.18,.2)
for x in('e2','e3','e4'): pop(T[x]+.02,820,.10)
bell(T['e4']-.02,1174,.06); swish(E['e4']+.18,.2,.24); swish(T['n6']-.32,.22,.22); pop(T['n6']-.02,600,.15,.4); bell(ph('n6',4)-.05,1318,.08)
swish(T['n7']-.35,.25,.24); pop(ph('n7',3)+.02,480,.14); swish(T['n8']-.2,.2,.2); thud(ph('n8',3)-.08,.3); swish(T['n9']-.36,.25,.2); step(T['n9']-.18,.4); bell(T['n9']-.1,1318,.07)
for l in tl['lines']:
    x=rd(W/f"{l['id']}.wav")[:,0]; r=np.sqrt(np.mean(x[np.abs(x)>.01]**2)); put(V,x*.115/r*1.41,l['t'])
e=np.zeros(n)
for l in tl['lines']: e[max(0,int((l['t']-.15)*SR)):int((l['t']+l['d']+.12)*SR)]=1
k=int(.18*SR); cs=np.cumsum(np.pad(e,(k,k))); e=((cs[2*k:]-cs[:-2*k])/(2*k))[:n]; e=np.pad(e,(0,n-len(e)))
X=B*.050*(1-.50*e[:,None])+S*.55*(1-.25*e[:,None])+V; X[-int(.35*SR):]*=np.linspace(1,0,int(.35*SR))[:,None]; vm=e>.95; db=lambda a:20*np.log10(np.sqrt((a**2).mean()))
print('voice %.1f bgm %.1f dB'%(db(V[vm]),db((B*.025)[vm]))); X=np.tanh(X*1.05); w=wave.open(str(W/'mix.wav'),'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(X,-.99,.99)*32767).astype('<i2').tobytes())
