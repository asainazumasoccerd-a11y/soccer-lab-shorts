"""python render.py カット名 [--pct 67] [--spp 14] [--out DIR] [--at 秒 秒 …|--n 枚数]"""
import argparse,time; from shots import *
a=argparse.ArgumentParser(); a.add_argument('shot'); a.add_argument('--pct',type=int,default=67); a.add_argument('--spp',type=int,default=8); a.add_argument('--out',default=str(WORK/'fr')); a.add_argument('--at',type=float,nargs='*'); a.add_argument('--n',type=int,default=0); a.add_argument('--frames',type=int,nargs='*'); a.add_argument('--threads',type=int,default=0); a.add_argument('--thr',type=float,default=.1)
a=a.parse_args(); n=a.shot; s=reset(pct=a.pct,spp=a.spp,threads=a.threads); s.cycles.adaptive_threshold=a.thr; s.cycles.adaptive_min_samples=min(4,a.spp)
S=build(n); fn=globals()[n]; o=Path(a.out)/n; o.mkdir(parents=True,exist_ok=True); t0,t1=SH[n]; f0,f1=round(t0*30),round(t1*30)
if a.frames: fs=a.frames
elif a.at: fs=[f0+round(x*30) for x in a.at]
elif a.n: fs=[f0+round((f1-1-f0)*i/(a.n-1)) for i in range(a.n)]
else: e=f0+round(HOLD[n]*30) if n in HOLD else f1; fs=list(range(f0,e+STEP[n]-1,STEP[n]))
T0=time.time(); c=0
for f in fs:
    p=o/f'{f:05d}.png'
    if p.exists() and not(a.at or a.n): continue
    fn(S,f/30); s.render.filepath=str(p)+'.tmp.png'; bpy.ops.render.render(write_still=True); os.replace(str(p)+'.tmp.png',p); c+=1
print('DONE',n,c,'frames',round((time.time()-T0)/max(1,c),2),'s/frame',flush=True)
