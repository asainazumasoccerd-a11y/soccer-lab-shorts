# 夕暮れの照明つきグラウンド。すべて形状と計算で作る（写真は使わない）
from chars import *
R0=np.random.default_rng(7)
def link(o):bpy.context.scene.collection.objects.link(o);return o
def meshobj(n,V,F,mat=None,smooth_=False):
    m=bpy.data.meshes.new(n);m.from_pydata([tuple(v) for v in V],[],[tuple(f) for f in F]);o=link(bpy.data.objects.new(n,m))
    if mat:m.materials.append(mat)
    if smooth_:m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    return o
LINES_EXPR=None
def field_color(t,pos):
    """世界座標 → 芝の色（刈り目・ムラ・白線）。芝の葉と地面で同じ計算を使う"""
    sx=N(t,'SeparateXYZ');t.links.new(pos,sx.inputs[0])
    def M(op,a,b=None,c=None):
        n=N(t,'Math');n.operation=op
        for i,v in enumerate((a,b,c)):
            if v is None:continue
            if isinstance(v,(int,float)):n.inputs[i].default_value=v
            else:t.links.new(v,n.inputs[i])
        return n.outputs[0]
    x,y=sx.outputs[0],sx.outputs[1]
    nz=N(t,'TexNoise');nz.inputs['Scale'].default_value=.55;nz.inputs['Detail'].default_value=5;t.links.new(pos,nz.inputs['Vector'])
    st=M('GREATER_THAN',M('SINE',M('MULTIPLY',y,math.pi/4)),0)
    r=N(t,'ValToRGB');r.color_ramp.elements[0].position=.3;r.color_ramp.elements[1].position=.72;r.color_ramp.elements[0].color=(.022,.062,.012,1);r.color_ramp.elements[1].color=(.055,.125,.022,1);t.links.new(nz.outputs[0],r.inputs[0])
    h=N(t,'HueSaturation');t.links.new(r.outputs[0],h.inputs['Color']);t.links.new(M('MULTIPLY_ADD',st,.28,.86),h.inputs['Value'])
    w=None
    def line(d,half=.055):
        nonlocal w;q=M('LESS_THAN',M('ABSOLUTE',d),half);w=q if w is None else M('MAXIMUM',w,q)
    # ペナルティエリア・ゴールライン・センターサークル風の弧（少年用グラウンド）
    GY=18.;line(M('SUBTRACT',y,GY));line_area=[]
    def seg(d,lo,hi,c,half=.055):
        nonlocal w;q=M('MULTIPLY',M('LESS_THAN',M('ABSOLUTE',d),half),M('MULTIPLY',M('GREATER_THAN',c,lo),M('LESS_THAN',c,hi)));w=M('MAXIMUM',w,q)
    seg(M('SUBTRACT',y,GY-9),-11.05,11.05,x);seg(M('SUBTRACT',x,11),GY-9,GY,y);seg(M('SUBTRACT',x,-11),GY-9,GY,y)
    d=M('SQRT',M('ADD',M('POWER',x,2),M('POWER',M('SUBTRACT',y,-11.),2)));line(M('SUBTRACT',d,7.));line(M('SUBTRACT',y,-11.))
    n2=N(t,'TexNoise');n2.inputs['Scale'].default_value=30;t.links.new(pos,n2.inputs['Vector']);w=M('MULTIPLY',w,M('MULTIPLY_ADD',n2.outputs[0],.5,.55))
    mx=N(t,'Mix');mx.data_type='RGBA';mx.inputs[7].default_value=(.62,.64,.62,1);t.links.new(w,mx.inputs[0]);t.links.new(h.outputs[0],mx.inputs[6]);return mx.outputs[2]
def grass_mat():
    m,t,b,o=new_mat('blade');g=N(t,'NewGeometry');c=field_color(t,g.outputs['Position']);a=N(t,'Attribute');a.attribute_name='h'
    h=N(t,'HueSaturation');t.links.new(c,h.inputs['Color']);r=N(t,'Attribute');r.attribute_name='rnd'
    v=N(t,'Math');v.operation='MULTIPLY_ADD';v.inputs[1].default_value=1.1;v.inputs[2].default_value=.35;t.links.new(a.outputs['Fac'],v.inputs[0]);v2=N(t,'Math');v2.operation='MULTIPLY';t.links.new(v.outputs[0],v2.inputs[0]);t.links.new(r.outputs['Fac'],v2.inputs[1]);t.links.new(v2.outputs[0],h.inputs['Value'])
    t.links.new(h.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.33;b.inputs['Specular IOR Level'].default_value=.30
    tr=N(t,'BsdfTranslucent');t.links.new(h.outputs[0],tr.inputs[0]);mx=N(t,'MixShader');mx.inputs[0].default_value=.3;t.links.new(b.outputs[0],mx.inputs[1]);t.links.new(tr.outputs[0],mx.inputs[2]);t.links.new(mx.outputs[0],o.inputs[0]);return m
def patch(name,size,n,h,w,seed,mat):
    R=np.random.default_rng(seed);p=R.uniform(-size/2,size/2,(n,2));a=R.uniform(0,2*np.pi,n);L=h*R.uniform(.55,1.15,n);b=R.uniform(.15,.75,n)*L;ww=w*R.uniform(.7,1.2,n);d=np.stack([np.cos(a),np.sin(a)],1);s=np.stack([-d[:,1],d[:,0]],1);V=[];H=[]
    for u,k in((0,1),(.5,.85),(.85,.45)):
        c=p+d*(b*u*u)[:,None];z=L*u*(1-.18*u)
        for g in(-1,1):V.append(np.column_stack([c+s*(ww*k*g/2)[:,None],z]));H.append(np.full(n,u))
    V.append(np.column_stack([p+d*b[:,None],L*.82]));H.append(np.ones(n))
    V=np.array(V).transpose(1,0,2).reshape(-1,3);H=np.array(H).T.ravel();k=np.arange(n)[:,None]*7;F=np.concatenate([k+[0,1,3,2],k+[2,3,5,4]]);Tt=k+[4,5,6]
    m=bpy.data.meshes.new(name);m.from_pydata(V.tolist(),[],F.tolist()+Tt.tolist());m.materials.append(mat);x=m.attributes.new('h','FLOAT','POINT');x.data.foreach_set('value',H.astype('f4'));x=m.attributes.new('rnd','FLOAT','POINT');x.data.foreach_set('value',np.repeat(R.uniform(.78,1.2,n),7).astype('f4'));m.polygons.foreach_set('use_smooth',[True]*len(m.polygons));return bpy.data.objects.new(name,m)
def scatter(name,pts,objs):
    """点群に芝のかたまりを複製配置（ジオメトリノード）"""
    col=bpy.data.collections.new(name+'_src')
    for o in objs:col.objects.link(o)
    me=bpy.data.meshes.new(name);me.from_pydata(pts.tolist(),[],[]);o=link(bpy.data.objects.new(name,me));g=bpy.data.node_groups.new(name,'GeometryNodeTree');g.interface.new_socket('G',in_out='INPUT',socket_type='NodeSocketGeometry');g.interface.new_socket('G',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    i=g.nodes.new('NodeGroupInput');u=g.nodes.new('NodeGroupOutput');mp=g.nodes.new('GeometryNodeMeshToPoints');ip=g.nodes.new('GeometryNodeInstanceOnPoints');ci=g.nodes.new('GeometryNodeCollectionInfo');ci.inputs[0].default_value=col;ci.inputs[1].default_value=True;ci.inputs[2].default_value=True;ip.inputs['Pick Instance'].default_value=True
    rv=g.nodes.new('FunctionNodeRandomValue');rv.data_type='INT';rv.inputs['Min'].default_value=0;rv.inputs['Max'].default_value=3;ml=g.nodes.new('ShaderNodeMath');ml.operation='MULTIPLY';ml.inputs[1].default_value=math.pi/2;cx=g.nodes.new('ShaderNodeCombineXYZ')
    ri=g.nodes.new('FunctionNodeRandomValue');ri.data_type='INT';ri.inputs['Min'].default_value=0;ri.inputs['Max'].default_value=len(objs)-1;ri.inputs['Seed'].default_value=5
    L=g.links.new;L(i.outputs[0],mp.inputs[0]);L(mp.outputs[0],ip.inputs[0]);L(ci.outputs[0],ip.inputs['Instance']);L(rv.outputs[0],ml.inputs[0]);L(ml.outputs[0],cx.inputs[2]);L(cx.outputs[0],ip.inputs['Rotation']);L(ri.outputs[0],ip.inputs['Instance Index']);L(ip.outputs[0],u.inputs[0]);md=o.modifiers.new('g','NODES');md.node_group=g;return o
def ground():
    m,t,b,o=new_mat('ground');g=N(t,'NewGeometry');c=field_color(t,g.outputs['Position']);h=N(t,'HueSaturation');h.inputs['Value'].default_value=.62;t.links.new(c,h.inputs['Color']);t.links.new(h.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.95;b.inputs['Specular IOR Level'].default_value=.1
    return meshobj('ground',[(-90,-90,0),(90,-90,0),(90,90,0),(-90,90,0)],[(0,1,2,3)],m)
def emis(n,c,e):
    m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');x=t.nodes.new('ShaderNodeEmission');x.inputs[0].default_value=(*c,1);x.inputs[1].default_value=e;t.links.new(x.outputs[0],o.inputs[0]);return m
def box(c,s):
    c,s=np.array(c),np.array(s)/2;V=[c+s*[a,b,d] for a in(-1,1) for b in(-1,1) for d in(-1,1)];return V,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
def boxes(n,L,mat):
    V=[];F=[]
    for c,s in L:v,f=box(c,s);F+=[[i+len(V) for i in q] for q in f];V+=v
    return meshobj(n,V,F,mat)
def tube(n,P,r,mat,k=10):
    V=[];F=[]
    for a,b in P:
        a,b=np.array(a,float),np.array(b,float);d=b-a;d/=np.linalg.norm(d);u=np.cross(d,[.3,.5,.81]);u/=np.linalg.norm(u);v=np.cross(d,u);i0=len(V)
        for e in(a,b):V+=[e+r*(np.cos(q)*u+np.sin(q)*v) for q in np.linspace(0,2*np.pi,k,endpoint=False)]
        F+=[(i0+i,i0+(i+1)%k,i0+k+(i+1)%k,i0+k+i) for i in range(k)]
    return meshobj(n,V,F,mat,True)
MASTS=[(-24,-20),(-24,16),(24,-20),(24,16)]
def lights(power=1.):
    """照明塔4本。見える灯具と、実際に照らす光を別に置く（ノイズを減らすため）"""
    st=simple_mat('steel',(.25,.26,.28),.5);O=[]
    for i,(x,y) in enumerate(MASTS):
        tube(f'mast{i}',[((x,y,0),(x,y,13))],.13,st);d=np.array([-x,-y*.6,-9.]);d/=np.linalg.norm(d)
        lm=emis(f'lamp{i}',(1,.93,.80),55);L=[]
        for a in range(4):
            for b in range(2):L.append(((x*.985,y+(a-1.5)*.85,12.6+b*.75),(.08,.55,.42)))
        o=boxes(f'lampbox{i}',L,lm);o.visible_diffuse=o.visible_glossy=True;o.visible_shadow=False;o['lamp']=1
        l=bpy.data.lights.new(f'key{i}','AREA');l.shape='RECTANGLE';l.size=3.2;l.size_y=1.4;l.energy=15000*power;l.color=(1,.92,.80);l.spread=2.2;q=link(bpy.data.objects.new(f'key{i}',l));q.location=(x*.97,y,13);q.rotation_euler=Vector(-np.array([x*.97,y*.75,13.])+np.array([0,2.,0])).to_track_quat('-Z','Y').to_euler();q.visible_camera=False;O.append(q)
    return O
def sky(st=1.):
    """日没後の空：地平線の橙から濃紺へ＋薄い雲"""
    w=bpy.data.worlds.new('sky');bpy.context.scene.world=w;t=w.node_tree;bg=t.nodes.get('Background') or t.nodes.new('ShaderNodeBackground');c=N(t,'TexCoord');s=N(t,'SeparateXYZ');t.links.new(c.outputs['Generated'],s.inputs[0])
    r=N(t,'ValToRGB');e=r.color_ramp;e.interpolation='B_SPLINE';P=[(0,(.10,.075,.09)),(.03,(.62,.25,.10)),(.09,(.40,.22,.19)),(.2,(.10,.14,.27)),(.45,(.028,.06,.17)),(1,(.010,.024,.085))]
    while len(e.elements)<len(P):e.elements.new(.5)
    for x,(p,q) in zip(e.elements,P):x.position=p;x.color=(*q,1)
    # 夕焼けは西(+Y,-X寄り)だけ強く
    dt=N(t,'VectorMath');dt.operation='DOT_PRODUCT';dt.inputs[1].default_value=(-.45,.89,0);t.links.new(c.outputs['Generated'],dt.inputs[0]);wm=N(t,'MapRange');wm.inputs['From Min'].default_value=-1;wm.inputs['From Max'].default_value=1;wm.inputs['To Min'].default_value=.12;wm.inputs['To Max'].default_value=0;t.links.new(dt.outputs['Value'],wm.inputs[0]);ad=N(t,'Math');ad.operation='ADD';t.links.new(s.outputs[2],ad.inputs[0]);t.links.new(wm.outputs[0],ad.inputs[1]);t.links.new(ad.outputs[0],r.inputs[0])
    mp=N(t,'Mapping');mp.inputs['Scale'].default_value=(1.2,1.2,6);t.links.new(c.outputs['Generated'],mp.inputs[0]);n=N(t,'TexNoise');n.inputs['Scale'].default_value=2.3;n.inputs['Detail'].default_value=8;n.inputs['Distortion'].default_value=.6;t.links.new(mp.outputs[0],n.inputs['Vector']);cr=N(t,'MapRange');cr.inputs['From Min'].default_value=.48;cr.inputs['From Max'].default_value=.75;cr.inputs['To Max'].default_value=.6;t.links.new(n.outputs[0],cr.inputs[0])
    cc=N(t,'Mix');cc.data_type='RGBA';cc.inputs[7].default_value=(.16,.12,.17,1);t.links.new(cr.outputs[0],cc.inputs[0]);t.links.new(r.outputs[0],cc.inputs[6]);t.links.new(cc.outputs[2],bg.inputs[0]);bg.inputs[1].default_value=st;return bg
def tree(seed,mat,bark,x,y,h):
    R=np.random.default_rng(seed);K=5200;blobs=[(np.array([R.normal(0,.17)*h,R.normal(0,.17)*h,h*R.uniform(.42,.92)]),h*R.uniform(.12,.22)) for _ in range(16)];V=[];F=[]
    for i in range(K):
        c,r=blobs[R.integers(16)];d=R.normal(size=3);d/=np.linalg.norm(d);p=c+d*r*R.uniform(.7,1.05);u=R.normal(size=3);u/=np.linalg.norm(u);v=np.cross(u,d);s=h*.022*R.uniform(.6,1.4);k=len(V);V+=[p-u*s,p+v*s*.7,p+u*s,p-v*s*.7];F.append((k,k+1,k+2,k+3))
    o=meshobj(f'tree{seed}',np.array(V)+[x,y,0],F,mat);tube(f'trunk{seed}',[((x,y,0),(x,y,h*.6))],h*.022,bark,8)
def surroundings():
    """防球ネットのポール、木立、住宅の窓明かり、街灯。被写界深度で玉ボケになる"""
    lf=simple_mat('leaf',(.018,.034,.012),.7);bk=simple_mat('bark',(.03,.022,.018),.9);R=np.random.default_rng(11);k=0
    for a in np.linspace(0,2*np.pi,46,endpoint=False):
        q=a+R.normal(0,.03);rx=38+R.uniform(-2,6);tree(100+k,lf,bk,rx*np.cos(q),rx*1.02*np.sin(q)+1,R.uniform(5,10.5)) ;k+=1
    st=simple_mat('pole',(.12,.13,.13),.6);P=[]
    for x in np.arange(-32,33,4.):P+=[((x,33,0),(x,33,5.5)),((x,-31,0),(x,-31,5.5))]
    for y in np.arange(-31,34,4.):P+=[((-31,y,0),(-31,y,5.5)),((31,y,0),(31,y,5.5))]
    for z in(2.7,5.5):P+=[((-32,33,z),(32,33,z)),((-31,-31,z),(-31,33,z)),((31,-31,z),(31,33,z)),((-32,-31,z),(32,-31,z))]
    tube('fence',P,.035,st,6)
    # 住宅と集合住宅：壁に合わせた窓を並べ、所々だけ灯す
    WV=[];WF=[];QV={k:[] for k in range(5)};DV=[]
    for i in range(40):
        a=2*np.pi*i/40+R.normal(0,.05);r=R.uniform(66,98);h=float(R.choice([5.6,6.5,8.5,11.5,17.5],p=[.34,.30,.2,.11,.05]));w=R.uniform(8,13) if h<9 else R.uniform(13,22);c=np.array([r*np.cos(a),r*np.sin(a)]);d=-c/np.linalg.norm(c);y=R.normal(0,.25);d=np.array([d[0]*np.cos(y)-d[1]*np.sin(y),d[0]*np.sin(y)+d[1]*np.cos(y)]);s=np.array([-d[1],d[0]]);dp=8.
        P=lambda u,v,z:np.array([*(c+s*u+d*v),z]);k=len(WV);WV+=[P(u,v,z) for u in(-w/2,w/2) for v in(-dp/2,dp/2) for z in(0,h)];WF+=[tuple(k+x for x in q) for q in((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3))]
        if h<9: # 切妻屋根
            k=len(WV);WV+=[P(-w/2-.4,-dp/2-.4,h),P(w/2+.4,-dp/2-.4,h),P(w/2+.4,dp/2+.4,h),P(-w/2-.4,dp/2+.4,h),P(-w/2-.4,0,h+1.9),P(w/2+.4,0,h+1.9)];WF+=[(k,k+1,k+5,k+4),(k+3,k+4,k+5,k+2),(k,k+4,k+3),(k+1,k+2,k+5)]
        for fl in range(int(h/2.8)):
            for u in np.arange(-w/2+1.4,w/2-1,2.6):
                z0=.9+2.8*fl;ww,hh=R.choice([.8,1.3]),R.choice([.9,1.15]);q=[P(u-ww/2,dp/2+.03,z0),P(u+ww/2,dp/2+.03,z0),P(u+ww/2,dp/2+.03,z0+hh),P(u-ww/2,dp/2+.03,z0+hh)]
                if R.random()<.36:QV[int(R.choice(5,p=[.32,.25,.2,.13,.10]))].append(q)
                else:DV.append(q)
    fl=lambda Q:([v for q in Q for v in q],[tuple(range(4*i,4*i+4)) for i in range(len(Q))])
    meshobj('houses',WV,WF,simple_mat('wall',(.075,.07,.068),.9));meshobj('wdark',*fl(DV),simple_mat('glass',(.02,.025,.035),.15))
    for i,(c,e) in enumerate((((1,.60,.26),3.2),((1,.72,.42),2.0),((1,.84,.62),4.2),((.80,.90,1),2.6),((1,.50,.20),1.1))):meshobj(f'win{i}',*fl(QV[i]),emis(f'win{i}',c,e))
    SL=[];rr=44
    for a in np.linspace(.1,2*np.pi,26,endpoint=False):SL.append(((rr*np.cos(a),rr*np.sin(a),4.2+R.uniform(-.8,1.2)),(.32,.32,.22)))
    boxes('street0',SL[::2],emis('st0',(1,.58,.22),70));boxes('street1',SL[1::2],emis('st1',(.8,.92,1),45))
GOAL_Y=18.
def goal():
    wm=simple_mat('post',(.75,.76,.77),.35);w,h,d=2.5,2.0,1.4;y=GOAL_Y;tube('goal',[((-w,y,0),(-w,y,h)),((w,y,0),(w,y,h)),((-w-.05,y,h),(w+.05,y,h))],.055,wm,16);tube('goalb',[((-w,y,h),(-w,y+.5,h)),((w,y,h),(w,y+.5,h)),((-w,y+.5,h),(-w,y+d,0)),((w,y+.5,h),(w,y+d,0)),((-w,y+d,.02),(w,y+d,.02)),((-w,y,.02),(-w,y+d,.02)),((w,y,.02),(w,y+d,.02))],.028,wm,10)
    return net_mesh()
def net_uv():
    w,h=2.5,2.0;u=np.linspace(-w,w,43);s=np.linspace(0,1,34);prof=[]
    for q in s:
        L1=.5;L2=math.hypot(.9,2.0);x=q*(L1+L2);prof.append((GOAL_Y+x,h-.0) if x<L1 else (GOAL_Y+.5+(x-L1)/L2*.9,h*(1-(x-L1)/L2)))
    return u,np.array(prof)
def net_points(hit=None,t=0):
    u,pr=net_uv();X,I=np.meshgrid(u,np.arange(len(pr)),indexing='ij');V=np.stack([X,pr[I,0],pr[I,1]],-1);nx=X/2.5;q=I/(len(pr)-1);sag=.10*(1-nx**2)*np.sin(np.pi*np.clip(q,0,1));V[...,2]-=sag*.7;V[...,1]+=sag*.4
    if hit is not None and t>0:
        hx,hz=hit;d=np.hypot(V[...,0]-hx,(V[...,2]-hz)*1.1);A=.62*np.exp(-t*2.6)*(1-np.exp(-t*30));edge=(1-nx**4)*np.sin(np.pi*np.clip(q*.94+.05,0,1))**.5
        V[...,1]+=edge*A*np.exp(-(d/.75)**2)*np.cos(t*7);V[...,1]+=edge*.09*np.exp(-t*2.2)*np.sin(d*7-t*24)*(d<t*9);V[...,2]+=edge*.05*np.exp(-t*2.2)*np.sin(d*6-t*21)*(d<t*9)
    return V
def net_mesh():
    V=net_points();a,b,_=V.shape;E=[(i*b+j,i*b+j+1) for i in range(a) for j in range(b-1)]+[(i*b+j,(i+1)*b+j) for i in range(a-1) for j in range(b)]
    m=bpy.data.meshes.new('net');m.from_pydata(V.reshape(-1,3).tolist(),E,[]);o=link(bpy.data.objects.new('net',m));g=bpy.data.node_groups.new('net','GeometryNodeTree');g.interface.new_socket('G',in_out='INPUT',socket_type='NodeSocketGeometry');g.interface.new_socket('G',in_out='OUTPUT',socket_type='NodeSocketGeometry');i=g.nodes.new('NodeGroupInput');u=g.nodes.new('NodeGroupOutput');mc=g.nodes.new('GeometryNodeMeshToCurve');cm=g.nodes.new('GeometryNodeCurveToMesh');cc=g.nodes.new('GeometryNodeCurvePrimitiveCircle');cc.inputs['Resolution'].default_value=5;cc.inputs['Radius'].default_value=.0035;sm=g.nodes.new('GeometryNodeSetMaterial');sm.inputs['Material'].default_value=simple_mat('netm',(.72,.73,.75),.6);L=g.links.new;L(i.outputs[0],mc.inputs[0]);L(mc.outputs[0],cm.inputs[0]);L(cc.outputs[0],cm.inputs[1]);L(cm.outputs[0],sm.inputs[0]);L(sm.outputs[0],u.inputs[0]);md=o.modifiers.new('n','NODES');md.node_group=g;return o
def ball(r=.103):
    """32枚パネルの一般的なボール。縫い目を実際にへこませる"""
    import bmesh
    p=(1+5**.5)/2;I=np.array([(0,a,b*p) for a in(-1,1) for b in(-1,1)]+[(a,b*p,0) for a in(-1,1) for b in(-1,1)]+[(b*p,0,a) for a in(-1,1) for b in(-1,1)],float);I/=np.linalg.norm(I[0])
    H=np.array([I[i]+I[j]+I[k] for i in range(12) for j in range(i) for k in range(j) if min(I[i]@I[j],I[j]@I[k],I[i]@I[k])>.4]);H/=np.linalg.norm(H,axis=1)[:,None]
    bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=7,radius=1);m=bpy.data.meshes.new('ball');bm.to_mesh(m);bm.free();V=np.array([v.co for v in m.vertices]);V/=np.linalg.norm(V,axis=1)[:,None]
    # 切頂二十面体の面までの距離で割り当て
    dp=.9393;dh=.9150;s=np.concatenate([V@I.T/dp,V@H.T/dh],1);o=np.sort(s,1);k=s.argmax(1);gap=o[:,-1]-o[:,-2];seam=np.exp(-(gap/.012)**2);V2=V*(r*(1-.018*seam+.006*np.minimum(gap/.12,1)))[:,None]
    m.vertices.foreach_set('co',V2.astype('f4').ravel());a=m.attributes.new('pent','FLOAT','POINT');a.data.foreach_set('value',(k<12).astype('f4'));a=m.attributes.new('seam','FLOAT','POINT');a.data.foreach_set('value',seam.astype('f4'));m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    mt,t,b,oo=new_mat('ball');at=N(t,'Attribute');at.attribute_name='pent';mx=N(t,'Mix');mx.data_type='RGBA';mx.inputs[6].default_value=(.72,.72,.70,1);mx.inputs[7].default_value=(.018,.018,.022,1);t.links.new(at.outputs['Fac'],mx.inputs[0])
    c=N(t,'TexCoord');n=N(t,'TexNoise');n.inputs['Scale'].default_value=22;n.inputs['Detail'].default_value=6;t.links.new(c.outputs['Object'],n.inputs['Vector']);mr=N(t,'MapRange');mr.inputs['From Min'].default_value=.5;mr.inputs['From Max'].default_value=.72;mr.inputs['To Max'].default_value=.4;t.links.new(n.outputs[0],mr.inputs[0]);d=N(t,'Mix');d.data_type='RGBA';d.inputs[7].default_value=(.16,.15,.07,1);t.links.new(mr.outputs[0],d.inputs[0]);t.links.new(mx.outputs[2],d.inputs[6])
    se=N(t,'Attribute');se.attribute_name='seam';e=N(t,'Mix');e.data_type='RGBA';e.inputs[7].default_value=(.05,.05,.04,1);sk=N(t,'Math');sk.operation='MULTIPLY';sk.inputs[1].default_value=.7;t.links.new(se.outputs['Fac'],sk.inputs[0]);t.links.new(sk.outputs[0],e.inputs[0]);t.links.new(d.outputs[2],e.inputs[6]);t.links.new(e.outputs[2],b.inputs['Base Color'])
    v=N(t,'TexVoronoi');v.inputs['Scale'].default_value=520;t.links.new(c.outputs['Object'],v.inputs['Vector']);bp=N(t,'Bump');bp.inputs['Strength'].default_value=.25;bp.inputs['Distance'].default_value=.0004;t.links.new(v.outputs[0],bp.inputs['Height']);t.links.new(bp.outputs[0],b.inputs['Normal']);b.inputs['Roughness'].default_value=.36;b.inputs['Coat Weight'].default_value=.3;b.inputs['Coat Roughness'].default_value=.2;m.materials.append(mt);return link(bpy.data.objects.new('ball',m))
def grass_for(cams,far=42.):
    """カメラの軌道から見える範囲にだけ芝を置く。cams=[(位置,向き,水平画角)]"""
    mat=grass_mat();near=[patch(f'gn{i}',.5,3400,.036,.0032,i,mat) for i in range(4)];mid=[patch(f'gm{i}',1.,3600,.036,.0065,10+i,mat) for i in range(3)];fa=[patch(f'gf{i}',2.,3600,.036,.016,20+i,mat) for i in range(3)]
    def vis(P,m):
        k=np.zeros(len(P),bool);D=np.full(len(P),1e9)
        for c,d,f in cams:
            q=P-np.array(c[:2]);r=np.linalg.norm(q,axis=1);dd=np.array(d[:2]);L=np.linalg.norm(dd)
            if L<.35:v=r<max(2.,c[2]*math.tan(f*1.25)+2)
            else:v=((q@(dd/L))>np.cos(min(f/2*1.15+.06,3))*r-m)|(r<m*1.2)
            k|=v;D=np.where(v,np.minimum(D,np.hypot(r,c[2])),D)
        return k,D
    def grid(s,m):
        g=np.arange(-far,far,s)+s/2;X,Y=np.meshgrid(g,g);P=np.stack([X.ravel(),Y.ravel()],1);k,D=vis(P,m);return P,k,D
    n1,n2=5.,14.
    P,k,D=grid(2.,2.);big=k&(D>=n2);S2=P[big];Mi=P[k&(D<n2)];sub=lambda Q,s:np.concatenate([Q+np.array([a,b])*s for a in(-1,1) for b in(-1,1)]) if len(Q) else np.zeros((0,2))
    Mi=sub(Mi,.5);kk,D=vis(Mi,1.);Mi,D=Mi[kk],D[kk];mm=Mi[D>=n1];ne=sub(Mi[D<n1],.25);kk,_=vis(ne,.6);ne=ne[kk];z=lambda Q:np.column_stack([Q,np.zeros(len(Q))])
    for n,Q,o in(('ga',ne,near),('gb',mm,mid),('gc',S2,fa)):
        if len(Q):scatter(n,z(Q),o)
    print('芝',len(ne),len(mm),len(S2))
