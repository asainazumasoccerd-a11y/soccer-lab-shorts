// stage.html を1コマずつ撮って動画(無音)にする。使い方: node render.js <work_dir> [--stills t1,t2,...] [--check]
const fs=require('fs'),path=require('path'),{execFileSync,spawn}=require('child_process'),{chromium}=require('playwright');
const FPS=30,W=path.resolve(process.argv[2]),TL=JSON.parse(fs.readFileSync(W+'/timeline.json')),N=Math.round(TL.duration*FPS),mode=process.argv[3];
(async()=>{const b=await chromium.launch(),open=async()=>{const p=await b.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>{console.error(e);process.exit(1)});
  await p.goto('file://'+W+'/stage.html');await p.evaluate(()=>Promise.all([500,700,900].map(w=>document.fonts.load(w+' 20px NJ','あ'))));
  const T=await p.evaluate(async t=>{const T=init(t);await Promise.all([...document.images].map(i=>i.decode()));seek(0);return T},TL);return[p,T]};
 if(mode=='--stills'){const[p]=await open();for(const t of process.argv[4].split(',')){await p.evaluate(t=>seek(t),+t);await p.screenshot({path:`${W}/still_${(+t).toFixed(2).padStart(5,'0')}.png`})}}
 else if(mode=='--check'){const r={},K=4;await Promise.all([...Array(K).keys()].map(async k=>{const[p]=await open(),q=await p.evaluate(([n,k,K])=>{const o=[];for(let i=2*k;i<n;i+=2*K){const t=i/30;seek(t);for(const x of check(t))o.push([x,+t.toFixed(2)])}return o},[N,k,K]);for(const[x,t]of q)(r[x]??=[]).push(t)}));
   for(const k in r)console.log('NG',k,Math.min(...r[k]),'〜',Math.max(...r[k]),r[k].length);console.log('check',N,'frames, NG',Object.keys(r).length);process.exitCode=Object.keys(r).length?1:0}
 else{const K=4,q=Math.ceil(N/K);await Promise.all([...Array(K).keys()].map(async k=>{const[p,T]=await open();if(!k)fs.writeFileSync(W+'/events.json',JSON.stringify(T));
   const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',FPS,'-c:v','mjpeg','-i','-','-c:v','libx264','-threads','1','-preset','medium','-crf','18','-vf','scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',`${W}/part${k}.mp4`],{stdio:['pipe','inherit','inherit']});
   for(let i=k*q;i<Math.min(N,(k+1)*q);i++){await p.evaluate(t=>seek(t),i/FPS);const j=await p.screenshot({type:'jpeg',quality:95});if(!ff.stdin.write(j))await new Promise(r=>ff.stdin.once('drain',r))}
   ff.stdin.end();const c=await new Promise(r=>ff.on('close',r));if(c)throw Error('ffmpeg '+c)}));
  fs.writeFileSync(W+'/parts.txt',[...Array(K).keys()].map(k=>`file part${k}.mp4\n`).join(''));execFileSync('ffmpeg',['-y','-loglevel','error','-f','concat','-i',W+'/parts.txt','-c','copy',W+'/silent.mp4'])}
 await b.close()})();
