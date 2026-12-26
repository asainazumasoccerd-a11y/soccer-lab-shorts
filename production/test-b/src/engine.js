// セル風キャラクターの描画エンジン。体は毎コマ「骨の位置 → 太さのある筒」で作り直すので、曲げ・伸び・つぶれを自由に付けられる
import * as T from 'three';
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t;
export const LIGHT=V(.55,1,.45).normalize();
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const C=h=>{const n=parseInt(h.slice(1),16);return new T.Color((n>>16)/255,((n>>8)&255)/255,(n&255)/255)};
export const col=C;
// ---- 素材 ----
export const boil={value:0}, LW={value:1};
export function toon(fill,shade,{face=null,band=null,thr=.02,bias=0}={}){
  return new T.ShaderMaterial({uniforms:{a:{value:C(fill)},b:{value:C(shade)},L:{value:LIGHT},map:{value:face},hasMap:{value:face?1:0},band:{value:C(band||fill)},hasBand:{value:band?1:0},thr:{value:thr},bias:{value:bias}},
  vertexShader:`uniform float bias;varying vec3 n,vn,op,on;void main(){op=position;on=normal;n=normalize(mat3(modelMatrix)*normal);vn=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;vec4 r=projectionMatrix*(q+vec4(0.,0.,bias,0.));gl_Position.z=r.z/r.w*gl_Position.w;}`,
  fragmentShader:`uniform vec3 a,b,L,band;uniform float hasMap,hasBand,thr;uniform sampler2D map;varying vec3 n,vn,op,on;
  void main(){float d=dot(normalize(n),L);float k=smoothstep(thr-.018,thr+.018,d);vec3 c=mix(b,a,k);
  if(hasBand>.5){float h=normalize(vn).y;float s=sin(op.x*95.+op.z*70.)*.035;float w=smoothstep(.42+s,.44+s,h)*(1.-smoothstep(.56-s,.58-s,h))*step(.25,vn.z);c=mix(c,band,w*k);}
  if(hasMap>.5&&on.z>.08){vec2 u=op.xy/vec2(.44)+.5;vec4 t=texture2D(map,u);c=mix(c,t.rgb/max(t.a,.001)*(k*.12+.88),t.a);}
  gl_FragColor=vec4(c,1.);}`});
}
const outlineMat=(color,w=1)=>new T.ShaderMaterial({side:T.BackSide,uniforms:{c:{value:C(color)},w:{value:w},boil,LW},
  vertexShader:`uniform float w,boil,LW;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);
  float s=1.+.38*sin(position.x*31.+position.y*23.+boil*2.1)+.22*sin(position.z*47.-position.y*19.+boil*3.7);
  float d=clamp(-p.z,1.,9.);p.xyz+=n*w*LW*s*(.0036+.00105*d);p.z-=.012;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}`});
const shadowMat=new T.ShaderMaterial({transparent:true,depthWrite:false,stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,stencilZPass:T.ReplaceStencilOp,uniforms:{L:{value:LIGHT}},
  vertexShader:`uniform vec3 L;void main(){vec4 p=modelMatrix*vec4(position,1.);float y=max(p.y,0.);p.xyz-=L*(y/L.y);p.y=.012;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`void main(){gl_FragColor=vec4(.07,.22,.32,.42);}`});
export function part(group,geo,mat,line='#3a2530',w=1,shadow=true){
  const g=new T.Group(),m=new T.Mesh(geo,mat);m.frustumCulled=false;g.add(m);
  if(line){const o=new T.Mesh(geo,outlineMat(line,w));o.frustumCulled=false;g.add(o);}
  if(shadow){const s=new T.Mesh(geo,shadowMat);s.frustumCulled=false;s.renderOrder=2;g.add(s);}
  group.add(g);return g;
}
// ---- 筒 ----
const M=16;
export class Tube{
  constructor(n){this.n=n;const g=this.geo=new T.BufferGeometry();this.p=new Float32Array((n*M+2)*3);g.setAttribute('position',new T.BufferAttribute(this.p,3));
    const ix=[];for(let i=0;i<n-1;i++)for(let j=0;j<M;j++){const a=i*M+j,b=i*M+(j+1)%M,c=a+M,d=b+M;ix.push(a,c,b,b,c,d);}
    const s=n*M,e=s+1;for(let j=0;j<M;j++){ix.push(s,j,(j+1)%M);ix.push(e,(n-1)*M+(j+1)%M,(n-1)*M+j);}g.setIndex(ix);}
  // rings:[{c:Vector3,rx,rz}], side: 横方向の基準
  set(rings,side){const N=this.n,p=this.p,t=V(),s=V(),f=V();
    for(let i=0;i<N;i++){const r=rings[i],a=rings[Math.max(0,i-1)].c,b=rings[Math.min(N-1,i+1)].c;
      t.subVectors(b,a);if(t.lengthSq()<1e-10||r.t)t.copy(r.t||V(0,1,0));t.normalize();const sd=r.s||side;s.copy(sd).addScaledVector(t,-t.dot(sd)).normalize();f.crossVectors(s,t);
      for(let j=0;j<M;j++){const q=j/M*2*Math.PI,x=Math.cos(q)*r.rx,z=Math.sin(q)*(r.rz??r.rx),k=(i*M+j)*3;
        p[k]=r.c.x+s.x*x+f.x*z;p[k+1]=r.c.y+s.y*x+f.y*z;p[k+2]=r.c.z+s.z*x+f.z*z;}}
    const w=(i,r)=>{p[i*3]=r.c.x;p[i*3+1]=r.c.y;p[i*3+2]=r.c.z};w(N*M,rings[0]);w(N*M+1,rings[N-1]);
    this.geo.attributes.position.needsUpdate=true;this.geo.computeVertexNormals();}
}
const prof=(tab,u)=>{for(let i=1;i<tab.length;i++)if(u<=tab[i][0]){const a=tab[i-1],b=tab[i];let k=(u-a[0])/(b[0]-a[0]);k=k*k*(3-2*k);return lerp(a[1],b[1],k)}return tab.at(-1)[1]};
// 角の丸い折れ線 A-K-B
function limb(A,K,B,u){const r=.3,o=V();if(u<.5-r/2)return o.lerpVectors(A,K,u*2);if(u>.5+r/2)return o.lerpVectors(K,B,u*2-1);
  const P=V().lerpVectors(A,K,1-r),Q=V().lerpVectors(K,B,r),k=(u-.5+r/2)/r;return P.multiplyScalar((1-k)*(1-k)).addScaledVector(K,2*k*(1-k)).addScaledVector(Q,k*k);}
function ik(A,B,l1,l2,pole){const d=V().subVectors(B,A);let L=d.length();let s=1;const mx=(l1+l2)*.997;if(L>mx){s=Math.min(1.14,L/mx);if(L>mx*1.14){B=V().copy(A).addScaledVector(d,mx*1.14/L);d.subVectors(B,A);L=mx*1.14}}
  l1*=s;l2*=s;const dir=d.clone().normalize(),a=clamp((l1*l1+L*L-l2*l2)/(2*l1*L),-1,1);const pl=pole.clone().addScaledVector(dir,-pole.dot(dir)).normalize();
  return[V().copy(A).addScaledVector(dir,l1*a).addScaledVector(pl,l1*Math.sqrt(1-a*a)),B];}
// ---- 形 ----
function ell(x,y,z,seg=14){const g=new T.SphereGeometry(1,seg*1.4|0,seg);g.scale(x,y,z);return weld(g)}
function weld(g){ // 継ぎ目の頂点をまとめて線の割れを防ぐ
  const p=g.attributes.position,map=new Map(),idx=[],np=[];const src=g.index?g.index.array:[...Array(p.count).keys()];
  for(const i of src){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e5)).join();if(!map.has(k)){map.set(k,np.length/3);np.push(p.getX(i),p.getY(i),p.getZ(i))}idx.push(map.get(k))}
  const o=[];for(let i=0;i<idx.length;i+=3)if(idx[i]!=idx[i+1]&&idx[i+1]!=idx[i+2]&&idx[i]!=idx[i+2])o.push(idx[i],idx[i+1],idx[i+2]);
  const r=new T.BufferGeometry();r.setAttribute('position',new T.Float32BufferAttribute(np,3));r.setIndex(o);r.computeVertexNormals();return r;}
function warp(g,f){const p=g.attributes.position,v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);f(v);p.setXYZ(i,v.x,v.y,v.z)}g.computeVertexNormals();return g}
function merge(gs){let n=0;const P=[],I=[];for(const g of gs){P.push(...g.attributes.position.array);I.push(...Array.from(g.index.array,i=>i+n));n+=g.attributes.position.count}const r=new T.BufferGeometry();r.setAttribute('position',new T.Float32BufferAttribute(P,3));r.setIndex(I);r.computeVertexNormals();return r}
const headWarp=v=>{ // 頬のふくらみと小さなあご
  if(v.y<0){const k=clamp(-v.y/.2);const s=1-.46*Math.pow(k,2.1)+.05*Math.sin(k*Math.PI);v.x*=s;v.z*=1-.22*k*k;if(v.z>0)v.z+=.012*k}
  if(v.z>0)v.z*=.93;};
function shoeGeo(){const g=ell(1,1,1,16);return warp(g,v=>{const z=v.z;v.x*=(.047+.012*clamp(z+.2))*(1);v.y=v.y<0?-.5+v.y*.12:v.y;const top=z<-.1?.082:lerp(.078,.036,clamp((z+.1)/.9));v.y=v.y<0?(v.y+.5)*.12-.062:v.y*top-.045+0;v.z=z*.112+.04;})}
function soleGeo(){const g=ell(1,1,1,14);return warp(g,v=>{v.x*=.06;v.y=v.y*.014-.058;v.z=v.z*.119+.041})}
function fist(){return merge([ell(.036,.04,.042),warp(ell(.013,.024,.014,8),v=>{v.x+=.0;v.z+=.036;v.y-=.004})])}
function open(){const f=[ell(.034,.038,.02)];for(let i=0;i<4;i++){const x=(i-1.5)*.0175;f.push(warp(ell(.0098,.03,.011,8),v=>{v.x+=x*(1+(.03-v.y)*4);v.y-=.052-Math.abs(i-1.4)*.005}))}f.push(warp(ell(.0105,.027,.012,8),v=>{const x=v.x,y=v.y;v.x=x*.7+y*.7+.036;v.y=-x*.7+y*.7-.0+.004;v.x=x*.7-y*.7+.036}));return merge(f)}
// ---- 顔（毎コマ描く） ----
function drawFace(g,f,look){const S=512,s=S/.44;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,S,S);g.setTransform(s,0,0,-s,S/2,S/2);g.lineCap=g.lineJoin='round';
  const ink='#2b1a22';
  if(f.blush>0){g.strokeStyle=`rgba(235,105,95,${.75*f.blush})`;g.lineWidth=.0042;for(const d of[-1,1])for(let i=0;i<3;i++){g.beginPath();g.moveTo(d*.112+(i-1)*.013-.004,-.072);g.lineTo(d*.112+(i-1)*.013+.004,-.054);g.stroke()}}
  for(const d of[-1,1]){const ex=d*.072,ey=-.012,w=.034*(look.eyeW||1),h=.047*(look.eyeH||1);const o=clamp(d<0?f.eyeR:f.eyeL,0,1.35);
    if(f.squeeze>.5){g.strokeStyle=ink;g.lineWidth=.011;g.beginPath();g.moveTo(ex-d*-.03,ey+.024);g.lineTo(ex-d*.024,ey);g.lineTo(ex-d*-.03,ey-.024);g.stroke()}
    else if(o<.14){g.strokeStyle=ink;g.lineWidth=.0095;g.beginPath();const up=f.happy>.5?.024:-.014;g.moveTo(ex-w,ey-.006);g.quadraticCurveTo(ex,ey-.006+up*1.6,ex+w,ey-.006);g.stroke()}
    else{const top=ey+h*Math.min(o,1.2),bot=ey-h;g.save();g.beginPath();g.moveTo(ex-w,ey-.012);g.bezierCurveTo(ex-w,top*1.0+.006,ex+w,top+.006,ex+w,ey-.012);g.bezierCurveTo(ex+w*.9,bot-.004,ex-w*.9,bot-.004,ex-w,ey-.012);g.closePath();g.fillStyle='#fffdf8';g.fill();g.clip();
      const small=f.shock>.5?.45:1,ix=ex+f.gx*.021,iy=ey+f.gy*.018-.002,iw=.0245*small,ih=.036*small;g.fillStyle=look.iris;g.beginPath();g.ellipse(ix,iy,iw,ih,0,0,7);g.fill();g.fillStyle=ink;g.beginPath();g.ellipse(ix,iy+.006*small,iw*.66,ih*.62,0,0,7);g.fill();
      g.fillStyle=look.iris2;g.beginPath();g.ellipse(ix,iy-.022*small,iw*.55,ih*.24,0,0,7);g.fill();
      g.fillStyle='rgba(60,60,110,.22)';g.fillRect(ex-w,top-.013,w*2,.02);
      g.fillStyle='#fff';g.beginPath();g.ellipse(ix-.008*small,iy+.014*small,.0078*small,.0098*small,0,0,7);g.fill();g.beginPath();g.arc(ix+.009*small,iy-.012*small,.0036*small,0,7);g.fill();g.restore();
      g.strokeStyle=ink;g.lineWidth=.0115;g.beginPath();g.moveTo(ex-w-(d<0?.004:0),ey-.008);g.bezierCurveTo(ex-w,top+.006,ex+w,top+.006,ex+w+(d>0?.004:0),ey-.008);g.stroke();
      g.lineWidth=.0045;g.beginPath();g.moveTo(ex-w*.5,bot+.004);g.quadraticCurveTo(ex,bot-.003,ex+w*.5,bot+.004);g.stroke();}
    g.strokeStyle=look.brow;g.lineWidth=look.browW||.0105;g.beginPath();const by=ey+.068+f.by*.018,sl=f.bs*.018*d;g.moveTo(ex-.034,by-sl*1.0-.003);g.quadraticCurveTo(ex,by+.009,ex+.034,by+sl-.003);g.stroke();}
  g.strokeStyle='rgba(170,80,60,.9)';g.lineWidth=.0055;g.beginPath();g.moveTo(.003,-.052);g.lineTo(-.005,-.0585);g.stroke();
  const my=-.103,mo=f.mo,mw=.026+f.mw*.018;g.strokeStyle=ink;
  if(mo>.08){const mp=new Path2D(),c=f.smile*.014;mp.moveTo(-mw,my+c);mp.quadraticCurveTo(0,my+c*.4+.004,mw,my+c);mp.bezierCurveTo(mw*.9,my-mo*.075,-mw*.9,my-mo*.075,-mw,my+c);mp.closePath();g.fillStyle='#8c2f35';g.fill(mp);g.save();g.clip(mp);g.fillStyle='#f0837c';g.beginPath();g.ellipse(0,my-mo*.062,mw*.75,.018,0,0,7);g.fill();if(mo>.4&&f.smile>0){g.fillStyle='#fff';g.fillRect(-mw,my+c-.007,mw*2,.02)}g.restore();g.lineWidth=.006;g.stroke(mp)}
  else{g.lineWidth=.0065;g.beginPath();g.moveTo(-mw,my+f.smile*.008);if(f.wavy>.5){g.quadraticCurveTo(-mw*.5,my+.012,0,my);g.quadraticCurveTo(mw*.5,my-.012,mw,my+.002)}else g.quadraticCurveTo(0,my-f.smile*.018,mw,my+f.smile*.008);g.stroke()}
  if(look.stubble){g.fillStyle='rgba(90,70,75,.55)';const r=rng(3);for(let i=0;i<34;i++){const a=lerp(-1,1,r());g.beginPath();g.arc(a*.085,-.128-.03*(1-a*a)*r()-.004+Math.abs(a)*.03,.0022,0,7);g.fill()}}
  if(f.sweat>0){g.fillStyle='#9fdcff';g.strokeStyle='#2f6f9a';g.lineWidth=.004;g.beginPath();const sx=.128,sy=.03-f.sweat*.05;g.moveTo(sx,sy+.03);g.bezierCurveTo(sx+.022,sy,sx+.014,sy-.016,sx,sy-.016);g.bezierCurveTo(sx-.014,sy-.016,sx-.022,sy,sx,sy+.03);g.fill();g.stroke()}
}
// ---- ポーズ ----
export const BASE={x:0,z:0,y:0,yaw:0, px:0,ph:0,pz:0, pp:0,py:0,pr:0, cp:0,cy:0,cr:0, hp:0,hy:0,hr:0,
  lx:.075,ly:0,lz:0,lp:0,lw:.15, rx:-.075,ry:0,rz:0,rp:0,rw:-.15,
  ax:.215,ay:-.34,az:.06,ao:0, bx:-.215,by:-.34,bz:.06,bo:0, sq:1,hsx:1,hsy:1,
  eyeL:1,eyeR:1,gx:0,gy:0,brow:0,bs:0,mo:0,mw:0,smile:.6,wavy:0,happy:0,shock:0,squeeze:0,blush:.6,sweat:0};
export class Char{
  constructor(scene,o){this.o=o={thigh:.3,shin:.31,torso:.36,neck:.022,shW:.135,ua:.19,fa:.185,hipW:.068,head:1,bulk:1,...o};
    const G=this.g=new T.Group();scene.add(G);const c=o.c,ln=c.line||'#3a2430';
    const skin=()=>toon(c.skin,c.skinS),sk='#7a3a34';
    this.t={legL:new Tube(17),legR:new Tube(17),sockL:new Tube(9),sockR:new Tube(9),shL:new Tube(9),shR:new Tube(9),armL:new Tube(15),armR:new Tube(15),slL:new Tube(8),slR:new Tube(8),torso:new Tube(15),hip:new Tube(7),neck:new Tube(5)};
    const t=this.t;for(const s of'LR'){part(G,t['leg'+s].geo,skin(),sk);part(G,t['sock'+s].geo,toon(c.sock,c.sockS),ln);part(G,t['sh'+s].geo,toon(c.shorts,c.shortsS),ln);part(G,t['arm'+s].geo,skin(),sk);part(G,t['sl'+s].geo,toon(c.sleeve||c.shirt,c.sleeveS||c.shirtS),c.shirtL||ln)}
    part(G,t.torso.geo,toon(c.shirt,c.shirtS,{bias:.022}),c.shirtL||ln);part(G,t.hip.geo,toon(c.shorts,c.shortsS),ln);part(G,t.neck.geo,toon(c.skinS,c.skinS),sk);
    this.shoe={};this.hand={};for(const s of'LR'){const g=this.shoe[s]=new T.Group();part(g,shoeGeo(),toon(c.shoe,c.shoeS),ln);part(g,soleGeo(),toon('#ffffff','#b9bfd6'),ln);G.add(g);
      const h=this.hand[s]=new T.Group();h.fist=part(h,fist(),skin(),sk,.8);h.open=part(h,open(),skin(),sk,.7);if(s=='L')h.open.scale.x=-1;if(o.big)h.scale.setScalar(1.15);G.add(h)}
    // 背番号
    if(o.num){const cv=document.createElement('canvas');cv.width=cv.height=256;const x=cv.getContext('2d');x.font='190px Potta';x.textAlign='center';x.textBaseline='middle';x.fillStyle=c.num||'#fff';x.fillText(o.num,128,140);
      this.numT=new T.CanvasTexture(cv);this.numG=new T.PlaneGeometry(1,1,6,1);this.numM=new T.Mesh(this.numG,new T.MeshBasicMaterial({map:this.numT,transparent:true,polygonOffset:true,polygonOffsetFactor:-2}));this.numM.frustumCulled=false;G.add(this.numM)}
    const H=this.head=new T.Group();G.add(H);const cv=document.createElement('canvas');cv.width=cv.height=512;this.fg=cv.getContext('2d');this.ft=new T.CanvasTexture(cv);this.ft.premultiplyAlpha=true;this.ft.generateMipmaps=true;this.ft.anisotropy=4;
    const hg=warp(ell(.172,.178,.17,22),headWarp);part(H,hg,toon(c.skin,c.skinS,{face:this.ft,thr:-.12}),sk);
    for(const d of[-1,1]){const e=warp(ell(.022,.036,.03,10),v=>{v.x+=d*.168;v.y-=.012;v.z-=.012});part(H,e,skin(),sk,.9)}
    this.tufts=[];this.hair(H,o.hair,c);this.sp={hx:0,hz:0,hy:0,vx:0,vz:0,vy:0};this.last=null;this.hem={x:0,z:0,vx:0,vz:0};}
  hair(H,kind,c){const mat=()=>toon(c.hair,c.hairS,{band:kind=='cap'?null:c.hairB}),ln=c.hairL||'#1f1218';
    const line=kind=='cap'?.03:.078;const cap=warp(ell(.186,.192,.188,22),v=>{const front=v.z>.02;const lim=front?line+.02*Math.cos(v.x*18):-.085-.05*clamp(-v.z/.18)+(Math.abs(v.x)>.12&&v.z>-.05?.07:0);if(v.y<lim){v.multiplyScalar(.78)}});part(H,cap,mat(),ln);
    const tuft=(b,d,len,w,flat=.45,stiff=1)=>{const tb=new Tube(8);part(H,tb.geo,mat(),ln,.85);this.tufts.push({tb,b:V(...b),d:V(...d).normalize(),len,w,flat,stiff})};
    if(kind=='spiky'){ // 前髪と跳ねた毛
      for(const[x,l,tx]of[[-.12,.1,-.5],[-.07,.125,-.2],[-.012,.12,.32],[.05,.13,.18],[.11,.105,.55]])tuft([x,.125,.125-Math.abs(x)*.35],[tx*.5,-.95,.42],l,.044,.4,.5);
      for(const[x,y,z,dx,dy,dz,l]of[[0,.17,-.02,.25,1,.05,.15],[-.08,.155,-.03,-.6,.95,-.1,.13],[.09,.15,-.03,.75,.85,-.15,.13],[-.05,.13,-.12,-.4,.6,-1,.13],[.06,.12,-.13,.45,.5,-1,.13],[-.15,.06,-.05,-1,.35,-.45,.11],[.15,.06,-.05,1,.3,-.45,.11],[0,.02,-.17,0,-.1,-1,.12],[-.1,-.02,-.14,-.6,-.45,-.9,.1],[.1,-.02,-.14,.6,-.45,-.9,.1]])tuft([x,y,z],[dx,dy,dz],l,.055,.7,.6);}
    if(kind=='pony'){for(const[x,l,tx]of[[-.12,.13,-.35],[-.06,.11,-.1],[0,.105,.2],[.06,.115,.25],[.12,.135,.4]])tuft([x,.13,.122-Math.abs(x)*.35],[tx*.5,-1,.38],l,.046,.4,.4);
      tuft([0,.1,-.165],[0,.25,-1],.33,.06,1,2.2);const r=warp(new T.TorusGeometry(.032,.014,8,14),v=>{v.y+=.1;v.z-=.185});part(H,weld(r),toon('#ff5d6c','#c03a5a'),ln,.8);
      for(const d of[-1,1])tuft([d*.155,.03,.06],[d*.1,-1,.1],.15,.026,.5,.8);}
    if(kind=='flat'){for(const[x,l,tx]of[[-.13,.085,-.6],[-.085,.09,-.3],[-.03,.085,-.1],[.03,.085,.1],[.085,.09,.3],[.13,.085,.6]])tuft([x,.125,.128-Math.abs(x)*.38],[tx*.35,-1,.4],l,.042,.4,.3);
      tuft([.01,.17,-.05],[.1,1,-.35],.1,.04,.6,.8);}
    if(kind=='cap'){const cp=warp(ell(.197,.2,.2,20),v=>{if(v.y<.045)v.multiplyScalar(.9),v.y=Math.max(v.y,.03)});part(H,cp,toon(c.cap,c.capS),ln);const br=warp(ell(.13,.014,.13,14),v=>{v.z=v.z*(v.z>0?1:.3)+.15;v.y+=.062-v.x*v.x*1.5-(v.z-.15)*.12});part(H,br,toon(c.cap,c.capS),ln);part(H,warp(ell(.017,.009,.017,8),v=>{v.y+=.203}),toon(c.cap,c.capS),ln,.7);
      for(const d of[-1,1])tuft([d*.165,.04,.0],[d*.05,-1,.12],.09,.032,.5,.2)}}
  // 髪・すそ・ポニーテールの遅れ（ばね）。毎コマ dt ごとに呼ぶ
  sim(P,dt){const r=[P.x+Math.sin(P.yaw)*0,P.z,P.y+P.ph,P.yaw+P.hy*1.0,P.hp];if(!this.last){this.last=r;this.lv=[0,0,0,0,0];return}
    const v=r.map((a,i)=>(a-this.last[i])/dt);this.last=r;const c=Math.cos(P.yaw),s=Math.sin(P.yaw);const lx=v[0]*c-v[1]*s,lz=v[0]*s+v[1]*c;
    const tgt={hx:-lx*.1-v[3]*.075,hz:-lz*.085+v[4]*.04,hy:-v[2]*.16};const S=this.sp;for(let k=0;k<4;k++){const h=dt/4;for(const a of['x','z','y']){const p='h'+a,q='v'+a;S[q]+=((clamp(tgt[p],-.9,.9)-S[p])*210-S[q]*13)*h;S[p]+=S[q]*h}
      const m=this.hem;m.vx+=((-lx*.012-v[3]*.0-m.x)*160-m.vx*11)*h;m.x+=m.vx*h;m.vz+=((-lz*.014-m.z)*160-m.vz*11)*h;m.z+=m.vz*h}}
  apply(P){const o=this.o,G=this.g,t=this.t,k=o.bulk;G.position.set(P.x,P.y,P.z);G.rotation.set(0,P.yaw,0);const sc=o.scale||1,sq=P.sq;G.scale.set(sc/Math.sqrt(sq),sc*sq,sc/Math.sqrt(sq));
    const E=(p,y,r)=>new T.Quaternion().setFromEuler(new T.Euler(p,y,r,'YXZ'));
    const an=.072,hipH=o.thigh+o.shin+an-.018;const pel=V(P.px,hipH+P.ph,P.pz);const qp=E(P.pp,P.py,P.pr),qc=qp.clone().multiply(E(P.cp,P.cy,P.cr));
    const X=V(1,0,0);const chest=pel.clone().add(V(0,o.torso*.45,0).applyQuaternion(qp)).add(V(0,o.torso*.55,0).applyQuaternion(qc));const mid=pel.clone().add(V(0,o.torso*.45,0).applyQuaternion(qp));
    const sp=u=>{const a=V().lerpVectors(pel,mid,u),b=V().lerpVectors(mid,chest,u);return a.lerp(b,u)};
    // 胴（すそは遅れて揺れる）
    const tp=[[0,.0],[.001,.128*k],[.1,.13*k],[.35,.108*k],[.68,.128*k],[.86,.135*k],[.95,.092*k],[1,.052]],td=[[0,.0],[.001,.115*k],[.1,.114*k],[.35,.082*k],[.68,.092*k],[.86,.08*k],[.95,.06*k],[1,.047]];const TR=[];
    for(let i=0;i<15;i++){const u=i/14,w=-.2+u*1.2;const qs=qp.clone().slerp(qc,clamp(u*1.15));const c=w<0?pel.clone().add(V(0,w*o.torso,0).applyQuaternion(qp)):sp(w);const he=Math.pow(1-u,2);c.x+=this.hem.x*he;c.z+=this.hem.z*he;TR.push({c,rx:prof(tp,u),rz:prof(td,u),s:X.clone().applyQuaternion(qs),t:i<2?V(0,1,0).applyQuaternion(qp):null})}
    TR[0].c=TR[1].c.clone().add(V(0,.03,0).applyQuaternion(qp));t.torso.set(TR,X);
    const sx=X.clone().applyQuaternion(qp);{const R=[];for(let i=0;i<7;i++){const u=i/6;R.push({c:pel.clone().add(V(this.hem.x*.8,lerp(-.095,.05,u),this.hem.z*.8).applyQuaternion(qp)),rx:[.03,.085,.106,.112,.112,.108,.09][i]*k,rz:[.03,.07,.084,.084,.076,.06,.04][i]*k,s:sx,t:V(0,1,0).applyQuaternion(qp)})}t.hip.set(R,X)}
    if(this.numM){const p=this.numG.attributes.position;for(let i=0;i<=6;i++)for(let j=0;j<2;j++){const a=(i/6-.5)*1.3,u=j?.34:.8;const c=sp(u),qs=qp.clone().slerp(qc,clamp(u));const rx=prof(tp,(u+.2)/1.2)+.006,rz=prof(td,(u+.2)/1.2)+.006;const v=V(-Math.sin(a)*rx,0,-Math.cos(a)*rz).applyQuaternion(qs).add(c);p.setXYZ(j*7+i,v.x,v.y,v.z)}p.needsUpdate=true}
    // 頭
    const qh=E(P.hp,P.hy,P.hr);const nb=chest.clone(),hc=nb.clone().add(V(0,o.neck,0).applyQuaternion(qc)).add(V(0,.165*o.head,.012).applyQuaternion(qh));this.head.position.copy(hc);this.head.quaternion.copy(qh);this.head.scale.set(P.hsx*o.head,P.hsy*o.head,o.head);
    {const R=[];for(let i=0;i<5;i++)R.push({c:V().lerpVectors(nb.clone().addScaledVector(V(0,-.05,0).applyQuaternion(qc),1),hc.clone().add(V(0,-.09,-.03).applyQuaternion(qh)),i/4),rx:.041*k,rz:.041*k});t.neck.set(R,X)}
    // 毛束
    for(const f of this.tufts){const b=f.stiff*1.0,S=this.sp,q=qh.clone().invert();const drag=V(S.hx,S.hy-(f.stiff>2?.55:0),S.hz).applyQuaternion(q).multiplyScalar(b*f.len*.9);const R=[];for(let i=0;i<8;i++){const u=i/7,c=f.b.clone().addScaledVector(f.d,f.len*u).addScaledVector(drag,u*u);const w=f.stiff>2?f.w*prof([[0,.45],[.3,1],[.7,.85],[1,.04]],u):f.w*Math.pow(1-u,.75);R.push({c,rx:Math.max(w,.0012),rz:Math.max(w*f.flat,.0008)})}f.tb.set(R,Math.abs(f.d.x)>.8?V(0,0,1):X)}
    // 脚
    for(const s of'LR'){const d=s=='L'?1:-1,q=s=='L'?'l':'r';const A=pel.clone().add(V(d*o.hipW*k,-.035,0).applyQuaternion(qp));const pit=P[q+'p'],yw=P[q+'w'];const qf=E(pit,yw,0);
      let B=V(P[q+'x'],P[q+'y'],P[q+'z']);// つま先立ち・かかと着地の支点
      const pv=pit>0?V(0,-.07,.105):V(0,-.07,-.05);B.add(V(0,an,0)).add(pv).sub(pv.clone().applyQuaternion(qf));
      const pole=V(Math.sin(yw)*.8+d*.1,.25,Math.cos(yw));const[K,B2]=ik(A,B,o.thigh,o.shin,pole);B=B2;const sd=V(Math.cos(yw),0,-Math.sin(yw));
      const R=[];for(let i=0;i<17;i++){const u=i/16;R.push({c:limb(A,K,B,u),rx:k*prof([[0,.03],[.2,.05],[.4,.053],[.5,.05],[.68,.052],[1,.034]],u)})}t['leg'+s].set(R,sd);
      const Q=[];for(let i=0;i<9;i++){const u=lerp(.6,1,i/8);Q.push({c:limb(A,K,B,u),rx:k*(i==0?.04:prof([[0,.061],[.1,.062],[.35,.06],[1,.043]],i/8))})}t['sock'+s].set(Q,sd);
      const W=[],end=o.long||.4;for(let i=0;i<9;i++){const u=i<8?lerp(0,end,i/7):end-.03;const c=limb(A,K,B,u);c.x+=this.hem.x*.8*i/8;c.z+=this.hem.z*.8*i/8;W.push({c,rx:k*(i==8?.05:prof([[0,.03],[.45,.08],[1,.093]],i/7)),rz:k*(i==8?.05:prof([[0,.03],[.45,.082],[1,.1]],i/7)),t:i==8?V().subVectors(K,A).normalize():null})}t['sh'+s].set(W,sd);
      const g=this.shoe[s];g.position.copy(B);g.quaternion.copy(qf);if(o.big)g.scale.setScalar(1.12);}
    // 腕
    for(const s of'LR'){const d=s=='L'?1:-1,q=s=='L'?'a':'b';const sh=chest.clone().add(V(d*o.shW*k,-.052,0).applyQuaternion(qc));const B0=chest.clone().add(V(P[q+'x'],P[q+'y'],P[q+'z']).applyQuaternion(qc));
      const pole=V(d*.55,-.35,-1).applyQuaternion(qc);const[K,B]=ik(sh,B0,o.ua,o.fa,pole);const sd=V(1,.01,.02).applyQuaternion(qc);const R=[];for(let i=0;i<15;i++){const u=i/14;R.push({c:limb(sh,K,B,u),rx:k*prof([[0,.04],[.45,.034],[.7,.034],[1,.025]],u)})}const sd2=V().crossVectors(V().subVectors(B,sh),pole).normalize();t['arm'+s].set(R,sd2);
      const W=[];const inn=chest.clone().add(V(d*o.shW*k*.55,-.05,0).applyQuaternion(qc));for(let i=0;i<8;i++){const u=i<7?lerp(-.0,.33,(i-1)/6):.30;const c=i==0?inn:limb(sh,K,B,u);W.push({c,rx:k*(i==7?.036:i==0?.05:lerp(.05,.061,i/6)),t:i==7?V().subVectors(K,sh).normalize():null})}t['sl'+s].set(W,sd2);
      const h=this.hand[s],dir=V().subVectors(B,K).normalize();h.position.copy(B).addScaledVector(dir,.022);h.quaternion.setFromUnitVectors(V(0,-1,0),dir);const op=P[q+'o']>.5;h.fist.visible=!op;h.open.visible=op;}
    drawFace(this.fg,{eyeL:P.eyeL,eyeR:P.eyeR,gx:P.gx,gy:P.gy,by:P.brow,bs:P.bs,mo:P.mo,mw:P.mw,smile:P.smile,wavy:P.wavy,happy:P.happy,shock:P.shock,squeeze:P.squeeze,blush:P.blush,sweat:P.sweat},o.face);this.ft.needsUpdate=true;}
}
// ---- 時間とイージング ----
export const ez={lin:x=>x,io:x=>x*x*(3-2*x),in:x=>x*x*x,out:x=>1-Math.pow(1-x,3),
  back:x=>{const c=1.9;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)},           // 行き過ぎて戻る
  snap:x=>x<.35?.08*ez.io(x/.35):.08+.92*(1-Math.pow(1-(x-.35)/.65,4)),            // 溜めてから一気に
  el:x=>x>=1?1:1-Math.exp(-5.2*x)*Math.cos(x*11),hold:x=>x<1?0:1};
// keys: [[時刻, {変えたい値}, イージング], ...]
export function seq(keys,t,lag={}){const out={...BASE};const st={};
  for(const[tk,p]of keys)for(const k in p)(st[k]??=[]).push(tk);
  for(const k in st){const tt=t-(lag[k]||0);let pv=BASE[k]??0,pt=-1e9;for(const[tk,p,e]of keys){if(!(k in p))continue;if(tt>=tk){pv=p[k];pt=tk;continue}
      const s0=p._d!=null?tk-p._d:pt;out[k]=pt==-1e9&&p._d==null?p[k]:pv+(p[k]-pv)*ez[e||'io'](clamp((tt-s0)/Math.max(tk-s0,1e-4)));pt=null;break}if(pt!==null)out[k]=pv}
  return out}
export const mix=(a,b,w)=>{const o={...a};for(const k in b)o[k]=(k in a)?lerp(a[k],b[k],w):b[k];return o};
// 走り（ph:歩数の位相0-1、st:歩幅、a:勢い）
export function run(ph,st=.5,a=1,o={}){const p={};const leg=(q,f)=>{f=((f%1)+1)%1;const S=.38;let z,y=0,pi=0;if(f<S){const u=f/S;z=lerp(st*.5,-st*.55,u);pi=u<.2?-.35*(1-u/.2):u>.55?.85*(u-.55)/.45:0}else{const u=(f-S)/(1-S);z=lerp(-st*.55,st*.5,ez.io(u))+Math.sin(u*Math.PI)*.04;y=Math.sin(Math.pow(u,.8)*Math.PI)*.23*a;pi=lerp(.85,-.35,ez.io(u))+Math.sin(u*Math.PI)*.45*a}
    p[q+'z']=z;p[q+'y']=y;p[q+'p']=pi*a;p[q+'x']=q=='l'?.05:-.05;p[q+'w']=0};leg('l',ph);leg('r',ph+.5);
  const w=Math.cos((ph-.02)*2*Math.PI),b=Math.cos((ph-.19)*4*Math.PI);p.ph=-.035-.034*a*b;p.y=Math.max(0,-b)*.045*a;p.sq=1-.035*a*b;p.pp=.2*a;p.py=-.22*w*a;p.cy=.45*w*a;p.cp=.05;p.pr=.05*Math.sin(ph*2*Math.PI);p.hp=.02+.05*b*a;p.hr=-.03*w;
  const wl=Math.cos((ph-.05)*2*Math.PI);p.ax=.2;p.az=.03-.25*wl*a;p.ay=-.2+.07*Math.abs(wl)*a+(wl<0?.05:0);p.bx=-.2;p.bz=.03+.25*wl*a;p.by=-.2+.07*Math.abs(wl)*a+(wl>0?.05:0);return{...p,...o}}
export const ball=(scene)=>{ // 5角形模様のセル風ボール
  const g=new T.IcosahedronGeometry(.115,5),w=weld(g);const phi=(1+Math.sqrt(5))/2,vs=[];for(const a of[-1,1])for(const b of[-phi,phi]){vs.push([0,a,b],[a,b,0],[b,0,a])}
  const m=new T.ShaderMaterial({uniforms:{L:{value:LIGHT},P:{value:vs.map(v=>V(...v).normalize())}},vertexShader:`varying vec3 n,o;void main(){o=normalize(position);n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 L,P[12];varying vec3 n,o;void main(){float a=-1.,b=-1.;for(int i=0;i<12;i++){float d=dot(normalize(o),P[i]);if(d>a){b=a;a=d;}else if(d>b)b=d;}float k=smoothstep(0.,.04,dot(normalize(n),L));vec3 c=mix(vec3(.70,.76,.90),vec3(1.),k);float seam=1.-smoothstep(.008,.018,a-b);c=mix(c,vec3(.35,.38,.5),seam*step(a,.95));c=mix(c,mix(vec3(.10,.10,.2),vec3(.18,.18,.3),k),step(.935,a));gl_FragColor=vec4(c,1.);}`});
  const G=new T.Group(),q=new T.Group();part(q,w,m,'#2a2030',1);G.add(q);G.q=q;scene.add(G);
  // 伸び（速度方向）とつぶれ
  G.set=(x,y,z,roll,dir=0,st=1)=>{G.position.set(x,y,z);G.rotation.set(0,dir,0);G.scale.set(1/Math.sqrt(st),1/Math.sqrt(st),st);q.rotation.set(roll,0,0)};return G};
export{part as addPart,ell,weld,warp,merge,C};
