// 絵本ふうの原っぱ。空・丘・木は1枚絵、芝の草花とラインは地面に置いて投影する
import{rng,PI,lerp,clamp}from'./chara.js';
export const cam={x:0,y:1.25,z:0,a:0,F:1800,hy:560};
export const proj=(x,y,z)=>{const dx=x-cam.x,dz=z-cam.z,c=Math.cos(cam.a),s=Math.sin(cam.a),X=dx*c-dz*s,Z=dx*s+dz*c,k=cam.F/Math.max(.05,Z);return[540+X*k,cam.hy-(y-cam.y)*k,k,Z]};
const BW=3400,BH=1500,HY=1150;let bg;
export function paint(sc){bg=document.createElement('canvas');bg.width=BW*sc;bg.height=BH*sc;const g=bg.getContext('2d');g.scale(sc,sc);const R=rng(11);
  let q=g.createLinearGradient(0,0,0,HY);q.addColorStop(0,'#8fd3f0');q.addColorStop(.6,'#c9ecf5');q.addColorStop(1,'#fff3d6');g.fillStyle=q;g.fillRect(0,0,BW,BH);
  const cloud=(x,y,s)=>{for(const[c,d]of[['#d8ecf6',14],['#ffffff',0]]){g.fillStyle=c;g.beginPath();for(const[a,b,r]of[[-1.5,.1,.5],[-.8,-.3,.72],[.1,-.55,.92],[1,-.2,.7],[1.65,.15,.45]]){g.moveTo(x+a*s,y+b*s+d);g.arc(x+a*s,y+b*s+d,r*s,0,7)}g.rect(x-1.6*s,y,3.3*s,.6*s+d);g.fill()}};
  cloud(420,640,120);cloud(1330,470,150);cloud(2120,690,115);cloud(2850,520,140);cloud(1800,300,70);cloud(900,280,60);
  const hill=(y,a,f,p,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(0,BH);for(let x=0;x<=BW;x+=20)g.lineTo(x,y-a*Math.sin(x*f+p)-a*.4*Math.sin(x*f*2.3+p*2));g.lineTo(BW,BH);g.fill()};
  hill(HY-150,60,.0032,1,'#bfe3cf');hill(HY-80,40,.0047,3,'#a3d6ae');
  const tree=(x,y,s,c,c2)=>{g.lineJoin='round';g.fillStyle='#a87852';g.beginPath();g.roundRect(x-s*.1,y-s*.5,s*.2,s*.55,6);g.fill();const L=[[0,-1.15,.55],[-.38,-.8,.42],[.4,-.78,.44]];g.fillStyle=c2;for(const[a,b,r]of L){g.beginPath();g.arc(x+a*s,y+b*s,r*s,0,7);g.fill()}g.fillStyle=c;for(const[a,b,r]of L){g.beginPath();g.arc(x+a*s-s*.05,y+b*s-s*.07,r*s*.88,0,7);g.fill()}g.fillStyle='#ffffff55';for(let i=0;i<4;i++){g.beginPath();g.ellipse(x-s*.25+R()*s*.4,y-s*(1.4-R()*.6),s*.06,s*.035,-.5,0,7);g.fill()}};
  for(let i=0;i<30;i++){const x=i*118+R()*70,s=85+R()*75;tree(x,HY+4,s,['#83c98d','#9ad58c','#74bd96'][i%3],['#5fa87a','#74b973','#549c80'][i%3])}
  // 木の柵
  g.strokeStyle='#8a5f45';g.lineWidth=4;for(const y of[HY-50,HY-24]){g.fillStyle='#f4dcb8';g.beginPath();g.rect(-5,y,BW+10,11);g.fill();g.stroke()}for(let x=10;x<BW;x+=62){g.beginPath();g.roundRect(x,HY-68,20,76,8);g.fillStyle='#fdeacb';g.fill();g.stroke()}}
const hash=(i,j)=>rng((i*374761+j*668265+99991)|0);
export function draw(g,{goal,net,lines=true}={}){const z=cam.F/1800*1.0,ox=540-cam.a*cam.F-cam.x*26*z;g.save();g.translate(ox,cam.hy);g.scale(z,z);g.drawImage(bg,-BW/2,-HY,BW,BH);g.restore();
  let q=g.createLinearGradient(0,cam.hy,0,1920);q.addColorStop(0,'#a9da83');q.addColorStop(.35,'#9ad277');q.addColorStop(1,'#86c56b');g.fillStyle=q;g.fillRect(0,cam.hy,1080,1920-cam.hy);
  const Yz=z=>cam.hy+cam.y*cam.F/Math.max(.2,z-cam.z);g.fillStyle='#ffffff1c';for(let k=Math.floor(cam.z/1.4)-1;k<cam.z/1.4+13;k++)if(((k%2)+2)%2==0){const a=Yz(k*1.4),b=Yz((k+1)*1.4);g.fillRect(0,b,1080,Math.max(0,a-b))}
  // 白線
  const strip=(P,w)=>{g.fillStyle='#fffdf0';g.beginPath();const L=[],M=[];P.forEach(([x,z],i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],d=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/d*w,nz=(b[0]-a[0])/d*w;L.push(proj(x+nx,0,z+nz));M.unshift(proj(x-nx,0,z-nz))});[...L,...M].forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.fill()};
  if(goal&&lines){const G=goal;strip([[-30,G],[30,G]],.05);strip([[-3.6,G-.05],[-3.6,G-2.6],[3.6,G-2.6],[3.6,G-.05]],.05)}
  // 草と花
  const z0=Math.floor(cam.z+.7),step=.62;for(let j=26;j>=0;j--){for(let i=-13;i<=13;i++){const J=Math.floor((cam.z+.7)/step)+j,I=i+Math.round((cam.x+cam.a*j*step)/step),r=hash(I,J);if(r()>.62)continue;const x=(I+r())*step,zz=(J+r())*step;const[X,Y,k,Z]=proj(x,0,zz);if(Z<.75||X<-80||X>1160)continue;const s=k*.05*(.7+r()*.6),t=r();
    if(t<.72){g.strokeStyle=t<.36?'#6fb35b':'#b9e695';g.lineWidth=Math.max(1.5,s*.2);g.lineCap='round';g.beginPath();for(const d of[-.6,0,.6]){g.moveTo(X+d*s*.4,Y);g.quadraticCurveTo(X+d*s*.5,Y-s*.6,X+d*s*1.1,Y-s*(1.1-Math.abs(d)*.4))}g.stroke()}
    else{g.fillStyle=t<.86?'#fff':'#ffe58a';for(let a=0;a<5;a++){g.beginPath();g.arc(X+Math.cos(a*1.257)*s*.36,Y-s*.4+Math.sin(a*1.257)*s*.3,s*.24,0,7);g.fill()}g.fillStyle=t<.86?'#ffc94a':'#ff9f5a';g.beginPath();g.arc(X,Y-s*.4,s*.2,0,7);g.fill()}}}
  if(goal){const G=goal,w=2.3,h=1.75,D=1.0,nx=net?net[0]:0,ny=net?net[1]:0,am=net?net[2]:0;const bulge=(x,y)=>am*Math.exp(-((x-nx)**2+(y-ny)**2)*1.6);const L=(P,c,lw)=>{g.strokeStyle=c;g.lineWidth=lw;g.beginPath();P.forEach((p,i)=>{const q=proj(...p);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])});g.stroke()};const k=proj(0,0,G)[2];g.lineCap=g.lineJoin='round';
    for(let i=0;i<=16;i++){const x=-w+i*w/8;L([[x,h,G],...[0,1,2,3,4,5,6].map(j=>{const y=h*(1-j/6);return[x,y,G+D*(.35+.65*j/6)+bulge(x,y)]})],'#ffffffcc',k*.014)}for(let j=0;j<=6;j++){const y=h*(1-j/6);L([...Array(17).keys()].map(i=>{const x=-w+i*w/8;return[x,y,G+D*(.35+.65*j/6)+bulge(x,y)]}),'#ffffffcc',k*.014)}
    const post=[[-w,0,G],[-w,h,G],[w,h,G],[w,0,G]];L(post,'#5a382c',k*.13);L(post,'#fff',k*.085)}}
