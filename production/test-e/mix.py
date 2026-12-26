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
def marimba(f,d=.45):t=T(d);return(np.sin(2*np.pi*f*t)*np.exp(-t*9)+.35*np.sin(2*np.pi*f*3.93*t)*np.exp(-t*28))*np.minimum(t*900,1)
def bell(f,d=1.):t=T(d);return sum(a*np.sin(2*np.pi*f*m*t)*np.exp(-t*k) for m,a,k in((1,1,4),(2.76,.5,7),(5.4,.25,11)))
def kickball(g):return thump(190,62,.16,26)+flt(noise(.16),[900,3800],'band')*np.exp(-T(.16)*70)*.8*g
# 笛：玉が転がる震えを付けた合成音
_t=T(.45);_f=2750+110*np.sin(2*np.pi*38*_t);w=(np.sin(2*np.pi*np.cumsum(_f)/SR)+.5*np.sin(2*np.pi*np.cumsum(_f*1.07)/SR)+.12*flt(noise(.45),[2000,6000],'band'))*(.65+.35*np.sin(2*np.pi*38*_t+1))*np.minimum(1,_t*60)*np.minimum(1,(.45-_t)*14);w/=np.abs(w).max()
saw=lambda f,d,ph=0:2*((f*T(d)+ph)%1)-1
def pad(x,a,n):return np.pad(x,(int(a*SR),max(0,n-len(x)-int(a*SR))))[:n]
def riser(d,f0=180,f1=2400):t=T(d)/d;return (flt(noise(d),[500,6000],'band')*.6+sweep(f0,f1,d,2)*.35)*t**2.2
def boom(d=1.1):return np.tanh(2.2*thump(120,30,d,3.6))+flt(noise(d),1800)*np.exp(-T(d)*9)*.7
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
'whistle':lambda:(w,.35),'cheer':lambda:(crowd(1.5),1.0),'freeze':lambda:(sum(np.pad(pluck(f,.3,.9),(0,0)) for f in(740,784)),.35)}
F.update({'impact':lambda:(boom(.8)+.5*flt(noise(.8),[1500,8000],'band')*np.exp(-T(.8)*24),1.7),
'cutin':lambda:(whoosh(.3,900,6000)*1.4+pad(bell(1480,.25)*.35,.05,int(.3*SR)),1.5),
'dread':lambda:(np.tanh(sum(saw(f,.8,k*.3) for k,f in enumerate((55,58.3,110,116.5,233)))*.5)*np.exp(-T(.8)*3.2)+boom(.8)*.6,.9),
'flash':lambda:(sum(bell(f,1.1)*a for f,a in((2093,.5),(3136,.4),(4186,.3)))+flt(noise(1.1),6000,'high')*np.exp(-T(1.1)*9)*.5,.7),
'subdrop':lambda:(np.tanh(1.8*sweep(150,32,1.1,.35))*np.exp(-T(1.1)*2.2),1.5),
'riser':lambda:(riser(.68),1.5),'wave':lambda:(whoosh(1.2,250,3500)*1.5+sweep(900,220,1.2,.6)*np.exp(-T(1.2)*2.6)*.25,1.3),
'rewind':lambda:(riser(.4,900,3200),1.2)})
# ブロックの関節：短く硬い「カチッ」と、足音・転倒の樹脂の音
def tick(f=2600,d=.05):return (flt(noise(d),[1500,8000],'band')*np.exp(-T(d)*170)+.55*np.sin(2*np.pi*f*T(d))*np.exp(-T(d)*120)+.35*np.sin(2*np.pi*f*.41*T(d))*np.exp(-T(d)*90))
def rattle():
    o=np.zeros(int(.42*SR))
    for i,t in enumerate((0,.035,.075,.13,.19,.27,.34)):x=tick(R.uniform(1500,3000))*(1-i*.11);k=int(t*SR);o[k:k+len(x)]+=x[:len(o)-k]
    return o
F['snap']=lambda:(np.concatenate([tick(2100)*.7,np.zeros(int(.02*SR)),tick(3000)]),1.0)
F['step']=lambda:(tick(1250)*.8+pad(thump(260,140,.05,60),0,int(.05*SR)),.5)
_th=F['thud'];F['thud']=lambda:((lambda a:(pad(a[0],0,int(.45*SR))+pad(rattle(),0,int(.45*SR))*.9,a[1]))(_th()))
for s in C['sfx']:
    if s['n']=='whip':
        for dt,v in((-.02,.6),(.06,.8),(.13,1)):put('sfx',tick(2300+900*v),s['t']+dt,.9*v*min(1,s['v']),.1)
for s in C['sfx']:
    x,g=F[s['n']]();x=x*R.uniform(.92,1.06);put('sfx',x,s['t'],g*s['v'],R.uniform(-.15,.15))
    if s['n']=='steal':put('sfx',whoosh(.3,500,3000),s['t']-.12,1.6)
sp=np.zeros(N+SR*3)
for s in C['say']:
    x=np.load(f"voice/{s['k']}.npy").astype(float);x=flt(x,90,'high');x/=np.sqrt(np.mean(x[np.abs(x)>.01]**2));put('voice',x,s['t'],.125*{'df1':1.35,'sora6':1.45,'sora12':1.3,'c3b':1.2,'sora9':1.2,'sora5':1.2,'c3':1.2}.get(s['k'],1),{'hero':-.06,'mate':.3}.get(s['w'],.05));i=int(s['t']*SR);sp[i:i+len(x)]=1
# --- 劇伴：歪みギター・ブラス・ドラムのロック（このファイル内で作曲・合成）
S={k:(a,a+d) for k,a,d in C['shots']};m=lambda n:440*2**((n-69)/12);hum=lambda:R.normal(0,.003)
def mus(x,t,g,pan=0):put('mus',x,max(t+hum(),0),g*R.uniform(.92,1.08),pan)
fade=lambda x,a=.003,r=.02:x*np.minimum(1,np.arange(len(x))/(a*SR))*np.minimum(1,np.arange(len(x))[::-1]/(r*SR))
def gtr(n,t,d,g=.13,mute=0): # 左右で少しずつ音程をずらしたパワーコード
    for pan,dt in((-.75,.997),(.75,1.004)):
        x=sum(saw(m(n+k)*dt*j,d,.13*k) for k in(0,7,12) for j in(1,1.003));x*=np.exp(-T(d)*(16 if mute else 1.2));x=np.tanh(x*1.5);x=flt(flt(x,[110,1500 if mute else 3800],'band'),5200);mus(fade(x),t,g,pan)
def brass(n,t,d,g=.1,pan=0):
    v=1+.006*np.sin(2*np.pi*5.5*T(d))*np.minimum(1,T(d)*3);f=m(n)*v;ph=np.cumsum(f)/SR;x=sum(2*((ph*q+p)%1)-1 for q,p in((1,0),(1.004,.3),(.997,.7)));lo=flt(x,1100);hi=flt(x,4200);e=np.exp(-T(d)*2.5);mus(fade((lo*(1-e*.6)+hi*e*.7),.012,.05),t,g,pan)
def lead(n,t,d,g=.12):
    v=1+.008*np.sin(2*np.pi*6*T(d))*np.clip(T(d)*4-.6,0,1);ph=np.cumsum(m(n)*v)/SR;x=np.tanh(2.6*(2*(ph%1)-1+.6*np.sign(np.sin(2*np.pi*ph*.5))));mus(fade(flt(x,[250,4200],'band'),.005,.03),t,g,.12);brass(n-12,t,d,g*.55,-.2)
def bass(n,t,d,g=.24):x=np.tanh(1.8*(np.sin(2*np.pi*m(n)*T(d))+.4*saw(m(n),d)));mus(fade(flt(x,900)*np.exp(-T(d)*2)),t,g)
def kd(t,g=.55):mus(np.tanh(1.6*thump(170,46,.22,17))+.15*flt(noise(.22),3000,'high')*np.exp(-T(.22)*200),t,g)
def sn(t,g=.36):mus(thump(260,170,.2,22)*.7+flt(noise(.2),[900,9000],'band')*np.exp(-T(.2)*20),t,g,.05)
def hh(t,g=.07,k=55):mus(flt(noise(.09),7500,'high')*np.exp(-T(.09)*k),t,g,.35)
def cr(t,g=.2):mus(flt(noise(1.6),4500,'high')*np.exp(-T(1.6)*3),t,g,-.3)
def tom(t,f=120,g=.4,pan=0):mus(thump(f*1.5,f*.7,.25,13),t,g,pan)
def strg(ns,t,d,g=.05,trem=0):
    for i,n in enumerate(ns):
        x=sum(saw(m(n)*c,d,i*.21+j*.37) for j,c in enumerate((.996,1,1.005)));x=flt(x,2200);x*=np.minimum(1,T(d)*5)*(1-.45*trem*(np.sin(2*np.pi*12*T(d))>0));mus(fade(x,.02,.12),t,g,(-.5,.5,0,.2)[i%4])
E_,C_,G_,D_,A_,B_=40,36,43,38,45,47
def rock(a,b,ch,mel,bpm,full=1,mg=.12):
    q=60/bpm;n=int((b-a)/(q/2)+.02);k=0
    for i in range(n):
        t=a+i*q/2;c=ch[(i//8)%len(ch)]
        if i%8 in((0,3,4) if full else(0,4)):kd(t)
        if i%8 in(2,6):sn(t,.36 if full else .2)
        hh(t,.08 if i%2 else .055);bass(c-12 if c>40 else c,t,q*.46)
        if full:gtr(c,t,q*(.95 if i%8 in(0,3) else .4),.115 if i%8 in(0,3,6) else .085,0 if i%8 in(0,3,6) else 1)
        elif i%2==0:gtr(c,t,q*.4,.06,1)
        if i%32==0 and full:cr(t)
    t=a
    for nt,l in mel*4:
        d=l*q
        if t+d>b+.02:break
        if nt:lead(nt,t,d*.95,mg)
        t+=d
# 失敗：低く刻む → 奪われた瞬間に止まる
q=60/168
for i in range(int(2.6/(q/2))):
    t=.02+i*q/2;gtr(E_ if i%8<6 else(G_ if i%8==6 else A_),t,q*.42,.11,1);hh(t,.05)
    if i%4==0:kd(t,.42)
    if i%8==4:sn(t,.24)
cr(.02,.14);strg((52,55,59),0,2.7,.022,1)
a,b=S['ask'];strg((40,47,52),a+.1,b-a,.028);[brass(n,a+2.0+i*.28,.24,.05) for i,n in enumerate((52,53,56))]
a,b=S['kuyashi'];strg((52,55,59),a,1.35,.035);strg((48,55,60,64),a+1.35,1.3,.042);kd(a+.92,.5)
for i in range(6):tom(a+1.8+i*.13,90+i*12,.12+.05*i)
# 手本：拍を保ちながら上げていく
a,b=S['demo'];rock(a,a+2.9,[A_,C_],[],126,0);strg((45,52,57),a+2.9,.95,.03,1);rock(a+3.75,b-.12,[D_],[],126,0);[tom(b-.5+i*.12,170-i*22,.3) for i in range(4)]
a,b=S['sore'];cr(a+.08,.26);kd(a+.08,.7)
for ns,t,d in(((52,59,64,68),.08,.55),((54,61,66,69),.95,.22),((56,63,68,71),1.2,.5)):
    for i,n in enumerate(ns):brass(n,a+t,d,.075,(-.4,.4,0,.2)[i])
    gtr(ns[0]-12,a+t,d,.13)
a,b=S['wide2'];strg((52,53,59),a,b-a+.5,.03,1)
for i in range(10):tom(a+.25+i*.13,80,.10+.028*i,(-1)**i*.3)
# 「見る」：曲を止め、合唱風の和音と低音だけにする
a=S['eye'][0];p1=S['pov'][0];p2=S['bird'][0];p3=S['turn'][0]
strg((40,52,59,66,71),a+.12,p1-a+.1,.04);strg((36,48,55,64,67),p1,2.1,.034);strg((38,50,57,66,69,74),p1+2.05,p2-p1-2.0,.042);strg((40,52,59,68,71,76),p2,p3-p2+.05,.046)
for i in range(int((p3-p1)/.107)):mus(bell(m((76,83,88,83,78,83,90,83)[i%8]),.35)*np.exp(-T(.35)*6),p1+.1+i*.107,.035,(-1)**i*.6)
for i in range(4):kd(p1+.1+i*.86,.4)
# 突破〜決めポーズ：全開の主題
a,b=p3,S['practice'][0];mel=[(76,.5),(79,.5),(83,1.5),(81,.5),(79,.5),(78,.5),(79,1),(74,1),(76,2),(79,.5),(81,.5),(83,1),(86,1),(88,1.5),(86,.5),(83,1),(81,1),(83,2)]
k=S['shoot'][0];rock(a,k+.52,[E_,C_,G_,D_],mel,172,1);[sn(k+.55+i*.085,.10+.05*i) for i in range(4)]
rock(k+.97,S['pose'][0]+.25,[C_,D_],[(84,.5),(86,.5),(88,2),(86,.5),(90,1.5)],172,1);z=S['pose'][0]+.31;cr(z,.3);kd(z,.7);gtr(E_,z,1.15,.17);[brass(n,z,1.1,.075,p) for n,p in((64,-.4),(68,.4),(71,0),(76,.1))]
# 特訓：軽めの伴奏（声が主役）
a,b=S['practice'];rock(a+.05,b-.25,[E_,G_,C_,D_],[(0,16),(76,.5),(79,.5),(83,1),(0,6)],138,0,.05)
# 忍び足 → 最後の一打（冒頭のリフへつながる）
a,b=S['gag'];t=a+.05;i=0
while t<b-.4:
    if not(a+.84<t<a+1.55 or a+2.74<t):mus(pluck(m([40,43,45,46,45,43][i%6]),.35,.45,.985),t,.3);mus(pluck(m([52,55,57,58,57,55][i%6]),.35,.45,.985),t,.12,.2)
    t+=.26;i+=1
gtr(E_,b-.42,.4,.13);kd(b-.42,.5)
# 環境音：風と鳥をうすく
x=flt(noise(N/SR+1),[200,900],'band')*(.6+.4*np.sin(2*np.pi*.13*T(N/SR+1)));put('amb',x,0,.05)
for t in np.arange(.8,N/SR,3.7):
    for k in range(int(R.integers(2,5))):f=R.uniform(3000,4200);put('amb',sweep(f,f*R.uniform(.8,1.2),.07)*np.sin(np.pi*T(.07)/.07),t+R.uniform(0,.8)+k*.11,.018,R.uniform(-.8,.8))
e=np.convolve(sp,np.ones(4800)/4800,'same')[:,None];duck=1-.52*e
y=buf['voice']+buf['sfx']*.23*(1-.25*e)+buf['mus']*.50*duck+buf['amb'];y=y[:N];y[-int(.04*SR):]*=np.linspace(1,0,int(.04*SR))[:,None]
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
bg=(buf['sfx']*.23*(1-.25*e)+buf['mus']*.50*duck)[:N].mean(1)if len(e)>=N else 0;vv=buf['voice'][:N].mean(1);db=lambda x:10*np.log10(np.mean(x**2)+1e-12)
B1,V1=flt(bg,[300,4000],'band'),flt(vv,[300,4000],'band')
print('声-伴奏(dB)',{s['k']:round(db(V1[int(s['t']*SR):int(s['t']*SR)+len(np.load('voice/'+s['k']+'.npy'))])-db(B1[int(s['t']*SR):int(s['t']*SR)+len(np.load('voice/'+s['k']+'.npy'))]),1) for s in C['say']})
