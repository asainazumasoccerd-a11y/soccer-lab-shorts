// node render.js <framesDir> [開始秒 終了秒] | node render.js still <dir> t1 t2 ... | node render.js thumb <png>
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),T=require('./timeline.js');
(async()=>{const [m,...r]=process.argv.slice(2);const b=await chromium.launch();
 const mk=async()=>{const p=await b.newPage();p.on('pageerror',e=>{console.error(e);process.exit(1)});await p.setContent('<canvas id=c width=1080 height=1920></canvas>');
  await p.addScriptTag({path:path.join(__dirname,'timeline.js')});await p.addScriptTag({path:path.join(__dirname,'scene.js')});return p};
 const shot=async(p,t,f,ty='image/jpeg')=>{const d=await p.evaluate(([t,ty])=>{const c=document.getElementById('c'),x=c.getContext('2d');t<0?thumbnail(x):draw(x,t);return c.toDataURL(ty,.95)},[t,ty]);fs.writeFileSync(f,Buffer.from(d.split(',')[1],'base64'))};
 if(m=='thumb'){await shot(await mk(),-1,r[0],'image/png')}
 else if(m=='still'){const p=await mk();for(const t of r.slice(1))await shot(p,+t,`${r[0]}/s_${(+t).toFixed(2).padStart(5,'0')}.jpg`)}
 else{const N=r[1]?+r[1]*30:T.dur*30;let i=(+r[0]||0)*30;await Promise.all([0,1,2,3].map(async()=>{const p=await mk();while(i<N){const k=i++;await shot(p,k/30,`${m}/${String(k).padStart(5,'0')}.jpg`)}}))}
 await b.close()})();
