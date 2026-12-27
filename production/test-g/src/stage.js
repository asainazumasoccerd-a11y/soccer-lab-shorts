// 背景美術：手描き風の空・雲・木立・校舎、塗りムラのある芝、ゴール
import * as T from 'three';import{VIS,SEE,seeBasic,rng,LIGHT,MOOD,RIM,V,toon,addPart,ell,weld,warp,merge}from'./engine.js';
export function backdrop(scene){const W=8192,H=2048,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),r=rng(11);const hz=H*.93;
  const sky=g.createLinearGradient(0,0,0,hz);sky.addColorStop(0,'#5f9ad2');sky.addColorStop(.5,'#8dbde2');sky.addColorStop(.85,'#c4e0ee');sky.addColorStop(1,'#eef4ee');g.fillStyle=sky;g.fillRect(0,0,W,H);
  g.globalAlpha=.10;for(let i=0;i<500;i++){g.strokeStyle=r()<.5?'#fff':'#2a86d8';g.lineWidth=20+r()*50;g.beginPath();const x=r()*W,y=r()*hz*.8;g.moveTo(x,y);g.quadraticCurveTo(x+150,y-15,x+350+r()*300,y+r()*20);g.stroke()}g.globalAlpha=1;
  // 入道雲：影→中間→光の3層
  const cloud=(cx,by,w,h,seed)=>{const q=rng(seed),B=[];for(let i=0;i<120;i++){const u=(q()*2-1)*.95,k=1-Math.abs(u);const hh=h*(.12+.88*Math.pow(k,.62)*(.72+.28*Math.sin(u*9+seed*2)))*(.8+.2*Math.sin(u*14));const f=Math.pow(q(),.8);B.push([cx+u*w,by-f*hh,(.075+.075*q())*h*(1.25-f*.55)])}
    for(const[f,dx,dy,s]of[['#a9c6e0',0,0,1.06],['#d8e6f0',8,-10,.95],['#ffffff',26,-26,.76]]){g.fillStyle=f;for(const[x,y,rr]of B){g.beginPath();g.arc(x+dx*rr/110,y+dy*rr/110,rr*s,0,7);g.fill()}if(f=='#ffffff'){g.beginPath();g.ellipse(cx,by-h*.10,w*.86,h*.17,0,0,7);g.fill()}}
    const m=g.createLinearGradient(0,by-h*.25,0,by+h*.2);m.addColorStop(0,'rgba(190,230,246,0)');m.addColorStop(1,'rgba(190,230,246,1)');g.fillStyle=m;g.fillRect(cx-w*1.3,by-h*.25,w*2.6,h*.45)};
  cloud(1500,hz-250,620,820,1);cloud(3750,hz-220,820,900,2);cloud(6500,hz-240,900,1050,3);cloud(5150,hz-260,420,420,4);cloud(2650,hz-230,380,360,5);
  for(let i=0;i<9;i++){const x=r()*W,y=200+r()*600;g.fillStyle='rgba(255,255,255,.75)';for(let k=0;k<9;k++){g.beginPath();g.ellipse(x+k*36-140,y+r()*14,60+r()*40,13+r()*10,0,0,7);g.fill()}}
  // 遠い山
  g.fillStyle='#4a9ad0';g.beginPath();g.moveTo(0,hz);for(let x=0;x<=W;x+=40)g.lineTo(x,hz-190-70*Math.sin(x/W*Math.PI*6)-40*Math.sin(x/W*Math.PI*14+1));g.lineTo(W,hz);g.fill();
  // 校舎
  const bld=(x,w,h)=>{g.fillStyle='#ffe6bc';g.fillRect(x,hz-h,w,h);g.fillStyle='#c08f90';g.fillRect(x,hz-h,w*.12,h);g.fillStyle='#fff6e6';g.fillRect(x-10,hz-h-16,w+20,22);for(let i=0;i<3;i++)for(let j=0;j<Math.floor((w-120)/86);j++){g.fillStyle='#2f78b8';g.fillRect(x+w*.12+40+j*86,hz-h+40+i*88,60,50);g.fillStyle='#a9d8ea';g.beginPath();g.moveTo(x+w*.12+40+j*86,hz-h+40+i*88);g.lineTo(x+w*.12+75+j*86,hz-h+40+i*88);g.lineTo(x+w*.12+45+j*86,hz-h+90+i*88);g.lineTo(x+w*.12+40+j*86,hz-h+90+i*88);g.fill()}};
  bld(560,980,320);bld(5450,820,300);
  // 木立：筆あとを重ねる
  const tree=(x,y,R,q)=>{const pal=[['#0d4a44',1.04,0,0],['#1c7a3c',.9,-.08,-.08],['#5f9f4e',.62,.16,-.22],['#9cc864',.34,.3,-.36]];for(const[f,s,dx,dy]of pal){g.fillStyle=f;for(let i=0;i<26;i++){const a=q()*7,d=Math.sqrt(q())*R*s*.8;g.beginPath();g.ellipse(x+dx*R+Math.cos(a)*d,y+dy*R+Math.sin(a)*d*.85,R*(.12+.14*q()),R*(.09+.1*q()),a,0,7);g.fill()}}};
  for(let x=-50;x<W+100;x+=95+r()*110){if((x>650&&x<1450)||(x>5500&&x<6200)){tree(x,hz-40,55+r()*25,r);continue}tree(x,hz-85-r()*60,95+r()*75,r)}
  // フェンス
  g.strokeStyle='rgba(240,250,245,.6)';g.lineWidth=3;for(let x=0;x<W;x+=16){g.beginPath();g.moveTo(x,hz-120);g.lineTo(x+60,hz);g.moveTo(x+60,hz-120);g.lineTo(x,hz);g.globalAlpha=.32;g.stroke()}g.globalAlpha=1;g.fillStyle='#e8f3ee';for(let x=0;x<W;x+=256)g.fillRect(x,hz-150,9,150);g.fillRect(0,hz-124,W,7);
  g.fillStyle='#5fd03a';g.fillRect(0,hz,W,H-hz);
  {const k=document.createElement('canvas');k.width=W;k.height=H;const x=k.getContext('2d');x.filter='saturate(.62)';x.drawImage(c,0,0);g.clearRect(0,0,W,H);g.drawImage(k,0,0)}const top=g.getImageData(9,2,1,1).data;const t=new T.CanvasTexture(c);t.anisotropy=4;t.wrapS=T.RepeatWrapping;const R=48,Hh=Math.PI*R*H/W;const cy=new T.Mesh(new T.CylinderGeometry(R,R,Hh,96,1,true),seeBasic(new T.MeshBasicMaterial({map:t,side:T.BackSide})));t.repeat.set(2,1);t.offset.x=.13;cy.position.y=Hh*(.5-.075);cy.renderOrder=-2;scene.add(cy);cy.bg=scene.background=new T.Color(top[0]/255,top[1]/255,top[2]/255);return cy;}
export function ground(scene){
  const m=new T.ShaderMaterial({uniforms:{...VIS,mt:{value:new T.Vector2(99,99)},vis:{value:0},wave:{value:-1},wc:{value:new T.Vector2()},la:{value:new T.Vector2(.2,-.5)},lb:{value:new T.Vector2(1.3,-9)},lw:{value:0},en:{value:new T.Vector2(-1.3,-4)},tm:{value:0}},vertexShader:`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader:`varying vec3 w;uniform float vis,wave,lw,tm;uniform vec2 wc,la,lb,en,mt;${SEE}
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
  void main(){vec2 p=w.xz;float ds=length(cameraPosition-w);float st=step(.5,fract(p.y/6.));vec3 c=mix(vec3(.20,.66,.20),vec3(.36,.80,.22),smoothstep(.48,.52,abs(fract(p.y/6.)-.5)*2.));
   float a=n(p*vec2(1.6,5.)+n(p*2.)*2.);c=mix(c,vec3(.12,.52,.22),smoothstep(.60,.64,a)*.6);float b=n(p*vec2(2.4,8.)+31.);c=mix(c,vec3(.60,.95,.26),smoothstep(.68,.71,b)*.65);
   float fine=n(p*vec2(16.,42.));c=mix(c,vec3(.08,.46,.20),smoothstep(.72,.78,fine)*.45*(1.-smoothstep(5.,11.,ds)));
   float bare=n(p*.7+7.)+.25*n(p*5.);c=mix(c,vec3(.88,.74,.34),smoothstep(.93,.96,bare)*.55);
   float wob=(n(p*9.)-.5)*.018;float L=.07,d=1e3;
   d=min(d,seg(p,vec2(-10.,-15.),vec2(10.,-15.)));d=min(d,seg(p,vec2(-10.,-15.),vec2(-10.,15.)));d=min(d,seg(p,vec2(10.,-15.),vec2(10.,15.)));
   d=min(d,abs(length(p-vec2(0.,4.))-3.));d=min(d,seg(p,vec2(-10.,4.),vec2(10.,4.)));
   d=min(d,seg(p,vec2(-5.,-15.),vec2(-5.,-9.5)));d=min(d,seg(p,vec2(5.,-15.),vec2(5.,-9.5)));d=min(d,seg(p,vec2(-5.,-9.5),vec2(5.,-9.5)));
   float e=max(.006,ds*.0012);float k=1.-smoothstep(L+wob-e,L+wob+e,d);k*=.93-.3*step(.76,n(p*13.));c=mix(c,vec3(.98,1.,.96),k);
   c=mix(c,vec3(.46,.88,.34),smoothstep(16.,46.,ds)*.6);
   vec3 base=mix(vec3(.33,.60,.27),vec3(.40,.66,.30),smoothstep(.48,.52,abs(fract(p.y/6.)-.5)*2.));c=mix(c,base,.55*(1.-k));c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.66);
   if(vis>.001){vec2 d1=normalize(lb-la);float dl=seg(p,la,la+(lb-la)*lw),wd=.75;float inL=(1.-smoothstep(wd-.02,wd+.02,dl))*step(.01,lw);
     float ch=smoothstep(.60,.63,fract(dot(p-la,d1)*.55+abs(dot(p-la,vec2(-d1.y,d1.x)))*.5));
     c=mix(c,vec3(.93,.86,.60),inL*(.52+.16*ch)*vis);c=mix(c,vec3(.98,.95,.82),(1.-smoothstep(.025,.05,abs(dl-wd)))*step(.01,lw)*vis);
     float re=length(p-en);c=mix(c,vec3(.74,.36,.30),(1.-smoothstep(.70,.72,re))*.55*vis);c=mix(c,vec3(.80,.38,.32),(1.-smoothstep(.03,.05,abs(re-.75)))*vis);
     float rm=length(p-mt);c=mix(c,vec3(.78,.90,.70),(1.-smoothstep(.70,.72,rm))*.42*vis);c=mix(c,vec3(.95,.99,.88),(1.-smoothstep(.03,.05,abs(rm-.75)))*vis);}
   gl_FragColor=vec4(see(c,w),1.);}`});
  const g=new T.Mesh(new T.PlaneGeometry(110,110),m);g.rotation.x=-Math.PI/2;scene.add(g);m.mesh=g;
  // 草の房（近くだけ）
  const r=rng(5),P=[],I=[];const N=2600;for(let i=0;i<N;i++){const x=(r()-.5)*20,z=(r()-.5)*28-1,k=3;for(let j=0;j<k;j++){const o=P.length/3,dx=(r()-.5)*.05,h=.035+r()*.04,l=(r()-.5)*.05;P.push(x+dx-.007,0,z,x+dx+.007,0,z,x+dx+l,h,z+(r()-.5)*.02);I.push(o,o+1,o+2)}}
  const gg=new T.BufferGeometry();gg.setAttribute('position',new T.Float32BufferAttribute(P,3));gg.setIndex(I);m.grass=new T.Mesh(gg,seeBasic(new T.MeshBasicMaterial({color:new T.Color(.27,.47,.24),side:T.DoubleSide})));scene.add(m.grass);return m}
export function goal(scene,z=-15,w=3,h=2){const G=new T.Group();G.position.set(0,0,z);scene.add(G);const cyl=(a,b,r=.05)=>{const d=V().subVectors(b,a),g=new T.CylinderGeometry(r,r,d.length(),10,1);const m=weld(g);m.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize()));const c=a.clone().add(b).multiplyScalar(.5);m.translate(c.x,c.y,c.z);addPart(G,m,toon('#ffffff','#b4c4dc'),'#3a3a55')};
  const w2=w/2;cyl(V(-w2,0,0),V(-w2,h,0));cyl(V(w2,0,0),V(w2,h,0));cyl(V(-w2,h,0),V(w2,h,0));cyl(V(-w2,0,-1),V(w2,0,-1),.03);for(const s of[-1,1])cyl(V(s*w2,0,0),V(s*w2,0,-1),.03);
  const u={G,hit:{value:V(0,1,0)},amt:{value:0}};const nm=()=>new T.ShaderMaterial({uniforms:{...VIS,hit:u.hit,amt:u.amt},side:T.DoubleSide,transparent:true,depthWrite:false,vertexShader:`uniform vec3 hit;uniform float amt;varying vec2 q;varying vec3 wS;void main(){wS=(modelMatrix*vec4(position,1.)).xyz;q=uv;vec3 p=position;float d=distance(p.xy,hit.xy);p.z-=amt*exp(-d*d*2.2)*step(-9.,p.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 q;varying vec3 wS;${SEE} void main(){vec2 f=abs(fract(q)-.5);float e=fwidth(q.x)+fwidth(q.y);float k=smoothstep(.44-e,.47,max(f.x,f.y));gl_FragColor=vec4(see(vec3(1.),wS),.10+k*.8);}`});
  const sheet=(f,nu,nv,su,sv)=>{const g=new T.PlaneGeometry(1,1,24,16),p=g.attributes.position,t=g.attributes.uv;for(let i=0;i<p.count;i++){const U=t.getX(i),W=t.getY(i),v=f(U,W);p.setXYZ(i,v.x,v.y,v.z);t.setXY(i,U*nu,W*nv)}const m=new T.Mesh(g,nm());m.frustumCulled=false;m.renderOrder=3;G.add(m)};
  sheet((a,b)=>V((a-.5)*w,b*h,-1+.75*Math.pow(b,2.2)),18,12);sheet((a,b)=>V((a-.5)*w,h,-.25*b),18,2);for(const s of[-1,1])sheet((a,b)=>V(s*w2,b*h,-a*(1-.75*Math.pow(b,2.2))),6,12);
  return u}
export function cone(scene,c,s){const g=weld(new T.CylinderGeometry(.02,.13,.34,16,1));g.translate(0,.17,0);const b=weld(new T.BoxGeometry(.32,.03,.32,1,1,1));const G=new T.Group();addPart(G,g,toon(c,s),'#4a2030');addPart(G,merge([warp(ell(.17,.02,.17,10),v=>{v.y+=.015})]),toon(c,s),'#4a2030');scene.add(G);return G}
