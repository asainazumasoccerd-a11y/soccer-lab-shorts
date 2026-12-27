"""サムネイル。動画と同じ部品で描く。 python thumb.py 出力.png"""
import sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
import film as F
o=F.drawbg('am',1.15,cx=700,cy=900,blur=3); r=F.P.render
r(o,'b_angry',385,1700,.98,0,shadow=False); F.desk(o,400,1810,1.16); r(o,'e_panic',690,2000,.86,0,talk=.5)
o=np.clip(o,0,1)*F.VG
for s,sz,y,c in(('忙しそうで',150,185,F.CR),('言えない',246,385,F.HOT)):
    im=Image.new('RGBA',(1080,420),(0,0,0,0)); ImageDraw.Draw(im).text((540,220),s,font=F.font(sz),anchor='mm',fill=(30,16,10,170),stroke_width=30,stroke_fill=(30,16,10,170)); im=im.filter(ImageFilter.GaussianBlur(11)); ImageDraw.Draw(im).text((540,210),s,font=F.font(sz),anchor='mm',fill=c,stroke_width=24,stroke_fill=F.INK); F.paste(o,np.array(im),540,y)
Image.fromarray((np.clip(o,0,1)*255+.5).astype('u1')).save(sys.argv[1])
