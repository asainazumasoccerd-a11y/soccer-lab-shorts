// 描画の基本部品（プラスチック風の素材・輪郭線・影・ボール・時間とイージング）。キャラクター本体は block.js
import * as T from 'three';
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t;
export const LIGHT=V(.55,1,.45).normalize();
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const C=h=>{const n=parseInt(h.slice(1),16);return new T.Color((n>>16)/255,((n>>8)&255)/255,(n&255)/255)};
export const col=C;
// ---- 素材 ----
export const boil={value:0}, LW={value:1};
// 画面全体の色（必殺技風の場面で世界を暗くする）・逆光のふち光・人物ごとの単色シルエット
export const MOOD={c:{value:new T.Color(1,1,1)},a:{value:0}}, RIM={d:{value:new T.Vector2(-.8,.6)},c:{value:new T.Color(1,1,1)},a:{value:.55}};
// 見えている範囲だけ明るく、ほかは暗くする（目の位置・向き・視野の広さ・届く距離＋「見て覚えた」2か所）
export const VIS={vF:{value:0},vE:{value:new T.Vector2()},vD:{value:new T.Vector2(0,1)},vH:{value:.2},vR:{value:60},vG:{value:.34},vS:{value:new T.Vector4(0,0,0,0)},vM:{value:new T.Vector3()},vN:{value:new T.Vector3()}};
export const SEE=`uniform float vF,vH,vR,vG;uniform vec4 vS;uniform vec2 vE,vD;uniform vec3 vM,vN;
  vec3 see(vec3 c,vec3 w){if(vF<.001)return c;vec2 d=w.xz-vE;float l=length(d);float a=acos(clamp(dot(d/max(l,1e-3),vD),-1.,1.));
  float v=(1.-smoothstep(vH*.80,vH,a))*(1.-smoothstep(vR*.80,vR,l));v=max(v,1.-smoothstep(.45,.80,l));
  v=max(v,vM.z*(1.-smoothstep(.85,1.25,distance(w.xz,vM.xy))));v=max(v,vN.z*(1.-smoothstep(.85,1.25,distance(w.xz,vN.xy))));
  if(vS.z>0.)v=1.-smoothstep(.72,1.05,length((gl_FragCoord.xy-vS.xy)/vS.zw)); // 選手視点では、画面上のだ円が「見えている所」
  float u=dot(c,vec3(.3,.59,.11));return mix(c,mix(vec3(.045,.06,.105)+vec3(.55,.68,1.)*u*vG,min(c*1.05,vec3(1.)),v),vF);}`;
export const seeBasic=m=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,VIS);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wS;').replace('#include <project_vertex>','#include <project_vertex>\nwS=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wS;'+SEE).replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.rgb=see(gl_FragColor.rgb,wS);')};return m};
export const setSil=x=>{SIL=x||NOSIL};export const mkSil=()=>({c:{value:new T.Color(1,.1,.15)},l:{value:new T.Color(1,.8,.4)},a:{value:0}}),NOSIL=mkSil();let SIL=NOSIL;
export function toon(fill,shade,{face=null,back=null,side=null,ctr=[0,0],size=[.46,.46],hs=null,thr=.06}={}){
  return new T.ShaderMaterial({uniforms:{...VIS,a:{value:C(fill)},b:{value:C(shade)},L:{value:LIGHT},map:{value:face},hasMap:{value:face?1:0},map2:{value:back},hasBack:{value:back?1:0},map3:{value:side},sideOn:{value:0},ctr:{value:new T.Vector2(...ctr)},size:{value:new T.Vector2(...size)},hs:{value:hs?V(...hs):V(1,1,1)},pl:{value:hs?1:0},thr:{value:thr},MC:MOOD.c,MA:MOOD.a,RD:RIM.d,RC:RIM.c,RA:RIM.a,SC:SIL.c,SL:SIL.l,SA:SIL.a},
  vertexShader:`varying vec3 n,vn,op,on,wS;void main(){wS=(modelMatrix*vec4(position,1.)).xyz;op=position;on=normal;n=normalize(mat3(modelMatrix)*normal);vn=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 a,b,L,MC,RC,SC,SL,hs;uniform vec2 RD,ctr,size;uniform float sideOn,hasMap,hasBack,pl,thr,MA,RA,SA;uniform sampler2D map,map2,map3;varying vec3 n,vn,op,on,wS;${SEE}
  void main(){float d=dot(normalize(n),L);float k=smoothstep(thr-.012,thr+.012,d),k2=smoothstep(thr-.52,thr-.49,d);
  vec3 c=mix(mix(b*vec3(.72,.70,.86),b,k2),a,k);vec3 o=normalize(on);vec2 u=(op.xy-ctr)/size+.5;
  if(hasMap>.5&&o.z>.5){vec4 t=texture2D(map,u);c=mix(c,t.rgb/max(t.a,.001)*(k*.12+.88),t.a);}
  if(sideOn>.5&&abs(o.x)>.5){vec4 t=texture2D(map3,vec2(op.z/size.x+.5,u.y));c=mix(c,t.rgb/max(t.a,.001)*(k*.12+.88),t.a);}
  if(hasBack>.5&&o.z<-.5){vec4 t=texture2D(map2,vec2(1.-u.x,u.y));c=mix(c,t.rgb/max(t.a,.001)*(k*.2+.8),t.a);}
  if(pl>.5){ // 射出成形の樹脂：面取りの角が白く光り、面の上端に細い映り込みが入る
    float ed=1.-max(abs(o.x),max(abs(o.y),abs(o.z)));c=mix(c,mix(a,vec3(1.),.62),smoothstep(.05,.22,ed)*(.25+.55*k)*smoothstep(-.2,.35,n.y));
    vec3 q=(op-vec3(ctr,0.))/hs;float sx=abs(o.x)>.7?q.z:q.x;float side=step(abs(o.y),.5);float w1=step(.66,q.y)*step(q.y,.78)*step(-.74,sx)*step(sx,.10),w2=step(.66,q.y)*step(q.y,.78)*step(.24,sx)*step(sx,.40);
    if(hasMap<.5||o.z<.5)c=mix(c,vec3(1.),(w1+w2)*side*(.08+.14*k));}
  vec3 m=normalize(vn);float f=1.-m.z;float rm=smoothstep(.60,.63,f)*smoothstep(.30,.34,dot(m.xy/max(length(m.xy),1e-3),normalize(RD)));
  c=mix(c,c*MC,MA);c=mix(c,RC,rm*RA*mix(1.,.45,pl));c=mix(c,SC*(.45+.9*f),SA);
  gl_FragColor=vec4(see(c,wS),1.);}`});
}
const outlineMat=(color,w=1)=>new T.ShaderMaterial({side:T.BackSide,uniforms:{...VIS,c:{value:C(color)},w:{value:w},boil,LW,SL:SIL.l,SA:SIL.a},
  vertexShader:`uniform float w,boil,LW;varying vec3 wS;void main(){wS=(modelMatrix*vec4(position,1.)).xyz;vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);
  float s=1.15;
  float d=clamp(-p.z,1.,9.);p.xyz+=n*w*LW*s*(.0036+.00105*d);p.z-=.012;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`uniform vec3 c,SL;uniform float SA;varying vec3 wS;${SEE} void main(){gl_FragColor=vec4(see(mix(c,SL,SA),wS),1.);}`});
export const shadowMat=new T.ShaderMaterial({transparent:true,depthWrite:false,stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,stencilZPass:T.ReplaceStencilOp,uniforms:{L:{value:LIGHT}},
  vertexShader:`uniform vec3 L;void main(){vec4 p=modelMatrix*vec4(position,1.);float y=max(p.y,0.);p.xyz-=L*(y/L.y);p.y=.012;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`void main(){gl_FragColor=vec4(.10,.16,.20,.42);}`});
export function part(group,geo,mat,line='#3a2530',w=1,shadow=true){
  const g=new T.Group(),m=new T.Mesh(geo,mat);m.frustumCulled=false;g.add(m);
  if(line){const o=new T.Mesh(geo,outlineMat(line,w));o.frustumCulled=false;g.add(o);}
  if(shadow){const s=new T.Mesh(geo,shadowMat);s.frustumCulled=false;s.renderOrder=2;g.add(s);}
  group.add(g);return g;
}
function ell(x,y,z,seg=14){const g=new T.SphereGeometry(1,seg*1.4|0,seg);g.scale(x,y,z);return weld(g)}
function weld(g){ // 継ぎ目の頂点をまとめて線の割れを防ぐ
  const p=g.attributes.position,map=new Map(),idx=[],np=[];const src=g.index?g.index.array:[...Array(p.count).keys()];
  for(const i of src){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e5)).join();if(!map.has(k)){map.set(k,np.length/3);np.push(p.getX(i),p.getY(i),p.getZ(i))}idx.push(map.get(k))}
  const o=[];for(let i=0;i<idx.length;i+=3)if(idx[i]!=idx[i+1]&&idx[i+1]!=idx[i+2]&&idx[i]!=idx[i+2])o.push(idx[i],idx[i+1],idx[i+2]);
  const r=new T.BufferGeometry();r.setAttribute('position',new T.Float32BufferAttribute(np,3));r.setIndex(o);r.computeVertexNormals();return r;}
function warp(g,f){const p=g.attributes.position,v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);f(v);p.setXYZ(i,v.x,v.y,v.z)}g.computeVertexNormals();return g}
function merge(gs){let n=0;const P=[],I=[];for(const g of gs){P.push(...g.attributes.position.array);I.push(...Array.from(g.index.array,i=>i+n));n+=g.attributes.position.count}const r=new T.BufferGeometry();r.setAttribute('position',new T.Float32BufferAttribute(P,3));r.setIndex(I);r.computeVertexNormals();return r}
// ---- ポーズの初期値 ----
export const BASE={x:0,z:0,y:0,yaw:0, px:0,ph:0,pz:0, pp:0,py:0,pr:0, cp:0,cy:0,cr:0, hp:0,hy:0,hr:0,
  lx:.075,ly:0,lz:0,lp:0,lw:.15, rx:-.075,ry:0,rz:0,rp:0,rw:-.15,
  ax:.215,ay:-.34,az:.06,ao:0, bx:-.215,by:-.34,bz:.06,bo:0, sq:1,hsx:1,hsy:1,
  eyeL:1,eyeR:1,gx:0,gy:0,brow:0,bs:0,mo:0,mw:0,smile:.6,wavy:0,happy:0,shock:0,squeeze:0,blush:.35,sweat:0,teeth:0,gloom:0,glow:0,dirt:0,pop:0,popr:0};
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
  const m=new T.ShaderMaterial({uniforms:{...VIS,L:{value:LIGHT},P:{value:vs.map(v=>V(...v).normalize())}},vertexShader:`varying vec3 n,o,wS;void main(){wS=(modelMatrix*vec4(position,1.)).xyz;o=normalize(position);n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 L,P[12];varying vec3 n,o,wS;${SEE} void main(){float a=-1.,b=-1.;for(int i=0;i<12;i++){float d=dot(normalize(o),P[i]);if(d>a){b=a;a=d;}else if(d>b)b=d;}float k=smoothstep(0.,.04,dot(normalize(n),L));vec3 c=mix(vec3(.70,.76,.90),vec3(1.),k);float seam=1.-smoothstep(.008,.018,a-b);c=mix(c,vec3(.35,.38,.5),seam*step(a,.95));c=mix(c,mix(vec3(.10,.10,.2),vec3(.18,.18,.3),k),step(.935,a));gl_FragColor=vec4(see(c,wS),1.);}`});
  const G=new T.Group(),q=new T.Group();part(q,w,m,'#2a2030',1);G.add(q);G.q=q;scene.add(G);
  // 伸び（速度方向）とつぶれ
  G.set=(x,y,z,roll,dir=0,st=1)=>{G.position.set(x,y,z);G.rotation.set(0,dir,0);G.scale.set(1/Math.sqrt(st),1/Math.sqrt(st),st);q.rotation.set(roll,0,0)};return G};
export{part as addPart,ell,weld,warp,merge,C};