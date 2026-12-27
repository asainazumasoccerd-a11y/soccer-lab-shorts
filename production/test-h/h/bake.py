# 動きを骨格に入れ、布を計算し、頂点キャッシュ(npz)に書き出す
from chars import *
import anim,sys
def keyframe(rig,B,f0=0):
    n=len(next(iter(B.values())));rig.animation_data_create();act=bpy.data.actions.new(rig.name);rig.animation_data.action=act
    for j,M in B.items():
        pb=rig.pose.bones[j];pb.rotation_mode='QUATERNION';q=anim.R.from_matrix(M[:,:3,:3]).as_quat()[:,[3,0,1,2]]
        for i in range(1,n):
            if (q[i]*q[i-1]).sum()<0:q[i]=-q[i]
        for path,D in(('rotation_quaternion',q),('location',M[:,:3,3])):
            for c in range(D.shape[1]):
                fc=act.fcurve_ensure_for_datablock(rig,f'pose.bones["{j}"].{path}',index=c);fc.keyframe_points.add(n);k=np.zeros((n,2),'f4');k[:,0]=np.arange(n)+f0;k[:,1]=D[:,c];fc.keyframe_points.foreach_set('co',k.ravel());fc.keyframe_points.foreach_set('interpolation',np.ones(n,'i4'));fc.update()
def hands(rig):
    # 指を軽く曲げる（実測データに指の動きはない）
    for s in('Left','Right'):
        for b,e in((s+'FingerBase',(.38,0,0)),(s+'HandFinger1',(.62,0,0)),(s[0]+'Thumb',(.25,0,0))):
            if b in rig.pose.bones:pb=rig.pose.bones[b];pb.rotation_mode='XYZ';pb.rotation_euler=e
def cloth(o,col,mass,stiff,q=7):
    m=o.modifiers.new('cloth','CLOTH');s=m.settings;s.quality=q;s.mass=mass;s.tension_stiffness=s.compression_stiffness=stiff;s.shear_stiffness=stiff*.4;s.bending_stiffness=.015;s.tension_damping=s.compression_damping=6;s.air_damping=1.2;s.vertex_group_mass='pin';s.pin_stiffness=1;s.time_scale=.5  # 60fpsで計算
    c=m.collision_settings;c.collision_quality=3;c.distance_min=.004;c.use_self_collision=False;return m
def run(P,B,pre=40,name='x',log=True):
    """pre：Aポーズから最初の姿勢へ移る助走。キャッシュは助走の後だけ"""
    import time;sc=bpy.context.scene;rig=P['rig'];n=len(next(iter(B.values())))
    BB={}
    for j,M in B.items():
        q=anim.R.from_matrix(M[0,:3,:3]);r=q.as_rotvec();u=anim.sm(np.arange(pre)/(pre-10));X=np.tile(np.eye(4),(pre,1,1));X[:,:3,:3]=anim.R.from_rotvec(u[:,None]*r).as_matrix();X[:,:3,3]=M[0,:3,3]*(u[:,None] if j!='Hips' else 1);BB[j]=np.concatenate([X,M])
    keyframe(rig,BB,1);hands(rig);sc.frame_start=1;sc.frame_end=n+pre;sc.render.fps=60;sc.gravity=(0,0,-9.81)
    col=P['collider'];c=col.modifiers.new('col','COLLISION');col.collision.thickness_outer=.003;col.collision.cloth_friction=6;col.hide_render=True
    for k,ms,st in(('shirt',.15,9),('shorts',.2,14)):
        m=cloth(P[k],col,ms,st);m.point_cache.frame_start=1;m.point_cache.frame_end=n+pre
    obs=[k for k in('body','shirt','shorts','socks','eyes','eyebrows','eyelashes','clothes') if k in P];out={k:[] for k in obs};hm=[]
    t=time.time()
    for f in range(1,n+pre+1):
        sc.frame_set(f)
        if f<=pre:continue
        dg=bpy.context.evaluated_depsgraph_get()
        for k in obs:
            e=P[k].evaluated_get(dg);me=e.to_mesh();v=np.empty(len(me.vertices)*3,'f4');me.vertices.foreach_get('co',v);w=np.array(e.matrix_world);v=v.reshape(-1,3)@w[:3,:3].T+w[:3,3];out[k].append(v.astype('f4'));e.to_mesh_clear()
        hm.append(np.array(P['hair'].evaluated_get(dg).matrix_world) if 'hair' in P else np.eye(4))
        if f%60==0 and log:print(name,f,round(time.time()-t,1),flush=True)
    np.savez(S+f'cache/{name}.npz',hair=np.array(hm),**{k:np.array(v) for k,v in out.items()});print(name,'saved',n,round(time.time()-t,1),flush=True)
