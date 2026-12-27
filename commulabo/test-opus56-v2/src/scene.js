// 全カットの描画。外部画像は使わず、すべてこのファイルの線と面で描く。
const W=1080,H=1920,FLOOR=1400;
const INK='#5a3d3a',CREAM='#fffaf0',BODY='#ffdf86',BODY2='#ffc861',MINT='#a9e6d2',MINT2='#7fd0ba',CORAL='#ff8f7a',PINK='#ff9d9d';
let c,TL,T0={},D={},B=0,time=0;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
const pr=(t,a,d)=>clamp((t-a)/d),io=x=>x*x*(3-2*x),out=x=>1-Math.pow(1-x,3);
const pop=x=>x<=0?0:x>=1?1:1-Math.pow(2,-9*x)*Math.cos(x*11);            // ぽよんと出る
const boing=(t,a,k=1)=>t<a?0:k*Math.exp(-(t-a)*6)*Math.cos((t-a)*22);     // 着地のゆれ
const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mix=(a,b,t)=>{a=hx(a);b=hx(b);return '#'+a.map((v,i)=>Math.round(lerp(v,b[i],clamp(t))).toString(16).padStart(2,'0')).join('')};
const env=id=>{const l=TL.lines.find(l=>l.id==id),i=Math.floor((time-l.t)*30);return l.env[i]||0};

// ---- 手描き線 ----
function jit(p,seed,a=1.6){return p.map((q,i)=>[q[0]+(hash(seed+i*3.1+B*17)-.5)*2*a,q[1]+(hash(seed+i*5.7+B*29)-.5)*2*a])}
function curve(p,closed,seed=1,a){p=jit(p,seed,a);const n=p.length,g=i=>closed?p[(i+n)%n]:p[clamp(i,0,n-1)];c.beginPath();c.moveTo(...p[0]);
  for(let i=0;i<(closed?n:n-1);i++){const[a0,b0,b1,b2]=[g(i-1),g(i),g(i+1),g(i+2)];
    c.bezierCurveTo(b0[0]+(b1[0]-a0[0])/6,b0[1]+(b1[1]-a0[1])/6,b1[0]-(b2[0]-b0[0])/6,b1[1]-(b2[1]-b0[1])/6,b1[0],b1[1])}
  if(closed)c.closePath()}
function ink(fill,lw=8,st=INK){if(fill){c.fillStyle=fill;c.fill()}if(lw){c.lineWidth=lw;c.strokeStyle=st;c.lineJoin=c.lineCap='round';c.stroke()}}
const sup=(x,y,rx,ry,n=2.4,k=18)=>Array.from({length:k},(_,i)=>{const t=i/k*Math.PI*2,C=Math.cos(t),S=Math.sin(t);return[x+rx*Math.sign(C)*Math.abs(C)**(2/n),y+ry*Math.sign(S)*Math.abs(S)**(2/n)]});
const blob=(x,y,rx,ry,fill,o={})=>{curve(sup(x,y,rx,ry,o.n||2,o.k||16),true,o.seed||x+y*2,o.a??Math.min(1.6,Math.min(rx,ry)*.028));ink(fill,o.lw??8,o.st||INK)};
const line=(p,lw=8,st=INK,seed=3)=>{curve(p,false,seed+p[0][0],1.1);ink(null,lw,st)};
function box(x,y,w,h,r,fill,o={}){const p=[];for(const[cx,cy,a]of[[x+w-r,y+r,-90],[x+w-r,y+h-r,0],[x+r,y+h-r,90],[x+r,y+r,180]])for(let i=0;i<=7;i++){const t=(a+i*90/7)*Math.PI/180;p.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}
  const q=jit(p,o.seed||x+y,o.a??.8);c.beginPath();q.forEach((v,i)=>i?c.lineTo(...v):c.moveTo(...v));c.closePath();ink(fill,o.lw??8,o.st||INK)}
const at=(x,y,s,r,f)=>{c.save();c.translate(x,y);c.rotate(r||0);Array.isArray(s)?c.scale(...s):c.scale(s,s);f();c.restore()};
const alpha=(a,f)=>{if(a<=0)return;c.save();c.globalAlpha*=clamp(a);f();c.restore()};
function txt(s,x,y,size,fill=INK,o={}){c.font=`${o.w||800} ${size}px MR`;c.textAlign=o.al||'center';c.textBaseline='middle';if(o.st){c.lineWidth=o.lw||size*.24;c.strokeStyle=o.st;c.lineJoin='round';c.strokeText(s,x,y)}c.fillStyle=fill;c.fillText(s,x,y)}

// ---- モゴ（吹き出しの子） ----
// o: x,y,s,sq(つぶれ),rot,eye,mouth,brow,armL,armR,dots,col,col2,flip,tear,look
function body(o={}){const {sq=0,eye='dot',mouth='smile',brow=0,armL=20,armR=20,dots='idle',col=BODY,col2=BODY2,tear=0,look=[0,0],legs=true,step=0,blush=1,seed=5,ph=0}=o;
  const w=150*(1+sq*.42),h=238*(1-sq*.5),bl=Math.sin(time*2.2+ph)*3*(1-sq),top=-22-h-bl,cy=(top-18)/2-4,ry=(-18-top)/2;
  if(legs)for(const d of[-1,1])blob(d*58*(1+sq*.4),-14-(step?Math.max(0,Math.sin(step+d*1.57))*14:0),29,21,col2,{seed:seed+d});
  // しっぽ＝吹き出しの角
  const tw=Math.sin(time*3+ph)*6*(1-sq);const tl=[[w*.7,-104*(1-sq*.45)],[w+16,-78*(1-sq*.45)],[w+52,-84*(1-sq*.55)+tw],[w+36,-34*(1-sq*.3)],[w*.6,-19]];
  curve(tl,false,seed+7);c.lineTo(w*.5,-50);ink(col2,0);curve(tl,false,seed+7);ink(null,8);
  const P=sup(0,cy,w,ry,2.5,20);curve(P,true,seed);ink(col,0);
  c.save();c.clip();c.fillStyle=col2;c.globalAlpha=.6;c.beginPath();c.ellipse(-24,cy-22,w*1.06,ry*1.04,0,0,7);c.rect(-400,-500,800,900);c.fill('evenodd');c.globalAlpha=.55;c.fillStyle='#fff';c.beginPath();c.ellipse(-w*.56,cy-ry*.6,24,12,-.6,0,7);c.fill();c.restore();
  curve(P,true,seed);ink(null,8);
  // 顔
  const fy=cy+8,ex=50*(1+sq*.35),[lx,ly]=look;
  if(blush)for(const d of[-1,1]){c.fillStyle=PINK;c.globalAlpha=.75*blush;c.beginPath();c.ellipse(d*(ex+37)+lx*.7,fy+26+ly,22,13,0,0,7);c.fill();c.globalAlpha=1}
  for(const d of[-1,1]){const x=d*ex+lx,y=fy+ly;
    if(eye=='dot'||eye=='wet'){const bk=(time*1+ph*.3)%3.4<.12&&eye=='dot'?.12:1,k=eye=='wet'?1.25:1;c.fillStyle='#43292b';c.beginPath();c.ellipse(x,y,14*k,18*k*bk,0,0,7);c.fill();
      if(bk==1){c.fillStyle='#fff';c.beginPath();c.arc(x-4,y-7,6*k,0,7);c.fill();if(eye=='wet'){c.beginPath();c.ellipse(x+3,y+9,8,5+Math.sin(time*9),0,0,7);c.fill()}}}
    if(eye=='happy')line([[x-18,y+6],[x,y-10],[x+18,y+6]],8);
    if(eye=='sleep')line([[x-18,y-2],[x,y+9],[x+18,y-2]],8);
    if(eye=='tight')line(d<0?[[x-15,y-13],[x+13,y]]:[[x+15,y-13],[x-13,y]],8),line(d<0?[[x+13,y],[x-15,y+13]]:[[x-13,y],[x+15,y+13]],8);
    if(eye=='half'){c.fillStyle='#43292b';c.beginPath();c.ellipse(x,y+2,15,14,0,0,Math.PI);c.fill();line([[x-20,y+1],[x+20,y+1]],7)}
    if(eye=='big'){blob(x,y,24,27,'#fff',{lw:6});c.fillStyle='#43292b';c.beginPath();c.arc(x,y,8,0,7);c.fill()}
    if(brow)line([[x-14,y-34-brow*d*7],[x+14,y-34+brow*d*7]],6);
    if(tear){const q=(time*.9+(d>0?.5:0))%1;c.fillStyle='#8fd3f5';c.strokeStyle='#5aa9d6';c.lineWidth=4;c.beginPath();c.ellipse(x+d*14,y+18+q*26,8*tear,11*tear,0,0,7);c.fill();c.stroke()}}
  const mx=lx,my=fy+28+ly;
  if(mouth=='smile')line([[mx-15,my-3],[mx,my+7],[mx+15,my-3]],7);
  if(mouth=='frown')line([[mx-14,my+7],[mx,my-3],[mx+14,my+7]],7);
  if(mouth=='wave')line([[mx-24,my+3],[mx-12,my-4],[mx,my+4],[mx+12,my-4],[mx+24,my+3]],7);
  if(mouth=='flat')line([[mx-10,my],[mx+10,my]],7);
  if(mouth=='o')blob(mx,my+4,9,10,'#c4544f',{lw:6});
  if(mouth=='open'||typeof mouth=='number'){const v=typeof mouth=='number'?clamp(mouth*7,.15,1):1;c.beginPath();c.moveTo(mx-20,my-6);c.quadraticCurveTo(mx,my+0,mx+20,my-6);c.quadraticCurveTo(mx+16,my+30*v,mx,my+30*v);c.quadraticCurveTo(mx-16,my+30*v,mx-20,my-6);c.closePath();ink('#d9605a',6)}
  // うで
  const sy=cy+22+ry*.12;for(const[d,a]of[[-1,armL],[1,armR]]){if(a==null)continue;const r=a*Math.PI/180;at(d*(w-24),sy,[d,1],0,()=>{c.rotate(r);const p=[[-4,-19],[34,-17],[52,0],[34,17],[-4,19]];curve(p,false,seed+d*4);ink(col,0);curve(p,false,seed+d*4);ink(null,8)})}
  // 頭の上の「…」
  if(dots)for(let i=0;i<3;i++){const wv=dots=='type'?Math.max(0,Math.sin(time*9-i*1.0))*26:dots=='idle'?Math.sin(time*2.6-i*.7)*5:0;
    if(dots=='floor')blob(-w-62-i*40,-13+(i%2)*4,13,13,mix(col2,'#8d87b5',.55),{lw:6,seed:i*9});
    else if(dots=='burst')at((i-1)*56,top-46-(i==1?22:0),1.15,0,()=>blob(0,-wv,14,14,col2,{lw:7,seed:i*9}));
    else blob((i-1)*42,top-36-wv,13,13,col2,{lw:7,seed:i*9})}
  return top}
const mogo=o=>at(o.x,o.y,[(o.s||1.5)*(o.flip?-1:1),o.s||1.5],o.rot||0,()=>body(o));
const pico=o=>mogo({col:MINT,col2:MINT2,flip:true,seed:31,ph:1.3,...o});

// ---- おもし（後回しの石） ----
const ST=[['あとで','#a9a6cf',400],['なんて書こう','#9893c4',530],['今さらかな','#8681b6',560],['きらわれたかも','#736da6',640]];
function stone(i,o={}){const[lab,col,w]=ST[i],{face='grump',mini=0}=o,h=128;
  curve(sup(0,-h/2,w/2,h/2,2.9,18),true,i*13+40,2);ink(col,0);c.save();c.clip();c.globalAlpha=.25;c.fillStyle='#fff';c.beginPath();c.ellipse(-w*.1,-h*.98,w*.5,h*.34,0,0,7);c.fill();c.fillStyle='#3c3566';for(let k=0;k<7;k++){c.beginPath();c.arc((hash(k+i*9)-.5)*w*.85,-14-hash(k*3+i)*20,4,0,7);c.fill()}c.restore();curve(sup(0,-h/2,w/2,h/2,2.9,18),true,i*13+40,2);ink(null,9);
  const fc=()=>{for(const d of[-1,1]){if(face=='grump'){c.fillStyle='#3a2a3f';c.beginPath();c.arc(d*22,-h/2+2,7,0,7);c.fill();line([[d*36,-h/2-20],[d*13,-h/2-11]],6,'#3a2a3f')}else line([[d*22-12,-h/2-2],[d*22,-h/2+7],[d*22+12,-h/2-2]],6,'#3a2a3f')}
    face=='grump'?line([[-10,-h/2+27],[0,-h/2+21],[10,-h/2+27]],6,'#3a2a3f'):(line([[-9,-h/2+20],[0,-h/2+26],[9,-h/2+20]],6,'#3a2a3f'),[-1,1].forEach(d=>{c.fillStyle=PINK;c.globalAlpha=.7;c.beginPath();c.ellipse(d*44,-h/2+17,12,7,0,0,7);c.fill();c.globalAlpha=1}))};
  if(o.nolabel)fc();else{at(-w/2+76,0,.95,0,fc);txt(lab,i==1?58:48,-h/2+2,i==3?58:60,'#fff',{st:'#4a4379',lw:12})}}

// ---- 部屋 ----  n:0昼 1夜  warm:灯り
function room(n,warm=0){const wall=mix(mix('#ffe9dc','#59528d',n),'#a5709a',warm*.42*n),dk=mix(mix('#ffd9c6','#4d4680',n),'#94628e',warm*.42*n),ln=mix('#d9a48f','#2f2a5a',n),fl=mix(mix('#f6c9a4','#423b72',n),'#84537f',warm*.4*n);
  c.fillStyle=wall;c.fillRect(-300,-300,W+600,H+600);c.fillStyle=dk;for(let y=-1;y<13;y++)for(let x=-1;x<9;x++){c.beginPath();c.arc(x*150+(y&1)*75,y*110+40,11,0,7);c.fill()}
  c.fillStyle=fl;c.fillRect(-300,FLOOR-70,W+600,900);line([[-300,FLOOR-70],[300,FLOOR-72],[800,FLOOR-68],[1400,FLOOR-70]],8,ln);
  // 窓
  at(815,790,1,0,()=>{box(-150,-170,300,320,30,mix('#aee3f7','#2a2758',n),{st:ln,lw:12});c.save();c.beginPath();c.rect(-142,-162,284,304);c.clip();
    if(n<1)alpha(1-n,()=>{blob(-40+Math.sin(time*.4)*14,-40,60,24,'#fff',{lw:0});blob(0+Math.sin(time*.4)*14,-62,40,28,'#fff',{lw:0});blob(80,60,50,18,'#fff',{lw:0})});
    if(n>0)alpha(n,()=>{c.fillStyle='#ffe9a8';c.beginPath();c.arc(50,-70,40,0,7);c.fill();for(let i=0;i<9;i++){c.globalAlpha=n*(.5+.5*Math.sin(time*2+i*2));c.beginPath();c.arc(-120+hash(i)*240,-140+hash(i+20)*260,4,0,7);c.fill()}});c.restore();
    line([[0,-168],[0,148]],10,ln);line([[-148,0],[148,0]],10,ln);
    for(const d of[-1,1]){curve([[d*178,-196],[d*70,-196],[d*92,-60],[d*140,60],[d*128,172],[d*182,172]],true,d+4);ink(mix('#ffb3a7','#8a6aa8',n),9,ln)}line([[-206,-200],[206,-200]],14,ln)});
  // 額と植木
  at(170,740,1,-.03,()=>{box(-80,-70,160,140,18,mix('#fff6df','#7a73ad',n),{st:ln,lw:10});at(0,46,.36,0,()=>pic(n))});
  at(120,FLOOR-52,1,0,()=>{const g=mix('#9fd08a','#5b7f8c',n);for(const[a,l]of[[-.5,120],[0,150],[.5,115]])at(0,-90,1,a+Math.sin(time+a)*.03,()=>{curve([[0,0],[-26,-l*.5],[0,-l],[26,-l*.5]],true,a*9+2);ink(g,8,ln)});curve([[-52,-96],[52,-96],[38,0],[-38,0]],true,8);ink(mix('#f59f7e','#8a5f8e',n),8,ln)});
  c.fillStyle=mix('#fff0d6','#5a5290',n);c.beginPath();c.ellipse(560,FLOOR+22,430,72,0,0,7);c.fill();
  if(warm>0){const g=c.createRadialGradient(540,1050,60,540,1050,900);g.addColorStop(0,`rgba(255,205,130,${.42*warm})`);g.addColorStop(1,'rgba(255,190,120,0)');c.fillStyle=g;c.fillRect(-300,-300,W+600,H+600)}}
function pic(n){alpha(1-n*.4,()=>{blob(0,-110,130,95,MINT,{lw:16,st:mix('#8a6a5a','#2f2a5a',n)});for(const d of[-1,1]){c.fillStyle=INK;c.beginPath();c.arc(d*42,-112,13,0,7);c.fill()}line([[-16,-84],[0,-74],[16,-84]],10)})}
const shadow=(x,y,rx,a=.16)=>{c.fillStyle=`rgba(50,25,50,${a})`;c.beginPath();c.ellipse(x,y,rx,rx*.12,0,0,7);c.fill()};

// ---- 文字 ----  *強調*
function cap(s,t0,t1,o={}){const a=pr(time,t0,.22),z=1-pr(time,t1-.15,.15);if(a<=0||z<=0)return;const night=o.night??0,sz=o.size||88,ls=s.split('\n'),y0=o.y||250;
  alpha(Math.min(1,a*2)*z,()=>ls.forEach((l,i)=>{c.font=`800 ${sz}px MR`;const ps=l.split('*'),ws=ps.map(p=>c.measureText(p).width),w=ws.reduce((a,b)=>a+b,0);let x=540-w/2;const y=y0+i*sz*1.32+(1-pop(clamp(a)))*24;
    ps.forEach((p,k)=>{txt(p,x,y,sz,k%2?(night?'#ffd978':'#e8604c'):(night?'#fffaf0':INK),{al:'left',st:night?'#332c60':'#fffaf0',lw:sz*.26});x+=ws[k]})}))}
function voice(s,x,y,t0,d,rot=-.08,sz=74){const a=pr(time,t0,.3);if(a<=0||time>t0+d)return;at(x+Math.sin(time*20)*1.5,y,pop(a),rot,()=>txt(s,0,0,sz,'#e8604c',{st:'#fffaf0',lw:20}))}
function msg(lines,x,y,o={}){const sz=o.size||52,lh=sz*1.36;c.font=`800 ${sz}px MR`;const w=o.w||Math.max(...lines.map(l=>c.measureText(l).width))+sz*1.4,h=lines.length*lh+sz*.9,r=o.right,X=r?x-w:x,col=o.col||'#fff';
  const tl=r?[[X+w-54,y+h],[X+w+30,y+h+14],[X+w,y+h-60]]:[[X+54,y+h],[X-30,y+h+14],[X,y+h-60]];
  box(X,y,w,h,42,col,{lw:o.lw??8});c.beginPath();c.moveTo(...tl[0]);c.quadraticCurveTo((tl[0][0]+tl[1][0])/2,tl[1][1]+6,...tl[1]);c.quadraticCurveTo(tl[2][0]+(r?8:-8),tl[1][1]-30,...tl[2]);ink(col,0);c.beginPath();c.moveTo(...tl[0]);c.quadraticCurveTo((tl[0][0]+tl[1][0])/2,tl[1][1]+6,...tl[1]);c.quadraticCurveTo(tl[2][0]+(r?8:-8),tl[1][1]-30,...tl[2]);ink(null,o.lw??8);
  lines.forEach((l,i)=>txt(l,X+sz*.7,y+sz*.45+lh*(i+.5),sz,o.ink||INK,{al:'left'}));return h}
const spark=(x,y,s,col='#ffd34d')=>at(x,y,s,time,()=>{c.beginPath();for(let i=0;i<8;i++){const r=i&1?9:28,a=i*Math.PI/4;c.lineTo(Math.cos(a)*r,Math.sin(a)*r)}c.closePath();ink(col,5)});

// ---- 場面 ----
const LAND=i=>[T0.m3+D.m3+.28,T0.n4+D.n4+.3,T0.n5+D.n5+.3,T0.n6+D.n6+.3][i];
const OFF=i=>T0.n9+D.n9+.15+(3-i)*.36;   // 上の石から順にどく
const headTop=(sq,s=1.5)=>-(22+238*(1-sq*.5))*s;
function stack(x,y,sq,n,o={}){let h=headTop(sq)+12;for(let i=0;i<n;i++)at(x+[0,14,-12,8][i],y+h-i*120,1,[.015,-.03,.025,-.02][i]+(o.wob||0)*(i+1),()=>stone(i,o))}
function sHook(){room(1);const t=time,sq=1+Math.sin(t*2.4)*.03;c.save();
  const z=lerp(1.12,1,out(pr(t,0,1)));c.translate(540,FLOOR);c.scale(z,z);c.translate(-540,-FLOOR);
  shadow(540,FLOOR,330,.3);mogo({x:540,y:FLOOR,sq,eye:t>T0.m1-.1?'tight':'wet',mouth:t>T0.m1&&t<T0.m1+D.m1?env('m1'):'wave',brow:1,tear:1,armL:55,armR:55,dots:'floor'});stack(540,FLOOR,sq,4,{wob:Math.sin(t*2.4)*.006});c.restore();
  cap('返してない連絡、\n*ありませんか？*',.12,T0.n2-.5,{night:1,size:100,y:230});voice('うぅ…',190,1130,T0.m1,1.3)}
function sFlash(){const t=time;let k=0,nt=0;for(let i=0;i<4;i++)if(t>LAND(i)){k=i+1}nt=[0,.0,.3,.65,1][k];const pn=[0,0,0,.3,.65][k];if(k)nt=lerp(pn,nt,pr(t,LAND(k-1),.8));
  const last=k?LAND(k-1):-9;c.save();c.translate(0,boing(t,last,16));room(nt);
  const tgt=[0,.22,.45,.72,1],sq=clamp(lerp(k?tgt[k-1]:0,tgt[k],pop(pr(t,last,.5)))+boing(t,last,.0),-.1,1.12);
  shadow(540,FLOOR,230+sq*90,.18+.1*nt);
  const ping=T0.n2+.35,joy=t>T0.m2-.1&&t<T0.n3,jump=joy?-Math.abs(Math.sin((t-T0.m2+.1)*8))*50:0;
  let f={eye:'dot',mouth:'smile',armL:20,armR:20,dots:'idle'};
  if(t<T0.m2-.1)f=t>ping?{eye:'dot',mouth:'o',look:[8,-10],dots:'burst',armL:20,armR:-10}:f;
  else if(joy)f={eye:'happy',mouth:Math.max(.08,env('m2')),armL:-50,armR:-50,dots:'burst'};
  else if(t<T0.m3)f={eye:'dot',mouth:'smile',look:[6,-6],dots:'type',armL:-20,armR:-20};
  else if(!k)f={eye:'happy',mouth:env('m3')||'smile',dots:'idle',armL:10,armR:-55};
  else f=[0,{eye:'big',mouth:'o',brow:0},{eye:'half',mouth:'flat',brow:0},{eye:'wet',mouth:'wave',brow:1},{eye:t<last+.5||t>T0.m4?'tight':'wet',mouth:t>T0.m4&&t<T0.m4+D.m4?env('m4'):'wave',brow:1,tear:1}][k],f.dots='floor',f.armL=f.armR=lerp(-60,55,sq);
  mogo({x:540,y:FLOOR+jump,sq,...f});stack(540,FLOOR,sq,k,{wob:boing(t,last,.03)});
  if(k<4){const a=LAND(k)-.34;if(t>a){const u=(t-a)/.34;at(540+[0,14,-12,8][k],lerp(-60,FLOOR+headTop(tgt[k])+12-k*120,u*u),1,(1-u)*.2,()=>stone(k))}}
  if(k&&t<last+.35)for(const d of[-1,1])for(let j=0;j<3;j++){const u=(t-last)/.35;alpha(1-u,()=>blob(540+d*(300+u*120+j*20),FLOOR-20-j*34*u,20-j*3,16,'#fff',{lw:5}))}
  // 届いた一通
  if(t>ping&&t<T0.m3+.1){const a=pop(pr(t,ping,.5))*(1-pr(t,T0.m3-.1,.2));at(470,800+Math.sin(t*3)*8,Math.max(.001,a),-.03,()=>{at(-250,40,.42,0,()=>pico0());msg(['げんき？'],-150,-80,{size:92})})}
  c.restore();
  if(t<T0.n3-.15)cap('はじまりは、\n*うれしい連絡*だった',T0.n2,T0.n3-.15);
  cap('ちゃんと返したいから、',T0.n3,T0.m3-.02,{size:80,y:300});voice('あとで！',850,1060,T0.m3,.95,.1,86);
  cap('*3日*たって',T0.n4,T0.n5-.05,{size:110,y:270,night:0});cap('*1週間*たって',T0.n5,T0.n6-.05,{size:110,y:270,night:0});cap('*ひと月*たつころには…',T0.n6,T0.n7-.35,{size:92,y:270,night:1});voice('むぎゅ…',190,1130,T0.m4,1.3)}
function pico0(){at(0,130,[-1,1],0,()=>body({col:MINT,col2:MINT2,seed:31,ph:1.3,eye:'happy',mouth:'smile',legs:false,armL:null,armR:null,dots:null}))}
function sWhy(){const t=time,u=io(pr(t,T0.n7-.35,1.2));c.save();const z=lerp(1,1.2,u);c.translate(540,lerp(FLOOR,FLOOR+50,u));c.scale(z,z);c.translate(-540,-FLOOR);room(1,.25*pr(t,T0.n8,1.5));shadow(540,FLOOR,330,.3);const sq=1+Math.sin(t*2.2)*.025,n8=t>T0.n8;
  mogo({x:540,y:FLOOR,sq,eye:'wet',mouth:n8?'flat':'wave',brow:n8?.5:1,tear:n8?0:1,armL:55,armR:55,dots:'floor',look:n8?[0,-4]:[0,4],blush:n8?1.2:1});stack(540,FLOOR,sq,4);c.restore();
  cap('重いのは、\nだらしないから\nじゃなくて',T0.n7,T0.n8-.05,{night:1,size:90,y:180});cap('*大事にしたかった*から、\nかもしれない',T0.n8,T0.n9-.25,{night:1,size:90,y:230})}
function sLift(){const t=time,k=[0,1,2,3].filter(i=>t<OFF(i)).length,fin=t>OFF(0),ln=pr(t,OFF(0),1.6),nt=lerp(1,.0,io(ln));room(nt,.5*(1-ln));
  if(fin){at(540,900,1,0,()=>{for(let i=0;i<12;i++){c.save();c.rotate(i*Math.PI/6+t*.12);c.fillStyle='rgba(255,247,205,.5)';c.beginPath();c.moveTo(0,0);c.lineTo(-110,-1500);c.lineTo(110,-1500);c.fill();c.restore()}})}
  const lastOff=k<4?OFF(k):-9,tg=[0,.22,.45,.72,1],sq=k==4?1:lerp(tg[k+1],tg[k],pop(pr(t,lastOff,.5)))-(fin?boing(t,OFF(0),.12):0);
  shadow(540,FLOOR,230+90*clamp(sq),.2);
  const am=t>T0.m5-.1;mogo({x:540,y:FLOOR-(fin?Math.max(0,Math.sin(pr(t,OFF(0),.5)*Math.PI))*70:0),sq,eye:fin?(am?'dot':'big'):k<4?'big':'wet',mouth:t>T0.m5&&t<T0.m5+D.m5?env('m5'):fin?'o':'wave',brow:fin?0:1,armL:fin?-30:55,armR:fin?-30:55,dots:fin?'burst':'floor',look:fin?[0,-14]:[0,-4]});stack(540,FLOOR,clamp(sq,0,1.1),k,{wob:k?boing(t,lastOff,.03):0});
  for(let i=k;i<4;i++){const u=(t-OFF(i))/.75,d=i&1?1:-1;if(u<1){const y0=FLOOR+headTop(tg[i+1])+12-i*120;at(540+d*u*900,y0-Math.sin(u*2.4)*260+u*u*380,1,d*u*3.4,()=>stone(i,{face:'happy'}))}}
  if(fin){const a=pop(pr(t,OFF(0)+.25,.6));at(540,690+Math.sin(t*2.4)*10,Math.max(.001,a),0,()=>{at(-300,70,.72,0,()=>pico0());msg(['げんき？'],-170,-90,{size:120})});for(let i=0;i<6;i++)alpha(a,()=>spark([120,300,540,790,90,985][i],[560,510,480,520,960,930][i]+Math.sin(t*3+i)*12,.7+.3*Math.sin(t*5+i)))}
  cap('でも、\n*石をどけてみると…*',T0.n9,T0.n10-.15,{night:t<OFF(0)+.3?1:0,size:88,y:200});cap('届いていたのは、\n*これだけ。*',T0.n10,T0.n11-.35,{size:96,y:220})}
function plain(a='#fff1cf',b='#ffe6b0'){c.fillStyle=a;c.fillRect(0,0,W,H);c.fillStyle=b;for(let y=-1;y<19;y++)for(let x=-1;x<9;x++){c.beginPath();c.arc(x*150+(y&1)*75+(time*14)%150,y*110,16,0,7);c.fill()}}
const typed=(s,t0,cps=9)=>s.slice(0,Math.max(0,Math.floor((time-t0)*cps)));
function sPhone(){const t=time;plain('#dff3ea','#cfeadf');const a=out(pr(t,T0.n11-.5,.6));at(0,lerp(900,0,a),1,0,()=>{
  box(110,500,860,1100,80,'#6d5a78',{lw:10});box(142,560,796,1040,44,'#fffaf0',{lw:7});blob(540,531,60,9,'#4b3b58',{lw:0});
  at(212,672,.3,0,()=>pico0());msg(['げんき？'],280,604,{size:58});txt('ひと月まえ',720,680,34,'#a58f8a',{w:700});
  const s1='返事おそくなってごめん。',s2='連絡、うれしかった！',n1=typed(s1,T0.n12+.1,10),n2=typed(s2,T0.n13+.1,8),ex=T0.n14+.05,ey=T0.n14+D.n14*.62;
  const ls=[];if(n1)ls.push(n1);if(n2)ls.push(n2);if(ls.length){const p=pop(pr(t,T0.n12+.1,.4));at(908,760,Math.max(.001,p),0,()=>{msg(ls,0,0,{size:56,right:1,w:746,col:BODY})})}
  if(t>ex-.6&&t<ey+.45){const q=pr(t,ey,.4);alpha(1-q,()=>at(560+q*200,1014-q*120,pop(pr(t,ex-.6,.35))+.001,q*.6,()=>{msg(['じつは仕事がバタバタで','体調もあれで、それで…'],-330,-60,{size:50,col:'#d9d4e2',ink:'#7a708a'});if(t>ey-.35){const w=pr(t,ey-.35,.22);line([[-330,0],[-330+w*330,30],[-330+w*640,-10]],16,'#e8604c')}}))}});
  const ty=(t>T0.n12&&t<T0.n12+1.4)||(t>T0.n13&&t<T0.n13+1.5),no=t>T0.n14+.8&&t<T0.n14+D.n14+.5,hop=ty?-Math.abs(Math.sin(t*14))*16:0;
  shadow(300,1540,200,.18);mogo({x:300,y:1540+hop,s:1.25,eye:no?'happy':ty?'dot':'dot',mouth:ty?'flat':'smile',look:ty?[10,-12]:[8,-8],dots:ty?'type':'idle',armL:ty?-20+Math.sin(t*28)*25:15,armR:ty?-20-Math.sin(t*28)*25:no?-60:15});
  cap('だから返すのも、\n*ふたことで大丈夫*',T0.n11,T0.n12-.1,{size:92,y:200});cap('「ごめん」は、*一回*',T0.n12,T0.n13-.1,{size:92,y:270});cap('*「うれしかった」*を\nひとこと',T0.n13,T0.n14-.1,{size:92,y:200});cap('言い訳は、\n*なくていい*',T0.n14,T0.n15-.35,{size:96,y:200})}
const CARDS=[['友だちに','',['返事が遅くなってごめん。','メッセージ、うれしかった！'],MINT],['仕事で','日にちは、守れる日に',['返信が遅くなり、','申し訳ありません。','明日までにお返事します。'],'#b9d4f5'],['返す元気がない日に','',['読んだよ。今は返す元気が','なくて、また連絡するね。'],'#ffc9c0']];
function sCards(){const t=time;plain();let y=440;CARDS.forEach(([h,note,ls,col],i)=>{const a=pop(pr(t,T0.n15-.25+i*.22,.5)),hh=ls.length*73+49;at(540,y+150,Math.max(.001,a),0,()=>{c.translate(-540,-150);
    const hd=[{eye:'happy',mouth:'open',armR:-55},{eye:'dot',mouth:'flat',brow:-.8},{eye:'half',mouth:'wave'}][i];
    at(150,106,.48,0,()=>{body({...hd,dots:null,legs:false,ph:i});if(i==1){curve([[-14,-74],[14,-74],[22,-18],[0,4],[-22,-18]],true,2);ink('#5c86c9',8)}if(i==2){curve([[-190,-75],[-90,-62],[0,-70],[90,-62],[190,-75],[196,20],[-196,20]],true,3);ink('#c9b6ee',9);for(const q of[-110,0,110])blob(q,-24,12,12,'#fff',{lw:0})}});
    txt(h,256,54,54,'#e8604c',{al:'left',st:'#fffaf0'});if(note)txt('※'+note,440,56,38,INK,{al:'left',w:700,st:'#fffaf0'});
    msg(ls,80,100,{size:54,w:850,col:i==0?'#fff':i==1?'#fff':'#fff'})});y+=hh+141});
  cap('ここで止めて、\n*そのまま使ってね*',T0.n15-.1,T0.n16-.3,{size:88,y:210})}
function sGuard(){const t=time;c.fillStyle='#8e86bd';c.fillRect(0,0,W,H);c.fillStyle='#827ab2';for(let i=0;i<8;i++){c.beginPath();c.ellipse(i*160-20,430+(i%2)*40,150,90,0,0,7);c.fill()}c.fillStyle='#7a72a9';c.fillRect(0,FLOOR-60,W,900);
  const up=pop(pr(t,T0.n16-.1,.5));
  for(let i=0;i<9;i++){const x=60+((i*397)%960),sp=(t*.75+hash(i+3))%1,hit=Math.abs(x-540)<330,yy=hit?700+Math.abs(x-540)**2/900:FLOOR-30,y=lerp(420,yy,Math.min(1,sp/.7)),q=Math.max(0,(sp-.7)/.3),d=Math.sign(x-540)||1;
    alpha((1-q)*pr(sp,0,.1),()=>at(x+(hit?d*q*130:0),y-(hit?Math.sin(q*3)*60:0),.8,q*2*d,()=>{c.beginPath();for(let j=0;j<18;j++){const r=j&1?34:52,a=j*Math.PI/9;c.lineTo(Math.cos(a)*r,Math.sin(a)*r)}c.closePath();ink('#544a7c',7,'#3a3160');line([[-14,-10],[-4,-4]],6,'#fff');line([[14,-10],[4,-4]],6,'#fff');line([[-10,14],[0,9],[10,14]],6,'#fff')}))}
  shadow(540,FLOOR,250,.25);const wob=Math.sin(t*5)*.015;at(540,FLOOR-40,Math.max(.01,up),wob,()=>{line([[218,-110],[218,-560]],14,INK);line([[218,-110],[208,-80],[180,-86]],14,INK);const P=[];for(let i=0;i<=12;i++){const a=Math.PI+i*Math.PI/12;P.push([Math.cos(a)*360,-430+Math.sin(a)*230])}c.beginPath();P.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));for(let i=3;i>=0;i--)c.quadraticCurveTo(-360+i*180+90,-475,-360+i*180,-430);c.closePath();ink('#ff9d8a',10);line([[-180,-432],[-120,-590],[0,-660]],7);line([[180,-432],[120,-590],[0,-660]],7);line([[0,-432],[0,-660]],7);blob(0,-672,13,13,'#fff')});
  mogo({x:540,y:FLOOR,eye:t>T0.n16+1.5?'happy':'dot',mouth:t>T0.n16+1.5?'smile':'flat',armL:20,armR:-30,dots:null});
  cap('傷つけてくる人には、\n*返さなくて大丈夫*',T0.n16,T0.m6-1.05,{night:1,size:90,y:220})}
function sSend(){const t=time,th=T0.m6+D.m6*.45,g=pr(t,th,1.5);const n=.85;room(n,.9);
  // 石はもう、となりで休んでいる
  const rest=io(pr(t,T0.n18-.4,.9));
  const big=1;[[250,FLOOR+34,3,.62],[262,FLOOR-46,2,.62],[246,FLOOR-122,0,.62]].forEach(([x,y,i,s],k)=>{shadow(250,FLOOR+36,210,k?0:.2);at(x,y+boing(t,T0.n18+k*.12,-10),s,0,()=>stone(i,{face:'happy',nolabel:1}))});
  const x=610,wind=t<th?io(pr(t,T0.m6-.6,.5)):0,thr=t>=th,look=t>T0.n17-.2;
  shadow(x,FLOOR+20,230,.25);
  let f=!thr?{eye:t>T0.m6-.1?'tight':'dot',mouth:t>T0.m6?env('m6'):'flat',brow:-.6,armR:-20+wind*70,armL:20,rot:-wind*.13,dots:'type'}:!look?{eye:'big',mouth:'o',armR:-65,armL:10,look:[16,-16],dots:'idle',rot:.1*(1-pr(t,th,.4))}:t<T0.n18+.3?{eye:'dot',mouth:'smile',look:[14,-14],armR:10,armL:10,dots:'idle'}:{eye:'happy',mouth:'open',armR:-45,armL:-45,dots:'burst'};
  const jump=t>T0.n18+.9&&t<T0.n18+2.4?-Math.abs(Math.sin((t-T0.n18)*7))*36:0;mogo({x,y:FLOOR+20+jump,s:1.4,...f});
  const plane=(px,py,s,r)=>at(px,py,s,r,()=>{c.beginPath();c.moveTo(-90,-20);c.lineTo(100,-50);c.lineTo(-20,50);c.closePath();ink('#fff',8);c.beginPath();c.moveTo(-90,-20);c.lineTo(100,-50);c.lineTo(-45,16);c.closePath();ink(BODY,8);line([[-45,16],[-40,52],[-20,34]],7)});
  if(!thr)plane(x+205+wind*-20,FLOOR-175+wind*26,.95,-.1-wind*.2);else if(g<1){const e=io(g),px=lerp(x+190,815,e)+Math.sin(g*Math.PI)*-90,py=lerp(FLOOR-190,750,e)-Math.sin(g*Math.PI)*330;for(let i=1;i<7;i++){const h=Math.max(0,g-i*.035),q=io(h);c.fillStyle='rgba(255,250,240,.8)';c.beginPath();c.arc(lerp(x+190,815,q)+Math.sin(h*Math.PI)*-90,lerp(FLOOR-190,750,q)-Math.sin(h*Math.PI)*330,8-i*.7,0,7);c.fill()}plane(px,py,lerp(.95,.18,e),-.3)}
  if(g>=1&&t<th+2.1)spark(815,750,1.6*(1-pr(t,th+1.5,.6)));
  voice('えいっ！',250,960,T0.m6,1.2,-.1,96);
  cap('返事が来るかは、\nわからない',T0.n17,T0.n18-.1,{night:1,size:92,y:220});cap('でも、\n*石は、おりた*',T0.n18,T0.n19-.45,{night:1,size:104,y:220})}
function sEnd(){const t=time;room(1,.9);shadow(540,FLOOR+36,340,.25);
  at(540,FLOOR+34,.98,0,()=>stone(3,{face:'happy',nolabel:1}));at(530,FLOOR-86,.98,0,()=>stone(2,{face:'happy',nolabel:1}));
  const br=Math.sin(t*2)*.03;mogo({x:540,y:FLOOR-196,s:1.3,sq:.3+br,eye:'sleep',mouth:'smile',armL:40,armR:40,dots:null});
  at(540,FLOOR-196,1,0,()=>{const w=250+br*60;curve([[-w,-118],[-120,-104],[0,-116],[120,-104],[w,-118],[w+44,24],[120,34],[0,22],[-120,34],[-w-44,24]],true,3,2);ink('#c9b6ee',9);for(const[x,y]of[[-190,-50],[-95,-20],[0,-55],[95,-20],[190,-50]])blob(x,y,14,14,'#fff6df',{lw:0})});
  for(let i=0;i<3;i++){const u=(t*.4+i/3)%1;alpha(Math.sin(u*Math.PI),()=>txt('z',760+u*70+i*8,930-u*190,50+u*36,'#fffaf0',{st:'#332c60',lw:12}))}
  const st=T0.n19+D.n19*.62,a=pr(t,st,.22);if(a>0)at(420,690,lerp(2.6,1.15,out(a)),-.16,()=>alpha(a,()=>{const P=[];for(let i=0;i<64;i++){const h=i/64*Math.PI*2,r=112+34*Math.abs(Math.sin(h*4));P.push([Math.cos(h)*r,Math.sin(h)*r])}curve(P,true,3,1);ink(null,13,'#ff7f6b');const Q=[];for(let i=0;i<26;i++){const h=i*.55;Q.push([Math.cos(h)*(8+i*3.3),Math.sin(h)*(8+i*3.3)])}curve(Q,false,3,1);ink(null,13,'#ff7f6b')}));
  cap('今日は、\n*下書きだけでも花まる*',T0.n19,TL.total+9,{night:1,size:90,y:230})}
let SC;
function init(tl){TL=tl;tl.lines.forEach(l=>{T0[l.id]=l.t;D[l.id]=l.d});SC=[[0,sHook],[T0.n2-.4,sFlash],[T0.n7-.35,sWhy,'cut'],[T0.n9-.25,sLift],[T0.n11-.5,sPhone],[T0.n15-.4,sCards],[T0.n16-.35,sGuard],[T0.m6-1.05,sSend],[T0.n19-.4,sEnd]]}
function draw(t){time=t;B=Math.floor(t*7)%4;c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;let i=SC.length-1;while(t<SC[i][0])i--;c.save();SC[i][1]();c.restore();
  // 場面のつなぎ：まるく閉じて、まるく開く
  let r=1;if(i&&SC[i][2]!='cut')r=Math.min(r,out(pr(t,SC[i][0],.26)));if(SC[i+1]&&SC[i+1][2]!='cut')r=Math.min(r,1-Math.pow(pr(t,SC[i+1][0]-.2,.2),2));
  if(r<1){c.fillStyle='#fff3d6';c.beginPath();c.rect(0,0,W,H);c.moveTo(540+Math.max(0,r*1180),1000);c.arc(540,1000,Math.max(0,r*1180),0,7,true);c.fill()}}
function thumb(){time=1.02;B=1;c.setTransform(1,0,0,1,0,0);c.translate(0,110);room(1,.35);c.translate(0,-110);const y=1610;shadow(540,y,380,.35);at(540,y,1.12,0,()=>{mogo({x:0,y:0,sq:1,s:1.72,eye:'wet',mouth:'wave',brow:1,tear:1.2,armL:55,armR:55,dots:null});[0,1,2,3].forEach(i=>at([0,14,-12,8][i],headTop(1,1.72)+12-i*120,1.0,[.015,-.03,.025,-.02][i],()=>stone(i)))});
  txt('返信',540,290,250,'#ffd978',{st:'#2b2454',lw:56});txt('できない…',540,535,186,'#fffaf0',{st:'#2b2454',lw:46})}
