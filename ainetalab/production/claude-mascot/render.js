// mascot.html の各ポーズを透過PNGにする。使い方: node render.js <out_dir> [一辺px=1600] [ポーズ...]
const fs=require('fs'),path=require('path');
let pw;try{pw=require('playwright')}catch(e){pw=require('/opt/node-tools/node_modules/playwright')}
(async()=>{const [o,n='1600',...ps]=process.argv.slice(2);fs.mkdirSync(o,{recursive:true});
const b=await pw.chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(const k of ps.length?ps:['normal','point','surprise','think','wave']){const p=await b.newPage();p.setDefaultTimeout(0);await p.goto('file://'+path.join(__dirname,'mascot.html'));
 const u=await p.evaluate(([k,n])=>draw(k,n),[k,+n]);fs.writeFileSync(path.join(o,`claude-star-${k}.png`),Buffer.from(u.split(',')[1],'base64'));await p.close();console.log(k)}
await b.close()})();
