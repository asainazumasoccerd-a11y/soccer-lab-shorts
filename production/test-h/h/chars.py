# 架空の選手を組み立てる（MakeHuman の人体 → 髪・ユニフォーム・靴下・スパイク）。寸法はm、+Yの逆(-Y)が正面
import bpy,addon_utils,numpy as np,os,math,random
from mathutils import Vector,Matrix
S=__import__('os').environ.get('TESTH_WORK','/tmp/test-h/');MH=S+'mh/'
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True);addon_utils.enable('bl_ext.user_default.mpfb',default_set=True)
def new_mat(n):
    m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');b=t.nodes.new('ShaderNodeBsdfPrincipled');t.links.new(b.outputs[0],o.inputs[0]);return m,t,b,o
def N(t,k,**a):
    n=t.nodes.new('ShaderNode'+k)
    for x,v in a.items():
        if hasattr(n,x):setattr(n,x,v)
        else:n.inputs[x].default_value=v
    return n
def skin_mat(n,tex,tint,wet=.0):
    m,t,b,o=new_mat(n);i=N(t,'TexImage');i.image=bpy.data.images.load(MH+'skins/textures/'+tex,check_existing=True)
    h=N(t,'HueSaturation');h.inputs['Saturation'].default_value=tint[1];h.inputs['Value'].default_value=tint[0];t.links.new(i.outputs[0],h.inputs['Color'])
    sa=N(t,'Attribute');sa.attribute_name='scalpv';sm=N(t,'Mix');sm.data_type='RGBA';sm.inputs[7].default_value=(.012,.009,.008,1);sk=N(t,'Math');sk.operation='MULTIPLY';sk.inputs[1].default_value=.93;t.links.new(sa.outputs['Fac'],sk.inputs[0]);t.links.new(sk.outputs[0],sm.inputs[0]);t.links.new(h.outputs[0],sm.inputs[6]);t.links.new(sm.outputs[2],b.inputs['Base Color'])
    sp=N(t,'Math');sp.operation='MULTIPLY_ADD';sp.inputs[1].default_value=-.5;sp.inputs[2].default_value=.5;t.links.new(sa.outputs['Fac'],sp.inputs[0]);t.links.new(sp.outputs[0],b.inputs['Specular IOR Level']) # 頭皮は照らせない
    b.inputs['Subsurface Weight'].default_value=.35;b.inputs['Subsurface Radius'].default_value=(1,.35,.2);b.inputs['Subsurface Scale'].default_value=.006
    c=N(t,'TexCoord');no=N(t,'TexNoise');no.inputs['Scale'].default_value=420;no.inputs['Detail'].default_value=3;t.links.new(c.outputs['Object'],no.inputs['Vector'])
    n2=N(t,'TexNoise');n2.inputs['Scale'].default_value=16;t.links.new(c.outputs['Object'],n2.inputs['Vector'])
    r=N(t,'MapRange');r.inputs['To Min'].default_value=.36-wet;r.inputs['To Max'].default_value=.6-wet;t.links.new(n2.outputs[0],r.inputs[0]);t.links.new(r.outputs[0],b.inputs['Roughness'])
    bm=N(t,'Bump');bm.inputs['Strength'].default_value=.25;bm.inputs['Distance'].default_value=.0006;t.links.new(no.outputs[0],bm.inputs['Height']);t.links.new(bm.outputs[0],b.inputs['Normal']);return m
def cloth_mat(n,col,trim,decal=None,rib=False,sheen=.10):
    # 細かなメッシュ織り＋縁の色（edge属性）＋背番号（UV投影した画像）
    m,t,b,o=new_mat(n);at=N(t,'Attribute');at.attribute_name='edge'
    mx=N(t,'Mix');mx.data_type='RGBA';mx.inputs[6].default_value=(*col,1);mx.inputs[7].default_value=(*trim,1);er=N(t,'MapRange');er.inputs['From Min'].default_value=.96;er.inputs['From Max'].default_value=1.04;er.inputs['To Min'].default_value=1;er.inputs['To Max'].default_value=0;t.links.new(at.outputs['Fac'],er.inputs[0]);t.links.new(er.outputs[0],mx.inputs[0]);last=mx.outputs[2]
    rc=N(t,'TexCoord')
    nz=N(t,'TexNoise');nz.inputs['Scale'].default_value=9;t.links.new(rc.outputs['UV'],nz.inputs['Vector'])
    if decal:
        im=N(t,'TexImage');im.image=bpy.data.images.load(decal);im.extension='CLIP';u=N(t,'UVMap');u.uv_map='UVMap';t.links.new(u.outputs[0],im.inputs[0])
        bk=N(t,'Attribute');bk.attribute_name='back';mu=N(t,'Math');mu.operation='MULTIPLY';t.links.new(im.outputs[1],mu.inputs[0]);t.links.new(bk.outputs['Fac'],mu.inputs[1])
        m2=N(t,'Mix');m2.data_type='RGBA';t.links.new(mu.outputs[0],m2.inputs[0]);t.links.new(last,m2.inputs[6]);t.links.new(im.outputs[0],m2.inputs[7]);last=m2.outputs[2]
    hv=N(t,'HueSaturation');mr=N(t,'MapRange');mr.inputs['To Min'].default_value=.82;mr.inputs['To Max'].default_value=1.12;t.links.new(nz.outputs[0],mr.inputs[0]);t.links.new(mr.outputs[0],hv.inputs['Value']);t.links.new(last,hv.inputs['Color'])
    t.links.new(hv.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.78;b.inputs['Specular IOR Level'].default_value=.22;b.inputs['Sheen Weight'].default_value=sheen;b.inputs['Sheen Roughness'].default_value=.35
    w=N(t,'TexWave' if rib else 'TexVoronoi');u2=N(t,'UVMap');u2.uv_map='UVMap'
    w.inputs['Scale'].default_value=45 if rib else 420
    if rib:w.bands_direction='X'
    t.links.new(u2.outputs[0],w.inputs['Vector']);bm=N(t,'Bump');bm.inputs['Strength'].default_value=.5 if rib else .35;bm.inputs['Distance'].default_value=.0012 if rib else .0005;t.links.new(w.outputs[0],bm.inputs['Height'])
    if not rib:
        oc=N(t,'UVMap');oc.uv_map='UVMap';mp=N(t,'Mapping');mp.inputs['Scale'].default_value=(1.6,.9,1);mp.inputs['Rotation'].default_value=(0,0,.5);t.links.new(oc.outputs[0],mp.inputs[0]);wr=N(t,'TexNoise');wr.inputs['Scale'].default_value=5.5;wr.inputs['Detail'].default_value=3;wr.inputs['Distortion'].default_value=.5;t.links.new(mp.outputs[0],wr.inputs['Vector']);b2=N(t,'Bump');b2.inputs['Strength'].default_value=.4;b2.inputs['Distance'].default_value=.008;t.links.new(wr.outputs[0],b2.inputs['Height']);t.links.new(b2.outputs[0],bm.inputs['Normal'])
    t.links.new(bm.outputs[0],b.inputs['Normal'])
    return m
def simple_mat(n,col,ro,bump=0,scale=300,coat=0):
    m,t,b,o=new_mat(n);b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=ro;b.inputs['Coat Weight'].default_value=coat
    if bump:
        c=N(t,'TexCoord');z=N(t,'TexNoise');z.inputs['Scale'].default_value=scale;t.links.new(c.outputs['Object'],z.inputs['Vector']);q=N(t,'Bump');q.inputs['Strength'].default_value=bump;q.inputs['Distance'].default_value=.001;t.links.new(z.outputs[0],q.inputs['Height']);t.links.new(q.outputs[0],b.inputs['Normal'])
    return m
def number_png(txt,path,col):
    from PIL import Image,ImageDraw,ImageFont
    im=Image.new('RGBA',(1024,1024),col+(0,));d=ImageDraw.Draw(im);f=ImageFont.truetype(S+'fonts/num.ttf',470);x=d.textbbox((0,0),txt,font=f);d.text((512-(x[0]+x[2])/2,470-(x[1]+x[3])/2),txt,font=f,fill=col+(255,));im.save(path);return path
def sub_mesh(src,co,keep,name,off,rounds=3):
    # src の面のうち keep の面だけを、頂点ごとに off だけ外側へ広げて取り出す
    me=src.data;F=[tuple(p.vertices) for p in me.polygons if keep[p.index]];ids=sorted({v for f in F for v in f});mp={v:i for i,v in enumerate(ids)};F=[[mp[v] for v in f] for f in F];V=co[ids].copy()
    n=np.zeros_like(V)
    for f in F:
        q=V[f];k=np.cross(q[2]-q[0],q[-1]-q[1]);n[f]+=k
    n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    nb=[set() for _ in V]
    for f in F:
        for a,b in zip(f,f[1:]+f[:1]):nb[a].add(b);nb[b].add(a)
    for _ in range(4):n=np.array([n[i]+n[list(nb[i])].mean(0) for i in range(len(V))]);n/=np.linalg.norm(n,axis=1,keepdims=True)
    for _ in range(rounds):V=np.array([V[i]*.5+.5*V[list(nb[i])].mean(0) if len(nb[i])>3 else V[i] for i in range(len(V))])
    V=V+n*off(V)[:,None]
    m=bpy.data.meshes.new(name);m.from_pydata(V.tolist(),[],F);o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o)
    for g in src.vertex_groups:
        if not g.name.startswith(('helper','joint','Helper','Joint','body')):o.vertex_groups.new(name=g.name)
    for i,v in enumerate(ids):
        for g in me.vertices[v].groups:
            k=src.vertex_groups[g.group].name
            if k in o.vertex_groups:o.vertex_groups[k].add([i],g.weight,'REPLACE')
    for p in m.polygons:p.use_smooth=True
    return o
def cut(o,planes):
    # 平面でまっすぐ裁つ。planes=[(点,法線(捨てる側),適用範囲の関数,縁取り幅)]
    import bmesh
    bm=bmesh.new();bm.from_mesh(o.data)
    for p,n,f,w in planes:
        g=[v for v in bm.verts if f(v.co)];es=[e for e in bm.edges if all(f(v.co) for v in e.verts)];fs=[x for x in bm.faces if all(f(v.co) for v in x.verts)]
        bmesh.ops.bisect_plane(bm,geom=g+es+fs,plane_co=p,plane_no=n,clear_outer=True,dist=1e-5)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS');bm.to_mesh(o.data);bm.free()
def edge_attr(o,planes):
    V=np.array([v.co for v in o.data.vertices]);E=np.full(len(V),9.)
    for p,n,f,w in planes:
        if w:m=np.array([f(v) for v in V]);d=-(V-np.array(p))@(np.array(n)/np.linalg.norm(n));E=np.minimum(E,np.where(m,d/w,9))
    a=o.data.attributes.new('edge','FLOAT','POINT');a.data.foreach_set('value',E.astype('f4'))
def skirt(o,z,n,dz,flare):
    # 裾の縁を下へ延ばす
    import bmesh
    bm=bmesh.new();bm.from_mesh(o.data);c=None
    es=[e for e in bm.edges if e.is_boundary and all(abs(v.co.z-z)<1e-3 for v in e.verts)]
    for i in range(n):
        r=bmesh.ops.extrude_edge_only(bm,edges=es);vs=[x for x in r['geom'] if isinstance(x,bmesh.types.BMVert)];es=[x for x in r['geom'] if isinstance(x,bmesh.types.BMEdge)]
        m=sum((v.co for v in vs),Vector())/len(vs)
        for v in vs:
            v.co.z-=dz/n;v.co.x+=(v.co.x-m.x)*flare;v.co.y+=(v.co.y-m.y)*flare
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free()
def smooth(x,a,b):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def build(name,macro,skin,kit,number=None,hair=True,seed=1,targets=(),bare=False):
    from bl_ext.user_default.mpfb.services import HumanService as H,TargetService as T
    m=T.get_default_macro_info_dict();m.update(macro);b=H.create_human(macro_detail_dict=m,detailed_helpers=True,extra_vertex_groups=True)
    for k,v in targets:T.load_target(b,T.target_full_path(k),weight=v)
    T.bake_targets(b);b.name=name
    rig=H.add_builtin_rig(b,'cmu_mb');rig.name=name+'_rig'
    co=np.array([v.co for v in b.data.vertices]);ht=co[[v.index for v in b.data.vertices if any(b.vertex_groups[g.group].name=='body' for g in v.groups)]][:,2].max()
    bone=lambda n:(np.array(rig.data.bones[n].head_local),np.array(rig.data.bones[n].tail_local))
    grp={g.name:g.index for g in b.vertex_groups}
    inn=lambda n:np.array([any(g.group==grp[n] for g in v.groups) for v in b.data.vertices])
    tig=inn('helper-tights');body=inn('body');Fc=np.array([co[list(p.vertices)].mean(0) for p in b.data.polygons]);Ft=np.array([tig[list(p.vertices)].all() for p in b.data.polygons]);Fb=np.array([body[list(p.vertices)].all() for p in b.data.polygons])
    def along(P,n):
        h,t=bone(n);d=t-h;L=np.linalg.norm(d);d/=L;q=P-h;s=q@d;return s/L,np.linalg.norm(q-s[:,None]*d,axis=1)
    hipz=bone('LeftUpLeg')[0][2];kneez=bone('LeftLeg')[0][2];ankz=bone('LeftFoot')[0][2];neck=bone('Neck')[0];shx=abs(bone('LeftArm')[0][0])
    parts={}
    def armt(P):return np.where(P[:,0]>0,along(P,'LeftArm')[0],along(P,'RightArm')[0])
    k=ht/1.4
    hem0=hipz+.03*k;arm=lambda P:(np.abs(P[:,0])>shx*1.02)&((P[:,2]>hem0+.09*k)|(np.abs(P[:,0])>shx*1.5));hem=hem0-.085*k;bot=kneez+.30*(hipz-kneez);ktop=kneez-.03*k;top=hipz+.09*k
    kp=Ft&(Fc[:,2]>hem0-.05*k)&(Fc[:,2]<neck[2]+.07*k)&(~arm(Fc)|(armt(Fc)<1.05))
    def off(V):
        o=.021+.016*smooth(-V[:,2],-(hipz+.24*k),-hem0);a=armt(V);o=np.where(arm(V),.016+.018*smooth(a,.1,.85),o);return o*np.where((V[:,2]>neck[2]-.06*k)&~arm(V),.16+.84*smooth(-V[:,2],-(neck[2]+.0*k),-(neck[2]-.05*k)),1)*k
    parts['shirt']=sub_mesh(b,co,kp,name+'_shirt',off,9)
    parts['shorts']=sub_mesh(b,co,Ft&(Fc[:,2]<top+.05)&(Fc[:,2]>bot-.06),name+'_shorts',lambda V:k*(.006+.027*smooth(-V[:,2],-(hipz-.02),-bot)))
    parts['socks']=sub_mesh(b,co,Fb&(Fc[:,2]<ktop+.04)&(Fc[:,2]>ankz-.05*k),name+'_socks',lambda V:k*(.004+.005*smooth(-V[:,1],-.02,.05)*smooth(V[:,2],ankz+.05,ankz+.12)*(1-smooth(V[:,2],ktop-.07,ktop-.03))+.003*smooth(V[:,2],ktop-.022,ktop-.012)))
    al,ar=bone('LeftArm'),bone('RightArm');T_=lambda v:True
    pl={'shirt':[((0,0,hem0),(0,0,-1),lambda v:abs(v[0])<shx*1.3 and v[2]<hem0+.1,0),((0,neck[1]-.02*k,neck[2]-.002*k),(0,-.45,1),lambda v:abs(v[0])<shx*.85 and v[2]>neck[2]-.12*k,.009*k)]+[(h+(t-h)*.84,t-h,(lambda s:lambda v:v[0]*s>shx*1.05 and v[2]>hem0+.09*k)(np.sign(h[0])),.016*k) for h,t in(al,ar)],
        'shorts':[((0,0,top),(0,0,1),T_,0),((0,0,bot),(0,0,-1),T_,.012*k)],'socks':[((0,0,ktop),(0,0,1),T_,.032*k),((0,0,ankz-.012*k),(0,0,-1),T_,0)]}
    for n,o in parts.items():
        o.parent=rig;s=o.modifiers.new('s','SUBSURF');s.levels=1;apply(o,'s');cut(o,pl[n])
        if n=='shirt':skirt(o,hem0,4,.085*k,.012)
        me=o.data;V=np.array([v.co for v in me.vertices]);uv=me.uv_layers.new(name='UVMap') if 'UVMap' not in me.uv_layers else me.uv_layers['UVMap'];L=np.array([l.vertex_index for l in me.loops])
        U=np.stack([V[:,0]/(.62*k)+.5,(V[:,2]-(hem if n!='socks' else ankz))/(.62*k)+.03],1)
        if n=='socks':ang=np.arctan2(V[:,1]-bone('LeftLeg')[0][1],np.abs(V[:,0])-abs(bone('LeftLeg')[1][0]));U[:,0]=ang/6.28
        if n=='shirt':U[:,0]=1-U[:,0]
        uv.data.foreach_set('uv',U[L].astype('f4').ravel())
        for p in me.polygons:p.use_smooth=True
        edge_attr(o,pl[n]);a=me.attributes.new('back','FLOAT','POINT');nn=np.array([v.normal for v in me.vertices]);a.data.foreach_set('value',(nn[:,1]>0).astype('f4'))
        if n=='shirt':
            # 布シミュレーションの固定：襟と肩だけ体に留め、ほかは自由
            g=o.vertex_groups.new(name='pin')
            for i,v in enumerate(V):
                at=float(armt(v[None])[0]);w=.10+.70*float(smooth(at,.12,.5)) if arm(v[None])[0] and at>.12 else float(smooth(v[2],neck[2]-.055*k,neck[2]-.022*k))
                if w>.02:g.add([i],w,'REPLACE')
        if n=='shorts':
            g=o.vertex_groups.new(name='pin')
            for i,v in enumerate(V):
                w=float(smooth(v[2],hipz-.01*k,hipz+.04*k))
                if w>.02:g.add([i],w,'REPLACE')
    dec=number_png(number,S+f'num_{name}.png',kit['numcol']) if number else None
    parts['shirt'].data.materials.append(cloth_mat(name+'_shirt',kit['shirt'],kit['trim'],dec));parts['shorts'].data.materials.append(cloth_mat(name+'_shorts',kit['shorts'],kit['strim']));parts['socks'].data.materials.append(cloth_mat(name+'_socks',kit['socks'],kit['trim'],rib=True,sheen=.4))
    # 顔まわり
    def add(p,ty,**a):
        o=H.add_mhclo_asset(MH+p,b,asset_type=ty,subdiv_levels=0,**a);parts[ty.lower()]=o;return o
    add('eyes/high-poly/high-poly.mhclo','Eyes');add(f'eyebrows/{kit.get("brow","eyebrow012")}/{kit.get("brow","eyebrow012")}.mhclo','Eyebrows');add('eyelashes/eyelashes01/eyelashes01.mhclo','Eyelashes')
    sh=add('clothes/shoes02/shoes02.mhclo','Clothes');boots(sh,name,kit)
    a=b.data.attributes.new('scalpv','FLOAT','POINT');sw={v.index for v in b.data.vertices for g in v.groups if g.group==grp['scalp']};nb=np.zeros(len(b.data.vertices));nb[list(sw)]=1
    from scipy.spatial import cKDTree
    VB=np.array([v.co for v in b.data.vertices]);bd=edge_of(b.data,sw);dd=cKDTree(VB[bd]).query(VB)[0];nb*=smooth(dd,.0,.024)*.97 # 生え際はぼかす
    a.data.foreach_set('value',nb.astype('f4'));b.data.materials.clear();b.data.materials.append(skin_mat(name+'_skin',*skin))
    # 服に隠れる面を消す（はみ出し防止）
    hide=Fb&(((Fc[:,2]>hem+.05)&(Fc[:,2]<neck[2]-.055*k)&(~arm(Fc)|(armt(Fc)<.45)))|((Fc[:,2]<=hem+.05)&(Fc[:,2]>bot+.06)&(np.abs(Fc[:,0])<shx*1.5))|((Fc[:,2]<ktop-.03)))
    parts['collider']=co_=b.copy();co_.data=b.data.copy();co_.name=name+'_col';bpy.context.collection.objects.link(co_)
    import bmesh
    far=np.abs(Fc[:,0])>abs(bone('LeftForeArm')[0][0])*1.02
    for o,dl in((co_,~Fb|far),(b,~Fb|hide)):
        bm=bmesh.new();bm.from_mesh(o.data);bm.faces.ensure_lookup_table();bmesh.ops.delete(bm,geom=[bm.faces[i] for i in np.where(dl)[0]],context='FACES');bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS');bm.to_mesh(o.data);bm.free()
        for md in list(o.modifiers):
            if md.type=='MASK':o.modifiers.remove(md)
    if hair:parts['hair']=make_hair(name,b,rig,co,grp,seed,kit)
    for n in('shirt','shorts','socks'):
        o=parts[n];md=o.modifiers.new('arm','ARMATURE');md.object=rig
    # 瞳：赤みを抜いて暗い茶に
    for m in parts['eyes'].data.materials:
        t=m.node_tree
        for b_ in t.nodes:
            if b_.type=='BSDF_PRINCIPLED':b_.inputs['Roughness'].default_value=.35;b_.inputs['Coat Weight'].default_value=1;b_.inputs['Coat Roughness'].default_value=.03;b_.inputs['Coat IOR'].default_value=1.6
        for l in list(t.links):
            if l.to_socket.name=='Base Color':
                f,o_=l.from_socket,l.to_socket;h=N(t,'HueSaturation');h.inputs['Hue'].default_value=.52;h.inputs['Saturation'].default_value=.85;h.inputs['Value'].default_value=.7;t.links.new(f,h.inputs['Color']);t.links.new(h.outputs[0],o_);pass
    parts['body']=b;parts['rig']=rig;return parts
def apply(o,m):
    with bpy.context.temp_override(object=o,active_object=o,selected_objects=[o]):bpy.ops.object.modifier_apply(modifier=m)
def boots(o,name,kit):
    # 靴の形だけ借り、模様は消して無地のスパイクにする
    import bmesh
    bm=bmesh.new();bm.from_mesh(o.data);bm.verts.ensure_lookup_table();seen=set();dl=[]
    for v in bm.verts:
        if v in seen:continue
        st=[v];c=[]
        while st:
            x=st.pop()
            if x in seen:continue
            seen.add(x);c.append(x);st+=[e.other_vert(x) for e in x.link_edges]
        if len(c)<300:dl+=c
    bmesh.ops.delete(bm,geom=dl,context='VERTS');bm.to_mesh(o.data);bm.free()
    m,t,b,oo=new_mat(name+'_boots');i=N(t,'TexImage');i.image=bpy.data.images.load(MH+'clothes/shoes02/shoes02_diffuse.png',check_existing=True);bw=N(t,'RGBToBW');t.links.new(i.outputs[0],bw.inputs[0])
    r=N(t,'MapRange');r.inputs['From Min'].default_value=.02;r.inputs['From Max'].default_value=.22;r.inputs['To Min'].default_value=.45;r.inputs['To Max'].default_value=1;t.links.new(bw.outputs[0],r.inputs[0]);h=N(t,'HueSaturation');h.inputs['Color'].default_value=(*kit['boots'],1);t.links.new(r.outputs[0],h.inputs['Value']);t.links.new(h.outputs[0],b.inputs['Base Color'])
    q=N(t,'Bump');q.inputs['Strength'].default_value=.35;q.inputs['Distance'].default_value=.001;t.links.new(bw.outputs[0],q.inputs['Height']);t.links.new(q.outputs[0],b.inputs['Normal']);b.inputs['Roughness'].default_value=.38;b.inputs['Coat Weight'].default_value=.08;o.data.materials.clear();o.data.materials.append(m)
def edge_of(me,w):
    e=set()
    for p in me.polygons:
        k=[x in w for x in p.vertices]
        if any(k) and not all(k):e|={x for x,y in zip(p.vertices,k) if y}
    return sorted(e)
def make_hair(name,b,rig,co,grp,seed,kit):
    # 頭皮から1本ずつ生やす短髪（約3万本）。つむじを中心に流し、生え際は短く
    R=np.random.default_rng(seed);me=b.data;sc=grp['scalp'];w={v.index for v in me.vertices for g in v.groups if g.group==sc}
    V=np.array([v.co for v in me.vertices]);T=[]
    for p in me.polygons:
        v=list(p.vertices)
        if sum(x in w for x in v)>=len(v)-0:T+= [(v[0],v[1],v[2])]+([(v[0],v[2],v[3])] if len(v)==4 else [])
    T=np.array(T);A,B,C=V[T[:,0]],V[T[:,1]],V[T[:,2]];cr=np.cross(B-A,C-A);ar=np.linalg.norm(cr,axis=1);nr=cr/ar[:,None];n=kit.get('strands',85000)
    i=R.choice(len(T),n,p=ar/ar.sum());r1,r2=np.sqrt(R.random(n)),R.random(n);P=A[i]*(1-r1)[:,None]+B[i]*(r1*(1-r2))[:,None]+C[i]*(r1*r2)[:,None]
    from scipy.spatial import cKDTree
    ed=cKDTree(V[edge_of(me,w)]).query(P)[0];ke=(R.random(n)<.12+.88*smooth(ed,.0,.014));P=P[ke];i=i[ke];ed=ed[ke];n=len(P) # 生え際は毛をまばらに
    h=np.array(rig.data.bones['Head'].head_local);top=V[:,2].max();c=np.array([0,V[list(w)][:,1].mean(),top-.085]);O=P-c;O/=np.linalg.norm(O,axis=1)[:,None];nn=nr[i]*.4+O*.6;nn/=np.linalg.norm(nn,axis=1)[:,None]
    zr=(P[:,2]-V[list(w)][:,2].min())/(top-V[list(w)][:,2].min());whorl=c+np.array([.012,.055,.085]);fl=P-whorl;dw=np.linalg.norm(fl,axis=1);fl+=np.array([.25,-1,0])*(.05*np.exp(-(dw/.045)**2))[:,None];fl-=np.sum(fl*nn,1)[:,None]*nn;fl/=np.linalg.norm(fl,axis=1)[:,None]+1e-6
    sw=np.cross(nn,fl);L=(.013+.034*smooth(zr,.05,.80))*kit.get('hairlen',1)*R.uniform(.65,1.1,n)
    # 束感：近い毛先を少し寄せる
    K=900;cl=P[R.choice(n,K)];from scipy.spatial import cKDTree
    ci=cKDTree(cl).query(P)[1];M=6;t=np.linspace(0,1,M);J=R.normal(0,.10,(n,3));cj=R.normal(0,.22,(K,3))[ci]
    nn=nn*(1-.75*np.exp(-(dw/.05)**2))[:,None];J*=(1-.6*np.exp(-(dw/.05)**2))[:,None];cj=cj*(1-.7*np.exp(-(dw/.05)**2))[:,None] # つむじの毛を寝かせる
    lo=(1-smooth(zr,.12,.42))[:,None];on=nn.copy()
    D=nn*(.22+.18*zr)[:,None]+on*.22*lo+fl*.95+sw*.25+J*.7+cj*.8;D/=np.linalg.norm(D,axis=1)[:,None];G=np.array([0,0,-1.])
    Q=np.array([P-nn*.001+D*(L*x)[:,None]+(G*.55-nn*.25*(1-lo))*(L*x*x*.6)[:,None]+(cl[ci]-P)*(.28*x**2*np.minimum(1,L/.03))[:,None] for x in t]).transpose(1,0,2)
    cu=bpy.data.hair_curves.new(name+'_hair');cu.add_curves([M]*n);cu.position_data.foreach_set('vector',Q.astype('f4').ravel())
    ra=cu.attributes.new('radius','FLOAT','POINT') if 'radius' not in cu.attributes else cu.attributes['radius'];ra.data.foreach_set('value',np.tile(np.array([6,6,5.6,4.8,3.2,1.])*1e-5,n).astype('f4'))
    o=bpy.data.objects.new(name+'_hair',cu);bpy.context.collection.objects.link(o);m=bpy.data.materials.new(name+'_hair');m.use_nodes=True;t=m.node_tree;t.nodes.clear();oo=t.nodes.new('ShaderNodeOutputMaterial');hb=t.nodes.new('ShaderNodeBsdfHairPrincipled');hb.parametrization='MELANIN';hb.inputs['Melanin'].default_value=kit.get('melanin',1.);hb.inputs['Melanin Redness'].default_value=.0;hb.inputs['IOR'].default_value=1.4;hb.inputs['Roughness'].default_value=.36;hb.inputs['Radial Roughness'].default_value=.35;hb.inputs['Random Roughness'].default_value=.2;hb.inputs['Random Color'].default_value=.2;t.links.new(hb.outputs[0],oo.inputs[0]);cu.materials.append(m)
    # 頭皮を黒っぽく見せる下地は毛の密度で足りる。頭の骨に固定
    o.parent=rig;o.parent_type='BONE';o.parent_bone='Head';bn=rig.data.bones['Head'];o.matrix_parent_inverse=(bn.matrix_local@Matrix.Translation((0,bn.length,0))).inverted();return o
KIT_RED=dict(shirt=(.40,.014,.014),trim=(.75,.72,.68),shorts=(.02,.022,.03),strim=(.55,.02,.02),socks=(.38,.014,.014),numcol=(235,232,225),boots=(.8,.8,.78))
KIT_BLUE=dict(shirt=(.012,.036,.20),trim=(.7,.72,.75),shorts=(.42,.43,.45),strim=(.02,.06,.3),socks=(.012,.036,.20),numcol=(225,225,225),boots=(.03,.03,.035),brow='eyebrow009')
