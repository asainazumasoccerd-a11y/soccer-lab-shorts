# ボールの軌道と回転（60fps）。足が触れる瞬間から組み立てる
import numpy as np,json
from anim import R
S=__import__('os').environ.get('TESTH_WORK','/tmp/test-h/');G=.088;RB=.103
def seg(a,b,n,dec=.35):
    u=np.arange(n)/n;s=(1+dec)*u-dec*u*u;return a+(b-a)*s[:,None]
def spin(P,q0=None):
    v=np.diff(P,axis=0,prepend=P[:1]);w=np.cross([0,0,1.],v)/RB;r=R.identity() if q0 is None else q0;o=[]
    for x in w:r=R.from_rotvec(x)*r;o.append(r.as_quat())
    return np.array(o)
def path(n,K):
    """K=[(秒,x,y,z,減速)]"""
    P=np.zeros((n,3));K=[(int(round(k[0]*60)),np.array(k[1:4]),k[4] if len(k)>4 else .3) for k in K]
    for (a,p,d),(b,q,_) in zip(K,K[1:]):
        if a>=n:break
        s=seg(p,q,max(b-a,1),d);i0=max(a,0);P[i0:min(b,n)]=s[i0-a:min(b,n)-a]
    P[min(K[-1][0],n-1):]=K[-1][1];P[:max(K[0][0],0)]=K[0][1];return P
sk=lambda n:np.load(S+f'cache/{n}_sk.npz');ev=lambda n:json.load(open(S+f'cache/{n}.json'));out={}
e=ev('hero_M');tr,pk=e['trap'],e['poke'];n=len(sk('hero_M')['Hips']);o=sk('opp_M')['RightToeBase'];of=lambda t:o[min(int(t*60),len(o)-1)]
out['M']=path(n,[(tr-2.1,.1,-10.9,G,.45),(tr,-.10,-.50,G,.6),(pk,-.07,-.575,G,0),(pk+.42,-.30,-1.75,G,.35),(pk+.8,-.42,-2.6,G,.3),(pk+1.6,-.9,-4.6,G,.3)])
z=sk('hero_S');T=ev('hero_S')['touch'];H=z['Hips'];n=len(H);v=np.gradient(H[:,:2],axis=0);v/=np.linalg.norm(v,axis=1)[:,None]+1e-9
tch=[]
for s in('Right','Left'):
    q=z[s+'ToeBase'];d=((q-H)[:,:2]*v).sum(1);tch+=[(i,s) for i in range(int(T*60)+14,n-3) if d[i]==d[max(0,i-9):i+10].max() and d[i]>.15]
tch.sort();ks=[(int(T*60),'Right')]
for i,s in tch:
    if i-ks[-1][0]>=26:ks.append((i,s))
print('タッチ',[(round(i/60,2),s) for i,s in ks]);K=[(T-1.75,.1,-10.9,G,.45)]
for j,(i,s) in enumerate(ks):
    q=z[s+'ToeBase'][i];d=v[min(i+8,n-1)] if j==0 else v[i];K.append((i/60,*(q[:2]+d*(.13 if j else .16)),G,.55))
last=ks[-1][0];d=v[-5];K.append((last/60+1.2,*(z['Hips'][last][:2]+d*4+[1.5,3.5]),G,.3));out['S']=path(n,K);json.dump([i/60 for i,_ in ks],open(S+'cache/touch.json','w'))
b=out['S'][int(T*60):last];print('腰との前後差',np.round(((b[:,:2]-H[int(T*60):last,:2])*v[int(T*60):last]).sum(1)[::10],2))
tp=ev('hero_P')['trap'];n=len(sk('hero_P')['Hips']);out['P']=path(n,[(tp-2.1,.1,-10.9,G,.45),(tp,-.10,-.50,G,.6),(tp+1.,-.06,-.60,G,.6),(tp+5,-.06,-.60,G,0)])
z=sk('mate_K');k=ev('mate_K')['kick'];q=z['RightToeBase'];sp=np.linalg.norm(np.diff(q,axis=0),axis=1);k=int(sp.argmax())/60;c=q[int(k*60)]+[.0,.12,0];n=len(q)+60;P=path(n,[(k-1.4,c[0]-3.6,c[1]-2.4,G,.4),(k,c[0],c[1],G+.01,0)])
i=int(k*60)+1;p=np.array([c[0],c[1],G+.02]);tgt=np.array([.55,18.75,1.30]);tf=.60;t=np.arange(n-i)/60;vv=(tgt-p)/tf;vv[2]+=.5*9.81*tf;A=p+t[:,None]*vv;A[:,2]-=.5*9.81*t**2;A[:,0]+=.25*np.sin(np.pi*np.clip(t/tf,0,1));h=int(tf*60);u=t[h:]-tf
A[h:,0]=tgt[0]+.12*u;A[h:,1]=tgt[1]+.42*np.exp(-u*3)*np.sin(np.clip(u*9,0,np.pi))-.12*np.clip(u-.3,0,1);zz=tgt[2]+.15*u-.5*9.81*np.clip(u-.10,0,9)**2;A[h:,2]=np.maximum(zz,G);P[i:]=A;out['K']=P;json.dump(dict(kick=k,hit=k+tf+1/60,hx=tgt[0],hz=tgt[2]),open(S+'cache/kick.json','w'));print('kick',k,c)
np.savez(S+'cache/ball.npz',**{a:np.concatenate([P,spin(P)],1) for a,P in out.items()})
