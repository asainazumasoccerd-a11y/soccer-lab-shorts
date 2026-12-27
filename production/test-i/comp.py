# 背景をぼかし、人物の層を重ね、照明のにじみを足して PNG 連番にする： comp.py 入力フォルダ 出力フォルダ [コマ番号...]
import sys,os,numpy as np,cv2,OpenEXR
from concurrent.futures import ThreadPoolExecutor
I,O=sys.argv[1],sys.argv[2];os.makedirs(O,exist_ok=True);only=[int(x) for x in sys.argv[3:]]
ORD=[('A',f) for f in range(90)]+[('F2',f) for f in range(60)]
W,H=1080,1920
enc=lambda x:np.where(x<=.0031308,12.92*x,1.055*np.maximum(x,1e-6)**(1/2.4)-.055)
dec=lambda x:np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
def disc(r):y,x=np.mgrid[-r:r+1,-r:r+1];k=((x*x+y*y)<=r*r+r*.5).astype('f4');return k/k.sum()
def one(i):
    c,f=ORD[i]
    with OpenEXR.File(f'{I}/{c}_bg_{f:04d}.exr') as z:b=np.array(z.parts[0].channels['RGB'].pixels[...,:3],'f4')
    if c=='A': # 顔の寄り：背景は大きくぼかして玉ボケに
        s=b.shape[1]/W;b=cv2.filter2D(b,-1,disc(int(30*s)),borderType=cv2.BORDER_REFLECT);b=cv2.resize(b,(W,H),interpolation=cv2.INTER_CUBIC);b=np.maximum(b,0)*.92
    else:      # 全身：遠くだけ軽くぼかす
        b=cv2.resize(b,(W,H),interpolation=cv2.INTER_LINEAR);q=cv2.filter2D(b,-1,disc(7),borderType=cv2.BORDER_REFLECT);y=np.arange(H)[:,None,None]/H;w=np.clip((.70-y)/.10,0,1);b=b*(1-w)+q*w
    g=np.maximum(b-.9,0);b=np.minimum(b,1.2)+.35*cv2.GaussianBlur(np.minimum(g,4),(0,0),26)
    a=cv2.imread(f'{I}/{c}_ch_{f:04d}.png',-1).astype('f4')/255;al=a[...,3:];x=enc(np.clip(b,0,1))*(1-al)+a[...,2::-1]*al
    y=np.arange(H)[:,None,None]/H;x*=1-.16*np.clip(.32-y,0,1)/.32
    cv2.imwrite(f'{O}/{i:04d}.png',(np.clip(x,0,1)[...,::-1]*255+.5).astype('u1'))
cv2.setNumThreads(1)
with ThreadPoolExecutor(4) as e:list(e.map(one,only or range(len(ORD))))
