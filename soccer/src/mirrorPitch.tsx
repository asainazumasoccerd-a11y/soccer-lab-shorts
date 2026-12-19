import React from 'react';
import { C, FONT, SAFE } from './theme';

// ---- 6本目「U7ミラー対決」用：真上から見た練習エリア（2人が向かい合い、左右にマーカー）----
// 青が上（下向き）、黄が下（上向き）。「同じ側」は画面上の同じ側（x が同じ側）
export type Pos = { x: number; y: number };
export const BLUE = '#3D7BFF';
export const AREA = { left: SAFE.left, right: SAFE.right, top: 660, bottom: 1400 };
export const LANE_X = { left: 150, right: 840 };
export const LANE_H = 120;
export const Y_BLUE = 845;
export const Y_YEL = 1215;
export const X_MID = 495;
export const X_L = 225;
export const X_R = 765;
export const MK = {
  blueL: { x: X_L, y: Y_BLUE }, blueR: { x: X_R, y: Y_BLUE },
  yelL: { x: X_L, y: Y_YEL }, yelR: { x: X_R, y: Y_YEL },
};
export const HOME = { blue: { x: X_MID, y: Y_BLUE }, yel: { x: X_MID, y: Y_YEL } };

export const Area: React.FC = () => {
  const { left: L, right: R, top: T, bottom: B } = AREA;
  return (
    <g>
      <rect x={L} y={T} width={R - L} height={B - T} rx={24} fill={C.pitch} />
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={L} y={T + 18 + i * 74} width={R - L} height={37} fill={C.pitch2} />
      ))}
      <rect x={L} y={T} width={R - L} height={B - T} rx={24} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={4} />
    </g>
  );
};

// 横移動のレーン（帯）。on で表示、hi で強調
export const Lane: React.FC<{ y: number; color: string; on: number; hi?: number }> = ({ y, color, on, hi = 0 }) => {
  if (on <= 0.001) return null;
  const { left: L, right: R } = LANE_X;
  return (
    <g opacity={on}>
      <rect x={L - 40} y={y - LANE_H / 2} width={R - L + 80} height={LANE_H} rx={LANE_H / 2}
        fill={color} fillOpacity={0.1 + 0.12 * hi} stroke={color} strokeOpacity={0.55 + 0.45 * hi} strokeWidth={4} strokeDasharray="16 12" />
    </g>
  );
};

// フラットマーカー（真上から見た円盤）
export const Marker: React.FC<{ p: Pos; on: number; hi?: number; hiColor?: string }> = ({ p, on, hi = 0, hiColor = C.yellow }) => {
  if (on <= 0.001) return null;
  const s = 0.5 + 0.5 * Math.min(1, on);
  return (
    <g transform={`translate(${p.x} ${p.y}) scale(${s})`} opacity={Math.min(1, on * 1.5)}>
      {hi > 0.001 && <circle r={40 + 10 * hi} fill="none" stroke={hiColor} strokeWidth={8} opacity={hi} />}
      <circle r={26} fill={C.coral} stroke={C.navy} strokeWidth={5} />
      <circle r={9} fill={C.navy} opacity={0.55} />
    </g>
  );
};

// 選手ドット＋体の向き（縁の小さな三角）。顔・ユニフォームの細部は描かない
// dir：向きの角度（度、0=右、90=下、-90=上）
export const Player: React.FC<{ p: Pos; team: 'yellow' | 'blue'; dir: number; r?: number; opacity?: number; dirHi?: number }> = ({
  p, team, dir, r = 36, opacity = 1, dirHi = 0,
}) => {
  const fill = team === 'yellow' ? C.yellow : BLUE;
  return (
    <g transform={`translate(${p.x} ${p.y})`} opacity={opacity}>
      <g transform={`rotate(${dir})`}>
        <path d={`M ${r + 22} 0 L ${r - 4} -17 L ${r - 4} 17 Z`} fill={dirHi > 0.001 ? C.yellow : fill} stroke={C.navy} strokeWidth={5} strokeLinejoin="round" />
      </g>
      <circle r={r} fill={fill} stroke={C.navy} strokeWidth={6} />
      {dirHi > 0.001 && (
        <g transform={`rotate(${dir})`} opacity={dirHi}>
          <circle cx={r + 6} cy={0} r={30 + 6 * (1 - dirHi)} fill="none" stroke={C.yellow} strokeWidth={6} />
        </g>
      )}
    </g>
  );
};

// 1秒タイマー：選手のまわりの円弧。u=0〜1 で減る。done で色を決める
export const Timer: React.FC<{ p: Pos; u: number; on: number; state: 'run' | 'ok' | 'late' }> = ({ p, u, on, state }) => {
  if (on <= 0.001) return null;
  const r = 58;
  const col = state === 'ok' ? C.emerald : state === 'late' ? C.coral : C.white;
  const a = Math.max(0.0001, 1 - u) * Math.PI * 2;
  const x = p.x + r * Math.sin(a), y = p.y - r * Math.cos(a);
  const large = a > Math.PI ? 1 : 0;
  return (
    <g opacity={on}>
      <circle cx={p.x} cy={p.y} r={r} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={10} />
      {state === 'run' ? (
        <path d={`M ${p.x} ${p.y - r} A ${r} ${r} 0 ${large} 1 ${x} ${y}`} fill="none" stroke={col} strokeWidth={10} strokeLinecap="round" />
      ) : (
        <circle cx={p.x} cy={p.y} r={r} fill="none" stroke={col} strokeWidth={10} />
      )}
    </g>
  );
};

// 点線の矢印（動き・視線）
export const Arrow: React.FC<{ from: Pos; to: Pos; draw: number; color?: string; opacity?: number; r0?: number; r1?: number; width?: number }> = ({
  from, to, draw, color = C.yellow, opacity = 1, r0 = 44, r1 = 46, width = 8,
}) => {
  if (draw <= 0.001 || opacity <= 0.001) return null;
  const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;
  const a = { x: from.x + ux * r0, y: from.y + uy * r0 };
  const L = (len - r0 - r1) * draw;
  const b = { x: a.x + ux * L, y: a.y + uy * L };
  const ah = 26, aw = 17;
  const head = `M ${b.x} ${b.y} L ${b.x - ux * ah - uy * aw} ${b.y - uy * ah + ux * aw} L ${b.x - ux * ah + uy * aw} ${b.y - uy * ah - ux * aw} Z`;
  return (
    <g opacity={opacity}>
      <line x1={a.x} y1={a.y} x2={b.x - ux * 14} y2={b.y - uy * 14} stroke={color} strokeWidth={width} strokeDasharray="18 12" strokeLinecap="round" />
      <path d={head} fill={color} />
    </g>
  );
};

// ラベル（角丸の札）
export const Tag: React.FC<{ p: Pos; text: string; on: number; color?: string; bg?: string; size?: number }> = ({ p, text, on, color = C.yellow, bg = C.navy, size = 32 }) => {
  if (on <= 0.001) return null;
  const w = [...text].reduce((n, ch) => n + (/[ -~]/.test(ch) ? 0.6 : 1.04), 0) * size + 34;
  const h = size * 1.6;
  return (
    <g transform={`translate(${p.x} ${p.y}) scale(${0.6 + 0.4 * Math.min(1, on)})`} opacity={Math.min(1, on * 1.4)}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2} fill={bg} stroke={color} strokeWidth={4} />
      <text y={size * 0.37} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={size} fill={color}>{text}</text>
    </g>
  );
};

// 得点のポップ（+1）
export const PlusOne: React.FC<{ p: Pos; team: 'yellow' | 'blue'; u: number }> = ({ p, team, u }) => {
  if (u <= 0.001 || u >= 1) return null;
  const col = team === 'yellow' ? C.yellow : BLUE;
  return (
    <g transform={`translate(${p.x} ${p.y - 60 * u})`} opacity={u < 0.7 ? 1 : (1 - u) / 0.3}>
      <text textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={60} fill={col} stroke={C.navy} strokeWidth={10} paintOrder="stroke">+1</text>
    </g>
  );
};

// 大人のアイコン（頭＋肩）
export const Coach: React.FC<{ p: Pos; opacity?: number }> = ({ p, opacity = 1 }) => (
  <g transform={`translate(${p.x} ${p.y})`} opacity={opacity}>
    <path d="M -44 40 Q -44 -6 0 -6 Q 44 -6 44 40 Z" fill={C.white} stroke={C.navy} strokeWidth={5} strokeLinejoin="round" />
    <circle cy={-34} r={25} fill={C.white} stroke={C.navy} strokeWidth={5} />
    <text y={82} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={30} fill={C.white}>コーチ</text>
  </g>
);
