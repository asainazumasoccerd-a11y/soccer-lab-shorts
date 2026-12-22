import React from 'react';
import { C, FONT } from './theme';

// ---- 9本目：真上から見たタッチライン付近の拡大図 ----
// 実寸比：ボール直径 22cm（半径 R=77px）、ライン幅 12cm（84px）＝ 7px/cm
// ラインは縦。左がピッチの中、右が外。判定は「ボールの内側の端」と「ラインの外側の端（OE）」の位置関係
export const BOARD = { x0: 70, x1: 920, y0: 690, y1: 1420 };
export const LX = 560;            // ライン中心
export const LW = 84;             // ライン幅
export const IE = LX - LW / 2;    // ラインの内側の端（ピッチ側）
export const OE = LX + LW / 2;    // ラインの外側の端
export const R = 77;              // ボール半径
export const BALL_Y = 1050;
export const SLIVER = OE + R - 30;  // ボールの一部（約4cm）がライン上にかかる位置
export const P_OUT = OE + R + 40;   // ボールの全体がラインを越えた位置

export const BallTop: React.FC<{ x: number; y: number; r: number; opacity?: number }> = ({ x, y, r, opacity = 1 }) => {
  const pent = (rad: number, rot = -90) => Array.from({ length: 5 }, (_, i) => {
    const a = ((rot + i * 72) * Math.PI) / 180;
    return [Math.cos(a) * rad, Math.sin(a) * rad];
  });
  const inner = pent(r * 0.3);
  const outer = pent(r * 0.98);
  return (
    <g transform={`translate(${x} ${y})`} opacity={opacity}>
      <circle r={r} fill={C.white} stroke={C.navy} strokeWidth={6} />
      {inner.map(([px, py], i) => <line key={i} x1={px} y1={py} x2={outer[i][0] * 0.78} y2={outer[i][1] * 0.78} stroke={C.navy} strokeWidth={4} />)}
      <polygon points={inner.map((p) => p.join(',')).join(' ')} fill={C.navy} />
      {outer.map(([px, py], i) => <circle key={i} cx={px * 0.86} cy={py * 0.86} r={r * 0.13} fill={C.navy} opacity={0.85} />)}
    </g>
  );
};

export const LineView: React.FC<{
  ballX: number; lift: number; ballOpacity?: number; overlap: number; guide: number; gap: number; tick: number; proj: number;
  q: number; ballRing: number; mini?: boolean; children?: React.ReactNode;
}> = ({ ballX, lift, ballOpacity = 1, overlap, guide, gap, tick, proj, q, ballRing, mini, children }) => {
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const { x0, x1, y0, y1 } = BOARD;
  const H = y1 - y0;
  const sBall = 1 + 0.22 * lift;
  const gapW = ballX - R - OE;
  return (
    <g>
      <defs>
        <clipPath id={`bd${id}`}><rect x={x0} y={y0} width={x1 - x0} height={H} rx={mini ? 0 : 18} /></clipPath>
        <clipPath id={`ln${id}`}><rect x={IE} y={y0} width={LW} height={H} /></clipPath>
        <filter id={`bl${id}`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={14} /></filter>
      </defs>
      <g clipPath={`url(#bd${id})`}>
        <rect x={x0} y={y0} width={IE - x0} height={H} fill={C.pitch} />
        {Array.from({ length: 10 }, (_, i) => <rect key={i} x={x0} y={y0 + i * 80} width={IE - x0} height={40} fill={C.pitch2} />)}
        <rect x={OE} y={y0} width={x1 - OE} height={H} fill="#141D36" />
        <rect x={IE} y={y0} width={LW} height={H} fill="rgba(255,255,255,0.93)" />
        {!mini && (
          <>
            <text x={x0 + 28} y={y0 + 52} fontFamily={FONT} fontWeight={800} fontSize={34} fill="rgba(255,255,255,0.7)">ピッチの中</text>
            <text x={(OE + x1) / 2} y={y0 + 52} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={34} fill="rgba(255,255,255,0.7)">外</text>
          </>
        )}
        {/* ラインの外側の端（判定の基準） */}
        {guide > 0.01 && <line x1={OE} y1={y0} x2={OE} y2={y1} stroke={C.yellow} strokeWidth={6} strokeDasharray="22 14" opacity={guide} />}
        {/* 空中のボール：浮いている印（ぼかした影の輪）と大きめの描画 */}
        {lift > 0.01 && <circle cx={ballX} cy={BALL_Y + 26 * lift} r={R * sBall} fill="#000" opacity={0.45 * lift} filter={`url(#bl${id})`} />}
        {ballRing > 0.01 && <circle cx={ballX} cy={BALL_Y} r={R + 18} fill="none" stroke={C.emerald} strokeWidth={9} opacity={ballRing} />}
        <BallTop x={ballX} y={BALL_Y} r={R * sBall} opacity={ballOpacity} />
        {/* 真上から見た位置（実寸の輪郭） */}
        {proj > 0.01 && lift > 0.01 && <circle cx={ballX} cy={BALL_Y} r={R} fill="none" stroke={C.yellow} strokeWidth={6} strokeDasharray="14 10" opacity={proj * ballOpacity} />}
        {/* ライン上にかかっている部分 */}
        {overlap > 0.01 && (
          <g clipPath={`url(#ln${id})`} opacity={overlap * ballOpacity}>
            <circle cx={ballX} cy={BALL_Y} r={R} fill={C.yellow} opacity={0.8} />
          </g>
        )}
        {/* ボールの内側の端 */}
        {tick > 0.01 && <line x1={ballX - R} y1={BALL_Y - R - 34} x2={ballX - R} y2={BALL_Y + R + 34} stroke={C.yellow} strokeWidth={6} opacity={tick * ballOpacity} />}
        {/* 全体が越えた：ラインの外側の端とボールの間のすき間 */}
        {gap > 0.01 && gapW > 4 && (
          <g opacity={gap} stroke={C.coral} strokeWidth={7} strokeLinecap="round">
            <line x1={OE} y1={BALL_Y + R + 52} x2={ballX - R} y2={BALL_Y + R + 52} />
            <line x1={OE} y1={BALL_Y + R + 36} x2={OE} y2={BALL_Y + R + 68} />
            <line x1={ballX - R} y1={BALL_Y + R + 36} x2={ballX - R} y2={BALL_Y + R + 68} />
            <line x1={ballX - R} y1={BALL_Y - R * sBall - 10} x2={ballX - R} y2={BALL_Y + R + 36} strokeWidth={5} strokeDasharray="10 8" />
          </g>
        )}
        {q > 0.01 && (
          <g transform={`translate(${ballX + R + 52} ${BALL_Y - R - 30}) scale(${q})`}>
            <circle r={42} fill={C.yellow} stroke={C.navy} strokeWidth={6} />
            <text y={20} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={58} fill={C.navy}>?</text>
          </g>
        )}
        {children}
      </g>
    </g>
  );
};
