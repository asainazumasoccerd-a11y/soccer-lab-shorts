import timing from './timing.json';
import { clamp, mix, pw, ramp, smooth } from '../v2/motion';
export { clamp, mix, pw, ramp, smooth };
// 17本目の時計と動き。座標はメートル（x：横、z：縦）。攻める子は z=-6 の線、守る子は z=+6 の線を越えたら1点
export type V = [number, number];
export type LineId = 'shout' | 'late' | 'shut' | 'sign' | 'feet' | 'only' | 'miss' | 'up' | 'step' | 'open' | 'now' | 'drill' | 'rule' | 'one' | 'steal' | 'feint' | 'after' | 'ask' | 'again' | 'watch';
export const T = timing;
export const L = (id: LineId) => T.lines.find((l) => l.id === id)!;
type K = [number, number, number][]; // [秒, x, z]
// 通過点を滑らかに結ぶ（単調エルミート：行き過ぎない）
const spline = (t: number, k: K): V => {
  const n = k.length; if (t <= k[0][0]) return [k[0][1], k[0][2]]; if (t >= k[n - 1][0]) return [k[n - 1][1], k[n - 1][2]];
  let i = 1; while (t > k[i][0]) i++;
  const f = (c: 1 | 2) => {
    const d = (a: number) => (k[a + 1][c] - k[a][c]) / (k[a + 1][0] - k[a][0]);
    const m = (a: number) => { if (a === 0 || a === n - 1) return d(a === 0 ? 0 : n - 2); const p = d(a - 1), q = d(a); return p * q <= 0 ? 0 : (2 * p * q) / (p + q); };
    const h = k[i][0] - k[i - 1][0], u = (t - k[i - 1][0]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * k[i - 1][c] + (u3 - 2 * u2 + u) * h * m(i - 1) + (-2 * u3 + 3 * u2) * k[i][c] + (u3 - u2) * h * m(i);
  };
  return [f(1), f(2)];
};
// 守る子が踏み出す1歩：[離れる秒, 着く秒, 足(0=-x側 1=+x側), 着く x]
export type Step = [number, number, 0 | 1, number];
export type Clip = { a: K; d: K; ball: K; steps: Step[]; end: number; pass: number; line: number };
const PRE_A: K = [[-1.5, 0.05, 3.9], [0.9, 0, 1.75], [1.4, 0, 1.45]], PRE_D: K = [[-1.5, 0, 0.5], [0.9, 0, -0.55], [1.06, 0.03, -0.58], [1.38, 0.44, -0.62]], PRE_B: K = [[-1.5, 0.2, 3.3], [0.9, 0.17, 1.12], [1.42, 0.14, 0.86]];
const GOOD: Clip = {
  a: [...PRE_A, [1.8, -0.72, 0.75], [2.25, -1.25, -0.6], [2.95, -1.15, -3.6], [3.5, -0.95, -6.3], [4.3, -0.9, -8.6]],
  ball: [...PRE_B, [1.72, -0.95, 0.2], [2.25, -1.4, -1.5], [2.95, -1.2, -4.5], [3.45, -1.0, -7.0], [4.3, -0.95, -9.6]],
  d: [...PRE_D, [1.85, 0.5, -0.68], [2.35, 0.2, -1.4], [3.1, -0.1, -3.6], [4.3, -0.2, -6.0]],
  steps: [[1.02, 1.26, 1, 0.92]], end: 4.3, pass: 2.25, line: 3.22,
};
const BAD: Clip = {
  a: [...PRE_A, [1.95, 0, 1.3], [2.3, -0.3, 1.05], [2.7, 0.05, 1.2], [4.8, 0.35, 1.8]],
  ball: [...PRE_B, [1.95, 0.0, 0.72], [2.25, -0.55, 0.36], [2.6, -0.95, 0.95], [3.3, -1.15, 3.2], [4.0, -0.95, 6.1], [4.8, -0.9, 9.2]],
  d: [...PRE_D, [1.58, 0.45, -0.62], [1.95, -0.02, -0.5], [2.27, -0.62, -0.08], [2.62, -0.95, 0.5], [3.3, -1.15, 2.6], [4.0, -0.95, 5.5], [4.8, -0.9, 8.4]],
  steps: [[1.02, 1.26, 1, 0.92]], end: 4.8, pass: 2.25, line: 3.98,
};
// フリ：+x に足だけ出して戻す → 本当に -x へ踏み出す。攻める子は待って、+x 側へ抜ける
const flip = (k: K, s: number, from: number): K => k.filter((p) => p[0] > from).map(([t, x, z]) => [t + s, -x, z]);
const FEINT: Clip = {
  a: [[-1.5, 0.05, 3.7], [0.6, 0, 1.75], [1.95, 0, 1.45], ...flip(GOOD.a, 0.55, 1.5)],
  ball: [[-1.5, -0.1, 3.1], [0.6, -0.14, 1.12], [1.97, -0.14, 0.86], ...flip(GOOD.ball, 0.55, 1.5)],
  d: [[-1.5, 0, 0.4], [0.5, 0, -0.52], [0.8, 0.15, -0.54], [1.1, 0.0, -0.55], [1.6, -0.03, -0.58], [1.93, -0.44, -0.62], ...flip(GOOD.d, 0.55, 1.5)],
  steps: [[0.55, 0.76, 1, 0.72], [0.9, 1.08, 1, 0.24], [1.57, 1.81, 0, -0.92]], end: 4.85, pass: 2.8, line: 3.77,
};
export const CLIPS = { good: GOOD, bad: BAD, feint: FEINT };
export type ClipId = keyof typeof CLIPS;
export const posAt = (c: Clip, i: 0 | 1, t: number): V => spline(t, i ? c.d : c.a);
export const velAt = (c: Clip, i: 0 | 1, t: number): V => { const a = posAt(c, i, t - 0.05), b = posAt(c, i, t + 0.05); return [(b[0] - a[0]) / 0.1, (b[1] - a[1]) / 0.1]; };
export const ballAt = (c: Clip, t: number): V => spline(t, c.ball);
export const faceAt = (c: Clip, i: 0 | 1, t: number) => { // 体の向き。守る子は構えて横に動く間も正面を向き、走り出したら進む方向
  const p = posAt(c, i, t), v = velAt(c, i, t), sp = Math.hypot(...v), b = ballAt(c, t); let bx = b[0] - p[0], bz = b[1] - p[1]; const n = Math.hypot(bx, bz) || 1;
  if (i) { bx = bx / n * 0.6; bz = bz / n + 0.2; } else { bx = bx / n * 0.3; bz = -1; }
  const w = i ? smooth((sp - 2.2) / 1.6) : smooth((sp - 1.2) / 1.6);
  return Math.atan2(mix(bx, v[0] / (sp || 1), w), mix(bz, v[1] / (sp || 1), w));
};
// 足あと：地面に着いた足は動かない。体が進むと、遅れた足から次の場所へ運ぶ（1/120秒きざみで前もって計算）
export type Foot = { x: number; y: number; z: number };
const HZ = 120, T0 = -1.5, table = new Map<string, Foot[][]>();
const plan = (id: ClipId, i: 0 | 1) => {
  const c = CLIPS[id], steps = i ? c.steps : [], out: Foot[][] = [], half = i ? 0.24 : 0.13;
  const home = (t: number, k: number): V => { const p = posAt(c, i, t), y = faceAt(c, i, t), s = k ? 1 : -1; return [p[0] + Math.cos(y) * half * s, p[1] - Math.sin(y) * half * s]; };
  const ft = [0, 1].map((k) => { const [x, z] = home(T0, k); return { x, z, y: 0, from: [x, z] as V, to: [x, z] as V, s: -9, e: -9, forced: false }; });
  for (let n = 0; n <= (c.end + 0.4 - T0) * HZ; n++) {
    const t = T0 + n / HZ, sp = Math.hypot(...velAt(c, i, t));
    const lock = steps.some(([s, e]) => t > s - 0.3 && t < e + 0.22 && sp < 2.4);
    for (const [s, e, k, x] of steps) if (Math.abs(t - s) < 0.5 / HZ) Object.assign(ft[k], { from: [ft[k].x, ft[k].z], to: [x, posAt(c, i, e)[1] + 0.06], s, e, forced: true });
    const order = [0, 1].sort((a, b) => { const g = (k: number) => { const h = home(t, k); return Math.hypot(ft[k].x - h[0], ft[k].z - h[1]); }; return g(b) - g(a); });
    for (const k of order) { const f = ft[k], o = ft[1 - k]; if (t < f.e || lock) continue; const h = home(t, k), far = Math.hypot(f.x - h[0], f.z - h[1]);
      const lift = o.e > t ? (t - o.s) / (o.e - o.s) : 1; if (far < 0.13 + 0.05 * sp || lift < (sp > 2.5 ? 0.62 : 1)) continue;
      const d = sp > 2.5 ? 0.24 : 0.2; Object.assign(f, { from: [f.x, f.z], to: home(t + d + (sp > 2.5 ? 0.07 : 0.05), k), s: t, e: t + d, forced: false }); }
    ft.forEach((f) => { const u = clamp((t - f.s) / (f.e - f.s)), e = smooth(u); f.x = mix(f.from[0], f.to[0], e); f.z = mix(f.from[1], f.to[1], e); f.y = u < 1 ? Math.sin(Math.PI * u) * (f.forced ? 0.13 : 0.06 + 0.035 * Math.min(sp, 5)) : 0; });
    out.push(ft.map((f) => ({ x: f.x, y: f.y, z: f.z })));
  }
  return out;
};
export const feetAt = (id: ClipId, i: 0 | 1, t: number): Foot[] => {
  const key = `${id}${i}`; let a = table.get(key); if (!a) table.set(key, (a = plan(id, i)));
  const x = clamp((t - T0) * HZ, 0, a.length - 1.001), n = Math.floor(x), u = x - n; return [0, 1].map((k) => ({ x: mix(a![n][k].x, a![n + 1][k].x, u), y: mix(a![n][k].y, a![n + 1][k].y, u), z: mix(a![n][k].z, a![n + 1][k].z, u) }));
};
