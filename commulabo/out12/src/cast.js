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
  const P=o.shape=='box'?sup(0,cy,w*.98,ry,7,44):o.shape=='cloud'?Array.from({length:42},(_,i)=>{const t=i/42*Math.PI*2,k=.9+.13*Math.abs(Math.sin(t*3.5+.4));return[w*1.02*k*Math.cos(t),cy+ry*1.06*k*Math.sin(t)]}):sup(0,cy,w,ry,2.5,20);curve(P,true,seed);ink(col,0);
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
  if(o.extra)o.extra(cy,fy,ex);
  // うで
  const sy=cy+22+ry*.12;for(const[d,a]of[[-1,armL],[1,armR]]){if(a==null)continue;const r=a*Math.PI/180;at(d*(w-24),sy,[d,1],0,()=>{c.rotate(r);const p=[[-4,-19],[34,-17],[52,0],[34,17],[-4,19]];curve(p,false,seed+d*4);ink(col,0);curve(p,false,seed+d*4);ink(null,8)})}
  // 頭の上の「…」
  if(dots)for(let i=0;i<3;i++){const wv=dots=='type'?Math.max(0,Math.sin(time*9-i*1.0))*26:dots=='idle'?Math.sin(time*2.6-i*.7)*5:0;
    if(dots=='floor')blob(-w-62-i*40,-13+(i%2)*4,13,13,mix(col2,'#8d87b5',.55),{lw:6,seed:i*9});
    else if(dots=='burst')at((i-1)*56,top-46-(i==1?22:0),1.15,0,()=>blob(0,-wv,14,14,col2,{lw:7,seed:i*9}));
    else blob((i-1)*42,top-36-wv,13,13,o.dotc||col2,{lw:7,seed:i*9})}
  return top}
const mogo=o=>at(o.x,o.y,[(o.s||1.5)*(o.flip?-1:1),o.s||1.5],o.rot||0,()=>body(o));
// カクさん（四角い吹き出し・進行役） / ポワ（もこもこ吹き出し）
const kaku=o=>mogo({col:'#b9d0f2',col2:'#8fb0e0',seed:51,ph:2.1,shape:'box',dots:null,extra:(cy,fy,ex)=>{for(const d of[-1,1]){curve(sup(d*ex+(o.look||[0,0])[0],fy+(o.look||[0,0])[1],34,31,3,14),true,d+60,.8);ink('rgba(255,255,255,.25)',6)}line([[-16+(o.look||[0,0])[0],fy+(o.look||[0,0])[1]-4],[16+(o.look||[0,0])[0],fy+(o.look||[0,0])[1]-4]],6);curve([[-15,cy+66],[15,cy+66],[22,cy+104],[0,cy+118],[-22,cy+104]],true,4,.8);ink('#e8806f',6)},...o});
const powa=o=>mogo({col:'#dccaf3',col2:'#bda3e2',flip:true,seed:71,ph:3.3,shape:'cloud',dots:null,...o});
const pico=o=>mogo({col:MINT,col2:MINT2,flip:true,seed:31,ph:1.3,...o});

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

