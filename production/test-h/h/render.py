# ショットを1コマずつ描く： render.py ショット名 [開始 終了 間隔] [--w 幅] [--s サンプル数]
import sys,os,time,json
from world import *
from cast import make
import shots as SH
from anim import R as Rot
a=[x for x in sys.argv[1:] if not x.startswith('--')];opt=dict(x[2:].split('=') for x in sys.argv[1:] if x.startswith('--'));name=a[0];OUT=opt.get('out',S+'exr/');W=int(opt.get('w',720));SPP=int(opt.get('s',24))
sd=SH.build(json.load(open(S+'cache/len.json')))[name];n=sd['n'];rng=range(int(a[1]) if len(a)>1 else 0,int(a[2]) if len(a)>2 else n,int(a[3]) if len(a)>3 else 1);os.makedirs(OUT,exist_ok=True)
reset();sc=bpy.context.scene;tm=sd['time'];FPS=30
camf=lambda f:sd['cam'](f/n,tm(f),f/FPS)
# ---- 人物：頂点キャッシュを読み込む ----
ACT=[];SW={}
for ch,tk in sd['cast']:
    P=make(ch);z=np.load(S+f'cache/{tk}.npz');P['collider'].hide_render=True;P['rig'].hide_render=True;tot={}
    hemz=np.array([v.co.z for v in P['shirt'].data.vertices]).min()
    for k,o in P.items():
        if k in('collider','rig','hair'):continue
        for m in list(o.modifiers):o.modifiers.remove(m)
        o.parent=None;o.matrix_world=Matrix();
        if k=='shorts':q0=np.array([q.co.z for q in o.data.vertices]);SW[ch]=np.clip((q0-hemz+.01)/.02,0,1)
        if k=='shorts': # シャツの下に隠れる部分は描かない
            import bmesh
            bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.delete(bm,geom=[q for q in bm.faces if q.calc_center_median().z>hemz+.085],context='FACES_ONLY');bm.to_mesh(o.data);bm.free()
        o.data.attributes.new('velocity','FLOAT_VECTOR','POINT')
        if k in('body','shirt','shorts','clothes','eyes'):m=o.modifiers.new('s','SUBSURF');m.levels=m.render_levels=1
        if k in('shirt','shorts'):m=o.modifiers.new('t','SOLIDIFY');m.thickness=.0016;m.offset=-1
        tot[k]=z[k]
    h=P['hair'];h.parent=None;h.rotation_mode='QUATERNION';hm=z['hair'];ACT.append((ch,P,tot,hm))
    if sd.get('pov')==ch: # 目線カットでは自分の頭と上体を隠す
        for k in('hair','eyes','eyebrows','eyelashes','body','shirt'):P[k].hide_render=True
atime=lambda ch,f:(1+f/FPS) if ch in sd.get('realtime',[]) else tm(f)
def samp(a,x):
    x=float(np.clip(x*60,0,len(a)-1.001));i=int(x);return a[i]*(1-x+i)+a[i+1]*(x-i)
def keyobj(o,pos,quat,frames):
    o.rotation_mode='QUATERNION';last=None
    for f in frames:
        q=np.array(quat(f));q=q if last is None or (q*last).sum()>0 else -q;last=q;o.location=pos(f);o.rotation_quaternion=q;o.keyframe_insert('location',frame=f);o.keyframe_insert('rotation_quaternion',frame=f)
    for l in o.animation_data.action.layers:
        for st in l.strips:
            for cb in st.channelbags:
                for fc in cb.fcurves:
                    for kp in fc.keyframe_points:kp.interpolation='LINEAR'
frs=sorted({f+d for f in rng for d in(-1,0,1)})
for ch,P,tot,hm in ACT:
    M=lambda f:samp(hm,atime(ch,f));keyobj(P['hair'],lambda f:M(f)[:3,3],lambda f:Rot.from_matrix(np.linalg.svd(M(f)[:3,:3])[0]@np.linalg.svd(M(f)[:3,:3])[2]).as_quat()[[3,0,1,2]],frs)
if sd['ball']:B=ball();keyobj(B,lambda f:SH.ball(sd['ball'],tm(f))[0],lambda f:SH.ball(sd['ball'],tm(f))[1][[3,0,1,2]],frs)
# ---- 背景と光 ----
ground();bg=sky(.9*sd.get('sky',1.));L=lights(.52*sd.get('dark',1.));surroundings();net=goal()
if 'dark' in sd:
    for i in range(4):bpy.data.materials[f'lamp{i}'].node_tree.nodes['Emission'].inputs[1].default_value*=max(sd['dark'],.02)
if sd.get('cones'):
    for nm,c,side in(('cr',(.72,.03,.015),'Right'),('cb',(.015,.09,.55),'Left')):
        mt=simple_mat(nm,c,.42);th=np.linspace(0,2*np.pi,40,endpoint=False);pr=[(.0,.001),(.105,0),(.105,.012),(.075,.016),(.022,.235),(.012,.235)];V=[(r*np.cos(q),r*np.sin(q),z) for r,z in pr[1:] for q in th];F=[(i*40+j,i*40+(j+1)%40,(i+1)*40+(j+1)%40,(i+1)*40+j) for i in range(4) for j in range(40)];o=meshobj(nm,V,F,mt,True);m=o.modifiers.new('t','SOLIDIFY');m.thickness=.003
        up=side=='Right'
        def pos(f,side=side,up=up):t=tm(f);h=SH.sk('coach_P',side+'Hand',t);e=SH.sk('coach_P',side+'ForeArm',t);d=(h-e)/np.linalg.norm(h-e);return h+d*.085+np.array([0,-.02,-.10 if up else -.17])
        def quat(f,side=side,up=up):t=tm(f);h=SH.sk('coach_P',side+'Hand',t);e=SH.sk('coach_P',side+'ForeArm',t);d=(h-e)/np.linalg.norm(h-e);r=Rot.align_vectors((d*.5+np.array([0,0,.9 if up else 1.6]))[None]/1,np.array([[0,0,1.]]))[0];return r.as_quat()[[3,0,1,2]]
        keyobj(o,pos,quat,frs)
if sd.get('marks'): # 真上図：芝に落ちる光の線
    T=json.load(open(S+'cache/hero_S.json'))['touch'];hh=np.array([SH.sk('hero_S','Hips',T+x) for x in np.linspace(.0,3.0,60)])[:,:2]
    def ribbon(nm,Q,w,c,e):
        d=np.gradient(Q,axis=0);d/=np.linalg.norm(d,axis=1)[:,None];s=np.stack([-d[:,1],d[:,0]],1);V=[(*(p+k*w/2*q),.055) for p,q in zip(Q,s) for k in(-1,1)];return meshobj(nm,V,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(Q)-1)],emis(nm,c,e))
    rib=ribbon('path',hh,.11,(1,.86,.45),5.);tip=hh[-1];d=hh[-1]-hh[-4];d/=np.linalg.norm(d);s_=np.array([-d[1],d[0]]);ar=meshobj('tip',[(*(tip+d*.42),.055),(*(tip+s_*.24),.055),(*(tip-s_*.24),.055)],[(0,1,2)],emis('tip',(1,.86,.45),5.))
    def ring(nm,c,r,col,e):q=np.linspace(0,2*np.pi,65);return ribbon(nm,np.array(c)[:2]+r*np.stack([np.cos(q),np.sin(q)],1),.07,col,e)
    f0=n//2;ring('ro',SH.sk('opp_S','Hips',tm(f0)),.62,(1,.10,.04),7.);ring('rm',SH.sk('mate_W','Hips',1.5),.62,(.15,.9,.35),5.);NF=len(rib.data.polygons);allf=[tuple(p.vertices) for p in rib.data.polygons];allv=[tuple(v.co) for v in rib.data.vertices]
spot=None
if sd.get('spot'):
    l=bpy.data.lights.new('eye','SPOT');l.energy=sd['spot']['e'];l.color=(1,.96,.88);l.spot_size=math.radians(sd['spot']['ang']*2);l.spot_blend=.75;l.shadow_soft_size=.02;spot=link(bpy.data.objects.new('eye',l))
# 瞳の映り込み：カメラ側の小さな白い面。目だけに当てる
ec=bpy.data.collections.new('eyes');el=bpy.data.lights.new('catch','AREA');el.shape='RECTANGLE';el.size=.30;el.size_y=.18;el.energy=14;elo=link(bpy.data.objects.new('catch',el))
for ch,P,tot,hm in ACT:ec.objects.link(P['eyes'])
elo.light_linking.receiver_collection=ec;elo.light_linking.blocker_collection=ec;elo.visible_diffuse=False;elo.visible_camera=False
# ---- カメラ ----
c=bpy.data.cameras.new('c');co=link(bpy.data.objects.new('c',c));sc.camera=co;c.sensor_fit='VERTICAL';c.sensor_height=36;c.sensor_width=20.25;c.dof.use_dof=True;c.clip_end=400;c.dof.aperture_blades=9;co.rotation_mode='QUATERNION'
def camrot(k):
    d=Vector(k['q'])-Vector(k['p'])
    return d.to_track_quat('-Z','Y') if not k.get('top') else Matrix.Identity(3).to_quaternion()
def setcam(f,key=False):
    k=camf(f);co.location=k['p'];q=camrot(k);elo.rotation_mode='QUATERNION';elo.location=Vector(k['p'])+q@Vector((-.28,.30,.0));elo.rotation_quaternion=q
    if key and co.rotation_quaternion.dot(q)<0:q=-q
    co.rotation_quaternion=q;c.lens=float(k['lens']);c.dof.focus_distance=float((Vector(k['focus'])-Vector(k['p'])).length) if not k.get('top') else float(k['p'][2]);c.dof.aperture_fstop=k['f'];return k
for f in frs:
    setcam(f,True);elo.keyframe_insert('location',frame=f);elo.keyframe_insert('rotation_quaternion',frame=f);co.keyframe_insert('location',frame=f);co.keyframe_insert('rotation_quaternion',frame=f)
for l in co.animation_data.action.layers:
    for st in l.strips:
        for cb in st.channelbags:
            for fc in cb.fcurves:
                for kp in fc.keyframe_points:kp.interpolation='LINEAR'
cams=[]
for f in np.linspace(0,n,14):
    k=camf(f);d=np.array(k['q'],float)-np.array(k['p'],float);d=d if not k.get('top') else np.array([0,0,-1.]);cams.append((k['p'],d,2*math.atan(18/k['lens']) if k.get('top') else 2*math.atan(10.2/k['lens'])))
grass_for(cams)
# ---- 描画設定 ----
r=sc.render;r.engine='CYCLES';cy=sc.cycles;cy.samples=SPP;cy.use_adaptive_sampling=True;cy.adaptive_threshold=.03;cy.adaptive_min_samples=8;cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.denoising_input_passes='RGB_ALBEDO_NORMAL';cy.max_bounces=4;cy.diffuse_bounces=2;cy.glossy_bounces=2;cy.transmission_bounces=3;cy.transparent_max_bounces=6;cy.sample_clamp_indirect=3;cy.sample_clamp_direct=30;cy.use_light_tree=False;cy.caustics_reflective=cy.caustics_refractive=False
r.resolution_x=W;r.resolution_y=W*16//9;r.resolution_percentage=100;r.fps=FPS;r.use_motion_blur=True;r.motion_blur_shutter=.5;r.use_persistent_data=True;r.threads_mode='AUTO'
im=r.image_settings
try:im.media_type='MULTI_LAYER_IMAGE'
except Exception:pass
im.file_format='OPEN_EXR_MULTILAYER';im.color_depth='16';im.exr_codec='DWAA';sc.view_layers[0].use_pass_z=True;cy.use_denoising=True;sc.view_layers[0].cycles.denoising_store_passes=False
if 'bench' in opt:
    import itertools
    f=rng[0]
    def once(tag,**k):
        for a,v in k.items():
            o,p=a.split('__');setattr({'cy':cy,'r':r}[o],p,v)
        sc.frame_set(f);setcam(f);r.filepath=f'{OUT}b_{tag}.exr';t0=time.time();bpy.ops.render.render(write_still=True);print('BENCH',tag,round(time.time()-t0,1),flush=True)
    for ch,P,tot,hm in ACT:
        for k,z in tot.items():P[k].data.vertices.foreach_set('co',samp(z,atime(ch,f)).ravel());P[k].data.update()
    once('accurate');once('fast',cy__denoising_prefilter='FAST');once('rgb',cy__denoising_input_passes='RGB');once('rgbalb',cy__denoising_input_passes='RGB_ALBEDO',cy__denoising_prefilter='ACCURATE')
    sys.exit()
print('準備',name,n,flush=True)
for f in rng:
    fp=f'{OUT}{name}_{f:04d}.exr'
    if os.path.exists(fp) and 'force' not in opt:continue
    t0=time.time()
    for ch,P,tot,hm in ACT:
        ta=atime(ch,f);sp=(atime(ch,f+.5)-atime(ch,f-.5))
        for k,z in tot.items():
            me=P[k].data;v=samp(z,ta);u=(samp(z,ta+.008)-samp(z,ta-.008))/.016*sp*FPS;me.vertices.foreach_set('co',v.ravel());me.attributes['velocity'].data.foreach_set('vector',u.astype('f4').ravel());me.update()
            if k=='shorts':
                nn=np.empty(len(v)*3,'f4');me.vertices.foreach_get('normal',nn);v=v-nn.reshape(-1,3)*(.011*SW[ch])[:,None];me.vertices.foreach_set('co',v.astype('f4').ravel());me.update()
    if sd.get('net'):
        V=net_points((json.load(open(S+'cache/kick.json'))['hx'],json.load(open(S+'cache/kick.json'))['hz']),tm(f)-sd['net']);net.data.vertices.foreach_set('co',V.astype('f4').ravel());net.data.update()
    if sd.get('marks'):
        u=float(np.clip((f/n-.18)/.5,0,1));q=int(NF*u*u*(3-2*u));m2=rib.data;m2.clear_geometry();m2.from_pydata(allv,[],allf[:max(q,1)]);ar.hide_render=u<1
    sc.frame_set(f);k=setcam(f)
    if spot:
        p=Vector(k['p']);q=Vector(SH.ball(sd['ball'],tm(f))[0]) if sd['spot']['at']=='ball' else Vector(k['q']);spot.location=p+Vector((0,0,.10));spot.rotation_mode='QUATERNION';spot.rotation_quaternion=(q-spot.location).to_track_quat('-Z','Y');dd=(q-p).length;spot.data.energy=sd['spot']['e']*float(np.clip((dd/4.)**1.8,.05,8))
    t1=time.time();r.filepath=fp;bpy.ops.render.render(write_still=True);print(name,f,round(t1-t0,1),round(time.time()-t1,1),flush=True)
