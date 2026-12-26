// 関節のない丸い生き物。体はひとつの「おもち」で、つぶれ・伸び・傾き・ねじれ・回転だけで芝居する。
// 顔や首巻きは丸い体の表面に貼ってあり、向き(yaw)を変えると表面をすべって回り込む。
export const PI=Math.PI,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
export const rng=s=>{let a=(s*2654435761)>>>0||1;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
export const ez={lin:x=>x,in:x=>x*x*x,out:x=>1-(1-x)**3,io:x=>x<.5?4*x**3:1-(-2*x+2)**3/2,back:x=>1+2.9*(x-1)**3+1.9*(x-1)**2,el:x=>x>=1?1:1-Math.exp(-5.5*x)*Math.cos(x*15)};
export const io=(t,a,b)=>ez.io(clamp((t-a)/(b-a)));
// キーフレーム：属性ごとに前後の指定を探してつなぐ。3つ目は「そこへ向かう」緩急
export const seq=(K,t)=>{const o={},names=new Set(K.flatMap(k=>Object.keys(k[1])));for(const n of names){let a=null,b=null;for(const k of K){if(!(n in k[1]))continue;if(k[0]<=t)a=k;else{b=k;break}}
  if(!a)o[n]=b[1][n];else if(!b||typeof a[1][n]!='number')o[n]=a[1][n];else o[n]=lerp(a[1][n],b[1][n],ez[b[2]||'io']((t-a[0])/(b[0]-a[0])))}return o};
export const BASE={x:0,y:0,z:3,yaw:0,hy:0,fp:0,sq:1,bend:0,r:0,roll:0,eye:'dot',es:1,gx:0,gy:0,brow:0,bs:0,smile:.5,mo:0,mw:1,al:.55,ar:.55,af:0,fl:0,fr:0,ul:0,ur:0,sweat:0,tear:0,wavy:0,cone:null,alpha:1};
const INK='#5a382c';
export const KIND={
 hero:{sc:1,W:.5,taper:.05,body:'#ffcf97',shade:'#f3ad74',belly:'#fff3dc',ear:'#c9794a',earS:'#a75d38',scarf:'#ff7f50',scarfS:'#dd5c38',cheek:'#ff8f7a',ey:.575,ex:.42,er:.068,tail:.13},
 df:{sc:1.04,W:.5,taper:.3,body:'#bda6dd',shade:'#9a80c2',belly:'#ede3f8',ear:'#6f5a9e',earS:'#5a4786',scarf:'#3f7fd6',scarfS:'#2b5fae',cheek:'#e58fb8',ey:.55,ex:.38,er:.06,tail:.08},
 mate:{sc:.94,W:.49,taper:.0,body:'#bfe9cf',shade:'#8fcbab',belly:'#f4fff2',ear:'#ff9fb4',earS:'#e27a94',scarf:'#ff7f50',scarfS:'#dd5c38',cheek:'#ff9fa8',ey:.575,ex:.43,er:.062,tail:.1},
 coach:{sc:1.42,W:.44,taper:.1,body:'#c99f7c',shade:'#a97d5c',belly:'#f3dfc4',ear:'#a97d5c',earS:'#8d6548',scarf:'#fff',scarfS:'#cfd6e6',cheek:'#e98a6a',ey:.63,ex:.34,er:.042,tail:.07}};
// 体の輪郭：下が平たいおもち形。v=0が底、1が頂点
const VC=.44,halfW=(K,v)=>{v=clamp(v,0,1);const s=v>VC?((v-VC)/(1-VC))**1.08:((VC-v)/VC)**1.5;return K.W*Math.sqrt(Math.max(0,1-s*s))**.86*(1-K.taper*(v-.3))};
export function drawChar(g,kind,p,X,Y,S0,lag,seed){
  const K=KIND[kind],S=S0*K.sc,R=rng(seed+kind.length*31),H=p.sq,Wd=1/Math.pow(p.sq,.75),lw=.021+2.2/S;
  const LEG=.075,fy=p.yaw+p.hy,sin=Math.sin,cos=Math.cos,abs=Math.abs;const lx=clamp(lag.x,-.45,.45),ly=clamp(lag.y,-.4,.4);
  // 局所座標（yは下向き、足元が0）。体は LEG だけ持ち上がる
  const P=(u,v)=>[u*Wd+p.bend*v*v*H,-(LEG+v*H)];
  const surf=(az,v)=>{const w=halfW(K,v);return[...P(sin(az)*w,v),cos(az)]};
  g.save();g.translate(X,Y-p.y*S0);g.scale(S,S);g.lineJoin=g.lineCap='round';g.globalAlpha=p.alpha;
  const cy=-(LEG+.46*H);if(p.roll){g.translate(0,cy);g.rotate(p.roll);g.translate(0,-cy)}
  const smooth=pts=>{g.beginPath();const n=pts.length;for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],m=[(a[0]+b[0])/2,(a[1]+b[1])/2];i?g.quadraticCurveTo(a[0],a[1],m[0],m[1]):g.moveTo(m[0],m[1])}const a=pts[0],b=pts[1];g.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);g.closePath()};
  const ink=(w=lw)=>{g.strokeStyle=INK;g.lineWidth=w;g.stroke()},fill=c=>{g.fillStyle=c;g.fill()};
  const tube=(pts,w0,w1,c)=>{ // 先に向かって太さが変わる、しなる形（耳・首巻きの端）
    const L=[],Q=[];for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,k=i/(pts.length-1),w=(w0+(w1-w0)*sin(k*PI*.62))*(k>.97?.55:1);const nx=-(b[1]-a[1])/d*w,ny=(b[0]-a[0])/d*w;L.push([pts[i][0]+nx,pts[i][1]+ny]);Q.unshift([pts[i][0]-nx,pts[i][1]-ny])}smooth([...L,...Q]);fill(c);ink()};
  const caps=(a,b,w,c)=>{g.beginPath();g.moveTo(...a);g.lineTo(...b);ink(w+lw*2);g.strokeStyle=c;g.lineWidth=w;g.stroke()};
  // ---- 足（短い棒）----
  const leg=(sd,f,u)=>{const az=p.yaw+sd*.95,x0=sin(az)*.25*Wd,yy=-.02+cos(az)*.012;const tx=x0+sin(p.yaw)*f,ty=yy+cos(p.yaw)*f*.35-u-.035;return()=>caps([x0*.95,-LEG-.07],[tx,ty],.125,K.ear)};
  const legs=[[1,p.fl,p.ul],[-1,p.fr,p.ur]],front=[],behind=[];
  for(const[s,f,u]of legs)(f*cos(p.yaw)>.12?front:behind).push(leg(s,f,u));
  g.save();if(!p.roll){}behind.forEach(f=>f());g.restore();
  // 体の傾きは足元を軸にする
  g.save();g.rotate(p.r);
  const parts=[];
  // ---- 耳・角など ----
  for(const sd of[1,-1]){const az=fy+sd*1.52,c=cos(az),s=sin(az);
    if(kind=='hero'){const o=[-.02,.1,.2,.27,.29,.27,.22],h=[-.03,.07,.05,-.05,-.18,-.31,-.42].map((a,i)=>lerp([.0,-.05,-.11,-.18,-.25,-.32,-.39][i],a,Math.min(1,abs(s)*1.15)));const root=P(s*.2,.93);
      const pts=o.map((q,i)=>{const k=(i/6)**1.4;return[root[0]+s*q*Wd+lx*k*1.15-cos(fy)*0-sin(fy)*.1*k,root[1]-h[i]*lerp(1,H,.5)-Math.max(-.12,ly)*k*1.3]});parts.push([c+.12,()=>tube(pts,.05,.1,c<-.3?K.earS:K.ear)])}
    if(kind=='df'&&sd>0)for(const[i,az2,v,l]of[[0,fy,.95,.15],[1,fy+PI/2,.99,.2],[2,fy+PI,.93,.17]]){const e=i==1?0:sin(az2)*.24,b=P(e,v),t=[b[0]+e*.35+lx*.45-sin(fy)*.07,b[1]-l-ly*.3];parts.push([i==0?(cos(fy)>0?.02:-.3):i==2?(cos(fy)<0?.02:-.3):-.1,()=>{smooth([[b[0]-.1,b[1]+.09],[b[0]-.1,b[1]+.0],[t[0]-.025,t[1]+.01],[t[0]+.025,t[1]],[b[0]+.1,b[1]+.0],[b[0]+.1,b[1]+.09]]);fill(K.ear);ink()}])}
    if(kind=='mate'){const b=P(s*.1,.98),pts=[0,1,2,3].map(i=>[b[0]+s*.045*i+lx*.7*(i/3)**1.3,b[1]-.055*i-ly*.4*i/3]);parts.push([c>0?.3:-.3,()=>{g.beginPath();g.moveTo(...pts[0]);g.quadraticCurveTo(...pts[1],...pts[3]);ink(lw*1.5);g.beginPath();g.arc(pts[3][0],pts[3][1]-.04,.062,0,7);fill(K.ear);ink()}])}
    if(kind=='coach'){const b=P(s*.36,.83);parts.push([-.2,()=>{g.beginPath();g.ellipse(b[0]+s*.03,b[1],.075,.085,0,0,7);fill(K.ear);ink()}])}}
  if(kind=='hero'){const b=P(0,1);parts.push([-.05,()=>{for(const[a,l]of[[-.5,.1],[0,.15],[.5,.1]]){g.beginPath();g.moveTo(b[0]+a*.05,b[1]+.02);g.quadraticCurveTo(b[0]+a*.1,b[1]-l*.6,b[0]+a*.2+lx*.5+.03,b[1]-l-ly*.2);ink(lw*2.6);g.strokeStyle=K.ear;g.lineWidth=lw*1.1;g.stroke()}}])}
  // しっぽ
  {const[x,y]=surf(p.yaw+PI,.2),c=-cos(p.yaw),r=K.tail;const xx=x-sin(p.yaw)*r*.5+lx*.25;parts.push([c,()=>{const n=9;const q=[];for(let i=0;i<n*2;i++){const a=i/n/2*2*PI;q.push([xx+cos(a)*r*(i%2?1.06:.92),y+sin(a)*r*(i%2?1.06:.92)-ly*.1])}smooth(q);fill(kind=='hero'?K.belly:K.ear);ink()}])}
  // 首巻きの端
  if(kind!='coach'){const az=p.yaw+2.35,[x,y]=surf(az,.37),c=cos(az),s=sin(az);for(const j of[0,1]){const pts=[0,1,2,3].map(i=>[x+s*.06*i+lx*1.1*(i/3)**1.2+(j?.03:-.02)*i,y+(.035+j*.02)*i-ly*.8*i/3+.02*sin(i*1.8+seed%3*.4)]);parts.push([c>-.1?c+1:c,()=>tube(pts,.035,.06,j?K.scarf:K.scarfS)])}}
  // 手（短い棒）
  for(const[sd,a]of[[1,p.al],[-1,p.ar]]){const az=p.yaw+sd*1.5,[x,y]=surf(az,.36),s=sin(az),c=cos(az),f=p.af;const L=.15;const e=[x+s*sin(a)*L+sin(p.yaw)*f+lx*.15,y+cos(a)*L-f*0-ly*.1];const xi=x-s*.05;parts.push([c>-.25?1.2:-.6,()=>caps([xi,y],e,.1,K.body)])}
  parts.sort((a,b)=>a[0]-b[0]);parts.filter(q=>q[0]<0).forEach(q=>q[1]());
  // ---- 体 ----
  const outline=[];{const n=26;for(let i=0;i<n;i++){const a=i/n*2*PI,sv=sin(a),v=sv>0?VC+(1-VC)*Math.pow(sv,.96):VC-VC*Math.pow(-sv,.72);const w=halfW(K,v)*Math.sign(cos(a))*(Math.abs(cos(a))<1e-6?0:1);const q=P(w,v);outline.push([q[0]+(R()-.5)*.009,q[1]+(R()-.5)*.009])}}
  const bodyPath=()=>smooth(outline);
  bodyPath();fill(K.shade);g.save();bodyPath();g.clip();g.save();g.translate(-.055,-.05);bodyPath();fill(K.body);g.restore();
  // おなか・背中の模様
  const patch=(az,v,rx,ry,c)=>{const cc=cos(az);if(cc<.02)return;const[x,y]=surf(az,v);g.beginPath();g.ellipse(x,y,rx*cc*Wd,ry*H,0,0,7);fill(c)};
  patch(p.yaw,.13,.3,.2,K.belly);patch(fy,K.ey-.13,kind=='coach'?.27:.2,.12,K.belly);
  if(kind=='df')for(const k of[0,1,2])patch(p.yaw+PI,.72-k*.17,.17,.032,K.ear);if(kind=='hero')patch(p.yaw+PI,.62,.17,.12,K.ear);if(kind=='mate')for(const k of[-.5,.5])patch(p.yaw+PI+k,.68,.07,.07,K.ear);
  // 首巻き（コーチは笛のひも）
  {const v=.355,w=kind=='coach'?.012:.052,A=[],B=[];for(let i=0;i<=10;i++){const a=-PI/2+PI*i/10,d=.05*cos(a);const[x,y]=surf(a,v);A.push([x*1.03,y+d-w*H]);B.unshift([x*1.03,y+d+w*H])}g.beginPath();[...A,...B].forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));g.closePath();fill(kind=='coach'?'#e8553f':K.scarf);if(kind!='coach')ink(lw*.8);else ink(lw*.35)}
  if(kind=='coach'&&cos(p.yaw)>.1){const[x,y]=surf(p.yaw,.27);g.beginPath();g.arc(x,y+.01,.045,0,7);fill('#ffd24a');ink(lw*.7);g.beginPath();g.rect(x-.06*cos(p.yaw),y-.035,.07,.032);fill('#ffd24a');ink(lw*.6)}
  g.restore();bodyPath();ink(lw*1.1);
  // ---- 顔（体の表面をすべる）----
  const at=(da,v,f,m=.13)=>{const az=fy+da,c=cos(az);if(c<m)return;const[x,y]=surf(az,clamp(v+p.fp*.13*c,.02,.95));g.save();g.translate(x,y);g.scale(Math.min(1,c*1.12)*lerp(1,Wd,.6),lerp(1,H,.6));f();g.restore()};
  const ex=K.ex,ey=K.ey,er=K.er*p.es,lk=p.gx*.2;
  for(const s of[1,-1])at(s*(ex+.36),ey-.115,()=>{g.beginPath();g.ellipse(0,0,.058,.036,0,0,7);g.globalAlpha=.75*p.alpha;fill(K.cheek);g.globalAlpha=p.alpha;});
  let eye=p.eye;
  for(const s of[1,-1])at(s*ex+lk,ey+p.gy*.045,()=>{g.lineWidth=lw*1.15;g.strokeStyle='#3f2620';const e=er;
    if(eye=='happy'){g.beginPath();g.arc(0,e*.5,e*1.15,PI*1.08,PI*1.92);g.stroke()}
    else if(eye=='closed'){g.beginPath();g.arc(0,-e*.4,e*1.05,PI*.12,PI*.88);g.stroke()}
    else if(eye=='squeeze'){g.beginPath();g.moveTo(s*e*1.1,-e*.95);g.lineTo(-s*e*.75,0);g.lineTo(s*e*1.1,e*.95);g.stroke()}
    else if(eye=='shock'){g.beginPath();g.ellipse(0,0,e*1.45,e*1.65,0,0,7);fill('#fff');g.stroke();g.beginPath();g.arc(p.gx*e*.6,-p.gy*e*.5,e*.36,0,7);fill('#3f2620')}
    else if(eye=='dizzy'){g.beginPath();for(let i=0;i<=26;i++){const a=i*.52+seed%3*2.1,r=e*1.5*i/26;g.lineTo(cos(a)*r,sin(a)*r)}g.lineWidth=lw*.8;g.stroke()}
    else{const h=eye=='half'?.62:1.32;g.save();if(eye=='half'){g.beginPath();g.rect(-.2,-e*.35,.4,.4);g.clip()}g.beginPath();g.ellipse(0,0,e,e*1.32,0,0,7);fill('#3f2620');g.beginPath();g.ellipse(-e*.28+p.gx*e*.25,-e*.52-p.gy*e*.2,e*.37,e*.42,0,0,7);fill('#fff');g.beginPath();g.arc(e*.3,e*.55,e*.19,0,7);fill('#fff');g.restore();if(eye=='half'){g.beginPath();g.moveTo(-e*1.25,-e*.35);g.lineTo(e*1.25,-e*.35);g.stroke()}}
    if(p.tear){g.beginPath();g.ellipse(s*e*.7,e*1.4+p.tear*.05,.02,.028,0,0,7);fill('#9fdcff');g.lineWidth=lw*.5;g.stroke()}});
  // まゆ
  for(const s of[1,-1])at(s*ex+lk*.6,ey+.115+p.brow*.04,()=>{g.beginPath();const a=-p.bs*.026;g.moveTo(s*.045,-a);g.quadraticCurveTo(0,-.014,-s*.04,a);g.strokeStyle=kind=='coach'?'#fff6e6':'#7a4a35';if(kind=='coach'){ink(lw*3);g.strokeStyle='#fff6e6';g.lineWidth=lw*1.7;g.stroke()}else{g.lineWidth=lw*1.05;g.stroke()}},.3);
  // 口
  at(lk*.35,ey-.12,()=>{g.strokeStyle='#3f2620';g.lineWidth=lw;const m=p.mo,w=.055*p.mw;
    if(kind=='coach'){g.beginPath();const h=.02+m*.09;g.ellipse(0,.03+h*.4,w*.85,h,0,0,7);if(m>.06){fill('#8d3a34');g.stroke()}
      const b=m*.012;smooth([[0,-.035-b],[.07,-.045-b],[.135,.0],[.16,.045],[.1,.04],[.05,.035],[0,.012],[-.05,.035],[-.1,.04],[-.16,.045],[-.135,.0],[-.07,-.045-b]]);fill('#fff6e6');ink(lw*.8);g.beginPath();g.ellipse(0,-.045,.03,.02,0,0,7);fill('#5a382c');return}
    if(p.wavy){g.beginPath();for(let i=0;i<=16;i++){const k=i/16;g.lineTo((k-.5)*.15,sin(k*PI*5+seed%2)*.012)}g.stroke();if(m<.1)return}
    if(m<.07){g.beginPath();if(p.smile>.25){const a=.034;g.moveTo(-a*1.9,-.008);g.quadraticCurveTo(-a,.034*p.smile+.012,0,-.004);g.quadraticCurveTo(a,.034*p.smile+.012,a*1.9,-.008)}else{g.moveTo(-.045,.012-p.smile*-.02);g.quadraticCurveTo(0,-.02+p.smile*.03,.045,.012-p.smile*-.02)}g.stroke();if(kind=='df'){g.beginPath();g.moveTo(.028,.008);g.lineTo(.04,.036);g.lineTo(.052,.004);g.closePath();fill('#fff');g.lineWidth=lw*.6;g.stroke()}return}
    const h=.03+m*.12,sm=clamp(p.smile,-1,1.4);g.beginPath();if(sm>0){g.moveTo(-w*1.15,-.012);g.quadraticCurveTo(0,.012,w*1.15,-.012);g.bezierCurveTo(w*1.1,h*1.1,-w*1.1,h*1.1,-w*1.15,-.012)}else g.ellipse(0,h*.35,w*.72,h*.6,0,0,7);g.closePath();fill('#a8423c');g.stroke();g.save();g.clip();g.beginPath();g.ellipse(0,h*.85,w*.7,h*.42,0,0,7);fill('#ff9a90');g.restore()});
  if(p.sweat>0)at(-ex-.35,ey+.12,()=>{const d=p.sweat*.04;g.beginPath();g.moveTo(0,-.05+d);g.quadraticCurveTo(.045,.02+d,0,.03+d);g.quadraticCurveTo(-.045,.02+d,0,-.05+d);fill('#a9e2ff');ink(lw*.6)});
  // 帽子
  if(kind=='coach'){const q=[],w8=halfW(K,.8)*1.05;for(let i=0;i<=16;i++){const a=PI*i/16;q.push(P(w8*Math.sign(cos(a))*Math.pow(abs(cos(a)),.8),.8+.27*Math.pow(sin(a),.8)))}const e=[];for(let i=1;i<9;i++){const a=PI/2-PI*i/9;const w=halfW(K,.8)*1.05;const z=P(-sin(a)*w,.8);e.push([z[0],z[1]+.035*cos(a)])}
    const brim=()=>{const c=cos(fy),[x,y]=P(sin(fy)*K.W*.98,.8);g.beginPath();g.ellipse(x,y+.03*c+.012,.23*(.62+.38*Math.abs(c)),.042+.018*Math.max(0,c),sin(fy)*.12,0,7);fill('#c43d38');ink()};
    if(cos(fy)<0)brim();g.beginPath();[...q].forEach((z,i)=>i?g.lineTo(...z):g.moveTo(...z));[...e].forEach(z=>g.lineTo(...z));g.closePath();fill('#ef5b4c');ink();{const t=P(0,1.07);g.beginPath();g.arc(t[0],t[1]-.01,.03,0,7);fill('#c43d38');ink(lw*.7)}if(cos(fy)>=0)brim();
    if(p.cone){const b=P(0,.98),c=p.cone=='R'?['#ff5247','#d13a38']:['#3d8dff','#2a68cc'];const tx=b[0]+lx*.5,h=.46;g.beginPath();g.ellipse(b[0],b[1],.25,.055,0,0,7);fill(c[1]);ink();g.beginPath();g.moveTo(b[0]-.165,b[1]-.01);g.quadraticCurveTo(b[0],b[1]+.05,b[0]+.165,b[1]-.01);g.lineTo(tx+.04,b[1]-h);g.quadraticCurveTo(tx,b[1]-h-.03,tx-.04,b[1]-h);g.closePath();fill(c[0]);ink();const m=(k)=>[lerp(b[0],tx,k),b[1]-h*k,lerp(.165,.04,k)];const a=m(.38),d=m(.6);g.beginPath();g.moveTo(a[0]-a[2],a[1]);g.quadraticCurveTo(a[0],a[1]+.04,a[0]+a[2],a[1]);g.lineTo(d[0]+d[2],d[1]);g.quadraticCurveTo(d[0],d[1]+.03,d[0]-d[2],d[1]);g.closePath();fill('#fff');ink(lw*.6)}}
  parts.filter(q=>q[0]>=0).forEach(q=>q[1]());
  g.restore();front.forEach(f=>f());g.restore()}
// 揺れもの（耳・首巻き・しっぽ）の遅れ：過去0.6秒の動きから、ばねのように行き過ぎて戻る量を出す
export const lagOf=(f,t)=>{const dt=1/30;let x=0,y=0,q=f(Math.max(0,t));const X=p=>p.x+p.r*.7+p.bend*.6+Math.sin(p.yaw+p.hy)*.32,Y=p=>p.y+p.sq*.7;let a=X(q),b=Y(q);for(let k=0;k<18;k++){const u=t-(k+1)*dt;if(u<0)break;const p=f(u),a1=X(p),b1=Y(p),w=Math.exp(-k*dt*5.5)*Math.cos(k*dt*17);x-=clamp(a-a1,-.3,.3)*w;y-=clamp(b-b1,-.3,.3)*w;a=a1;b=b1}return{x:x*.85,y:y*.75}};
// ボール：12個の五角形を回して投影
const F=1.618,ICO=[];for(const a of[-1,1])for(const b of[-F,F])ICO.push([0,a,b],[a,b,0],[b,0,a]);const N=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)};
const crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];const rot=(v,k,a)=>{const c=Math.cos(a),s=Math.sin(a),d=v[0]*k[0]+v[1]*k[1]+v[2]*k[2],x=crs(k,v);return v.map((q,i)=>q*c+x[i]*s+k[i]*d*(1-c))};
const PENT=ICO.map(v=>{const n=N(v);let near=ICO.map(N).filter(m=>{const d=m[0]*n[0]+m[1]*n[1]+m[2]*n[2];return d>.4&&d<.6});const u=N(near[0].map((x,i)=>x-n[i]*.447)),w=crs(n,u);const ring=(r,o)=>[0,1,2,3,4].map(i=>{const a=i*2*PI/5+o;return n.map((x,j)=>x*Math.cos(r)+(u[j]*Math.cos(a)+w[j]*Math.sin(a))*Math.sin(r))});return{n,p:ring(.36,PI/5),q:ring(.64,PI/5)}});
export function drawBall(g,X,Y,r,b){const ax=N([Math.cos(b.dir||0)||1e-6,0,Math.sin(b.dir||0)]),tilt=N([1,.2,.3]);const T=v=>rot(rot(v,tilt,.5),ax,b.rot||0);g.save();g.translate(X,Y);if(b.st&&b.st!=1){g.rotate(b.sa||0);g.scale(b.st,1/b.st);g.rotate(-(b.sa||0))}g.lineJoin='round';const lw=r*.13+1.6;
  g.beginPath();g.arc(0,0,r,0,7);g.fillStyle='#d9dbe6';g.fill();g.save();g.clip();g.beginPath();g.arc(-r*.16,-r*.18,r,0,7);g.fillStyle='#fff';g.fill();
  for(const q of PENT){const c=T(q.n);if(c[2]<-.25)continue;const p=q.p.map(T),o=q.q.map(T);g.beginPath();p.forEach((v,i)=>i?g.lineTo(v[0]*r,-v[1]*r):g.moveTo(v[0]*r,-v[1]*r));g.closePath();g.fillStyle='#4a3a4a';g.fill();g.beginPath();p.forEach((v,i)=>{if(v[2]<0)return;g.moveTo(v[0]*r,-v[1]*r);g.lineTo(o[i][0]*r,-o[i][1]*r)});g.strokeStyle='#4a3a4a';g.lineWidth=r*.06;g.stroke()}
  g.restore();g.beginPath();g.arc(0,0,r,0,7);g.strokeStyle=INK;g.lineWidth=lw;g.stroke();g.restore()}
