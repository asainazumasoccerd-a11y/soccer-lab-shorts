// stage.html を1コマずつ撮って動画(無音)にする。使い方: node render.js <work_dir> [--stills t1,t2,...] [--check]
// どのモードも CPU の数だけページを開いて並列に処理する
const fs=require('fs'),path=require('path'),os=require('os'),{execFileSync,spawn}=require('child_process'),{chromium}=require('playwright');
const FPS=30,W=path.resolve(process.argv[2]),TL=JSON.parse(fs.readFileSync(W+'/timeline.json')),N=Math.round(TL.duration*FPS),mode=process.argv[3],K=Math.min(4,os.cpus().length);
(async()=>{const b=await chromium.launch(),open=async()=>{const p=await b.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>{console.error(e);process.exit(1)});
  await p.goto('file://'+W+'/stage.html');await p.evaluate(()=>Promise.all([500,700,900].map(w=>document.fonts.load(w+' 20px NJ','あ'))));
  const T=await p.evaluate(async t=>{const T=init(t);await Promise.all([...document.images].map(i=>i.decode()));seek(0);return T},TL);return[p,T]};
 const par=f=>Promise.all([...Array(K).keys()].map(f));
 if(mode=='--stills'){const ts=process.argv[4].split(',');await par(async k=>{const[p]=await open();for(let i=k;i<ts.length;i+=K){await p.evaluate(t=>seek(t),+ts[i]);await p.screenshot({path:`${W}/still_${(+ts[i]).toFixed(2).padStart(5,'0')}.png`})}})}
 else if(mode=='--check'){const all={};await par(async k=>{const[p]=await open();const r=await p.evaluate(([n,k,K])=>{const bad={},add=(k,t)=>(bad[k]??=[]).push(+t.toFixed(2)),R=e=>e.getBoundingClientRect(),hit=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1,vis=e=>e.style.display!='none';
   for(let i=k;i<n;i+=K){const t=i/30;seek(t);const c=[...document.querySelectorAll('.ch')].find(vis),h=[...document.querySelectorAll('.h')].find(vis),s=[...document.querySelectorAll('.sub')].find(vis),tag=R(document.querySelector('#tag')),cr=R(c),hr=R(h),sc=R(document.querySelector('#sc'));
    const mv=Math.abs(t-T.B3)<.3||Math.abs(t-T.B4)<.3||Math.abs(t-T.play)<.15; // スマホが動いている間は重なりの判定を外す
    if(!mv&&hit(cr,sc))add('キャラ×画面',t);if(hr.right>cr.left+25&&cr.top<hr.bottom)add('見出し×キャラ '+h.textContent,t);if(hr.top<250||cr.top<240||tag.top<250)add('上250',t);if(hr.right>920||cr.right-cr.width*.1>920)add('右160',t);
    if(!(tag.width>100&&getComputedStyle(document.querySelector('#tag')).opacity==1))add('イメージ表示なし',t);
    for(const x of [...BB,document.querySelector('#chip')].filter(vis)){const q=R(x);if(q.right>925)add('右 '+x.textContent,t);if(hit(q,cr)&&!mv&&t>T.bb[2]+.4)add('吹き出し×キャラ '+x.textContent,t);if(s&&hit(q,R(s)))add('吹き出し×字幕',t);if(x.scrollWidth>x.clientWidth+1)add('はみ出し '+x.textContent,t)}
    if(s){const q=R(s);if(q.right>920||q.bottom>1670||q.left<60)add('字幕セーフ '+s.textContent,t);if(hit(q,cr))add('字幕×キャラ',t);
     const L=S.find(x=>t>=x.a&&t<x.b);if(!mv)for(const x of L.e)if(t>x.t+.4&&hit(R(x.n),q))add('字幕×会話 '+x.n.textContent.slice(0,12),t);if(!mv&&hit(R(document.querySelector('#inp')),q)&&!(t>=T.B3&&t<T.B4))add('字幕×入力欄',t)}
    for(const e of document.querySelectorAll('.m,.card,.card h4,.big,.go,.srcs div,.tt,#inp .f,#long h4'))if(e.scrollWidth>e.clientWidth+1)add('はみ出し '+e.textContent,t)}
   return bad},[N,k,K]);for(const x in r)(all[x]??=[]).push(...r[x])});
  for(const k in all){const v=all[k].sort((a,b)=>a-b);console.log('NG',k,v[0],'〜',v.at(-1),v.length)}console.log('check',N,'frames, NG',Object.keys(all).length);process.exitCode=Object.keys(all).length?1:0}
 else{const q=Math.ceil(N/K);await par(async k=>{const[p,T]=await open();if(!k)fs.writeFileSync(W+'/events.json',JSON.stringify(T));
   const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',FPS,'-c:v','mjpeg','-i','-','-c:v','libx264','-threads','1','-preset','medium','-crf','18','-vf','scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',`${W}/part${k}.mp4`],{stdio:['pipe','inherit','inherit']});
   for(let i=k*q;i<Math.min(N,(k+1)*q);i++){await p.evaluate(t=>seek(t),i/FPS);const j=await p.screenshot({type:'jpeg',quality:95});if(!ff.stdin.write(j))await new Promise(r=>ff.stdin.once('drain',r))}
   ff.stdin.end();const c=await new Promise(r=>ff.on('close',r));if(c)throw Error('ffmpeg '+c)});
  fs.writeFileSync(W+'/parts.txt',[...Array(K).keys()].map(k=>`file part${k}.mp4\n`).join(''));execFileSync('ffmpeg',['-y','-loglevel','error','-f','concat','-i',W+'/parts.txt','-c','copy',W+'/silent.mp4'])}
 await b.close()})();
