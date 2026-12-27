# 実測モーションを選手の骨格へ移し、つなぎ・首振り・足のIK・ボール軌道を作る（60fps、Zが上）
import numpy as np
from scipy.spatial.transform import Rotation as R,Slerp
from bvh import fk,load,C
FPS=60;SC=.056444
J=['Hips','LHipJoint','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RHipJoint','RightUpLeg','RightLeg','RightFoot','RightToeBase','LowerBack','Spine','Spine1','Neck','Neck1','Head','LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand']
IX={n:i for i,n in enumerate(J)}
MIR=[IX[n.replace('Left','@').replace('Right','Left').replace('@','Right') if 'Left' in n or 'Right' in n else {'LHipJoint':'RHipJoint','RHipJoint':'LHipJoint'}.get(n,n)] for n in J]
ax=lambda c,a:R.from_rotvec(np.asarray(a)[...,None]*np.eye(3)['xyz'.index(c)])
rz=lambda a:ax('z',a)
class Mo:
    """q[フレーム,骨]=Tポーズからの全体回転, p=腰の位置(脚長1で正規化)"""
    def __init__(s,q,p):s.q=q;s.p=p
    def __len__(s):return len(s.p)
    def cut(s,a,b):return Mo(s.q[a:b],s.p[a:b])
    def yaw(s,i):
        f=R.from_quat(s.q[i,0]).apply([0,-1,0]);return np.arctan2(f[1],f[0])
    def turn(s,a,c=None):
        c=np.zeros(3) if c is None else c;r=rz(a);return Mo((r*R.from_quat(s.q.reshape(-1,4))).as_quat().reshape(s.q.shape),r.apply(s.p-c)+c)
    def move(s,d):return Mo(s.q,s.p+np.array([*d,0]))
    def place(s,i,xy,yaw):
        m=s.turn(yaw-s.yaw(i));return m.move(np.array(xy)-m.p[i,:2])
    def mirror(s):
        q=s.q[:,MIR]*np.array([1,-1,-1,1]);return Mo(q,s.p*[-1,1,1])  # x反転
    def rate(s,k):
        # 時間を k 倍の速さに
        n=len(s);t=np.arange(0,n-1,k);return s.at(t)
    def at(s,t):
        n=len(s);t=np.clip(t,0,n-1);i=np.minimum(t.astype(int),n-2);u=(t-i)[:,None];a,b=s.q[i],s.q[i+1];b=np.where((a*b).sum(-1,keepdims=True)<0,-b,b);q=a*(1-u[:,None])+b*u[:,None];return Mo(q/np.linalg.norm(q,axis=-1,keepdims=True),s.p[i]*(1-u)+s.p[i+1]*u)
def clip(n,t0=0,t1=None):
    nm,par,P,G=fk(n,SC);D=np.array([G[nm.index(j)] for j in J]).transpose(1,0,2,3);o=np.array(load(n)[2]);leg=(np.linalg.norm(o[nm.index('LeftLeg')])+np.linalg.norm(o[nm.index('LeftFoot')]))*SC
    a=int(t0*120);b=int(t1*120) if t1 else D.shape[0];D=D[a:b:2];p=P[0][a:b:2]/leg
    return Mo(R.from_matrix(D.reshape(-1,3,3)).as_quat().reshape(len(D),len(J),4),p.copy())
def sl(a,b,u):
    b=np.where((a*b).sum(-1,keepdims=True)<0,-b,b);q=a*(1-u)+b*u;return q/np.linalg.norm(q,axis=-1,keepdims=True)
sm=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
def join(a,b,n,align=True,yaw=None):
    # a の最後 n フレームと b の最初 n フレームを重ねる。b の位置と向きを a に合わせる
    if align:
        k=len(a)-n;y=a.yaw(k) if yaw is None else yaw;b=b.place(0,a.p[k,:2],y)
    u=sm(np.arange(n)/(n-1));q=sl(a.q[-n:],b.q[:n],u[:,None,None]);p=a.p[-n:]*(1-u[:,None])+b.p[:n]*u[:,None]
    return Mo(np.concatenate([a.q[:-n],q,b.q[n:]]),np.concatenate([a.p[:-n],p,b.p[n:]]))
def bend(m,a,b,ang):
    # a〜b フレームの間に進行方向を ang(rad) だけ余分に曲げる（向きと軌道の両方）
    n=len(m);y=ang*sm((np.arange(n)-a)/(b-a));q=(rz(y).as_matrix());d=np.diff(m.p,axis=0);d=np.einsum('nij,nj->ni',q[1:],d);p=np.concatenate([m.p[:1],m.p[0]+np.cumsum(d,0)]);r=rz(y);Q=np.stack([(r*R.from_quat(m.q[:,j])).as_quat() for j in range(m.q.shape[1])],1);return Mo(Q,p)
def hold(m,i,n,sway=.004,seed=0):
    # i フレームの姿勢で止まる。完全には止めず、呼吸と重心のゆれを入れる
    t=np.arange(n)/FPS;q=np.repeat(m.q[i][None],n,0);p=np.repeat(m.p[i][None],n,0);p[:,0]+=sway*np.sin(t*2.1+seed)*2;p[:,2]-=sway*(.5-.5*np.cos(t*3.4+seed));x=Mo(q,p)
    x.q=x.q.copy()
    for j,a in(('Spine1',.02),('Neck1',.012),('LeftArm',.03),('RightArm',.03)):x.q[:,IX[j]]=(ax('x',a*np.sin(t*3.4+seed+len(j)))*R.from_quat(x.q[:,IX[j]])).as_quat()
    return x
def layer(m,keys,joints):
    # keys=[(秒,yaw度,pitch度)] を滑らかにつなぎ、骨ごとの重みで回転を足す（体の向きの座標で）
    t=np.arange(len(m))/FPS;k=np.array(keys,float);i=np.clip(np.searchsorted(k[:,0],t,side='right')-1,0,len(k)-2);u=sm((t-k[i,0])/(k[i+1,0]-k[i,0]));v=k[i]*(1-u[:,None])+k[i+1]*u[:,None];q=m.q.copy()
    yb=np.array([m.yaw(f) for f in range(len(m))])
    for j,w in joints.items():
        r=rz(yb)*R.from_euler('zy',np.radians(np.stack([v[:,1]*w,v[:,2]*w],1)))*rz(-yb);q[:,IX[j]]=(r*R.from_quat(q[:,IX[j]])).as_quat()
    return Mo(q,m.p)
LOOK={'Spine':.12,'Spine1':.26,'LeftShoulder':.26,'RightShoulder':.26,'LeftArm':.22,'RightArm':.22,'LeftForeArm':.2,'RightForeArm':.2,'LeftHand':.2,'RightHand':.2,'Neck':.5,'Neck1':.75,'Head':1.}
class Skel:
    """Blenderの骨格から取り出した静止姿勢。T→A の差を吸収して回転を移す"""
    def __init__(s,rest):
        s.r=rest;s.head={n:np.array(rest[n]['head']) for n in J};s.M={n:np.array(rest[n]['m']) for n in J}
        s.leg=np.linalg.norm(s.head['LeftLeg']-s.head['LeftUpLeg'])+np.linalg.norm(s.head['LeftFoot']-s.head['LeftLeg']);s.par={n:rest[n]['parent'] for n in J}
        nm,par,off,*_=load('10_01');s.A={}
        kid={'LeftUpLeg':'LeftLeg','LeftLeg':'LeftFoot','RightUpLeg':'RightLeg','RightLeg':'RightFoot','LeftArm':'LeftForeArm','LeftForeArm':'LeftHand','RightArm':'RightForeArm','RightForeArm':'RightHand','LeftShoulder':'LeftArm','RightShoulder':'RightArm'}
        for n in J:
            if n in kid:
                a=s.head[kid[n]]-s.head[n];b=C@np.array(off[nm.index(kid[n])]);a/=np.linalg.norm(a);b/=np.linalg.norm(b);s.A[n]=R.align_vectors(b[None],a[None])[0] if 'Shoulder' not in n else R.identity()
            else:s.A[n]=R.identity()
        s.A['LeftHand']=s.A['LeftForeArm'];s.A['RightHand']=s.A['RightForeArm']
        s.hip0=s.head['Hips'][2]
    def solve(s,m,scale=None,ground=True):
        """各フレームの骨の全体行列。足が地面に付くよう高さを合わせる"""
        n=len(m);Q={j:R.from_quat(m.q[:,IX[j]])*s.A[j] for j in J};pos={}
        p=m.p*s.leg;pos['Hips']=p.copy()
        for j in J[1:]:pos[j]=pos[s.par[j]]+Q[s.par[j]].apply(s.head[j]-s.head[s.par[j]])
        if ground:
            low=np.min([np.minimum(pos[f][:,2]-s.head[f][2],pos[t][:,2]-s.head[t][2]) for f,t in(('LeftFoot','LeftToeBase'),('RightFoot','RightToeBase'))],0)
            from scipy.ndimage import gaussian_filter1d as g,minimum_filter1d as mf
            d=g(mf(low,25),7);d=np.minimum(d,low+.012)
            for j in pos:pos[j][:,2]-=d
        return Q,pos
    def ik(s,Q,pos,side,target,w,footdir=None):
        """足首を target へ寄せる2骨IK（w=効き具合）"""
        U,K,F,T=side+'UpLeg',side+'Leg',side+'Foot',side+'ToeBase';h=pos[U];k0=pos[K];f0=pos[F];f=f0*(1-w[:,None])+target*w[:,None]
        a=np.linalg.norm(s.head[K]-s.head[U]);b=np.linalg.norm(s.head[F]-s.head[K]);d=f-h;L=np.linalg.norm(d,axis=1);L2=np.minimum(L,(a+b)*.999);d/=L[:,None];f=h+d*L2[:,None]
        pole=k0-h;pole-=(pole*d).sum(1)[:,None]*d;pole/=np.linalg.norm(pole,axis=1)[:,None]+1e-9;c=(a*a+L2**2-b*b)/(2*a*L2);k=h+d*(a*c)[:,None]+pole*(a*np.sqrt(np.maximum(0,1-c*c)))[:,None]
        def al(u,v):
            u=u/np.linalg.norm(u,axis=1)[:,None];v=v/np.linalg.norm(v,axis=1)[:,None];x=np.cross(u,v);q=np.concatenate([x,1+(u*v).sum(1)[:,None]],1);return R.from_quat(q)
        Q[U]=al(k0-h,k-h)*Q[U];Q[K]=al(f0-k0,f-k)*Q[K];pos[K]=k;dt=pos[T]-pos[F];pos[F]=f
        if footdir is not None:
            Q[F]=R.from_rotvec(footdir*w[:,None])*Q[F];dt=R.from_rotvec(footdir*w[:,None]).apply(dt);Q[T]=R.from_rotvec(footdir*w[:,None])*Q[T]
        pos[T]=f+dt
    def basis(s,Q,pos):
        """Blender の pose_bone.matrix_basis（親基準）へ変換"""
        n=len(pos['Hips']);W={};out={}
        for j in J:
            M=np.tile(np.eye(4),(n,1,1));M[:,:3,:3]=Q[j].as_matrix()@s.M[j][:3,:3];M[:,:3,3]=pos[j];W[j]=M
            if s.par[j] is None:out[j]=np.linalg.inv(s.M[j])@M
            else:out[j]=np.linalg.inv(np.linalg.inv(s.M[s.par[j]])@s.M[j])@np.linalg.inv(W[s.par[j]])@M
        return out,W
def rest_of(rig):
    return {b.name:dict(head=list(b.head_local),m=[list(r) for r in b.matrix_local],parent=b.parent.name if b.parent and b.parent.name in J else None) for b in rig.data.bones if b.name in J}

def wide(m,deg):
    """腕を胴から少し離す（袖の布が脇に挟まるのを防ぐ）"""
    q=m.q.copy();yb=np.array([m.yaw(f) for f in range(len(m))]);ax_=np.stack([np.cos(yb),np.sin(yb),0*yb],1)
    for s,g in(('Left',1),('Right',-1)):
        r=R.from_rotvec(ax_*np.radians(deg)*g)
        for j in('Arm','ForeArm','Hand'):q[:,IX[s+j]]=(r*R.from_quat(q[:,IX[s+j]])).as_quat()
    return Mo(q,m.p)
