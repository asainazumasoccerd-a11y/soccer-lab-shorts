# 登場人物（全員、架空の体型・顔の組み合わせ）
from chars import *
K_COACH=dict(shirt=(.035,.037,.042),trim=(.035,.037,.042),shorts=(.03,.032,.036),strim=(.03,.032,.036),socks=(.03,.03,.032),numcol=(200,200,200),boots=(.05,.05,.055),brow='eyebrow009',hairlen=.75)
A=dict(asian=1,caucasian=0,african=0);T3='young_lightskinned_male_diffuse3.png'
SOFT=(('mouth-angles-up',.75),('eyebrows-angle-down',.7),('l-cheek-volume-incr',.35),('r-cheek-volume-incr',.35),('head-round',.25))
CAST={
'hero':dict(macro=dict(gender=1,age=.19,muscle=.55,weight=.42,proportions=.6,height=.55,race=A),skin=(T3,(.85,.95)),kit=KIT_RED,number='7',seed=1),
'opp':dict(macro=dict(gender=1,age=.205,muscle=.62,weight=.45,proportions=.55,height=.62,race=dict(asian=.8,caucasian=.2,african=0)),skin=('young_lightskinned_male_diffuse2.png',(.78,1.0)),kit=dict(KIT_BLUE,hairlen=.6),number='4',seed=2),
'mate':dict(macro=dict(gender=1,age=.198,muscle=.5,weight=.36,proportions=.65,height=.6,race=dict(asian=.9,caucasian=.1,african=0)),skin=('young_lightskinned_male_diffuse.png',(.82,.95)),kit=dict(KIT_RED,hairlen=1.15,boots=(.05,.05,.06),brow='eyebrow004'),number='10',seed=3),
'passer':dict(macro=dict(gender=1,age=.188,muscle=.5,weight=.5,proportions=.5,height=.5,race=A),skin=(T3,(.8,1.)),kit=dict(KIT_RED,hairlen=.8,brow='eyebrow009'),number='6',seed=4),
'coach':dict(macro=dict(gender=1,age=.6,muscle=.55,weight=.55,proportions=.5,height=.5,race=A),skin=('middleage_lightskinned_male_diffuse.png',(.8,1.)),kit=K_COACH,number=None,seed=5)}
def make(n):c=CAST[n];return build(n,c['macro'],c['skin'],c['kit'],c['number'],seed=c['seed'],targets=c.get('targets',()))
