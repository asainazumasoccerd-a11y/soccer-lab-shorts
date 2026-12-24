import React from 'react';
import { C, FONT, SAFE } from './theme';

// ---- 5本目「試合中の親の声かけ」用：真上から見たピッチの攻撃側（ゴールが上）と、左のサイドライン外 ----
// フィールドは x = FIELD.left〜SAFE.right。左のタッチライン外（x 70〜240）に保護者・コーチを置く
export type Pos = { x: number; y: number };
export const FIELD = { left: 250, right: SAFE.right, top: 690, bottom: 1420 };
export const GOAL: Pos = { x: (FIELD.left + FIELD.right) / 2, y: FIELD.top }; // 585, 690
export const BLUE = '#3D7BFF';

export const Field: React.FC<{ dim?: number }> = ({ dim = 1 }) => {
  const { left: L, right: R, top: T, bottom: B } = FIELD;
  const line = { stroke: 'rgba(255,255,255,0.75)', strokeWidth: 5, fill: 'none' } as const;
  const gx = GOAL.x;
  return (
    <g opacity={dim}>
      {/* サイドライン外（保護者・コーチの場所） */}
      <rect x={SAFE.left} y={T - 40} width={L - SAFE.left - 8} height={B - T + 40} rx={18} fill={C.navy2} />
      <rect x={L} y={T - 40} width={R - L} height={B - T + 40} fill={C.pitch} />
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={L} y={T + i * 75} width={R - L} height={37.5} fill={C.pitch2} />
      ))}
      <rect x={L} y={T - 40} width={R - L} height={40} fill={C.navy2} />
      <line x1={L} y1={T} x2={R} y2={T} {...line} />
      <line x1={L + 2} y1={T} x2={L + 2} y2={B} {...line} />
      <line x1={R - 2} y1={T} x2={R - 2} y2={B} {...line} />
      <rect x={gx - 66} y={T - 28} width={132} height={28} fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.9)" strokeWidth={5} />
      <rect x={gx - 110} y={T} width={220} height={66} {...line} />
      <rect x={gx - 230} y={T} width={460} height={200} {...line} />
      <path d={`M ${gx - 95} ${T + 200} A 115 115 0 0 0 ${gx + 95} ${T + 200}`} {...line} />
    </g>
  );
};

// 選手ドット（顔・ユニフォームの細部は描かない）
export const Dot: React.FC<{ p: Pos; team: 'yellow' | 'blue'; r?: number; opacity?: number }> = ({ p, team, r = 34, opacity = 1 }) => (
  <circle cx={p.x} cy={p.y} r={r} fill={team === 'yellow' ? C.yellow : BLUE} stroke={C.navy} strokeWidth={6} opacity={opacity} />
);

export const Ball: React.FC<{ p: Pos; r?: number; opacity?: number }> = ({ p, r = 15, opacity = 1 }) => (
  <g transform={`translate(${p.x} ${p.y})`} opacity={opacity}>
    <circle r={r} fill={C.white} stroke={C.navy} strokeWidth={5} />
    <circle r={r * 0.36} fill={C.navy} />
  </g>
);

// 大人のアイコン（頭＋肩のピクトグラム）とラベル
export const Adult: React.FC<{ p: Pos; label: string; color?: string; opacity?: number; scale?: number }> = ({ p, label, color = C.mute, opacity = 1, scale = 1 }) => (
  <g transform={`translate(${p.x} ${p.y}) scale(${scale})`} opacity={opacity}>
    <path d="M -44 40 Q -44 -6 0 -6 Q 44 -6 44 40 Z" fill={color} stroke={C.navy} strokeWidth={5} strokeLinejoin="round" />
    <circle cy={-34} r={25} fill={color} stroke={C.navy} strokeWidth={5} />
    <text y={82} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={label.length > 1 ? 30 : 36} fill={C.white}>{label}</text>
  </g>
);

// 吹き出し：角丸の板＋しっぽ。板の色で NG（コーラル地に白文字）／OK（エメラルド地に濃紺文字）を分ける
export const bubbleW = (text: string, size: number) => Math.round(text.length * size * 0.98 + size * 1.25);
export const Bubble: React.FC<{
  x: number; y: number; text: string; size: number; fill: string; color: string; p: number; tail: Pos; shake?: number; opacity?: number; grow?: number;
}> = ({ x, y, text, size, fill, color, p, tail, shake = 0, opacity = 1, grow = 1 }) => {
  const border = C.navy;
  if (p <= 0.001) return null;
  const w = bubbleW(text, size), h = Math.round(size * 1.62);
  // しっぽの付け根は、しっぽの先に近い下辺の位置
  const bx = Math.max(x + h * 0.5, Math.min(x + w - h * 0.5 - 60, tail.x - 20));
  const s = (0.5 + 0.5 * p) * grow;
  return (
    <g opacity={Math.min(1, p * 1.5) * opacity} transform={`translate(${shake} 0)`}>
      <g transform={`translate(${tail.x} ${tail.y}) scale(${s}) translate(${-tail.x} ${-tail.y})`}>
        <path d={`M ${bx} ${y + h - 6} L ${tail.x} ${tail.y} L ${bx + 56} ${y + h - 6} Z`} fill={fill} stroke={border} strokeWidth={6} strokeLinejoin="round" />
        <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={fill} stroke={border} strokeWidth={6} />
        <rect x={bx + 4} y={y + h - 14} width={48} height={16} fill={fill} />
        <text x={x + w / 2} y={y + h / 2 + size * 0.36} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={size} fill={color}>{text}</text>
      </g>
    </g>
  );
};

// 視線ライン：選手の縁から目標の手前まで、点線＋矢じり。draw は 0〜1 で伸びる
export const Gaze: React.FC<{ from: Pos; to: Pos; draw: number; color?: string; opacity?: number; r0?: number; r1?: number }> = ({
  from, to, draw, color = C.yellow, opacity = 1, r0 = 44, r1 = 46,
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
      <line x1={a.x} y1={a.y} x2={b.x - ux * 14} y2={b.y - uy * 14} stroke={color} strokeWidth={8} strokeDasharray="18 12" strokeLinecap="round" />
      <path d={head} fill={color} />
    </g>
  );
};

// 目標ラベル（相手・味方・ゴール）
export const Tag: React.FC<{ p: Pos; text: string; on: number; color?: string }> = ({ p, text, on, color = C.yellow }) => {
  if (on <= 0.001) return null;
  const w = text.length * 34 + 30;
  return (
    <g transform={`translate(${p.x} ${p.y}) scale(${0.6 + 0.4 * on})`} opacity={Math.min(1, on * 1.4)}>
      <rect x={-w / 2} y={-26} width={w} height={52} rx={26} fill={C.navy} stroke={color} strokeWidth={4} />
      <text y={12} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={32} fill={color}>{text}</text>
    </g>
  );
};

// 足が止まった表示（コーラルの一時停止マーク）
export const PauseMark: React.FC<{ p: Pos; on: number }> = ({ p, on }) => {
  if (on <= 0.001) return null;
  return (
    <g transform={`translate(${p.x} ${p.y}) scale(${0.5 + 0.5 * on})`} opacity={Math.min(1, on * 1.5)}>
      <circle r={36} fill={C.coral} stroke={C.navy} strokeWidth={5} />
      <rect x={-15} y={-17} width={10} height={34} rx={3} fill={C.white} />
      <rect x={5} y={-17} width={10} height={34} rx={3} fill={C.white} />
    </g>
  );
};
