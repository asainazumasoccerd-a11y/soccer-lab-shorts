// 自作の図解パーツ（すべてコードで描くSVG。外部画像は使わない）。x,y は足元の中心
const rc=(x,y,w,h,f,r=0,e='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${e}/>`;
const gp=(x,y,s,h,e='')=>`<g transform="translate(${x} ${y}) scale(${s})" ${e}>${h}</g>`;
// ビル: h の高さだけ床から伸びる。窓は 2色
const tower=(x,y,w,h,f='#2D4A86',win='#FFE9A0')=>{let o=rc(x-w/2,y-h,w,h,f,6);const n=Math.max(2,Math.floor(w/34)),g=w/(n+.6);for(let r=0;y-h+22+r*40<y-34;r++)for(let c=0;c<n;c++)o+=rc(x-w/2+g*.42+c*g,y-h+20+r*40,g*.6,22,(r*7+c*5)%4?win:'#ffffff30',3);return o};
const house=(x,y,s=1,f='#FFF3DC',roof='#F28B50')=>gp(x,y,s,`${rc(-50,-70,100,70,f)}<path d="M-64-66 0-122 64-66Z" fill="${roof}"/>${rc(-14,-44,28,44,'#7A5236',3)}${rc(22,-54,20,20,'#8FC7E8',2)}${rc(-42,-54,20,20,'#8FC7E8',2)}`);
const man=(x,y,s=1,c='#4F7BE0')=>gp(x,y,s,`<circle cx="0" cy="-104" r="25" fill="${c}"/><path d="M-32 0v-38c0-26 13-36 32-36s32 10 32 36V0Z" fill="${c}"/>`);
const tree=(x,y,s=1)=>gp(x,y,s,`${rc(-6,-34,12,34,'#7A5236')}<circle cx="0" cy="-62" r="36" fill="#1FA98F"/><circle cx="-20" cy="-46" r="24" fill="#17917B"/>`);
const train=(x,y,s=1)=>gp(x,y,s,`${rc(-120,-96,240,84,'#fff',16,'stroke="#0B132B" stroke-width="5"')}${rc(-117,-44,234,14,'#00A88F')}${[-98,-50,-2,46].map(q=>rc(q,-82,38,30,'#8FC7E8',5)).join('')}${rc(90,-82,24,30,'#8FC7E8',5)}<circle cx="-70" cy="-10" r="12" fill="#0B132B"/><circle cx="70" cy="-10" r="12" fill="#0B132B"/>`);
const car=(x,y,s=1,c='#FF5A5F')=>gp(x,y,s,`<path d="M-62-14v-28q0-8 10-10l18-4 16-24q4-6 12-6h30q8 0 12 6l16 24 14 4q10 2 10 12v26Z" fill="${c}"/><path d="M-22-56l12-18h12v18ZM12-56v-18h16l12 18Z" fill="#DDF0FA"/><circle cx="-34" cy="-14" r="15" fill="#0B132B"/><circle cx="42" cy="-14" r="15" fill="#0B132B"/><circle cx="-34" cy="-14" r="6" fill="#fff"/><circle cx="42" cy="-14" r="6" fill="#fff"/>`);
const crane=(x,y,s=1,a=0)=>gp(x,y,s,`${rc(-7,-250,14,250,'#F2A900')}<g transform="translate(0 -250) rotate(${a})">${rc(-60,-8,220,12,'#F2A900')}${rc(-62,-8,34,34,'#7C8AA8')}<path d="M130 4v60" stroke="#0B132B" stroke-width="4"/>${rc(114,62,32,22,'#7C8AA8',3)}</g>${rc(-14,-264,28,24,'#FFD24D',3)}`);
const station=(x,y,s=1)=>gp(x,y,s,`${rc(-110,-96,220,96,'#fff',6,'stroke="#0B132B" stroke-width="5"')}${rc(-124,-122,248,32,'#00A88F',8)}<text x="0" y="-32" text-anchor="middle" font-size="58" font-weight="900" fill="#0B132B">駅</text>`);
const arrow=(x,y,s,up,c)=>gp(x,y,s,`<path d="M0-60 54 0H24V60H-24V0H-54Z" fill="${c}" transform="rotate(${up?0:180})"/>`);
