"""カット割りと演技。t は動画全体の秒"""
import json
from sets import *
TL=json.loads((WORK/'timeline.json').read_text()); LN={l['id']:l for l in TL['lines']}; T={k:l['t'] for k,l in LN.items()}; E={k:l['t']+l['d'] for k,l in LN.items()}; END=TL['total']
def talk(t,*ids):
    for i in ids:
        l=LN[i]; e=l['env']; x=(t-l['t'])*30
        if -1<x<len(e)+1:
            m=max(e); g=lambda k:e[k]/m if 0<=k<len(e) else 0; a=int(math.floor(x)); v=max(g(a),(g(a-1)+g(a+1))*.5); return clamp(v**.7)
    return 0.
def osc(t,t0,a,f=2.2,d=4.): return a*math.exp(-d*(t-t0))*math.sin(2*pi*f*(t-t0)) if t>t0 else 0.
def pop(t,t0,d=.35,o=1.7):   # ぽんと出る（少し行き過ぎて戻る）
    x=clamp((t-t0)/d); return 1+(o+1)*(x-1)**3+o*(x-1)**2 if x>0 else 0.
def blink(t,*ts): return max([clamp(1-abs(t-b)/.10) for b in ts]+[0.])
br=lambda t,p=0:.012*math.sin(t*2.6+p)
def bl(t,*ts): b=blink(t,*ts); return dict(lid=b,lidlo=b)
bump=lambda u,a,d:math.sin(pi*clamp((u-a)/d))
def CAM(*a,**k): cam(bpy.context.scene.camera,*a,**k)
def sky(a,b,k,s0,s1):
    n=bpy.context.scene.world.node_tree.nodes['Background']; n.inputs[0].default_value=[mix(x,y,k) for x,y in zip(srgb(a),srgb(b))]; n.inputs[1].default_value=mix(s0,s1,k)

# ---- 会議室 ----
AWAY=(0,-9,-5)
def pov(R,t,t0,first):
    """モゴの目線。全員がいっせいにこちらを向く"""
    C=R.C; P=R.P; me=V((0,-3.2,1.8)); u=t-t0; tk=T['k1' if first else 'k3']; sn=tk-t0+.62; d=ss(u,0,2.3)
    for k,a0,dl in(('piko',1.5,0),('powa',-1.4,.10)):
        x=ss(u,sn+dl,sn+dl+.20); to=facing(P[k],me); w=osc(u,sn+dl+.16,.13,3.,6)
        C[k].pose(loc=P[k],rz=mix(to+a0*(1 if first else .8),to,x),tilt=w,sq=br(t,1 if k=='piko' else 3)-osc(u,sn+dl+.1,.09,3.2,6),pupil=mix(.82,.52,x),eyes=1+.16*x,brow=(.9*x,0),mouth='flat' if x>.5 else 'smile',mw=.55 if x>.5 else 1,ant=(w*2,0),arms=((.1,.7),(.1,.7)),**bl(u,.35 if k=='piko' else .2))
    o=talk(t,'k1','k3'); a=ss(u,0,.35)
    C['kaku'].pose(loc=P['kaku'],tilt=.05*math.sin(t*3),lean=(0,-.16*a),nod=.10*a+.03*o,sq=br(t)-.03*o,open=o,mouth='smile',brow=(.35*a,.1),arms=((.15,.3),(.35+.5*a+.15*o,1.15*a)),pupil=.72,**bl(u,1.95))
    sh=.012; k=mix(24,30,d) if first else mix(26,31,d); q=clamp((u-sn)/.3)
    CAM((sh*math.sin(t*2.1),mix(-3.35,-3.1,d),1.92+sh*math.sin(t*2.9)),(0,2.2,1.86),k,focus=V((0,mix(2.4,1.6,q),1.6)),f=4.0)
def A1(R,t): R.cold(0); R.C['mogo'].pose(loc=AWAY); pov(R,t,0,True)
def A4(R,t): R.cold(0); R.C['mogo'].pose(loc=AWAY); pov(R,t,SH['A4'][0],False)
def back(R,t):
    for k,p in(('piko',0),('powa',2),('kaku',4)): R.C[k].pose(loc=R.P[k],rz=facing(R.P[k],(0,-2.75,1.5)),sq=br(t,p),pupil=.7,arms=((.1,.6),(.1,.6)))
def A2(R,t):
    t0,t1=SH['A2']; u=t-t0; k=ss(u,.15,.75); R.cold(k); R.snow(t,k); back(R,t); m=T['m1']-t0; sh=osc(u,m-.08,.16,5,5); j=pop(u,m-.12,.2)
    R.C['mogo'].pose(loc=R.P['mogo'],rz=pi,sq=-.10*j+osc(u,m,.05,6,5),tilt=sh*.5,eyes=1+.25*j,pupil=mix(.75,.30,clamp(j)),brow=(1.1*k,.35*k),mouth='wavy',mw=.8,open=.35*talk(t,'m1'),arms=((.7*k,.5),(.7*k,.5)),ant=(sh*1.5,.1*sh),gaze=(.03*math.sin(u*40)*k,0))
    x=ss(u,0,t1-t0); CAM((.12,mix(1.55,.35,x),1.82),(0,-2.75,mix(1.72,1.52,x)),mix(29,30,x),focus=(0,-1.95,1.55),f=2.0,roll=.03*x)
def A3(R,t):
    t0,t1=SH['A3']; u=t-t0; R.cold(.55); R.snow(t,.6); C=R.C; o=talk(t,'m3'); tk=T['k2']-t0; fal=u-(tk+.95)
    for k,p,dl,sg in(('piko',0,.0,1),('powa',2,.12,-1)):
        to=facing(R.P[k],R.P['mogo']); a=ss(u,tk+.35+dl,tk+.75+dl)
        C[k].pose(loc=R.P[k],rz=to+1.5*sg*a,sq=br(t,p),pupil=.72,brow=(.2,0),mouth='flat',mw=.6,arms=((.1,.7),(.1,.7)),ant=(osc(u,tk+.7,.3),0),**bl(u,.8+p*.4))
    C['kaku'].pose(loc=R.P['kaku'],rz=-.75*ss(u,tk+.45,tk+.9),sq=br(t,4)-.03*talk(t,'k2'),open=talk(t,'k2'),nod=.12*bump(u,tk-.1,.5),brow=(.2,0),arms=((.15,.4),(.4,.8)))
    dn=ss(u,tk+.5,tk+1.3); shv=.015*math.sin(t*42)*(1-dn); b=blink(u,1.1,2.6)
    C['mogo'].pose(loc=R.P['mogo'],rz=pi,tilt=shv,sq=.03+.15*dn+.02*o,nod=.05+.20*dn,eyes=1.08,pupil=mix(.42,.66,dn),gaze=(mix(.35*math.sin(u*2.2),0,dn),-.55*dn),brow=(.7-.6*dn,.9),mouth='wavy' if dn<.5 else 'frown',mw=.8,open=o*.55,arms=((.05,1.1),(.05,1.1)),ant=(shv*3,.25*dn),lid=max(.25*dn,b),lidlo=b)
    if not hasattr(R,'cap'): R.cap=snowcap(C['mogo'])
    q=clamp(fal,0,.5)+.35*clamp(fal-.5,0,.3); R.cap.location=(0,-1.8*q,-4.8*q*q); R.cap.rotation_euler=(q*1.2,0,0)   # 机に落ちて、暗転まで残る
    x=ss(u,0,t1-t0); CAM((mix(.62,.35,x),mix(1.2,.95,x),2.1),(mix(-.05,-.02,x),-2.75,1.62),mix(25,27,x),focus=(0,-1.9,1.5),f=2.4)
def A5(R,t):
    t0,t1=SH['A5']; u=t-t0; C=R.C; m=T['m5']-t0; o=talk(t,'m5'); cd=clamp(1-(u-m+.55)/.9) if u>m-.55 else ss(u,.0,.45); R.cold(.85*cd)
    # 雪は話しはじめると止まり、上へ戻っていく
    R.snow(min(t,T['m5']+.25)-.9*max(0,u-m-.4),.8*ss(u,0,.4)*(1-ss(u,m+1.6,m+2.6))); back(R,t); k=pop(u,m-.62,.45,1.2); inh=bump(u,m-.55,.55); g=1-ss(u,m-.6,m-.2); lk=ss(u,m-.5,m-.35)*(1-ss(u,m-.05,m+.1))
    b=R.bm; b.scale=(.40,)*3; b.location=(-.80,-1.62,mix(.3,1.28,k)); b.rotation_euler=(-.05,.10*math.sin(t*1.3),pi-.22)
    C['mogo'].pose(loc=R.P['mogo'],rz=pi,sq=br(t)-.07*inh-.03*o,lean=(.0,-.10*ss(u,m,m+.4)),tilt=.05*math.sin(u*1.7)+.012*math.sin(t*40)*g,eyes=1+.16*g,pupil=mix(.78,.42,g),brow=(mix(.35,.9,g),mix(.45,.6,g)),mouth='wavy' if g>.5 else 'smile',open=o*.85,mw=1.05,arms=((.1,1.0),(.05,mix(.5,1.75,k))),ant=(osc(u,m-.2,.3),0),gaze=(.25*lk,-.4*lk),**bl(u,m-.02,m+1.95,m+3.6))
    x=ss(u,0,t1-t0); CAM((mix(-.55,-.25,x),mix(1.15,.8,x),1.75),(-.16,-2.75,mix(1.62,1.58,x)),mix(27,28,x),focus=(-.1,-1.9,1.5),f=2.6)
def A6(R,t):
    t0,_=SH['A6']; u=t-t0; R.cold(0); R.snow(None); o=talk(t,'k4'); C=R.C; n=bump(u,.05,.5)+.5*bump(u,.65,.4); C['mogo'].pose(loc=AWAY)
    C['kaku'].pose(loc=R.P['kaku'],nod=.22*n,sq=br(t)+.04*n,open=o,mouth='big',brow=(.5,-.1),arms=((.15,.4),(1.0+.2*n,1.0)),pupil=.80,**bl(u,.35))
    for k,p in(('piko',0),('powa',2)): C[k].pose(loc=R.P[k],rz=facing(R.P[k],(0,-1.2,0)),nod=.10*math.sin(t*5+p),sq=br(t,p),mouth='big',pupil=.85,arms=((.1,.6),(.1,.6)),ant=(.1*math.sin(t*5),0),shut='happy' if k=='powa' else None)
    CAM((-.35+.12*u,-1.9,2.0),(0,2.6,1.80),30,focus=(0,2.4,1.6),f=3.2)
def A7(R,t):
    t0,t1=SH['A7']; u=t-t0; R.cold(0); R.snow(None); C=R.C; o=talk(t,'m6'); L=T['m6']-t0+1.38; up=pop(u,L,.38,1.8); an=ss(u,L-.35,L-.02)*(1-ss(u,L,L+.12)); j=bump(u,L,.42)*.22
    back(R,t); R.C['powa'].pose(loc=(2.7,1.45,R.SEAT),rz=pi,sq=br(t,2))   # 寄ったカメラに毛がかからない位置へ
    C['mogo'].pose(loc=R.P['mogo'],rz=pi,hop=j,sq=br(t)+.16*an-.10*bump(u,L,.3)+osc(u,L+.42,.10,2.6,4)-.02*o,tilt=.04*math.sin(u*2.1),eyes=1.05,pupil=.80,brow=(mix(.4,.8,up),mix(.5,-.1,up)),open=o*mix(.6,1.,up),mw=1.1,mouth='big',arms=((mix(.15,2.05,up),mix(1.1,.15,up)),)*2,ant=(osc(u,L+.1,.5),osc(u,L+.1,.3)),gaze=(0,mix(-.35,0,up)),**bl(u,L-.75,L+1.1))
    w=R.w; w.location=(0,mix(-1.55,-2.55,clamp(up)),mix(.75,2.86,up)+j+osc(u,L+.42,-.05,2.6,4)); w.rotation_euler=(mix(-.35,0,clamp(up)),.05*math.sin(u*5)*up,pi); w.scale=(.72,)*3
    x=ss(u,0,L); y=ss(u,L-.05,t1-t0); CAM((.35-.45*y,mix(1.25,1.5,x),mix(1.9,1.45,x)),(0,-2.75,mix(1.5,2.0,x)),mix(30,28,x),focus=(0,-2.0,mix(1.4,2,x)),f=3.2)
def A8(R,t):
    t0,t1=SH['A8']; u=t-t0; R.cold(0); R.snow(None); C=R.C; w=R.w; w.location=(0,-.15,1.10); w.rotation_euler=(-.42,.0,.0); w.scale=(.78,)*3
    for k,p,sg in(('piko',0,1),('powa',2,-1)): C[k].pose(loc=R.P[k],rz=facing(R.P[k],(0,-.2,1.2))*.8,sq=br(t,p),lean=(.14*sg,-.08),nod=.10+.05*math.sin(t*4+p),gaze=(0,-.4),mouth='smile',open=.35*max(0,math.sin(t*9+p))*(k=='piko')*(u>.6),pupil=.82,brow=(.4,0),arms=((.2,1.1),(.2,1.1)),ant=(.12*math.sin(t*4),0),**bl(u,1.2+p*.3))
    C['kaku'].pose(loc=R.P['kaku'],lean=(0,-.15),nod=.14+.06*math.sin(t*3.4),gaze=(0,-.4),sq=br(t,4),mouth='flat',mw=.7,brow=(.5,.1),arms=((.15,.8),(.4,1.5)),**bl(u,.7))
    ml=(-1.62,-1.35,R.SEAT); bpy.data.objects['stoolmogo'].location=(ml[0],ml[1],.02)
    C['mogo'].pose(loc=ml,rz=facing(ml,(.9,-2.2,0)),sq=br(t),tilt=.06*math.sin(t*2),arms=((.2,1.0),(.2,1.0)),ant=(.2*math.sin(t*3),0),mouth='wavy',brow=(.5,.6),gaze=(.45,-.15),**bl(u,1.0,2.4))
    x=u/(t1-t0); CAM((mix(.95,.55,x),-6.3,mix(3.1,2.9,x)),(-.55,.4,1.45),27,focus=(0,-.3,1.4),f=5.6)

# ---- 雪原 ----
def B1(S,t):
    t0,t1=SH['B1']; u=t-t0; x=ss(u,-.6,t1-t0+.2); S.set(t,0,None,1.); S.m.pose(loc=S.mp,rz=.6*math.sin(u*1.4+.3),sq=.05+br(t),eyes=1.1,pupil=.45,brow=(.6,.8),mouth='wavy',gaze=(.4*math.sin(u*2.3),.1),ant=(.1*math.sin(u*2),0),**bl(u,1.3))
    a=mix(1.35,.52,x); r=mix(7.5,17,x); c=V(S.mp)+V((0,0,.6)); [setattr(S.W[k],'location',V(S.B[k][0])+V((0,0,.24))) for k in S.W]; CAM(c+V((mix(-.6,.0,x),-r*math.cos(a),r*math.sin(a))),c+V((0,mix(0,1.6,x),mix(0,.9,x))),36,focus=c,f=8,roll=mix(.5,0,x))
def B2(S,t):
    t0,t1=SH['B2']; u=t-t0; m=T['m2']-t0; pl=ss(u,m-.45,m-.05)*(1-ss(u,m+.80,m+.9)); fall=ss(u,m+.80,m+1.0); sk=math.sin(t*38)*.02*pl; o=talk(t,'m2')
    S.set(t,0,((.35,-1.35),.55*pl+.45*fall),.8); w=S.W['ki']; p,ro=S.B['ki']; w.location=V(p)+V((sk*.6,.03*pl,.27+.13*pl-.05*fall)); w.rotation_euler=(ro[0]+.10*pl,ro[1]+sk,ro[2])
    q=ss(u,.15,m-.5); lp=V((mix(-.35,-.10,q),mix(.55,-.30,q)+.34*fall,.62)); hold=(.0,mix(.4,1.25,q))
    S.m.pose(loc=lp,hop=.12*abs(math.sin(q*pi*3)),rz=mix(-.25,.10,q),nod=.12*q-.34*pl-.42*fall,lean=(0,.12*pl),sq=br(t)+.05*pl+osc(u,m+.98,.14,3,5),tilt=sk*1.5,eyes=mix(1,.95,pl)+.12*fall,pupil=mix(.72,.42,fall),shut='happy' if pl>.5 else None,brow=(mix(.4,-.2,pl)+.6*fall,mix(.5,-.8,pl)+1.2*fall),mouth='wavy',open=max(o*.5,.3*fall),arms=(hold,hold) if fall<.5 else ((.9,.6),(.9,.6)),gaze=(.1,-.5*(1-fall)),ant=(osc(u,m+.85,.6),sk*2-.3*pl+osc(u,m+.85,.5)),**bl(u,.35))
    x=ss(u,0,t1-t0); CAM((mix(-.75,-.45,x),mix(-6.1,-5.5,x),mix(1.75,1.62,x)),(.05,-.3,mix(1.42,1.36,x)),34,focus=(.05,-1.2,1.2),f=3.4)
def B3(S,t):
    t0,t1=SH['B3']; u=t-t0; n=T['n8']-t0; me=ss(u,.05,n+1.0); bpy.context.scene.view_settings.exposure=mix(.80,.42,me); pk=n+1.32
    S.set(t,me**1.15,None,.5*(1-ss(u,.0,.9))); s=S.sun; s.data.energy=mix(1.2,4.6,me); s.data.color=[mix(a,b,me) for a,b in zip(srgb('#dfeaff')[:3],srgb('#ffd59a')[:3])]; aimdir(s,(mix(.9,.62,me),.55,mix(-.35,-.62,me))); S.key.data.energy=mix(420,220,me); sky('#e6eefb','#9fd2f5',me,1.,.8)
    up=pop(u,pk,.42,1.3); cu=clamp(up); q=ss(u,pk-.55,pk-.1); lp=V((mix(-.35,.20,q),mix(.55,-.35,q),mix(.58,.02,me)))
    for i,(k,w) in enumerate(S.W.items()):
        p,ro=S.B[k]; h=osc(u,.8+.15*i,.05,2,2); w.location=V(p)+V((0,0,.26*(1-me)-.02+h*.3)); w.rotation_euler=V(ro)*(1-.75*me)+V((0,h,0))
    w=S.W['ki']; p,ro=S.B['ki']; w.location=(V(p)+V((0,0,.26*(1-me)))).lerp(V((.20,-.62,2.36)),up); w.rotation_euler=V(ro)*(1-cu); g=ss(u,.3,pk-.6)
    S.m.pose(loc=lp,hop=.14*abs(math.sin(q*pi*2))+.16*bump(u,pk,.42),rz=.5*math.sin(u*2.4)*(1-ss(u,n+.3,n+.8)),sq=br(t)+osc(u,pk+.42,.10,2.6,4)+.10*ss(u,pk-.2,pk-.02)*(1-ss(u,pk,pk+.1)),eyes=1.06,pupil=mix(.5,.86,g),brow=(mix(.5,.7,g),mix(.7,-.1,g)),mouth='big' if g>.45 else 'flat',open=.55*ss(u,pk+.05,pk+.3)+.3*bump(u,n-.1,.8),gaze=(.4*math.sin(u*2.4)*(1-q),mix(-.2,-.6,q)*(1-cu)+.15*cu),arms=((mix(.1,2.05,up),mix(.9*q,.15,up)),)*2,ant=(osc(u,pk+.1,.4)+.08*math.sin(u*3),0),**bl(u,.7,pk+.75))
    x=ss(u,0,t1-t0); CAM((mix(-1.6,.35,x),mix(-7.6,-6.9,x),mix(2.7,1.75,x)),(.05,.1,mix(1.05,1.42,x)),34,focus=(.1,-.7,1.2),f=4.0)

# ---- 夜 ----
BW=[('demo',(-1.08,-.75,1.42),(-.62,.10,.25),.10),('jitsu',(1.05,-.85,1.42),(-.62,-.14,-.2),.72),('ki',(.0,-1.45,1.42),(-.62,-.04,.03),1.30),('chigau',(-.92,-2.2,1.32),(-.66,.12,.08),1.75),('ii',(.95,-2.25,1.32),(-.66,-.10,-.08),2.05)]
def lying(B,t,**k):
    a=dict(loc=(0,1.30,1.42),nod=-.26,arms=((-.1,.3),(-.1,.3)),sq=.012*math.sin(t*1.9)); a.update(k); B.C['mogo'].pose(**a)
def C1(B,t):
    t0,t1=SH['C1']; u=t-t0; m=T['m4']-t0; n=T['n5']-t0; wk=ss(u,m-.10,m+.06); gr=ss(u,n-.35,n+.05); tot=0; tf=.42
    for k,p,ro,dl in BW:   # ことばが布団に降ってくる
        w=B.W[k]; w.scale=(.80,)*3; h=u-(m+.45+dl); z=6.5 if h<0 else (1-(h/tf)**2)*4.6 if h<tf else .42*abs(math.sin((h-tf)*pi/.34))*math.exp(-(h-tf)*4.2)
        for c in w.children: c.hide_render=h<0
        w.location=(p[0],p[1],p[2]+z); r=clamp(1-h/.5) if h>0 else 1; w.rotation_euler=(ro[0]+r*.9,ro[1]+r*1.3+osc(h,tf,.12,2.5,4),ro[2]); tot+=osc(h,tf,.05,3,5)
    o=talk(t,'m4'); b=blink(u,m+1.3,n+1.4)
    if wk<.3: lying(B,t,shut='sleep',mouth='smile',mw=.7,brow=(.1,.1))
    else: lying(B,t,nod=-.26+.22*pop(u,m-.08,.28)*(1-.45*gr),sq=br(t)-.05*bump(u,m,.3)-tot,eyes=1+.20*wk*(1-gr),pupil=mix(.42,.74,gr),brow=(mix(.9,-.35,gr),mix(.3,-.45,gr)),open=o*.9*(1-gr),mouth='wavy',mw=.95,ant=(tot*3,.2*tot),gaze=(.45*math.sin((u-n)*1.6)*gr,-.25*gr),lid=max(.46*gr,b),lidlo=max(.18*gr,b))
    x=ss(u,0,t1-t0); CAM((mix(-.55,.05,x),mix(-8.2,-7.0,x),mix(4.5,4.3,x)),(.10,.9,mix(2.85,2.55,x)),mix(34,34,x),focus=(0,.5,2.2),f=3.2,roll=osc(u,m+.9,.004,6,5))
def static_words(B):
    for k,p,ro,dl in BW: B.W[k].scale=(.80,)*3; B.W[k].location=p; B.W[k].rotation_euler=ro
def glowlight(B,loc,e):
    if not hasattr(B,'gl'): l=bpy.data.lights.new('gl','POINT'); l.color=srgb('#ffcf85')[:3]; l.shadow_soft_size=.25; B.gl=coll(bpy.data.objects.new('gl',l))
    B.gl.location=loc; B.gl.data.energy=e
def C2(B,t):
    t0,t1=SH['C2']; u=t-t0; static_words(B); p=T['p1']-t0; o=talk(t,'p1'); h=pop(u,.12,.42,1.4); rs=ss(u,p-.1,p+.5); s2=ss(u,p+1.6,p+1.95)
    pl=V((2.45,-.30,mix(-1.3,1.05,h))); B.C['piko'].pose(loc=pl,rz=facing(pl,(1.2,-4,0))+.05*math.sin(t*1.6),sq=br(t)-osc(u,.5,.08,2.6,4)-.03*o,tilt=-.10+.10*bump(u,p+1.7,1.3),open=o*.9,mouth='smile',pupil=.86,brow=(.5,.1),arms=((mix(.2,1.25,rs),mix(.4,1.0,rs)),(.5+.3*s2,.5)),ant=(osc(u,.45,.6)+.06*math.sin(t*3),0),gaze=(-.25,0),**bl(u,p-.15,p+1.75,p+3.1))
    b=B.bm; b.scale=(.50,)*3; b.location=(1.24,-1.45,mix(1.2,2.46,rs)+.03*math.sin(t*2)); b.rotation_euler=(-.12,.10*math.sin(t*1.7),-.10); glowlight(B,(1.0,-2.0,3.0),75*rs*(1+.05*math.sin(t*7)))
    lk=ss(u,.25,.5); q=blink(u,.22,p+1.2,p+2.6); lying(B,t,nod=-.12,rz=.42*lk,pupil=mix(.6,.88,rs),eyes=1+.10*lk,brow=(.7*lk,.3),mouth='smile' if rs>.5 else 'flat',mw=.7,open=.35*bump(u,p+.2,.7),gaze=(.5*lk,.10),ant=(osc(u,.3,.4),0),lid=max(.25*(1-lk),q),lidlo=q)
    x=ss(u,0,t1-t0); CAM((mix(.35,.55,x),mix(-7.3,-6.7,x),3.75),(mix(1.1,1.25,x),.3,2.45),mix(33,34,x),focus=(1.3,-.6,2.0),f=3.6)
def C3(B,t):
    t0,t1=SH['C3']; u=t-t0; static_words(B); k=pop(u,-.1,.6,.8); b=B.bm; b.scale=(1,)*3; b.location=(.48,-2.4,mix(2.75,3.05,k)+.03*math.sin(u*2)); b.rotation_euler=(-.10,.045*math.sin(u*1.9),1.5*(1-ss(u,-.15,.55))+.07*math.sin(u*1.5))
    glowlight(B,(-1.1,-5.0,4.1),130); lying(B,t,nod=-.02,rz=0,pupil=.92,eyes=1.06,brow=(.7,.2),mouth='smile',open=.2,gaze=(0,.2),**bl(u,1.6,3.2))
    x=u/(t1-t0); CAM((.25-.35*x,-7.0+.35*x,3.25),(.22,-2.4,3.16),48,focus=(.48,-2.44,3.),f=1.8)
def C4(B,t):
    t0,t1=SH['C4']; u=t-t0; x=ss(u,0,t1-t0); B.bm.scale=(.42,)*3; B.bm.location=(-2.45,2.0,1.68); B.bm.rotation_euler=(-.12,0,-.28); glowlight(B,(-2.1,.9,2.6),9)
    lying(B,t,shut='sleep',mouth='smile',mw=1.0,sq=.022*math.sin(t*1.9),brow=(.2,.15),tilt=.03*math.sin(t*.95),ant=(.05*math.sin(t*1.9),0))
    CAM((mix(-.1,-.45,x),mix(-7.4,-6.9,x),4.3),(mix(.05,-.30,x),.9,2.6),34,focus=(0,.5,2.2),f=3.2)

# ---- 文面カード／ことば帳 ----
def D1(D,t):
    u=t-SH['D1'][0]
    for i,(g,z,h) in enumerate(D.G):
        k=u-(.12+i*.28); q=pop(k,0,.32,1.1); c=clamp(q); g.location=(0,mix(-1.6,0,c),z); g.rotation_euler=(0,osc(k,.25,.03,2.4,5)+[.012,-.010,.008][i]+(1-c)*.25,0); g.scale=(mix(1.25,1,c),)*3
        for o in g.children: o.hide_render=k<0
    D.p.root.hide_render=False; f=min(u,1.6); h=lambda p:.10*abs(math.sin(f*pi*2+p))*(1-ss(f,1.1,1.5))
    D.m.pose(loc=(-1.15,-2.3,.25),scale=.80,rz=.10,hop=h(0),nod=-.12,gaze=(.25,.45),pupil=.86,mouth='big',open=.35*(1-ss(f,.9,1.3)),brow=(.6,0),arms=((.2,.3),(1.35,.3)),ant=(osc(f,.2,.3),0)); D.p.pose(loc=(1.15,-2.3,.25),scale=.80,rz=-.15,hop=h(.8),nod=-.10,gaze=(-.25,.45),pupil=.86,mouth='cat',brow=(.5,0),arms=((.9,.4),(.2,.3)),ant=(osc(f,.5,.3),0))
    CAM((0,-13.5,4.4),(0,0,4.32),50,focus=(0,-.6,4),f=8)
def D2(D,t):
    t0,t1=SH['D2']; u=t-t0; a=T['n12']-t0; n=T['n13']-t0; m=T['m8']-t0; fl=ss(u,a+.15,a+1.55); la=a+1.6; Z=D.Z
    p0=V((-.1,-4.6,3.2)); p1=V((-1.24,.42,Z-.12)); mid=V((-1.9,-3.2,3.9)); b=D.bm; b.location=(1-fl)**2*p0+2*fl*(1-fl)*mid+fl**2*p1; b.scale=(mix(1.35,1.30,fl),)*3; b.rotation_euler=(-.10*(1-fl),mix(.35,-.03,fl)+osc(u,la,.05,2.4,4),mix(.5,.10,fl))
    op=ss(u,n-.15,n+.55); D.door.rotation_euler=(0,0,2.15*op+osc(u,n+.5,.10,2,3))
    D.pw.pose(loc=(1.42,.88,-1.22),scale=.62,sq=br(t*1.6),tilt=.05*math.sin(t*7),gaze=(.45*math.sin(t*3.2),-.45),pupil=.6,brow=(-.1,-.4),mouth='wavy',lid=max(.2,blink(u,n+1.2,n+2.8)),arms=((.2,1.0+.35*math.sin(t*13)),(.2,1.0-.35*math.sin(t*13))))
    pe=ss(u,n+.9,n+1.3)-.55*ss(u,n+2.2,n+2.45)+.55*ss(u,n+2.9,n+3.15); D.mm.pose(loc=(mix(-.30,.44,pe),.62,-1.56),scale=.36,rz=.75,tilt=.12*pe,brow=(.7,.8),mouth='wavy',pupil=.62,eyes=1.1,gaze=(.4,.3),**bl(u,n+1.7))
    o=talk(t,'m8'); en=E['m8']-t0; j=lambda p:.24*abs(math.sin((u-m)*pi*2.1+p))*ss(u,m-.05,m+.1)*(1-ss(u,en-.05,en+.25)); lk=ss(u,n-.2,n+.2); fr=ss(u,m-.35,m-.05); st=osc(u,la,.07,3,5); nod=-.22*(1-fr); up=(mix(.15,1.5,fr),.3)
    D.m.pose(loc=(-1.45,-2.0,0),scale=.74,rz=mix(mix(.75,1.15,lk),.12,fr),hop=j(0),sq=br(t)+st-.04*o,nod=nod,gaze=(.3*(1-fr),.5*(1-fr)),pupil=.86,mouth='big',open=max(o,.4*bump(u,la,.5)),brow=(.6,0),arms=(up,up),ant=(osc(u,la,.4)+osc(u,m,.4),0),**bl(u,.9,n+.4,n+2.1))
    D.p.pose(loc=(1.45,-2.0,0),scale=.74,rz=mix(mix(-1.0,-.70,lk),-.12,fr),hop=j(.9),sq=br(t,2)+st,nod=nod,gaze=(-.3*(1-fr),.5*(1-fr)),pupil=.86,mouth='cat',open=o*.8,brow=(.5,0),arms=(up,up),ant=(osc(u,la+.05,.4)+osc(u,m+.05,.4),0),**bl(u,1.4,n+1.0,n+2.9))
    x=ss(u,0,t1-t0); z=ss(u,n-.1,n+.7)*(1-ss(u,m-.45,m+.1)); CAM((mix(-.25,.15,x)+.3*z,mix(-12.6,-12.2,x)+1.9*z,3.0-.15*z),(.32*z,0,2.75-.25*z),44,focus=(0,-.4,2.3),f=5.6)

SH={'A1':(0,T['m1']-.18),'A2':(T['m1']-.18,T['n1']-.28),'B1':(T['n1']-.28,T['n2']-.18),'B2':(T['n2']-.18,T['m3']-.32),'A3':(T['m3']-.32,E['k2']+.42),
 'C1':(E['k2']+.42,T['p1']-.72),'C2':(T['p1']-.72,T['n7']-.30),'C3':(T['n7']-.30,T['k3']-.38),'A4':(T['k3']-.38,T['m5']-1.02),'A5':(T['m5']-1.02,T['k4']-.18),'A6':(T['k4']-.18,T['n8']-.62),
 'B3':(T['n8']-.62,T['m6']-.38),'A7':(T['m6']-.38,T['n9']-.38),'A8':(T['n9']-.38,T['n10']-.40),'C4':(T['n10']-.40,T['n11']-.50),'D1':(T['n11']-.50,T['n12']-.28),'D2':(T['n12']-.28,END)}
STEP={k:2 for k in SH}; STEP.update(B1=3,C3=3,C4=4)   # 何コマおきに描くか（間は render 後に補間する）
HOLD={'D1':1.75}   # この秒数のあとは止め絵（スクショ用）
def build(n):
    if n[0]=='A':
        S=Room()
        if n=='A5': S.bm=bookmark()
        if n in('A7','A8'): S.w=word('ki')
    elif n[0]=='B': S=Snow(n=='B3')
    elif n[0]=='C':
        S=Bed(('mogo','piko') if n=='C2' else ('mogo',),[k for k,*_ in BW] if n!='C4' else ())
        if n!='C1': S.bm=bookmark()
    else: S=Board() if n=='D1' else Book()
    camera(); return S
def keys(n):
    t0,t1=SH[n]; f0,f1=round(t0*30),round(t1*30); e=f0+round(HOLD[n]*30) if n in HOLD else f1; return f0,f1,list(range(f0,e+STEP[n]-1,STEP[n]))
if __name__=='__main__':   # カット表を書き出す
    P={n:(keys(n)[0],keys(n)[1],STEP[n],keys(n)[2]) for n in SH}; (WORK/'plan.json').write_text(json.dumps(dict(sorted(P.items(),key=lambda x:x[1][0])))); print({n:len(p[3]) for n,p in P.items()},'計',sum(len(p[3]) for p in P.values()))
