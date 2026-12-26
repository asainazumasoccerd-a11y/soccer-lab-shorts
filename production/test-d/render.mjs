// 使い方: node render.mjs --at 1,2.5 [--scale .5] | --range a b out.mp4 | --thumb out.png
import{createRequire}from'module';import http from'http';import fs from'fs';import path from'path';import{spawn}from'child_process';
const require=createRequire('/opt/node22/lib/node_modules/');const{chromium}=require('playwright');
const root=path.dirname(new URL(import.meta.url).pathname),A=process.argv.slice(2),opt=k=>{const i=A.indexOf('--'+k);return i<0?null:A[i+1]};
const mt={js:'text/javascript',html:'text/html',json:'application/json'};
const srv=http.createServer((q,s)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{if(e){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':mt[f.split('.').pop()]||'application/octet-stream'});s.end(b)})}).listen(0);
const sc=+(opt('scale')||1);const b=await chromium.launch({args:[]});const p=await b.newPage();p.on('console',m=>{if(!/GPU stall|GL Driver/.test(m.text()))console.log(m.text())});p.on('pageerror',e=>{console.log('ERR',e.stack);process.exit(1)});
await p.goto(`http://localhost:${srv.address().port}/src/index.html?scale=${sc}`);await p.waitForFunction('window.ready',null,{timeout:60000});
const grab=async(f,q=.96)=>Buffer.from((await p.evaluate(([f,q])=>window.frame(f,q),[f,q])).split(',')[1],'base64');
if(opt('at')){const out=opt('out')||'frames';fs.mkdirSync(out,{recursive:true});for(const f of fs.readdirSync(out))if(/^\d+\.jpg$/.test(f))fs.unlinkSync(path.join(out,f));for(const t of opt('at').split(','))fs.writeFileSync(`${out}/${String(Math.round(t*30)).padStart(5,'0')}.jpg`,await grab(Math.round(t*30)))}
else if(opt('cues'))fs.writeFileSync(opt('cues'),JSON.stringify(await p.evaluate(()=>window.cues())));
else if(opt('sheet'))fs.writeFileSync(opt('sheet'),Buffer.from((await p.evaluate(()=>window.sheet())).split(',')[1],'base64'));
else if(opt('thumb')){const d=await p.evaluate(()=>window.thumb());fs.writeFileSync(opt('thumb'),Buffer.from(d.split(',')[1],'base64'))}
else{const i=A.indexOf('--range'),a=+A[i+1],z=+A[i+2],o=A[i+3];const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-r','30','-i','-','-vf','scale=in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv','-c:v','libx264','-preset','fast','-crf','20','-g','60',o],{stdio:['pipe','inherit','inherit']});const t0=Date.now();
  for(let f=a;f<z;f++){const j=await grab(f);if(!ff.stdin.write(j))await new Promise(r=>ff.stdin.once('drain',r));if((f-a)%60==59)console.log(f,((Date.now()-t0)/(f-a+1)|0)+'ms/f')}ff.stdin.end();await new Promise(r=>ff.on('close',r))}
await b.close();srv.close();
