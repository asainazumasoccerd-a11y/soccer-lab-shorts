// 17本目の動きの検査：2人の間隔、走る速さ、ボールと持ち主の距離、足の届く範囲、扉を通ること
import { build } from 'esbuild'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const r = await build({ entryPoints: [`${ROOT}/src/v17/motion.ts`], bundle: true, write: false, format: 'esm', logLevel: 'error' }); const X = await import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString('base64')}`);
let ng = 0; const f = (x) => x.map((v) => +v.toFixed(2)).join('@');
for (const [id, c] of Object.entries(X.CLIPS)) { let md = [9], mv = [0], mb = [0], mf = [0], bv = [0];
  for (let t = -1.2; t <= c.end; t += 1 / 60) { const P = [0, 1].map((i) => X.posAt(c, i, t)), b = X.ballAt(c, t), b2 = X.ballAt(c, t + 1 / 60); const d = Math.hypot(P[0][0] - P[1][0], P[0][1] - P[1][1]); if (d < md[0]) md = [d, t];
    const own = id === 'bad' && t > 2.3 ? 1 : 0, e = Math.hypot(P[own][0] - b[0], P[own][1] - b[1]); if (e > mb[0]) mb = [e, t]; const w = Math.hypot(b2[0] - b[0], b2[1] - b[1]) * 60; if (w > bv[0]) bv = [w, t];
    for (const i of [0, 1]) { const v = Math.hypot(...X.velAt(c, i, t)); if (v > mv[0]) mv = [v, t]; for (const q of X.feetAt(id, i, t)) { const g = Math.hypot(q.x - P[i][0], q.z - P[i][1]); if (g > mf[0]) mf = [g, t]; } } }
  const s = c.line - 0; const over = id === 'bad' ? X.ballAt(c, s)[1] > 5.9 && X.posAt(c, 1, s + 0.2)[1] > 6 : X.ballAt(c, s)[1] < -5.8; 
  const ok = md[0] > 0.75 && mv[0] < 7 && mb[0] < 1.25 && mf[0] < 0.85 && over; ng += !ok; console.log(ok ? 'OK' : 'NG', id, '最小間隔', f(md), '最高速', f(mv), 'ボールまで', f(mb), 'ボール速', f(bv), '足の開き', f(mf), '線を越える', over); }
process.exit(ng ? 1 : 0);
