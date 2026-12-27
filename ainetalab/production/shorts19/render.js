// stage.html を1コマずつ撮って動画(無音)にする。使い方: node render.js <work_dir> [--stills t1,t2,...] [--check]
const fs=require('fs'),path=require('path'),{execFileSync,spawn}=require('child_process'),{chromium}=require('playwright');
const FPS=30,W=path.resolve(process.argv[2]),TL=JSON.parse(fs.readFileSync(W+'/timeline.json')),N=Math.round(TL.duration*FPS),mode=process.argv[3];
(async()=>{const b=await chromium.launch(),open=async()=>{const p=await b.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>{console.error(e);process.exit(1)});
  await p.goto('file://'+W+'/stage.html');await p.evaluate(()=>Promise.all([500,700,900].map(w=>document.fonts.load(w+' 20px NJ','あ'))));
  const T=await p.evaluate(async t=>{init(t);await Promise.all([...document.images].map(i=>i.decode()));seek(0);return T},TL);return[p,T]};
 if(mode=='--stills'){const[p]=await open();for(const t of process.argv[4].split(',')){await p.evaluate(t=>seek(t),+t);await p.screenshot({path:`${W}/still_${(+t).toFixed(2).padStart(5,'0')}.png`})}}
 else if(mode=='--check'){const[p]=await open();const r=await p.evaluate(n=>{const bad={},add=(k,t)=>(bad[k]??=[]).push(+t.toFixed(2)),R=e=>e.getBoundingClientRect(),hit=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1,vis=e=>e.style.display!='none';
   for(let i=0;i<n;i+=2){const t=i/30;seek(t);const c=[...document.querySelectorAll('.ch')].find(vis),h=[...document.querySelectorAll('.h')].find(vis),s=[...document.querySelectorAll('.sub')].find(vis),tag=R(document.querySelector('#tag')),cr=R(c),hr=R(h);
    const sc=R(document.querySelector('#sc'));if(hit(cr,sc))add('キャラ×画面',t);if(hr.right>cr.left+50)add('見出し×キャラ '+h.textContent,t);if(hr.top<250||cr.top<240||tag.top<250)add('上250',t);if(hr.right>920||cr.right>925)add('右160',t);
    if(s){const q=R(s);if(q.right>920||q.bottom>1670||q.left<60)add('字幕セーフ '+s.textContent,t);if(hit(q,cr))add('字幕×キャラ',t);
     const L=S.find(x=>t>=x.a&&t<x.b);if(L!=S[0])for(const e of [...L.n.querySelectorAll('.it,.hd,.log>*'),document.querySelector('#inp')])if(vis(e)&&+e.style.opacity!==0||e.id=='inp'){const w=e.closest('.win'),k=R(e);if(w&&k.top>=R(w).bottom)continue;const m=w?{left:k.left,right:k.right,top:k.top,bottom:Math.min(k.bottom,R(w).bottom)}:k;if(hit(m,q))add('字幕×内容 '+e.textContent.slice(0,12),t)}}
    for(const e of document.querySelectorAll('.w'))if(e.offsetParent&&+getComputedStyle(e).opacity>.1)add('行の塗りが濃い '+e.parentNode.textContent,t);
    for(const e of document.querySelectorAll('.it'))if(e.offsetParent){const h=e.querySelector('h5'),g=e.querySelector('.st'),p=e.querySelector('p');if(+g.style.opacity&&hit(R(h),R(g)))add('件名×札 '+h.textContent,t);if(p&&R(p).right>R(e).right-8)add('説明はみ出し '+p.textContent,t)}
    for(const e of document.querySelectorAll('.row'))if(e.offsetParent&&e.querySelector('.st')&&t>T.tag+1&&hit((x=>{const r=document.createRange();r.selectNodeContents(x);return R(r)})(e.querySelector('p')),R(e.querySelector('.st'))))add('受信トレイ件名×札 '+e.textContent,t);
    for(const e of document.querySelectorAll('.r,.big,.card h4,.m,.hd'))if(e.scrollWidth>e.clientWidth+1)add('はみ出し '+e.textContent,t)}
   return bad},N);for(const k in r)console.log('NG',k,r[k][0],'〜',r[k].at(-1),r[k].length);console.log('check',N,'frames, NG',Object.keys(r).length);process.exitCode=Object.keys(r).length?1:0}
 else{const K=4,q=Math.ceil(N/K);await Promise.all([...Array(K).keys()].map(async k=>{const[p,T]=await open();if(!k)fs.writeFileSync(W+'/events.json',JSON.stringify(T));
   const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',FPS,'-c:v','mjpeg','-i','-','-c:v','libx264','-threads','1','-preset','medium','-crf','18','-vf','scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',`${W}/part${k}.mp4`],{stdio:['pipe','inherit','inherit']});
   for(let i=k*q;i<Math.min(N,(k+1)*q);i++){await p.evaluate(t=>seek(t),i/FPS);const j=await p.screenshot({type:'jpeg',quality:95});if(!ff.stdin.write(j))await new Promise(r=>ff.stdin.once('drain',r))}
   ff.stdin.end();const c=await new Promise(r=>ff.on('close',r));if(c)throw Error('ffmpeg '+c)}));
  fs.writeFileSync(W+'/parts.txt',[...Array(K).keys()].map(k=>`file part${k}.mp4\n`).join(''));execFileSync('ffmpeg',['-y','-loglevel','error','-f','concat','-i',W+'/parts.txt','-c','copy',W+'/silent.mp4'])}
 await b.close()})();
