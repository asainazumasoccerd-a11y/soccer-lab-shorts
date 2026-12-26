import React from 'react';
import { C, FONT } from './theme';
import { lin } from './anim';
import type { Pos } from './mirrorPitch';

// ---- 16本目「フリーゾーン3対3」用：真上から見たコート ----
// 目安の寸法（縦20m×横15m、ゾーンの幅3m）と同じ比率で描く（1m = 38px）。黄は上、青は下のゴールへ攻める
export const M = 38;
export const FZ = { left: 210, right: 210 + 15 * M, top: 640, bottom: 640 + 20 * M, cx: 495 };
export const ZONE_W = 3 * M;
export const ZONE_L = FZ.left + ZONE_W;   // 左ゾーンの内側の線
export const ZONE_R = FZ.right - ZONE_W;  // 右ゾーンの内側の線
export const F_BLUE = '#7FA8FF';
const HALF = 76;
export const TOP: Pos = { x: FZ.cx, y: FZ.top - 16 };
export const BOTTOM: Pos = { x: FZ.cx, y: FZ.bottom + 16 };

const Goal: React.FC<{ y: number; up: boolean; color: string; hi: number }> = ({ y, up, color, hi }) => {
  const x0 = FZ.cx - HALF, y0 = up ? y - 34 : y;
  return (
    <g>
      {hi > 0.001 && <rect x={x0 - 14} y={y0 - 14} width={HALF * 2 + 28} height={62} rx={18} fill={color} opacity={0.55 * hi} />}
      <rect x={x0} y={y0} width={HALF * 2} height={34} fill="rgba(255,255,255,0.16)" />
      {Array.from({ length: 8 }, (_, i) => (
        <line key={i} x1={x0 + 17 * (i + 1)} y1={y0} x2={x0 + 17 * (i + 1)} y2={y0 + 34} stroke="rgba(255,255,255,0.3)" strokeWidth={2} />
      ))}
      <path d={up ? `M ${x0} ${y} V ${y - 34} H ${x0 + HALF * 2} V ${y}` : `M ${x0} ${y} V ${y + 34} H ${x0 + HALF * 2} V ${y}`}
        fill="none" stroke={color} strokeWidth={7} strokeLinejoin="round" />
    </g>
  );
};

// zone：左右のゾーンの表示（0〜1、上から下へ伸びる）。open：守備も入れる（発展）で線を点線・黄にする
export const FreeZoneCourt: React.FC<{ zone?: number; open?: number; hiTop?: number; hiBottom?: number; label?: string }> = ({ zone = 0, open = 0, hiTop = 0, hiBottom = 0, label }) => {
  const { left: L, right: R, top: T, bottom: B, cx } = FZ;
  const st = { stroke: 'rgba(255,255,255,0.65)', strokeWidth: 4, fill: 'none' } as const;
  const h = (B - T) * zone, col = open > 0.5 ? C.yellow : C.emerald;
  return (
    <g>
      <rect x={70} y={590} width={850} height={860} rx={24} fill={C.pitch} />
      {Array.from({ length: 11 }, (_, i) => <rect key={i} x={70} y={608 + i * 76} width={850} height={38} fill={C.pitch2} />)}
      <rect x={L} y={T} width={R - L} height={B - T} {...st} />
      <line x1={L} y1={(T + B) / 2} x2={R} y2={(T + B) / 2} {...st} opacity={0.45} />
      <circle cx={cx} cy={(T + B) / 2} r={8} fill="rgba(255,255,255,0.6)" />
      {zone > 0.001 && [L, ZONE_R].map((x, i) => (
        <g key={x}>
          <rect x={x} y={T} width={ZONE_W} height={h} fill={col} opacity={0.24} />
          <line x1={i ? ZONE_R : ZONE_L} y1={T} x2={i ? ZONE_R : ZONE_L} y2={T + h} stroke={col} strokeWidth={8} strokeDasharray={open > 0.5 ? '10 18' : '24 12'} />
          {label && (
            <text x={x + ZONE_W / 2} y={B - 24} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={26} fill={col} opacity={lin(zone, 0.9, 1)}>{label}</text>
          )}
        </g>
      ))}
      {[[L, T], [R, T], [L, B], [R, B]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <circle r={16} fill={C.coral} stroke={C.navy} strokeWidth={5} /><circle r={5} fill={C.navy} opacity={0.55} />
        </g>
      ))}
      <Goal y={T} up color={C.yellow} hi={hiTop} />
      <Goal y={B} up={false} color={F_BLUE} hi={hiBottom} />
    </g>
  );
};
