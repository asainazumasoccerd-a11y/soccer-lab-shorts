import React, { useLayoutEffect, useRef } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import { CLIPS, ClipId, L, LineId, T, ballAt, clamp, feetAt, mix, posAt, pw, ramp, smooth } from './motion';
import { COL, State, World } from './world';

const S = Object.fromEntries(T.lines.map((l) => [l.id, l.start])) as Record<LineId, number>;
const E = Object.fromEntries(T.lines.map((l) => [l.id, l.end])) as Record<LineId, number>;
export const DUR = T.duration; const cap2 = (id: LineId) => L(id).cap[1].start;

type P3 = [number, number, number]; type Cam = { p: P3; l: P3; f: number };
const v3 = (a: P3, b: P3, u: number) => a.map((x, i) => mix(x, b[i], u)) as P3;
const go = (a: Cam, b: Cam, u: number): Cam => ({ p: v3(a.p, b.p, u), l: v3(a.l, b.l, u), f: mix(a.f, b.f, u) });
const keys = (t: number, ks: [number, Cam][]): Cam => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) return go(ks[i - 1][1], ks[i][1], smooth((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0]))); return ks[ks.length - 1][1]; };

// ---- 時刻の対応（動画の秒 → 動きの秒）と、音を合わせる時刻 ----
const CT0 = 0.9;
export const T_STEP0 = 0.34, T_SHUT = cap2('late') + 0.5, T_STEAL = cap2('shut') + 0.35;
const badMap: [number, number][] = [[0, CT0], [T_STEP0, 1.26], [S.shout, 1.3], [E.shout, 1.42], [E.late, 1.6], [S.shut + 0.2, 1.72], [T_STEAL, 2.3], [E.shut, 2.85], [S.sign - 0.25, 3.3]];
export const T_FOOT = S.step + 0.62, T_OPEN = cap2('open') + 0.1;
export const T_RUN = E.now - 0.12, T_LINE = S.drill - 0.62;
const nowMap: [number, number][] = [[S.now - 0.1, 1.39], [T_RUN, 1.46], [T_RUN + 0.75, 2.25], [T_LINE, 3.22], [S.drill, 3.85]];
export const T_FOOT2 = cap2('rule') + 0.55, T_LINE2 = cap2('one') + 0.95;
const drillMap: [number, number][] = [[S.drill, -1.45], [S.rule, 0.4], [cap2('rule') + 0.2, 1.0], [T_FOOT2, 1.26], [S.one, 1.42], [T_LINE2, 3.22], [S.steal, 3.9]];
export const T_STEAL2 = S.steal + 0.62, T_LINE3 = cap2('steal') + 0.95;
const stealMap: [number, number][] = [[S.steal, 1.5], [T_STEAL2, 2.28], [T_LINE3, 3.98], [S.feint, 4.6]];
export const T_FAKE = cap2('feint') + 0.12, T_REAL = E.feint + 0.42, T_LINE4 = S.after - 0.5;
const feintMap: [number, number][] = [[S.feint, 0.1], [cap2('feint') - 0.1, 0.55], [T_FAKE, 0.76], [E.feint - 0.05, 1.05], [T_REAL, 1.81], [T_LINE4, 3.77], [S.after, 4.2]];

const HOOK: Cam = { p: [1.35, 3.45, 6.7], l: [-0.12, 1.0, -0.8], f: 45 };
export type Shot = State & { id: string };
export const stateAt = (t: number): Shot => {
  const cam = new THREE.PerspectiveCamera(45, 1080 / 1920, 0.05, 200);
  const put = (c: Cam) => { cam.fov = c.f; cam.position.set(...c.p); cam.lookAt(...c.l); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
  const base = { cam, now: t, dark: 0 };
  if (t < S.sign - 0.25) { // 声が届くころには、扉は閉まっている
    const ct = pw(t, badMap); const u = ramp(t, E.shout, S.shut); put(keys(t, [[0, HOOK], [E.shout, { ...HOOK, p: [1.25, 3.3, 6.4] }], [T_SHUT, { p: [1.1, 3.0, 5.9], l: [-0.25, 0.97, -0.8], f: 45 }], [S.shut + 0.3, { p: [1.2, 3.1, 6.1], l: [-0.3, 0.95, -0.7], f: 45 }], [S.sign - 0.25, { p: [1.6, 2.7, 6.2], l: [-0.3, 0.8, -0.2], f: 47 }]]));
    const open = t < E.shout ? ramp(t, T_STEP0 - 0.06, T_STEP0 + 0.2) : 1 - Math.pow(clamp((t - E.shout - 0.2) / (T_SHUT - E.shout - 0.2)), 1.7);
    return { ...base, id: 'hook', clip: 'bad', ct, dark: 0.55 * u * (1 - ramp(t, T_STEAL - 0.4, T_STEAL)), ghost: 0.5, s1: [0, 0.8, 0.4, 3.4], door: ramp(t, T_STEP0 - 0.1, T_STEP0 + 0.08) * (1 - ramp(t, T_STEAL - 0.15, T_STEAL + 0.3)), open, path: open * 0.8 * ramp(t, T_STEP0, T_STEP0 + 0.25),
      coach: 1, mega: ramp(t, S.shout - 0.3, S.shout) * (1 - ramp(t, E.shout, E.shout + 0.5)), faceA: { look: mix(-0.9, 0, ramp(t, T_SHUT - 0.1, T_SHUT + 0.1)), brow: 0 }, headA: mix(0.4, 0.05, ramp(t, T_SHUT - 0.1, T_SHUT + 0.2)) };
  }
  if (t < S.feet - 0.16) { // 巻き戻す
    const ct = pw(t, [[S.sign - 0.25, 3.3], [S.sign + 1.25, 0.5], [S.feet, 0.35]]); const u = smooth((t - S.sign - 0.2) / (S.feet - S.sign)); put(go({ p: [1.6, 2.7, 6.2], l: [-0.3, 0.8, -0.2], f: 47 }, { p: [1.0, 1.0, 3.0], l: [0, 1.12, -0.4], f: 44 }, u));
    return { ...base, id: 'rewind', clip: 'bad', ct, dark: ramp(t, S.sign - 0.2, S.sign + 0.9), ghost: 0.35, s1: [0, 0.3, -0.45, mix(4, 1.0, u)], coach: 1, hideA: u > 0.7 };
  }
  if (t < S.only - 0.12) { // 相手の足だけ
    const ct = pw(t, [[S.feet - 0.16, -0.75], [S.only - 0.12, 0.62]]), d = posAt(CLIPS.good, 1, ct), u = (t - S.feet + 0.16) / (S.only - S.feet); put({ p: [mix(0.75, 0.35, u), 0.3, d[1] + mix(2.0, 1.75, u)], l: [0, 0.42, d[1]], f: 40 });
    return { ...base, id: 'feet', clip: 'good', ct, dark: 1, ghost: 0.05, hideA: true, s1: [d[0], 0.2, d[1], 1.05], coach: 1, foot: 0 };
  }
  if (t < T_OPEN - 0.55) { // その子の目：ボールだけ → 少し上げると足が見える → 1歩出る
    const ct = pw(t, [[S.only - 0.12, -0.9], [E.miss, 0.0], [S.step, 0.95], [T_FOOT, 1.26], [T_FOOT + 0.3, 1.36], [S.now, 1.39]]), a = posAt(CLIPS.good, 0, ct), b = ballAt(CLIPS.good, ct), d = posAt(CLIPS.good, 1, ct); const up = ramp(t, cap2('up') - 0.15, cap2('up') + 0.65), out = 0;
    const n = t - S.only, bob = 0.025 * Math.sin(n * 7) * (1 - ramp(t, T_FOOT - 0.3, T_FOOT)); void out;
    const eye: P3 = [a[0] + 0.03 + bob * 0.6, 1.55 + Math.abs(bob), a[1] - 0.12]; put({ p: eye, l: [mix(b[0], b[0] * 0.3 + d[0] * 0.85, up), mix(0.1, 0.42, up), mix(b[1], d[1] + 0.55, up)], f: mix(56, 63, up) });
    return { ...base, id: 'pov', clip: 'good', ct, dark: 1, ghost: mix(0.02, 0.1, up), hideA: true, s1: [b[0], 0.1, b[1], mix(0.62, 0.7, up)], s2: [d[0], 0.3, d[1] + 0.05, 0.05 + 1.2 * up], coach: 1, shock: (t - T_FOOT) / 0.8, foot: ramp(t, T_FOOT - 0.1, T_FOOT + 0.1), faceD: { look: -0.6 } };
  }
  if (t < S.now - 0.1) { // 止まった時間の中で視点が抜け出し、扉があく
    const ct = pw(t, [[S.open, 1.37], [S.now, 1.39]]), a = posAt(CLIPS.good, 0, ct), T0 = T_OPEN - 0.55, u = ramp(t, T0, T_OPEN + 0.35);
    const A: Cam = { p: [a[0] + 0.03, 1.55, a[1] - 0.12], l: [0.42, 0.42, -0.07], f: 63 }, B: Cam = { p: [1.25, 3.2, 6.3], l: [-0.15, 1.0, -0.8], f: 45 }; const c = go(A, B, u); c.p[1] += Math.sin(Math.PI * u) * 0.5; c.p[0] += Math.sin(Math.PI * u) * 0.5; put(c); const op = ramp(t, T_OPEN, T_OPEN + 0.3);
    return { ...base, id: 'freeze', clip: 'good', ct, dark: 1 - 0.35 * ramp(t, T_OPEN, T_OPEN + 0.6), ghost: 0.3, hideA: u < 0.3, s1: [a[0], 0.8, a[1], mix(0.4, 1.7, u)], s2: [0.3, 0.35, -0.55, 1.3], coach: 1, foot: 1, door: ramp(t, T_OPEN - 0.3, T_OPEN - 0.05), open: op, path: op, faceA: { look: -0.1, brow: 0.5 }, headA: 0.12 };
  }
  if (t < S.drill) { // 声を出すのは、足を見たその子
    const ct = pw(t, nowMap); if (t < T_RUN + 0.1) put(go({ p: [-1.0, 1.35, -0.9], l: [-0.05, 1.42, 1.4], f: 38 }, { p: [-1.0, 1.3, -0.6], l: [-0.05, 1.42, 1.4], f: 38 }, ramp(t, S.now - 0.1, T_RUN + 0.1)));
    else put(keys(t, [[T_RUN + 0.1, { p: [-0.1, 1.5, -8.3], l: [-0.75, 0.95, -0.6], f: 36 }], [T_RUN + 0.85, { p: [-0.1, 1.7, -9.2], l: [-0.95, 0.95, -1.2], f: 40 }], [S.drill, { p: [0.5, 2.1, -11.2], l: [-0.9, 0.95, -5.5], f: 46 }]]));
    return { ...base, id: 'now', clip: 'good', ct, dark: 0.6 * (1 - ramp(t, S.now + 0.1, T_RUN + 0.4)), ghost: 0.35, s1: [0, 1, 1.4, 2], coach: 0, door: 1 - ramp(t, T_RUN + 1.0, T_RUN + 1.4), open: 1, path: 1 - ramp(t, T_RUN + 0.7, T_RUN + 1.2), faceA: { look: 0.2, mouth: ramp(t, S.now - 0.05, S.now + 0.08) * (1 - ramp(t, E.now, E.now + 0.4)) + ramp(t, T_LINE, T_LINE + 0.2), brow: 1 }, headA: 0.0, lineA: ramp(t, T_LINE - 0.05, T_LINE + 0.05), kidsUp: ramp(t, T_LINE, T_LINE + 0.3) };
  }
  if (t < S.steal) { // 練習：守る子は、まず右か左に1歩
    const ct = pw(t, drillMap); const W: Cam = { p: [0, 14.2, 10.4], l: [0, 0, -0.75], f: 47 }; const C: Cam = { p: [2.5, 3.5, 5.4], l: [-0.1, 0.8, -0.75], f: 48 };
    put(keys(t, [[S.drill, W], [E.drill - 0.2, { ...W, p: [0, 13.3, 9.8] }], [S.rule + 0.7, C], [S.one, { ...C, p: [2.3, 3.3, 5.1] }], [S.one + 0.75, { p: [1.7, 4.4, 5.0], l: [-0.6, 0.6, -1.4], f: 48 }], [T_LINE2, { p: [1.1, 6.6, 1.6], l: [-0.8, 0.4, -5.2], f: 46 }], [S.steal, { p: [1.0, 6.4, 1.2], l: [-0.8, 0.4, -5.6], f: 46 }]])); const op = ramp(t, T_FOOT2 - 0.03, T_FOOT2 + 0.2);
    return { ...base, id: 'drill', clip: 'good', ct, coach: 1, foot: op * (1 - ramp(t, S.one + 0.3, S.one + 0.6)), shock: (t - T_FOOT2) / 0.8, door: op * (1 - ramp(ct, 2.6, 3)), open: op, path: op * (1 - ramp(ct, 2.6, 3)), lineA: Math.max(ramp(t, S.one, S.one + 0.2) * 0.45, ramp(t, T_LINE2 - 0.05, T_LINE2 + 0.05)), faceA: { look: -0.2 }, headA: 0.15, kidsUp: ramp(t, T_LINE2, T_LINE2 + 0.3) };
  }
  if (t < S.feint) { // 守る子も、奪って逆の線へ
    const ct = pw(t, stealMap); put(keys(t, [[S.steal, { p: [2.3, 2.7, 8.8], l: [-0.35, 0.8, 0.3], f: 42 }], [T_STEAL2, { p: [2.0, 2.6, 9.0], l: [-0.5, 0.8, 0.5], f: 42 }], [S.feint, { p: [1.0, 2.6, 11.6], l: [-0.75, 0.85, 4.6], f: 46 }]]));
    return { ...base, id: 'steal', clip: 'bad', ct, coach: 1, lineD: Math.max(0.45, ramp(t, T_LINE3 - 0.05, T_LINE3 + 0.05)), faceD: { look: 0, mouth: ramp(t, T_LINE3, T_LINE3 + 0.2), brow: 1 }, faceA: { look: -0.2 }, headA: 0.1 };
  }
  if (t < S.after) { // 慣れたら、フリもあり
    const ct = pw(t, feintMap), real = ct > 1.5; const op = ramp(t, T_REAL - 0.03, T_REAL + 0.2); put(keys(t, [[S.feint, { p: [-1.2, 3.3, 6.6], l: [0.05, 1.0, -0.8], f: 46 }], [T_REAL, { p: [-1.15, 3.2, 6.3], l: [0.12, 1.0, -0.8], f: 45 }], [T_REAL + 0.45, { p: [-1.2, 4.4, 5.2], l: [0.6, 0.6, -1.4], f: 48 }], [T_LINE4, { p: [-1.0, 6.6, 1.6], l: [0.8, 0.4, -5.2], f: 46 }], [S.after, { p: [-0.9, 6.4, 1.2], l: [0.8, 0.4, -5.6], f: 46 }]]));
    return { ...base, id: 'feint', clip: 'feint', ct, coach: 1, coachX: 2.1, side: real ? 1 : -1, door: real ? op * (1 - ramp(ct, 3.2, 3.6)) : ramp(t, T_FAKE - 0.15, T_FAKE) * (1 - ramp(t, E.feint, E.feint + 0.2)), open: real ? op : 0.32 * ramp(t, T_FAKE - 0.1, T_FAKE + 0.05) * (1 - ramp(t, T_FAKE + 0.1, T_FAKE + 0.35)), path: real ? op * (1 - ramp(ct, 3, 3.4)) : 0, shock: real ? (t - T_REAL) / 0.8 : -1, foot: real ? op * (1 - ramp(ct, 2.3, 2.6)) : 0, lineA: ramp(t, T_LINE4 - 0.05, T_LINE4 + 0.05), kidsUp: ramp(t, T_LINE4, T_LINE4 + 0.3), faceA: { look: -0.1 }, headA: 0.12 };
  }
  if (t < S.again - 0.3) { // コーチは終わってから聞く
    const u = ramp(t, S.after, S.again); put(go({ p: [0.5, 1.9, -1.6], l: [1.35, 1.8, -8.0], f: 37 }, { p: [0.6, 1.85, -2.0], l: [1.35, 1.8, -8.0], f: 37 }, u)); const q = ramp(t, S.ask - 0.05, S.ask + 0.1) * (1 - ramp(t, E.ask, E.ask + 0.2));
    return { ...base, id: 'ask', clip: 'feint', ct: 4.86, coach: 1, coachX: 1.85, hideD: true, yawA: 0.95, faceA: { look: 0.5, brow: 0.4 + 0.6 * q, mouth: 0.15 }, headA: -0.18, mega: 0, coachTalk: q } as Shot;
  }
  // 冒頭へ戻る。最後のコマの次が、最初のコマ
  const ct = pw(t, [[S.again - 0.3, -0.9], [S.watch, 0.0], [DUR, CT0]]), d = posAt(CLIPS.bad, 1, ct); const k = ramp(t, S.again - 0.3, S.watch + 0.6); put(go({ p: [1.6, 4.1, 7.7], l: [-0.05, 0.9, -0.8], f: 45 }, HOOK, k)); const g = ramp(t, cap2('watch') - 0.1, cap2('watch') + 0.2) * (1 - ramp(t, DUR - 0.4, DUR - 0.03));
  return { ...base, id: 'loop', clip: 'bad', ct, coach: 1, dark: 0.8 * g, ghost: 0.35, s1: [d[0], 0.25, d[1], 1.35], faceA: { look: -0.9, brow: 0 }, headA: 0.4 };
};

// ---- 文字 ----
const fonts = () => { const w = window as any; if (w.__v2f) return; w.__v2f = 1; const h = delayRender('fonts'); Promise.all([['Dela', 'fonts/Dela.ttf'], ['Zen', 'fonts/ZenKaku.ttf']].map(([n, f]) => new FontFace(n, `url(${staticFile(f)})`).load().then((x) => document.fonts.add(x)))).then(() => continueRender(h)); };
const SH = '0 2px 0 rgba(0,0,0,.4), 0 0 26px rgba(0,0,0,.6), 0 0 70px rgba(0,0,0,.45)';
type F = 'Zen' | 'Dela'; type Sty = { y?: number; size?: number; font?: F; color?: string; hot?: Record<number, { size?: number; color?: string; font?: F }>; hold?: number; align?: 'left' | 'center' };
const big = (size: number, color = '#FFFFFF') => ({ size, color, font: 'Dela' as F });
const STY: Partial<Record<LineId, Sty>> = {
  late: { hot: { 1: big(126, '#FF7A66') }, hold: 0.3 }, shut: { size: 74, hot: { 1: big(104, '#FF7A66') }, hold: 0.45 }, sign: { hot: { 1: big(126) }, hold: 0.35 }, feet: { font: 'Dela', size: 168, color: COL.mint, y: 300, hold: 0.6 },
  only: { size: 76, hold: 0.12 }, miss: { font: 'Dela', size: 132, hold: 0.3 }, up: { hot: { 1: big(122) }, hold: 0.5 }, step: { font: 'Dela', size: 140, color: COL.mint, hold: 0.4 }, open: { hot: { 1: big(190, COL.mint) }, hold: 0.45 },
  drill: { hot: { 1: { size: 76 } }, hold: 0.25 }, rule: { hot: { 1: big(112, COL.mint) }, hold: 0.25 }, one: { size: 78, hold: 0.35 }, steal: { size: 78, hold: 0.35 }, feint: { hot: { 1: big(108, '#FFD35C') }, hold: 0.6 }, after: { hot: { 1: big(118) }, hold: 0.3 }, again: { font: 'Dela', size: 128 }, watch: { hot: { 1: big(140, COL.mint) }, hold: 0.45 },
};
const Caption: React.FC<{ t: number }> = ({ t }) => {
  const endOf = (i: number) => Math.min(T.lines[i].end + (STY[T.lines[i].id as LineId]?.hold ?? 0.2), (T.lines[i + 1]?.start ?? DUR + 9) - 0.03);
  const i = T.lines.findIndex((l, k) => t >= l.start - 0.03 && t < endOf(k)); if (i < 0) return null; const l = T.lines[i], s = STY[l.id as LineId]; if (!s) return null; const out = 1 - ramp(t, endOf(i) - 0.1, endOf(i));
  return <div style={{ position: 'absolute', left: 70, width: 850, top: s.y ?? 256, opacity: out, textAlign: s.align ?? 'left' }}>{l.cap.map((c, k) => { const h = s.hot?.[k] ?? {}; const u = clamp((t - c.start + 0.03) / 0.16), e = 1 - Math.pow(1 - u, 3), f = h.font ?? s.font ?? 'Zen', z = h.size ?? s.size ?? 80;
    return <div key={k} style={{ fontFamily: f, fontSize: z, lineHeight: 1.24, color: h.color ?? s.color ?? '#fff', textShadow: SH, whiteSpace: 'pre', opacity: e, transform: `translateY(${(1 - e) * 22}px) scale(${f === 'Dela' ? 1 + (1 - e) * 0.14 : 1})`, transformOrigin: 'left center' }}>{c.text}</div>; })}</div>;
};
const proj = (s: Shot, x: number, y: number, z: number) => { const v = new THREE.Vector3(x, y, z).project(s.cam); return { x: (v.x + 1) * 540, y: (1 - v.y) * 960, ok: v.z < 1 }; };
const Pop: React.FC<{ x: number; y: number; t: number; at: number; dur: number; size: number; color?: string; children: React.ReactNode; m?: number }> = ({ x, y, t, at, dur, size, color = '#FFE14A', children, m = 200 }) => { if (t < at || t > at + dur) return null; const u = clamp((t - at) / 0.2), e = (0.5 + 0.5 * u) * (1 + 0.3 * Math.sin(Math.PI * u)); return <div style={{ position: 'absolute', left: clamp(x, m, 940 - m + 60), top: y, transform: `translate(-50%,-50%) scale(${e})`, opacity: u * (1 - ramp(t, at + dur - 0.2, at + dur)), fontFamily: 'Dela', fontSize: size, lineHeight: 1.1, textAlign: 'center', whiteSpace: 'pre', color, WebkitTextStroke: `${Math.round(size * 0.13)}px #10142a`, paintOrder: 'stroke fill' }}>{children}</div>; };
// コーチの声：飛んでいって、扉が閉まるころに届く
const Voice: React.FC<{ t: number; s: Shot }> = ({ t, s }) => {
  if (s.id !== 'hook' || t < S.shout - 0.02) return null; const w = L('shout').cap, a = proj(s, 1.75, 2.5, -7.7), h = posAt(CLIPS.bad, 0, s.ct), b = proj(s, h[0], 1.75, h[1]); const fly = Math.pow(clamp((t - E.shout - 0.05) / (T_SHUT + 0.12 - E.shout - 0.05)), 0.85), gone = ramp(t, T_SHUT + 0.12, T_SHUT + 0.3);
  if (gone >= 1) return null; const x = mix(500, b.x, fly), y = mix(455, b.y - 60, fly) - Math.sin(Math.PI * fly) * 60, z = mix(1, 0.4, fly); void a;
  return <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) scale(${z * (1 + 0.5 * gone)})`, opacity: 1 - gone, fontFamily: 'Dela', fontSize: 188, lineHeight: 1.1, textAlign: 'center', whiteSpace: 'pre', color: '#fff', WebkitTextStroke: '22px #10142a', paintOrder: 'stroke fill' }}>{w.map((c, k) => { const u = clamp((t - c.start + 0.03) / 0.14); return <div key={k} style={{ opacity: u, transform: `scale(${1.5 - 0.5 * (1 - Math.pow(1 - u, 3))}) translateX(${Math.sin(t * 90) * 5 * (1 - fly) * (t < E.shout ? 1 : 0)}px)` }}>{c.text}</div>; })}</div>;
};
const Tag: React.FC<{ s: Shot; i: 0 | 1; o: number; n: string }> = ({ s, i, o, n }) => { if (o <= 0.001) return null; const p = posAt(CLIPS[s.clip], i, s.ct), q = proj(s, p[0], 1.85, p[1]); return <div style={{ position: 'absolute', left: q.x, top: q.y, transform: 'translate(-50%,-100%)', opacity: o, fontFamily: 'Zen', fontSize: 40, color: '#fff', background: i ? 'rgba(74,54,190,.92)' : 'rgba(196,116,0,.95)', borderRadius: 30, padding: '4px 24px 8px', whiteSpace: 'pre' }}>{n}</div>; };
const Arrows: React.FC<{ s: Shot; t: number }> = ({ s, t }) => { const o = ramp(t, cap2('rule') - 0.1, cap2('rule') + 0.1) * (1 - ramp(t, T_FOOT2 - 0.15, T_FOOT2)); if (s.id !== 'drill' || o <= 0) return null; const p = posAt(CLIPS.good, 1, s.ct); const k = 14 * Math.sin(t * 14);
  return <>{[-1, 1].map((d) => { const q = proj(s, p[0] + d * 0.85, 0.15, p[1]); return <svg key={d} width={130} height={110} viewBox="-65 -55 130 110" style={{ position: 'absolute', left: q.x - 65 + d * k, top: q.y - 55, opacity: o }}><path d="M-50 -16 H8 V-44 L54 0 L8 44 V16 H-50 Z" transform={`scale(${d},1)`} fill={COL.mint} stroke="#10142a" strokeWidth={10} strokeLinejoin="round" paintOrder="stroke" /></svg>; })}</>; };
const flash = (t: number, a: number, d: number) => (t < a ? 0 : Math.max(0, 1 - (t - a) / d));

let world: World | null = null, worldCanvas: HTMLCanvasElement | null = null;
export const FilmV17: React.FC = () => {
  fonts(); const f = useCurrentFrame(), t = f / 30, ref = useRef<HTMLCanvasElement>(null), s = stateAt(t);
  useLayoutEffect(() => { if (!world || worldCanvas !== ref.current) { world = new World(ref.current!); worldCanvas = ref.current; } world.draw(s); });
  const cut = Math.max(...[S.steal, S.feint, S.after, S.again - 0.3].map((a) => flash(t, a, 0.13))) * 0.3, slam = flash(t, T_SHUT, 0.35), steal = flash(t, T_STEAL, 0.4), shake = Math.max(slam * 0.8, steal);
  const score = (id: string, at: number, c: string) => s.id === id && <Pop x={500} y={1290} t={t} at={at} dur={1.1} size={270} color={c}>+1</Pop>; const ap = posAt(CLIPS.good, 0, 1.39), nq = s.id === 'now' ? proj(s, ap[0], 1.85, ap[1]) : null;
  return <AbsoluteFill style={{ background: '#04060e' }}>
    <canvas ref={ref} width={1080} height={1920} style={{ width: 1080, height: 1920, transform: shake > 0 ? `translate(${Math.sin(f * 2.4) * 15 * shake}px, ${Math.cos(f * 3.1) * 11 * shake}px) scale(1.02)` : undefined }} />
    <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(6,9,26,.5) 0%, rgba(6,9,26,.3) 22%, rgba(5,8,20,0) 40%)' }} />
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse 75% 62% at 50% 54%, transparent 55%, rgba(4,6,16,.42) 100%)' }} />
    {s.id === 'rewind' && <AbsoluteFill style={{ background: 'repeating-linear-gradient(180deg, rgba(255,255,255,.06) 0 3px, transparent 3px 11px)', backgroundPositionY: `${-f * 37}px`, opacity: 1 - ramp(t, S.sign + 1.0, S.sign + 1.4) }} />}
    {Math.max(slam * 0.5, steal) > 0 && <AbsoluteFill style={{ background: '#FF3A2A', opacity: Math.max(slam * 0.5, steal) * 0.36 }} />}
    {cut > 0 && <AbsoluteFill style={{ background: '#DCEBFF', opacity: cut }} />}
    {flash(t, T_OPEN, 0.4) > 0 && <AbsoluteFill style={{ background: COL.mint, opacity: flash(t, T_OPEN, 0.4) * 0.22 }} />}
    <Voice t={t} s={s} />
    {nq && <Pop x={500} y={1330} t={t} at={S.now - 0.04} dur={0.85} size={250} color={COL.atk} m={300}>今だ！</Pop>}
    <Tag s={s} i={0} n="攻める子" o={s.id === 'drill' ? ramp(t, S.drill + 0.9, S.drill + 1.1) * (1 - ramp(t, cap2('rule') - 0.2, cap2('rule') - 0.05)) : 0} /><Tag s={s} i={1} n="守る子" o={s.id === 'drill' ? ramp(t, S.drill + 0.9, S.drill + 1.1) * (1 - ramp(t, cap2('rule') - 0.2, cap2('rule') - 0.05)) : 0} />
    <Arrows s={s} t={t} />
    {score('now', T_LINE, COL.atk)}{score('drill', T_LINE2, COL.atk)}{score('steal', T_LINE3, '#A79BFF')}{score('feint', T_LINE4, COL.atk)}
    {s.id === 'ask' && <Pop x={500} y={420} t={t} at={S.ask - 0.03} dur={E.ask - S.ask + 0.4} size={124} color="#FFFFFF" m={430}>{'どっちの足が\n出た？'}</Pop>}
    <Caption t={t} />
    <Audio src={staticFile('voice/17-feet.wav')} />
  </AbsoluteFill>;
};

// サムネイル：踏み出した足と、反対側にあいた扉
export const ThumbV17: React.FC = () => {
  fonts(); const ref = useRef<HTMLCanvasElement>(null); const cam = new THREE.PerspectiveCamera(50, 1080 / 1920, 0.05, 200); cam.position.set(0.0, 1.0, 3.75); cam.lookAt(0.06, 1.2, -0.6); cam.updateMatrixWorld();
  const s: Shot = { id: 'thumb', cam, now: 0.3, clip: 'good', ct: 1.37, dark: 0.7, ghost: 0.35, hideA: true, s1: [0.1, 0.2, 0.9, 1.1], s2: [0.4, 0.7, -0.6, 2.0], door: 1, open: 1, path: 1, foot: 1, shock: 0.45, coach: 0, headA: 0.1 };
  useLayoutEffect(() => { new World(ref.current!).draw(s); });
  return <AbsoluteFill style={{ background: '#04060e' }}><canvas ref={ref} width={1080} height={1920} />
    <div style={{ position: 'absolute', left: 60, top: 235, fontFamily: 'Dela', whiteSpace: 'pre', lineHeight: 1.14 }}><div style={{ fontSize: 118, color: '#fff', textShadow: SH }}>抜く合図は</div><div style={{ fontSize: 188, color: COL.mint, textShadow: SH }}>相手の足</div></div>
  </AbsoluteFill>;
};
void feetAt; void ({} as ClipId);
