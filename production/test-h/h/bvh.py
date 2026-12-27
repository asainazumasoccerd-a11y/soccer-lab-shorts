# CMU実測モーション(BVH)の読み込みと順運動学。単位はm、Zが上、+Yが前
import numpy as np,functools
R=__import__('os').environ.get('TESTH_BVH','/tmp/cmu-mocap/data/')
@functools.lru_cache(None)
def load(n):
    L=open(f'{R}{int(n.split("_")[0]):03d}/{n}.bvh').read().split('\n');nm=[];par=[];off=[];ch=[];st=[];i=0
    while 'MOTION' not in L[i]:
        w=L[i].split()
        if w and w[0] in('ROOT','JOINT','End'):
            nm.append(w[1] if w[0]!='End' else nm[st[-1]]+'_end');par.append(st[-1] if st else -1);st.append(len(nm)-1);ch.append([])
        elif w and w[0]=='OFFSET':off.append([float(x) for x in w[1:]])
        elif w and w[0]=='CHANNELS':ch[-1]=w[2:]
        elif w and w[0]=='}':st.pop()
        i+=1
    nf=int(L[i+1].split()[1]);D=np.array([[float(x) for x in l.split()] for l in L[i+3:i+3+nf]])
    return nm,par,np.array(off),ch,D[1:] # 先頭はTポーズ
def rx(a,ax):
    c,s=np.cos(a),np.sin(a);o,z=np.ones_like(a),np.zeros_like(a)
    m={'X':[[o,z,z],[z,c,-s],[z,s,c]],'Y':[[c,z,s],[z,o,z],[-s,z,c]],'Z':[[c,-s,z],[s,c,z],[z,z,o]]}[ax]
    return np.moveaxis(np.array(m),-1,0)
C=np.array([[1,0,0],[0,0,-1],[0,1,0.]]) # Y上 → Z上（前 +Z → -Y）
def fk(n,sc=.056444):
    nm,par,off,ch,D=load(n);k=0;G=[];P=[];LR={}
    for j in range(len(nm)):
        T=np.tile(off[j],(len(D),1));M=np.tile(np.eye(3),(len(D),1,1))
        for c in ch[j]:
            v=D[:,k];k+=1
            if 'pos' in c:T[:,'XYZ'.index(c[0])]=v if par[j]<0 else T[:,'XYZ'.index(c[0])]
            else:M=M@rx(np.radians(v),c[0])
        if par[j]<0:G.append(M);P.append(T)
        else:G.append(G[par[j]]@M);P.append(P[par[j]]+np.einsum('nij,nj->ni',G[par[j]],T))
    G=np.array(G);P=np.array(P)
    return nm,par,np.einsum('ab,jnb->jna',C,P)*sc,np.einsum('ab,jnbc,dc->jnad',C,G,C)
