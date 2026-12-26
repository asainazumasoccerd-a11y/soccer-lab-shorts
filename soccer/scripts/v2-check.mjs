// v2 の動きの検査：選手どうしの間隔、走る速さ、パス・シュートの道に守備がいないこと
import { build } from 'esbuild'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const r = await build({ entryPoints: [`${ROOT}/src/v2/motion.ts`], bundle: true, write: false, format: 'esm', logLevel: 'error' }); const X = await import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString('base64')}`);
const range = { bad: [-0.95, 3.1], good: [-0.95, 4.3], call1: [-0.95, 4.4], call2: [-0.6, 3.2], setup: [0, 4.3] }; let ng = 0;
for (const [id, [a, b]] of Object.entries(range)) { const c = X.CLIPS[id]; let md = [9], mv = [0], mb = [9];
  for (let t = a; t <= b; t += 1 / 60) { const P = [0, 1, 2, 3, 4, 5].map((i) => X.posAt(c, i, t)); for (let i = 0; i < 6; i++) { const v = X.speedAt(c, i, t); if (v > mv[0]) mv = [v, i, t]; for (let j = 0; j < i; j++) { const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (d < md[0]) md = [d, j, i, t]; } }
    const q = X.ballAt(c, t); for (const [s, , d] of c.ball) if (s > -5 && t > s && t < s + d && !(id === 'bad' && s > 2)) for (const i of [3, 4, 5]) { const e = Math.hypot(P[i][0] - q.p[0], P[i][1] - q.p[1]); if (e < mb[0]) mb = [e, i, t]; } }
  const f = (x) => x.map((v) => +v.toFixed(2)).join('/'); const ok = md[0] > 0.5 && mv[0] < 7.5 && mb[0] > 0.55; ng += !ok; console.log(ok ? 'OK' : 'NG', id, '最小間隔', f(md), '最高速', f(mv), 'パス中の守備との距離', f(mb)); }
process.exit(ng ? 1 : 0);
