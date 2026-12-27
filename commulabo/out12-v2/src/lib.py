"""素材・キャラクター（羊毛フェルト人形）・共通処理。bpy だけで完結する。"""
import bpy, math, numpy as np, os
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
TOOLS=Path(os.environ.get('C_TOOLS',ROOT/'.tools')); WORK=Path(os.environ.get('C_WORK',ROOT/'.work'))
V=Vector; pi=math.pi
clamp=lambda x,a=0.,b=1.:max(a,min(b,x))
def ss(x,a=0.,b=1.):
    x=clamp((x-a)/(b-a)); return x*x*(3-2*x)
mix=lambda a,b,k:a+(b-a)*k
def srgb(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return tuple(((x+.055)/1.055)**2.4 if x>.04045 else x/12.92 for x in c)+(1.,)

def reset(res=(1080,1920),pct=100,spp=48,threads=0):
    import addon_utils
    bpy.ops.wm.read_factory_settings(use_empty=True); addon_utils.enable('cycles')
    s=bpy.context.scene; r=s.render; r.engine='CYCLES'; c=s.cycles
    r.resolution_x,r.resolution_y=res; r.resolution_percentage=pct; r.fps=30
    c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.adaptive_min_samples=12
    c.use_denoising=True
    try: c.denoiser='OPENIMAGEDENOISE'; c.denoising_prefilter='FAST'; c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    except Exception as e: print('denoise',e)
    c.max_bounces=5; c.diffuse_bounces=2; c.glossy_bounces=2; c.transmission_bounces=4; c.transparent_max_bounces=6
    c.caustics_reflective=c.caustics_refractive=False; c.sample_clamp_indirect=4; c.sample_clamp_direct=12; c.seed=7
    c.blur_glossy=1.0; c.use_fast_gi=False
    r.use_persistent_data=True; r.hair_type='STRIP' if 'STRIP' in r.bl_rna.properties['hair_type'].enum_items else r.hair_type
    try: s.cycles_curves.shape='RIBBONS'
    except Exception as e: print('curves',e)
    if threads: r.threads_mode='FIXED'; r.threads=threads
    s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - High Contrast'; s.view_settings.exposure=.42
    r.image_settings.file_format='PNG'; r.image_settings.color_depth='8'; r.image_settings.compression=30
    s.world=bpy.data.worlds.new('w'); s.world.use_nodes=True
    return s

def world(col,strength):
    b=bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[0].default_value=srgb(col); b.inputs[1].default_value=strength; return b

# ---------- 素材 ----------
class N:
    """ノードを短く書くための小道具"""
    def __init__(s,m): s.m=m; s.t=m.node_tree; s.t.nodes.clear(); s.o=s.t.nodes.new('ShaderNodeOutputMaterial')
    def __call__(s,typ,_in=None,**a):
        n=s.t.nodes.new('ShaderNode'+typ)
        for k,v in a.items(): setattr(n,k,v)
        for k,v in (_in or {}).items():
            i=n.inputs[k]
            if hasattr(v,'node'): s.t.links.new(v,i)
            else: i.default_value=v
        return n
    def out(s,x,k='Surface'): s.t.links.new(x,s.o.inputs[k])
def newmat(name): m=bpy.data.materials.new(name); m.use_nodes=True; return m,N(m)
def ramp(n,fac,stops):
    r=n('ValToRGB',{'Fac':fac}); e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for q,(p,c) in zip(e,stops): q.position=p; q.color=srgb(c) if isinstance(c,str) else c
    return r.outputs[0]
def mat(name,col,rough=.5,noise=0,scale=6,bump=0,bscale=60,sheen=0,coat=0,metal=0,sss=0,emit=0,spec=.5,col2=None,coord='Object'):
    m,n=newmat(name); b=n('BsdfPrincipled'); I=b.inputs
    I['Roughness'].default_value=rough; I['Metallic'].default_value=metal; I['Specular IOR Level'].default_value=spec
    c=srgb(col); I['Base Color'].default_value=c
    tc=n('TexCoord').outputs[coord]
    if noise or col2:
        z=n('TexNoise',{'Vector':tc,'Scale':scale,'Detail':5.}).outputs[0]
        d=srgb(col2) if col2 else tuple(x*(1-noise) for x in c[:3])+(1,)
        n.t.links.new(ramp(n,z,[(.3,d),(.7,c)]),I['Base Color'])
    if bump:
        z=n('TexNoise',{'Vector':tc,'Scale':bscale,'Detail':4.,'Roughness':.7}).outputs[0]
        n.t.links.new(n('Bump',{'Strength':bump,'Distance':.02,'Height':z}).outputs[0],I['Normal'])
    if sheen: I['Sheen Weight'].default_value=sheen; I['Sheen Roughness'].default_value=.4; I['Sheen Tint'].default_value=c
    if coat: I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.05
    if sss: I['Subsurface Weight'].default_value=sss; I['Subsurface Radius'].default_value=(.3,.2,.12); I['Subsurface Scale'].default_value=.3
    if emit: I['Emission Color'].default_value=c; I['Emission Strength'].default_value=emit
    n.out(b.outputs[0]); return m
def wood(name,a,b,scale=1.,rough=.38,coat=.25,axis='x'):
    m,n=newmat(name); tc=n('TexCoord').outputs['Object']
    sc={'x':(.35,5,5),'y':(5,.35,5),'z':(5,5,.35)}[axis]
    mp=n('Mapping',{'Vector':tc,'Scale':tuple(k*scale for k in sc)}).outputs[0]
    z=n('TexNoise',{'Vector':mp,'Scale':1.6,'Detail':7.,'Roughness':.62,'Distortion':.7}).outputs[0]
    f=n('TexNoise',{'Vector':mp,'Scale':14.,'Detail':3.}).outputs[0]
    k=n('Math',{0:z,1:n('Math',{0:f,1:.22},operation='MULTIPLY').outputs[0]},operation='ADD').outputs[0]
    p=n('BsdfPrincipled',{'Base Color':ramp(n,k,[(.42,b),(.6,a),(.75,b)]),'Roughness':rough,'Coat Weight':coat,'Coat Roughness':.15,
        'Normal':n('Bump',{'Strength':.12,'Distance':.01,'Height':k}).outputs[0]}); n.out(p.outputs[0]); return m
def hairmat(name,col,tip=None,var=.18):
    """羊毛：毛ごとに色が少し違い、先が明るく、光を少し通す"""
    m,n=newmat(name); h=n('HairInfo'); c=srgb(col); t=srgb(tip) if tip else tuple(min(1,x*1.25+.03) for x in c[:3])+(1,)
    root=tuple(x*.74 for x in c[:3])+(1,)
    g=ramp(n,h.outputs['Intercept'],[(0,root),(.45,c),(1,t)])
    r=n('HueSaturation',{'Color':g,'Value':n('MapRange',{'Value':h.outputs['Random'],'To Min':1-var,'To Max':1+var}).outputs[0],
        'Hue':n('MapRange',{'Value':h.outputs['Random'],'To Min':.49,'To Max':.51}).outputs[0]}).outputs[0]
    d=n('BsdfDiffuse',{'Color':r}); tr=n('BsdfTranslucent',{'Color':r}); mx=n('MixShader',{0:.38}); n.t.links.new(d.outputs[0],mx.inputs[1]); n.t.links.new(tr.outputs[0],mx.inputs[2])
    n.out(mx.outputs[0]); return m

# ---------- 形 ----------
def coll(o,parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent: o.parent=parent
    return o
def empty(name,parent=None): return coll(bpy.data.objects.new(name,None),parent)
def meshobj(name,vs,fs,m=None,parent=None,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs],[],fs); me.update()
    if smooth: me.shade_smooth()
    o=coll(bpy.data.objects.new(name,me),parent)
    if m: me.materials.append(m)
    return o
def sphere_dirs(nu=64,nv=40):
    vs=[(0,0,1)]; fs=[]
    for j in range(1,nv):
        a=pi*j/nv
        for i in range(nu): b=2*pi*i/nu; vs.append((math.sin(a)*math.cos(b),math.sin(a)*math.sin(b),math.cos(a)))
    vs.append((0,0,-1)); L=len(vs)-1
    for i in range(nu): fs.append((0,1+i,1+(i+1)%nu)); q=1+(nv-2)*nu; fs.append((L,q+(i+1)%nu,q+i))
    for j in range(nv-2):
        for i in range(nu): a=1+j*nu+i; b=1+j*nu+(i+1)%nu; fs.append((a,a+nu,b+nu,b))
    return np.array(vs),fs
def ball(name,r,m,parent=None,loc=(0,0,0),nu=32,nv=20):
    d,f=sphere_dirs(nu,nv); o=meshobj(name,d*np.array(r),f,m,parent); o.location=loc; return o
def box(name,size,m,loc=(0,0,0),bevel=.03,parent=None,rot=(0,0,0),seg=3):
    x,y,z=[k/2 for k in size]; vs=[(a*x,b*y,c*z) for a in(-1,1) for b in(-1,1) for c in(-1,1)]
    fs=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    o=meshobj(name,vs,fs,m,parent,bool(bevel)); o.location=loc; o.rotation_euler=rot
    if bevel: b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='NONE'; o.modifiers.new('n','WEIGHTED_NORMAL')
    return o
def lathe(name,prof,m,loc=(0,0,0),n=48,parent=None):
    vs=[];fs=[]
    for r,z in prof: vs+=[(r*math.cos(2*pi*i/n),r*math.sin(2*pi*i/n),z) for i in range(n)]
    for j in range(len(prof)-1):
        for i in range(n): a=j*n+i;b=j*n+(i+1)%n; fs.append((a,b,b+n,a+n))
    o=meshobj(name,vs,fs,m,parent); o.location=loc; o.modifiers.new('s','SUBSURF').render_levels=1; return o
def tubemesh(pts,rad,k=10):
    """点列に沿う丸い管（両端は丸める）。rad はスカラーか配列"""
    P=np.array(pts,float); n=len(P); R=np.full(n,rad) if np.isscalar(rad) else np.array(rad)
    T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]+1e-9
    ref=np.array([0,1.,0]); vs=[];fs=[]
    ext=[(0,-1.0,.05),(0,-.7,.7)]+[(i,0,1) for i in range(n)]+[(n-1,.7,.7),(n-1,1.,.05)]
    for i,s,r in ext:
        a=np.cross(T[i],ref); a/=np.linalg.norm(a)+1e-9; b=np.cross(T[i],a); c=P[i]+T[i]*s*R[i]
        for j in range(k): q=2*pi*j/k; vs.append(c+(a*math.cos(q)+b*math.sin(q))*R[i]*r)
    for i in range(len(ext)-1):
        for j in range(k): a=i*k+j;b=i*k+(j+1)%k; fs.append((a,b,b+k,a+k))
    return vs,fs
def tube(name,pts,rad,m,parent=None,k=10): v,f=tubemesh(pts,rad,k); return meshobj(name,v,f,m,parent)
FONTS={}
def font(w=800):
    if w not in FONTS: FONTS[w]=bpy.data.fonts.load(str(TOOLS/f'ttf/MPLUSRounded1c-{ {400:"Regular",700:"Bold",800:"ExtraBold",900:"Black"}[w]}.ttf'))
    return FONTS[w]
def text(name,s,size,m,parent=None,loc=(0,0,0),rot=(0,0,0),extrude=.01,bevel=.004,w=800,align='CENTER',spacing=1.,line=1.):
    c=bpy.data.curves.new(name,'FONT'); c.body=s; c.font=font(w); c.size=size; c.extrude=extrude; c.bevel_depth=bevel; c.bevel_resolution=1
    c.align_x=align; c.align_y='CENTER'; c.space_character=spacing; c.space_line=line; c.resolution_u=4
    o=coll(bpy.data.objects.new(name,c),parent); c.materials.append(m); o.location=loc; o.rotation_euler=rot; return o

def fur(name,V0,F,m,count,length,parent=None,mask=None,rad=.0032,curl=.55,comb=(0,0,-.35),seed=1,pts=4,clump=0):
    """面の上に毛を植える。mask(p)->(密度0-1, 長さ倍率)"""
    rng=np.random.default_rng(seed); V0=np.asarray(V0,float); T=[]
    for f in F: T+= [f] if len(f)==3 else [(f[0],f[1],f[2]),(f[0],f[2],f[3])]
    T=np.array(T); A,B,C=V0[T[:,0]],V0[T[:,1]],V0[T[:,2]]; cr=np.cross(B-A,C-A); ar=np.linalg.norm(cr,axis=1)
    fn=cr/(ar[:,None]+1e-12); vn=np.zeros_like(V0)
    for i in range(3): np.add.at(vn,T[:,i],cr)
    vn/=np.linalg.norm(vn,axis=1)[:,None]+1e-12
    t=rng.choice(len(T),count,p=ar/ar.sum()); u,v=rng.random(count),rng.random(count); k=u+v>1; u[k],v[k]=1-u[k],1-v[k]; w=1-u-v
    P=A[t]*w[:,None]+B[t]*u[:,None]+C[t]*v[:,None]; Nn=vn[T[t,0]]*w[:,None]+vn[T[t,1]]*u[:,None]+vn[T[t,2]]*v[:,None]; Nn/=np.linalg.norm(Nn,axis=1)[:,None]
    L=np.ones(count)*length*rng.uniform(.6,1.25,count)
    if mask is not None:
        dn,ln=mask(P); keep=rng.random(count)<dn; P,Nn,L=P[keep],Nn[keep],(L*ln)[keep]; count=len(P)
    comb=np.array(comb); D=Nn+comb-Nn*(Nn@comb)[:,None]+rng.normal(size=(count,3))*.32; D/=np.linalg.norm(D,axis=1)[:,None]
    Q=np.zeros((count,pts,3)); side=np.cross(D,rng.normal(size=(count,3))); side/=np.linalg.norm(side,axis=1)[:,None]; side2=np.cross(D,side)
    ph=rng.uniform(0,6.28,count); fr=rng.uniform(2.,4.5,count)
    for i in range(pts):
        s=i/(pts-1); a=ph+fr*s; am=curl*L*s
        Q[:,i]=P-Nn*.01+D*(L*s)[:,None]*(1-.15*s)+side*((np.cos(a)-np.cos(ph))*am*.5)[:,None]+side2*((np.sin(a)-np.sin(ph))*am*.5)[:,None]
    h=bpy.data.hair_curves.new(name); h.add_curves([pts]*count)
    h.attributes['position'].data.foreach_set('vector',Q.astype(np.float32).ravel())
    ra=h.attributes.get('radius') or h.attributes.new('radius','FLOAT','POINT')
    ra.data.foreach_set('value',np.tile(np.linspace(1,.35,pts)*rad,count).astype(np.float32))
    h.materials.append(m); return coll(bpy.data.objects.new(name,h),parent)

# ---------- キャラクター ----------
CH={ # 体の半径(x,y,z), 四角さ, 色, 目の間隔/高さ/大きさ
 'mogo':dict(r=(1.12,.92,.86),e=2.7,col='#ffc42a',tip='#fff08c',ex=.40,ez=.12,er=.205),
 'piko':dict(r=(.92,.84,.86),e=2.25,col='#5fd6b0',tip='#c0f5e0',ex=.33,ez=.10,er=.19),
 'kaku':dict(r=(1.05,.80,.98),e=4.6,col='#5b94ec',tip='#a9ccfb',ex=.36,ez=.20,er=.185),
 'powa':dict(r=(1.05,.88,.88),e=2.1,col='#b795ee',tip='#e4d2fd',ex=.33,ez=.02,er=.18),
}
LOBES=None
def shape(kind,D):
    c=CH[kind]; e=c['e']; A=np.abs(D); r=1/((A**e).sum(1)**(1/e)); P=D*r[:,None]
    if kind=='powa':  # もこもこの雲
        g=(1+5**.5)/2; L=[]
        for i in range(17): z=1-2*(i+.5)/17; a=2*pi*i/g; s=math.sqrt(1-z*z); L.append((s*math.cos(a),s*math.sin(a),z))
        L=np.array(L); d=(D@L.T); bump=np.clip((d-.80)/.20,0,1).max(1)
        front=np.clip((-D[:,1]-.55)/.3,0,1); P=P*(1+.17*(np.sqrt(bump)-.5)*(1-front))[:,None]
    P=P*np.array(c['r'])
    if kind in('mogo','piko'): P[:,0]*=1-.10*np.clip(P[:,2]/c['r'][2],-1,1); P[:,1]*=1-.08*np.clip(P[:,2],-1,1)   # おしりを少し重く
    P[:,2]=np.where(P[:,2]<0,P[:,2]*.92,P[:,2]); return P
MATS={}
def M(name,f):
    if name not in MATS: MATS[name]=f()
    return MATS[name]
def eyemat():
    m,n=newmat('eye'); p=n('TexCoord').outputs['Object']; s=n('SeparateXYZ',{0:p})
    x2=n('Math',{0:s.outputs[0],1:2.},operation='POWER').outputs[0]; z2=n('Math',{0:s.outputs[2],1:2.},operation='POWER').outputs[0]
    r=n('Math',{0:n('Math',{0:x2,1:z2},operation='ADD').outputs[0]},operation='SQRT').outputs[0]
    pr=n('Attribute',attribute_type='OBJECT',attribute_name='pupil').outputs['Fac']
    q=n('Math',{0:r,1:pr},operation='DIVIDE').outputs[0]
    fr=n('Math',{0:s.outputs[1],1:0.},operation='LESS_THAN').outputs[0]
    col=ramp(n,n('Math',{0:q,1:.5},operation='MULTIPLY').outputs[0],[(0,'#0b0706'),(.27,'#130c09'),(.32,'#5a3218'),(.44,'#8a5226'),(.49,'#2a160d'),(.51,'#f7f1e6')])
    c=n('MixRGB',{0:fr,1:srgb('#f7f1e6'),2:col}).outputs[0]
    b=n('BsdfPrincipled',{'Base Color':c,'Roughness':.12,'Coat Weight':1.,'Coat Roughness':.02}); n.out(b.outputs[0]); return m

class Chara:
    """体は行列（つぶれ・傾き）で動かし、顔は毎フレーム作り直す"""
    def __init__(s,kind,density=1.,name=None,feet=True):
        s.kind=kind; c=CH[kind]; s.c=c; n=name or kind; s.root=empty(n); s.body=empty(n+'_body',s.root)
        s.felt=M('felt_'+kind,lambda:mat('felt_'+kind,c['col'],.95,noise=.25,scale=9,bump=.5,bscale=70,sheen=.4))
        s.hair=M('hair_'+kind,lambda:hairmat('hair_'+kind,c['col'],c['tip']))
        d,f=sphere_dirs(72,48); P=shape(kind,d); s.P=P; base=meshobj(n+'_skin',P,f,s.felt,s.body); s.bvh=BVHTree.FromPolygons([tuple(p) for p in P],f)
        ex,ez,er=c['ex'],c['ez'],c['er']
        def mask(p):
            front=p[:,1]<-.2; dl=np.hypot(np.abs(p[:,0])-ex,(p[:,2]-ez)*.85); dm=np.hypot(p[:,0]/1.5,p[:,2]-(ez-.34))
            dn=np.ones(len(p)); ln=np.ones(len(p))
            face=np.clip((np.minimum(dl/er,dm/.17)-.8)/1.6,0,1); ln=np.where(front,.32+.68*face,1); dn=np.where(front&(dl<er*.8),0,dn); return dn,ln
        s.fur=fur(n+'_fur',P,f,s.hair,int(52000*density),.125 if kind!='kaku' else .10,s.body,mask,seed=hash(kind)%99 if 0 else sum(map(ord,kind)))
        # 目
        em=M('eye',eyemat); s.eyes=[]
        for sg in(-1,1):
            y=s.fy(sg*ex,ez); g=empty(f'{n}_eye{sg}',s.body); g.location=(sg*ex,y+er*.42,ez)
            e=ball(f'{n}_ball{sg}',(1,1,1),em,g,nu=48,nv=32); e['pupil']=.8
            dv,df=sphere_dirs(32,20); lid=[]
            keep=[i for i in range(len(dv)) if dv[i][2]>=-1e-6]; mp={k:i for i,k in enumerate(keep)}
            lf=[tuple(mp[i] for i in q) for q in df if all(i in mp for i in q)]
            lm=M('lid_'+kind,lambda:mat('lid_'+kind,c['col'],.9,noise=.15,bump=.35,bscale=30,sheen=.5))
            up=meshobj(f'{n}_lu{sg}',dv[keep]*1.07,lf,lm,g); lo=meshobj(f'{n}_ll{sg}',dv[keep]*1.06*np.array([1,1,-1]),[q[::-1] for q in lf],lm,g)
            s.eyes.append((g,e,up,lo,sg))
        # ほお・まゆ・口
        ck=M('cheek',lambda:mat('cheek','#f0787a',.95,bump=.4,bscale=60,sheen=.6))
        for sg in(-1,1):
            x,z=sg*(ex+er*1.25),ez-er*1.45; y=s.fy(x,z); nr=s.fn(x,z); o=ball(f'{n}_ck{sg}',(er*.55,er*.12,er*.38),ck,s.body,(x,y-.035,z)); o.rotation_mode='QUATERNION'; o.rotation_quaternion=V((0,-1,0)).rotation_difference(nr)
        dark=M('stitch',lambda:mat('stitch','#3b1d16',.8,bump=.3)); s.dark=dark
        s.brow=[meshobj(f'{n}_br{sg}',[],[],dark,s.body) for sg in(-1,1)]
        s.shut=[meshobj(f'{n}_sh{sg}',[],[],dark,s.body) for sg in(-1,1)]
        s.mline=meshobj(n+'_ml',[],[],dark,s.body)
        s.mopen=meshobj(n+'_mo',[],[],M('mouthin',lambda:mat('mouthin','#6e1f22',.75,bump=.3)),s.body)
        s.tong=meshobj(n+'_to',[],[],M('tongue',lambda:mat('tongue','#ef8078',.7,bump=.3,sheen=.4)),s.body)
        # 手・足
        s.arms=[]
        for sg in(-1,1):
            g=empty(f'{n}_arm{sg}',s.body); g.location=(sg*c['r'][0]*.86,-.28,-.22); d2,f2=sphere_dirs(24,18); q=d2.copy(); q*=np.array([.17,.17,.38]); q[:,2]-=.30
            q[:,:2]*=(1+.25*np.clip(-(q[:,2]+.2)/.3,-.6,1))[:,None]
            meshobj(f'{n}_as{sg}',q,f2,s.felt,g); fur(f'{n}_af{sg}',q,f2,s.hair,int(5000*density),.075,g,seed=5+sg); s.arms.append((g,sg))
        if feet:
            for sg in(-1,1):
                d2,f2=sphere_dirs(20,14); q=d2*np.array([.24,.30,.16]); g=empty(f'{n}_ft{sg}',s.root); g.location=(sg*.42,-.18,.10); meshobj(f'{n}_fs{sg}',q,f2,s.felt,g); fur(f'{n}_ff{sg}',q,f2,s.hair,int(3500*density),.06,g,seed=8+sg)
        s.H=c['r'][2]*.92+.10; s.top=c['r'][2]; s.extras(density,n); s.pose()
    def fy(s,x,z):
        h=s.bvh.ray_cast(V((x,-5,z)),V((0,1,0))); return h[0].y if h[0] else -.4
    def fn(s,x,z):
        h=s.bvh.ray_cast(V((x,-5,z)),V((0,1,0))); return h[1] if h[0] else V((0,-1,0))
    def extras(s,dn,n):
        k=s.kind; s.ant=[]
        if k=='mogo':   # 「…」の3つの玉と、ふきだしのしっぽ
            wire=M('wire',lambda:mat('wire','#8a5a20',.4,metal=.6)); gm=M('hair_pom',lambda:hairmat('hair_pom','#f08a24','#ffc06a')); gf=M('felt_pom',lambda:mat('felt_pom','#e07a1c',.95))
            for i,x in enumerate((-.30,0,.30)):
                g=empty(f'{n}_ant{i}',s.body); g.location=(x,0,s.top-.06); L=.30+(.07 if i==1 else 0)
                tube(f'{n}_w{i}',[(0,0,0),(0,0,L*.5),(0,0,L)],.014,wire,g,8); d,f=sphere_dirs(18,12); q=d*.085+np.array([0,0,L+.06]); meshobj(f'{n}_p{i}',q,f,gf,g); fur(f'{n}_pf{i}',q,f,gm,int(2600*dn),.055,g,comb=(0,0,0),seed=20+i); s.ant.append((g,i))
            d,f=sphere_dirs(24,24); t=(d[:,2]+1)/2; q=np.stack([d[:,0]*.26*(1-t*.75),d[:,1]*.22*(1-t*.75),t*.85],1); q[:,0]+=t**2*.28
            g=empty(n+'_tail',s.body); g.location=(.78,.25,-.42); g.rotation_euler=(0,math.radians(78),0); meshobj(n+'_ts',q,f,s.felt,g); fur(n+'_tf',q,f,s.hair,int(6000*dn),.10,g,comb=(0,0,.5),seed=31); s.tail=g
        if k=='piko':   # ふたば
            lf=M('leaf',lambda:mat('leaf','#7ed957',.8,noise=.3,scale=5,bump=.4,sheen=.4)); g=empty(n+'_ant0',s.body); g.location=(0,0,s.top-.05); tube(n+'_st',[(0,0,0),(.01,0,.1),(0,0,.2)],.02,lf,g,8)
            for sg in(-1,1):
                d,f=sphere_dirs(24,16); q=d*np.array([.20,.03,.11]); q[:,0]+=.19; q[:,2]+=.35*q[:,0]**1.0-.0; q[:,2]*=1-.5*np.clip(q[:,0]-.25,0,1); o=meshobj(f'{n}_lf{sg}',q*np.array([sg,1,1]),f if sg>0 else [x[::-1] for x in f],lf,g); o.location=(0,0,.18)
            s.ant.append((g,0))
        if k=='kaku':   # めがね・ネクタイ
            gm=M('frame',lambda:mat('frame','#1d1a22',.25,coat=.6)); ex,ez,er=s.c['ex'],s.c['ez'],s.c['er']; y=s.fy(ex,ez)-er*.75
            for sg in(-1,1):
                r=er*1.42; pts=[(sg*ex+r*math.copysign(abs(math.cos(a))**.7,math.cos(a)),y,ez+r*.95*math.copysign(abs(math.sin(a))**.7,math.sin(a))) for a in np.linspace(0,2*pi,41)]; v,f=tubemesh(pts[:-1]+pts[:1],.024,8); meshobj(f'{n}_gl{sg}',v,f,gm,s.body)
                tube(f'{n}_tp{sg}',[(sg*(ex+r),y,ez+.03),(sg*(s.c['r'][0]*.93),y+.25,ez+.05),(sg*(s.c['r'][0]*1.02),-.1,ez+.05)],.02,gm,s.body,8)
            tube(n+'_bg',[(-ex+er*1.42,y,ez+.03),(0,y-.02,ez+.06),(ex-er*1.42,y,ez+.03)],.022,gm,s.body,8)
            tm=M('tie',lambda:mat('tie','#e2574c',.8,noise=.2,bump=.4,sheen=.5)); y=s.fy(0,-.5)-.07
            v=[(-.09,0,0),(.09,0,0),(.06,0,-.12),(-.06,0,-.12),(-.14,-.01,-.42),(.14,-.01,-.42),(0,-.01,-.55)]; o=meshobj(n+'_tie',v,[(0,3,2,1),(3,4,6,5,2)],tm,s.body,False); o.location=(0,y,-.27); so=o.modifiers.new('s','SOLIDIFY'); so.thickness=.05; b=o.modifiers.new('b','BEVEL'); b.width=.018; b.segments=2
    def pose(s,loc=(0,0,0),rz=0,sq=0,lean=(0,0),tilt=0,nod=0,gaze=(0,0),pupil=.80,lid=0,lidlo=0,eyes=1.,lidrot=0,brow=(0,0),mouth='smile',open=0.,mw=1.,arms=((0,0),(0,0)),ant=(0,0),hop=0,scale=1.,shut=None,body_nod=0):
        """sq:つぶれ(+で低く) lean:ずれ(横,前後) tilt:首かしげ nod:うなずき lid:上まぶた0-1 arms:(横に上げる,前に出す)×左右"""
        s.root.location=V(loc)+V((0,0,hop)); s.root.rotation_euler=(0,0,rz); s.root.scale=(scale,)*3
        sz=1-sq; sx=1/math.sqrt(max(.3,sz)); H=s.H
        m=Matrix.Translation((0,0,H*sz))@Euler((-nod,tilt,0)).to_matrix().to_4x4()
        sh=Matrix.Identity(4); sh[0][2]=lean[0]; sh[1][2]=lean[1]
        s.body.matrix_local=sh@m@Matrix.Diagonal((sx,sx,sz,1))
        er=s.c['er']
        for g,e,up,lo,sg in s.eyes:
            g.scale=(er*eyes,er*.62,er*1.12*eyes); e.rotation_euler=(-gaze[1]*.6,0,gaze[0]*.6); e['pupil']=pupil/ max(.6,eyes); e.update_tag()
            up.rotation_euler=(mix(-1.25,.10,lid),sg*lidrot,0); lo.rotation_euler=(mix(1.25,-.05,lidlo),0,0); up.hide_render=lid<.02; lo.hide_render=lidlo<.02
        ex,ez=s.c['ex'],s.c['ez']
        for (g,e,up,lo,sg),b in zip(s.eyes,s.shut):
            for q in(e,up,lo): q.hide_render=bool(shut) or q.hide_render and q is not e
            if shut:   # 閉じた目：'happy' は上向き、'sleep' は下向きの弧
                pts=[(sg*ex+u*er*.8,0,ez-er*.1+(1 if shut=='happy' else -1)*er*.42*(1-u*u)-(0 if shut=='happy' else -er*.2)) for u in np.linspace(-1,1,13)]
                s.setmesh(b,*tubemesh([(x,s.fy(x,z)-.045,z) for x,_,z in pts],[.013]+[.021]*11+[.013],8))
            else: s.setmesh(b,[],[])
        for b,sg in zip(s.brow,(-1,1)):
            dz,an=brow; pts=[]
            for u in np.linspace(-1,1,7):
                x=sg*ex+u*er*.62; z=ez+er*1.62+dz*er+.12*er*(1-u*u)+an*(-sg*u)*er*.45; z=min(z,s.top*.82); pts.append((x,s.fy(x,z)-.09,z))
            s.setmesh(b,*tubemesh(pts,[.012,.02,.025,.026,.025,.02,.012],8))
        s.face(mouth,open,mw,ez-er*1.75)
        for (g,sg),(up_,fw) in zip(s.arms,arms): g.rotation_euler=(-fw,-sg*(.35+up_),0)
        for g,i in s.ant: g.rotation_euler=(ant[1],ant[0]+(i-1)*.28 if len(s.ant)>1 else ant[0],0)
        if s.kind=='mogo': s.tail.rotation_euler=(0,math.radians(78)-ant[0]*.5,ant[1]*.4)
    def setmesh(s,o,v,f):
        me=o.data; me.clear_geometry()
        if len(v): me.from_pydata([tuple(x) for x in v],[],f); me.update(); me.shade_smooth()
    def face(s,kind,op,mw,z0):
        w=.15*mw; off=.045
        if op>.04:   # 開いた口：上がまっすぐめ、下が丸い
            h=.05+.24*op; w=w*(.75+.35*op); K=28; O=[]
            for i in range(K):
                a=2*pi*i/K; x=w*math.cos(a); z=math.sin(a); z=z*h*.30 if z>0 else z*h*.75; O.append((x,z0+.03+z))
            def patch(pts,o1,dome,n=5):
                cx=sum(p[0] for p in pts)/len(pts); cz=sum(p[1] for p in pts)/len(pts); vs=[];fs=[]; k=len(pts)
                for j in range(n+1):
                    t=1-j/n
                    for x,z in pts: X=cx+(x-cx)*t; Z=cz+(z-cz)*t; vs.append((X,s.fy(X,Z)-o1-dome*(1-t*t),Z))
                for j in range(n):
                    for i in range(k): fs.append((j*k+i,j*k+(i+1)%k,(j+1)*k+(i+1)%k,(j+1)*k+i))
                return vs,fs
            s.setmesh(s.mopen,*patch(O,off,.0)); T=[(w*.62*math.cos(2*pi*i/20),z0+.03-h*.50+h*.22*math.sin(2*pi*i/20)) for i in range(20)]
            s.setmesh(s.tong,*patch(T,off+.004,.018)); L=[(x,s.fy(x,z)-off-.004,z) for x,z in O]; L+=L[:2]; s.setmesh(s.mline,*tubemesh(L,.016,6)); return
        s.setmesh(s.mopen,[],[]); s.setmesh(s.tong,[],[]); pts=[]
        for u in np.linspace(-1,1,17):
            x=u*w; z={'smile':.055*(u*u-.5),'flat':0,'frown':-.055*(u*u-.5),'wavy':.028*math.sin(u*7.5),'cat':-.035*abs(math.sin(u*pi))+.03,'big':.085*(u*u-.5)}[kind]*1.; pts.append((x,s.fy(x,z0+z)-off,z0+z))
        s.setmesh(s.mline,*tubemesh(pts,.019,8))

# ---------- 光・カメラ ----------
def area(name,loc,to,size,power,col='#ffffff',spread=180,size_y=None):
    l=bpy.data.lights.new(name,'AREA'); l.energy=power; l.color=srgb(col)[:3]; l.size=size; l.spread=math.radians(spread)
    if size_y: l.shape='RECTANGLE'; l.size_y=size_y
    o=coll(bpy.data.objects.new(name,l)); o.location=loc; aim(o,to); return o
def sun(name,rot,power,col='#ffffff',ang=1.5):
    l=bpy.data.lights.new(name,'SUN'); l.energy=power; l.color=srgb(col)[:3]; l.angle=math.radians(ang); o=coll(bpy.data.objects.new(name,l)); aimdir(o,rot); return o
def aimdir(o,d): o.rotation_mode='QUATERNION'; o.rotation_quaternion=V(d).to_track_quat('-Z','Y')
def aim(o,to): aimdir(o,V(to)-o.location)
def camera(lens=50,f=2.8):
    c=bpy.data.cameras.new('cam'); c.lens=lens; c.sensor_fit='VERTICAL'; c.sensor_height=36; c.dof.use_dof=True; c.dof.aperture_fstop=f; o=coll(bpy.data.objects.new('cam',c)); bpy.context.scene.camera=o; return o
def cam(o,loc,to,lens=None,focus=None,f=None,roll=0):
    o.location=loc; d=V(to)-V(loc); o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('-Z','Y')@Euler((0,0,roll)).to_quaternion()
    o.data.dof.focus_distance=(V(focus)-V(loc)).length if focus is not None else d.length
    if lens: o.data.lens=lens
    if f: o.data.dof.aperture_fstop=f
