"""クレイ調オフィスのセット（#13 の office.py に会議室と会議テーブルを追加）。 python3 office.py <meet|meet2|table> out.png scale samples [時 分]"""
import bpy,sys,math,random
from mathutils import Vector
import os
kind,out,sc,sm=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4])
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; random.seed(4)
def hexc(h): 
    c=[int(h[i:i+2],16)/255 for i in(0,2,4)]; return [x/12.92 if x<.04045 else((x+.055)/1.055)**2.4 for x in c]+[1]
MC={}
def mat(h,r=.6,e=0):
    k=(h,r,e)
    if k in MC:return MC[k]
    m=bpy.data.materials.new(h); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=hexc(h); b.inputs['Roughness'].default_value=r
    if e: b.inputs['Emission Color'].default_value=hexc(h); b.inputs['Emission Strength'].default_value=e
    MC[k]=m; return m
def fin(o,m,bev=0):
    o.data.materials.append(m)
    if bev:
        b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=4
    for p in o.data.polygons:p.use_smooth=True
    return o
def box(x,y,z,sx,sy,sz,h,bev=.02,r=.6,e=0,rz=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=(0,0,rz)); o=bpy.context.object
    o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,rotation=False)
    return fin(o,mat(h,r,e),bev)
def cyl(x,y,z,r,d,h,bev=.01,rot=(0,0,0),r2=None,rough=.6,e=0):
    bpy.ops.mesh.primitive_cone_add(vertices=48,radius1=r,radius2=r if r2 is None else r2,depth=d,location=(x,y,z),rotation=rot)
    return fin(bpy.context.object,mat(h,rough,e),bev)
def ball(x,y,z,s,h,rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,location=(x,y,z),rotation=rot); o=bpy.context.object; o.scale=s
    return fin(o,mat(h))
# カメラ: 原点から y+ 方向を見る
H=1.35; pitch=math.radians(2.1); WY=13.6
cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); S.collection.objects.link(cam); S.camera=cam
cam.location=(-.45 if kind=='meet2' else 0,0,H); cam.rotation_euler=(math.pi/2-pitch,0,.07 if kind=='meet2' else 0)
cd.sensor_fit='VERTICAL'; cd.sensor_height=24; F=960/(1.483/9); cd.lens=24*F/1920
cd.dof.use_dof=kind!='table'; cd.dof.focus_distance=8.7; cd.dof.aperture_fstop=.75
NIGHT=kind=='night'; EVE=kind=='eve'; 

def table():
    """会議テーブル（人物の手前に重ねる層）。画面の左右いっぱい"""
    y=8.7; w=2.3; h=.62; t=h+.03
    box(0,y,h,w,.70,.06,'E3C7A2',.028); box(0,y-.22,h/2-.01,w-.1,.04,h-.06,'F1EDE4',.015)
    box(-.40,y-.10,t+.006,.21,.28,.010,'F7F4EC',.003,rz=.12); box(-.385,y-.12,t+.016,.21,.28,.010,'FFFFFF',.003,rz=-.05)
    for i in range(4): box(-.385,y-.04-.045*i,t+.0225,.13,.012,.002,'9FB2C2',0,rz=-.05)
    cyl(-.60,y-.12,t+.045,.037,.09,'6F93AE',.01); cyl(.63,y-.12,t+.045,.037,.09,'D98C6A',.01)
    box(0,y-.14,t+.010,.17,.12,.018,'34414F',.008); cyl(.0,y-.14,t+.024,.022,.012,'8FAF9A',.003)
if kind=='table':
    table(); bpy.ops.mesh.primitive_plane_add(size=30,location=(0,8,0)); bpy.context.object.is_shadow_catcher=True; S.render.film_transparent=True
else:
    # 部屋
    box(0,8,-.05,14,16,.1,'C2A783',0,.5)
    box(0,WY+.05,2,14,.1,4.4,'DCD6C6',0,.8)
    box(0,WY-.02,.09,14,.06,.18,'F5F1E8',.01)
    box(-3.6,8,2,.1,16,4.4,'DDE3E4',0,.8)
    # 窓（右）
    wx,wz=1.18,1.95
    box(wx,WY-.01,wz,1.5,.05,1.75,'24345E' if NIGHT else 'FFB978' if EVE else 'D4E8F2',0,.5,.6 if NIGHT else 1.1)
    for dx in(-.75,0,.75): box(wx+dx,WY-.06,wz,.09,.1,1.85,'FAF8F2',.015)
    for dz in(-.88,.88): box(wx,WY-.06,wz+dz,1.62,.12,.1,'FAF8F2',.015)
    for i in range(8): box(wx,WY-.13,wz+.8-i*.075,1.48,.05,.05,'F2EEE4',.01)
    # ホワイトボード（左）：図だけ、文字なし
    bx,bz=-.62,1.72
    box(bx,WY-.04,bz,1.75,.06,1.22,'C9CED4',.02); box(bx,WY-.08,bz,1.65,.03,1.12,'FBFBF8',.01,.35); box(bx,WY-.14,bz-.63,1.5,.12,.04,'C9CED4',.01)
    for i,(hh_,c) in enumerate(((.22,'6F93AE'),(.36,'8FAF9A'),(.30,'E3B75F'),(.50,'D98C6A'))): box(bx-.60+i*.17,WY-.10,bz-.34+hh_/2,.11,.02,hh_,c,.006)
    box(bx-.34,WY-.10,bz-.36,.74,.015,.014,'59636E',0)
    for i in range(3): box(bx+.42,WY-.10,bz+.30-i*.13,(.52,.44,.36)[i],.015,.028,'9FB2C2',.004)
    for i,c in enumerate(('E3B75F','8FAF9A','D98C6A')): box(bx+.24+i*.20,WY-.11,bz-.25,.15,.012,.15,c,.004,rz=0)
    # 時計
    cx_=-.05; cyl(cx_,WY-.06,2.72,.17,.07,'FAF8F2',.02,(math.pi/2,0,0)); cyl(cx_,WY-.1,2.72,.135,.02,'FFFFFF',0,(math.pi/2,0,0))
    hh,mm=(int(sys.argv[5]),int(sys.argv[6])) if len(sys.argv)>6 else (14,0)
    for an,ln,wd in((math.radians(hh*30+mm/2),.072,.020),(math.radians(mm*6),.108,.014)):
        o=box(cx_+math.sin(an)*ln/2,WY-.13,2.72+math.cos(an)*ln/2,wd,.02,ln,'3A3F48',0); o.rotation_euler=(0,an,0)
    def desk(x,y,w=1.5,fl=1):
        box(x,y,.74,w,.72,.06,'E3C7A2',.025)
        for s in(-1,1): box(x+s*(w/2-.06),y,.36,.06,.6,.72,'F1EDE4',.015)
        box(x,y+.3,.98,w,.05,.5,'A9BECB',.02)
        box(x,y+.08,1.13,.62,.05,.4,'34414F',.025); box(x,y+.05,1.13,.56,.01,.34,'BFDDEB',.0,.4,.7)
        cyl(x,y+.1,.86,.035,.2,'34414F'); box(x,y+.08,.785,.25,.18,.02,'34414F',.01)
        box(x,y-.18,.785,.42,.14,.025,'F4F1EA',.01)
        cyl(x+.45*fl,y-.15,.83,.045,.11,'D98C6A',.012)
        box(x-.5*fl,y-.05,.82,.24,.3,.1,'F7F4EC',.01,rz=.1)
    def chair(x,y,h,rz=0):
        box(x,y,.5,.5,.48,.1,h,.045,rz=rz); box(x-.2*math.sin(-rz),y-.22,.88,.46,.1,.56,h,.045,rz=rz)
        cyl(x,y,.27,.03,.4,'59636E'); cyl(x,y,.06,.26,.05,'59636E',.02)
    for x,c in((-.95,'6F93AE'),(-.32,'D98C6A'),(.32,'6F93AE'),(.95,'8FAF9A')): chair(x,11.6,c,.05)
    # 観葉植物
    def plant(x,y,s):
        cyl(x,y,.19*s,.15*s,.38*s,'F4EFE5',.02,r2=.2*s); cyl(x,y,.375*s,.17*s,.03*s,'6B5040')
        for i in range(15):
            a=i*2.4; t=.25+.5*((i*7)%15)/15; L=.34*s
            ball(x+math.sin(t)*L*math.cos(a)*1.1,y+math.sin(t)*L*math.sin(a)*1.1,.42*s+math.cos(t)*L+.02*i*s,(.075*s,.03*s,.3*s),('5E8F6B','79A67F','4C7D5E')[i%3],(0,t,a))
    plant(1.42,10.7,1.05); 
    # ペンダント照明
    for x in(-.75,.75):
        cyl(x,11.6,3.0,.2,.17,'F2EEE4',.02,r2=.08); ball(x,11.6,2.92,(.09,.09,.07),'FFE9C4').data.materials[0]=mat('FFE9C4',.5,.3 if NIGHT else 5)
        cyl(x,11.6,3.6,.01,1.1,'59636E',0)
def area(loc,tgt,size,p,c):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=p; l.color=c; o=bpy.data.objects.new('a',l); S.collection.objects.link(o)
    o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False

E=.13 if NIGHT else .75 if EVE else 1; K=(.55,.68,1) if NIGHT else (1,.72,.45) if EVE else (1,.94,.84)
area((3.6,6.2,4.6),(0,9,.4),1.0,520*E,K); area((-2.8,5,3.6),(0,11,1),3,110*E,(.86,.93,1)); area((1.5,11.4,4.0),(0,12.8,.8),2.5,120*E,(1,.96,.9))
if NIGHT: area((-.9,11.5,2.2),(-.8,12.6,.7),.4,38,(1,.72,.4))
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; n=w.node_tree.nodes['Background']; n.inputs[0].default_value=(.45,.58,1,1) if NIGHT else (.8,.88,1,1); n.inputs[1].default_value=.10 if NIGHT else .3 if EVE else .36
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=sm; S.cycles.use_denoising=True; S.cycles.max_bounces=4; S.cycles.use_adaptive_sampling=True
S.render.threads_mode='FIXED'; S.render.threads=int(os.environ.get('THR','4'))
S.render.resolution_x=1080; S.render.resolution_y=1920; S.render.resolution_percentage=int(sc*100)
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA' if kind=='table' else 'RGB'
S.render.filepath=os.path.abspath(out); bpy.ops.render.render(write_still=True)
