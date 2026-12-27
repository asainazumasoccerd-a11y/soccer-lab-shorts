import sys,numpy as np,cv2
from PIL import Image
from scipy import ndimage as ndi
from pymatting import estimate_alpha_cf, estimate_foreground_ml
src,out=sys.argv[1:3]
im=np.asarray(Image.open(src).convert('RGB')).astype(float)/255
H,W=im.shape[:2]
yy,xx=np.mgrid[0:H,0:W]; u=xx/W*2-1; v=yy/H*2-1
A=np.stack([u**i*v**j for i in range(5) for j in range(7-i)],-1)
m=np.ones((H,W),bool); m[180:1640,330:1080]=0
for _ in range(4):
    c,*_=np.linalg.lstsq(A[m][::11],im[m][::11],rcond=None); bg=A@c
    d=np.abs(im-bg).max(-1); m=(d<.035); m&=ndi.binary_erosion(m,iterations=3)
lab=cv2.cvtColor(im.astype('f4'),cv2.COLOR_RGB2LAB); lb=cv2.cvtColor(bg.astype('f4'),cv2.COLOR_RGB2LAB)
dc=np.hypot(*(lab-lb)[...,1:].transpose(2,0,1)); dl=(lab-lb)[...,0]
fg=(dc>9)|(np.abs(dl)>24)
fg=ndi.binary_opening(fg,iterations=2); l,n=ndi.label(fg); s=ndi.sum(fg,l,range(1,n+1)); fg=l==1+np.argmax(s)
fg=ndi.binary_fill_holes(fg)
# 脚の間・靴まわりの床影を除外（スーツ/靴より明るい床）
low=yy>1310; fg&=~(low&(lab[...,0]>36)&(lab[...,2]<-4.5)); fg=ndi.binary_opening(fg,iterations=2)|(fg&~low)
sure=ndi.binary_erosion(fg,iterations=6); un=ndi.binary_dilation(fg,iterations=7)
tri=np.where(sure,1.,np.where(un,.5,0.))
# leg gap may be filled only if enclosed; it is open to the floor
y0,y1,x0,x1=170,1660,310,1100
a=np.zeros((H,W)); F=im.copy()
a[y0:y1,x0:x1]=estimate_alpha_cf(im[y0:y1,x0:x1],tri[y0:y1,x0:x1])
F[y0:y1,x0:x1]=estimate_foreground_ml(im[y0:y1,x0:x1],a[y0:y1,x0:x1])
a=np.clip((a-.06)/.88,0,1)
o=np.dstack([F,a]); Image.fromarray((np.clip(o,0,1)*255+.5).astype('u1')).save(out)
g=np.full_like(F,[.85,.8,.7]); c=F*a[...,None]+g*(1-a[...,None]); Image.fromarray((np.clip(c,0,1)*255).astype('u1')).save(out[:-4]+'_chk.png')
