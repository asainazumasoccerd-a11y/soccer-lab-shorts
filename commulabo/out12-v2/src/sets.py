"""4つのセット：会議室・雪原・寝室・掲示板と本"""
from lib import *
W=lambda: M('oak',lambda:wood('oak','#c98f55','#9a6234'))
WD=lambda: M('walnut',lambda:wood('walnut','#8a5a38','#5d3820'))
paper=lambda: M('paper',lambda:mat('paper','#f8f1e2',.85,noise=.05,scale=20,bump=.12,bscale=140))
felt=lambda n,c:M('f_'+n,lambda:mat('f_'+n,c,.95,noise=.18,scale=10,bump=.5,bscale=90,sheen=.5))
ink=lambda: M('ink',lambda:mat('ink','#3a2620',.9))
CREAM='#fff6e4'
def facing(loc,to): d=V(to)-V(loc); return math.atan2(d.x,-d.y)
def grid(name,xs,ys,zf,m,parent=None):
    X,Y=np.meshgrid(xs,ys); P=np.stack([X.ravel(),Y.ravel(),zf(X,Y).ravel()],1); a,b=len(xs),len(ys)
    return meshobj(name,P,[(j*a+i,j*a+i+1,(j+1)*a+i+1,(j+1)*a+i) for j in range(b-1) for i in range(a-1)],m,parent)
def vnoise(X,Y,s,seed=0,oct=3):
    """なめらかな乱数（正弦の重ね合わせ）"""
    r=np.random.default_rng(seed); z=0; am=1
    for o in range(oct):
        for _ in range(4): a=r.uniform(0,6.28); z=z+am*np.sin((X*math.cos(a)+Y*math.sin(a))*s+r.uniform(0,6.28))/4
        s*=2.05; am*=.5
    return z
WORDS={'ki':('ここが気になる','#ef6f5e'),'demo':('でも…','#8f7be0'),'jitsu':('じつは','#7fbf4d'),'chigau':('ちがうかも','#5a93e0'),'ii':('いいと思う','#3fb99a'),'ken':('あの件は？','#f08bb0'),'eto':('えっと','#f2a93b')}
def word(key,name=None,h=.62,fuzz=True):
    """ことばのクッション（ふきだし型のフェルト）"""
    t,c=WORDS[key]; n=name or 'w_'+key; g=empty(n); w=.40*len(t)+.42; d,f=sphere_dirs(80,40)
    A=np.abs(d); r=1/((A[:,0]**4.5+A[:,2]**4.5)**(2.2/4.5)+A[:,1]**2.2)**(1/2.2); q=d*r[:,None]*np.array([w/2,.21,h/2])
    # しっぽ
    k=np.exp(-((q[:,0]-w*.24)/.11)**2)*(q[:,2]<-h*.2); q[:,2]-=k*.20; q[:,0]+=k*.09
    fm=felt('word_'+key,c); meshobj(n+'_m',q,f,fm,g)
    if fuzz: fur(n+'_f',q,f,M('hw_'+key,lambda:hairmat('hw_'+key,c)),9000,.055,g,rad=.0026,comb=(0,0,0),seed=len(t),mask=lambda p:(np.where((p[:,1]<-.08)&(np.abs(p[:,0])<w/2-.12)&(np.abs(p[:,2])<h/2-.1),.12,1.),np.ones(len(p))))
    text(n+'_t',t,.37,M('wtext',lambda:mat('wtext',CREAM,.9,bump=.2,sheen=.3)),g,(0,-.225,-.0),(pi/2,0,0),extrude=.02,bevel=.012,w=900); g['w']=w; return g
def bookmark(name='shiori',glow=0):
    """ことばのしおり。幅1.0×高さ2.1。正面は -y"""
    g=empty(name); mt=M('mint',lambda:mat('mint','#5cc7a6',.9,noise=.1,bump=.3,bscale=120)); p=M('paper_s',lambda:mat('paper_s','#fff4dc',.8,bump=.12,bscale=120,noise=.04,scale=18,emit=0))
    box(name+'_p',(1.0,.035,2.1),p,(0,0,0),.017,g); box(name+'_h',(1.002,.04,.30),mt,(0,-.001,.70),.012,g); box(name+'_b',(1.002,.04,.07),mt,(0,-.001,-.93),.01,g)
    text(name+'_ht','ことばのしおり',.115,p,g,(0,-.024,.70),(pi/2,0,0),.003,.001,900)
    text(name+'_t','少し、\n考えたい\nです。',.225,ink(),g,(0,-.02,.07),(pi/2,0,0),.004,.001,900,line=1.12)
    # 羊毛のモゴの刺しゅう
    y=felt('mogo_ap','#f2b632'); o=ball(name+'_a',(.15,.03,.115),y,g,(0,-.02,-.72)); 
    for sg in(-1,1): ball(f'{name}_ae{sg}',(.018,.012,.022),ink(),g,(sg*.055,-.052,-.70),12,8)
    for i in(-1,0,1): ball(f'{name}_ad{i}',(.018,.014,.018),felt('dot_ap','#e8852a'),g,(i*.055,-.025,-.57+.0*(i==0)),12,8)
    ring=[(.055*math.cos(a),-.02,.94+.055*math.sin(a)) for a in np.linspace(0,2*pi,25)]; tube(name+'_r',ring,.014,M('brass',lambda:mat('brass','#c9963c',.25,metal=1)),g,8)
    rb=[(.0+.10*math.sin(u*5.5)*u,-.02-.05*u,.95+u*.62) for u in np.linspace(0,1,22)]; tube(name+'_rb',rb,.026,felt('ribbon','#e2574c'),g,8)
    return g
def mug(n,c,loc):
    m=M('cer_'+c,lambda:mat('cer_'+c,c,.25,coat=.5)); g=lathe(n,[(.001,0),(.14,0),(.165,.03),(.17,.30),(.155,.31),(.145,.29),(.14,.20),(.001,.20)],m,loc,40)
    tube(n+'h',[(.16,0,.24),(.25,0,.23),(.27,0,.15),(.22,0,.08),(.15,0,.07)],.022,m,g,8); ball(n+'c',(.142,.142,.01),M('coffee',lambda:mat('coffee','#3c2114',.15)),g,(0,0,.24),24,8); return g
def plant(n,loc,s=1.):
    g=empty(n); g.location=loc; g.scale=(s,)*3; lathe(n+'p',[(.001,0),(.26,0),(.34,.5),(.36,.52),(.31,.52),(.29,.44),(.001,.44)],M('terra',lambda:mat('terra','#c8714a',.8,noise=.2,bump=.2)),(0,0,0),40,g)
    lm=M('leafy',lambda:mat('leafy','#4f9a56',.55,noise=.35,scale=4,bump=.2,sheen=.2)); r=np.random.default_rng(int(abs(loc[0]*7+loc[1]*3))+3)
    for i in range(13):
        a=i*2.4; el=r.uniform(.5,1.25); L=r.uniform(.6,1.0); d,f=sphere_dirs(16,14); t=(d[:,2]+1)/2; q=np.stack([d[:,0]*.13*np.sin(pi*np.clip(t,.03,1)**.8+.05),d[:,1]*.02+.25*(t**2)*L,t*L],1); o=meshobj(f'{n}l{i}',q,f,lm,g); o.location=(0,0,.42); o.rotation_euler=(-(pi/2-el)*.9,0,a)

class Room:
    SEAT=.42
    def __init__(s,who=('mogo','piko','kaku','powa'),dens=None):
        world('#dfeaff',.55); wall=M('wall',lambda:mat('wall','#efe2c9',.9,bump=.15,bscale=40)); wn=M('wains',lambda:mat('wains','#8fb8a4',.7,noise=.08,scale=5,bump=.1)); fl=M('floor',lambda:wood('floor','#b98352','#8f5d35',.6,.42,.2,'y'))
        for i in range(16): box(f'pl{i}',(.78,14,.1),fl,(-6+i*.8,-.5,-.05),.012)
        box('under',(13,15,.1),ink(),(0,-.5,-.16),0)
        def wallx(n,y,face):   # 奥と手前の壁
            box(n,(12,.2,9.6),wall,(0,y,4.8),0); box(n+'w',(12,.12,1.35),wn,(0,y-face*.12,.67),.02); box(n+'r',(12,.2,.10),W(),(0,y-face*.14,1.38),.03)
        wallx('back',5.2,1); wallx('front',-7,-1); box('right',(.2,13,9.6),wall,(5,-1,4.8),0)
        # 左の壁に大きな窓：朝の光が机に落ちる
        for n,sz,lo in [('l1',(.2,13,1.2),(-5,-1,.6)),('l2',(.2,13,4.6),(-5,-1,7.3)),('l3',(.2,2.2,4),(-5,4.4,3)),('l4',(.2,3.4,4),(-5,-5.8,3))]: box(n,sz,wall,lo,0)
        for y in(-4.1,-1.9,.6,3.3): box(f'mu{y}',(.14,.14,3.8),W(),(-4.95,y,3.1),.02)
        for z in(1.2,2.9,5.0): box(f'mz{z}',(.14,7.5,.12),W(),(-4.95,-.4,z),.02)
        s.sun=sun('sun',(1,.30,-.62),8.5,'#ffdcae',1.0); s.fill=area('fill',(-4.3,-.4,3.2),(0,0,1.2),4,190,'#d8e6ff',size_y=3.4); s.top=area('top',(0,-.5,6.2),(0,-.2,0),5,230,'#fff1dc')
        # ホワイトボード：フェルトの切り貼りグラフ
        g=empty('wb'); g.location=(0,5.02,3.35); box('wbf',(3.7,.10,2.15),W(),(0,0,0),.04,g); box('wbp',(3.45,.05,1.92),M('wbm',lambda:mat('wbm','#fbfaf5',.3)),(0,-.05,0),.02,g)
        text('wbt','つぎの企画',.30,ink(),g,(-.72,-.085,.62),(pi/2,0,0),.006,.002,900)
        for i,(h,c) in enumerate([(.35,'#5a93e0'),(.55,'#3fb99a'),(.8,'#f2a93b')]): box(f'bar{i}',(.30,.05,h),felt(f'bar{i}',c),(-1.2+i*.45,-.10,-.72+h/2),.02,g)
        tube('yarn',[(-1.35,-.13,-.35),(-.9,-.13,-.15),(-.55,-.13,-.22),(-.1,-.13,.22),(.12,-.13,.32)],.024,felt('yarn','#e2574c'),g,8)
        for i in range(3): box(f'ln{i}',(1.0-.2*(i==2),.03,.06),felt('ln','#b9b2a6'),(.95-.1*(i==2),-.09,.05-i*.25),.012,g)
        # 棚・時計・植物
        for z in(2.3,3.5): box(f'sh{z}',(3.6,.5,.09),W(),(.4,-6.65,z),.02)
        r=np.random.default_rng(4); x=-1.2
        cs=['#e2574c','#5a93e0','#3fb99a','#f2a93b','#8f7be0','#efe3cb']
        for z in(2.35,3.55):
            x=-1.25
            while x<1.9:
                w=r.uniform(.10,.2); h=r.uniform(.55,.85)
                if r.random()<.82: box(f'bk{x:.2f}{z}',(w,.36,h),(lambda q:felt('bk'+q,q))(cs[r.integers(6)]),(x,-6.65,z+h/2),.015,rot=(0,r.uniform(-.05,.05),0))
                x+=w+.02
        lathe('clock',[(.001,0),(.5,0),(.52,.05),(.46,.09),(.44,.05),(.001,.05)],M('clk',lambda:mat('clk',CREAM,.5)),(-2.9,-6.85,3.9),48).rotation_euler=(-pi/2,0,0)
        for a,L in((.6,.3),(2.3,.4)): tube(f'hand{a}',[(-2.9,-6.77,3.9),(-2.9-math.sin(a)*L,-6.77,3.9+math.cos(a)*L)],.02,ink())
        plant('pt1',(3.4,4.1,0),1.75); plant('pt2',(-3.6,-6.0,0),1.6); plant('pt3',(-3.4,4.2,0),1.3)
        for i,(x,y) in enumerate(((-1.0,.6),(1.0,.6))):   # ペンダントライト
            lathe(f'pd{i}',[(.05,.42),(.08,.40),(.20,.25),(.42,0),(.40,0),(.17,.24),(.03,.36)],M('shade',lambda:mat('shade','#e8a33d',.5,noise=.1)),(x,y,4.4),40); tube(f'pc{i}',[(x,y,4.8),(x,y,7)],.02,ink()); ball(f'pb{i}',(.13,)*3,M('bulb',lambda:mat('bulb','#ffd9a0',.5,emit=9)),None,(x,y,4.45),20,12)
        # 机
        d,f=sphere_dirs(80,20); A=np.abs(d); q=d*(1/((A[:,0]**3+A[:,1]**3)**(8/3)+A[:,2]**8)**(1/8))[:,None]*np.array([1.62,2.15,.07]); s.tb=empty('tableset'); s.tb.location=(0,0,-.34); o=meshobj('table',q,f,W(),s.tb); o.location=(0,.05,1.0)
        lathe('tleg',[(.75,0),(.75,.06),(.2,.16),(.16,.5),(.22,.95)],WD(),(0,0,-.34))
        ps=[(-.75,.9,.3),(.85,.75,-.35),(.1,1.6,.06),(-.62,-.7,-.2)]
        for i,(x,y,a) in enumerate(ps):
            box(f'pp{i}',(.52,.70,.012),paper(),(x,y,1.085),.003,s.tb,(0,0,a)); 
            for j in range(4): u=V((0 if j else -.08,.22-.13*j,.008)); u.rotate(Euler((0,0,a))); box(f'pl_{i}{j}',(.36 if j else .2,.03,.004),felt('ln','#b9b2a6'),V((x,y,1.087))+u,0,s.tb,(0,0,a))
        mug('mg1','#e2574c',(-1.05,.35,1.07)); mug('mg2','#5a93e0',(1.12,.15,1.07)); mug('mg3','#f4ead6',(-.5,1.75,1.07)).rotation_euler=(0,0,2.5); s.mug4=mug('mg4','#3fb99a',(.85,-1.05,1.07))
        for i in range(1,5): bpy.data.objects[f'mg{i}'].parent=s.tb
        tube('pen',[(.35,.2,1.095),(.75,.45,1.095)],.022,felt('pen','#f2a93b'),s.tb)
        s.P={'mogo':(0,-2.75,s.SEAT),'piko':(-1.56,1.45,s.SEAT),'powa':(1.56,1.45,s.SEAT),'kaku':(0,3.25,s.SEAT+.22)}; s.C={}
        for k in who:
            s.C[k]=Chara(k,(dens or {}).get(k,.8),feet=False); x,y,z=s.P[k]; lathe('stool'+k,[(.001,.36),(.5,.36),(.52,.33),(.5,.28),(.1,.26),(.09,.05),(.42,.03),(.42,0),(.001,0)],WD(),(x,y,.02))
        fm=mat('flake','#ffffff',.6,emit=.25); d,f=sphere_dirs(10,7); me=meshobj('flk',d*.022,f,fm).data; bpy.data.objects.remove(bpy.data.objects['flk']); s.fl=[coll(bpy.data.objects.new(f'fl{i}',me)) for i in range(90)]
        r=np.random.default_rng(8); s.fp=np.stack([r.uniform(-1.7,1.7,90),r.uniform(-3.4,.4,90),r.uniform(0,1,90),r.uniform(.5,1.4,90)],1); s.snow(None)
        s.lb=(s.sun.data.energy,s.fill.data.energy,s.top.data.energy)
    def snow(s,t,amt=1.,z0=1.0,z1=4.2):
        for i,o in enumerate(s.fl):
            o.hide_render=t is None or i>=amt*len(s.fl)
            if t is None: continue
            x,y,u,k=s.fp[i]; z=z1-((u*(z1-z0)+t*.55*k)%(z1-z0)); o.location=(x+.12*math.sin(t*1.3*k+i),y+.1*math.cos(t*k+i),z); o.scale=(k,)*3
    def cold(s,k):
        """0:あたたかい朝  1:凍った空気"""
        s.sun.data.energy=s.lb[0]*(1-.93*k); s.sun.data.color=[mix(a,b,k) for a,b in zip(srgb('#ffdca8')[:3],srgb('#d3e0ff')[:3])]
        s.top.data.energy=s.lb[2]*(1-.60*k); s.top.data.color=[mix(a,b,k) for a,b in zip(srgb('#fff1dc')[:3],srgb('#c4d6ff')[:3])]
        s.fill.data.energy=s.lb[1]*(1-.35*k); b=bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[1].default_value=mix(.55,.28,k); b.inputs[0].default_value=[mix(a,c,k) for a,c in zip(srgb('#dfeaff'),srgb('#bcd2ff'))]

def snowcap(ch,name='cap'):
    d,f=sphere_dirs(64,40); P=shape(ch.kind,d); th=.70*ch.top; keep=P[:,2]>th-.12+.09*np.sin(np.arctan2(P[:,1],P[:,0])*7)
    k=np.clip((P[:,2]-th)/.25,0,1); Q=P*(1+.13*np.sqrt(k)[:,None]); Q[:,2]+=.16*k+.03*np.sin(P[:,0]*7)*np.cos(P[:,1]*8)*k
    idx=np.where(keep)[0]; mp={a:i for i,a in enumerate(idx)}; fs=[tuple(mp[i] for i in q) for q in f if all(i in mp for i in q)]
    o=meshobj(name,Q[idx],fs,snowmat(),ch.body); o.modifiers.new('s','SOLIDIFY').thickness=.08; q=o.modifiers.new('m','SMOOTH'); q.iterations=10; q.factor=.6; o.modifiers.new('u','SUBSURF').render_levels=1; return o
def snowmat(): return M('snow',lambda:mat('snow','#f4f8ff',.65,bump=.35,bscale=28,noise=.03,spec=.4,sss=.0,sheen=.3))

class Snow:
    """まっしろな雪原。melt を上げると雪がとけ、草とことばが出てくる"""
    B={'ki':((.35,-1.35,.40),(-.22,.13,.10)),'demo':((-1.9,-.4,.40),(-.1,-.25,.3)),'jitsu':((2.0,.35,.40),(.05,.2,-.35)),'chigau':((-1.75,1.7,.42),(0,.14,.35)),'ii':((1.75,2.2,.42),(-.05,-.16,-.25)),'ken':((-.1,3.6,.42),(0,.1,.05))}
    def __init__(s,melt_scene=False,dens=1.):
        world('#e6eefb',1.0); s.sun=sun('sun',(.5,.75,-.75),2.2,'#fff4e6',3.); s.key=area('key',(-6,-7,7),(0,0,.5),6,500,'#ffffff')
        bpy.context.scene.view_settings.exposure=.80
        g=np.concatenate([np.linspace(-26,-5,22),np.linspace(-4.9,4.9,150),np.linspace(5,26,22)]); s.X,s.Y=np.meshgrid(g,g)
        r=np.hypot(s.X,s.Y); s.h0=.74+.09*vnoise(s.X,s.Y,.9,2)+.02*vnoise(s.X,s.Y,4,5,2)+np.clip((r-9)/14,0,1)**2*3.2*(1+.6*vnoise(s.X,s.Y,.18,9,1))
        s.mn=vnoise(s.X,s.Y,1.1,11); s.snow=grid('snowf',g,g,lambda X,Y:s.h0,snowmat())
        s.W={}
        for k,(p,ro) in s.B.items(): w=word(k); w.location=p; w.rotation_euler=ro; s.W[k]=w
        s.m=Chara('mogo',dens); s.mp=V((-.35,.55,.60)); s.grass=melt_scene; cl=mat('cloud','#ffffff',1.,emit=.35)
        if melt_scene:
            r=np.random.default_rng(12)
            for x,y,z,k in ((-7,24,9.5,1.),(6.5,26,12,1.2),(1,30,16,.9),(-9,28,15,.8),(10,30,7.5,.9)):
                for j in range(6): ball(f'cl{x}{j}',(1.5*k*r.uniform(.7,1.2),.8*k,.95*k*r.uniform(.7,1.15)),cl,None,(x+(j-2.5)*1.05*k,y,z+r.uniform(-.25,.45)*k),20,14)
        if melt_scene:
            gm=mat('ground','#6fa04a',.95,noise=.3,scale=3,bump=.4); gg=np.linspace(-26,26,60); hill=lambda X,Y:np.clip((np.hypot(X,Y)-9)/14,0,1)**2*3.0*(1+.6*vnoise(X,Y,.18,9,1)); grid('ground',gg,gg,hill,gm)
            q=np.array([(-5.5,-5.5,0),(5.5,-5.5,0),(5.5,9,0),(-5.5,9,0)]); fur('grass',q,[(0,1,2,3)],hairmat('hgrass','#7db94c','#c3e27c',.25),95000,.26,None,rad=.0085,comb=(.15,0,.4),curl=.35)
            r=np.random.default_rng(6)
            for i in range(46):
                x,y=r.uniform(-3.6,3.6),r.uniform(-3.2,6); c=['#fff4e0','#ffd15c','#f7a6bd'][i%3]
                if any((x-b[0][0])**2+(y-b[0][1])**2<.5 for b in s.B.values()) or math.hypot(x-s.mp.x,y-s.mp.y)<1.1: continue
                z=r.uniform(.2,.34); tube(f'fs{i}',[(x,y,0),(x+.02,y,z)],.012,M('stem',lambda:mat('stem','#5d9440',.8)),None,6)
                for a in range(5): ball(f'fp{i}{a}',(.045,.045,.018),felt('fl'+c,c),None,(x+.055*math.cos(a*1.257),y+.055*math.sin(a*1.257),z),10,6)
                ball(f'fc{i}',(.03,.03,.025),felt('flc','#e8952a'),None,(x,y,z+.012),10,6)
        fm=mat('flake','#ffffff',.6,emit=.4); d,f=sphere_dirs(10,7); me=meshobj('flk',d*.028,f,fm).data; bpy.data.objects.remove(bpy.data.objects['flk']); s.fl=[coll(bpy.data.objects.new(f'fl{i}',me)) for i in range(150)]
        r=np.random.default_rng(3); s.fp=np.stack([r.uniform(-4.5,4.5,150),r.uniform(-7,6,150),r.uniform(0,1,150),r.uniform(.5,1.3,150)],1); s.set(0,0)
    def set(s,t,melt,dent=None,flakes=1.):
        z=s.h0-melt*(1.25+.0*s.mn)-np.clip(melt*3,0,1)*(1-melt)*.42*(s.mn+.2)
        a=s.mp; d=np.hypot(s.X-a.x,s.Y-a.y); z=z-.16*np.exp(-(d/1.15)**4)+.05*np.exp(-((d-1.35)/.22)**2)
        if dent:   # 引っぱったことばのまわりの雪がくずれる
            (x,y),k=dent; d=np.hypot((s.X-x)/1.5,s.Y-y); z=z-.22*k*np.exp(-(d/.6)**4)
        me=s.snow.data; P=np.stack([s.X.ravel(),s.Y.ravel(),z.ravel()],1).astype(np.float32); me.vertices.foreach_set('co',P.ravel()); me.update(); s.snow.hide_render=melt>.995
        for i,o in enumerate(s.fl):
            x,y,u,k=s.fp[i]; o.hide_render=i>=flakes*150; o.location=(x+.2*math.sin(t*k+i),y+.15*math.cos(t*k+i*2),6-((u*6+t*.6*k)%6)); o.scale=(k,)*3

class Bed:
    HEAD=(0,1.25,.98)
    def __init__(s,who=('mogo',),words=(),dens=1.):
        world('#3a4c94',.26); wall=mat('nwall','#8f97c9',.9,bump=.12); fl=wood('nfl','#9c7452','#6b4a30',.6,.45,.15,'y')
        box('nf',(12,14,.1),fl,(0,0,-.05),0)
        # 窓のある壁
        wy=3.6; x0,x1,z0,z1=.15,2.35,3.0,5.5
        for n,a,b,c,d in (('a',-6,x0,0,9),('b',x1,6,0,9),('c',x0,x1,0,z0),('d',x0,x1,z1,9)): box('nw'+n,(b-a,.25,d-c),wall,((a+b)/2,wy,(c+d)/2),0)
        fr=W(); xm=(x0+x1)/2; zm=(z0+z1)/2
        for x in(x0,xm,x1): box(f'wf{x}',(.11,.18,z1-z0+.1),fr,(x,wy-.08,zm),.02)
        for z in(z0,zm+.2,z1): box(f'wz{z}',(x1-x0+.1,.18,.11),fr,(xm,wy-.095,z),.02)
        box('sill',(x1-x0+.5,.5,.10),fr,(xm,wy-.28,z0-.08),.03)
        sky=mat('nsky','#1b2a66',1.,emit=.55); box('sky',(30,.1,22),sky,(0,14,6),0); mo=mat('moon','#fff0c4',1.,emit=5.5); ball('moon',(.62,.1,.62),mo,None,(2.75,13.2,5.55),40,24)
        st=mat('star','#ffffff',1.,emit=6); r=np.random.default_rng(2)
        for i in range(40): ball(f'st{i}',(.035*r.uniform(.6,1.5),)*3,st,None,(r.uniform(.2,5),13.5,r.uniform(3.2,8.5)),8,6)
        cu=felt('curt','#5e6bb8')
        for sg,cx in((-1,x0-.28),(1,x1+.28)): grid(f'cu{sg}',np.linspace(cx-.42,cx+.42,60),np.linspace(z0-.9,z1+.35,24),lambda X,Y:0*X,cu).data.vertices.foreach_set('co',np.stack([np.tile(np.linspace(cx-.42,cx+.42,60),24),wy-.32+.09*np.sin(np.tile(np.linspace(0,1,60),24)*31+sg),np.repeat(np.linspace(z0-.9,z1+.35,24),60)],1).astype(np.float32).ravel())
        tube('rod',[(x0-.9,wy-.33,z1+.36),(x1+.9,wy-.33,z1+.36)],.045,WD())
        # ベッド
        box('hb',(3.9,.22,2.35),WD(),(0,2.85,1.15),.10,seg=5); box('bf',(3.8,5.6,.42),WD(),(0,.0,.42),.08); box('mt',(3.55,5.4,.42),felt('mat','#e9e4ee'),(0,.0,.72),.16,seg=6); box('fb',(3.9,.2,1.0),WD(),(0,-2.85,.5),.10,seg=5)
        d,f=sphere_dirs(64,40); A=np.abs(d); q=d*(1/((A[:,0]**4+A[:,1]**4)**(2/4)+A[:,2]**2)**.5)[:,None]*np.array([1.45,.72,.30]); q[:,2]+=.03*np.sin(q[:,0]*5)*np.cos(q[:,1]*6); o=meshobj('pillow',q,f,felt('pil','#f6eedd')); o.location=(0,2.05,1.25); o.rotation_euler=(.62,0,0)
        s.quilt()
        # サイドテーブルとランプ
        box('nt',(1.0,.9,.1),W(),(-2.75,2.5,1.15),.03); box('ntl',(.8,.7,1.1),WD(),(-2.75,2.5,.55),.03); lathe('lb',[(.001,0),(.2,0),(.2,.05),(.05,.10),(.05,.5)],M('brass',lambda:mat('brass','#c9963c',.25,metal=1)),(-2.75,2.55,1.2)); lathe('ls',[(.38,0),(.24,.48)],mat('lsh','#ffcf8a',.8,emit=1.5),(-2.75,2.55,1.62)); s.lamp=bpy.data.lights.new('lamp','POINT'); s.lamp.energy=70; s.lamp.color=srgb('#ffb765')[:3]; s.lamp.shadow_soft_size=.2; o=coll(bpy.data.objects.new('lamp',s.lamp)); o.location=(-2.75,2.2,1.9)
        s.moon=area('moonl',(5.0,-3.2,6.5),(0,.6,1.2),1.6,620,'#d6e0ff'); s.key=area('nkey',(-3.5,-6,4.5),(0,.8,1.3),3,300,'#e6e6ff'); s.rim=area('nrim',(2.2,3.2,4.6),(0,.5,1.2),1.4,260,'#b9ccff')
        box('rug',(5.6,2.4,.04),felt('rug','#7d6bb0'),(0,-4.4,.02),.02)
        # 額：小さな絵
        box('frm',(.95,.07,1.1),WD(),(-1.75,3.42,3.9),.03); box('frp',(.75,.05,.9),paper(),(-1.75,3.38,3.9),.01); ball('frb',(.24,.03,.18),felt('mogo_ap','#f2b632'),None,(-1.75,3.35,3.85),24,16)
        for sg in(-1,1): ball(f'fre{sg}',(.026,.02,.032),ink(),None,(-1.75+sg*.085,3.315,3.88),10,8)
        s.C={k:Chara(k,dens) for k in who}; s.W={k:word(k) for k in words}
    def quilt(s):
        xs=np.linspace(-2.35,2.35,140); ys=np.linspace(-3.0,1.05,120)
        def z(X,Y):
            top=1.0+.05*vnoise(X,Y,1.6,3)+.03*vnoise(X,Y,4.2,8,2); b=1.0*np.exp(-(np.abs(X)/1.18)**4)*np.clip(1-((1.0-Y)/1.9)**2,0,1)**.6*(Y>-1.0); b=b*.62
            z=top+b; e=np.clip((np.abs(X)-1.72)/.22,0,1); z=z-e*(1.0+.0*X)*.75-np.clip((np.abs(X)-1.9)/.45,0,1)*.1; fo=np.clip((-Y-2.55)/.25,0,1); return z-fo*.5
        m,n=newmat('quilt'); tc=n('TexCoord').outputs['Object']; mp=n('Mapping',{'Vector':tc,'Scale':(1.6,1.6,0)}).outputs[0]
        ck=n('TexChecker',{'Vector':mp,'Color1':srgb('#4aa99a'),'Color2':srgb('#f0dfc0'),'Scale':1.}).outputs[0]; vz=n('TexNoise',{'Vector':tc,'Scale':90.,'Detail':3.}).outputs[0]
        sp=n('SeparateXYZ',{0:mp}); g=[n('Math',{0:n('Math',{0:n('Math',{0:sp.outputs[i],1:pi},operation='MULTIPLY').outputs[0]},operation='SINE').outputs[0]},operation='ABSOLUTE').outputs[0] for i in(0,1)]
        qb=n('Math',{0:n('Math',{0:g[0],1:g[1]},operation='MULTIPLY').outputs[0],1:.35},operation='POWER').outputs[0]
        b1=n('Bump',{'Strength':.8,'Distance':.10,'Height':qb}).outputs[0]; b2=n('Bump',{'Strength':.35,'Distance':.01,'Height':vz,'Normal':b1}).outputs[0]
        n.out(n('BsdfPrincipled',{'Base Color':ck,'Roughness':.95,'Sheen Weight':.5,'Normal':b2}).outputs[0]); q=grid('quilt',xs,ys,z,m); q.modifiers.new('s','SOLIDIFY').thickness=.09
        # 折り返しのふち
        xs=np.linspace(-1.9,1.9,90); pts=[(x,1.02+.02*math.sin(x*6),float(z(np.array(x),np.array(1.0)))+.03) for x in xs]; tube('hem',pts,.13,felt('hem','#fbf3e2'),None,14)

class Board:
    """コルクボードに3枚の文面カード"""
    T=[('急に聞かれたら','少し考えたいです。\n最後にもう一度、\n聞いてもらえますか？','#ef6f5e'),('待ってもらえないときは','まだ途中ですが、\n○○が気になっています。','#3fa98b'),('もう終わってしまったら','さっきの件で、ひとつだけ。\n○○が気になりました。','#5a7fd0')]
    def __init__(s):
        world('#f4f1ff',.7); ck=mat('cork','#dcb98a',.95,noise=.35,scale=45,bump=.6,bscale=70,coord='Object'); box('ck',(12,.2,14),ck,(0,.1,5),0); box('dk',(14,8,.2),W(),(0,-3,-.1),.02)
        s.k=area('k',(-4,-6,9),(0,0,4),2.5,620,'#fff0dc'); area('f',(5,-6,4),(0,0,3),4,260,'#dfeaff'); s.G=[]
        for i,((h,t,c),z,hh) in enumerate(zip(s.T,(6.12,4.22,2.55),(1.95,1.5,1.5))):
            g=empty(f'cd{i}'); g.location=(0,0,z); w=4.55; box(f'cdp{i}',(w,.05,hh),paper(),(0,-.06,0),.02,g); box(f'cdh{i}',(w+.004,.055,.44),felt(f'cdh{i}',c),(0,-.062,hh/2-.22),.012,g)
            text(f'cdt{i}',h,.30,M('wtext',lambda:mat('wtext',CREAM,.9)),g,(0,-.10,hh/2-.225),(pi/2,0,0),.004,.001,900)
            text(f'cdb{i}',t,.365,ink(),g,(-w/2+.20,-.09,-.24),(pi/2,0,0),.004,.001,900,'LEFT',line=1.0)
            pin=M(f'pin{i}',lambda:mat(f'pin{i}','#f2b632',.25,coat=.8)); ball(f'pin{i}',(.10,.10,.10),pin,g,(w/2-.25,-.2,hh/2-.18),20,14); s.G.append((g,z,hh))
        s.m=Chara('mogo',1.); s.p=Chara('piko',1.)

class Book:
    """モゴのことば帳。右のページは、次の回の小さな舞台"""
    def __init__(s):
        world('#f6f0ff',.65); box('bw',(16,.2,14),mat('bw','#f7cdb6',.95,noise=.05,scale=2,bump=.1),(0,3.2,5),0); box('dk',(14,10,.2),W(),(0,-1.5,-.1),.02)
        s.k=area('k',(-4.5,-6,8),(0,0,2.4),2.2,760,'#fff0d8'); area('f',(5,-6,4),(0,0,2),4,280,'#e6ecff')
        cv=felt('cover','#d9524a'); pg=paper(); H=4.3; Z=H/2+.18; s.Z=Z
        for sg in(-1,1):
            g=empty(f'pg{sg}'); g.location=(0,.6,Z); g.rotation_euler=(0,0,sg*-.10)
            if sg<0: box('cvl',(2.55,.10,H+.24),cv,(-1.27,.30,0),.04,g)
            else:
                for n,sz,lo in (('t',(2.55,.10,1.05),(1.27,.30,H/2-.405)),('b',(2.55,.10,.62),(1.27,.30,-H/2+.19)),('r',(.30,.10,H),(2.40,.30,0))): box('cvr'+n,sz,cv,lo,.03,g)
            if sg<0: box('pgl',(2.38,.24,H),pg,(-1.21,.13,0),.05,g); s.L=g
            else:   # くりぬいた舞台
                for n,sz,lo in (('t',(2.38,.24,1.0),(1.21,.13,H/2-.5)),('b',(2.38,.24,.55),(1.21,.13,-H/2+.275)),('l',(.24,.24,2.75),(.14,.13,-.225)),('r',(.24,.24,2.75),(2.28,.13,-.225))): box('pr'+n,sz,pg,lo,.02,g)
                box('pbk',(2.0,.06,2.8),felt('stage','#8573c9'),(1.21,1.35,-.22),0,g); 
                for x in(2.22,): box(f'psd{x}',(.06,1.2,2.8),felt('stage2','#a396dd'),(x,.75,-.22),0,g)
                box('pfl',(2.0,1.2,.06),W(),(1.21,.75,-1.60),0,g); box('ptp',(2.0,1.2,.06),felt('stage2','#a396dd'),(1.21,.75,1.18),0,g); s.R=g
                l=bpy.data.lights.new('stl','POINT'); l.energy=42; l.color=srgb('#ffdf9e')[:3]; l.shadow_soft_size=.15; o=coll(bpy.data.objects.new('stl',l),g); o.location=(1.2,.35,.9)
                box('pdk',(1.25,.4,.08),WD(),(1.42,.45,-.95),.02,g); box('pdl',(1.1,.3,.6),WD(),(1.42,.5,-1.28),.02,g)
                r=np.random.default_rng(1)
                for q,x in enumerate((.98,1.90)):
                    for i in range(11 if q else 8): box(f'stk{q}{i}',(.34,.26,.05),pg if i%4 else felt('fol','#ef9a4a'),(x+r.uniform(-.03,.03),.40,-.88+i*.056),.004,g,(0,0,r.uniform(-.15,.15)))
        text('t1','1まいめ',.26,ink(),s.L,(-2.2,-.0,H/2-.34),(pi/2,0,0),.004,.001,900,'LEFT'); text('t2','2まいめ',.26,M('red_t',lambda:mat('red_t','#d9524a',.9)),s.R,(1.21,-.0,H/2-.40),(pi/2,0,0),.004,.001,900)
        s.door=empty('door',s.R); s.door.location=(2.16,.0,-.22); box('dr',(1.98,.05,2.72),felt('doorf','#6f5bb8'),(-.99,-.02,0),.02,s.door); text('dq','?',1.1,M('wtext',lambda:mat('wtext',CREAM,.9)),s.door,(-.99,-.06,0),(pi/2,0,0),.02,.01,900)
        s.bm=bookmark(); s.m=Chara('mogo',.9); s.p=Chara('piko',.9); s.pw=Chara('powa',.7,name='powa2'); s.mm=Chara('mogo',.5,name='mogo2')
        for c in(s.pw,s.mm): c.root.parent=s.R
