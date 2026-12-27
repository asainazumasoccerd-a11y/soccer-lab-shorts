// #12「どう思う？」で固まる回。外部画像は使わず、cast.js の線と面だけで描く。
const ICE='#8fd0f0',say=(id,o=.1)=>time>T0[id]-.02&&time<T0[id]+D[id]?Math.max(o,env(id)):null;
const E1=id=>T0[id]+D[id];

// ---- 氷 ---- f:0..1 下からのぼる高さ  s:モゴの大きさ
function ice(x,y,s,f,cr=0){if(f<=0)return;at(x,y,s,0,()=>{const top=lerp(20,-330,f);
  const P=[[-205,16],[-222,-90],[-196,-190],[-208,-262],[-120,-322],[-20,-300],[70,-330],[176,-282],[206,-200],[190,-110],[218,-40],[200,18]];
  c.save();c.beginPath();if(f>=1)c.rect(-300,-400,600,440);else{c.moveTo(-300,40);c.lineTo(-300,top)}if(f<1)for(let i=0;i<=12;i++)c.lineTo(-300+i*50,top+(i%2?-20:16));if(f<1){c.lineTo(300,40);c.closePath()}c.clip();
  c.beginPath();P.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();ink('rgba(150,214,246,.36)',0);
  c.save();c.clip();c.fillStyle='rgba(255,255,255,.5)';for(const[a,w]of[[-190,34],[-130,14],[110,22]]){c.beginPath();c.moveTo(a,-340);c.lineTo(a+w,-340);c.lineTo(a+w-70,40);c.lineTo(a-70,40);c.fill()}c.restore();
  c.beginPath();P.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();ink(null,9,'#4f93bf');
  line([[-120,-316],[-150,-236]],6,'#eefaff');line([[-150,-236],[-204,-256]],6,'#eefaff');line([[174,-278],[138,-214]],6,'#eefaff');line([[138,-214],[202,-198]],6,'#eefaff');
  if(cr>0){c.lineWidth=7;c.strokeStyle='#fff';c.lineJoin='round';for(const pts of[[[0,20],[20,-50],[-24,-96],[18,-150],[-8,-210]],[[-24,-96],[-90,-120],[-120,-180]],[[18,-150],[90,-160],[140,-220]],[[20,-50],[96,-60],[150,-20]]]){const n=pts.length*cr;c.beginPath();pts.forEach((p,i)=>i<n&&(i?c.lineTo(...p):c.moveTo(...p)));c.stroke()}}
  c.restore();
  if(f<1){c.beginPath();c.moveTo(-205,top+10);for(let i=1;i<=8;i++)c.lineTo(-205+i*51,top+(i%2?-22:14));c.lineWidth=8;c.strokeStyle='#e9f8ff';c.stroke()}})}
function shards(x,y,t0,n=16){const u=pr(time,t0,.9);if(u<=0||u>=1)return;for(let i=0;i<n;i++){const a=hash(i)*Math.PI*2,r=out(u)*(260+hash(i+40)*330);alpha(1.6*(1-u),()=>at(x+Math.cos(a)*r,y+Math.sin(a)*r*.8+u*u*420,.5+hash(i+9),a+u*7,()=>{c.beginPath();c.moveTo(-26,-16);c.lineTo(24,-26);c.lineTo(30,18);c.lineTo(-10,28);c.closePath();ink('#c4ebff',7,'#4f93bf')}))}}
const snow=(a)=>alpha(a,()=>{for(let i=0;i<26;i++){const y=(hash(i)*1700+time*(90+hash(i+5)*130))%1750+100;c.fillStyle='#fff';c.beginPath();c.arc(hash(i+77)*1080+Math.sin(time*2+i)*22,y,5+hash(i+3)*7,0,7);c.fill()}});

// ---- ことばの子（まだ口から出ていない言葉） ----
const KO=[['ここが気になる','#ffb5a6'],['でも…','#c9b6ee'],['いいと思う','#a9e6d2'],['ちがうかも','#b4cdf4'],['えっと','#ffe08a'],['あの件は？','#ffc9dd'],['じつは…','#d6e59a']];
function koto(i,o={}){const[s,col]=KO[i],sz=56;c.font=`800 ${sz}px MR`;const w=c.measureText(s).width/2+42,sq=o.sq||0;c.save();c.scale(1+sq*.12,1-sq*.14);
  for(const d of[-1,1])blob(d*w*.4,54+(o.run?Math.max(0,Math.sin(time*18+d*1.57+i))*-14:0),17,13,mix(col,'#8a5a50',.25),{lw:6});
  curve(sup(0,-14,w,72,3.4,22),true,i*7+90,1.3);ink(col,8);txt(s,0,-42,sz,INK);
  const e=o.eye||'dot';for(const d of[-1,1]){if(e=='tight')line(d<0?[[-36,2],[-20,10],[-36,18]]:[[36,2],[20,10],[36,18]],6);else if(e=='happy')line([[d*28-11,14],[d*28,4],[d*28+11,14]],6);else{c.fillStyle='#43292b';c.beginPath();c.ellipse(d*28,9,8,10,0,0,7);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(d*28-2,5,3.4,0,7);c.fill()}}
  e=='tight'?line([[-10,24],[0,18],[10,24]],6):e=='happy'?(blob(0,24,10,9,'#d9605a',{lw:5})):line([[-9,20],[0,26],[9,20]],6);c.restore()}

// ---- しおり ----
function shiori(o={}){line([[0,-318],[-26,-380],[10,-430],[-14,-486]],14,'#e8806f');box(-215,-330,430,640,34,'#fffaf0',{lw:10});c.fillStyle=MINT;c.fillRect(-206,-268,412,64);c.fillRect(-206,226,412,44);
  blob(0,-298,15,15,'#fff1cf',{lw:7});if(o.blank){txt('?',0,20,230,'#cdbfb2');return}
  txt('ことばのしおり',0,-235,42,INK);txt('少し、',0,-110,84);txt('考えたい',0,2,84);txt('です。',0,114,84);at(0,268,.26,0,()=>body({eye:'happy',legs:false,armL:null,armR:null,dots:null}))}

// ---- 会議の部屋 ----
const MY=1420;
function meet(o={}){const cold=o.cold||0,wall=mix('#e4f1ea','#8fa9cf',cold),dk=mix('#d4e8de','#819cc4',cold),ln=mix('#a58f80','#4a5a86',cold);
  c.fillStyle=wall;c.fillRect(-300,-300,W+600,H+600);c.fillStyle=dk;for(let i=-2;i<14;i++)c.fillRect(i*120,-300,46,1700);
  c.fillStyle=mix('#f3d3ad','#7c86b4',cold);c.fillRect(-300,1160,W+600,1100);line([[-300,1160],[300,1158],[800,1162],[1400,1160]],8,ln);
  box(110,655,590,350,22,mix('#ffffff','#c9d8ee',cold),{st:ln,lw:13});
  line([[165,930],[260,860],[350,890],[450,790]],10,'#7fd0ba');line([[430,790],[452,788],[454,812]],10,'#7fd0ba');for(let i=0;i<3;i++)line([[500,790+i*56],[640-i*26,790+i*56]],9,'#c3b7ad');txt('つぎの企画',300,722,50,INK);
  if(o.note){const n=clamp(o.note);c.save();c.beginPath();c.rect(400,680,300*n,110);c.clip();at(570,728,1,-.03,()=>txt('気になる点',0,0,46,'#e8604c'));c.restore();}
  const lk=o.stare?1:0;
  kaku({x:868,y:1130,s:.98,eye:'dot',mouth:o.kaku??'smile',look:lk?[-14,12]:[0,0],armL:o.point?-30:25,armR:25,...o.k});
  pico({x:150,y:MY,s:1,dots:null,eye:o.pe||'dot',mouth:o.pm||'smile',look:lk?[-22,-4]:[0,0],armL:20,armR:20});
  powa({x:930,y:MY,s:1,eye:o.we||'dot',mouth:o.wm||'smile',look:lk?[22,-4]:[0,0],armL:20,armR:20})}
function table(cold=0){const a=mix('#e9b98a','#6d76a8',cold),b=mix('#cf9a6c','#59628f',cold);
  c.fillStyle=b;c.beginPath();c.ellipse(540,1590,690,170,0,0,7);c.fill();c.fillRect(-150,1535,1400,60);blob(540,1535,690,165,a,{lw:9,k:30});
  for(const[x,y,r]of[[250,1530,-.12],[545,1575,.02],[830,1530,.12]])at(x,y,1,r,()=>{box(-78,-34,156,72,8,'#fffaf0',{lw:6});line([[-50,-12],[44,-12]],5,'#c3b7ad');line([[-50,10],[20,10]],5,'#c3b7ad')});
  for(const x of[390,700])at(x,1500,1,0,()=>{box(-26,-44,52,56,12,MINT,{lw:7})})}
const spot=a=>alpha(a,()=>{c.fillStyle='rgba(30,34,80,.5)';c.beginPath();c.rect(-300,-300,W+600,H+600);c.moveTo(440,-300);c.lineTo(180,1470);c.lineTo(900,1470);c.lineTo(640,-300);c.closePath();c.fill('evenodd');c.fillStyle='rgba(255,250,210,.16)';c.beginPath();c.moveTo(440,-300);c.lineTo(180,1470);c.lineTo(900,1470);c.lineTo(640,-300);c.fill()});
function ask(t0,t1){const a=pop(pr(time,t0-.18,.35))*(1-pr(time,t1-.12,.12));if(a>0)at(700,400,Math.max(.001,a),0,()=>msg(['モゴさんは、','どう思う？'],200,-190,{size:104,right:1}))}
const cam=(z,x,y,f)=>{c.save();c.translate(x,y);c.scale(z,z);c.translate(-x,-y);f();c.restore()};

// 1 指名されて、こおる
function sAsk(){const t=time,fz=T0.m1+.12,f=out(pr(t,fz,.38)),cold=f*.8,z=1+.05*out(pr(t,0,.5))+.2*out(pr(t,fz-.05,.35))+.02*pr(t,fz,4);
  cam(z,540,1330,()=>{c.translate(boing(t,fz+.3,12),0);meet({cold,stare:t>.75,kaku:say('k1')||'smile',point:t<fz,pe:'big',we:'big',pm:t>.75?'o':'smile',wm:t>.75?'o':'smile'});spot(pr(t,fz-.1,.15));
    const sh=f>=1?Math.sin(t*60)*2.2:0,ic=pr(f,.3,.7);mogo({ph:.5,x:540+sh,y:MY,s:1.4,eye:t<.75?'dot':'big',mouth:t<.75?'smile':f>0?'wave':'o',look:f>0?[0,0]:[14,-12],armL:f>0?-25:20,armR:f>0?-25:20,dots:t<.75?'idle':f>0?null:'burst',col:mix(BODY,'#e8f6ff',ic),col2:mix(BODY2,'#bfe2f5',ic),blush:1-ic});
    ice(540+sh,MY,1.4,f);table(cold)});
  snow(f*.9);ask(.02,T0.m1);voice('カチーン',250,880,fz+.1,1.5,-.14,96);
  cap('急に聞かれて、\n*頭が、まっしろ*',T0.n1,T0.n3-.4,{night:1,size:104,y:250})}

// 2 口の手前で、つまる
const JAM=[[540,1095,0],[250,1010,-.12],[815,1000,.1],[330,850,.08],[745,840,-.08],[540,690,.03],[540,940,-.04]];
function inside(){c.fillStyle='#f6bf62';c.fillRect(0,0,W,H);c.fillStyle='#ffdf8f';c.beginPath();c.ellipse(540,900,640,760,0,0,7);c.fill();c.fillStyle='#ffe9ae';c.beginPath();c.ellipse(540,860,520,610,0,0,7);c.fill();
  c.fillStyle='#e9a94e';c.fillRect(0,1190,W,800);line([[0,1190],[400,1192]],9);line([[680,1192],[1080,1190]],9);
  curve([[400,1180],[430,1290],[425,1420],[655,1420],[650,1290],[680,1180]],false,4);ink('#fffbe6',10);c.fillStyle='#ffe9ae';c.fillRect(412,1165,256,24);
  at(540,1500,1,0,()=>{curve([[-230,-70],[0,-40],[230,-70],[170,60],[0,110],[-170,60]],true,8);ink('#d9605a',10);txt('おくち',0,20,58,'#fffaf0',{st:'#8d3a38',lw:12})})}
function sJam(){const t=time,a=T0.n3-.35;inside();const sh=t>a+1.1?1:0;
  [5,3,4,1,2,6,0].forEach((i,k)=>{const u=out(pr(t,a+.1+k*.1,.55)),[x,y,r]=JAM[i],sx=x+(x<540?-900:x>540?900:0),sy=x==540?-250:y-150,pu=sh*Math.sin(t*15+i*2);at(lerp(sx,x,u)+pu*(x<540?7:x>540?-7:3),lerp(sy,y,u)+pu*(i==0?12:7)-(u<1?Math.abs(Math.sin(t*16+i))*30:0),i==0?1.05:1,r+pu*.025,()=>koto(i,{eye:sh?'tight':'happy',run:u<1,sq:sh*(.5+.5*Math.sin(t*15+i))}))});
  voice('むぐぐ…',250,1300,T0.m2-.05,1.1,-.1,86);
  cap('言葉がいっぺんに\n出ようとして…',T0.n3,E1('n3')-1.15,{size:98,y:250});cap('*つまってしまった*',E1('n3')-1.15,T0.m3-.4,{size:104,y:330})}

// 3 「とくにないです」
function sNone(){const t=time,go=t>T0.k2-.05,m=pr(t,T0.k2+.2,.9);cam(1.06,540,1300,()=>{meet({cold:.45*(1-m),stare:!go,kaku:say('k2')||'smile',pe:'dot',we:'dot',pm:go?'flat':'smile'});
    const sq=io(m)*.55;mogo({x:540,y:MY,s:1.4,sq,eye:m>.3?'wet':'big',mouth:say('m3')||'wave',brow:1,look:[Math.sin(t*9)*(m?0:12),0],armL:30+sq*30,armR:30+sq*30,dots:null,tear:m>.5?.8:0});ice(540,MY,1.4,.62*(1-io(m)));table(.45*(1-m))});
  const a=pop(pr(t,T0.m3,.3))*(1-pr(t,T0.k2-.22,.15));if(a>0)at(540,480,Math.max(.001,a),0,()=>msg(['と、とくに、','ないです…'],-330,-210,{size:96,col:BODY}));
  const b=pop(pr(t,T0.k2,.3));if(b>0)at(700,470,b,0,()=>msg(['では、次へ'],200,-150,{size:92,right:1}))}

// 4 夜になってから、出てくる
function futon(sq=0,f={}){const t=time;mogo({x:470,y:FLOOR+20,s:1.35,sq,armL:null,armR:null,dots:null,...f});at(470,FLOOR+40,1,0,()=>{const w=285;curve([[-w,-118],[-120,-100],[0,-112],[120,-100],[w,-118],[w+60,40],[120,56],[0,44],[-120,56],[-w-60,40]],true,3,2);ink('#9fd8cf',9);for(const[x,y]of[[-215,-45],[-105,-15],[0,-50],[105,-15],[215,-45]])blob(x,y,15,15,'#fff6df',{lw:0})})}
function sNight(){const t=time;room(1,.12);const w=T0.m4-.15,on=t>w;shadow(470,FLOOR+90,360,.25);
  futon(on?0:.28+Math.sin(t*2)*.03,on?{eye:t<E1('m4')?'big':'half',mouth:say('m4')||(t<E1('m4')?'o':'wave'),look:[0,-10],brow:t>E1('m4')?-.6:0}:{eye:'sleep',mouth:'flat'});
  if(!on)for(let i=0;i<3;i++){const u=(t*.5+i/3)%1;alpha(Math.sin(u*Math.PI),()=>txt('z',650+u*60,1030-u*170,46+u*30,'#fffaf0',{st:'#332c60',lw:12}))}
  [[0,300,640],[2,720,560],[5,790,790],[6,230,860]].forEach(([i,x,y],k)=>{const u=pr(t,w+.15+k*.42,.6);if(u>0){const e=out(u);at(lerp(470,x,e)+Math.sin(t*2+k)*10,lerp(1050,y,e)+Math.sin(t*2.4+k*2)*12,lerp(.2,.95,pop(u)),Math.sin(t*1.7+k)*.06,()=>koto(i,{eye:'happy'}))}});
  cap('なのに、*夜になると*…',T0.n4,T0.m4-.1,{night:1,size:92,y:280});cap('あ！ あれ、\n*言えばよかった…！*',T0.m4,E1('m4')+.35,{night:1,size:100,y:230});cap('出てくるんですよね。\n*今ごろ。*',T0.n5,T0.p1-.55,{night:1,size:92,y:230})}

// 5 ピコと、しおり
function sPico(){const t=time,g=T0.n7-.45;if(t<g){room(1,.35);
    const u=pop(pr(t,T0.p1-.55,.5));c.save();c.beginPath();c.rect(560,300,520,630);c.clip();pico({x:800,y:lerp(1190,990,u),s:.92,eye:'happy',mouth:say('p1')||'smile',armL:-30,armR:-70+Math.sin(t*9)*12});c.restore();
    box(655,925,320,34,12,'#8a6aa8',{st:'#2f2a5a',lw:9});shadow(470,FLOOR+90,360,.25);futon(0,{eye:t>T0.p1+1.3?'dot':'big',mouth:t>T0.p1+1.3?'smile':'o',look:[18,-16]});
    const f=io(pr(t,T0.p1+.1,1.1));at(lerp(700,470,f),lerp(840,800,f)-Math.sin(f*Math.PI)*120,lerp(.12,.52,f),Math.sin(t*3)*.08-(1-f)*2,()=>shiori());
    cap('「これ、使ってみて」',T0.p1,T0.p1+1.45,{night:1,size:92,y:280});cap('「ピコも、\n*よく固まるから*」',T0.p1+1.5,g-.1,{night:1,size:96,y:230})}
  else{plain('#dff3ea','#cfeadf');const a=pop(pr(t,g,.5));for(let i=0;i<7;i++)spark([110,970,140,950,200,880,540][i],[700,640,1120,1080,1420,1440,590][i]+Math.sin(t*3+i)*14,.9+.3*Math.sin(t*5+i));
    at(540,1040,lerp(.5,1.22,a),Math.sin(t*2)*.025,()=>shiori());cap('答えるかわりに、\n先に*時間をもらう*',T0.n7,T0.k3-.35,{size:92,y:230})}}

// 6 もう一度
function sTry(){const t=time,cr=T0.m5+D.m5*.62,br=E1('m5')+.1,up=out(pr(t,T0.k3+D.k3*.8,.8))*.58,f=t<br?up:0,cold=(t<br?up:up*(1-pr(t,br,.6)))*.8,talk=say('m5');
  cam(1+.07*io(pr(t,T0.m5-.6,1)),540,1330,()=>{c.translate(boing(t,br,12),0);meet({cold,stare:t>T0.k3+.7,kaku:say('k3')||say('k4')||'smile',pe:t>br?'happy':'dot',we:'dot',point:t<T0.k3+1.5});
    const hold=pop(pr(t,T0.m5-.55,.45));
    const sh=t<T0.m5&&f>.3?Math.sin(t*60)*2:0;mogo({x:540+sh,y:MY,s:1.4,eye:t>br?'happy':t>T0.m5-.5?'dot':'big',mouth:talk||(t>br?'smile':t>T0.m5-.5?'flat':'wave'),brow:t<T0.m5-.5&&f>.1?1:0,armL:20,armR:t>T0.m5-.55?-40:20,dots:t>br?'burst':t>T0.m5-.6&&t<T0.m5?'type':'idle',look:t<T0.m5-.5?[10,-10]:[0,-4]});
    ice(540+sh,MY,1.4,f,pr(t,cr,.9));if(hold>0)at(790,1225,.4*hold,.12+Math.sin(t*4)*.03,()=>shiori());shards(540,1330,br);table(cold)});
  ask(T0.k3,E1('k3')+.35);
  const s=['少し考えたいです。','最後にもう一度、','聞いてもらえますか？'],st=[0,.33,.62];if(t>T0.m5-.1&&t<T0.k4-.12){const ls=s.map((l,i)=>typed(l,T0.m5+D.m5*st[i],13)).filter(Boolean);if(ls.length)at(540,430,pop(pr(t,T0.m5-.05,.35))+.001,0,()=>msg(ls,-430,-230,{size:74,w:860,col:BODY}))}
  const b=pop(pr(t,T0.k4-.05,.3));if(b>0)at(700,470,b,0,()=>msg(['では、最後に'],200,-150,{size:92,right:1}))}

// 7 ひとつだけ選ぶ → 言う
function sPick(){const t=time,a=T0.n8-.35,pk=T0.n8+D.n8*.45;inside();const L2=[[540,1010],[215,850],[850,850],[215,690],[850,690],[540,610],[540,770]];
  [5,6,3,4,1,2,0].forEach(i=>{const u=io(pr(t,a+.1,.7)),[jx,jy]=JAM[i],[x,y]=L2[i];let px=lerp(jx,x,u),py=lerp(jy,y,u),s=.9;if(i==0){const g=pop(pr(t,pk,.45)),e=pr(t,E1('n8')+.1,.7);s=.9+.35*g*(1-e*.4);py+=e*e*480;if(g>0&&!e)for(let k=0;k<5;k++)spark(540+[-330,330,-250,260,0][k],1000+[-60,-50,-190,-180,-210][k],.8+.3*Math.sin(t*6+k))}
    at(px,py-(t>pk&&i?Math.abs(Math.sin(t*7+i))*10:0),s,0,()=>koto(i,{eye:t>pk?'happy':'dot'}))});
  cap('そのあいだに、\n*ひとつだけ*選ぶ',T0.n8,T0.m6-.4,{size:100,y:230})}
function sSay(){const t=time,pp=T0.m6+D.m6*.4,n9=t>T0.n9-.2;cam(1+.05*io(pr(t,T0.n9-.2,3)),540,1330,()=>{meet({stare:!n9||t<T0.n9+1,note:pr(t,E1('m6')+.1,1.3),kaku:t>pp?'o':'smile',k:{armR:t>E1('m6')&&t<E1('m6')+1.5?-50+Math.sin(t*20)*8:25},pe:t>pp?'happy':'dot',pm:t>pp?'open':'smile'});
    const n10=t>T0.n10;mogo({x:540,y:MY+(n10?-Math.abs(Math.sin((t-T0.n10)*6))*22:0),s:1.4,eye:t>T0.m6&&t<E1('m6')?(t<pp?'tight':'dot'):n9&&!n10?'dot':'happy',mouth:say('m6')||(n9&&!n10?'wave':'smile'),armL:n10?-45:10,armR:n10?-45:10,dots:t>pp?'burst':'type',look:n9&&!n10?[0,-6]:[0,0]});table(0);
    const u=pr(t,pp,.7);if(u>0){const e=out(u);at(540,lerp(1290,1490,e)-Math.sin(u*Math.PI)*330+(u>=1?-Math.abs(Math.sin(t*5))*14:0),lerp(.2,1.05,e),(1-e)*.6,()=>koto(0,{eye:'happy'}))}});
  if(t<T0.n9-.15)at(540,430,pop(pr(t,T0.m6-.05,.35))+.001,0,()=>{const l=[typed('まだ途中ですが、',T0.m6,9),typed('ここが気になります！',T0.m6+D.m6*.42,9)].filter(Boolean);if(l.length)msg(l,-430,-170,{size:74,w:860,col:BODY})});
  cap('うまく言えたかは、\nわからない',T0.n9,T0.n10-.05,{size:96,y:230});cap('でも、*夜に*\n*持って帰らずにすんだ*',T0.n10,T0.n11-.4,{size:92,y:230})}

const typed=(s,t0,cps=9)=>s.slice(0,Math.max(0,Math.floor((time-t0)*cps)));
function plain(a='#fff1cf',b='#ffe6b0'){c.fillStyle=a;c.fillRect(0,0,W,H);c.fillStyle=b;for(let y=-1;y<19;y++)for(let x=-1;x<9;x++){c.beginPath();c.arc(x*150+(y&1)*75+(time*14)%150,y*110,16,0,7);c.fill()}}
// 8 そのまま使える文面
const CARDS=[['急に聞かれたら','',['少し考えたいです。','最後にもう一度、','聞いてもらえますか？']],['待ってもらえないときは','',['まだ途中ですが、','○○が気になっています。']],['もう終わってしまったら','',['さっきの件で、ひとつだけ。','○○が気になりました。']]];
function sCards(){const t=time;plain();let y=430;CARDS.forEach(([h,,ls],i)=>{const a=pop(pr(t,T0.n11-.3+i*.2,.5)),hh=ls.length*76+50;at(540,y+150,Math.max(.001,a),0,()=>{c.translate(-540,-150);
    const hd=[{eye:'big',mouth:'o'},{eye:'dot',mouth:'open'},{eye:'sleep',mouth:'smile'}][i];at(150,106,.48,0,()=>{body({...hd,dots:null,legs:false,ph:i});if(i==0)ice(0,0,1,.5);if(i==2){curve([[-190,-75],[-90,-62],[0,-70],[90,-62],[190,-75],[196,20],[-196,20]],true,3);ink('#9fd8cf',9)}});
    txt(h,256,54,56,'#e8604c',{al:'left',st:'#fffaf0'});msg(ls,80,100,{size:56,w:850})});y+=hh+150});
  alpha(pr(t,T0.n11+.6,.4),()=>txt('○○には、ひとつだけ入れてね',505,y+42,42,INK,{w:700,st:'#fffaf0'}));
  cap('ここで止めて、\n*そのまま使ってね*',T0.n11-.1,T0.n12-.4,{size:88,y:200})}

// 9 ことば帳と、次の一枚
function sBook(){const t=time,nx=T0.n13-.15;room(0,.2);const st=E1('n12')-.35,g=pr(t,st-.5,.5),y=880;shadow(540,1290,470,.18);
  at(540,y,1,0,()=>{box(-470,-370,940,740,40,'#e8806f',{lw:10});for(const d of[-1,1])box(d<0?-440:6,-340,434,680,22,'#fffaf0',{lw:7});line([[0,-345],[0,345]],9);
    txt('1まいめ',-222,-292,46,INK);txt('2まいめ',222,-292,46,t>nx?'#e8604c':'#bcaea2');
    at(222,60,.74,0,()=>{c.setLineDash([26,20]);c.beginPath();c.roundRect(-215,-330,430,640,34);c.lineWidth=9;c.strokeStyle='#cdbfb2';c.stroke();c.setLineDash([])});
    if(t<nx)txt('?',222,60,190,'#dccfc3');else{const p=pop(pr(t,nx,.45));at(222,68,p*1.2,0,()=>{c.save();c.beginPath();c.roundRect(-155,-240,310,466,22);c.clip();c.fillStyle='#e9e2f7';c.fillRect(-160,-245,320,480);
        c.fillStyle='#cfc2ea';c.fillRect(-160,150,320,90);powa({x:50,y:150,s:.86,eye:'tight',mouth:'flat',armL:-20+Math.sin(t*26)*22,armR:-20-Math.sin(t*26)*22});box(-50,110,220,70,8,'#c79a72',{lw:7});for(let i=0;i<4;i++)box(78,84-i*24,80,22,4,'#fffaf0',{lw:5});
        const pk=Math.sin(t*2.5)*10;mogo({x:-128+pk,y:226,s:.72,eye:'wet',mouth:'wave',brow:1,armL:20,armR:-20,dots:'type'});box(-190,-250,72,500,6,'#a98bcb',{lw:7});c.restore();c.beginPath();c.roundRect(-155,-240,310,466,22);c.lineWidth=9;c.strokeStyle=INK;c.stroke()})}
    if(g>0)at(lerp(120,-222,out(g)),lerp(-700,60,out(g)),lerp(1.1,.72,g)+boing(t,st,.05),lerp(.5,-.03,g),()=>shiori())});
  if(t>st)for(let i=0;i<6;i++)alpha(1-pr(t,st+.6,.8),()=>spark(318+Math.cos(i*1.05)*300*out(pr(t,st,.4)),940+Math.sin(i*1.05)*320*out(pr(t,st,.4)),1));
  const jy=t>T0.m7&&t<nx||t>T0.m8-.1;mogo({x:300,y:1560+(jy?-Math.abs(Math.sin(t*8))*40:0),s:1.1,eye:jy?'happy':'dot',mouth:say('m7')||say('m8')||'smile',armL:jy?-50:10,armR:jy?-50:-20,look:[12,-14],dots:jy?'burst':'idle'});
  const pi=pop(pr(t,T0.n12+.2,.5));pico({x:700,y:1560+(1-pi)*500+(jy?-Math.abs(Math.sin(t*8+1))*34:0),s:1.0,eye:'happy',mouth:'smile',armL:jy?-50:10,armR:jy?-50:10,dots:jy?'burst':'idle'});
  cap('今日のしおりは、\n*モゴのことば帳へ*',T0.n12,T0.m7-.02,{size:88,y:220});cap('*いちまいめ！*',T0.m7,nx,{size:116,y:280});cap('次は、*忙しそうな人に*\n*話しかけられない*日',T0.n13,T0.m8-.05,{size:80,y:220});
  cap('いっしょに集めよ！\n*チャンネル登録で、次の1枚へ*',T0.m8,TL.total+9,{size:70,y:230})}
let SC;
function init(tl){TL=tl;tl.lines.forEach(l=>{T0[l.id]=l.t;D[l.id]=l.d});SC=[[0,sAsk],[T0.n3-.35,sJam],[T0.m3-.35,sNone],[T0.n4-.4,sNight],[T0.p1-.6,sPico,'cut'],[T0.k3-.35,sTry],[T0.n8-.35,sPick],[T0.m6-.4,sSay],[T0.n11-.4,sCards],[T0.n12-.4,sBook]]}
function draw(t){time=t;B=Math.floor(t*7)%4;c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;let i=SC.length-1;while(t<SC[i][0])i--;c.save();SC[i][1]();c.restore();
  let r=1;if(i&&SC[i][2]!='cut')r=Math.min(r,out(pr(t,SC[i][0],.26)));if(SC[i+1]&&SC[i+1][2]!='cut')r=Math.min(r,1-Math.pow(pr(t,SC[i+1][0]-.2,.2),2));
  if(r<1){c.fillStyle='#fff3d6';c.beginPath();c.rect(0,0,W,H);c.moveTo(540+Math.max(0,r*1180),1000);c.arc(540,1000,Math.max(0,r*1180),0,7,true);c.fill()}}
function thumb(){time=3.2;B=1;c.setTransform(1,0,0,1,0,0);cam(1,540,960,()=>{meetThumb()});
  msg(['どう思う？'],90,190,{size:150,w:900});txt('頭まっしろ',540,665,190,'#fffaf0',{st:'#2b2f66',lw:58})}
function meetThumb(){c.fillStyle='#8fa9cf';c.fillRect(0,0,W,H);c.fillStyle='#819cc4';for(let i=0;i<10;i++)c.fillRect(i*120,0,46,1300);c.fillStyle='#7c86b4';c.fillRect(0,1300,W,700);spot(1);snow(1);
  pico({x:85,y:1640,s:1.05,eye:'big',mouth:'o',look:[-24,-6]});powa({x:995,y:1640,s:1.05,eye:'big',mouth:'o',look:[24,-6]});
  shadow(540,1650,400,.35);mogo({x:540,y:1640,s:2.2,eye:'big',mouth:'wave',armL:-25,armR:-25,dots:null,col:'#e8f6ff',col2:'#bfe2f5',blush:.6});ice(540,1640,2.2,1)}
