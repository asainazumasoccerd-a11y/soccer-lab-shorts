// node render.js stills t1,t2,… | video [描き直す区間 0-3] | thumb   （4並列で描画し、区間ごとにエンコードして結合）
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{spawn,execFileSync}=require('child_process');
const SRC=['cast.js','scene.js'].map(f=>fs.readFileSync(__dirname+'/'+f,'utf8')).join('\n');
const R=path.resolve(__dirname,'..'),Wk=R+'/.work',tl=JSON.parse(fs.readFileSync(Wk+'/timeline.json'));
async function page(b){const p=await b.newPage();p.on('pageerror',e=>{console.error(e);process.exit(1)});
  const dir=R+'/.tools/fonts';const css=['japanese-800.css','800.css','700.css','latin-800.css'].map(f=>dir+'/'+f).filter(fs.existsSync).map(f=>fs.readFileSync(f,'utf8')).join('\n').replace(/font-family:[^;]+;/g,"font-family:'MR';").replace(/url\(\.\/files/g,`url(file://${dir}/files`);
  const h=`${Wk}/page-${process.pid}.html`;if(!page.w){page.w=1;fs.writeFileSync(h,`<meta charset=utf8><style>${css}</style><canvas id=k width=1080 height=1920></canvas><script>${SRC}</script>`)}
  await p.goto('file://'+h);const chars=[...new Set(SRC)].join('');
  await p.evaluate(async([tl,ch])=>{await Promise.all([document.fonts.load('800 40px MR',ch),document.fonts.load('700 40px MR',ch)]);await document.fonts.ready;c=document.getElementById('k').getContext('2d',{willReadFrequently:true});init(tl)},[tl,chars]);return p}
const shot=(p,js,ty='image/jpeg')=>p.evaluate(`(${js});document.getElementById('k').toDataURL('${ty}',.96)`).then(s=>Buffer.from(s.split(',')[1],'base64'));
(async()=>{const m=process.argv[2],b=await chromium.launch();
  if(m=='stills'){const ts=process.argv[3].split(',').map(Number),ps=await Promise.all([page(b),page(b),page(b)]);fs.mkdirSync(Wk+'/st',{recursive:true});await Promise.all(ps.map(async(p,k)=>{for(let i=k;i<ts.length;i+=3)fs.writeFileSync(`${Wk}/st/${String(i).padStart(3,'0')}.jpg`,await shot(p,`draw(${ts[i]})`))}))}
  if(m=='thumb')fs.writeFileSync(R+'/thumbnail.png',await shot(await page(b),'thumb()','image/png'));
  if(m=='video'){const N=Math.round(tl.total*30),K=4;const only=process.argv[3];await Promise.all([0,1,2,3].filter(k=>!only||only.includes(k)).map(async k=>{const p=await page(b),f=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-c:v','mjpeg','-r','30','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-threads','1','-preset','veryfast','-crf','17','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',`${Wk}/seg${k}.mp4`],{stdio:['pipe','inherit','inherit']});
      for(let i=Math.floor(N*k/K);i<Math.floor(N*(k+1)/K);i++){const u=await shot(p,`draw(${i/30})`);if(!f.stdin.write(u))await new Promise(r=>f.stdin.once('drain',r))}f.stdin.end();await new Promise((r,j)=>f.on('close',x=>x?j(x):r()))}));
    fs.writeFileSync(Wk+'/list.txt',[0,1,2,3].map(k=>`file seg${k}.mp4`).join('\n'));execFileSync('ffmpeg',['-y','-v','error','-f','concat','-i',Wk+'/list.txt','-c','copy',Wk+'/silent.mp4'])}
  await b.close();fs.rmSync(`${Wk}/page-${process.pid}.html`,{force:true})})();
