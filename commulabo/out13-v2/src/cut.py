"""参照シートからポーズを切り抜く（背景推定→アルファ推定→2倍に拡大）。 python cut.py <画像フォルダ> <出力>"""
import sys,numpy as np,cv2
from PIL import Image
from multiprocessing import get_context
from scipy import ndimage as ndi
from pymatting import estimate_alpha_cf,estimate_foreground_ml
src,out=sys.argv[1:3]; P=dict(tl=(0,0,698,874),tr=(711,0,1408,874),bl=(0,886,698,1760),br=(711,886,1408,1760))
J=dict(e_phone=(1,None),e_happy=(2,'tr'),e_panic=(2,'bl'),e_fist=(2,'br'),e_tap=(3,'tr'),e_wave=(3,'bl'),b_base=(4,None),b_angry=(5,'tl'),b_sigh=(5,'tr'),b_smile=(5,'bl'),b_thumb=(5,'br'))
def run(n):
    f,q=J[n]; im=Image.open(f'{src}/{f}.webp').convert('RGB'); im=im.crop(P[q]) if q else im.resize((704,880),Image.LANCZOS); big=im if q else Image.open(f'{src}/{f}.webp').convert('RGB')
    a=np.asarray(im).astype(float)/255; H,W=a.shape[:2]; yy,xx=np.mgrid[0:H,0:W]; u=xx/W*2-1; v=yy/H*2-1
    A=np.stack([u**i*v**j for i in range(5) for j in range(7-i)],-1); m=np.ones((H,W),bool); m[70:830,90:600]=0
    for _ in range(4):
        c,*_=np.linalg.lstsq(A[m][::5],a[m][::5],rcond=None); bg=A@c; m=np.abs(a-bg).max(-1)<.035; m&=ndi.binary_erosion(m,iterations=2)
    L=cv2.cvtColor(a.astype('f4'),cv2.COLOR_RGB2LAB); B=cv2.cvtColor(bg.astype('f4'),cv2.COLOR_RGB2LAB); d=L-B
    fg=(np.hypot(d[...,1],d[...,2])>9)|(np.abs(d[...,0])>22); low=yy>H*.745; fg&=~(low&(L[...,0]>34)&(L[...,2]<-3.5))
    fg=ndi.binary_opening(fg,iterations=1); l,k=ndi.label(fg); s=ndi.sum(fg,l,range(1,k+1)); fg=l==1+np.argmax(s)
    h=ndi.binary_fill_holes(fg)&~fg; l,k=ndi.label(h)   # 腕の輪の中など背景色の穴は残す
    for i in range(1,k+1):
        z=l==i
        if z.sum()<60 or np.hypot(d[...,1],d[...,2])[z].mean()+np.abs(d[...,0][z]).mean()>9: fg|=z
    tri=np.where(ndi.binary_erosion(fg,iterations=3),1.,np.where(ndi.binary_dilation(fg,iterations=3),.5,0.))
    al=np.clip((estimate_alpha_cf(a,tri)-.06)/.88,0,1); w2,h2=(W*2,H*2) if q else big.size
    A2=cv2.resize(al.astype('f4'),(w2,h2),interpolation=cv2.INTER_CUBIC).clip(0,1); A2=np.clip((A2-.5)*1.35+.5,0,1)
    F=cv2.resize(a.astype('f4'),(w2,h2),interpolation=cv2.INTER_LANCZOS4) if q else np.asarray(big).astype('f4')/255
    if q: F=F+(F-cv2.GaussianBlur(F,(0,0),1.6))*.55
    F=estimate_foreground_ml(F.astype('f8'),A2.astype('f8')); o=np.dstack([F,A2]).clip(0,1); Image.fromarray((o*255+.5).astype('u1')).save(f'{out}/{n}.png'); return n
if __name__=='__main__':
    with get_context("spawn").Pool(4) as p: print(p.map(run,J,1))
