import React from 'react';
import { C } from './theme';
import type { Pos } from './mirrorPitch';

// ---- 10本目「2対1・ラインゴール」用 ----
// 練習：真上から見た長方形のコート。上の辺＝攻撃の得点ライン（黄）、下の辺＝守備の得点ライン（青）。四隅にフラットマーカー
export const LBLUE = '#7FA8FF';
export const COURT = { left: 170, right: 820, top: 720, bottom: 1380 };
export const A1_HOME: Pos = { x: 360, y: 1265 }; // ボールを持つ攻撃
export const A2_HOME: Pos = { x: 630, y: 1265 }; // 横に離れた攻撃
export const D_HOME: Pos = { x: 495, y: 985 };   // 前の守備

const Disc: React.FC<{ x: number; y: number; color: string }> = ({ x, y, color }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={20} fill={color} stroke={C.navy} strokeWidth={5} />
    <circle r={7} fill={C.navy} opacity={0.55} />
  </g>
);

// inset：左右から内側へ狭める量（発展）。lineHi：得点ラインの強調
export const LinePitchCourt: React.FC<{ inset?: number; lineHi?: number }> = ({ inset = 0, lineHi = 0 }) => {
  const L = COURT.left + inset, R = COURT.right - inset, T = COURT.top, B = COURT.bottom;
  return (
    <g>
      <rect x={70} y={640} width={850} height={820} rx={24} fill={C.pitch} />
      {Array.from({ length: 11 }, (_, i) => (
        <rect key={i} x={70} y={655 + i * 74} width={850} height={37} fill={C.pitch2} />
      ))}
      {/* 横の辺（目印のみ・細い点線） */}
      <line x1={L} y1={T} x2={L} y2={B} stroke="rgba(255,255,255,0.45)" strokeWidth={4} strokeDasharray="10 12" />
      <line x1={R} y1={T} x2={R} y2={B} stroke="rgba(255,255,255,0.45)" strokeWidth={4} strokeDasharray="10 12" />
      {/* 得点ライン */}
      {lineHi > 0.001 && (
        <g opacity={lineHi}>
          <rect x={L - 10} y={T - 18} width={R - L + 20} height={36} rx={18} fill={C.yellow} opacity={0.22} />
          <rect x={L - 10} y={B - 18} width={R - L + 20} height={36} rx={18} fill={LBLUE} opacity={0.22} />
        </g>
      )}
      <line x1={L} y1={T} x2={R} y2={T} stroke={C.yellow} strokeWidth={8} />
      <line x1={L} y1={B} x2={R} y2={B} stroke={LBLUE} strokeWidth={8} />
      <Disc x={L} y={T} color={C.coral} /><Disc x={R} y={T} color={C.coral} />
      <Disc x={L} y={B} color={C.coral} /><Disc x={R} y={B} color={C.coral} />
      <Disc x={(L + R) / 2} y={T} color={C.yellow} /><Disc x={(L + R) / 2} y={B} color={LBLUE} />
    </g>
  );
};

// 試合の平面図（相手ゴールが上）
export const MatchPitch: React.FC = () => {
  const st = { stroke: 'rgba(255,255,255,0.42)', strokeWidth: 4, fill: 'none' } as const;
  return (
    <g>
      <rect x={70} y={660} width={850} height={740} rx={24} fill={C.pitch} />
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={70} y={678 + i * 74} width={850} height={37} fill={C.pitch2} />
      ))}
      <line x1={95} y1={690} x2={895} y2={690} {...st} />
      <line x1={95} y1={690} x2={95} y2={1400} {...st} />
      <line x1={895} y1={690} x2={895} y2={1400} {...st} />
      <rect x={270} y={690} width={450} height={150} {...st} />
      <rect x={385} y={690} width={220} height={52} {...st} />
      <path d="M 435 840 A 80 80 0 0 0 555 840" {...st} />
      <rect x={440} y={668} width={110} height={22} fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.6)" strokeWidth={4} />
      <line x1={95} y1={1385} x2={895} y2={1385} {...st} />
      <path d="M 385 1385 A 110 110 0 0 1 605 1385" {...st} />
    </g>
  );
};
