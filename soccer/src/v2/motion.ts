import timing from './timing.json';
// v2 の時計と動き。座標はメートル（x：横、z：縦。攻めるゴールは z=-10）。
export type V = [number, number]; // x, z
export type LineId = 'shout' | 'bench' | 'kid' | 'only' | 'late' | 'back' | 'before' | 'look' | 'ready' | 'drill' | 'one' | 'name' | 'haru' | 'two' | 'read' | 'sota' | 'cant' | 'voice' | 'teach' | 'ask';
export const T = timing;
export const L = (id: LineId) => T.lines.find((l) => l.id === id)!;
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (x: number) => { const u = clamp(x); return u * u * (3 - 2 * u); };
export const ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
export const mix = (a: number, b: number, u: number) => a + (b - a) * u;
// 区分線形の写像（動画の秒 → クリップの秒）
export const pw = (t: number, ps: [number, number][]) => {
  if (t <= ps[0][0]) return ps[0][1];
  for (let i = 1; i < ps.length; i++) if (t <= ps[i][0]) return mix(ps[i - 1][1], ps[i][1], (t - ps[i - 1][0]) / (ps[i][0] - ps[i - 1][0]));
  return ps[ps.length - 1][1];
};
// 通過点を滑らかに結ぶ（単調エルミート：行き過ぎない）
type K = [number, number, number][]; // [秒, x, z]
const spline = (t: number, k: K): V => {
  if (t <= k[0][0]) return [k[0][1], k[0][2]];
  const n = k.length; if (t >= k[n - 1][0]) return [k[n - 1][1], k[n - 1][2]];
  let i = 1; while (t > k[i][0]) i++;
  const f = (c: 1 | 2) => {
    const d = (a: number) => (k[a + 1][c] - k[a][c]) / (k[a + 1][0] - k[a][0]);
    const m = (a: number) => { if (a === 0 || a === n - 1) return 0; const p = d(a - 1), q = d(a); return p * q <= 0 ? 0 : (2 * p * q) / (p + q); };
    const h = k[i][0] - k[i - 1][0], u = (t - k[i - 1][0]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * k[i - 1][c] + (u3 - 2 * u2 + u) * h * m(i - 1) + (-2 * u3 + 3 * u2) * k[i][c] + (u3 - u2) * h * m(i);
  };
  return [f(1), f(2)];
};
export type Clip = { track: K[]; ball: [number, number | V, number][]; mirror?: boolean };
// 0=A（受ける子） 1=B（ソウタ） 2=C（ハル） 3,4,5=守備
const press: K[] = [
  [[-1.2, -2.2, -4.6], [1.1, -2.3, -2.2], [2.2, -2.3, 0.2], [3.2, -2.1, 0.6]],
  [[-1.2, -6, -3], [1.1, -5.2, -1.2], [2.3, -3.5, 1.3], [3.2, -3.3, 1.8]],
  [[-1.2, 1.6, -3.6], [1.1, 0.5, -2.1], [2.25, -1.1, 1.3], [2.5, -1.0, 2.2], [3.6, 2.4, 5.2]],
];
const BAD: Clip = {
  track: [[[-1.2, -2.2, 1.0], [1.1, -2.2, 1.6], [2.4, -2.2, 1.8], [3.2, -1.9, 2.2]], [[-1.2, 0.2, 7.0], [3, 0, 6.4]], [[-1.2, 4.2, -2.4], [3, 4.9, -3.0]], ...press],
  ball: [[-9, 1, 0], [0, 0, 1.1], [2.4, 5, 0.16]],
};
const late = (k: K, to: K): K => [...k.filter((p) => p[0] < 1.45), ...to];
const goodRun: K = [[-1.2, 4.2, -2.4], [1.3, 4.7, -2.9], [2.0, 4.6, -3.6], [3.05, 3.2, -6.4], [4.4, 2.6, -7.6]];
const GOOD: Clip = {
  track: [[[-1.2, -2.2, 1.0], [1.1, -2.2, 1.6], [1.6, -2.0, 1.6], [4.2, 0.6, -2.6]], [[-1.2, 0.2, 7.0], [1.2, 0.3, 6.4], [4.2, 1.0, 0.5]], goodRun,
    late(press[0], [[1.6, -2.3, -0.9], [4.2, 0.4, -6]]), late(press[1], [[1.7, -4.4, 0.0], [4.2, -2.4, -3]]), late(press[2], [[1.9, 0.5, -2.2], [4.2, 1.6, -5.6]])],
  ball: [[-9, 1, 0], [0, 0, 1.1], [1.42, 2, 0.7], [3.15, [0.35, -10.5], 0.45]],
};
const CALL2: Clip = {
  mirror: true,
  track: [[[-1.2, -2.2, 1.0], [1.1, -2.2, 1.6], [3.6, -1.2, 0]], [[-1.2, 0.2, 7.0], [0.2, 0.3, 6.6], [2.1, 1.2, 0.2], [2.5, 1.3, -1.4], [3.6, 1.2, -3.4]], [[-1.2, 4.2, -2.4], [2, 5.4, -3.4], [3.6, 5.2, -5]],
    [[-1.2, -2.2, -4.6], [1.0, -2.5, -1.4], [1.6, -2.5, -0.3], [3.4, -1.2, -2.2]], [[-1.2, -6, -3], [1.4, -4.6, 0.2], [3.4, -3, -1.5]], [[-1.2, 1.6, -3.6], [0.7, 3.5, -1.7], [1.5, 3.9, -1.6], [3.4, 3.2, -4.8]]],
  ball: [[-9, 1, 0], [0, 0, 1.0], [1.45, 1, 0.6], [2.55, [0.2, -10.5], 0.42]],
};
const SETUP: Clip = {
  mirror: true,
  track: GOOD.track.map((k, i): K => { const h = k[0]; const s: V = [[-6, 9], [6, 9], [7, 4], [-7, -8], [-2, -11], [5, -9]][i] as V; return [[0, s[0], s[1]], [1.9 + i * 0.12, h[1], h[2]]]; }),
  ball: [[-9, 1, 0]],
};
export const CLIPS = { bad: BAD, good: GOOD, call1: { ...GOOD, mirror: true } as Clip, call2: CALL2, setup: SETUP };
export type ClipId = keyof typeof CLIPS;
export const posAt = (c: Clip, i: number, t: number): V => { const [x, z] = spline(t, c.track[i]); return [c.mirror ? -x : x, z]; };
const face = (c: Clip, i: number, t: number): number => { // 体の向き：走る方向と、ボールの方向を速さで混ぜる
  const a = posAt(c, i, t - 0.06), b = posAt(c, i, t + 0.06), vx = (b[0] - a[0]) / 0.12, vz = (b[1] - a[1]) / 0.12, sp = Math.hypot(vx, vz);
  const p = posAt(c, i, t), q = ballRaw(c, t); let bx = q[0] - p[0], bz = q[1] - p[1]; const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl;
  const w = smooth((sp - 0.8) / 2.2); return Math.atan2(mix(bx, vx / (sp || 1), w), mix(bz, vz / (sp || 1), w));
};
// 足元のボール（持っている子の少し前）。A は受けたあと、体の横に置く
const foot = (c: Clip, o: number | V, t: number): V => {
  if (typeof o !== 'number') return [c.mirror ? -o[0] : o[0], o[1]];
  const p = posAt(c, o, t), a = posAt(c, o, t - 0.1), b = posAt(c, o, t + 0.1); let dx = b[0] - a[0], dz = b[1] - a[1]; const s = Math.hypot(dx, dz);
  const w = smooth((s / 0.2 - 0.8) / 2); const m = c.mirror ? -1 : 1; dx = mix(0.12 * m, s ? dx / s : 0, w); dz = mix(o === 0 ? 1 : -0.6, s ? dz / s : 0, w);
  return [p[0] + dx * 0.55, p[1] + dz * 0.55];
};
const ballRaw = (c: Clip, t: number): V => {
  let k = 0; while (k + 1 < c.ball.length && t >= c.ball[k + 1][0]) k++;
  const [s, o, d] = c.ball[k]; const b = foot(c, o, Math.max(t, s + d)); if (!k || t >= s + d) return foot(c, o, t);
  const a = foot(c, c.ball[k - 1][1], s); const u = (t - s) / d, e = 1 - Math.pow(1 - u, 1.35); return [mix(a[0], b[0], e), mix(a[1], b[1], e)];
};
export const ballAt = (c: Clip, t: number) => { const p = ballRaw(c, t); let k = 0; while (k + 1 < c.ball.length && t >= c.ball[k + 1][0]) k++; const [s, o, d] = c.ball[k]; const u = clamp((t - s) / (d || 1)); return { p, y: typeof o === 'number' ? 0 : Math.sin(Math.PI * u) * 0.35 + 0.5 * u }; };
// 走った距離（脚の位相）。1/60 秒きざみの表
const table = new Map<string, number[]>();
export const travelled = (id: ClipId, i: number, t: number) => {
  const key = `${id}${i}`; let a = table.get(key);
  if (!a) { a = [0]; const c = CLIPS[id]; let p = posAt(c, i, -1.5); for (let k = 1; k < 480; k++) { const q = posAt(c, i, -1.5 + k / 60); a.push(a[k - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); p = q; } table.set(key, a); }
  const x = clamp((t + 1.5) * 60, 0, 478.9), k = Math.floor(x); return mix(a[k], a[k + 1], x - k);
};
export const speedAt = (c: Clip, i: number, t: number) => { const a = posAt(c, i, t - 0.05), b = posAt(c, i, t + 0.05); return Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1; };
export const faceAt = face;
