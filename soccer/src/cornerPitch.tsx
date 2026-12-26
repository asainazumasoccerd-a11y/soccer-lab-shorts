import React from 'react';
import { C, FONT } from './theme';
import { BLUE } from './pitch';
import { BallTop } from './linePitch';

// ---- コーナーキック用：コーナー付近の平面図（真上から。左下の角がコーナー） ----
// 座標はメートル：x = ゴールライン方向（右が +）、y = タッチライン方向（上が +）。原点 = 2本のラインの外側の端が交わる角
// 寸法は実寸比：コーナーエリア半径 1m（ラインの外側の端まで）、ライン幅 12cm、ボール直径 22cm
export const ARC = 1;
export const LINE = 0.12;
export const BR = 0.11;
export const KEEP = 9.15;
export type P = { x: number; y: number };
export type Cam = { x0: number; y0: number; s: number };
export const at = (c: Cam, p: P) => ({ x: c.x0 + p.x * c.s, y: c.y0 - p.y * c.s });
export const mix = (a: P, b: P, u: number): P => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
export const mixCam = (a: Cam, b: Cam, u: number): Cam => ({ x0: a.x0 + (b.x0 - a.x0) * u, y0: a.y0 + (b.y0 - a.y0) * u, s: a.s + (b.s - a.s) * u });
export const polar = (r: number, deg: number): P => ({ x: r * Math.cos((deg * Math.PI) / 180), y: r * Math.sin((deg * Math.PI) / 180) });
const dist = (p: P) => Math.hypot(p.x, p.y);
const fail = (m: string, p: P) => { throw new Error(`${m}: ${p.x.toFixed(2)},${p.y.toFixed(2)} (${dist(p).toFixed(2)}m)`); };

// 配置の検査
export const inside = (p: P): P => (dist(p) + BR < ARC - LINE && p.x > 0 && p.y > 0 ? p : fail('ボール全体がエリアの中にない', p));
export const onLine = (p: P): P => (dist(p) - BR < ARC && dist(p) > ARC ? p : fail('ボールの一部がラインにかかっていない', p));
export const outside = (p: P): P => (dist(p) - BR > ARC ? p : fail('ボール全体がアークの外にない', p));
export const far = (p: P, r = 0.6): P => (dist(p) - r >= ARC + KEEP ? p : fail('相手がアークから9.15m以内', p));

export const A = inside({ x: 0.4, y: 0.42 });   // エリアの中
export const B = onLine(polar(1.05, 50));       // 一部がラインにかかる
export const CC = outside(polar(1.4, 17));      // アークの外

const sector = (c: Cam, r: number) => `M ${c.x0} ${c.y0} L ${c.x0} ${c.y0 - r * c.s} A ${r * c.s} ${r * c.s} 0 0 1 ${c.x0 + r * c.s} ${c.y0} Z`;
export const arcPath = (c: Cam, r: number) => `M ${c.x0} ${c.y0 - r * c.s} A ${r * c.s} ${r * c.s} 0 0 1 ${c.x0 + r * c.s} ${c.y0}`;

export const CornerField: React.FC<{ cam: Cam; area?: number; arcHi?: number; arcPulse?: number; labels?: number; zone?: number; children?: React.ReactNode }> = ({ cam, area = 1, arcHi = 0, arcPulse = 0, labels = 1, zone = 0, children }) => {
  const { x0, y0, s } = cam;
  const lw = Math.max(5, LINE * s), W = 2200;
  const white = 'rgba(255,255,255,0.93)';
  const stripe = s > 200 ? 0.4 * s : 2.75 * s;
  const flag = Math.max(0.6, Math.min(1.5, s / 470));
  return (
    <g>
      <rect x={-200} y={-200} width={2600} height={2600} fill="#141D36" />
      <rect x={x0} y={y0 - W} width={W} height={W} fill={C.pitch} />
      {Array.from({ length: Math.ceil(W / stripe / 2) }, (_, i) => <rect key={i} x={x0} y={y0 - (i * 2 + 1) * stripe} width={W} height={stripe} fill={C.pitch2} />)}
      {/* 相手が入れない範囲（アークから9.15m） */}
      {zone > 0 && <><path d={sector(cam, ARC + KEEP)} fill={C.coral} opacity={0.36 * zone} /><path d={arcPath(cam, ARC + KEEP)} fill="none" stroke={C.coral} strokeWidth={8} strokeDasharray="24 15" opacity={zone} /></>}
      {/* ペナルティーエリア（引いた画のときだけ見える） */}
      <path d={`M ${x0 + 13.84 * s} ${y0} V ${y0 - 16.5 * s} H ${x0 + 2000}`} fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth={lw} />
      {/* コーナーエリア */}
      <path d={sector(cam, ARC)} fill={C.emerald} opacity={0.5 * area} />
      <path d={arcPath(cam, ARC - lw / s / 2)} fill="none" stroke={white} strokeWidth={lw} />
      {arcHi > 0 && <path d={arcPath(cam, ARC - lw / s / 2)} fill="none" stroke={C.emerald} strokeWidth={lw} opacity={arcHi} />}
      {arcPulse > 0 && <path d={arcPath(cam, ARC - lw / s / 2)} fill="none" stroke={C.yellow} strokeWidth={lw + 10} opacity={arcPulse} />}
      <rect x={x0} y={y0 - W} width={lw} height={W} fill={white} />
      <rect x={x0} y={y0 - lw} width={W} height={lw} fill={white} />
      {labels > 0 && (
        <g opacity={labels} fontFamily={FONT} fontWeight={800} fontSize={32} fill="rgba(255,255,255,0.78)">
          <text x={x0 + 1.0 * s} y={y0 + 50}>ゴールライン</text>
          <text transform={`translate(${x0 - 24} ${y0 - 0.72 * s}) rotate(-90)`}>タッチライン</text>
        </g>
      )}
      {children}
      {/* コーナーフラッグ（動かさない） */}
      <g transform={`translate(${x0} ${y0}) scale(${flag})`}>
        <path d="M 0 0 L -62 -20 L -44 26 Z" fill={C.coral} stroke={C.navy} strokeWidth={5} strokeLinejoin="round" />
        <circle r={13} fill={C.yellow} stroke={C.navy} strokeWidth={5} />
      </g>
    </g>
  );
};

export const CBall: React.FC<{ cam: Cam; p: P; opacity?: number; min?: number }> = ({ cam, p, opacity = 1, min = 15 }) => {
  const r = Math.max(min, BR * cam.s);
  return r < 24 ? (
    <g transform={`translate(${at(cam, p).x} ${at(cam, p).y})`} opacity={opacity}><circle r={r} fill={C.white} stroke={C.navy} strokeWidth={4} /><circle r={r * 0.36} fill={C.navy} /></g>
  ) : <BallTop {...at(cam, p)} r={r} opacity={opacity} />;
};
export const Ring: React.FC<{ cam: Cam; p: P; k: number; color: string; pad?: number; w?: number }> = ({ cam, p, k, color, pad = 20, w = 13 }) => (
  k <= 0.01 ? null : <circle cx={at(cam, p).x} cy={at(cam, p).y} r={(Math.max(15, BR * cam.s) + pad) * (0.6 + 0.4 * k)} fill="none" stroke={color} strokeWidth={w} opacity={Math.min(1, k * 1.5)} />
);
export const Cross: React.FC<{ cam: Cam; p: P; k: number; r?: number }> = ({ cam, p, k, r = 74 }) => {
  if (k <= 0.01) return null;
  const { x, y } = at(cam, p), d = r * (0.5 + 0.5 * k);
  const line = (w: number, c: string) => <g stroke={c} strokeWidth={w} strokeLinecap="round"><line x1={x - d} y1={y - d} x2={x + d} y2={y + d} /><line x1={x + d} y1={y - d} x2={x - d} y2={y + d} /></g>;
  return <g opacity={Math.min(1, k * 1.5)}>{line(r * 0.42, C.navy)}{line(r * 0.26, C.coral)}</g>;
};
export const Player: React.FC<{ cam: Cam; p: P; team?: 'yellow' | 'blue'; label: string; r?: number; ring?: number }> = ({ cam, p, team = 'yellow', label, r = 50, ring = 0 }) => {
  const { x, y } = at(cam, p);
  return (
    <g transform={`translate(${x} ${y})`}>
      {ring > 0 && <circle r={r + 12} fill="none" stroke={C.coral} strokeWidth={7} opacity={ring} />}
      <circle r={r} fill={team === 'yellow' ? C.yellow : BLUE} stroke={C.navy} strokeWidth={5} />
      <text y={r * 0.36} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={r * (label.length > 1 ? 0.9 : 1.08)} fill={team === 'yellow' ? C.navy : C.white}>{label}</text>
    </g>
  );
};
