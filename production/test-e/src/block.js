// オリジナルのブロックフィギュア。体はすべて「硬い箱」と「見えるヒンジ軸」でできていて、曲がる・伸びる・揺れる部分はない。
// 関節は決まった角度ごとにカチッと止まる（SN）。実在するブロック玩具の形（円筒の頭と上の突起・台形の胴・C字の手・クマ耳など）は使わない。
import * as T from 'three';import{RoundedBoxGeometry}from'three/addons/geometries/RoundedBoxGeometry.js';
import{V,clamp,toon,addPart,mkSil,setSil,warp}from'./engine.js';
const D=Math.PI/180,sn=(a,s)=>Math.round(a/(s*D))*s*D;
const E=(p,y,r)=>new T.Quaternion().setFromEuler(new T.Euler(p,y,r,'YXZ'));
const INK='#160c1c',JOINT='#aeb8d2',JOINTS='#6d7698';
// 面取りした箱。top/bot：上端・下端の幅の倍率（くさび形の髪パーツなど）
export function rbox(w,h,d,r=.018,{top=1,bot=1,at=[0,0,0]}={}){const g=new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/2.1,h/2.1,d/2.1)),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const k=p.getY(i)/h+.5,s=bot+(top-bot)*k;p.setXYZ(i,p.getX(i)*s+at[0],p.getY(i)+at[1],p.getZ(i)*s+at[2])}return g}
const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');f(g,w,h);const t=new T.CanvasTexture(c);t.anisotropy=4;t.premultiplyAlpha=true;return t};
// ---- 顔：印刷したような四角い目と口。形を差し替えて表情を変える ----
function drawFace(g,f,look){const S=512,s=S/.46;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,S,S);g.setTransform(s,0,0,-s,S/2,S/2);g.lineCap='butt';g.lineJoin='round';
  const ink='#1a0e1c',R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x-w/2,y-h/2,w,h)},L=(P,w,c=ink)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();P.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()};
  const ang=clamp(-f.bs,0,1.4),wor=clamp(f.bs,0,1);
  if(f.gloom>.3){g.fillStyle='rgba(52,64,150,.42)';g.fillRect(-.23,.012,.46,.2);for(let i=0;i<9;i++)R(-.168+i*.042,.045-(i%3)*.012,.007,.075,'rgba(30,34,110,.8)')}
  if(f.blush>.2)for(const d of[-1,1])R(d*.150,-.100,.050,.024,'rgba(240,96,84,.75)');
  if(f.dirt>.5)for(const[x,y,w]of[[-.165,-.075,.030],[-.140,-.092,.020],[.172,-.060,.026],[.055,-.176,.034]])R(x,y,w,.013,'rgba(128,80,44,.9)');
  if(look.tape){g.save();g.translate(0,-.078);g.rotate(-.12);R(0,0,.066,.026,ink);R(0,0,.056,.017,'#fff3d8');R(0,0,.018,.017,'#e2b878');g.restore()}
  for(const d of[-1,1]){const ex=d*.090,ey=-.030,w=.041*(look.eyeW||1),h=.050*(look.eyeH||1),o=Math.min(d<0?f.eyeR:f.eyeL,1.25);
    if(f.squeeze>.5)L([[ex+d*w*.9,ey+h*.62],[ex-d*w*.8,ey],[ex+d*w*.9,ey-h*.62]],.018);
    else if(o<.2){if(f.happy>.5)L([[ex-w*1.05,ey-h*.32],[ex-w*.45,ey+h*.38],[ex+w*.45,ey+h*.38],[ex+w*1.05,ey-h*.32]],.018);else L([[ex-w*1.1,ey-h*.1],[ex+w*1.1,ey-h*.1]],.018)}
    else{const xi=ex-d*w,xo=ex+d*w,ti=ey+h*o*(1-.62*ang),to=ey+h*o*(1-.55*wor),bt=ey-h*Math.min(o,1.1);const p=()=>{g.beginPath();g.moveTo(xi,ti);g.lineTo(xo,to);g.lineTo(xo,bt);g.lineTo(xi,bt);g.closePath()};
      p();g.fillStyle=f.glow>.05?'#d8ffff':'#fff';g.fill();g.save();g.clip();const sm=f.shock>.5?.42:1,px=ex+clamp(f.gx,-1.2,1.2)*.017,py=ey+clamp(f.gy,-1,1)*.016-.002,pw=.046*sm,ph=.070*sm;
      if(f.glow>.05){R(px,py,pw*1.25,ph*1.15,'#0b63e8');R(px,py,pw*.95,ph*.85,'#25d4ff');R(px,py,pw*.45,ph*.42,'#fff')}else{R(px,py,pw,ph,look.iris);R(px,py+ph*.08,pw*.62,ph*.70,ink);R(px-pw*.22,py+ph*.26,pw*.34,ph*.24,'#fff')}g.restore();p();g.strokeStyle=ink;g.lineWidth=.012;g.stroke();L([[xi-d*.004,ti],[xo+d*.008,to]],.020)}
    const by=ey+h*Math.max(.95,Math.min(o,1.2))+.026+f.by*.012;L([[ex-d*w*1.0,by+clamp(f.bs,-1.3,1)*.024],[ex+d*w*1.28,by-clamp(f.bs,-1.3,1)*.010]],look.browW||.021,look.brow)}
  const m=f.mo>.6?2:f.mo>.1?1:0,sm=f.smile,W=.036+f.mw*.016,cy=-.130;
  if(f.teeth>.5){const w=.056,h=.021;R(0,cy,w*2+.02,h*2+.018,ink);R(0,cy,w*2,h*2,'#fff');for(let i=-2;i<=2;i++)R(i*.0225,cy,.005,h*2,ink);R(0,cy,w*2,.005,ink)}
  else if(m){const h=m==2?.062:.034,w=W+(m==2?.012:0),b=sm>0?.62:1.12,t=cy+.026,p=()=>{g.beginPath();g.moveTo(-w,t);g.lineTo(w,t);g.lineTo(w*b,t-h);g.lineTo(-w*b,t-h);g.closePath()};p();g.fillStyle='#7c1026';g.fill();g.save();g.clip();if(m==2)R(0,t-h,w*1.1,h*.62,'#ff6a5e');R(0,t,w*2.2,.024,'#fff');g.restore();p();g.strokeStyle=ink;g.lineWidth=.012;g.stroke()}
  else if(f.wavy>.5)L([-1,-.5,0,.5,1].map((x,i)=>[x*W*1.1,cy+(i%2?.010:-.006)]),.013);
  else{const e=sm>.2?.014:sm<-.2?-.014:0;L([[-W*1.1,cy+e],[-W*.6,cy-e*.2],[W*.6,cy-e*.2],[W*1.1,cy+e+(sm>.3?.006:0)]],.014)}
  if(look.beard){R(0,-.180,.090,.030,'#2c1c22');R(0,-.166,.050,.014,'#2c1c22')}
  const drop=(x,y,k)=>{R(x,y,.034*k,.050*k,'#0f3f8a');R(x,y,.022*k,.038*k,'#8fe2ff');R(x-.004*k,y+.008*k,.007*k,.012*k,'#fff')};
  if(f.sweat>.2){drop(.186,.030-f.sweat*.03,1);if(f.sweat>.55)drop(-.188,.0-f.sweat*.03,.85);if(f.sweat>.85)drop(.150,-.145,.75)}
}
function drawSide(g,f,look){const S=512,s=S/.46;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,S,S);g.setTransform(s,0,0,-s,S/2,S/2);const ink='#1a0e1c',R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x-w/2,y-h/2,w,h)};
  const o=Math.min(Math.max(f.eyeL,f.eyeR),1.2),y=-.030,h=.050*(look.eyeH||1)*o;if(o<.2)R(.118,y,.070,.018,ink);else{R(.118,y,.070,h*2+.014,ink);R(.118,y,.050,h*2-.008,f.glow>.05?'#d8ffff':'#fff');const v=f.shock>.5?.5:1;R(.129,y,.026*v,.066*v,f.glow>.05?'#0b63e8':look.iris);R(.131,y,.017*v,.046*v,f.glow>.05?'#25d4ff':ink)}
  g.strokeStyle=look.brow;g.lineWidth=look.browW||.021;const b=y+h+.028+f.by*.012;g.beginPath();g.moveTo(.072,b-clamp(f.bs,-1.3,1)*.010);g.lineTo(.165,b+clamp(f.bs,-1.3,1)*.018);g.stroke();const m=f.mo>.1||f.teeth>.5;R(.158,-.130,.055,m?.042:.014,ink);if(m)R(.160,-.128,.034,.020,f.teeth>.5?'#fff':'#c0283a')}
export class Char{
  constructor(scene,o){this.o=o={lg:1,tr:1,w:1,hd:1,oldHip:.664,...o};const c=o.c,G=this.g=new T.Group(),B=this.body=new T.Group();scene.add(G);G.add(B);setSil(this.sil=mkSil());
    const{lg,tr,w}=o,d=this.d={th:.205*lg,sh:.195*lg,an:.083,hx:.094*w,cw:.39*w,cd:.235*Math.sqrt(w),ch:.33*tr,wy:.125*tr,ua:.165*tr,fa:.185*tr,hc:.205*o.hd};d.hip=d.th+d.sh+d.an;d.sx=d.cw/2+.066*w;d.sy=d.ch-.075;this.k=d.hip/o.oldHip;
    const box=(par,W,H,Z,col,at=[0,0,0],op={})=>addPart(par,rbox(W,H,Z,op.r??.02,{top:op.top,bot:op.bot,at}),toon(col[0],col[1],{hs:[W/2,H/2,Z/2],ctr:[at[0],at[1]],size:[W,H],...op.m}),INK,op.w??1);
    // ヒンジ軸：横向きの円柱の両端に、十字の溝が見える
    const pin=(par,r,len,at=[0,0,0],caps=1)=>{const g=new T.CylinderGeometry(r,r,len,18,1);g.rotateZ(Math.PI/2);g.translate(...at);addPart(par,g,toon(JOINT,JOINTS),INK,.8);if(caps)for(const s of[-1,1])for(const a of[0,1]){const q=new T.BoxGeometry(.006,a?r*1.25:r*.34,a?r*.34:r*1.25);q.translate(at[0]+s*(len/2+.003),at[1],at[2]);addPart(par,q,toon('#2a2c40','#1a1b2a'),null,1,false)}};
    const grp=()=>{const g=new T.Group();B.add(g);return g},col=(a)=>[c[a],c[a+'S']];
    const pv=this.pel=grp();box(pv,.355*w,.125*tr,.215*w,col('shorts'),[0,.05,0]);{const g=new T.CylinderGeometry(.095*w,.095*w,.05,20,1);g.translate(0,d.wy,0);addPart(pv,g,toon(JOINT,JOINTS),INK,.8)}
    const ch=this.chest=grp(),P=o.print,f=canvas(390,330,(g,W,H)=>P(g,W,H,0)),b=canvas(390,330,(g,W,H)=>P(g,W,H,1));
    box(ch,d.cw,d.ch,d.cd,col('shirt'),[0,d.ch/2+.018,0],{bot:.90,r:.028,m:{face:f,back:b}});box(ch,.17*w,.035,.16*w,col('trim'),[0,d.ch+.032,0],{w:.8});
    this.arm={};this.fore={};this.leg={};this.shin={};this.foot={};this.hand={};
    for(const s of'LR'){const q=s=='L'?1:-1,aw=.122*w;pin(ch,.047*w,.09*w,[q*(d.cw/2+.02),d.sy,0]);
      const a=this.arm[s]=grp();box(a,aw,d.ua*.98,aw*1.05,col('sleeve'),[0,-d.ua*.33,0]);box(a,aw*1.05,.026,aw*1.1,col('trim'),[0,-d.ua*.70,0],{w:.7,r:.008});pin(a,.040*w,aw*1.06,[0,-d.ua,0]);
      const r=this.fore[s]=grp();box(r,aw*.86,d.fa*.62,aw*.9,col('skin'),[0,-d.fa*.42,0]);box(r,aw*1.0,.088*w,aw*1.04,col('hand'),[0,-d.fa,0]);box(r,.036*w,.046*w,.050*w,col('hand'),[-q*.022*w,-d.fa+.004,aw*.66],{w:.8,r:.012});
      const h=this.hand[s]=new T.Object3D();h.position.set(0,-d.fa,0);r.add(h);
      const lw=.166*w,l=this.leg[s]=grp();pin(l,.050*w,lw*1.03,[0,0,0]);box(l,lw,d.th*.80,lw*1.08,col('shorts'),[0,-d.th*.40,0]);box(l,lw*1.04,.022,lw*1.12,col('trim2'),[0,-d.th*.70,0],{w:.7,r:.007});pin(l,.043*w,lw*1.05,[0,-d.th,0]);
      const n=this.shin[s]=grp();box(n,lw*.90,d.sh*.74,lw*.98,col('sock'),[0,-d.sh*.54,0]);box(n,lw*.95,.024,lw*1.03,col('trim'),[0,-d.sh*.30,0],{w:.7,r:.007});
      const t=this.foot[s]=grp();box(t,lw*.99,.080,.262*w**.5,col('shoe'),[0,-.026,.046]);box(t,lw*1.03,.024,.272*w**.5,['#ffffff','#b9bfd6'],[0,-.070,.046],{w:.8,r:.008})}
    // 頭
    const H=this.head=grp(),hd=this.hs=new T.Group();H.add(hd);hd.scale.setScalar(o.hd);const cv=document.createElement('canvas');cv.width=cv.height=512;this.fg=cv.getContext('2d');this.ft=new T.CanvasTexture(cv);this.ft.premultiplyAlpha=true;this.ft.anisotropy=4;
    const sv=document.createElement('canvas');sv.width=sv.height=512;this.sg=sv.getContext('2d');this.st=new T.CanvasTexture(sv);this.st.premultiplyAlpha=true;this.st.anisotropy=4;addPart(hd,rbox(.43,.385,.385,.052),this.hm=toon(c.skin,c.skinS,{side:this.st,face:this.ft,size:[.46,.46],hs:[.215,.19,.19],thr:-.12}),INK);
    for(const s of[-1,1])box(hd,.034,.080,.075,col('skin'),[s*.228,-.045,-.035],{w:.8,r:.014});
    box(hd,.06,.05,.06,[JOINT,JOINTS],[0,.205,0],{w:.7,r:.006}); // 髪パーツをはめる四角い軸（髪が外れた時だけ見える）
    const Q=this.hair=new T.Group();hd.add(Q);this.makeHair(Q,o.hair,c,box);
    setSil(null)}
  makeHair(Q,kind,c,box){const col=a=>[c[a],c[a+'S']],hr=col('hair');
    const wedge=(W,H,Z,at,rot,cl=hr,top=.22)=>{const g=new T.Group();g.position.set(...at);g.rotation.set(...rot);Q.add(g);box(g,W,H,Z,cl,[0,H/2,0],{top,r:.012})};
    if(kind=='cap'){box(Q,.462,.150,.425,col('cap'),[0,.150,-.012],{top:.90,r:.04});box(Q,.36,.030,.21,col('cap'),[0,.083,.275],{r:.014});box(Q,.13,.075,.02,['#ffffff','#b9c6ee'],[0,.150,.196],{w:.7,r:.008});box(Q,.06,.028,.06,col('cap'),[0,.236,-.012],{w:.8,r:.01});
      box(Q,.450,.115,.10,hr,[0,.025,-.155]);for(const s of[-1,1])box(Q,.030,.100,.11,hr,[s*.224,.035,-.03],{w:.8,r:.01});return}
    box(Q,.462,.135,.425,hr,[0,.158,-.016],{r:.03});box(Q,.462,.270,.120,hr,[0,.010,-.160],{r:.03});for(const s of[-1,1])box(Q,.040,.150,.150,hr,[s*.222,.055,-.055],{r:.014});
    if(kind=='blaze'){const red=[c.mesh,c.meshS]; // 主人公：上と横へ突き出すくさび形ブロックと、赤いブロック1つ
      wedge(.150,.250,.150,[0,.190,.02],[-.12,0,0],red);wedge(.150,.235,.150,[.125,.180,.0],[-.12,0,-.45]);wedge(.150,.235,.150,[-.125,.180,.0],[-.12,0,.45]);
      wedge(.140,.215,.140,[.185,.120,-.05],[-.2,0,-1.12]);wedge(.140,.215,.140,[-.185,.120,-.05],[-.2,0,1.12]);wedge(.150,.225,.150,[0,.170,-.12],[-.9,0,0]);wedge(.150,.200,.140,[0,.03,-.19],[-1.55,0,0]);
      for(const[x,h,cl]of[[-.165,.085,hr],[-.055,.075,hr],[.055,.105,red],[.165,.085,hr]])wedge(.108,h,.045,[x,.112,.196],[Math.PI,0,0],cl,.30)}
    if(kind=='fang'){ // 相手：後ろへ段々に流した板状ブロック
      for(const[y,z,l,r]of[[.205,.02,.24,-1.02],[.165,-.09,.24,-1.22],[.075,-.15,.22,-1.42]])for(const x of[-.145,0,.145])wedge(.140,l+(x?0:.05),.085,[x,y,z],[r,0,-x*1.1],hr,.45);
      for(const[x,h]of[[-.160,.070],[-.050,.055],[.075,.070],[.175,.150]])wedge(.112,h,.045,[x,.112,.196],[Math.PI,0,0],hr,.35)}}
  apply(P){const o=this.o,d=this.d,k=this.k,G=this.g;G.position.set(P.x,P.y,P.z);G.rotation.set(0,P.yaw,0);
    const pel=V(P.px*k,d.hip+P.ph*k,P.pz*k),qp=E(sn(P.pp,7.5),sn(P.py,7.5),sn(P.pr,5)),qc=qp.clone().multiply(E(sn(P.cp,7.5),sn(P.cy,7.5),sn(P.cr,5)));
    this.pel.position.copy(pel);this.pel.quaternion.copy(qp);const wa=pel.clone().add(V(0,d.wy,0).applyQuaternion(qp));this.chest.position.copy(wa);this.chest.quaternion.copy(qc);
    const qh=E(sn(P.hp,7.5),sn(P.hy,15),sn(P.hr,5));const nk=wa.clone().add(V(0,d.ch+.045,0).applyQuaternion(qc));this.head.position.copy(nk).add(V(0,d.hc-.01,0).applyQuaternion(qh));this.head.quaternion.copy(qh);
    this.hair.position.set(0,P.pop,0);this.hair.rotation.set(P.popr*.6,P.popr*.4,P.popr);
    const pts=[];
    for(const s of'LR'){const e=s=='L'?1:-1,q=s=='L'?'l':'r',pit=sn(P[q+'p'],15),yw=sn(P[q+'w'],15),qf=E(pit,yw,0);const A=pel.clone().add(V(e*d.hx,0,0).applyQuaternion(qp));
      let Bt=V(e*d.hx+(P[q+'x']-e*.075)*k,P[q+'y']*k,P[q+'z']*k);const pv=pit>0?V(0,-d.an,.14):V(0,-d.an,-.07);Bt.add(V(0,d.an,0)).add(pv).sub(pv.clone().applyQuaternion(qf));
      const qr=qp.clone().multiply(E(0,yw,0)),t=Bt.sub(A).applyQuaternion(qr.clone().invert());const lat=sn(clamp(Math.atan2(t.x,Math.hypot(t.y,t.z)),-.5,.5),5);
      const L=Math.min(Math.hypot(t.y,t.z)/Math.cos(lat),(d.th+d.sh)*.9995),a=Math.acos(clamp((d.th*d.th+L*L-d.sh*d.sh)/(2*d.th*L),-1,1)),kn=Math.PI-Math.acos(clamp((d.th*d.th+d.sh*d.sh-L*L)/(2*d.th*d.sh),-1,1));
      const hip=sn(-Math.atan2(t.z,-t.y)-a,7.5),fl=sn(kn,7.5);const ql=qr.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(hip,0,lat,'ZXY')));
      this.leg[s].position.copy(A);this.leg[s].quaternion.copy(ql);const K=A.clone().add(V(0,-d.th,0).applyQuaternion(ql)),q2=ql.clone().multiply(E(fl,0,0));this.shin[s].position.copy(K);this.shin[s].quaternion.copy(q2);
      const an=K.clone().add(V(0,-d.sh,0).applyQuaternion(q2));this.foot[s].position.copy(an);this.foot[s].quaternion.copy(qf);for(const z of[-.085,.18])pts.push(V(0,-d.an,z).applyQuaternion(qf).add(an).y);
      // 腕
      const c=s=='L'?'a':'b',S=V(e*d.sx,d.sy+.018,0),r=(d.ua+d.fa)/.375,v=V(P[c+'x']-e*.135,P[c+'y']+.052,P[c+'z']).multiplyScalar(r);const M=(d.ua+d.fa)*.999,Lv=Math.min(v.length(),M);v.normalize();
      const po=V(e*.45,-.35,-1);po.addScaledVector(v,-po.dot(v)).normalize();const al=Math.acos(clamp((d.ua*d.ua+Lv*Lv-d.fa*d.fa)/(2*d.ua*Lv),-1,1)),ef=Math.PI-Math.acos(clamp((d.ua*d.ua+d.fa*d.fa-Lv*Lv)/(2*d.ua*d.fa),-1,1));
      const u=v.clone().multiplyScalar(Math.cos(al)).addScaledVector(po,Math.sin(al)),y=u.clone().negate(),x=V().crossVectors(po,v).negate().normalize();x.addScaledVector(y,-x.dot(y)).normalize();const m=new T.Matrix4().makeBasis(x,y,V().crossVectors(x,y));
      const eu=new T.Euler().setFromRotationMatrix(m,'ZXY');let ry=clamp(sn(eu.y,15),-.55,.55);const qa=qc.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(sn(eu.x,15),ry,sn(eu.z,15),'ZXY')));
      const sp=wa.clone().add(S.applyQuaternion(qc));this.arm[s].position.copy(sp);this.arm[s].quaternion.copy(qa);this.fore[s].position.copy(sp).add(V(0,-d.ua,0).applyQuaternion(qa));this.fore[s].quaternion.copy(qa).multiply(E(-sn(ef,15),0,0))}
    // 接地：足・腰・胴・頭のいちばん低い所を、必ず地面の高さにそろえる（めり込みと浮きを防ぐ）
    for(const x of[-1,1])for(const z of[-1,1]){pts.push(V(x*.17*o.w,-.012,z*.105*o.w).applyQuaternion(qp).add(pel).y);for(const h of[.02,d.ch+.018])pts.push(V(x*d.cw/2,h,z*d.cd/2).applyQuaternion(qc).add(wa).y);for(const h of[-.19,.23])pts.push(V(x*.215*o.hd,h*o.hd,z*.2*o.hd).applyQuaternion(qh).add(this.head.position).y)}
    this.low=Math.min(...pts);this.body.position.y=Math.max(0,Math.min(P.ly,P.ry))*k-this.low;
    drawFace(this.fg,{...P,by:P.brow},o.face);this.ft.needsUpdate=true;const on=Math.abs(P.hy)>1.12;this.hm.uniforms.sideOn.value=on?1:0;if(on){drawSide(this.sg,{...P,by:P.brow},o.face);this.st.needsUpdate=true}}
}
