"""靴の輪郭トレース。シート座標のマスクを返す（matte後の靴部分を置き換える）"""
import numpy as np,cv2,sys
from scipy.interpolate import splprep,splev
P={'e':[[(212,62),(130,100),(75,145),(50,190),(46,230),(52,262),(78,281),(130,289),(200,290),(300,285),(390,272),(460,256),(540,250),(598,241),(618,220),(622,180),(612,110)],
        [(857,130),(838,200),(829,260),(832,295),(848,315),(890,328),(960,334),(1040,334),(1110,327),(1165,313),(1198,285),(1212,250),(1211,200),(1188,130)]],
   'b':[[(216,62),(130,102),(75,145),(45,190),(37,230),(42,265),(64,282),(110,288),(200,287),(300,280),(390,266),(470,255),(560,252),(604,242),(620,220),(622,180),(608,110)],
        [(880,130),(868,200),(862,260),(867,300),(887,320),(940,332),(1030,335),(1120,332),(1190,321),(1222,300),(1229,260),(1220,200),(1192,126)]]}
def masks(who,shape,q=8):
    h,w=shape; y0,y1,x0,x1=1500,1630,480,930; r=[]
    for p in P[who]:
        a=np.array(p,float)/3+(490,1500); tck,_=splprep(a.T,s=1.5); c=np.array(splev(np.linspace(0,1,300),tck)).T
        m=np.zeros(((y1-y0)*q,(x1-x0)*q),'u1'); cv2.fillPoly(m,[((c-(x0,y0))*q).round().astype('i4')],255)
        m=cv2.erode(m,np.ones((3,3),'u1'),iterations=q//2); m=cv2.GaussianBlur(m,(0,0),q*.45)
        o=np.zeros(shape,'f4'); o[y0:y1,x0:x1]=cv2.resize(m,(x1-x0,y1-y0),interpolation=cv2.INTER_AREA)/255.; r.append(o)
    return r
if __name__=='__main__':
    who,src,png=sys.argv[1:]
    s=cv2.imread(src).astype('f4')/255; f=cv2.imread(png,-1).astype('f4')/255; m=np.maximum(*masks(who,f.shape[:2]))
    y=np.arange(f.shape[0])[:,None]; low=y>1547; a=np.where(low,m,np.maximum(f[...,3],m)); use=(m>0)&((y>1530))
    f[...,:3][use]=s[use]; f[...,3]=a; cv2.imwrite(png,(np.clip(f,0,1)*255+.5).astype('u1'))
