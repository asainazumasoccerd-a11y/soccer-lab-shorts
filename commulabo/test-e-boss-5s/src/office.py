"""クレイ調オフィス背景。人物の影だけ落とす（人物本体は合成側）。 python3 office.py out.png scale samples"""
import bpy,sys,math,random
from mathutils import Vector
out,sc,sm=sys.argv[1],float(sys.argv[2]),int(sys.argv[3])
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
H=1.35; pitch=math.radians(2.1)
cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); S.collection.objects.link(cam); S.camera=cam
cam.location=(0,0,H); cam.rotation_euler=(math.pi/2-pitch,0,0)
cd.sensor_fit='VERTICAL'; cd.sensor_height=24; F=960/(1.483/9); cd.lens=24*F/1920
cd.dof.use_dof=True; cd.dof.focus_distance=8.7; cd.dof.aperture_fstop=.75
def floor(px,py):
    a=pitch+math.atan((py-960)/F); y=H/math.tan(a); return (px-540)/F*math.hypot(y,H),y
WY=13.6
# 部屋
box(0,8,-.05,14,16,.1,'C2A783',0,.5)
box(0,WY+.05,2,14,.1,4.4,'DCD6C6',0,.8)
box(0,WY-.02,.09,14,.06,.18,'F5F1E8',.01)
box(-3.6,8,2,.1,16,4.4,'DDE3E4',0,.8)
# 窓（右）
wx,wz=.95,1.95
box(wx,WY-.01,wz,2.0,.05,1.75,'D4E8F2',0,.5,1.1)
for dx in(-1,0,1): box(wx+dx,WY-.06,wz,.09,.1,1.85,'FAF8F2',.015)
for dz in(-.88,.88): box(wx,WY-.06,wz+dz,2.12,.12,.1,'FAF8F2',.015)
for i in range(8): box(wx,WY-.13,wz+.8-i*.075,1.98,.05,.05,'F2EEE4',.01)
# 時計・ボード（左）
cyl(-1.12,WY-.06,2.62,.21,.07,'FAF8F2',.02,(math.pi/2,0,0)); cyl(-1.12,WY-.1,2.62,.165,.02,'FFFFFF',0,(math.pi/2,0,0))
box(-1.12,WY-.13,2.68,.022,.02,.12,'3A3F48',0); box(-1.075,WY-.13,2.62,.1,.02,.022,'3A3F48',0)
# 書棚
bx,by=-1.12,WY-.3
box(bx,by,.98,1.0,.42,1.96,'D9B48A',.03); 
for k,z in enumerate((.28,.86,1.44)):
    box(bx,by-.17,z+.14,.88,.12,.46,'8E6E50',.01)
    x=bx-.38
    while x<bx+.34:
        w=random.choice((.07,.085,.1)); h=random.uniform(.28,.38)
        if random.random()<.85: box(x+w/2,by-.24,z-.08+h/2,w*.9,.16,h,random.choice(('6F93AE','E8E2D4','D98C6A','8FAF9A','E3B75F','4F6C88')),.012)
        x+=w
ball(bx+.3,by,2.06,(.1,.1,.09),'8FAF9A')
# デスク島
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
desk(1.12,12.3,1.6); chair(1.0,11.75,'6F93AE',.25)
desk(-.55,12.5,1.35,-1); chair(-.5,11.95,'D98C6A',-.2)
# 観葉植物
def plant(x,y,s):
    cyl(x,y,.19*s,.15*s,.38*s,'F4EFE5',.02,r2=.2*s); cyl(x,y,.375*s,.17*s,.03*s,'6B5040')
    for i in range(15):
        a=i*2.4; t=.25+.5*((i*7)%15)/15; L=.34*s
        ball(x+math.sin(t)*L*math.cos(a)*1.1,y+math.sin(t)*L*math.sin(a)*1.1,.42*s+math.cos(t)*L+.02*i*s,(.075*s,.03*s,.3*s),('5E8F6B','79A67F','4C7D5E')[i%3],(0,t,a))
plant(1.42,10.7,1.05); 
# ペンダント照明
for x in(-.75,.75):
    cyl(x,11.6,3.0,.2,.17,'F2EEE4',.02,r2=.08); ball(x,11.6,2.92,(.09,.09,.07),'FFE9C4').data.materials[0]=mat('FFE9C4',.5,5)
    cyl(x,11.6,3.6,.01,1.1,'59636E',0)
# 人物の影用プロキシ（カメラからは不可視）
def proxy(k,ox,oy,cx,hh):
    # ox: 画像原点x, k: 倍率, シート座標→画面→床
    px=lambda X:ox+X*k
    fy=oy
    Y=floor(540,fy)[1]; u=lambda p:(p-540)/F*Y
    L=[]
    for X0,X1,X2 in((505,697,'l'),(767,893,'r')):
        x0,x1=u(px(X0)),u(px(X1)); r=(x1-x0)/2
        L.append(ball((x0+x1)/2,Y+(.03),.05,(r*.97,.16,.075),'333333'))
        lx=(u(px(560))+u(px(705)))/2 if X2=='l' else (u(px(765))+u(px(905)))/2
        L.append(cyl(lx,Y+.05,hh*.17,hh*.047,hh*.28,'333333'))
    c=u(px(cx)); L.append(ball(c,Y+.05,hh*.42,(hh*.17,hh*.13,hh*.2),'333333')); L.append(ball(c,Y+.05,hh*.75,(hh*.23,hh*.2,hh*.24),'333333'))
    for o in L: o.visible_camera=False; o.visible_glossy=False
import json; P=json.load(open('layout.json'))
for n,hh in(('e',1.5),('b',1.9)):
    k,ox,oy=P[n]; proxy(k,ox,oy-6,730,hh)
# 照明: 右前上キー（シートの影の向きに合わせる）
def area(loc,tgt,size,p,c):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=p; l.color=c; o=bpy.data.objects.new('a',l); S.collection.objects.link(o)
    o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False
area((3.6,6.2,4.6),(0,9,.4),1.0,520,(1,.94,.84)); area((-2.8,5,3.6),(0,11,1),3,110,(.86,.93,1)); area((1.5,11.4,4.0),(0,12.8,.8),2.5,120,(1,.96,.9))
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.88,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.36
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=sm; S.cycles.use_denoising=True; S.cycles.max_bounces=5
S.render.resolution_x=1080; S.render.resolution_y=1920; S.render.resolution_percentage=int(sc*100)
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'
S.render.filepath=out; S.render.image_settings.file_format='PNG'
import os; S.render.filepath=os.path.abspath(out); bpy.ops.render.render(write_still=True)
