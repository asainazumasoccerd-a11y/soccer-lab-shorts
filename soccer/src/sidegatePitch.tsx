import React from 'react';
import { C } from './theme';
import { lin } from './anim';
import type { Pos } from './mirrorPitch';

// ---- 8本目「1対1サイドゲート突破」用：真上から見た練習エリア ----
// 攻撃（黄）は画面の上へ向かう。正面（上）に左右2つの攻撃用の門、スタート側（下）の中央に守備のカウンター用の門
export const GATE_Y = 760;      // 攻撃用の門
export const COUNTER_Y = 1335;  // カウンター用の門
export const GATE_L = 250;
export const GATE_R = 740;
export const GATE_C = 495;
export const GATE_HALF = 80;    // 門の幅の半分（マーカー間 160px）
export const HOME_A: Pos = { x: 495, y: 1220 }; // 攻撃のスタート
export const HOME_D: Pos = { x: 495, y: 960 };  // 守備のスタート

// 門：フラットマーカー2枚と、その間の点線
export const Gate: React.FC<{ x: number; y: number; half?: number; color: string; on: number; hi?: number }> = ({ x, y, half = GATE_HALF, color, on, hi = 0 }) => {
  if (on <= 0.001) return null;
  const s = Math.min(1, on);
  return (
    <g opacity={Math.min(1, on * 1.5)}>
      {hi > 0.001 && (
        <rect x={x - half - 30} y={y - 34} width={half * 2 + 60} height={68} rx={34} fill={color} fillOpacity={0.22 * hi} stroke={color} strokeWidth={6} opacity={hi} />
      )}
      <line x1={x - half * s} y1={y} x2={x + half * s} y2={y} stroke={color} strokeWidth={6} strokeDasharray="14 12" opacity={0.85} />
      {[-1, 1].map((k) => (
        <g key={k} transform={`translate(${x + k * half} ${y}) scale(${0.5 + 0.5 * s})`}>
          <circle r={24} fill={color} stroke={C.navy} strokeWidth={5} />
          <circle r={8} fill={C.navy} opacity={0.55} />
        </g>
      ))}
    </g>
  );
};

export const Ball: React.FC<{ p: Pos; opacity?: number }> = ({ p, opacity = 1 }) => (
  <g transform={`translate(${p.x} ${p.y})`} opacity={opacity}>
    <circle r={17} fill={C.white} stroke={C.navy} strokeWidth={4} />
    <path d="M 0 -7 L 6.7 -2.2 L 4.1 5.7 L -4.1 5.7 L -6.7 -2.2 Z" fill={C.navy} />
  </g>
);

// ---- 動き：区間ごとに直線または2次ベジェで移動 ----
// [開始秒, 秒数, 行き先, 制御点?]
export type Seg = [number, number, Pos, Pos?];
const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
export const posAt = (t: number, p0: Pos, segs: Seg[]): Pos => {
  let p = p0;
  for (const [s, d, to, c] of segs) {
    if (t < s) break;
    const u = ease(lin(t, s, s + d));
    if (c) {
      const a = 1 - u;
      p = { x: a * a * p.x + 2 * a * u * c.x + u * u * to.x, y: a * a * p.y + 2 * a * u * c.y + u * u * to.y };
    } else {
      p = { x: p.x + (to.x - p.x) * u, y: p.y + (to.y - p.y) * u };
    }
    if (t < s + d) return p;
    p = to;
  }
  return p;
};
// y が値 y0 を横切る最初の時刻（門を通過した瞬間）
export const crossTime = (p0: Pos, segs: Seg[], y0: number, from: number, to: number) => {
  let prev = posAt(from, p0, segs).y;
  for (let t = from; t <= to; t += 1 / 120) {
    const y = posAt(t, p0, segs).y;
    if ((prev - y0) * (y - y0) <= 0 && prev !== y) return t;
    prev = y;
  }
  return to;
};
// 進行方向（度）。止まっているときは null
export const dirAt = (t: number, p0: Pos, segs: Seg[]): number | null => {
  const a = posAt(t - 0.06, p0, segs), b = posAt(t + 0.06, p0, segs);
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.hypot(dx, dy) < 1.2) return null;
  return (Math.atan2(dy, dx) * 180) / Math.PI;
};

// 軌跡（動いた跡の点線）
export const Trail: React.FC<{ p0: Pos; segs: Seg[]; from: number; to: number; color: string; opacity?: number }> = ({ p0, segs, from, to, color, opacity = 1 }) => {
  if (to <= from + 0.02 || opacity <= 0.001) return null;
  const pts: string[] = [];
  for (let t = from; t <= to; t += 1 / 30) { const p = posAt(t, p0, segs); pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`); }
  const e = posAt(to, p0, segs); pts.push(`${e.x},${e.y}`);
  return <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth={7} strokeDasharray="16 12" strokeLinecap="round" opacity={0.75 * opacity} />;
};
