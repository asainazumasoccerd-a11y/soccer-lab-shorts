# カット割り。各ショット：フレーム数(30fps)、演技時間への対応、カメラ、出演者
import numpy as np,json
S=__import__('os').environ.get('TESTH_WORK','/tmp/test-h/');C=S+'cache/'
J=lambda n:json.load(open(C+n+'.json'))
sm=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
mix=lambda a,b,u:np.array(a,float)*(1-u)+np.array(b,float)*u
_c={}
def sk(n,j,t):
    if n not in _c:z=np.load(C+n+'_sk.npz');_c[n]={k:z[k] for k in z.files}
    a=_c[n][j];x=np.clip(t*60,0,len(a)-1.001);i=int(x);return a[i]*(1-x+i)+a[i+1]*(x-i)
_b={}
def ball(k,t):
    if not _b:_b.update({q:v for q,v in np.load(C+'ball.npz').items()})
    a=_b[k];x=np.clip(t*60,0,len(a)-1.001);i=int(x);p=a[i,:3]*(1-x+i)+a[i+1,:3]*(x-i);q=a[i,3:]*(1-x+i)+a[i+1,3:]*(x-i)*(1 if (a[i,3:]*a[i+1,3:]).sum()>0 else -1);return p,q/np.linalg.norm(q)
def shake(t,seed,a=.004):
    f=[.7,1.3,2.1,3.7];return a*np.array([sum(np.sin(2*np.pi*k*t+seed*3.1+i*1.7+c*2.3)/(1+i) for i,k in enumerate(f)) for c in range(3)])
def lin(a,b,n):return lambda f:a+(b-a)*f/n
def ramp(keys):
    k=np.array(keys,float);return lambda f:float(np.interp(f,k[:,0],k[:,1]))
def build(D):
    """D=各ショットの長さ(フレーム)。声の長さから決まる"""
    M,SE,P,K=J('hero_M'),J('hero_S'),J('hero_P'),json.load(open(C+'kick.json'));tr,pk,T=M['trap'],M['poke'],SE['touch'];tp=P['trap'];hd=lambda n,t:sk(n,'Head',t)+[0,0,.09]
    s={}
    def add(k,tm,cam,cast,b=None,**a):s[k]=dict(n=D[k],time=tm(D[k]),cam=cam,cast=cast,ball=b,**a)
    mc=[('hero','hero_M'),('opp','opp_M')];sc=[('hero','hero_S'),('opp','opp_S'),('mate','mate_W')]
    # A 冒頭と O 最後：同じ場所、時間も位置もつながる（ループ）
    p0,p1=np.array([.80,1.02,1.36]),np.array([.70,.88,1.33])
    def cA(u,t,v):p=mix(p0,p1,sm(u*.9));return dict(p=p+shake(v,1),q=hd('hero_L',t)*[.6,.6,1]+[.0,-.0,-.03]+shake(v,2,.002),lens=62,focus=hd('hero_L',t)+[.05,.06,0],f=1.6)
    def cO(u,t,v):p=mix([.98,1.22,1.38],p0,sm(u));k=1-u;return dict(p=p+shake(v*0-(1-u)*D['O']/30,1),q=hd('hero_L',t)*[.6,.6,1]+[0,0,-.03]+shake(-(1-u)*D['O']/30,2,.002),lens=62,focus=hd('hero_L',t)+[.05,.06,0],f=1.6)
    add('A',lambda n:lin(4.40,4.40+n/30*.74,n),cA,[('hero','hero_L')]);add('O',lambda n:lin(4.40-n/30*.74,4.40,n),cO,[('hero','hero_L')])
    # B 見なかった時：ゆっくり寄る。後ろから相手
    add('B',lambda n:lin(.75,.75+n/30,n),lambda u,t,v:dict(p=mix([-1.15,-5.0,.42],[-.85,-4.3,.5],u)+shake(v,3),q=mix(sk('hero_M','Hips',t),[0,0,.7],.35)*[1,1,0]+[.12,0,.78],lens=46,focus=sk('hero_M','Spine1',t),f=2.0),mc,'M')
    # C 選手の目線（ボールだけ）
    def cC(u,t,v):h=hd('hero_M',t)+[0,-.10,.03];b,_=ball('M',t);return dict(p=h+shake(v,4,.006),q=mix([0,-9,.2],b,.55+.35*u)+shake(v,5,.012),lens=32,focus=b,f=2.8)
    add('C',lambda n:lin(tr-n/30*.78-.05,tr-.05,n),cC,[('hero','hero_M')],'M',dark=.012,sky=.10,spot=dict(at='ball',ang=15,e=900),pov='hero')
    # D 足元のスロー：止めた瞬間に後ろから足が出る
    add('D',lambda n:ramp([(0,tr-.22),(n*.22,tr+.03),(n*.42,pk-.22),(n*.80,pk+.08),(n,pk+.26)]),lambda u,t,v:dict(p=mix([-1.02,-1.42,.13],[-.90,-1.36,.12],u)+shake(v,6,.003),q=mix([.02,-.42,.20],[.03,-.50,.19],sm(u*1.3)),lens=50,focus=mix([-.09,-.42,.12],ball('M',t)[0],.6),f=2.4),mc,'M')
    # E 取られて、首が後から動く
    add('E',lambda n:lin(pk+.10,pk+.10+n/30*.95,n),lambda u,t,v:dict(p=mix([-1.7,-2.55,1.02],[-1.55,-2.3,1.05],u)+shake(v,7,.006),q=hd('hero_M',t)*[.8,.8,1]+[.12,0,-.26],lens=52,focus=hd('hero_M',t),f=2.0),mc,'M')
    # F 巻き戻し → 同じ場面
    add('F',lambda n:lambda f:pk+.55-(pk-.2)*sm(f/n)**1.0,lambda u,t,v:dict(p=mix([-3.0,-4.6,2.5],[-2.5,-5.2,1.9],u),q=mix(sk('hero_M','Hips',t),[.2,1.,.8],.4),lens=36,focus=sk('hero_M','Hips',t),f=2.8),mc,'M')
    add('F2',lambda n:lin(T-1.55,T-1.55+n/30*.72,n),lambda u,t,v:dict(p=mix([-.62,-1.75,1.16],[-.55,-2.0,1.12],u)+shake(v,8,.006),q=hd('hero_S',t)*[1,1,1]+[.13,0,-.16],lens=58,focus=hd('hero_S',t),f=2.0),sc,'S')
    # G 選手の目線（後ろを見る）：左後ろの相手 → 右後ろの味方
    def cG(u,t,v):
        h=hd('hero_S',t)+[0,0,.03];o=sk('opp_S','Spine1',t)-h;m=sk('mate_W','Spine1',1+v)-h;az=lambda d:np.arctan2(d[1],d[0]);a0=-np.pi/2;a1=az(o);a2=az(m)-2*np.pi if az(m)>0 else az(m);k=[(0,a0),(.05,a0),(.20,a1),(.50,a1),(.72,a2),(1,a2)];x=0
        for (ua,aa),(ub,bb) in zip(k,k[1:]):
            if ua<=u<=ub:x=aa+(bb-aa)*sm((u-ua)/(ub-ua))
        near=np.interp(u,[0,.2,.5,.72,1],[6,np.linalg.norm(o),np.linalg.norm(o),np.linalg.norm(m),np.linalg.norm(m)]);d=np.array([np.cos(x),np.sin(x),0]);q=h+d*near;q[2]=np.interp(u,[0,.2,.5,.72,1],[.3,.92,.92,.95,.95]);return dict(p=h+d*.09+shake(v,9,.006),q=q+shake(v,10,.01),lens=np.interp(u,[0,.2,.5,.72,1],[26,28,28,58,64]),focus=q,f=2.4)
    add('G',lambda n:lin(T-1.15,T-1.15+n/30*.26,n),cG,sc,'S',dark=.012,sky=.13,spot=dict(at='look',ang=33,e=700),pov='hero',realtime=['mate'])
    # H 真上：位置関係と行き先
    add('H',lambda n:lin(T-.55,T-.55+n/30*.12,n),lambda u,t,v:dict(p=[-2.95+.15*u,2.4,18.0-.7*u],q=[-2.95+.15*u,2.41,0],lens=36,focus=[-2,2,.5],f=5.6,top=True),sc,'S',dark=.85,sky=.8,marks=True)
    # I 半身で受けて入れ替わる
    add('I',lambda n:ramp([(0,T-.50),(n*.32,T-.10),(n*.72,T+.32),(n,T+.92)]),lambda u,t,v:dict(p=mix([-2.35,-2.75,.50],[-3.05,-2.35,.62],sm(u))+shake(v,11,.005),q=mix(sk('hero_S','Hips',t),[0,-.1,.6],.25)+[.05,0,-.04],lens=44,focus=sk('hero_S','Hips',t),f=2.2),sc[:2],'S')
    # J 顔を上げて運ぶ
    def cJ(u,t,v):h=sk('hero_S','Hips',t);d=np.array([-.72,.69,0]);n=np.array([.69,.72,0]);return dict(p=h*[1,1,0]+d*(3.5-.4*u)-n*(.9-.5*u)+[0,0,.62]+shake(v,12,.012),q=h*[1,1,0]+[0,0,.74]+shake(v,13,.008),lens=50,focus=h+[0,0,.3],f=2.0)
    add('J',lambda n:lin(T+1.02,T+1.02+n/30*.98,n),cJ,sc[:2],'S')
    # K シュート：ゴールの後ろから
    k,h=K['kick'],K['hit'];add('K',lambda n:ramp([(0,k-.62),(n*.30,k),(n*.52,h),(n*.62,h+.10),(n,h+.62)]),lambda u,t,v:dict(p=mix([.10,22.7,.72],[.22,22.3,.78],u)+shake(v,14,.005),q=mix([-.95,8.6,.85],[.42,18.8,1.15],sm((u-.29)/.22)),lens=float(mix([88],[40],sm((u-.30)/.20))[0]),focus=mix(sk('mate_K','Spine1',t),[.9,18.9,1.25],sm((u-.30)/.22)),f=2.2),[('mate','mate_K')],'K',net=h)
    pc=[('hero','hero_P'),('coach','coach_P')]
    add('L',lambda n:lin(.30,.30+n/30*.72,n),lambda u,t,v:dict(p=mix([1.15,-3.75,.98],[1.02,-3.45,1.0],u)+shake(v,15,.004),q=[.50,.8,.98],lens=44,focus=mix(hd('hero_P',t),sk('coach_P','Head',t),sm((u-.12)/.3)),f=2.2),pc,cones=True)
    add('N1',lambda n:lin(1.42,1.42+n/30*.5,n),lambda u,t,v:dict(p=mix([1.18,.55,1.27],[1.10,.50,1.27],u)+shake(v,16),q=hd('hero_P',t)+[-.02,.06,-.02],lens=68,focus=hd('hero_P',t)+[.07,0,0],f=2.0),pc,cones=True)
    add('N',lambda n:lin(tp-n/30*.92+.62,tp+.62,n),lambda u,t,v:dict(p=mix([-1.75,-2.75,.34],[-1.55,-2.45,.40],u)+shake(v,17,.005),q=[.13,.05,.66],lens=36,focus=mix(sk('hero_P','Hips',t),ball('P',t)[0],.35),f=2.4),pc,'P',cones=True)
    return s
ORDER=['A','B','C','D','E','F','F2','G','H','I','J','K','L','N1','N','O']
