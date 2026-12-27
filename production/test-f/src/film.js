// テストF：ブロックフィギュア × 落ち着いた解説。全カットの演技・カメラ・字幕・サムネイル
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
 coach:{hair:'cap',lg:1.52,tr:1.38,w:1.26,hd:1.08,oldHip:.904,print:shirt('','#6f8a7c','coach'),face:{iris:'#4a3a32',brow:'#2f2a2a',browW:.018,eyeH:.76,eyeW:.94},c:{skin:'#d3a27a',skinS:'#9b6f50',hand:'#d3a27a',handS:'#9b6f50',hair:'#3a3432',hairS:'#231f1e',cap:'#5d7769',capS:'#3d5147',shirt:'#e9e7e0',shirtS:'#b0b2b6',sleeve:'#6f8a7c',sleeveS:'#4b6156',trim:'#4a5363',trimS:'#30363f',trim2:'#5a6474',trim2S:'#3a424d',shorts:'#454f60',shortsS:'#2b323d',sock:'#e9e7e0',sockS:'#b0b2b6',shoe:'#454f60',shoeS:'#2b323d'}}};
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
const camW=t=>({p:[.06,.62,5.05-.03*t],l:[-.28,.98,-.6],fov:43});
const F0=.85; // 1回目の場面の開始のずらし（問いかけの字幕を先に読ませる）
const heroRun=t=>loco([.1,-.05],[1.25,-6],t,1.12,2.95,.72,1,.1,x=>x*.6+.4*x*x);
const SH=[
{id:'fail',d:7.2,steps:{hero:[[0,3],[3.5,2],[4.3,3]],df:[[0,2]]},say:[['n0',.15,'nar'],['n1',4.15,'nar']],
 sfx:[['step',.5,.3],['step',1.0,.3],['step',1.5,.3],['kick',1.95,.7],['trap',2.95,.7],['step',3.1,.5],['step',3.35,.5],['kick',3.61,.8],['sit',4.12,.8]],
 hero(T){const t=T-F0;let p=ready(T);const k=seq(recvKeys(2.1),t);if(t>1.7)p={...p,...pick(k,['rz','ry','rp'])};p.gy=-.8;p.hp=lerp(.10,.34,io(t,1.4,1.9));
   if(t>=2.72){const s=seq([[2.72,{...BASE,...CALM,yaw:0,ph:-.09,pp:.15,lx:.13,rx:-.13,hp:.3}],[2.92,{yaw:-.3,pp:-.10,ph:-.12,lz:.22,rz:-.05,ax:.34,ay:-.10,bx:-.34,by:-.10,az:.12,bz:.12,hp:.05}],[3.28,{...SIT,yaw:-.22,z:.22,x:.06,hp:-.1,pp:-.42,ax:.3,bx:-.3},'in'],[3.52,{pp:-.12,hp:.12,ax:.24,bx:-.24}],[3.8,{hp:-.02}],[4.4,{hy:-.45}],[5.1,{hy:-.45}],[5.5,{hy:0,hp:.22}]],t);p=s;p.smile=-.3;const w=t<3.7;p.eyeL=p.eyeR=w?1.2:1;p.mo=w?.3:0;p.brow=w?.7:.2;p.bs=.3;p.gy=t>5.4?-.6:0;p.gx=t>4.2&&t<5.2?-.7:0}return p},
 df(T){const t=T-F0;if(t<2.12)return loco([-1.62,-6.2],[-1.46,-2.56],t,-F0,2.12,.52,.8);
   if(t<2.78){const p=loco([-1.46,-2.56],[-.5,-.4],t,2.12,2.78,.8,1,.2,x=>x*x*.5+x*.5);return mix(p,{rz:.42,ry:.1,rp:.1,rx:-.02,lz:-.2,ly:0,lp:.4,pp:0,ph:-.1},io(t,2.6,2.76))}
   return loco([-.5,-.4],[-3.0,4.6],t,2.78,4.2,.8,1,.5)},
 ball(T){const t=T-F0;if(t<1.1)return[.4,.115,9,0,0,1];if(t<2.1)return pass(t,1.1,2.1,[.4,8.4],[-.05,.42]);if(t<2.76){const u=ez.io(cl((t-2.35)/.4));return[lerp(-.05,-.42,u),.115,lerp(.42,.05,u),-u*3,0,1]}const u=cl((t-2.76)/1.35);return[lerp(-.42,-3.1,u),.115,lerp(.05,5.2,u),u*40,-.1,1]},
 cam:camW,puffs:[[.08,.2,4.14,6,1.0]],ov(t){label('見なかった時',NG)}},
{id:'ask',d:4.9,steps:{hero:[[0,3]],coach:[[0,3]]},say:[['c1',.35,'coach'],['s1',2.65,'hero']],sfx:[],light:[-.35,1,.7],
 hero(t){const p=seq([[0,{...BASE,...CALM,...SIT,yaw:.25,hp:.2}],[.6,{hy:.45,hp:-.14}],[1.6,{hy:.45}],[1.95,{hy:-.9,cy:-.25,hp:0}],[2.45,{hy:-.9,cy:-.25}],[2.75,{hy:.1,cy:0,hp:.2}],[4.0,{hp:.2,hy:.1}],[4.3,{hy:.4,hp:-.1}]],t);p.gx=t<.5?0:t<1.7?.6:t<2.6?-.8:t>4.1?.6:0;p.gy=t<.5||t>2.7&&t<4.1?-.6:.2;p.smile=-.2;p.bs=.2;p.mo=talk('s1',2.65,t);return p},
 coach(t){const p=seq([[0,{...BASE,...CALM,...CROUCH,x:1.02,z:-.15,yaw:-.7,hy:-.2,hp:.08}],[.9,{bx:-.2,by:-.36,bz:.3}],[1.2,{bx:-.34,by:-.17,bz:.16,cy:.1}],[2.1,{bx:-.34,by:-.17,bz:.16}],[2.45,{bx:-.2,by:-.36,bz:.3,cy:0}],[4.35,{hp:.08}],[4.55,{hp:.22}],[4.8,{hp:.08}]],t);p.gx=-.4;p.gy=-.3;p.mo=talk('c1',.35,t);return p},
 ball:()=>[-.72,.115,.45,.6,0,1],cam:t=>({p:[.12,.78,4.3-.04*t],l:[.36,.86,0],fov:43})},
{id:'demo',d:6.5,steps:{hero:[[0,3],[3.2,2],[4.6,3]],coach:[[0,3],[1.7,2],[3.0,3]]},say:[['c2',.2,'coach'],['s2',3.2,'hero'],['c3',4.5,'coach']],sfx:[['turn',1.8,.7],['turn',2.6,.5],['turn',3.4,.7],['turn',4.05,.5]],
 coach(t){let p={...idle(t,1),x:.60,z:-.35,yaw:-.1,lx:.14,rx:-.14,ay:-.42,by:-.42,bx:-.24,ax:.24,smile:.4,mo:Math.max(talk('c2',.2,t),talk('c3',4.5,t))};
   if(t<1.6){p.hy=-.4*(1-io(t,1.3,1.6));p.gx=t<1.3?-.4:0}else if(t<2.8)p=add(p,check(t,1.75,-1,.55));else{p.hy=-.55*io(t,2.85,3.1);p.gx=-.5;p.gy=-.4;p.hp=.08+.14*Math.max(0,Math.sin(PI*cl((t-4.4)/.45)))}return p},
 hero(t){let p={...idle(t,3),x:-.56,z:.1,yaw:.05};if(t<3){p.hy=.6*io(t,.1,.4)*(1-io(t,2.8,3));p.hp=-.12;p.gx=.7;p.gy=.4}
   p=add(p,check(t,3.3,-1,.42));p.mo=talk('s2',3.2,t);if(t>4.6){p.hy=.55*io(t,4.6,4.85)*(1-io(t,5.9,6.2));p.hp=-.1+.2*Math.max(0,Math.sin(PI*cl((t-5.5)/.4)));p.gx=t<6?.6:0;p.gy=.3}return p},
 cam:t=>({p:[0,.92,4.75-.03*t],l:[.02,1.13,0],fov:43})},
{id:'look',d:1.4,steps:{hero:[[0,3],[.4,2]],df:[[0,2]]},say:[],sfx:[['step',.2,.3],['turn',.5,.8],['step',.7,.3]],
 hero:t=>add(ready(t),check(t,.42,-1,2)),df:t=>loco([-1.62,-6.2],[-1.46,-2.56],t,0,3,.52,.8),ball:()=>[.4,.115,9,0,0,1],cam:camW,ov(){label('見た時',OK)}},
{id:'pov',d:3.75,steps:{df:[[0,3]]},say:[['s3',.2,'hero'],['s4',2.2,'hero']],sfx:[['turn',1.85,.7]],
 df:t=>loco([-1.7,-5.6],[-1.45,-4.4],t,0,3.75,.5,.8,.12),ball:()=>FAR,vis:(t,df)=>({a:1,en:t>.35?[df.x,df.z]:[99,99],lw:ez.out(cl((t-2.15)/.45))}),
 cam(t){const a=lerp(-.35,.23,io(t,1.8,2.2));return{p:[0,1.12,-.2],l:[Math.sin(a)*5,1.0,-.2-Math.cos(a)*5],fov:43}},
 ov(t){label('見た時',OK);if(t>.35&&t<1.95){const p=A.df.g.position,[x,y]=proj(p.x,1.72,p.z);chip('相手',x,y,{size:50,bg:'rgba(150,72,62,.94)',a:(t-.35)*8})}if(t>2.35){const[x,y]=proj(.75,.02,-4.2);chip('空いている',x,y,{size:50,bg:OK,a:(t-2.35)*8})}}},
{id:'bird',d:3.1,steps:{hero:[[0,3]],df:[[0,3]]},say:[['n2',.12,'nar']],sfx:[['kick',1.75,.5]],
 hero:t=>add(ready(t),check(t,-.1,-1,.8)),df:t=>loco([-1.45,-4.4],[-1.38,-3.3],t,0,3.1,.5,.8,.1),ball:t=>pass(t,1.75,3.4,[.45,2.9],[.3,.9]),
 vis:(t,df)=>({a:1,en:[df.x,df.z],lw:1}),path:t=>[[[.25,-.15],[.75,-.9],[.92,-1.9],[1.08,-3.0]],ez.io(cl((t-.9)/.9))],
 cam:t=>({p:[.0,12.6,.2],l:[-.05,0,-2.75],fov:43}),ov(t){label('見た時',OK);const p=A.df.g.position;let[x,y]=proj(p.x,0,p.z);chip('相手',x,y+128,{size:46,bg:'rgba(150,72,62,.94)'});[x,y]=proj(.83,0,-3.6);chip('空いている側',x-10,y,{size:46,bg:OK});[x,y]=proj(0,0,0);chip('受ける子',x-190,y+20,{size:42})}},
{id:'turn',d:3.0,steps:{hero:[[0,2]],df:[[0,2],[1.3,3]]},say:[['n3',.15,'nar']],sfx:[['step',.3,.4],['trap',.74,.8],['step',1.0,.4],['step',1.35,.4],['step',1.7,.35],['touch',1.9,.5],['step',2.05,.3],['touch',2.45,.4]],
 hero(t){if(t<1.12){const k=seq([[0,{yaw:.1,lx:.13,ly:0,lz:.03,lp:0,ph:-.09,hy:0}],[.42,{yaw:.9,ph:-.1,hy:-.55},'io'],[.6,{ly:.10,lz:-.02,lx:.2,lp:.2}],[.74,{ly:.05,lz:.22,lx:.16,lp:-.2,yaw:1.2,hy:-.75}],[.9,{lz:.2,lx:.34,ly:.04,yaw:1.5,hy:-.1}],[1.12,{yaw:2.35,ly:0,lx:.15,lz:.2,hy:0}]],t);const p={...ready(t),...pick(k,['yaw','lx','ly','lz','lp','ph','hy']),gy:-.6,hp:.2,rw:-.2,x:.1*io(t,.88,1.12),z:-.05*io(t,.88,1.12)};return p}
   const a=heroRun(t),p=mix({...ready(t),yaw:2.35,x:a.x,z:a.z},a,io(t,1.12,1.27));p.yaw=lerp(2.35,2.95,io(t,1.1,1.4));p.hp=-.03;return p},
 df(t){if(t<1.05)return loco([-1.38,-3.3],[-.42,-.35],t,0,1.05,.8,1,.05);const p=seq([[1.05,{...BASE,...CALM,x:-.42,z:-.35,yaw:.32,ph:-.13,pp:.12,rz:.34,lz:-.2,lp:.4,ax:.3,ay:-.2,bx:-.3,by:-.2}],[1.35,{rz:.1,lz:.0,lp:0,ph:-.06,z:-.18}],[1.75,{yaw:1.35,hy:.7,rz:0}],[2.15,{yaw:2.5,hy:.2,ph:-.03}]],t);return p},
 ball(t){if(t<.74)return pass(t,-.55,.74,[.45,7.2],[.26,.36]);const u=io(t,.74,1.4),h=heroRun(t),y=2.95,o=.40+.22*Math.abs(Math.sin((t-1.35)*PI/.55));const x=lerp(.26,h.x+Math.sin(y)*o+.05,u)+.28*Math.sin(PI*u),z=lerp(.36,h.z+Math.cos(y)*o,u);return[x,.115,z,-(.36-z)/.115,y+PI,1]},
 cam:t=>{const c=camW(t);c.p[0]+=.35*io(t,.9,2.2);c.l[0]+=.42*io(t,1,2.2);return c},ov(){label('見た時',OK)}},
{id:'dribble',d:3.0,rootOnes:1,steps:{hero:[[0,2]],df:[[0,3]]},say:[['n4',.2,'nar']],sfx:[0,1,2,3,4].map(i=>['touch',.2+i*.6,.5]),light:[.6,1,-.35],
 hero(t){const v=2.6,st=.62,f=v*.38/(1.05*st*.73),p={...run(t*f+.1,st,.95),...CALM};p.x=1.6;p.z=-1.5-v*t;p.yaw=PI;const L=seq([[0,{hp:.3,gy:-.8,hy:0}],[.5,{hp:.3}],[.8,{hp:-.04,gy:0}],[1.2,{hy:0}],[1.45,{hy:.6}],[1.9,{hy:.6}],[2.15,{hy:-.4}],[2.6,{hy:-.4}],[2.85,{hy:0}]],t);p.hp=L.hp;p.hy=L.hy-p.cy*.3;p.gy=L.gy;p.gx=L.hy;return p},
 df:t=>loco([-.5,.8],[-.5,-3.4],t,0,3,.5,.8),
 ball(t){const v=2.6,T0=.6,u=((t-.2)/T0%1+1)%1,o=.36+.34*(1-Math.pow(1-Math.min(u*1.25,1),2))-.34*ez.io(cl((u-.35)/.65));return[1.56,.115,-1.5-v*t-o,-(t*v+o)/.115,0,1]},
 cam(t){const z=-1.5-2.6*t;return{p:[2.45-.1*t,.72,z-3.65],l:[1.5,1.06,z],fov:43}}},
{id:'shoot',d:3.3,steps:{hero:[[0,2],[1.6,3]]},say:[['s5',2.45,'hero']],sfx:[['step',.12,.4],['step',.36,.4],['shot',.96,1],['net',1.34,.8]],light:[.5,1,.35],
 hero(t){const yaw=3.36;if(t<.42){const p=loco([1.75,-7.6],[1.3,-9.1],t,0,.42,.75,1,.35);p.yaw=yaw;p.gy=-.3;return p}
   const p=seq([[.42,{...CALM,x:1.3,z:-9.1,yaw,ph:-.08,pp:.1,lz:.24,ly:0,lp:-.2,rz:-.3,ry:.1,rp:.7,ax:.25,ay:-.2,az:.1,bx:-.25,by:-.2,bz:.1,hp:.25,cy:0}],[.66,{lz:.2,lp:0,ph:-.12,rz:-.48,ry:.42,rp:1.5,pp:-.08,cy:-.3,ax:.36,ay:-.05,az:.15,bx:-.32,by:-.1,bz:-.15,hp:.35}],[.88,{rz:-.5,ry:.45,cy:-.35}],[.97,{rz:.3,ry:.06,rp:.55,pp:.12,cy:.15,ph:-.1},'in'],[1.08,{rz:.55,ry:.36,rp:.35,cy:.35,ax:.32,ay:-.1,az:-.2,bx:-.32,by:-.05,bz:.2,hp:.05},'out'],[1.25,{rz:.5,ry:.4}],[1.55,{rz:0,ry:0,rp:0,lz:.05,pp:.05,cy:0,ph:-.04,z:-9.25,az:.06,bz:.06,ay:-.33,by:-.33,ax:.22,bx:-.22,hp:-.05,yaw}],[1.95,{yaw}],[2.4,{yaw:yaw+2.55,lz:0,ph:-.01}],[2.55,{bx:-.22,by:-.33,bz:.06}],[2.75,{bx:-.2,by:-.08,bz:.28}]],t);p.smile=t>1.6?.6:.2;p.mo=talk('s5',2.45,t);return p},
 ball(t){if(t<.97){const u=cl(t/.42);return[lerp(1.72,1.22,u),.115,lerp(-8.2,-9.5,u),-u*12,0,1]}const u=cl((t-.97)/.37);if(u<1)return[lerp(1.22,.62,u),.115+1.1*u-.05*u*u,lerp(-9.5,-15.5,u),-u*50,.04+PI,1.15];const w=cl((t-1.34)/.6);return[.62-.1*w,Math.max(.115,1.16-1.6*w*w),lerp(-15.5,-15.3,w),-50,0,1]},
 net:t=>[[.62,1.15],t<1.3?0:.4*Math.exp(-(t-1.34)*2.6)*Math.abs(Math.cos((t-1.34)*8))+(t>1.34?.05:0)],
 cam:t=>({p:[2.75,.86,-5.0],l:[.72,1.12,-11.5],fov:43}),ov(t){if(t>=.96&&t<1.2){const[x,y]=proj(1.2,.25,-9.5);lines(x,y,330,18,3,.42*(1-(t-.96)/.24))}}},
{id:'practice',d:11.8,steps:{hero:[[0,3],[5.1,2]],coach:[[0,3]]},say:[['n5',.15,'nar'],['n6',3.25,'nar'],['s6',5.85,'hero'],['s7',8.6,'hero'],['n7',9.75,'nar']],sfx:[['kick',5.2,.5],['turn',5.2,.7],['turn',5.9,.5],['trap',6.6,.7],['kick',7.06,.6],['kick',7.9,.5],['turn',7.95,.7],['turn',8.65,.5],['trap',9.3,.7]],
 hero(t){let p=ready(t);const R1=recvKeys(6.6),R2=recvKeys(9.3);if(t>6.2&&t<7.05||t>8.9){p={...p,...pick(seq(t<8?R1:R2,t),['rz','ry','rp'])};p.gy=-.8;p.hp=.26}
   if(t>=6.86&&t<7.5)p={...p,...pick(seq([[6.86,{rz:0,ry:0,rp:0,cy:0}],[7.0,{rz:-.28,ry:.14,rp:.7,cy:-.15}],[7.07,{rz:.33,ry:.08,rp:0,cy:.15},'in'],[7.22,{rz:.4,ry:.14}],[7.46,{rz:-.03,ry:0,rp:0,cy:0}]],t),['rz','ry','rp','cy'])};
   p=add(p,check(t,5.1,-1,.42));p=add(p,check(t,7.88,-1,.42));p.mo=Math.max(talk('s6',5.85,t),talk('s7',8.6,t));if(t>9.9){p={...p,...pick(idle(t),['ph','pp','ay','by']),hp:0,gy:0,smile:.6,pp:.05,lx:.12,rx:-.12,ax:.24,bx:-.24,az:.06,bz:.06}}return p},
 coach(t){const U={ax:.3,ay:.33,az:.1},D={ax:.24,ay:-.38,az:.12},Ur={bx:-.3,by:.33,bz:.1},Dr={bx:-.24,by:-.38,bz:.12};const p=seq([[0,{...BASE,...CALM,...D,...Dr,ph:-.02}],[.85,{...Dr}],[1.15,{...Ur}],[1.6,{...Ur,...D}],[1.9,{...Dr,...U}],[2.7,{...U}],[3.0,{...D}],[4.7,{...Dr}],[5.0,{...Ur}],[6.7,{...Ur}],[7.0,{...Dr}],[7.45,{...D}],[7.75,{...U}],[9.5,{...U}],[9.8,{...D,hp:.05}],[10.6,{hp:.05}],[10.8,{hp:.2}],[11.1,{hp:.05}]],t);p.x=-1.2;p.z=-2.3;p.yaw=.2;p.lx=.14;p.rx=-.14;p.gy=-.2;p.smile=.4;return p},cones:1,
 ball(t){if(t<5.2)return[.4,.115,9,0,0,1];if(t<6.6)return pass(t,5.2,6.6,[.5,7.5],[-.05,.42]);if(t<7.07)return[-.05,.115,.42,0,0,1];if(t<7.9)return pass(t,7.07,7.9,[-.05,.45],[.6,8]);return pass(t,7.9,9.3,[.6,8],[-.05,.42])},
 cam:t=>({p:[.0,.98,5.25-.01*t],l:[-.42,1.16,-.6],fov:41}),ov(t){const X=(a,b,h,s,c)=>{if(t>a&&t<b){const v=A.coach.hand[h].getWorldPosition(V()),[x,y]=proj(v.x,v.y+.52,v.z);chip(s,x,y,{size:52,bg:c,a:(t-a)*8})}};X(5.9,6.75,'R','赤','rgba(160,66,58,.95)');X(8.65,9.5,'L','青','rgba(62,98,144,.95)')}},
{id:'end',d:4.6,steps:{hero:[[0,3],[.6,2],[1.9,3],[2.4,2],[3.6,3]],coach:[[0,3]]},say:[['n8',.3,'nar']],sfx:[['turn',.8,.6],['turn',1.55,.4],['turn',2.6,.6],['turn',3.3,.4]],
 hero(t){let p=ready(t);p=add(p,check(t,.75,-1,.5));return add(p,check(t,2.55,1,.45))},
 coach(t){const p={...idle(t,1),x:-1.2,z:-2.3,yaw:.45,lx:.14,rx:-.14,ay:-.42,by:-.42,ax:.24,bx:-.24,smile:.4,hp:.05+.14*Math.max(0,Math.sin(PI*cl((t-3.5)/.45)))};p.gx=.4;return p},
 ball:()=>[-.62,.115,.55,.6,0,1],cam:t=>({p:[.0,.98,5.15-.03*t],l:[-.42,1.16,-.6],fov:41})},
];
let acc=0;for(const s of SH){s.t0=acc;acc=Math.round((acc+s.d)*30)/30}
window.cues=()=>({total:acc,say:SH.flatMap(s=>s.say.map(([k,t,w])=>({k,t:s.t0+t,w}))),sfx:SH.flatMap(s=>s.sfx.map(([n,t,v])=>({n,t:s.t0+t,v}))),shots:SH.map(s=>[s.id,s.t0,s.d])});
// 字幕は画面上部にそろえ、足元・ボール・下側のアプリ表示と重ねない
function subtitle(t){for(const s of SH)for(const[k,t0,w]of s.say){const a=s.t0+t0,b=a+VO[k].d,end=Math.min(b+.3,s.t0+s.d-.001);if(t<a||t>=end)continue;const P=LN[k].sub||[LN[k].t.replace(/。$/,'')];let i=0;if(P.length>1){const n=P.map(x=>x.replace(/\n/g,'').length),all=n.reduce((x,y)=>x+y);let c=0;for(let j=0;j<P.length-1;j++){c+=n[j];if((t-a)/VO[k].d>c/all)i=j+1}}
  const tx=P[i].replace(/[。]$/,'');chip(tx,540,tx.includes('\n')?388:340,{size:68,fg:w=='hero'?'#ffe7b0':'#ffffff',bg:'rgba(38,45,56,.80)',px:34,py:18});return}}
const stepAt=(L,t)=>{let n=2,s=0;for(const[a,b]of L||[])if(t>=a-1e-6){n=b;s=a}return s+q(t-s,n+1)};
const blink=(t,s)=>{const f=((t+s*1.37)%3.4);return f<.07||f>=.13&&f<.2?.35:f<.13?0:1};
function drawShot(s,f,only){const t=f/30;E.LIGHT.set(...(s.light||[.55,1,.45])).normalize();
  let n=0;for(const k in A){const c=A[k];c.g.visible=!!s[k];if(!s[k])continue;const h=stepAt(s.steps[k],t),p={...BASE,...s[k](h)};if(s.rootOnes){const r=s[k](t);p.x=r.x;p.z=r.z}const b=blink(h+s.t0,n*2+1);p.eyeL*=b;p.eyeR*=b;n++;c.apply(p)}
  const b=s.ball?.(t);ball.visible=!!b;if(b)ball.set(...b);
  coneR.visible=coneB.visible=!!s.cones;if(s.cones){A.coach.g.updateMatrixWorld(true);for(const[c,h]of[[coneR,'R'],[coneB,'L']]){A.coach.hand[h].getWorldPosition(c.position);const up=c.position.y>1.4;c.scale.setScalar(1.15);c.rotation.set(up?0:PI,0,0)}}
  let pi=0;puffs.forEach(p=>p.visible=false);const t2=q(t,2);for(const[x,z,t0,n,sz]of s.puffs||[]){const u=(t2-t0)/.45;if(u<0||u>=1)continue;const r=E.rng(t0*100|0);for(let i=0;i<n;i++){const a=i/n*2*PI+r(),d=(.2+.2*ez.out(u))*sz,p=puffs[pi++],k=sz*(.03+.025*r())*(1-ez.in(u))+.001;p.visible=true;p.position.set(x+Math.cos(a)*d,.04+ez.out(u)*.06,z+Math.sin(a)*d);p.scale.setScalar(k);p.rotation.set(r()*6,r()*6,0)}}
  if(s.path)setPath(...s.path(t));else pathM.visible=false;
  const nt=s.net?.(t);net.amt.value=nt?nt[1]:0;if(nt)net.hit.value.set(nt[0][0],nt[0][1],0);
  const c=s.cam(t);cam.fov=c.fov;cam.position.set(...c.p);cam.lookAt(...c.l);cam.updateProjectionMatrix();cam.updateMatrixWorld();E.LW.value=c.fov/30;E.RIM.c.value.set(1,1,.96);E.RIM.a.value=.25;E.RIM.d.value.set(-.8,.6);
  const vs=s.vis?.(t,A.df.g.position),U=turf.uniforms;U.vis.value=vs?1:0;if(vs){U.lw.value=vs.lw;U.en.value.set(...vs.en)}
  R.render(S,cam);g.setTransform(sc,0,0,sc,0,0);g.globalAlpha=1;g.drawImage(R.domElement,0,0,1080,1920);if(!only)s.ov?.(t)}
window.frame=(f,qu)=>{const t=f/30;let s=SH[0];for(const x of SH)if(t>=x.t0-1e-6)s=x;drawShot(s,Math.round((t-s.t0)*30));subtitle(t);return cv.toDataURL('image/jpeg',qu)};
window.thumb=()=>{drawShot({t0:0,steps:{},hero:()=>({...ready(.3),x:.34,z:.35,yaw:-.25,hy:-.72,cy:-.25,gx:-.8,hp:0,eyeL:1,smile:.1}),df:()=>({...run(.12,.55,.9),...CALM,x:-.62,z:-1.5,yaw:.25,smile:0}),ball:()=>[.98,.115,.75,.7,.4,1],cam:()=>({p:[.05,.84,3.75],l:[0,1.12,0],fov:43})},0,1);
  const tx=(s,x,y,z,c)=>{g.font=`${z}px XB`;g.textAlign='left';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=z*.17;g.strokeStyle='#28303c';g.strokeText(s,x,y);g.fillStyle=c;g.fillText(s,x,y)};tx('後ろ、',70,230,190,'#ffffff');tx('見えてる？',70,440,196,'#f6dc9a');return cv.toDataURL('image/png')};
window.ready=1;
