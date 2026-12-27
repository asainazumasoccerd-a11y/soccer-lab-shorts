# 演技の組み立て。世界座標：受け手は原点付近で -Y（出し手）を向く。相手は左後ろ(+X,+Y)、空いた味方は右後ろ(-X,+Y)
import sys,json,os
import numpy as np
from anim import *
D90=-np.pi/2;F=lambda s:int(round(s*60))
def best(a,b,na=30,nb=30,n=12):
    # 足の運びが合う所を探してつなぐ
    jj=[IX[k] for k in('LeftUpLeg','LeftLeg','RightUpLeg','RightLeg','LeftArm','RightArm')];rel=lambda m,f:(rz(-m.yaw(f))*R.from_quat(m.q[f][jj])).as_quat();B=[rel(b,j) for j in range(nb+n)];Aq={i:rel(a,i) for i in range(len(a)-na-n,len(a))};bb=(9,0,0)
    for i in range(len(a)-na-n,len(a)-n):
        for j in range(nb):
            c=sum(1-np.abs((Aq[i+k]*B[j+k]).sum(1)).mean() for k in(0,n//2,n-1))
            if c<bb[0]:bb=(c,i,j)
    c,i,j=bb;print('  つなぎ',round(c,4),i,j);return join(a.cut(0,i+n),b.cut(j,len(b)),n)
def arm(m,side,d,w):
    """腕を世界の向き d（体の向き基準）へ上げる"""
    s=-1 if side=='Right' else 1;q=m.q.copy();v=np.array(d,float);v/=np.linalg.norm(v);r0=R.align_vectors(v[None],np.array([[s,0,0.]]))[0]
    for f in range(len(m)):
        g=(rz(m.yaw(f)-D90)*r0).as_quat()
        for j in(side+'Arm',side+'ForeArm',side+'Hand'):q[f,IX[j]]=sl(q[f,IX[j]],g,np.full(1,w[f]))
    return Mo(q,m.p)
idle=lambda:clip('16_57',2.0)
def ramp(n,a,b,c,d):t=np.arange(n)/60;return sm((t-a)/(b-a))*(1-sm((t-c)/(d-c)))
G=.085 # 芝に少し沈んだボール中心の高さ
def footline(sk,Q,pos,n):
    f={}
    for s in('Left','Right'):f[s]=pos[s+'ToeBase']
    return f
def hero_M(sk):
    a=best(clip('16_35',0,1.25),clip('16_57',0,1.7),20,20);a=a.place(len(a)-1,(0,0),D90);k=len(a);a=join(a,hold(a,len(a)-1,F(3.4)),10,align=False);n=len(a);tr=k/60+.35;pk=tr+.5
    # 取られたあと、首と上体で追う
    a=layer(a,[(0,0,6),(tr-1,0,12),(pk-.1,0,17),(pk+.16,34,8),(pk+.5,28,4),(pk+.9,-62,6),(pk+1.7,-66,8),(pk+2.5,-60,14),(19,-60,14)],LOOK)
    Q,p=sk.solve(wide(a,9));t=np.arange(n)/60;w=ramp(n,tr-.32,tr-.04,tr+.32,tr+.62);tg=np.tile(np.array([-.105,-.335,.125]),(n,1));tg[:,1]+=.10*sm((t-tr)/.14)-.06;sk.ik(Q,p,'Right',tg,w,np.array([.28,0,-.25]))
    return Q,p,dict(trap=tr,poke=pk)
def run_in(k):
    m=clip('16_35',0,1.3)
    for c in k:m=best(m,c)
    return m
def opp_M(sk):
    pk=json.load(open(__import__('os').environ.get('TESTH_WORK','/tmp/test-h/')+'cache/hero_M.json'))['poke'];last=clip('16_50',.05);a=run_in([clip('09_05'),clip('09_01'),clip('16_55'),last]);i=F(pk);k=len(a)-F(.62)
    # 奪う瞬間に、受け手の左前へ出る
    a=a.place(k,(.40/sk.leg,-.16/sk.leg),D90-.35);a=a.cut(k-i,len(a)) if k>=i else join(hold(a,0,i-k+10),a,10,align=False)
    a=layer(a,[(0,0,0),(pk-1,0,8),(pk-.05,-14,20),(pk+.7,-10,12),(19,0,8)],LOOK);n=len(a);Q,p=sk.solve(a);t=np.arange(n)/60;w=ramp(n,pk-.26,pk-.02,pk+.04,pk+.28);tg=np.tile(np.array([.03,-.36,.10]),(n,1));tg+=np.array([-.20,-.22,.03])*sm((t-pk+.04)/.16)[:,None];sk.ik(Q,p,'Right',tg,w,np.array([.0,.15,-.5]));return Q,p,dict(poke=pk)
def hero_S(sk):
    m=best(clip('16_35',0,1.25),clip('16_57',0,.95),20,20);m=best(m,clip('16_43'),14,20,12)
    for c in('09_05','16_35','16_55'):m=best(m,clip(c))
    y=np.unwrap([m.yaw(f) for f in range(len(m))]);y-=np.median(y[:30])
    c=int(np.argmax(y<-.42));m=m.place(0,(0,0),D90);m=bend(m,c+10,c+75,-np.pi*.25-(y[c+90]+np.pi/2));m=m.move(-m.p[c,:2]+np.array([0,.25/sk.leg]));t=c/60
    m=layer(m,[(0,0,0),(t-1.42,0,2),(t-1.12,96,0),(t-.86,98,0),(t-.50,-90,0),(t-.28,-90,0),(t-.08,-10,18),(t+.25,0,22),(t+.55,0,2),(t+.95,8,14),(t+1.2,0,-4),(19,0,-4)],LOOK)
    Q,p=sk.solve(wide(m,9));return Q,p,dict(touch=t,look=[t-1.42,t-1.12,t-.86,t-.5,t-.28])
def opp_S(sk,touch):
    a=run_in([clip('09_05'),clip('09_01'),clip('16_57',.15)]);k=len(a)-F(1.35);i=F(touch+.42);a=a.place(k,(.32/sk.leg,.15/sk.leg),D90-.12);a=a.cut(k-i,len(a)) if k>=i else join(hold(a,0,i-k+10),a,10,align=False)
    a=join(a,hold(a,len(a)-1,F(1.5)),10,align=False);T=touch;a=layer(a,[(0,0,0),(T,0,8),(T+.3,-10,18),(T+.75,-95,6),(19,-100,4)],LOOK);Q,p=sk.solve(a);return Q,p,{}
def hero_L(sk):
    i=idle();a=hold(i,len(i)-1,F(8),sway=.006).place(0,(0,0),D90);per=4.
    K=[(0,0,10)]
    for c in(0,4,8):K+=[(c+.75,0,12),(c+1.12,98,0),(c+1.62,102,-1),(c+2.08,-92,0),(c+2.5,-94,0),(c+2.95,0,10),(c+3.9,0,11)]
    a=layer(a,K,LOOK);Q,p=sk.solve(wide(a,9));return Q,p,{}
def mate_W(sk):
    i=idle();n=F(5);a=hold(i,len(i)-1,n,sway=.01,seed=2).place(0,(-6.2/sk.leg,6.4/sk.leg),np.arctan2(-6.4,6.2));t=np.arange(n)/60
    a=arm(a,'Right',(-.38,-.25,1),ramp(n,-.6,-.1,8,9));a=layer(a,[(0,0,0),(9,0,0)],LOOK)
    q=a.q;r=ax('y',.16*np.sin(t*7.5));q[:,IX['RightForeArm']]=(r*R.from_quat(q[:,IX['RightForeArm']])).as_quat();q[:,IX['RightHand']]=(r*r*R.from_quat(q[:,IX['RightHand']])).as_quat();Q,p=sk.solve(a);return Q,p,{}
def mate_K(sk):
    a=clip('10_05',1.0,3.5);yk=np.radians(100);k=F(1.52);a=a.place(k,(-1.5/sk.leg,8.2/sk.leg),yk);Q,p=sk.solve(a);return Q,p,dict(kick=k/60)
def passer(sk):
    a=clip('10_03',.2,2.6);k=F(.9);a=a.place(k,(.1/sk.leg,-11/sk.leg),np.radians(97));Q,p=sk.solve(a);return Q,p,dict(kick=.9)
def hero_P(sk):
    i=idle();n=F(6.5);a=hold(i,len(i)-1,n,sway=.006,seed=1).place(0,(0,0),D90);a=layer(a,[(0,0,8),(1.0,0,10),(1.34,104,-2),(1.95,104,-3),(2.35,0,10),(3.3,0,18),(4.2,0,16),(4.8,0,0),(9,0,0)],LOOK)
    Q,p=sk.solve(wide(a,9));tr=3.4;t=np.arange(n)/60;w=ramp(n,tr-.32,tr-.04,tr+.7,tr+1.0);tg=np.tile(np.array([-.105,-.335,.125]),(n,1));tg[:,1]+=.10*sm((t-tr)/.14)-.06;sk.ik(Q,p,'Right',tg,w,np.array([.28,0,-.25]));return Q,p,dict(trap=tr)
def coach_P(sk):
    i=idle();n=F(6.5);a=hold(i,len(i)-1,n,sway=.006,seed=4).place(0,(1.15/sk.leg,3.1/sk.leg),D90-.25);a=arm(a,'Right',(-.42,-.30,.95),ramp(n,.45,.95,9,10));a=arm(a,'Left',(.35,-.25,-.9),np.full(n,.7));Q,p=sk.solve(a);return Q,p,{}
TAKES={'hero_M':hero_M,'opp_M':opp_M,'hero_S':hero_S,'opp_S':opp_S,'hero_L':hero_L,'mate_W':mate_W,'mate_K':mate_K,'passer':passer,'hero_P':hero_P,'coach_P':coach_P}
def solve(name,sk,SDIR):
    a=(json.load(open(SDIR+'cache/hero_S.json'))['touch'],) if name=='opp_S' else ();Q,p,ev=TAKES[name](sk,*a);json.dump(ev,open(SDIR+f'cache/{name}.json','w'));np.savez(SDIR+f'cache/{name}_sk.npz',head_q=Q['Head'].as_quat(),**p);return Q,p
if __name__=='__main__':
    S=__import__('os').environ.get('TESTH_WORK','/tmp/test-h/');mode=sys.argv[1];names=sys.argv[2:]
    from bake import *
    from cast import make
    for nm in names:
        reset();P=make(nm.split('_')[0]);sk=Skel(rest_of(P['rig']));Q,p=solve(nm,sk,S);n=len(p['Hips']);print(nm,'frames',n,json.load(open(S+f'cache/{nm}.json')) if nm!='hero_S' else json.load(open(S+'cache/hero_S.json'))['touch'],flush=True)
        if mode=='bake':B,W=sk.basis(Q,p);run(P,B,45,nm)
