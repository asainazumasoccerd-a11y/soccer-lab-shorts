// 映像側の時計から、キック・ゴールなどの時刻を取り出す（音を絵に合わせるため）→ public/voice/16-v2.events.json
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const r = await build({ stdin: { contents: "export * from './src/v2/Film'; export { CLIPS, L } from './src/v2/motion';", resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'error', external: ['react', 'remotion', 'three'] });
const m = { exports: {} }; new Function('module', 'exports', 'require', r.outputFiles[0].text)(m, m.exports, createRequire(import.meta.url)); const X = m.exports;
const kicks = [], shots = []; let p = X.stateAt(0);
for (let t = 1 / 240; t < X.DUR; t += 1 / 240) { const s = X.stateAt(t); if (s.id === p.id && s.ct > p.ct) for (const [a, o, d] of X.CLIPS[s.clip].ball) { if (a > -5 && p.ct < a && s.ct >= a) kicks.push([+t.toFixed(3), typeof o === 'number' ? 0 : 1]); if (typeof o !== 'number' && p.ct < a + d && s.ct >= a + d) shots.push(+t.toFixed(3)); } if (s.id !== p.id) console.log(s.id, t.toFixed(2)); p = s; }
const ev = { kicks, goals: shots, steal: X.T_STEAL, reveal: X.T_REVEAL }; console.log(JSON.stringify(ev)); fs.writeFileSync(`${ROOT}/public/voice/16-v2.events.json`, JSON.stringify(ev));
