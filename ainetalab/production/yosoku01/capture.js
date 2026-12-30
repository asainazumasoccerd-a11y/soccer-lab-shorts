// 国土交通省「不動産価格指数」公式ページを手元の Chromium で開き、画面をそのまま撮る（文言・見た目は加工しない）。
// 使い方: node capture.js <out.png>
const{chromium}=require('playwright');(async()=>{const proxy=process.env.HTTPS_PROXY&&{server:process.env.HTTPS_PROXY},b=await chromium.launch({proxy}),p=await b.newPage({viewport:{width:1000,height:1100},deviceScaleFactor:2,locale:'ja-JP'});
const r=await p.goto('https://www.mlit.go.jp/totikensangyo/totikensangyo_tk5_000085.html',{waitUntil:'load',timeout:45000});console.log(r.status(),await p.title());await p.waitForTimeout(1500);await p.screenshot({path:process.argv[2]});await b.close()})();
