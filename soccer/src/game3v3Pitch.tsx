import React from 'react';
import { C } from './theme';
import type { Pos } from './mirrorPitch';

// ---- 13本目「3対3ミニゲーム」用：真上から見た小さなコート ----
// 四隅にフラットマーカー、上下の端の中央にミニゴール。黄（味方）は上のゴールへ、青（相手）は下のゴールへ攻める
export const G_BLUE = '#7FA8FF';
export const COURT3 = { left: 140, right: 850, top: 745, bottom: 1385, cx: 495 };
export const GOAL_HALF = 85;        // ミニゴールの幅の半分
export const GOAL_HALF_SMALL = 50;  // 発展：せまくした幅の半分
export const TOP_GOAL: Pos = { x: COURT3.cx, y: COURT3.top - 16 };
export const BOTTOM_GOAL: Pos = { x: COURT3.cx, y: COURT3.bottom + 16 };

const Goal: React.FC<{ y: number; up: boolean; half: number; color: string; hi: number }> = ({ y, up, half, color, hi }) => {
  const x0 = COURT3.cx - half, y0 = up ? y - 36 : y;
  return (
    <g>
      {hi > 0.001 && <rect x={x0 - 14} y={y0 - 14} width={half * 2 + 28} height={64} rx={18} fill={color} opacity={0.3 * hi} />}
      <rect x={x0} y={y0} width={half * 2} height={36} fill="rgba(255,255,255,0.16)" />
      {Array.from({ length: Math.floor((half * 2) / 17) }, (_, i) => (
        <line key={i} x1={x0 + 17 * (i + 1)} y1={y0} x2={x0 + 17 * (i + 1)} y2={y0 + 36} stroke="rgba(255,255,255,0.3)" strokeWidth={2} />
      ))}
      <path d={up ? `M ${x0} ${y} V ${y - 36} H ${x0 + half * 2} V ${y}` : `M ${x0} ${y} V ${y + 36} H ${x0 + half * 2} V ${y}`}
        fill="none" stroke={color} strokeWidth={7} strokeLinejoin="round" />
    </g>
  );
};

export const Court3: React.FC<{ goalHalf?: number; goalHi?: number }> = ({ goalHalf = GOAL_HALF, goalHi = 0 }) => {
  const { left: L, right: R, top: T, bottom: B, cx } = COURT3;
  const st = { stroke: 'rgba(255,255,255,0.6)', strokeWidth: 4, fill: 'none' } as const;
  return (
    <g>
      <rect x={70} y={680} width={850} height={770} rx={24} fill={C.pitch} />
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={70} y={698 + i * 76} width={850} height={38} fill={C.pitch2} />
      ))}
      <rect x={L} y={T} width={R - L} height={B - T} {...st} />
      <line x1={L} y1={(T + B) / 2} x2={R} y2={(T + B) / 2} {...st} opacity={0.5} />
      <circle cx={cx} cy={(T + B) / 2} r={8} fill="rgba(255,255,255,0.6)" />
      {[[L, T], [R, T], [L, B], [R, B]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <circle r={18} fill={C.coral} stroke={C.navy} strokeWidth={5} />
          <circle r={6} fill={C.navy} opacity={0.55} />
        </g>
      ))}
      <Goal y={T} up half={goalHalf} color={C.yellow} hi={goalHi} />
      <Goal y={B} up={false} half={goalHalf} color={G_BLUE} hi={goalHi} />
    </g>
  );
};
