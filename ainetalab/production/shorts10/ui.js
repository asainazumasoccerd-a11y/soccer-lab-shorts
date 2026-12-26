// ui.html の各状態を透過PNGにする。使い方: node ui.js <work_dir> 状態名...
const fs=require('fs'),path=require('path');
let pw;try{pw=require('playwright')}catch(e){pw=require('/opt/node-tools/node_modules/playwright')}
(async()=>{const [w,...st]=process.argv.slice(2),W=path.resolve(w);
fs.mkdirSync(W+'/ui',{recursive:true});fs.copyFileSync(path.join(__dirname,'ui.html'),W+'/ui.html');
const b=await pw.chromium.launch(),Z=760/393;            // 端末の幅を動画上で 760px にする（2倍で撮って縮小）
const q=[...st];
await Promise.all([1,2,3].map(async()=>{const p=await b.newPage({viewport:{width:473,height:900},deviceScaleFactor:Z*2});
 while(q.length){const s=q.shift();await p.goto('file://'+W+'/ui.html?s='+s,{waitUntil:'load'});await p.screenshot({path:`${W}/ui/${s}.png`,omitBackground:true})}}));
await b.close()})();
