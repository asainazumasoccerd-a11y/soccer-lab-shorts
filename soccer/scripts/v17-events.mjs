// 映像側の時計から、足が着く・扉が閉まる・線を越える時刻を取り出す → public/voice/17-feet.events.json
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const r = await build({ stdin: { contents: "export * from './src/v17/Film'; export { CLIPS, feetAt } from './src/v17/motion';", resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'error', external: ['react', 'remotion', 'three'] });
const m = { exports: {} }; new Function('module', 'exports', 'require', r.outputFiles[0].text)(m, m.exports, createRequire(import.meta.url)); const X = m.exports;
const ev = Object.fromEntries(Object.entries(X).filter(([k, v]) => k.startsWith('T_') && typeof v === 'number').map(([k, v]) => [k, +v.toFixed(3)]));
const kicks = [], steps = [], pushes = { good: [1.44, 2.2, 2.95], bad: [2.27, 3.0, 3.7], feint: [1.99, 2.75, 3.5] }; let p = X.stateAt(0);
for (let t = 1 / 240; t < X.DUR; t += 1 / 240) { const s = X.stateAt(t); if (s.clip === p.clip && s.ct > p.ct && s.ct - p.ct < 0.1) { for (const a of pushes[s.clip]) if (p.ct < a && s.ct >= a) kicks.push(+t.toFixed(3));
    for (const i of [0, 1]) X.feetAt(s.clip, i, s.ct).forEach((f, k) => { if (X.feetAt(s.clip, i, p.ct)[k].y > 0.003 && f.y <= 0.003) steps.push([+t.toFixed(3), i]); }); } p = s; }
Object.assign(ev, { kicks, steps }); console.log(JSON.stringify(ev)); fs.writeFileSync(`${ROOT}/public/voice/17-feet.events.json`, JSON.stringify(ev));
