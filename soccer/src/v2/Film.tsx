import React, { useLayoutEffect, useRef } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import { CLIPS, ClipId, L, LineId, T, V, clamp, faceAt, mix, posAt, pw, ramp, smooth } from './motion';
import { COL, EYE_Y, State, World } from './world';

const S = Object.fromEntries(T.lines.map((l) => [l.id, l.start])) as Record<LineId, number>;
const E = Object.fromEntries(T.lines.map((l) => [l.id, l.end])) as Record<LineId, number>;
export const DUR = T.duration;

// ---- カメラ ----
type Cam = { p: [number, number, number]; l: [number, number, number]; f: number };
const v3 = (a: number[], b: number[], u: number) => a.map((x, i) => mix(x, b[i], u)) as [number, number, number];
const go = (a: Cam, b: Cam, u: number): Cam => ({ p: v3(a.p, b.p, u), l: v3(a.l, b.l, u), f: mix(a.f, b.f, u) });
const keys = (t: number, ks: [number, Cam][]): Cam => { for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) return go(ks[i - 1][1], ks[i][1], smooth((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0]))); return ks[ks.length - 1][1]; };
const BENCH: Cam = { p: [0.9, 7.6, 19.6], l: [1.0, 0.6, 1.4], f: 47 };
const TOP: Cam = { p: [0.9, 23.5, 2.2], l: [0.9, 0, 0.7], f: 42 };
const rel = (id: ClipId, t: number, target: number) => { const a = posAt(CLIPS[id], 0, t), b = posAt(CLIPS[id], target, t); let d = Math.atan2(b[0] - a[0], b[1] - a[1]) - faceAt(CLIPS[id], 0, t); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

export const T_STEAL = L('late').cap[1].start + 0.25;
export const T_REVEAL = L('look').cap[1].start + 0.45;
const goodMap: [number, number][] = [[S.before, -0.95], [S.look, -0.8], [T_REVEAL, -0.55], [S.ready - 0.1, 0.05], [S.ready + 0.9, 1.1], [L('ready').cap[1].start + 0.1, 1.42], [S.drill - 1.0, 3.6], [S.drill, 4.3]];
export const T_PASS = L('ready').cap[1].start + 0.1, T_GOAL = S.drill - 1.0;
const c1Map: [number, number][] = [[S.name, -0.95], [S.haru, 0.55], [E.haru, 1.0], [L('two').cap[1].start - 0.05, 3.6], [S.read, 4.4]];
export const T_GOAL1 = L('two').cap[1].start - 0.05;
const c2Map: [number, number][] = [[S.read, -0.6], [L('read').cap[1].start, 1.0], [S.sota, 1.25], [E.sota, 1.45], [E.sota + 1.05, 3.05], [S.cant, 3.2]];
export const T_GOAL2 = pw(2.97, c2Map.map(([a, b]) => [b, a] as [number, number]));

export type Shot = State & { id: string };
export const stateAt = (t: number): Shot => {
  const cam = new THREE.PerspectiveCamera(47, 1080 / 1920, 0.05, 200);
  const put = (c: Cam, roll = 0) => { cam.fov = c.f; cam.position.set(...c.p); cam.up.set(Math.sin(roll), Math.cos(roll), 0); if (c.p[1] > 20) cam.up.set(0, 0, -1); cam.lookAt(...c.l); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
  const base = { cam, now: t, half: 0.62, range: 2.0, golden: 1 };
  if (t < S.only) { // ベンチから → その子の目の中へ
    const ct = pw(t, [[0, 1.18], [S.kid, 1.45], [S.only, 1.62]]), a = posAt(CLIPS.bad, 0, ct); const u = ramp(t, S.kid + 0.25, S.only);
    const eye: Cam = { p: [a[0] + 0.02, EYE_Y + 0.06, a[1] + 0.12], l: [a[0] + 0.1, 0, a[1] + 0.95], f: 78 };
    const w = Math.pow(u, 1.5); const c = go(BENCH, eye, w); c.p[1] = mix(BENCH.p[1], eye.p[1], Math.pow(u, 2.2)) + Math.sin(Math.PI * u) * 1.2;
    const drift = t * 0.05; c.p[2] -= drift * (1 - u); put(c);
    return { ...base, id: 'bench', clip: 'bad', ct, fog: ramp(t, S.kid + 1.1, S.only), range: mix(9, 1.75, u), half: mix(1.5, 0.6, u), pitch: 0.75, hideA: u > 0.93, wave: 1, coach: 1, ring: lerpRing(t, 0.2, S.kid + 1.2) };
  }
  if (t < S.late - 0.12) { // その子の目：足元とボールだけ
    const ct = pw(t, [[S.only, 1.62], [S.late - 0.12, 2.02]]), a = posAt(CLIPS.bad, 0, ct), n = t - S.only;
    put({ p: [a[0] + 0.02 + 0.02 * Math.sin(n * 5), EYE_Y + 0.06 + 0.02 * Math.sin(n * 10), a[1] + 0.12], l: [a[0] + 0.1 + 0.05 * Math.sin(n * 3), 0, a[1] + 0.95], f: 78 - n * 3 }, 0.02 * Math.sin(n * 2.5));
    return { ...base, id: 'pov', clip: 'bad', ct, fog: 1, range: 1.75, half: 0.6, hideA: true, ghost: 0.05 };
  }
  if (t < S.before) { // 真上：間に合わない → 2秒戻す
    const back = t >= S.back - 0.25; const ct = back ? pw(t, [[S.back - 0.25, 3.1], [S.back + 0.25, 2.4], [S.before - 0.25, -0.95]]) : pw(t, [[S.late - 0.12, 1.95], [T_STEAL, 2.4], [S.back - 0.25, 3.1]]);
    const q = ramp(t, S.late - 0.12, S.back); put({ p: [1.05, mix(23.5, 25.5, q), mix(2.2, 2.0, q)], l: [1.05, 0, mix(0.9, 0.7, q)], f: 42 });
    const look = back ? 0 : ramp(t, S.late + 0.7, T_STEAL - 0.05) * 0.9; // 受けてから探し始めるが、途中で取られる
    return { ...base, id: back ? 'rewind' : 'late', clip: 'bad', ct, fog: 1, ghost: 0.34, yaw: look * rel('bad', 1.9, 2) * 0.55, range: mix(2.6, 5.5, look), half: 0.6, pitch: mix(0.7, 0.1, look), wave: 1, ring: 0.75 };
  }
  if (t < S.drill) { // 受ける前に顔を上げる → 見えていれば、すぐ出せる
    const ct = pw(t, goodMap), clip: ClipId = 'good', c = CLIPS[clip], a = posAt(c, 0, ct); const r = rel(clip, ct, 2);
    const up = ramp(t, T_REVEAL - 0.35, T_REVEAL + 0.35) * (1 - ramp(t, S.ready - 0.45, S.ready + 0.05)); const open = ramp(ct, 0.75, 1.35);
    const near: Cam = { p: [a[0] + 2.6, 1.3, a[1] + 4.4], l: [a[0] + 0.1, 1.75, a[1]], f: 34 }, near2: Cam = { p: [a[0] + 2.2, 1.35, a[1] + 3.7], l: [a[0] + 0.05, 1.8, a[1]], f: 34 };
    const wide: Cam = { p: [-5.4, 6.0, 9.6], l: [0.9, 0.2, -0.6], f: 46 }, wide2: Cam = { p: [-4.7, 5.0, 9.4], l: [0.7, 0.3, -0.6], f: 46 };
    const b = posAt(c, 2, 3.3); const chase: Cam = { p: [7.4, 3.9, 1.6], l: [b[0] * 0.55, 1.5, -7.0], f: 52 };
    put(keys(t, [[S.before, near], [T_REVEAL - 0.1, near2], [T_REVEAL + 1.15, wide], [S.ready + 0.9, wide2], [T_PASS + 0.05, wide2], [T_PASS + 0.62, { p: [1.4, 6.0, 7.0], l: [2.7, 1.1, -3], f: 50 }], [T_GOAL - 0.1, chase], [S.drill, { ...chase, p: [6.6, 3.3, 0.2] }]]));
    const mem = ramp(t, T_REVEAL + 0.25, T_REVEAL + 0.6) * (1 - ramp(t, T_PASS + 0.3, T_PASS + 0.9)); const fog = 1 - ramp(t, T_PASS + 0.1, T_PASS + 0.8);
    return { ...base, id: 'fix', clip, ct, fog, ghost: 0.2, yaw: Math.max(up, open) * r, range: mix(8.5, 15, up), half: mix(0.42, 0.55, up), pitch: mix(0.3, -0.02, up), mem, ring: mem, lift: ramp(t, T_REVEAL + 0.45, T_REVEAL + 0.9) * mem };
  }
  const dayTop: Cam = { p: [-0.4, 17.5, 14.5], l: [-0.4, 0, -3.0], f: 49 };
  if (t < S.name) { const ct = (t - S.drill) * 1.0; put(go(dayTop, { p: [-0.4, 16.2, 13.6], l: [-0.4, 0, -2.8], f: 49 }, smooth(ct / 4.2))); return { ...base, id: 'setup', clip: 'setup', ct, fog: 0, golden: 0.25, pitch: 0.2 }; }
  if (t < S.read) { // 名前を呼ぶ → 使って決めたら2点
    const ct = pw(t, c1Map), c = CLIPS.call1, a = posAt(c, 0, ct), up = ramp(t, L('name').cap[1].start - 0.2, L('name').cap[1].start + 0.4), open = ramp(ct, 0.8, 1.3); const look = Math.max(up * (1 - 0.0 * open), open);
    const k0: Cam = { p: [6.6, 4.6, 8.6], l: [-0.6, 1.9, -0.2], f: 50 }, k1: Cam = { p: [5.0, 3.1, 7.0], l: [-0.6, 2.2, -0.6], f: 52 }, k2: Cam = { p: [-7.4, 3.9, 1.6], l: [-1.8, 1.8, -7.0], f: 54 };
    put(keys(t, [[S.name, k0], [S.haru, k1], [E.haru + 0.15, k1], [E.haru + 0.85, { p: [-0.6, 5.6, 6.2], l: [-3.1, 1.7, -3.2], f: 54 }], [T_GOAL1 - 0.05, k2], [S.read, { ...k2, p: [-6.6, 3.3, 0.2] }]]));
    void a; const q = t - S.haru; return { ...base, id: 'call1', clip: 'call1', ct, fog: 0, golden: 0.25, yaw: look * rel('call1', ct, 2), pitch: mix(0.3, 0, look), ring: ramp(t, S.haru - 0.1, S.haru + 0.1) * (1 - ramp(ct, 2.3, 2.7)), wave: ramp(t, S.haru, S.haru + 0.2) * (1 - ramp(ct, 1.3, 1.6)), call: waves(q, 0) };
  }
  if (t < S.cant) { // 読まれたら別の味方へ
    const ct = pw(t, c2Map), sw = ramp(t, L('read').cap[1].start + 0.1, L('read').cap[1].start + 0.7); const up = ramp(ct, -0.4, 0.1);
    const k0: Cam = { p: [1.4, 10.5, 13.6], l: [-1.0, 0.6, -0.8], f: 52 }, k1: Cam = { p: [0.9, 9.2, 13.0], l: [-0.9, 0.7, -0.9], f: 52 }, k2: Cam = { p: [0.6, 5.2, 9.0], l: [-0.5, 1.1, -4.6], f: 48 };
    put(keys(t, [[S.read, k0], [S.sota, k1], [E.sota, k1], [T_GOAL2, k2], [S.cant, k2]]));
    return { ...base, id: 'call2', clip: 'call2', ct, fog: 0, golden: 0.25, yaw: mix(up * rel('call2', ct, 2), rel('call2', ct, 1), sw), pitch: 0, call: waves(t - S.sota, 0) };
  }
  if (t < S.teach) { // 見ていないと呼べない → 見えているかが声で分かる
    const c = CLIPS.good, ct = pw(t, [[S.cant, -0.9], [S.teach, -0.2]]), a = posAt(c, 0, ct); const up = ramp(t, S.voice + 0.35, S.voice + 0.95); const r = rel('good', ct, 2);
    const k0: Cam = { p: [a[0] + 2.3, 1.7, a[1] + 4.3], l: [a[0], 1.75, a[1]], f: 36 }, k1: Cam = { p: [a[0] - 2.4, 3.4, a[1] + 5.2], l: [0.8, 0.7, -1.2], f: 47 };
    put(keys(t, [[S.cant, k0], [S.voice + 0.2, { ...k0, p: [a[0] + 2.0, 1.65, a[1] + 3.8] }], [S.voice + 1.3, k1], [S.teach, { ...k1, p: [a[0] - 2.1, 3.2, a[1] + 4.9] }]]));
    return { ...base, id: 'why', clip: 'good', ct, fog: 1, ghost: 0.14, yaw: up * r, pitch: mix(0.78, 0, up), range: mix(1.7, 15, up), half: 0.55, mem: up, ring: up, lift: ramp(up, 0.7, 1), call: waves(t - (S.voice + 1.0), 0) };
  }
  // ベンチへ戻る。最後のコマは最初のコマと同じ構図（ループ）
  const ct = pw(t, [[S.teach, 0.2], [DUR, 1.18]]), up = ramp(t, S.ask - 0.05, S.ask + 0.5); put({ ...BENCH, p: [BENCH.p[0], BENCH.p[1], BENCH.p[2] + 0.02 * (DUR - t)] });
  const all = ramp(t, S.ask + 0.55, DUR - 0.05);
  return { ...base, id: 'loop', clip: 'bad', ct, fog: 1 - all, ghost: 0.3, yaw: up * rel('bad', ct, 2), pitch: mix(0.7, 0, up), range: mix(2.4, 16, up), half: mix(0.6, 0.72, up) + all * 2, wave: 1, coach: 1, ring: Math.max(up, 0.0) };
};
const lerpRing = (t: number, a: number, b: number) => ramp(t, a, a + 0.25) * (1 - ramp(t, b - 0.4, b));
const waves = (q: number, from: number) => (q < 0 || q > 1.6 ? undefined : [0, 1, 2, 3].map((i) => { const u = clamp((q - i * 0.13) / 0.95); return { from, r: 0.5 + 6.5 * (1 - Math.pow(1 - u, 2)), p: u <= 0 || u >= 1 ? 0 : (1 - u) * 0.8 }; }));

// ---- 文字 ----
const fonts = () => { const w = window as any; if (w.__v2f) return; w.__v2f = 1; const h = delayRender('fonts'); Promise.all([['Dela', 'fonts/Dela.ttf'], ['Zen', 'fonts/ZenKaku.ttf']].map(([n, f]) => new FontFace(n, `url(${staticFile(f)})`).load().then((x) => document.fonts.add(x)))).then(() => continueRender(h)); };
const SH = '0 2px 0 rgba(0,0,0,.35), 0 0 26px rgba(0,0,0,.55), 0 0 70px rgba(0,0,0,.4)';
type Sty = { y?: number; size?: number; font?: 'Zen' | 'Dela'; color?: string; hot?: Record<number, { size?: number; color?: string; font?: 'Zen' | 'Dela' }>; hold?: number; align?: 'left' | 'center' };
const STY: Partial<Record<LineId, Sty>> = {
  shout: { font: 'Dela', size: 150, y: 250 }, kid: { size: 72 }, only: { font: 'Dela', size: 160, y: 330, align: 'center', hold: 0.9 }, late: { hot: { 1: { size: 122, font: 'Dela', color: '#FF7A55' } }, hold: 0.8 },
  back: { font: 'Dela', size: 110, hold: 0.3 }, before: { hot: { 1: { size: 128, font: 'Dela', color: COL.warm } } }, look: { hot: { 1: { size: 128, font: 'Dela', color: '#FFF' } }, hold: 1.15 }, ready: { hot: { 1: { size: 128, font: 'Dela', color: COL.warm } }, hold: 0.9 },
  drill: { hot: { 1: { size: 78 } } }, one: { hot: { 1: { size: 132, font: 'Dela', color: '#FFE14A' } } }, name: { size: 74, hot: { 2: { size: 122, font: 'Dela', color: '#FFE14A' } }, hold: 0.25 }, two: { size: 72, hot: { 1: { size: 220, font: 'Dela', color: '#FFE14A' } }, hold: 0.6 },
  read: { size: 74 }, cant: { hot: { 1: { size: 104, font: 'Dela' } } }, voice: { hot: { 2: { size: 104, font: 'Dela', color: COL.warm } }, hold: 0.4 }, teach: {}, ask: { font: 'Dela', size: 112, color: COL.warm, y: 250, hold: 0.45 },
};
const Caption: React.FC<{ t: number }> = ({ t }) => {
  const i = T.lines.findIndex((l, k) => { const s = STY[l.id as LineId]; const next = T.lines[k + 1]?.start ?? DUR; return t >= l.start - 0.03 && t < Math.min(l.end + (s?.hold ?? 0.2), next - 0.03); });
  if (i < 0) return null; const l = T.lines[i]; if (l.who === 'K') return null; const s = STY[l.id as LineId] ?? {}; const y = s.y ?? 262;
  const end = Math.min(l.end + (s.hold ?? 0.2), (T.lines[i + 1]?.start ?? DUR + 9) - 0.03); const out = l.id === 'ask' ? 1 : 1 - ramp(t, end - 0.1, end);
  return <div style={{ position: 'absolute', left: 70, width: 850, top: y, opacity: out, textAlign: s.align ?? 'left' }}>
    {l.cap.map((c, k) => { const h = s.hot?.[k] ?? {}; const u = clamp((t - c.start + 0.03) / 0.16), e = 1 - Math.pow(1 - u, 3); const f = h.font ?? s.font ?? 'Zen', z = h.size ?? s.size ?? 78;
      return <div key={k} style={{ fontFamily: f, fontSize: z, lineHeight: 1.24, color: h.color ?? s.color ?? '#FFFFFF', textShadow: SH, whiteSpace: 'pre', letterSpacing: f === 'Dela' ? '-0.01em' : '0.01em', opacity: e, transform: `translateY(${(1 - e) * 22}px) scale(${f === 'Dela' ? 1 + (1 - e) * 0.12 : 1})`, transformOrigin: s.align === 'center' ? 'center' : 'left center' }}>{c.text}</div>; })}
  </div>;
};
const proj = (s: Shot, p: V, y: number) => { const v = new THREE.Vector3(p[0], y, p[1]).project(s.cam); return { x: (v.x + 1) * 540, y: (1 - v.y) * 960, ok: v.z < 1 }; };
const At: React.FC<{ s: Shot; i: number; h?: number; o: number; children: React.ReactNode; scale?: number; m?: number }> = ({ s, i, h = 2.25, o, children, scale = 1, m = 90 }) => {
  if (o <= 0.001) return null; const q = proj(s, posAt(CLIPS[s.clip], i, s.ct), h); if (!q.ok) return null;
  return <div style={{ position: 'absolute', left: clamp(q.x, m, 1010 - m), top: q.y, transform: `translate(-50%,-100%) scale(${scale})`, transformOrigin: '50% 100%', opacity: o, whiteSpace: 'pre' }}>{children}</div>;
};
const Name: React.FC<{ s: Shot; i: number; o: number; n: string }> = ({ s, i, o, n }) => <At s={s} i={i} o={o}><div style={{ fontFamily: 'Zen', fontSize: 38, color: '#fff', background: 'rgba(12,16,30,.72)', borderRadius: 30, padding: '4px 22px 7px' }}>{n}</div></At>;
const Call: React.FC<{ s: Shot; t: number; at: number; n: string; size?: number }> = ({ s, t, at, n, size = 170 }) => { const u = clamp((t - at) / 0.18), e = 1 + 0.35 * Math.sin(Math.PI * Math.min(1, u)) * (1 - u); return <At s={s} i={0} h={2.35} m={n.length * size * 0.56} o={u * (1 - ramp(t, at + 1.0, at + 1.25))} scale={(0.4 + 0.6 * u) * e}><div style={{ fontFamily: 'Dela', fontSize: size, color: '#FFE14A', WebkitTextStroke: '20px #14182a', paintOrder: 'stroke fill', lineHeight: 1.05 }}>{n}</div></At>; };
const Pts: React.FC<{ t: number; at: number; n: string; y?: number }> = ({ t, at, n, y = 1230 }) => { const u = clamp((t - at) / 0.2); if (t < at || t > at + 1.2) return null; return <div style={{ position: 'absolute', left: 70, width: 850, top: y, textAlign: 'center', fontFamily: 'Dela', fontSize: 260, color: '#FFE14A', WebkitTextStroke: '26px #14182a', paintOrder: 'stroke fill', transform: `scale(${1.7 - 0.7 * (1 - Math.pow(1 - u, 3))})`, opacity: u * (1 - ramp(t, at + 0.95, at + 1.2)) }}>{n}</div>; };
const flash = (t: number, a: number, d: number) => (t < a ? 0 : Math.max(0, 1 - (t - a) / d));

const Clock: React.FC<{ t: number; s: Shot }> = ({ t, s }) => { // 巻き戻しの秒数。輪が減る向きに回る
  if (s.id !== 'rewind') return null; const o = ramp(t, S.back - 0.1, S.back + 0.05) * (1 - ramp(t, S.before - 0.2, S.before)); const v = clamp((2.4 - s.ct) / 3.35) * 2; const R = 150, C = 2 * Math.PI * R;
  return <svg width={400} height={400} viewBox="-200 -200 400 400" style={{ position: 'absolute', left: 295, top: 1290, opacity: o }}><circle r={R} fill="rgba(4,7,18,.6)" stroke="rgba(255,255,255,.18)" strokeWidth={14} /><circle r={R} fill="none" stroke={COL.warm} strokeWidth={14} strokeLinecap="round" strokeDasharray={`${(C * v) / 2} ${C}`} transform="rotate(-90) scale(1,-1)" /><text textAnchor="middle" y={30} fontFamily="Dela" fontSize={84} fill="#fff">{`-${v.toFixed(1)}`}</text></svg>;
};
let world: World | null = null; let worldCanvas: HTMLCanvasElement | null = null;
export const Film: React.FC = () => {
  fonts(); const f = useCurrentFrame(), t = f / 30; const ref = useRef<HTMLCanvasElement>(null); const s = stateAt(t);
  useLayoutEffect(() => { if (!world || worldCanvas !== ref.current) { world = new World(ref.current!); worldCanvas = ref.current; } world.draw(s); });
  const cut = Math.max(...[S.late - 0.12, S.drill, S.read, S.cant].map((a) => flash(t, a, 0.14))) * 0.35; const steal = flash(t, T_STEAL, 0.45); const names = s.id === 'setup' ? ramp(t, S.one, S.one + 0.3) : s.id === 'call1' ? 1 - ramp(t, T_GOAL1 - 0.9, T_GOAL1 - 0.6) : s.id === 'call2' ? 1 - ramp(t, T_GOAL2 - 0.6, T_GOAL2 - 0.3) : 0;
  return <AbsoluteFill style={{ background: '#05070f' }}>
    <canvas ref={ref} width={1080} height={1920} style={{ width: 1080, height: 1920, transform: steal > 0 ? `translate(${Math.sin(f * 2.4) * 16 * steal}px, ${Math.cos(f * 3.1) * 10 * steal}px) scale(1.02)` : undefined }} />
    <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(8,12,30,${0.34 - 0.1 * s.fog}) 0%, rgba(8,12,30,.24) 24%, rgba(5,8,20,0) 40%)` }} />
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse 75% 62% at 50% 52%, transparent 55%, rgba(4,6,16,.36) 100%)' }} />
    {s.id === 'pov' && <AbsoluteFill style={{ background: 'radial-gradient(ellipse 46% 30% at 50% 47%, transparent 40%, rgba(3,4,10,.94) 100%)' }} />}
    {s.id === 'rewind' && <AbsoluteFill style={{ background: `repeating-linear-gradient(180deg, rgba(255,255,255,.055) 0 3px, transparent 3px 11px)`, backgroundPositionY: `${-f * 37}px` }} />}
    {steal > 0 && <AbsoluteFill style={{ background: '#FF4A22', opacity: steal * 0.38 }} />}
    {cut > 0 && <AbsoluteFill style={{ background: '#FFE9C8', opacity: cut }} />}
    {(s.id === 'bench') && <At s={s} i={2} h={2.75} o={ramp(t, E.shout + 0.2, E.shout + 0.4) * (1 - ramp(t, S.kid + 0.5, S.kid + 0.9))}><div style={{ fontFamily: 'Zen', fontSize: 40, color: '#1a1205', background: '#FFE9B0', borderRadius: 30, padding: '4px 22px 8px' }}>フリー</div></At>}
    {(s.id === 'late') && <At s={s} i={2} h={2.4} o={ramp(t, S.late + 0.1, S.late + 0.35)}><div style={{ fontFamily: 'Zen', fontSize: 40, color: '#FFE9B0', transform: 'translateY(190px)' }}>ここにいる</div></At>}
    <Name s={s} i={1} o={s.id === 'call1' || t > S.sota - 0.1 ? 0 : names} n="ソウタ" /><Name s={s} i={2} o={s.id === 'call1' && t > S.haru - 0.05 ? 0 : names} n="ハル" />
    <Call s={s} t={s.id === 'call1' ? t : -9} at={S.haru} n="ハル！" /><Call s={s} t={s.id === 'call2' ? t : -9} at={S.sota} n="ソウタ！" />
    {s.id === 'why' && <At s={s} i={0} h={2.15} o={ramp(t, S.cant + 0.5, S.cant + 0.7) * (1 - ramp(t, S.voice + 0.2, S.voice + 0.4))}><div style={{ fontFamily: 'Dela', fontSize: 96, color: '#aab4d6' }}>……？</div></At>}
    <Call s={s} t={s.id === 'why' ? t : -9} at={S.voice + 1.0} n="ハル！" size={130} />
    <Pts t={s.id === 'call1' ? t : -9} at={T_GOAL1} n="+2" /><Pts t={s.id === 'call2' ? t : -9} at={T_GOAL2} n="+2" />
    <Clock t={t} s={s} />
    <Caption t={t} />
    <Audio src={staticFile('voice/16-v2.wav')} />
  </AbsoluteFill>;
};

// サムネイル：同じ世界の1場面。足元しか見えていない子と、奥で手を上げる味方
export const ThumbV2: React.FC = () => {
  fonts(); const ref = useRef<HTMLCanvasElement>(null); const cam = new THREE.PerspectiveCamera(50, 1080 / 1920, 0.05, 200); cam.position.set(-4.3, 3.9, 8.2); cam.lookAt(0.25, 2.0, -0.6); cam.updateMatrixWorld();
  const s: Shot = { id: 'thumb', cam, now: 0.3, clip: 'bad', ct: 1.3, fog: 1, ghost: 0.2, half: 0.62, range: 2.5, pitch: 0.7, golden: 1, wave: 1, ring: 1, mem: 1 };
  useLayoutEffect(() => { new World(ref.current!).draw(s); });
  return <AbsoluteFill style={{ background: '#05070f' }}><canvas ref={ref} width={1080} height={1920} />
    <div style={{ position: 'absolute', left: 60, top: 235, fontFamily: 'Dela', whiteSpace: 'pre', lineHeight: 1.12 }}><div style={{ fontSize: 132, color: '#fff', textShadow: SH }}>空いてるのに</div><div style={{ fontSize: 176, color: '#FFE14A', textShadow: SH }}>見えない</div></div>
  </AbsoluteFill>;
};
