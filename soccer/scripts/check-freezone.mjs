// 16本目の動きの検査：選手の重なり、ゾーンのルール（守備は入らない・攻撃は1人まで）、パスの道に相手がいないこと、コート内にいること
import { build } from 'esbuild';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const r = await build({ stdin: { contents: "export * from './src/freezoneMotion'; export { FZ, ZONE_L, ZONE_R } from './src/freezonePitch';", resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'error' });
const m = { exports: {} };
new Function('module', 'exports', 'require', r.outputFiles[0].text)(m, m.exports, (await import('node:module')).createRequire(import.meta.url));
const X = m.exports, bad = new Map();
const note = (k, t) => { const b = bad.get(k) || [t, t]; b[1] = t; bad.set(k, b); };
const inZone = (q) => q.x - 10 < X.ZONE_L || q.x + 10 > X.ZONE_R;
for (let f = 0; f < X.END_AT * 30; f++) {
  const t = f / 30, P = X.players(t);
  for (let i = 0; i < 6; i++) {
    if (P[i].x < X.FZ.left || P[i].x > X.FZ.right || P[i].y < X.FZ.top || P[i].y > X.FZ.bottom) note(`コート外 ${i}`, t);
    for (let j = i + 1; j < 6; j++) if (Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y) < 62) note(`重なり ${i}-${j}`, t);
  }
  if (t > X.AIM + 0.7 && t < X.LV) {
    const y = [0, 1, 2].filter((i) => inZone(P[i])).length, b = [3, 4, 5].filter((i) => inZone(P[i])).length;
    const blueBall = t >= X.STEAL && t < X.TALK0 - 0.5;
    if (y > 1) note('黄がゾーンに2人以上', t);
    if (b > (blueBall ? 1 : 0)) note('青がゾーンに入っている', t);
    if (blueBall && y) note('守備の黄がゾーンに入っている', t);
  }
}
for (let k = 1; k < X.HANDS.length; k++) {
  const [s, to, d] = X.HANDS[k], from = X.HANDS[k - 1][1];
  if (from > 5 || d < 0.29 || [X.ONE0, X.TURN0 - 0.05, X.TALK0 - 0.5, X.GOAL0].includes(s)) continue;
  const A = X.players(s)[from], B = to > 5 ? X.GOALS[to - 6] : X.players(s + d)[to];
  X.players(s + d / 2).forEach((q, i) => {
    if (i === from || i === to) return;
    const L = Math.hypot(B.x - A.x, B.y - A.y), u = Math.max(0, Math.min(1, ((q.x - A.x) * (B.x - A.x) + (q.y - A.y) * (B.y - A.y)) / L / L));
    const dist = Math.hypot(q.x - A.x - u * (B.x - A.x), q.y - A.y - u * (B.y - A.y));
    if (dist < 50) note(`パス/シュート ${from}→${to} の道に選手${i}（${dist.toFixed(0)}px）`, s);
  });
}
for (const [k, [a, b]] of bad) console.log(`NG ${k}: ${a.toFixed(2)}–${b.toFixed(2)}s`);
console.log(bad.size ? `NG ${bad.size}件` : 'OK：重なり・ゾーンのルール・パスの道・コート内');
process.exit(bad.size ? 1 : 0);
