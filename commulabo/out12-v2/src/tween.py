"""動きが速くて補間だとにじむ所を探し、間のコマを本描画の対象として出す。出力：1行に「カット コマ番号…」"""
import cv2,os,sys,numpy as np; from pathlib import Path
W=Path(os.environ.get('C_WORK',Path(__file__).resolve().parent.parent/'.work'))
for d in sorted((W/'fr').glob('??')):
    s=sorted(d.glob('?????.png')); n=[int(p.stem) for p in s]; I=[cv2.resize(cv2.imread(str(p)),(181,321),interpolation=cv2.INTER_AREA) for p in s]; G=[cv2.cvtColor(x,cv2.COLOR_BGR2GRAY) for x in I]; o=[]
    for i in range(len(s)-1):
        f=cv2.calcOpticalFlowFarneback(G[i],G[i+1],None,.5,4,21,3,7,1.5,0); h,w=G[i].shape; x,y=np.meshgrid(np.arange(w),np.arange(h))
        k=cv2.remap(I[i+1],(x+f[...,0]).astype(np.float32),(y+f[...,1]).astype(np.float32),cv2.INTER_LINEAR); r=cv2.blur(np.abs(k.astype(float)-I[i]).mean(2),(12,12)).max()   # 動きを戻しても合わない所
        c=(cv2.blur(np.abs(I[i+1].astype(float)-I[i]).mean(2),(12,12))>30).mean()   # 大きく変わった面積
        if r>100 or c>.24: o+=range(n[i]+1,n[i+1])
    if o: print(d.name,*o)
