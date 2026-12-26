const C={wall:'#232a5c',wall2:'#1f2552',floor:'#171c40',ink:'#1a1f3d',paper:'#fff8ea',warm:'#ffbf7a',warm2:'#ff9f5a',blue:'#a9dcff',blue2:'#7fb8e8',moon:'#fff0c2',sub:'#aeb8ea'};
const LAY=['#fff8ea','#c9cdf0','#a3a7dc','#7f82c4','#5f61a8'],WORD=['元気？','ごめん','今さら','なんて言えば','嫌われたかも'];
const W=1080,H=1920,FY=1600;let g;
const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lp=(a,b,k)=>a+(b-a)*k,pr=(t,a,d)=>cl((t-a)/d),io=k=>k*k*(3-2*k),out=k=>1-Math.pow(1-k,3);
const back=k=>k<=0?0:k>=1?1:1+2.2*Math.pow(k-1,3)+1.2*Math.pow(k-1,2);
const mix=(a,b,k)=>{const p=s=>[1,3,5].map(i=>parseInt(s.substr(i,2),16)),x=p(a),y=p(b);return"#"+x.map((v,i)=>Math.round(lp(v,y[i],k)).toString(16).padStart(2,"0")).join("")};
function rr(x,y,w,h,r,f){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=f;g.fill()}
function el(x,y,a,b,f,r=0){g.beginPath();g.ellipse(x,y,Math.max(0,a),Math.max(0,b),r,0,7);g.fillStyle=f;g.fill()}
function line(p,w,c){g.beginPath();g.moveTo(...p[0]);p.length==3?g.quadraticCurveTo(...p[1],...p[2]):g.lineTo(...p[1]);g.lineWidth=w;g.strokeStyle=c;g.lineCap='round';g.stroke()}
// a:出始め b:消え始め。1文字ずつ静かに浮かぶ
function txt(s,x,y,size,col,{t=null,a=0,b=1e9,cps=15,lh=1.4,bold=.045,align='c',n=1e9}={}){
  const o=t==null?1:1-pr(t,b,.3);if(o<=0)return;g.font=`${size}px IPAGothic`;g.textBaseline='middle';g.textAlign='center';g.lineJoin='round';let i=0;
  s.split('\n').forEach((L,li)=>{const ch=[...L];let cx=align=='c'?x-ch.length*size/2+(/[、。]$/.test(L)?size*.25:0):x;
    ch.forEach(c=>{const k=t==null?1:out(pr(t,a+i/cps,.35));if(k>0&&i<n){g.save();g.globalAlpha*=k*o;g.translate(cx+size/2,y+li*size*lh+(1-k)*18);g.fillStyle=g.strokeStyle=col;g.lineWidth=size*bold;g.strokeText(c,0,0);g.fillText(c,0,0);g.restore()}cx+=size;i++})})}
function me(x,base,t,{sq=0,look=[0,0],mood='tired',arms='down',s=1.1,hair=true}={}){
  g.save();el(x,base+6,130*(1+sq*.5),16,'rgba(0,0,0,.3)');g.translate(x,base);
  const br=1+.014*Math.sin(t*(mood=='sleep'?1.6:2.6));g.scale(s*(1+sq*.75)/br,s*(1-sq)*br);
  line([[-42,-30],[-46,-2]],34,C.blue2);line([[42,-30],[46,-2]],34,C.blue2);
  g.beginPath();g.roundRect(-104,-330,208,312,[104,104,70,70]);g.fillStyle=C.blue;g.fill();g.save();g.clip();el(114,-150,46,200,C.blue2);g.restore();
  if(hair){line([[-8,-326],[-12,-368],[26,-372]],14,C.blue2);line([[8,-326],[20,-352],[48,-350]],12,C.blue2)}
  const bl=((t+1.2)%3.7)<.13;
  for(const ex of[-46,46]){
    if(mood=='sleep'||mood=='calm'&&bl||mood=='relief'){g.beginPath();mood=='relief'?g.arc(ex,-212,24,Math.PI*1.12,Math.PI*1.88):g.arc(ex,-238,24,Math.PI*.12,Math.PI*.88);g.lineWidth=10;g.strokeStyle=C.ink;g.lineCap='round';g.stroke()}
    else{el(ex,-226,31,34,'#fff');el(ex+look[0]*12,-226+look[1]*13,17,20,C.ink);el(ex+look[0]*12+6,-233+look[1]*13,5,5,'#fff');
      if(mood=='tired'||mood=='sad'){g.save();g.beginPath();g.ellipse(ex,-226,35,38,0,0,7);g.clip();g.fillStyle=C.blue2;const d=bl?80:mood=='sad'?24:30;g.fillRect(ex-40,-266,80,d);g.restore()}}}
  if(mood=='sad'||mood=='tired'){line([[-82,-268],[-34,-284]],9,C.ink);line([[82,-268],[34,-284]],9,C.ink)}
  g.beginPath();const up=mood=='relief'||mood=='sleep'?1:mood=='calm'?.6:-.55;g.moveTo(-20,-160);g.quadraticCurveTo(0,-160+20*up,20,-160);g.lineWidth=8;g.strokeStyle=C.ink;g.lineCap='round';g.stroke();
  if(mood=='relief'||mood=='sleep'){el(-80,-186,18,11,'#ffb3c0');el(80,-186,18,11,'#ffb3c0')}
  const A=arms=='up'?[[-100,-170,-165,-240,-120,-345],[100,-170,165,-240,120,-345]]:arms=='phone'?[[-92,-140,-120,-70,-40,-96],[92,-140,120,-70,40,-96]]:[[-94,-140,-140,-110,-126,-62],[94,-140,140,-110,126,-62]];
  A.forEach(a=>{line([[a[0],a[1]],[a[2],a[3]],[a[4],a[5]]],30,C.blue2);el(a[4],a[5],21,21,C.blue2)});
  if(arms=='phone'){rr(-38,-158,76,112,12,C.ink);rr(-31,-150,62,96,7,C.paper)}
  g.restore()}
function sky(t){ // 夜0 昼1
  if(t>=9.4&&t<17.4){const p=(t-9.4)*1.25;return cl(.5-.75*Math.cos(p*Math.PI*2))}return 0}
function room(t,lamp){
  const d=sky(t);g.fillStyle=mix(mix(C.wall,'#4a5596',d),'#4b3f6e',lamp*.75);g.fillRect(0,0,W,H);
  g.fillStyle='rgba(0,0,0,.07)';for(let i=0;i<9;i++)g.fillRect(i*128+30,0,8,FY);
  g.fillStyle=mix(mix(C.floor,'#2c3468',d),'#33284f',lamp*.75);g.fillRect(0,FY-30,W,400);
  // 窓
  g.save();rr(690,640,280,360,12,'#39427c');g.beginPath();g.rect(708,658,244,324);g.clip();g.fillStyle=mix('#0e1233','#8fc7ef',d);g.fillRect(700,650,260,340);
  if(d<.6){g.globalAlpha=1-d/.6;el(885,735,38,38,C.moon);for(let i=0;i<13;i++)el(720+(i*97)%225,668+(i*61)%300,2.5+Math.sin(t*2+i)*.9,2.5+Math.sin(t*2+i)*.9,C.moon);g.globalAlpha=1}
  g.restore();g.fillStyle='#39427c';g.fillRect(824,658,12,324);g.fillRect(708,812,244,12);
  // 灯り
  const L=170;line([[L,FY-34],[L,1060]],12,'#39427c');line([[L-60,FY-30],[L+60,FY-30]],16,'#39427c');
  if(lamp>0){const q=g.createRadialGradient(L,1040,30,L,1040,900);q.addColorStop(0,`rgba(255,190,110,${.55*lamp})`);q.addColorStop(1,'rgba(255,190,110,0)');g.fillStyle=q;g.fillRect(0,0,W,H)}
  g.beginPath();g.moveTo(L-50,930);g.lineTo(L+50,930);g.lineTo(L+95,1070);g.lineTo(L-95,1070);g.closePath();g.fillStyle=mix('#4a548f','#ffd79a',lamp);g.fill()}
const LW=i=>270+168*i,LH=i=>150+148*i;
function layer(i,cx,cy,al=1,rot=0,glow=0){const w=LW(i),h=LH(i);g.save();g.translate(cx,cy);g.rotate(rot);g.globalAlpha*=al;
  g.beginPath();g.roundRect(-w/2,-h/2,w,h,Math.min(70,56+i*5));g.fillStyle=LAY[i];g.fill();
  if(i==0){txt('元気？',0,4,70,C.ink)}
  else{const top=i%2;txt(WORD[i],0,(top?-1:1)*(h/2-38),50,i>2?C.paper:C.ink)}
  g.restore()}
// weight: 何層目まで付いたか（小数）。me の頭の上に載る
function burden(t,n,base,pushSq,{ghost=0,falls=null}={}){
  const top=base-330*1.1*(1-pushSq)+16,sizeN=n,h=lp(LH(Math.floor(sizeN)),LH(Math.ceil(sizeN)),sizeN%1),cy=top-h/2,sway=Math.sin(t*1.3)*.008*n;
  g.save();g.translate(540,top);g.rotate(sway);g.translate(-540,-top);
  for(let i=4;i>=0;i--){
    if(falls&&i>0){const f=T.peels[4-i],k=t-f;if(k>0){if(k<1.1){const s=i%2?1:-1;layer(i,540+s*620*k*k*1.2,cy+1300*k*k,1-pr(k,.5,.5),s*k*.9)}continue}}
    if(i>Math.ceil(n))continue;let al=1;if(i>n)al=1-(i-n);if(ghost&&i>0)al*=1-ghost*(.72+.06*i);
    if(i==0&&ghost){const q=g.createRadialGradient(540,cy,40,540,cy,420);q.addColorStop(0,`rgba(255,225,170,${.6*ghost})`);q.addColorStop(1,'rgba(255,225,170,0)');g.fillStyle=q;g.fillRect(0,cy-500,W,1000)}
    g.save();if(i>n){const k=.86+.14*(1-(i-n));g.translate(540,cy);g.scale(k,k);g.translate(-540,-cy)}layer(i,540,cy,al);g.restore()}
  g.restore();return cy}
const SQ=[0.02,.1,.2,.32,.46];
const sqOf=n=>lp(SQ[Math.floor(n)],SQ[Math.ceil(n)],n%1);
const bump=(t,a)=>t<a?0:Math.exp(-(t-a)*6)*Math.cos((t-a)*16)*.05;
function bubbleR(x,y,w,h,f,side){rr(x,y,w,h,40,f);g.beginPath();if(side=='r'){g.moveTo(x+w-50,y+h-50);g.lineTo(x+w+24,y+h);g.lineTo(x+w-80,y+h)}else{g.moveTo(x+50,y+h-50);g.lineTo(x-24,y+h);g.lineTo(x+80,y+h)}g.closePath();g.fill()}
function draw(ctx,t,thumb){g=ctx;g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;
  const o={t};const X=540;
  if(t<T.small){ // いま：つぶれている
    room(t,0);const z=1+.03*io(pr(t,0,4));g.save();g.translate(540,1200);g.scale(z,z);g.translate(-540,-1200);
    burden(t,4,FY,SQ[4]);me(X,FY,t,{sq:SQ[4]+Math.sin(t*2.6)*.008,mood:'sad',look:[0,.4],hair:false});g.restore();
    if(!thumb)txt('返せていない連絡が、\nある。',540,260,92,C.paper,{t:t+.6,a:0,b:4.2,cps:40});
    if(t>3.7){g.globalAlpha=pr(t,3.7,.3);g.fillStyle='#0e1233';g.fillRect(0,0,W,H)}
  }else if(t<T.phone){
    let n=0;T.stick.forEach(s=>n+=io(pr(t,s,.45)));
    const falls=t>=T.peel;let sq=sqOf(n);T.stick.forEach(s=>sq+=bump(t,s+.35));
    if(falls){const k=T.peels.filter(p=>t>p);let m=4;T.peels.forEach(p=>m-=out(pr(t,p,.5)));sq=sqOf(m);n=m}
    const lamp=.55*io(pr(t,T.peel,3.5));room(t,lamp);
    const drop=t<5.2?Math.pow(1-pr(t,4.5,.6),2)*0:0;
    const gh=io(pr(t,T.inside,1))*(falls?1-io(pr(t,T.peel,.5)):1);
    if(falls){ // 層が落ちても頭の上に残るのは元のひとこと
      const top=FY-363*(1-sq)+16;const cy=top-LH(n<=0?0:n)/2;
      for(let i=4;i>0;i--){const f=T.peels[4-i],k=t-f;if(k>1.1)continue;if(k>0){const s=i%2?1:-1;layer(i,540+s*560*k*k*1.3,cy+1100*k*k,1-pr(k,.55,.5),s*k*.8)}else layer(i,540,cy)}
      layer(0,540,cy)}
    else if(t>=4.6){const f=pr(t,4.6,.55),fy=(1-f*f)*-900;g.save();g.translate(0,fy);if(f>=1)sq+=bump(t,5.15);burden(t,n,FY,sq,{ghost:gh});g.restore()}
    const md=t<9.6?'calm':falls?(t>31.6?'calm':'sad'):n>1.5?'sad':'tired';
    me(X,FY,t,{sq,mood:md,hair:t<5.1,look:t<5?[0,-1]:t<9.6?[0,-.8]:falls?[0,-.8]:[Math.sin(t*.9)*.6,.3]});
    if(t<4.3){g.globalAlpha=1-pr(t,4,.3);g.fillStyle='#0e1233';g.fillRect(0,0,W,H);g.globalAlpha=1}
    const q=(s,a,b,z=92,c=C.paper,y=260)=>txt(s,540,y,z,c,{t,a,b});
    q('最初は、\nひとことだった。',4.3,6.7);q('「あとで、\nちゃんと返そう」',7.1,9.5);
    q('3日。',10,11.7,150,C.paper,320);q('1週間。',12,13.7,150,C.paper,320);q('1か月。',14,15.7,150,C.paper,320);q('もう、返せない。',16,18,112,C.paper,320);
    q('重くなるのは、',18.5,23.2,84);q('どうでもいい\n人じゃないから。',19.5,23.2,100,C.warm,400);
    q('でも、届いた言葉は',23.8,28,84);q('あの日のまま。',25,28,120,C.warm,410);
    q('長い返事も、\nうまい言い訳も、\nいらない。',28.5,32.3,88,C.paper,230);
    q('二行で、足りる。',32.7,34.8,116,C.warm,320);
  }else if(t<T.card){ // 二行を打つ
    g.fillStyle='#4b3f6e';g.fillRect(0,0,W,H);const k=out(pr(t,35,.5)),y0=lp(1950,560,k);
    rr(120,y0,840,1500,80,C.ink);rr(146,y0+26,788,1450,58,'#f1ecf7');rr(440,y0+46,200,26,13,C.ink);
    if(k>.5){const y=y0+130;bubbleR(200,y,270,130,'#fff','l');txt('元気？',335,y+67,66,C.ink);
      txt('1か月前',560,y+100,34,'#8d86a5');
      const n1=Math.floor((t-T.type1)*CPS),n2=Math.floor((t-T.type2)*CPS),h=(n2>0?2:1);const a=out(pr(t,T.type1-.3,.3)),bh=n2>0?lp(270,530,out(pr(t,T.type2-.05,.25))):270;
      g.save();g.globalAlpha=a;bubbleR(290,y+190,600,bh,C.warm,'r');g.restore();
      const S=62;if(n1>0)txt(W1,340,y+280,S,C.ink,{align:'l',n:n1});if(n2>0)txt(W2,340,y+280+260,S,C.ink,{align:'l',n:n2});
    }
    txt('謝るのは、一回だけ。',540,270,92,C.paper,{t,a:36.4,b:38.6});txt('遅れた理由は、\n書かなくていい。',540,250,96,C.paper,{t,a:39,b:41.5});txt('全部に\n答えなくていい。',540,250,96,C.paper,{t,a:41.8,b:43.7});
  }else if(t<T.no){ // 保存用カード
    g.fillStyle='#4b3f6e';g.fillRect(0,0,W,H);
    txt('ここで止めて、\n使ってください。',540,235,84,C.paper,{t,a:44.1});
    const it=[['友だちに','返事が遅くなってごめん。\nメッセージ、うれしかった。'],['仕事で','返信が遅くなり、\n申し訳ありません。\n明日までにお返事します。'],['返す元気が、まだないとき','読んだよ。\n今は返す元気がなくて。\nまた連絡するね。']];
    let y=480;it.forEach(([h,m],i)=>{const k=out(pr(t,44.8+i*.7,.5)),L=m.split('\n').length,bh=L*82+56;g.save();g.globalAlpha=k;g.translate((1-k)*80,0);
      txt(h,96,y,44,C.warm,{align:'l'});bubbleR(80,y+42,860,bh,C.paper,'r');txt(m,126,y+42+28+41,62,C.ink,{align:'l',lh:82/62});g.restore();y+=bh+128});
  }else if(t<T.send){ // 返さなくていい相手
    room(t,.55);const k=io(pr(t,57.6,1.1));
    const bx=lp(540,830,k),by=lp(1150,822,k),s=lp(1,.42,k);g.save();g.globalAlpha=1-pr(t,58.8,.6);g.translate(bx,by);g.scale(s,s);rr(-190,-90,380,180,60,'#5f61a8');for(let i=0;i<5;i++)line([[-120+i*50,20],[-95+i*50,-24]],14,C.ink);g.restore();
    if(k>=1){const c=out(pr(t,58.8,.6));g.fillStyle='#6a5a94';g.fillRect(708,658,122*c,324);g.fillRect(952-122*c,658,122*c,324)}
    me(X,FY,t,{mood:t>59?'calm':'tired',hair:k>.12,look:[.7*k,-.7]});
    txt('あなたを傷つける人には、',540,270,78,C.paper,{t,a:56.2,cps:18});txt('返さなくていい。',540,410,114,C.warm,{t,a:57.3});
  }else{ // 送る→眠る
    const sl=t>=T.sleep;const lamp=lp(.9,.25,io(pr(t,T.sleep,2)));room(t,lamp);
    const f=io(pr(t,T.fly,2)),fx=lp(540,830,f),fy=lp(1165,760,f)-Math.sin(f*3.14)*160,s=lp(1,.06,f);
    if(f<1){for(let i=1;i<7;i++){const q=io(cl(pr(t,T.fly,2)-i*.035)),px=lp(540,830,q),py=lp(1165,760,q)-Math.sin(q*3.14)*160;if(f>0)el(px,py,8*(1-i/8),8*(1-i/8),C.warm)}
      g.save();g.translate(fx,fy);g.scale(s,s);rr(-190,-85,380,170,60,C.warm);txt('ごめん。\nうれしかった。',0,-32,48,C.ink,{lh:1.35});g.restore()}
    else el(830,760,5+2*Math.sin(t*3),5+2*Math.sin(t*3),C.warm);
    const relief=t>65.2;
    me(X,FY,t,{mood:sl?'sleep':relief?'relief':'calm',look:[.8*f,-.9],hair:f>.05,arms:t<61.5?'phone':t>65.4&&t<67.3?'up':'down',sq:relief?-.05*Math.exp(-(t-65.2)*1.5):.02});
    if(sl){const k=out(pr(t,68.3,1));g.save();g.translate(0,(1-k)*420);g.beginPath();g.moveTo(330,FY+60);g.quadraticCurveTo(330,FY-160,540,FY-165);g.quadraticCurveTo(750,FY-160,750,FY+60);g.closePath();g.fillStyle='#e98a6b';g.fill();g.save();g.clip();g.fillStyle='#f5a988';for(let i=0;i<5;i++)g.fillRect(300,FY-120+i*52,500,16);g.restore();g.restore()}
    txt('返事が来るかは、\nわからない。',540,250,90,C.paper,{t,a:61.9,b:64.6});
    txt('でも、ひとつ下ろせた。',540,320,92,C.warm,{t,a:65,b:67.8});
    txt('今夜は、\n下書きだけでもいい。',540,260,96,C.paper,{t,a:68.6});
    if(t>73.2){g.globalAlpha=pr(t,73.2,.7)*.9;g.fillStyle='#0e1233';g.fillRect(0,0,W,H);g.globalAlpha=1}
  }
  if(t>=35&&t<35.25||t>=44&&t<44.25||t>=56&&t<56.25||t>=60.5&&t<60.75){const a=[60.5,56,44,35].find(a=>t>=a);g.globalAlpha=(1-pr(t,a,.25))*.7;g.fillStyle='#2b2450';g.fillRect(0,0,W,H);g.globalAlpha=1}
  g.globalAlpha=.03;g.drawImage(grain,0,0);g.globalAlpha=1}
const grain=document.createElement('canvas');grain.width=W;grain.height=H;{const q=grain.getContext('2d'),d=q.createImageData(W,H);let s=7;for(let i=0;i<d.data.length;i+=4){s=(s*1103515245+12345)&0x7fffffff;d.data[i]=d.data[i+1]=d.data[i+2]=(s>>16)&255;d.data[i+3]=255}q.putImageData(d,0,0)}
function thumbnail(ctx){draw(ctx,1,true);txt('返信できない',540,225,164,C.paper,{bold:.055});txt('あなたへ',540,440,164,C.warm,{bold:.055})}
