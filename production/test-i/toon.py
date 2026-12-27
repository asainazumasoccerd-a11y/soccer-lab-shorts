# テストHの人物・動き・カメラをそのまま使い、質感だけをアニメ風（セル塗り＋輪郭線）にして Eevee で描く
#   toon.py カット(A|F2) 層(ch|bg) 開始 終了 間隔 [--w=1080] [--out=フォルダ] [--mod=割る数,余り]
import sys,os,time,json,math
S=os.environ.setdefault('TESTH_WORK','/tmp/test-h/');sys.path.insert(0,S+'h')
from world import *
from cast import make
import shots as SH
a=[x for x in sys.argv[1:] if not x.startswith('--')];opt=dict(x[2:].split('=') for x in sys.argv[1:] if x.startswith('--'))
CUT,LAY=a[0],a[1];F0,F1,ST=(int(x) for x in a[2:5]);W=int(opt.get('w',1080));OUT=opt.get('out',S+'toon/');os.makedirs(OUT,exist_ok=True);MOD=[int(x) for x in opt.get('mod','1,0').split(',')]
FPS=30;LEN=dict(A=90,F2=60)
sd=SH.build(json.load(open(S+'cache/len.json')))[CUT];n=LEN[CUT]
if CUT=='A':tm=lambda f:4.50+f/FPS*.74      # 前 → 右後ろ → 左後ろ の振り返りが3秒に収まる
else:tm=sd['time']
two=lambda f:f//2*2                          # 人物は2コマ打ち、カメラは毎コマ動かす
camf=lambda f:sd['cam'](f/n,tm(f if CUT=='A' else f),f/FPS)
cast=[c for c in sd['cast'] if c[0]!='mate']
LDIR=Vector((.90,.12,.60) if CUT=='A' else (-.55,-.60,.70)).normalized()  # 主光（照明塔）の向き
RDIR=Vector((-.8,.55,.35) if CUT=='A' else (.75,.6,.35)).normalized()      # ふちの光
reset();sc=bpy.context.scene;r=sc.render
srgb=lambda h:tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/3294.6 for i in(0,2,4))
# ---------- 材質 ----------
class T:
    """ノードを短く書くための道具"""
    def __init__(s,name,cull=False):
        s.m=bpy.data.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.t.nodes.clear();s.o=s.t.nodes.new('ShaderNodeOutputMaterial');s.m.use_backface_culling=cull;s.m.use_backface_culling_shadow=cull
    def put(s,v,i):
        if isinstance(v,bpy.types.NodeSocket):s.t.links.new(v,i)
        elif v is not None:i.default_value=(*v,1) if isinstance(v,(tuple,list)) and len(v)==3 and i.type=='RGBA' else v
    def M(s,op,*v,clamp=False):
        q=N(s.t,'Math');q.operation=op;q.use_clamp=clamp
        for i,x in enumerate(v):s.put(x,q.inputs[i])
        return q.outputs[0]
    def V(s,op,*v):
        q=N(s.t,'VectorMath');q.operation=op
        for i,x in enumerate(v):s.put(x,q.inputs[i])
        return q.outputs['Value'] if op in('DOT_PRODUCT','LENGTH','DISTANCE') else q.outputs[0]
    def mix(s,f,x,y):
        q=N(s.t,'Mix');q.data_type='RGBA';s.put(f,q.inputs[0]);s.put(x,q.inputs[6]);s.put(y,q.inputs[7]);return q.outputs[2]
    def at(s,k,vec=False):q=N(s.t,'Attribute');q.attribute_name=k;return q.outputs['Vector' if vec else 'Fac']
    def step(s,x,c,w=.012):return s.M('MULTIPLY_ADD',s.M('SUBTRACT',x,c),.5/w,.5,clamp=True)  # わずかに幅を持たせた2値化
    def xyz(s,v):q=N(s.t,'SeparateXYZ');s.put(v,q.inputs[0]);return q.outputs
    def emit(s,c):e=N(s.t,'Emission');s.put(c,e.inputs[0]);s.t.links.new(e.outputs[0],s.o.inputs[0]);return s.m
HC={}  # 人物ごとの頭の中心（毎コマ更新）
def cel(t,lit,shade,nor=None,thr=.30,rim=.55,rimw=.34):
    """光の当たり方を Shader to RGB で読み、明・暗の2色に切る。ふちに照明の返り"""
    d=N(t.t,'BsdfDiffuse');d.inputs[0].default_value=(1,1,1,1)
    if nor is not None:t.put(nor,d.inputs['Normal'])
    q=N(t.t,'ShaderToRGB');t.t.links.new(d.outputs[0],q.inputs[0]);b=N(t.t,'RGBToBW');t.t.links.new(q.outputs[0],b.inputs[0]);k=t.step(b.outputs[0],thr);c=t.mix(k,shade,lit)
    if rim:
        g=N(t.t,'NewGeometry');f=t.V('DOT_PRODUCT',g.outputs['Normal'],g.outputs['Incoming']);e=t.M('MULTIPLY',t.step(t.M('SUBTRACT',1.,f),1-rimw,.02),t.step(t.V('DOT_PRODUCT',g.outputs['Normal'],tuple(RDIR)),.45,.03));c=t.mix(t.M('MULTIPLY',e,rim),c,(1.,.86,.66))
    return c
INK=srgb('1b1420')
def ink(name='ink',c=INK):return T(name,True).emit(c)
def headnor(t,ch,z0):
    """顔の法線を球へ寄せ、鼻や頬の細かい凹凸の影を消す"""
    h=N(t.t,'CombineXYZ');h.name='HC';HC.setdefault(ch,[]).append(h);g=N(t.t,'NewGeometry');s=t.V('NORMALIZE',t.V('SUBTRACT',g.outputs['Position'],h.outputs[0]));z=t.xyz(t.at('rp',True))[2];w=t.M('MULTIPLY',t.step(z,z0,.02),.72)
    q=N(t.t,'Mix');q.data_type='VECTOR';t.put(w,q.inputs[0]);t.put(g.outputs['Normal'],q.inputs[4]);t.put(s,q.inputs[5]);return t.V('NORMALIZE',q.outputs[1])
HAIRC=dict(hero=('2b2436','15111f'),opp=('4a3226','241719'))
SKINC=dict(hero=('f6c9a4','c98a78'),opp=('eebd97','bd7f70'))
def skin(ch,info):
    t=T(ch+'_skinT');x,y,z=t.xyz(t.at('rp',True));ax=t.M('ABSOLUTE',x);c=cel(t,srgb(SKINC[ch][0]),srgb(SKINC[ch][1]),headnor(t,ch,info['headz']),thr=.16,rim=.4,rimw=.2)
    front=t.step(t.M('MULTIPLY',y,-1.),-info['mouth'][0]-.02,.001)
    # 口は細い線だけ。端へ行くほど細くする
    mz=t.M('MULTIPLY_ADD',t.M('MULTIPLY',ax,ax),1.5,info['mouth'][1]);wd=t.M('MULTIPLY',t.M('SUBTRACT',1.,t.M('DIVIDE',ax,.0185),clamp=True),.0011);ln=t.M('MULTIPLY',t.M('MULTIPLY',t.step(t.M('SUBTRACT',wd,t.M('ABSOLUTE',t.M('SUBTRACT',z,mz))),0.,.00025),t.M('LESS_THAN',ax,.0185)),front);c=t.mix(ln,c,srgb('7a3038'))
    # 頭皮は髪色
    sv=t.step(t.at('scalpv'),.42,.05);hc=cel(t,srgb(HAIRC[ch][0]),srgb(HAIRC[ch][1]),headnor(t,ch,info['headz']),thr=.4,rim=0);return t.emit(t.mix(sv,c,hc))
def cloth(ch,k,lit,shade,trim,tshade,num=None):
    t=T(f'{ch}_{k}T');e=t.step(t.at('edge'),1.,.03);L,D=t.mix(e,trim,lit),t.mix(e,tshade,shade)
    if num:
        im=N(t.t,'TexImage');im.image=bpy.data.images.load(num);im.extension='CLIP';u=N(t.t,'UVMap');u.uv_map='UVMap';t.t.links.new(u.outputs[0],im.inputs[0]);m=t.M('MULTIPLY',im.outputs[1],t.M('GREATER_THAN',t.at('back'),.5));L,D=t.mix(m,L,trim),t.mix(m,D,tshade)
    return t.emit(cel(t,L,D,thr=.34,rim=.5,rimw=.2))
KITC=dict(hero=dict(shirt=('e8343a','9c1b38'),trim=('fbf6ee','b9b3cc'),shorts=('3b3f55','20223a'),strim=('e8343a','9c1b38'),socks=('e8343a','9c1b38'),boots=('f4f2f0','aaa6c4')),
          opp=dict(shirt=('2f6be0','1d3a96'),trim=('f6f8fc','a9b2d6'),shorts=('eef1f8','a4acd0'),strim=('2f6be0','1d3a96'),socks=('2f6be0','1d3a96'),boots=('454a60','262941')))
def eyes(ch,o):
    """眼球の元の位置から角度を計算し、白目・虹彩・瞳・光を塗り分ける"""
    v=np.array([q.co for q in o.data.vertices]);p=v[v[:,0]>0];c=(p.min(0)+p.max(0))/2;rad=(p[:,0].max()-p[:,0].min())/2;cy=p[:,1].max()-0*rad
    fy=p[:,1].min();cy=fy+rad*1.06
    t=T(ch+'_eyeT');x,y,z=t.xyz(t.at('rp',True));sx=t.M('SIGN',x);ax=t.M('ABSOLUTE',x);u=t.M('DIVIDE',t.M('SUBTRACT',ax,float(c[0])),rad);w=t.M('DIVIDE',t.M('SUBTRACT',z,float(c[2])),rad)
    e=lambda cx,cz,rx,rz:t.M('SQRT',t.M('ADD',t.M('POWER',t.M('DIVIDE',t.M('SUBTRACT',u,cx),rx),2.),t.M('POWER',t.M('DIVIDE',t.M('SUBTRACT',w,cz),rz),2.)))
    inside=lambda d:t.M('SUBTRACT',1.,t.step(d,1.,.05));I=e(0.,0.,.54,.60);col=t.mix(t.step(w,.26,.03),srgb('fbfaf8'),srgb('b8b4cc'))
    ir=t.mix(t.step(w,-.12,.20),srgb('b0683a'),srgb('4a2620'));ir=t.mix(inside(e(0.,.02,.25,.30)),ir,srgb('1a0f14'));ir=t.mix(t.step(I,.86,.04),ir,srgb('241418'));col=t.mix(inside(I),col,ir)
    # 光は左右とも同じ側に入れる
    u2=t.M('MULTIPLY',u,sx);hl=t.M('SQRT',t.M('ADD',t.M('POWER',t.M('DIVIDE',t.M('SUBTRACT',u2,.20),.17),2.),t.M('POWER',t.M('DIVIDE',t.M('SUBTRACT',w,.20),.17),2.)));return t.emit(t.mix(inside(hl),col,(1,1,1)))
def alpha_ink(name,img,c,thr=.30,zmin=None):
    t=T(name);i=N(t.t,'TexImage');i.image=bpy.data.images.load(img,check_existing=True);e=N(t.t,'Emission');e.inputs[0].default_value=(*c,1);tr=N(t.t,'BsdfTransparent');mx=N(t.t,'MixShader');k=t.M('GREATER_THAN',i.outputs[1],thr);k=k if zmin is None else t.M('MULTIPLY',k,t.M('GREATER_THAN',t.xyz(t.at('rp',True))[2],zmin));t.put(k,mx.inputs[0]);t.t.links.new(tr.outputs[0],mx.inputs[1]);t.t.links.new(e.outputs[0],mx.inputs[2]);t.t.links.new(mx.outputs[0],t.o.inputs[0]);return t.m
def hair_mesh(ch,o,seed,info):
    """テストHの髪（1本ずつの毛流れ）から代表の毛を選び、束（先のとがった房）に置き換える"""
    cu=o.data;M=6;Q=np.empty(len(cu.points)*3,'f4');cu.position_data.foreach_get('vector',Q);Q=Q.reshape(-1,M,3);R=np.random.default_rng(seed);from scipy.spatial import cKDTree
    # 間隔をあけて選ぶ
    idx=R.permutation(len(Q))[:9000];P=Q[idx,0];keep=[];tr=[]
    for i in range(len(P)):
        if all(np.sum((P[i]-P[j])**2)>.0125**2 for j in keep):keep.append(i)
    G=Q[idx][keep];nb=cKDTree(Q[idx,0]).query(G[:,0],k=14)[1];G=Q[idx][nb].mean(1)*.8+G*.2+0 # 近くの毛の平均で流れをそろえる
    c=np.array(info['hc']);V=[];F=[];K=5
    for g in G:
        L=np.linalg.norm(g[-1]-g[0])
        if L<.006:continue
        fr=float(smooth(-g[0,1],-c[1]+.045,-c[1]+.075));s=(1.12+.3*R.random())*(1-.34*fr);d=np.gradient(g,axis=0);wd=min(.0135,.0055+L*.25)*R.uniform(.85,1.2);k0=len(V)
        g=g[0]+(g-g[0])*s
        for m in range(M):
            f=d[m]/np.linalg.norm(d[m]);nn=g[m]-c;nn/=np.linalg.norm(nn);sd_=np.cross(f,nn);sd_/=np.linalg.norm(sd_)+1e-9;up=np.cross(sd_,f);u=m/(M-1);h=wd*(1-u**1.7)*(.85+.5*u)+.00005
            for q in range(K):an=2*np.pi*q/K+np.pi/2;V.append(g[m]+sd_*h*np.cos(an)+up*(h*.5*np.sin(an)+.0012))
        for m in range(M-1):
            for q in range(K):F.append((k0+m*K+q,k0+m*K+(q+1)%K,k0+(m+1)*K+(q+1)%K,k0+(m+1)*K+q))
        F.append(tuple(k0+(M-1)*K+q for q in range(K)))
    me=bpy.data.meshes.new(ch+'_tuft');me.from_pydata([tuple(v) for v in V],[],F);me.update();h=link(bpy.data.objects.new(ch+'_tuft',me));import bmesh
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    x=me.attributes.new('rp','FLOAT_VECTOR','POINT');x.data.foreach_set('vector',np.array(V,'f4').ravel())
    t=T(ch+'_tuftT');c2=cel(t,srgb(HAIRC[ch][0]),srgb(HAIRC[ch][1]),headnor(t,ch,-9.),thr=.42,rim=0)
    # 髪のつやは頭の高さで帯状に入れる
    z=t.xyz(t.at('rp',True))[2];zz=info['top']-.040;nz=N(t.t,'TexNoise');nz.inputs['Scale'].default_value=95;t.put(t.at('rp',True),nz.inputs['Vector']);b=t.M('ABSOLUTE',t.M('SUBTRACT',t.M('MULTIPLY_ADD',nz.outputs[0],.020,-.010),t.M('SUBTRACT',z,zz)));g=N(t.t,'NewGeometry');fc=t.step(t.V('DOT_PRODUCT',g.outputs['Normal'],tuple(LDIR)),.35,.03);c2=t.mix(t.M('MULTIPLY',t.M('MULTIPLY',t.M('SUBTRACT',1.,t.step(b,.0045,.0006)),fc),.75),c2,srgb('7f78a8' if ch=='hero' else 'a9785a'))
    me.materials.append(t.emit(c2));print('髪の房',ch,len(V)//30);return h
def outline(o,th,m,vg=None):
    """輪郭線：外へふくらませて裏返した殻（背面法）"""
    o.data.materials.append(m);q=o.modifiers.new('ink','SOLIDIFY');q.thickness=th;q.offset=1;q.use_flip_normals=True;q.use_rim=False;q.material_offset=len(o.data.materials)-1;q.use_quality_normals=True
    if vg:q.vertex_group=vg;q.thickness_vertex_group=0
# ---------- カメラ ----------
c=bpy.data.cameras.new('c');co=link(bpy.data.objects.new('c',c));sc.camera=co;c.sensor_fit='VERTICAL';c.sensor_height=36;c.sensor_width=20.25;c.clip_end=400;co.rotation_mode='QUATERNION'
def setcam(f):k=camf(f);co.location=k['p'];co.rotation_quaternion=(Vector(k['q'])-Vector(k['p'])).to_track_quat('-Z','Y');c.lens=float(k['lens']);return k
def samp(a,x):
    x=float(np.clip(x*60,0,len(a)-1.001));i=int(x);return a[i]*(1-x+i)+a[i+1]*(x-i)
k=camf(n//2);PX=lambda p:np.linalg.norm(np.array(p)-np.array(k['p']))*20.25/k['lens']/1080  # 1080幅での1画素の長さ
# ---------- 人物 ----------
ACT=[]
for ch,tk in cast:
    P=make(ch);z=np.load(S+f'cache/{tk}.npz');rig=P['rig'];B=P['body'];bv=np.array([q.co for q in B.data.vertices]);hz=rig.data.bones['Head'].head_local.z
    mj=[q.co for q in B.data.vertices if abs(q.co.x)<.0035 and hz-.05<q.co.z<hz and q.co.y<-.12];mj=np.array(mj);mj=mj[np.argsort(mj[:,2])]
    info=dict(headz=hz-.045,hc=(0,bv[bv[:,2]>hz+.05][:,1].mean(),hz+.055),top=bv[:,2].max());np.save(OUT+f'mouth_{ch}.npy',mj)
    em=B.vertex_groups;info['mouth']=json.loads(opt.get('mouth_'+ch,'null')) or None
    if not info['mouth']:   # 唇の合わせ目：前面の縦断面で y が奥へくぼむ所
        zs=np.linspace(hz-.041,hz-.014,60);fr=np.array([mj[np.abs(mj[:,2]-q)<.0022][:,1].min() if (np.abs(mj[:,2]-q)<.0022).any() else np.nan for q in zs]);b=fr[~np.isnan(fr)];zz=zs[~np.isnan(fr)];dent=[(min(b[:i].min(),b[:i].min())*0+b[i]-(b[max(0,i-8):i].min()+b[i+1:i+9].min())/2,i) for i in range(6,len(b)-6)];i=max(dent)[1];info['mouth']=(float(b[i]),float(zz[i]));print('口',ch,info['mouth'],hz)
    P['collider'].hide_render=True;rig.hide_render=True;P['hair'].hide_render=True;hemz=np.array([v.co.z for v in P['shirt'].data.vertices]).min();SW=None;px=PX(SH.sk(tk,'Spine1',tm(n//2)));im=ink('ink_'+ch);tot={}
    for q,o in list(P.items()):
        if q in('collider','rig','hair'):continue
        for m in list(o.modifiers):o.modifiers.remove(m)
        o.parent=None;o.matrix_world=Matrix();x=o.data.attributes.new('rp','FLOAT_VECTOR','POINT');rp=np.array([v.co for v in o.data.vertices],'f4');x.data.foreach_set('vector',rp.ravel())
        if q=='body': # 目と口のまわりには殻を作らない（線のにじみ防止）
            ec=np.array([e_.co for e_ in P['eyes'].data.vertices]);ey=ec[ec[:,0]>0].mean(0);A=np.abs(rp[:,0]);fw=np.minimum(np.hypot(A/1.5,rp[:,2]-info['mouth'][1])/.014,np.hypot((A-ey[0])/1.2,rp[:,2]-ey[2])/.015);fw=np.where(rp[:,1]<ey[1]+.02,smooth(fw,.8,1.2),1);g=o.vertex_groups.new(name='inkw')
            for i,w in enumerate(fw):g.add([i],float(w),'REPLACE')
        if q=='shorts':
            import bmesh
            SW=np.clip((rp[:,2]-hemz+.01)/.02,0,1);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.delete(bm,geom=[w for w in bm.faces if w.calc_center_median().z>hemz+.085],context='FACES_ONLY');bm.to_mesh(o.data);bm.free()
        if q in('body','shirt','shorts','clothes','eyes'):m=o.modifiers.new('s','SUBSURF');m.levels=m.render_levels=1
        K=KITC[ch];C2=lambda n_:(srgb(K[n_][0]),srgb(K[n_][1]));num=S+f'num_{ch}.png'
        ms={'body':lambda:skin(ch,info),'eyes':lambda:eyes(ch,o),'eyebrows':lambda:alpha_ink(ch+'_brow',MH+f'eyebrows/{CASTB[ch]}/{CASTB[ch]}.png',srgb('2a2030')),'eyelashes':lambda:alpha_ink(ch+'_lash',MH+'eyelashes/eyelashes01/eyelashes01.png',INK,.10,float(rp[:,2].mean())),'shirt':lambda:cloth(ch,q,*C2('shirt'),*C2('trim'),num),'shorts':lambda:cloth(ch,q,*C2('shorts'),*C2('strim')),'socks':lambda:cloth(ch,q,*C2('socks'),*C2('trim')),'clothes':lambda:(lambda t:t.emit(cel(t,*C2('boots'),thr=.34)))(T(ch+'_bootT'))}
        CASTB=dict(hero='eyebrow012',opp='eyebrow009');o.data.materials.clear();o.data.materials.append(ms[q]());o.data.polygons.foreach_set('material_index',[0]*len(o.data.polygons));tot[q]=z[q]
        if q in('body','shirt','shorts','socks','clothes'):outline(o,px*(3.6 if ch=='hero' else 3.0),im,'inkw' if q=='body' else None)
    h=hair_mesh(ch,P['hair'],3,info);outline(h,px*2.6,im);h.visible_shadow=False;h.rotation_mode='QUATERNION';ACT.append((ch,P,tot,z['hair'],h,SW,Vector(info['hc'])))
def pose(f):
    ta=tm(two(f))
    for ch,P,tot,hm,h,SW,hc in ACT:
        for q,z in tot.items():
            me=P[q].data;v=samp(z,ta);me.vertices.foreach_set('co',v.astype('f4').ravel());me.update()
            if q=='shorts':nn=np.empty(len(v)*3,'f4');me.vertices.foreach_get('normal',nn);v=v-nn.reshape(-1,3)*(.011*SW)[:,None];me.vertices.foreach_set('co',v.astype('f4').ravel());me.update()
        M=samp(hm,ta);u,_,vt=np.linalg.svd(M[:3,:3]);X=Matrix((u@vt).tolist()).to_4x4();X.translation=Vector(M[:3,3]);h.matrix_world=X;w=X@hc
        for q in HC[ch]:
            for i in range(3):q.inputs[i].default_value=w[i]
if LAY=='ch':
    l=bpy.data.lights.new('sun','SUN');l.energy=math.pi;l.angle=0.;l.use_shadow=True;so=link(bpy.data.objects.new('sun',l));so.rotation_euler=LDIR.to_track_quat('Z','Y').to_euler();r.film_transparent=True
# ---------- 背景 ----------
else:
    bl=[o for ch,P,*_ in ACT for o in P.values()]+[x[4] for x in ACT]
    for o in bl:o.hide_render=True
    def field(name,gain):
        t=T(name);g=N(t.t,'NewGeometry');col=field_color(t.t,g.outputs['Position'])
        for q in t.t.nodes:
            if q.type=='VALTORGB':q.color_ramp.interpolation='CONSTANT';q.color_ramp.elements[0].position=0;q.color_ramp.elements[1].position=.52;q.color_ramp.elements[0].color=(*srgb('2f7d4a'),1);q.color_ramp.elements[1].color=(*srgb('388a4e'),1)
            if q.type=='TEX_NOISE':q.inputs['Detail'].default_value=1
        d=t.V('LENGTH',g.outputs['Position']);far=t.M('MULTIPLY',t.step(d,42.,18.),.62);col=t.mix(far,col,srgb('16324a'));hs=N(t.t,'HueSaturation');hs.inputs['Value'].default_value=gain;t.put(col,hs.inputs['Color']);return t.emit(hs.outputs[0])
    gr=ground();gr.data.materials[0]=field('fieldT',1.);surroundings();lights(0);net=goal();bg=sky(1.)
    flat=dict(leaf='14233a',bark='141a2c',steel='56608a',pole='3a4568',wall='1c2340',glass='222b4c',post='e9eef8',netm='7f8db0')
    for m in bpy.data.materials:
        if m.name in flat:
            t=m.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');e=t.nodes.new('ShaderNodeEmission');e.inputs[0].default_value=(*srgb(flat[m.name]),1);t.links.new(e.outputs[0],o.inputs[0])
        elif m.name.startswith(('lamp','win','st0','st1')):e=m.node_tree.nodes['Emission'];e.inputs[1].default_value={'lamp':9.,'win':1.15}.get(m.name[:4] if m.name[0]=='l' else m.name[:3],8.)
    q=np.linspace(0,2*np.pi,65);meshobj('far',[(115*np.cos(x),115*np.sin(x),z) for x in q for z in(0,9.5)],[(2*i,2*i+2,2*i+3,2*i+1) for i in range(64)],emis('farm',srgb('1c2340'),1.))   # 遠くの木立（家のすき間をふさぐ）
    t=sc.world.node_tree
    for q in t.nodes:
        if q.type=='VALTORGB':
            for x,(p,h) in zip(q.color_ramp.elements,((0,'e58a6a'),(.05,'d9776f'),(.12,'9a5a86'),(.24,'4a4488'),(.48,'222a66'),(1,'121845'))):x.position=p;x.color=(*srgb(h),1)
        if q.type=='MAP_RANGE' and abs(q.inputs['From Max'].default_value-.75)<1e-4:q.inputs['From Min'].default_value=.53;q.inputs['From Max'].default_value=.56;q.inputs['To Max'].default_value=.42   # 雲も塗り分け
        if q.type=='MIX':q.inputs[7].default_value=(*srgb('7a5a94'),1)
    R=np.random.default_rng(4);q=R.uniform(0,2*np.pi,420);e=np.arcsin(R.uniform(.22,1,420));D=np.stack([np.cos(e)*np.cos(q),np.cos(e)*np.sin(q),np.sin(e)],1);V=[];F=[]
    for d in D:
        s=np.cross(d,[0,0,1.]);s/=np.linalg.norm(s)+1e-9;u=np.cross(s,d);w=R.choice([.16,.24,.36],p=[.6,.3,.1]);i=len(V);V+=[d*300+s*w,d*300+u*w,d*300-s*w,d*300-u*w];F.append((i,i+1,i+2,i+3))
    meshobj('stars',V,F,emis('star',(.85,.9,1),1.))
    if sd['ball']:bo=ball();t=T('ballT');bo.data.materials[0]=t.emit(t.mix(t.at('pent'),srgb('f4f4f8'),srgb('2a2a3c')));bo.rotation_mode='QUATERNION'
    SHD=[]
    if CUT!='A': # 接地の影：主光の向きに地面へつぶした人物の形。芝の色を暗くするだけ
        sm_=field('fieldS',.52);gt=emis('tuft',srgb('4fa35c'),1.);R=np.random.default_rng(9)
        for ch,P,tot,*_ in ACT:
            for q in('body','shirt','shorts','socks','clothes'):o=bpy.data.objects.new(f's_{ch}_{q}',P[q].data.copy());link(o);o.data.materials.clear();o.data.materials.append(sm_);SHD.append((o,tot[q]))
        ks=[camf(f) for f in(0,n//2,n)];cs=np.array([x['p'][:2] for x in ks]);pt=R.uniform(-9,9,(5200,2))+cs[1];obs=[patch(f'gt{i}',.16,9,.05,.010,30+i,gt) for i in range(4)];scatter('tufts',np.column_stack([pt,np.zeros(len(pt))]),obs)
    def shadow(f):
        for o,z in SHD:v=samp(z,tm(two(f)));p=v-np.outer(v[:,2]/LDIR.z,np.array(LDIR));p[:,2]=.004;o.data.vertices.foreach_set('co',p.astype('f4').ravel());o.data.update()
# ---------- 描画 ----------
r.engine='BLENDER_EEVEE';ee=sc.eevee;ee.taa_render_samples=int(opt.get('s',12 if LAY=='ch' else 6));ee.use_shadows=LAY=='ch';ee.shadow_ray_count=1;ee.shadow_step_count=2;ee.use_raytracing=False;ee.gi_diffuse_bounces=0
sc.view_settings.view_transform='Standard';sc.view_settings.look='None';r.resolution_x=W;r.resolution_y=W*16//9;r.resolution_percentage=100;r.fps=FPS;r.use_motion_blur=False;r.use_compositing=False;r.use_sequencer=False
im=r.image_settings;im.file_format='PNG' if LAY=='ch' else 'OPEN_EXR';im.color_mode='RGBA' if LAY=='ch' else 'RGB';im.color_depth='8' if LAY=='ch' else '16'
for f in range(F0,F1,ST):
    fp=f"{OUT}{CUT}_{LAY}_{f:04d}.{'png' if LAY=='ch' else 'exr'}"
    if (f//ST)%MOD[0]!=MOD[1] or (os.path.exists(fp) and 'force' not in opt):continue
    t0=time.time();setcam(f)
    if LAY=='ch':pose(f);print('pose',round(time.time()-t0,2))
    else:
        if SHD:shadow(f)
        if sd['ball']:p,q=SH.ball(sd['ball'],tm(two(f)));bo.location=p;bo.rotation_quaternion=q[[3,0,1,2]]
    r.filepath=fp;bpy.ops.render.render(write_still=True);print('FRAME',CUT,LAY,f,round(time.time()-t0,2),flush=True)
