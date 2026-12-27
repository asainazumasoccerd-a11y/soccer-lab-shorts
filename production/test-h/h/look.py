# EXR → 確認用PNG（簡易現像）
import OpenEXR,numpy as np,sys
from PIL import Image
def rd(p):
    with OpenEXR.File(p) as f:
        d={k:v.pixels for q in f.parts for k,v in q.channels.items()};return np.array(d['ViewLayer.Combined'][...,:3],'f4'),np.array(d['ViewLayer.Depth.Z'],'f4')
def dev(c,e=1.):
    x=np.maximum(c*e,0);a,b,g,d,h=2.51,.03,2.43,.59,.14;y=np.clip((x*.6*(a*x*.6+b))/(x*.6*(g*x*.6+d)+h),0,1);return (np.where(y<=.0031308,12.92*y,1.055*y**(1/2.4)-.055)*255).astype('u1')
if __name__=='__main__':
    fs=sys.argv[2:];im=[Image.fromarray(dev(rd(f)[0])).resize((360,640),Image.LANCZOS) for f in fs];w=min(len(im),6);h=(len(im)-1)//w+1;W=Image.new('RGB',(360*w,640*h))
    for i,x in enumerate(im):W.paste(x,(i%w*360,i//w*640))
    W.save(sys.argv[1])
