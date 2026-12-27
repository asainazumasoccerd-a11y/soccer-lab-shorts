"""サムネイル：動画と同じ会議室・同じ人形を、高い画質で描き直して文字をのせる"""
import sys; from shots import *
raw=WORK/'thumb_raw.png'
if '--text' not in sys.argv:
    s=reset(pct=100,spp=40); s.cycles.adaptive_threshold=.03; R=Room(); camera(); t=T['m3']+.35; A3(R,t); R.cold(.32); R.snow(t,1.)
    R.C['mogo'].pose(loc=R.P['mogo'],rz=pi,tilt=-.05,eyes=1.22,pupil=.36,brow=(.85,.8),mouth='wavy',mw=1.05,arms=((.75,.7),(.75,.7)),ant=(.12,0),gaze=(0,.05))
    CAM((.28,1.05,1.95),(0,-2.75,1.98),26,focus=(0,-1.9,1.5),f=2.8); s.render.filepath=str(raw); bpy.ops.render.render(write_still=True)
from PIL import Image,ImageDraw,ImageFont,ImageFilter
im=Image.open(raw).convert('RGBA'); F=lambda z:ImageFont.truetype(str(TOOLS/'ttf/MPLUSRounded1c-Black.ttf'),z)
def put(s,y,z,fill,st,sc):
    global im
    f=F(z); x=(1080-f.getlength(s))/2; g=Image.new('RGBA',im.size,(0,0,0,0)); ImageDraw.Draw(g).text((x,y+14),s,font=f,fill=(25,15,30,190),stroke_width=st+4,stroke_fill=(25,15,30,190)); im=Image.alpha_composite(im,g.filter(ImageFilter.GaussianBlur(16))); ImageDraw.Draw(im).text((x,y),s,font=f,fill=fill,stroke_width=st,stroke_fill=sc)
put('急に聞かれて',150,132,(255,214,74),20,(62,36,28)); put('まっしろ',300,250,(255,255,255),30,(62,36,28))
im.convert('RGB').point(lambda v:min(255,(v+1)//3*3)).save(ROOT/'thumbnail.png',optimize=True)  # 見た目を変えずに2MB未満へ
print('thumb ok')
