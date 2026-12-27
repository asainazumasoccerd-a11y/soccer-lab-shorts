// テストG：統合版（ブロックフィギュア × 落ち着いた語り × 選手視点の「見える／見えない」× ループ）。全カットの演技・カメラ・字幕・サムネイル
import * as T from 'three';import*as E from'./engine.js';import{Char,rbox}from'./block.js';import{backdrop,ground,goal,cone}from'./stage.js';
const{BASE,seq,mix,run,ez,V}=E,{clamp:cl,lerp}=E,PI=Math.PI;await Promise.all(['B','XB'].map(f=>document.fonts.load('40px '+f,'あア')));
const sc=+new URLSearchParams(location.search).get('scale')||1,W=1080*sc,H=1920*sc;
const R=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true,stencil:true});R.setSize(W,H);R.setClearColor(0,0);R.outputColorSpace=T.LinearSRGBColorSpace;
const S=new T.Scene(),sky=backdrop(S),turf=ground(S),net=goal(S),cam=new T.PerspectiveCamera(30,W/H,.05,200);S.background=sky.bg;
// ---- 見た目：落ち着いた色。人物の違いは服の色と前髪だけ（実在のチームの意匠・エンブレムは入れない）----
const shirt=(num,main,kind)=>(g,W,H,back)=>{g.fillStyle=main;g.textAlign='center';g.textBaseline='middle';
  if(kind=='coach'){g.fillRect(0,H*.72,W,H*.07);if(!back){g.fillStyle='#4a5363';g.fillRect(W*.41,0,W*.035,H*.42);g.fillRect(W*.555,0,W*.035,H*.42);g.fillStyle='#8b9099';g.fillRect(W*.44,H*.40,W*.12,H*.11)}return}
  if(back){g.font='210px XB';g.fillText(num,W/2,H*.52)}else{g.fillRect(0,H*.40,W,H*.13)}};
const skin={skin:'#ecc7a2',skinS:'#c0906c',hand:'#ecc7a2',handS:'#c0906c'};
const LOOK={
 hero:{hair:'short',print:shirt('9','#f1ede4'),face:{iris:'#4a3a32',brow:'#2f2d36',eyeH:.82,browW:.016},c:{...skin,hair:'#3d3f4c',hairS:'#24252f',shirt:'#a94c46',shirtS:'#74322f',sleeve:'#a94c46',sleeveS:'#74322f',trim:'#f1ede4',trimS:'#b3b2b4',trim2:'#4a4c58',trim2S:'#2d2e38',shorts:'#3b3d48',shortsS:'#23242c',sock:'#a94c46',sockS:'#74322f',shoe:'#e6e3dc',shoeS:'#a7a8ae'}},
 df:{hair:'side',w:1.03,print:shirt('4','#d9dde2'),face:{iris:'#40434c',brow:'#4a4340',eyeH:.82,browW:.016},c:{...skin,skin:'#dfb48e',skinS:'#ab7c5c',hand:'#dfb48e',handS:'#ab7c5c',hair:'#75675c',hairS:'#4b4039',shirt:'#4d6a8c',shirtS:'#30455f',sleeve:'#4d6a8c',sleeveS:'#30455f',trim:'#d9dde2',trimS:'#9aa2ae',trim2:'#54657a',trim2S:'#354253',shorts:'#36465a',shortsS:'#212c3a',sock:'#4d6a8c',sockS:'#30455f',shoe:'#d9dde2',shoeS:'#9aa2ae'}},
 mate:null,pas:null,
 coach:{hair:'cap',lg:1.52,tr:1.38,w:1.26,hd:1.08,oldHip:.904,print:shirt('','#6f8a7c','coach'),face:{iris:'#4a3a32',brow:'#2f2a2a',browW:.018,eyeH:.76,eyeW:.94},c:{skin:'#d3a27a',skinS:'#9b6f50',hand:'#d3a27a',handS:'#9b6f50',hair:'#3a3432',hairS:'#231f1e',cap:'#5d7769',capS:'#3d5147',shirt:'#e9e7e0',shirtS:'#b0b2b6',sleeve:'#6f8a7c',sleeveS:'#4b6156',trim:'#4a5363',trimS:'#30363f',trim2:'#5a6474',trim2S:'#3a424d',shorts:'#454f60',shortsS:'#2b323d',sock:'#e9e7e0',sockS:'#b0b2b6',shoe:'#454f60',shoeS:'#2b323d'}}};
const team=(num,hair,H,Hs,sk)=>({...LOOK.hero,hair,print:shirt(num,'#f1ede4'),face:{...LOOK.hero.face,brow:Hs},c:{...LOOK.hero.c,hair:H,hairS:Hs,...sk}});LOOK.mate=team('7','side','#5b4636','#3a2c22',{skin:'#d9ab84',skinS:'#a37656',hand:'#d9ab84',handS:'#a37656'});LOOK.pas=team('8','short','#7a5f49','#4d3b2d',{});
const A={};for(const k in LOOK)A[k]=new Char(S,LOOK[k]);const ball=E.ball(S);
const VO=await(await fetch('/voice/voice.json')).json(),LN=await(await fetch('/lines.json')).json();
const RED='#b8524a',REDS='#823630',BLUE='#4f78a8',BLUES='#33527a',coneR=cone(S,RED,REDS),coneB=cone(S,BLUE,BLUES);
const io=(t,a,b)=>ez.io(cl((t-a)/(b-a))),q=(t,n)=>Math.floor(t*30/n+1e-4)*n/30;
// ---- 芝居の部品 ----
const CALM={blush:0,smile:.3,bs:0,brow:0};
const idle=(t,s=0)=>({...CALM,ph:-.012+.006*Math.sin(t*2+s),pr:.015*Math.sin(t+s*2),cp:.02,ay:-.335,by:-.335});
const ready=(t,s=0)=>{const b=.5+.5*Math.sin((t*1.25+s)*2*PI);return{...CALM,lx:.13,rx:-.13,lw:.3,rw:-.3,lz:.03,rz:-.03,ph:-.075-.028*b,pp:.15,cp:.08,hp:-.03+.03*b,ax:.26,ay:-.22-.015*b,az:.15,bx:-.26,by:-.22-.015*b,bz:.15}};
// 首振り：目が先、頭があと。体も少し開いて、肩ごしに後ろを見て、止めて、戻す
const check=(t,t0,d,hold=.4)=>{const u=t-t0,b=.27,c=b+hold,e=c+.27;if(u<0||u>e)return{};const k=u<b?ez.io(u/b):u<c?1:1-ez.io((u-c)/.27);return{hy_:1.31*d*k,cy_:.35*d*k,py_:.15*d*k,yaw_:.36*d*k,gx:u<c?d*.9:0,gy:0,hp:.02}};
const add=(p,o)=>{const r={...p};for(const k in o){if(k.endsWith('_')){const n=k.slice(0,-1);r[n]=(r[n]??BASE[n])+o[k]}else r[k]=o[k]}return r};
const talk=(k,t0,t)=>{const v=VO[k],i=Math.floor(q(t-t0,3)*30);if(i<0||i>=v.env.length)return 0;return v.env[i]<.2?0:.4};
const loco=(p0,p1,t,t0,t1,st,a,off=0,e=ez.lin)=>{const u=e(cl((t-t0)/(t1-t0)));const dx=p1[0]-p0[0],dz=p1[1]-p0[1],D=Math.hypot(dx,dz);return{...run(off+u*D*.38/(1.05*st*.73),st,a),...CALM,x:p0[0]+dx*u,z:p0[1]+dz*u,yaw:Math.atan2(dx,dz)}};
const SIT={ph:-.545,pp:-.12,cp:.1,lx:.15,lz:.4,lp:-.45,lw:.35,rx:-.15,rz:.36,rp:-.45,rw:-.35,ax:.24,ay:-.36,az:-.2,bx:-.24,by:-.36,bz:-.2};
const CROUCH={ph:-.46,pz:-.1,pp:.42,cp:.12,lx:.22,rx:-.22,lz:.06,rz:.02,lw:.5,rw:-.5,ax:.2,ay:-.36,az:.3,bx:-.2,by:-.36,bz:.3};
const FAR=[0,.115,30,0,0,1];
const pass=(t,t0,t1,a,b)=>{const u=cl((t-t0)/(t1-t0)),k=1-Math.pow(1-u,1.35),D=Math.hypot(b[0]-a[0],b[1]-a[1]);return[lerp(a[0],b[0],k),.115,lerp(a[1],b[1],k),D*k/.115,Math.atan2(b[0]-a[0],b[1]-a[1]),1]};
// 足を出してボールを受ける（t0 で触れる）
const recvKeys=(t0,s='r')=>[[t0-.35,{[s+'z']:-.03,[s+'y']:0,[s+'p']:0}],[t0-.1,{[s+'z']:.32,[s+'y']:.09,[s+'p']:-.4}],[t0,{[s+'z']:.3,[s+'y']:.06,[s+'p']:-.35}],[t0+.16,{[s+'z']:.12,[s+'y']:0,[s+'p']:0},'out'],[t0+.45,{[s+'z']:-.03}]];
const pick=(o,ks)=>Object.fromEntries(ks.map(k=>[k,o[k]]));
const puffM=E.toon('#d9d2bf','#a9a08b',{hs:[.75,.75,.75]}),puffs=[];{const g=rbox(1.5,1.5,1.5,.22);for(let i=0;i<8;i++){const p=E.addPart(S,g,puffM,'#6b6658',.6,false);p.visible=false;puffs.push(p)}}
// 上からの図で使う、進む方向の矢印
const pathG=new T.PlaneGeometry(1,1,30,1),pathM=new T.Mesh(pathG,new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,transparent:true,opacity:.95,depthWrite:false}));pathM.frustumCulled=false;pathM.renderOrder=1;S.add(pathM);
const setPath=(P,u)=>{pathM.visible=u>0;if(u<=0)return;const p=pathG.attributes.position,c=new T.CatmullRomCurve3(P.map(([x,z])=>V(x,.02,z)));for(let i=0;i<=30;i++){const k=i/30,s=k*u,a=c.getPoint(s),d=c.getTangent(s).normalize(),w=k<.80?.07:.26*(1-k)/.20;for(let j=0;j<2;j++){const m=(j?1:-1)*w;p.setXYZ(j*31+i,a.x-d.z*m,.02,a.z+d.x*m)}}p.needsUpdate=true};
const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
const proj=(x,y,z)=>{const v=V(x,y,z).project(cam);return[(v.x*.5+.5)*1080,(.5-v.y*.5)*1920]};
// ---- 文字：角丸の帯に、まっすぐ置く ----
const chip=(txt,x,y,{size=54,bg='rgba(38,45,56,.86)',fg='#fff',a=1,px=30,py=16}={})=>{if(a<=0)return;const L=txt.split('\n');g.save();g.globalAlpha=cl(a);g.font=`${size}px B`;g.textAlign='center';g.textBaseline='middle';const w=Math.max(...L.map(l=>g.measureText(l).width))+px*2,h=L.length*size*1.32+py*2-size*.1;g.fillStyle=bg;g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,18);g.fill();g.fillStyle=fg;L.forEach((l,i)=>g.fillText(l,x,y+(i-(L.length-1)/2)*size*1.32+size*.03));g.restore()};
const NG='rgba(110,82,80,.92)',OK='rgba(70,104,88,.94)';
const label=(txt,bg)=>chip(txt,540,190,{size:48,bg,px:34,py:14});
// シュートの一瞬だけの、うすい線
const lines=(cx,cy,r0,n,s,a)=>{const r=E.rng(s);g.fillStyle=`rgba(255,255,255,${a})`;for(let i=0;i<n;i++){const an=r()*7,d=r0*(1+r()*.5),w=.003+r()*.006;g.beginPath();g.moveTo(cx+Math.cos(an)*d,cy+Math.sin(an)*d);g.lineTo(cx+Math.cos(an-w)*1500,cy+Math.sin(an-w)*1500);g.lineTo(cx+Math.cos(an+w)*1500,cy+Math.sin(an+w)*1500);g.fill()}};
// ---- 全カット ----
// steps：同じ姿勢を何コマ持つか（カチッとした段階的な動き）。camW：2回の場面で同じ位置から撮る
const camW=t=>({p:[.06,.62,5.05-.03*t],l:[-.12,.98,-.6],fov:43});
const F1=1.55; // 「見なかった時」の場面は、パスが届く少し前から始める
const heroRun=t=>loco([.1,-.05],[1.25,-6],t,1.12,2.95,.72,1,.1,x=>x*.6+.4*x*x);
const NEU='rgba(62,76,96,.92)';
// 冒頭と最後で共有する場面。t=0 が動画の先頭、最後のカットは負の時刻から 0 へ進む（ループのつなぎ）
const W0={hero:t=>({...ready(t),gy:-.5,hp:.04}),
 df:t=>{const v=1.0,st=.5;return{...run(t*v*.38/(1.05*st*.73)+.15,st,.75),...CALM,x:-1.62+.045*t,z:-6.2+v*t,yaw:.045}},
 mate:(t,up=9,dn=99)=>{const p={...idle(t*2*PI/4.8,2),x:1.75,z:-6.8,yaw:-.22,lx:.12,rx:-.12},k=io(t,up,up+.25)*(1-io(t,dn,dn+.25));p.ax=lerp(.215,.27,k);p.ay=lerp(-.335,.33,k);p.az=.06+.05*k;return p}};
const SH=[
// 冒頭：広い画。最後のカット（end）の終わりと、同じ時計・同じカメラでつながる
{id:'open',d:2.3,steps:{hero:[[0,3]],df:[[0,2]],mate:[[0,3]]},say:[['n0',.12,'nar']],sfx:[['step',.4,.25],['step',.95,.25],['step',1.5,.3],['step',2.05,.3]],
 hero:t=>W0.hero(t),df:t=>W0.df(t),mate:t=>W0.mate(t,.5),ball:()=>FAR,cam:camW,ov(t){label('パスを受ける前',NEU)}},
// 見ていない時の選手視点：明るいのはボールだけ
{id:'povball',d:2.75,vig:.5,steps:{pas:[[0,2]]},say:[['n1',.12,'nar']],sfx:[['kick',.9,.5]],
 pas(t){const p=seq([[.45,{...idle(0),yaw:PI,x:.62,z:9.25}],[.72,{rz:-.3,ry:.16,rp:.8,cy:-.15,ph:-.06}],[.9,{rz:.33,ry:.08,rp:0,cy:.15},'in'],[1.1,{rz:.4,ry:.14}],[1.4,{rz:-.03,ry:0,rp:0,cy:0,ph:-.02}]],t);return p},
 ball:t=>t<.9?[.45,.115,8.7,0,0,1]:pass(t,.9,3.15,[.45,8.7],[-.02,.55]),
 cam(t){const b=this.ball(t),u=io(t,.0,.5);return{p:[0,1.14,-.05],l:[b[0]*.8,lerp(.7,b[1]+.12,u),b[2]],fov:lerp(43,40,u)}},
 see(t){const b=this.ball(t),[x,y]=proj(b[0],b[1],b[2]),l=Math.hypot(b[0],b[2]+.05),r=150+330/Math.max(l,1.2),w=lerp(1700,0,io(t,.1,.7));return{f:.96*io(t,.05,.4),eye:[0,0],dir:[0,1],spot:[x,y,r*1.15+w,r+w],dim:.24}},
 ov(){label('見なかった時',NG)}},
{id:'fail',d:3.7,steps:{hero:[[0,3],[1.1,2],[1.9,3]],df:[[0,2]],mate:[[0,3]]},say:[['n2',1.45,'nar']],
 sfx:[['step',.2,.4],['trap',.55,.7],['step',.75,.5],['step',1.0,.5],['kick',1.21,.8],['sit',1.72,.8]],
 hero(T){const t=T+F1;let p=ready(T);const k=seq(recvKeys(2.1),t);if(t>1.7)p={...p,...pick(k,['rz','ry','rp'])};p.gy=-.8;p.hp=lerp(.10,.34,io(t,1.4,1.9));
   if(t>=2.72){const s=seq([[2.72,{...BASE,...CALM,yaw:0,ph:-.09,pp:.15,lx:.13,rx:-.13,hp:.3}],[2.92,{yaw:-.3,pp:-.10,ph:-.12,lz:.22,rz:-.05,ax:.34,ay:-.10,bx:-.34,by:-.10,az:.12,bz:.12,hp:.05}],[3.28,{...SIT,yaw:-.22,z:.22,x:.06,hp:-.1,pp:-.42,ax:.3,bx:-.3},'in'],[3.52,{pp:-.12,hp:.12,ax:.24,bx:-.24}],[3.8,{hp:-.02}],[4.4,{hy:-.45}],[5.1,{hy:-.45}],[5.5,{hy:0,hp:.22}]],t);p=s;p.smile=-.3;const w=t<3.7;p.eyeL=p.eyeR=w?1.2:1;p.mo=w?.3:0;p.brow=w?.7:.2;p.bs=.3;p.gy=t>5.4?-.6:0;p.gx=t>4.2&&t<5.2?-.7:0}return p},
 df(T){const t=T+F1;if(t<2.12)return loco([-1.62,-6.2],[-1.46,-2.56],t,-.85,2.12,.52,.8);
   if(t<2.78){const p=loco([-1.46,-2.56],[-.5,-.4],t,2.12,2.78,.8,1,.2,x=>x*x*.5+x*.5);return mix(p,{rz:.42,ry:.1,rp:.1,rx:-.02,lz:-.2,ly:0,lp:.4,pp:0,ph:-.1},io(t,2.6,2.76))}
   return loco([-.5,-.4],[-3.0,4.6],t,2.78,4.2,.8,1,.5)},
 ball(T){const t=T+F1;if(t<1.1)return[.4,.115,9,0,0,1];if(t<2.1)return pass(t,1.1,2.1,[.4,8.4],[-.05,.42]);if(t<2.76){const u=ez.io(cl((t-2.35)/.4));return[lerp(-.05,-.42,u),.115,lerp(.42,.05,u),-u*3,0,1]}const u=cl((t-2.76)/1.35);return[lerp(-.42,-3.1,u),.115,lerp(.05,5.2,u),u*40,-.1,1]},
 see:t=>({f:.8*(1-io(t,0,.35)),who:'hero',half:.4,range:6,dim:.4}),mate:t=>W0.mate(t+2.3,.2,2.2),cam:t=>camW(t+2.3),puffs:[[.08,.2,1.74,6,1.0]],ov(t){label('見なかった時',NG)}},
{id:'ask',d:4.7,steps:{hero:[[0,3]],coach:[[0,3]]},say:[['c1',.3,'coach'],['s1',2.6,'hero']],sfx:[],light:[-.35,1,.7],
 hero(t){const p=seq([[0,{...BASE,...CALM,...SIT,yaw:.25,hp:.2}],[.6,{hy:.45,hp:-.14}],[1.6,{hy:.45}],[1.95,{hy:-.9,cy:-.25,hp:0}],[2.45,{hy:-.9,cy:-.25}],[2.75,{hy:.1,cy:0,hp:.2}],[4.0,{hp:.2,hy:.1}],[4.3,{hy:.4,hp:-.1}]],t);p.gx=t<.5?0:t<1.7?.6:t<2.6?-.8:t>4.1?.6:0;p.gy=t<.5||t>2.7&&t<4.1?-.6:.2;p.smile=-.2;p.bs=.2;p.mo=talk('s1',2.6,t);return p},
 coach(t){const p=seq([[0,{...BASE,...CALM,...CROUCH,x:1.02,z:-.15,yaw:-.7,hy:-.2,hp:.08}],[.9,{bx:-.2,by:-.36,bz:.3}],[1.2,{bx:-.34,by:-.17,bz:.16,cy:.1}],[2.1,{bx:-.34,by:-.17,bz:.16}],[2.45,{bx:-.2,by:-.36,bz:.3,cy:0}],[4.35,{hp:.08}],[4.55,{hp:.22}],[4.8,{hp:.08}]],t);p.gx=-.4;p.gy=-.3;p.mo=talk('c1',.3,t);return p},
 ball:()=>[-.72,.115,.45,.6,0,1],cam:t=>({p:[.12,.78,4.3-.04*t],l:[.36,.86,0],fov:43})},
{id:'demo',d:4.1,steps:{hero:[[0,3],[2.8,2]],coach:[[0,3],[1.3,2],[2.6,3]]},say:[['c2',.15,'coach']],sfx:[['turn',1.45,.7],['turn',2.2,.5],['turn',2.95,.7],['turn',3.6,.5]],
 coach(t){let p={...idle(t,1),x:.60,z:-.35,yaw:-.1,lx:.14,rx:-.14,ay:-.42,by:-.42,bx:-.24,ax:.24,smile:.4,mo:talk('c2',.15,t)};
   if(t<1.3){p.hy=-.4*(1-io(t,1.0,1.3));p.gx=t<1.0?-.4:0}else if(t<2.5)p=add(p,check(t,1.4,-1,.5));else{p.hy=-.55*io(t,2.5,2.75);p.gx=-.5;p.gy=-.4;p.hp=.08+.14*Math.max(0,Math.sin(PI*cl((t-3.55)/.4)))}return p},
 hero(t){let p={...idle(t,3),x:-.56,z:.1,yaw:.05};if(t<2.7){p.hy=.6*io(t,.05,.35)*(1-io(t,2.4,2.7));p.hp=-.12;p.gx=.7;p.gy=.4}return add(p,check(t,2.9,-1,.45))},
 cam:t=>({p:[0,.92,4.75-.03*t],l:[.02,1.13,0],fov:43})},
{id:'look',d:3.0,cut:[2.0,3.0],steps:{hero:[[0,3],[1.75,1]],df:[[0,2]],mate:[[0,3]]},say:[['n3',.12,'nar']],sfx:[['step',.4,.25],['step',.95,.25],['step',1.5,.3],['turn',1.9,.9],['open',2.62,.8]],
 hero(t){return{...add(W0.hero(t),check(t,1.82,-1,2)),...(t>1.7?{eyeL:1.18,eyeR:1.18}:{})}},df:t=>W0.df(t),mate:t=>W0.mate(t,9),ball:()=>FAR,cam:camW,see:t=>({f:.8*io(t,1.7,2.0),who:'hero',half:.42,range:9}),ov(t){if(t<2.75)label('見た時',OK)}},
// 選手視点：右の肩ごしに相手 → 前を通って、左の肩ごしに空いた味方。向いた所だけ明るくなり、見た人は明るいまま残る
{id:'pov',d:4.95,vig:.38,steps:{df:[[0,3]],mate:[[0,3]]},say:[['s3',.5,'hero'],['s4',2.95,'hero']],sfx:[['turn',2.4,.8],['open',2.62,.6]],
 df:t=>loco([-1.72,-5.0],[-1.5,-3.7],t,0,4.95,.4,.7,.12),mate:t=>W0.mate(t,3.0,9),ball:()=>FAR,
 gaze(t){const a=2.80,b=2.90;return-lerp(1.9,a,io(t,0,.32))+ (a+b)*io(t,2.32,2.78)},
 cam(t){const y=this.gaze(t);return{p:[0,1.14,-.05],l:[Math.sin(y)*5,1.04,-.05+Math.cos(y)*5],fov:lerp(38,45,Math.max(io(t,.28,.75)*(1-io(t,2.3,2.5)),io(t,2.74,3.2)))}},
 see(t){const y=this.gaze(t),o=Math.max(ez.out(cl((t-.28)/.5))*(1-io(t,2.28,2.42)),ez.out(cl((t-2.72)/.5)));return{f:.95,eye:[0,0],dir:[0,1],spot:[540,1010,150+440*o,110+770*o],dim:.26}},
 mark:t=>(t>.5?1:0)+(t>2.95?2:0),
 ov(t){label('見た時',OK);if(t>.55&&t<2.3){const p=A.df.g.position,[x,y]=proj(p.x,1.72,p.z);chip('相手',x,y,{size:50,bg:'rgba(150,72,62,.94)',a:(t-.55)*8})}if(t>3.0){const p=A.mate.g.position,[x,y]=proj(p.x,2.12,p.z);chip('空いている味方',x,y,{size:46,bg:OK,a:(t-3.0)*8})}}},
{id:'bird',d:3.3,steps:{hero:[[0,3]],df:[[0,3]],mate:[[0,3]]},say:[['n4',.12,'nar']],sfx:[['kick',1.95,.5]],
 hero:t=>({...ready(t),gy:-.4}),df:t=>loco([-1.5,-4.3],[-1.38,-3.3],t,0,3.3,.45,.8,.1),mate:t=>W0.mate(t,9),ball:t=>pass(t,1.95,3.6,[.45,3.6],[.3,.9]),
 see:t=>({f:.88,who:'hero',half:.5,range:7,md:1,mm:1,dim:.46}),mark:()=>3,path:t=>[[[.25,-.15],[.75,-.9],[.92,-1.9],[1.08,-3.4]],ez.io(cl((t-1.0)/.9))],
 cam:t=>({p:[.05,17.8-.1*t,-4.35],l:[.05,0,-4.6],fov:43}),ov(t){label('見た時',OK);let p=A.df.g.position,[x,y]=proj(p.x,0,p.z);chip('相手',x,y+122,{size:44,bg:'rgba(150,72,62,.94)'});p=A.mate.g.position;[x,y]=proj(p.x,0,p.z);chip('空いている味方',Math.min(x,860),y+122,{size:42,bg:OK});[x,y]=proj(0,0,0);chip('受ける子',x-180,y+20,{size:40})}},
{id:'turn',d:3.0,steps:{hero:[[0,2]],mate:[[0,2]],df:[[0,2],[1.3,3]]},say:[['n5',.15,'nar']],sfx:[['step',.3,.4],['trap',.74,.8],['step',1.0,.4],['step',1.35,.4],['step',1.7,.35],['touch',1.9,.5],['step',2.05,.3],['touch',2.45,.4]],
 hero(t){if(t<1.12){const k=seq([[0,{yaw:.1,lx:.13,ly:0,lz:.03,lp:0,ph:-.09,hy:0}],[.42,{yaw:.9,ph:-.1,hy:-.55},'io'],[.6,{ly:.10,lz:-.02,lx:.2,lp:.2}],[.74,{ly:.05,lz:.22,lx:.16,lp:-.2,yaw:1.2,hy:-.75}],[.9,{lz:.2,lx:.34,ly:.04,yaw:1.5,hy:-.1}],[1.12,{yaw:2.35,ly:0,lx:.15,lz:.2,hy:0}]],t);const p={...ready(t),...pick(k,['yaw','lx','ly','lz','lp','ph','hy']),gy:-.6,hp:.2,rw:-.2,x:.1*io(t,.88,1.12),z:-.05*io(t,.88,1.12)};return p}
   const a=heroRun(t),p=mix({...ready(t),yaw:2.35,x:a.x,z:a.z},a,io(t,1.12,1.27));p.yaw=lerp(2.35,2.95,io(t,1.1,1.4));p.hp=-.03;return p},
 df(t){if(t<1.05)return loco([-1.38,-3.3],[-.42,-.35],t,0,1.05,.8,1,.05);const p=seq([[1.05,{...BASE,...CALM,x:-.42,z:-.35,yaw:.32,ph:-.13,pp:.12,rz:.34,lz:-.2,lp:.4,ax:.3,ay:-.2,bx:-.3,by:-.2}],[1.35,{rz:.1,lz:.0,lp:0,ph:-.06,z:-.18}],[1.75,{yaw:1.35,hy:.7,rz:0}],[2.15,{yaw:2.5,hy:.2,ph:-.03}]],t);return p},
 ball(t){if(t<.74)return pass(t,-.55,.74,[.45,7.2],[.26,.36]);const u=io(t,.74,1.4),h=heroRun(t),y=2.95,o=.40+.22*Math.abs(Math.sin((t-1.35)*PI/.55));const x=lerp(.26,h.x+Math.sin(y)*o+.05,u)+.28*Math.sin(PI*u),z=lerp(.36,h.z+Math.cos(y)*o,u);return[x,.115,z,-(.36-z)/.115,y+PI,1]},
 cam:t=>{const c=camW(t);c.p[0]+=.35*io(t,.9,2.2);c.l[0]+=.42*io(t,1,2.2);return c},mate:t=>loco([1.75,-6.8],[2.5,-10.5],t,.7,3,.6,.9),see:t=>({f:.88*(1-io(t,.05,.55)),who:'hero',half:.5,range:7,md:1,mm:1}),mark:t=>t<.45?3:0,ov(){label('見た時',OK)}},
{id:'dribble',d:3.4,rootOnes:1,steps:{hero:[[0,2]],df:[[0,3]]},say:[['n6',.12,'nar']],sfx:[...[0,1,2,3].map(i=>['touch',.2+i*.6,.5]),['kick',2.62,.7]],light:[.6,1,-.35],
 hero(t){const v=2.6,st=.62,f=v*.38/(1.05*st*.73),run0={...run(Math.min(t,2.45)*f+.1,st,.95),...CALM},Z=-1.5-v*Math.min(t,2.45)-1.0*(1-Math.exp(-2.6*Math.max(0,t-2.45)));let p={...run0};
   if(t>2.35){const k=seq([[2.35,{...BASE,...CALM,ph:-.09,pp:.1,lz:.18,rz:-.3,ry:.12,rp:.7,ax:.28,bx:-.28,ay:-.2,by:-.2,cy:.1}],[2.5,{rz:-.32,ry:.18,rp:.9}],[2.62,{rz:.26,ry:.07,rp:0,rx:-.05,rw:-.7,cy:-.15},'in'],[2.78,{rz:.34,ry:.16,rx:.05}],[3.05,{rz:0,ry:0,rx:-.12,lz:.02,ph:-.05,cy:0}]],t);p=mix(p,k,io(t,2.35,2.5))}
   p.x=1.6;p.z=Z;p.yaw=PI-.35*io(t,2.3,2.6);const L=seq([[0,{hp:.3,gy:-.8,hy:0}],[.4,{hp:.3}],[.65,{hp:-.04,gy:0}],[.75,{hy:0}],[.95,{hy:.6}],[1.3,{hy:.6}],[1.55,{hy:-.75}],[3.4,{hy:-.75}]],t);p.hp=L.hp;p.hy=L.hy-(t<2.35?p.cy*.3:0);p.gy=L.gy;p.gx=L.hy;return p},
 df:t=>loco([-.5,.8],[-.5,-2.6],t,0,3.4,.5,.8),
 ball(t){const v=2.6,T0=.6,at=t=>{const u=((t-.2)/T0%1+1)%1,o=.36+.34*(1-Math.pow(1-Math.min(u*1.25,1),2))-.34*ez.io(cl((u-.35)/.65));return[1.56,.115,-1.5-v*t-o,-(t*v+o)/.115,0,1]};if(t<2.6)return at(Math.min(t,2.6));const b=at(2.6),u=t-2.6;return[b[0]+4.6*u,.115,b[2]-3.0*u,b[3]-u*40,PI-.99,1]},
 cam(t){const z=-1.5-2.6*Math.min(t,2.6)-.5*cl((t-2.6)/.8);return{p:[2.45-.1*t,.72,z-3.9],l:[1.62,1.06,z],fov:43}},ov(){label('見た時',OK)}},
{id:'shoot',d:3.0,steps:{mate:[[0,2],[1.6,3]]},say:[['s5',1.75,'hero']],sfx:[['step',.12,.4],['step',.36,.4],['shot',.96,1],['net',1.38,.8]],light:[.5,1,.35],
 mate(t){const yaw=3.47;if(t<.42){const p=loco([2.95,-7.6],[2.38,-9.1],t,0,.42,.75,1,.35);p.yaw=yaw;p.gy=-.3;p.hy=.35;return p}
   const p=seq([[.42,{...CALM,x:2.38,z:-9.1,yaw,ph:-.08,pp:.1,lz:.24,ly:0,lp:-.2,rz:-.3,ry:.1,rp:.7,ax:.25,ay:-.2,az:.1,bx:-.25,by:-.2,bz:.1,hp:.25,cy:0}],[.66,{lz:.2,lp:0,ph:-.12,rz:-.48,ry:.42,rp:1.5,pp:-.08,cy:-.3,ax:.36,ay:-.05,az:.15,bx:-.32,by:-.1,bz:-.15,hp:.35}],[.88,{rz:-.5,ry:.45,cy:-.35}],[.97,{rz:.3,ry:.06,rp:.55,pp:.12,cy:.15,ph:-.1},'in'],[1.08,{rz:.55,ry:.36,rp:.35,cy:.35,ax:.32,ay:-.1,az:-.2,bx:-.32,by:-.05,bz:.2,hp:.05},'out'],[1.25,{rz:.5,ry:.4}],[1.55,{rz:0,ry:0,rp:0,lz:.05,pp:.05,cy:0,ph:-.04,z:-9.25,az:.06,bz:.06,ay:-.33,by:-.33,ax:.22,bx:-.22,hp:-.05,yaw}],[1.75,{yaw}],[2.15,{yaw:yaw+2.7,lz:0,ph:-.01}],[2.25,{ax:.22,ay:-.33,az:.06}],[2.5,{ax:.27,ay:.33,az:.1}]],t);p.smile=t>1.6?.6:.2;return p},
 ball(t){const K=[2.24,-9.5];if(t<.97){const u=cl(t/.97);return[lerp(.75,K[0],u),.115,lerp(-8.75,K[1],u),u*14,1.1,1]}const u=cl((t-.97)/.4),G=[.55,-15.5],D=Math.atan2(G[0]-K[0],G[1]-K[1]);if(u<1)return[lerp(K[0],G[0],u),.115+1.1*u-.05*u*u,lerp(K[1],G[1],u),-u*50,D,1.15];const w=cl((t-1.37)/.6);return[G[0]-.1*w,Math.max(.115,1.16-1.6*w*w),lerp(-15.5,-15.3,w),-50,D,1]},
 net:t=>[[.55,1.15],t<1.33?0:.4*Math.exp(-(t-1.37)*2.6)*Math.abs(Math.cos((t-1.37)*8))+(t>1.37?.05:0)],
 cam:t=>({p:[3.85,.86,-4.9],l:[1.42,1.12,-11.5],fov:43}),ov(t){label('見た時',OK);if(t>=.96&&t<1.2){const[x,y]=proj(2.24,.25,-9.5);lines(x,y,330,16,3,.38*(1-(t-.96)/.24))}}},
{id:'practice',d:11.8,steps:{hero:[[0,3],[5.1,2]],coach:[[0,3]]},say:[['n7',.15,'nar'],['n8',3.25,'nar'],['s6',5.85,'hero'],['s7',8.6,'hero'],['n9',9.75,'nar']],sfx:[['kick',5.2,.5],['turn',5.2,.7],['turn',5.9,.5],['trap',6.6,.7],['kick',7.06,.6],['kick',7.9,.5],['turn',7.95,.7],['turn',8.65,.5],['trap',9.3,.7]],
 hero(t){let p=ready(t);const R1=recvKeys(6.6),R2=recvKeys(9.3);if(t>6.2&&t<7.05||t>8.9){p={...p,...pick(seq(t<8?R1:R2,t),['rz','ry','rp'])};p.gy=-.8;p.hp=.26}
   if(t>=6.86&&t<7.5)p={...p,...pick(seq([[6.86,{rz:0,ry:0,rp:0,cy:0}],[7.0,{rz:-.28,ry:.14,rp:.7,cy:-.15}],[7.07,{rz:.33,ry:.08,rp:0,cy:.15},'in'],[7.22,{rz:.4,ry:.14}],[7.46,{rz:-.03,ry:0,rp:0,cy:0}]],t),['rz','ry','rp','cy'])};
   p=add(p,check(t,5.1,-1,.42));p=add(p,check(t,7.88,-1,.42));p.mo=Math.max(talk('s6',5.85,t),talk('s7',8.6,t));if(t>9.9){p={...p,...pick(idle(t),['ph','pp','ay','by']),hp:0,gy:0,smile:.6,pp:.05,lx:.12,rx:-.12,ax:.24,bx:-.24,az:.06,bz:.06}}return p},
 coach(t){const U={ax:.3,ay:.33,az:.1},D={ax:.24,ay:-.38,az:.12},Ur={bx:-.3,by:.33,bz:.1},Dr={bx:-.24,by:-.38,bz:.12};const p=seq([[0,{...BASE,...CALM,...D,...Dr,ph:-.02}],[.85,{...Dr}],[1.15,{...Ur}],[1.6,{...Ur,...D}],[1.9,{...Dr,...U}],[2.7,{...U}],[3.0,{...D}],[4.7,{...Dr}],[5.0,{...Ur}],[6.7,{...Ur}],[7.0,{...Dr}],[7.45,{...D}],[7.75,{...U}],[9.5,{...U}],[9.8,{...D,hp:.05}],[10.6,{hp:.05}],[10.8,{hp:.2}],[11.1,{hp:.05}]],t);p.x=-1.2;p.z=-2.3;p.yaw=.2;p.lx=.14;p.rx=-.14;p.gy=-.2;p.smile=.4;return p},cones:1,
 ball(t){if(t<5.2)return[.4,.115,9,0,0,1];if(t<6.6)return pass(t,5.2,6.6,[.5,7.5],[-.05,.42]);if(t<7.07)return[-.05,.115,.42,0,0,1];if(t<7.9)return pass(t,7.07,7.9,[-.05,.45],[.6,8]);return pass(t,7.9,9.3,[.6,8],[-.05,.42])},
 cam:t=>({p:[.0,.98,5.25-.01*t],l:[-.42,1.16,-.6],fov:41}),ov(t){const X=(a,b,h,s,c)=>{if(t>a&&t<b){const v=A.coach.hand[h].getWorldPosition(V()),[x,y]=proj(v.x,v.y+.52,v.z);chip(s,x,y,{size:52,bg:c,a:(t-a)*8})}};X(5.9,6.75,'R','赤','rgba(160,66,58,.95)');X(8.65,9.5,'L','青','rgba(62,98,144,.95)')}},
// 最後：冒頭と同じ場面へ戻る。時計を「冒頭の何秒前か」で数え、最後のコマの次が冒頭の1コマ目になる
{id:'end',d:4.8,steps:{hero:[[0,3],[.7,2],[2.0,3]],df:[[0,2]],mate:[[0,3]]},say:[['n10',.2,'nar'],['n11',3.6,'nar']],sfx:[['turn',1.15,.7],['turn',2.0,.5],['step',2.9,.25],['step',3.5,.25],['step',4.05,.25],['step',4.6,.25]],
 hero:t=>add(W0.hero(t-4.8),check(t,1.1,-1,.6)),df:t=>W0.df(t-4.8),mate:t=>W0.mate(t-4.8,9),ball:()=>FAR,cam:t=>camW(t-4.8)},
];
let acc=0;for(const s of SH){s.t0=acc;acc=Math.round((acc+s.d)*30)/30}
window.cues=()=>({total:acc,say:SH.flatMap(s=>s.say.map(([k,t,w])=>({k,t:s.t0+t,w}))),sfx:SH.flatMap(s=>s.sfx.map(([n,t,v])=>({n,t:s.t0+t,v}))),shots:SH.map(s=>[s.id,s.t0,s.d])});
// 字幕は画面上部にそろえ、足元・ボール・下側のアプリ表示と重ねない
function subtitle(t){for(const s of SH)for(const[k,t0,w]of s.say){const a=s.t0+t0,b=a+VO[k].d,end=Math.min(b+.3,s.t0+s.d-.001);if(t<a||t>=end)continue;const P=LN[k].sub||[LN[k].t.replace(/。$/,'')];let i=0;if(P.length>1){const n=P.map(x=>x.replace(/\n/g,'').length),all=n.reduce((x,y)=>x+y);let c=0;for(let j=0;j<P.length-1;j++){c+=n[j];if((t-a)/VO[k].d>c/all)i=j+1}}
  const tx=P[i].replace(/[。]$/,'');chip(tx,540,tx.includes('\n')?388:340,{size:68,fg:w=='hero'?'#ffe7b0':'#ffffff',bg:'rgba(38,45,56,.80)',px:34,py:18});return}}
const stepAt=(L,t)=>{let n=2,s=0;for(const[a,b]of L||[])if(t>=a-1e-6){n=b;s=a}return s+q(t-s,n+1)};
const blink=(t,s)=>{const f=((t+s*1.37)%3.4);return f<.07||f>=.13&&f<.2?.35:f<.13?0:1};
// 「見える／見えない」の設定。who：その人の顔の向きから視野を決める
const BG=S.background.clone();
const setSee=o=>{const X=E.VIS;X.vF.value=o?o.f:0;if(o){if(o.who){const c=A[o.who];c.g.updateMatrixWorld(true);const h=c.head.getWorldPosition(V()),d=V(0,0,1).applyQuaternion(c.head.getWorldQuaternion(new T.Quaternion()));X.vE.value.set(h.x,h.z);X.vD.value.set(d.x,d.z).normalize()}else{X.vE.value.set(...o.eye);X.vD.value.set(...o.dir).normalize()}
  X.vG.value=o.dim||.34;X.vS.value.set(0,0,0,0);if(o.spot){const[x,y,a,b]=o.spot;X.vS.value.set(x*sc,(1920-y)*sc,a*sc,b*sc)}X.vH.value=o.half||.1;X.vR.value=o.range||1;const D=A.df.g.position,M=A.mate.g.position;X.vM.value.set(D.x,D.z,o.md||0);X.vN.value.set(M.x,M.z,o.mm||0)}
  const l=BG.r*.3+BG.g*.59+BG.b*.11,f=X.vF.value;S.background.setRGB(lerp(BG.r,.045+.55*l*.34,f),lerp(BG.g,.06+.68*l*.34,f),lerp(BG.b,.105+l*.34,f))};
// 目元のカットイン（「見る」の場面で1回だけ）。横長の帯に顔を映し、最後は画面いっぱいに開いて選手視点へつなぐ
const cutin=(t,a,b)=>{if(t<a||t>=b)return;const c=A.hero,h=c.head.getWorldPosition(V()),Q=c.head.getWorldQuaternion(new T.Quaternion()),u=(t-a)/(b-a),fw=V(0,0,1).applyQuaternion(Q),z=2.25-.15*u;
  cam.fov=26;cam.position.copy(h).addScaledVector(fw,z);cam.position.y=h.y+.02;cam.lookAt(h.x,h.y-.02,h.z);cam.updateProjectionMatrix();cam.updateMatrixWorld();E.LW.value=1.1;setSee({f:.92,eye:[h.x,h.z],dir:[1,0],half:.01,range:1});R.render(S,cam);
  const H=lerp(0,400,ez.out(cl((t-a)/.14)))+1560*ez.in(cl((t-b+.22)/.22)),cy=960,y=cy-H/2;if(H<4)return;g.save();g.beginPath();g.rect(0,y,1080,H);g.clip();g.drawImage(R.domElement,0,0,1080,1920);
  const r=E.rng(7+Math.floor(t*15));for(let i=0;i<14;i++){const yy=cy+(r()-.5)*400,l=180+r()*420,x=r()*1500-300;if(Math.abs(yy-cy)<95&&x+l>300&&x<780)continue;g.fillStyle=`rgba(255,255,255,${.16+.2*r()})`;g.fillRect(x,yy,l,2+r()*4)}g.restore();
  g.fillStyle='rgba(241,237,228,.95)';g.fillRect(0,y-7,1080,7);g.fillRect(0,y+H,1080,7)};
function drawShot(s,f,only){const t=f/30;E.LIGHT.set(...(s.light||[.55,1,.45])).normalize();
  let n=0;for(const k in A){const c=A[k];c.g.visible=!!s[k];if(!s[k])continue;const h=stepAt(s.steps[k],t),p={...BASE,...s[k](h)};if(s.rootOnes){const r=s[k](t);p.x=r.x;p.z=r.z}const b=blink(h+s.t0,n*2+1);p.eyeL*=b;p.eyeR*=b;n++;c.apply(p)}
  const b=s.ball?.(t);ball.visible=!!b;if(b)ball.set(...b);
  coneR.visible=coneB.visible=!!s.cones;if(s.cones){A.coach.g.updateMatrixWorld(true);for(const[c,h]of[[coneR,'R'],[coneB,'L']]){A.coach.hand[h].getWorldPosition(c.position);const up=c.position.y>1.4;c.scale.setScalar(1.15);c.rotation.set(up?0:PI,0,0)}}
  let pi=0;puffs.forEach(p=>p.visible=false);const t2=q(t,2);for(const[x,z,t0,n,sz]of s.puffs||[]){const u=(t2-t0)/.45;if(u<0||u>=1)continue;const r=E.rng(t0*100|0);for(let i=0;i<n;i++){const a=i/n*2*PI+r(),d=(.2+.2*ez.out(u))*sz,p=puffs[pi++],k=sz*(.03+.025*r())*(1-ez.in(u))+.001;p.visible=true;p.position.set(x+Math.cos(a)*d,.04+ez.out(u)*.06,z+Math.sin(a)*d);p.scale.setScalar(k);p.rotation.set(r()*6,r()*6,0)}}
  if(s.path)setPath(...s.path(t));else pathM.visible=false;
  const nt=s.net?.(t);net.amt.value=nt?nt[1]:0;if(nt)net.hit.value.set(nt[0][0],nt[0][1],0);
  const c=s.cam(t);cam.fov=c.fov;cam.position.set(...c.p);cam.lookAt(...c.l);cam.updateProjectionMatrix();cam.updateMatrixWorld();E.LW.value=c.fov/30;E.RIM.c.value.set(1,1,.96);E.RIM.a.value=.25;E.RIM.d.value.set(-.8,.6);
  const U=turf.uniforms;const mk=s.mark?.(t)||0,D=A.df.g.position,M=A.mate.g.position;U.vis.value=mk?1:0;U.lw.value=0;U.en.value.set(mk&1?D.x:99,D.z);U.mt.value.set(mk&2?M.x:99,M.z);setSee(s.see?.(t));
  R.render(S,cam);g.setTransform(sc,0,0,sc,0,0);g.globalAlpha=1;g.drawImage(R.domElement,0,0,1080,1920);if(s.cut)cutin(t,...s.cut);if(s.vig){const w=g.createRadialGradient(540,960,420,540,960,1180);w.addColorStop(0,'rgba(12,17,30,0)');w.addColorStop(1,`rgba(12,17,30,${s.vig})`);g.fillStyle=w;g.fillRect(0,0,1080,1920)}if(!only)s.ov?.(t)}
window.frame=(f,qu)=>{const t=f/30;let s=SH[0];for(const x of SH)if(t>=x.t0-1e-6)s=x;drawShot(s,Math.round((t-s.t0)*30));subtitle(t);return cv.toDataURL('image/jpeg',qu)};
window.thumb=()=>{drawShot({t0:0,steps:{},hero:()=>({...ready(.3),x:.34,z:.35,yaw:-.45,hy:-.8,cy:-.35,gx:-.9,hp:0,eyeL:1,smile:.1}),df:()=>({...run(.12,.55,.9),...CALM,x:-.62,z:-1.5,yaw:.25,smile:0}),ball:()=>[.98,.115,.75,.7,.4,1],see:()=>({f:.9,eye:[.34,.35],dir:[-.96,-1.85],half:.36,range:90,md:.0,dim:.42}),mark:()=>1,cam:()=>({p:[.05,.84,3.75],l:[0,1.12,0],fov:43})},0,1);
  const tx=(s,x,y,z,c)=>{g.font=`${z}px XB`;g.textAlign='left';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=z*.17;g.strokeStyle='#28303c';g.strokeText(s,x,y);g.fillStyle=c;g.fillText(s,x,y)};tx('後ろ、',70,230,190,'#ffffff');tx('見えてる？',70,440,196,'#f6dc9a');return cv.toDataURL('image/png')};
window.ready=1;
