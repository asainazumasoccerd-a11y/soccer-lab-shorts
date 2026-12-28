// 実物の切り抜き。a/b=表示の始まりと終わり(秒)。from/to=素材の[左x, 上y, 幅](元画像のpx。枠は850×674の比率)で、その間をゆっくり動かす。
// 動画に差し替えるときは src に連番画像を並べて fps を付ける（例: src=['siri/0.jpg','siri/1.jpg',…], fps:30）
const CLIPS=(G,B,cs)=>[
 // 冒頭のフック(v3)。前半は発表ページをゆっくり寄せ、G.X60 から見出しを上へ寄せて下に「60年の進化」を重ねる
 {k:'hook',a:-1,b:B[1],out:1,src:['chatgpt.png'],path:t=>{const p=P(t,0,G.X60),q=io(P(t,G.X60-.1,.6)),m=[-70,-75,1430],n=[0,-70,1290],o=[20,235,1250];return[0,1,2].map(i=>mix(mix(m[i],n[i],p),o[i],q))},
  over:'<div id="shade"></div><div id="o60" style="position:absolute;inset:0"><div id="n60" class="ol" style="position:absolute;left:34px;top:262px;font-size:270px;color:var(--y);letter-spacing:-12px;-webkit-text-stroke-width:22px"></div><div class="ol" style="position:absolute;right:34px;top:530px;font-size:126px;color:#fff;-webkit-text-stroke-width:18px">の進化</div></div>',
  credit:'画面: OpenAI公式サイト',note:'2022年11月30日の発表ページ（現在の表示）'},
 {k:'eliza',a:B[1],b:cs(3)-.02,src:['eliza.jpg'],from:[100,800,3700],to:[250,1050,3300],credit:'写真: Rama & Musée Bolo',note:'テレタイプ ASR-33（当時の端末の例）CC BY-SA 2.0 fr'},
 {k:'siri',a:B[2],b:cs(4,2)+.15,cut:1,src:['siri.png'],from:[-90,255,1470],to:[-75,275,1430],credit:'画面: Apple公式プレスリリース',note:'2011年10月4日「iPhone 4S … Introduces Siri」'},
 {k:'watson',a:cs(4,2)-.05,b:G.win-.35,src:['watson.jpg'],from:[200,0,1800],to:[360,10,1640],credit:'写真: IBM公式サイト',note:'クイズ番組に出た Watson（IBM POWER7）'},
 {k:'attn',a:cs(6)-.05,b:G.NET+.02,src:['attn.png'],from:[-652,0,2824],to:[0,520,1520],credit:'図: 論文「Attention Is All You Need」',note:'Vaswani et al. 2017（arXiv:1706.03762）図1'},
 {k:'chatgpt',a:cs(7,1)-.05,b:G.CH-.15,src:['chatgpt.png'],from:[-130,-125,1550],to:[20,130,1250],credit:'画面: OpenAI公式サイト',note:'2022年11月30日の発表ページ（現在の表示）'},
];
