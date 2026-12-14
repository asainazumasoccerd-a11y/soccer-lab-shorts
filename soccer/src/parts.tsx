import React from 'react';
import { C, FONT } from './theme';

// ---- 文字 ----
export const Txt: React.FC<{
  size: number; color?: string; weight?: number; stroke?: number; strokeColor?: string;
  style?: React.CSSProperties; children: React.ReactNode;
}> = ({ size, color = C.white, weight = 900, stroke = 0, strokeColor = C.navy, style, children }) => (
  <div style={{
    fontFamily: FONT, fontSize: size, fontWeight: weight, color, lineHeight: 1.18,
    letterSpacing: '0.01em', whiteSpace: 'pre', WebkitTextStroke: stroke ? `${stroke}px ${strokeColor}` : undefined,
    paintOrder: 'stroke fill', ...style,
  }}>{children}</div>
);

// 角丸のラベル
export const Chip: React.FC<{ bg: string; color?: string; size?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ bg, color = C.navy, size = 40, children, style }) => (
  <div style={{
    display: 'inline-block', background: bg, color, fontFamily: FONT, fontWeight: 900, fontSize: size,
    padding: `${size * 0.22}px ${size * 0.6}px`, borderRadius: size * 0.5, lineHeight: 1.2, whiteSpace: 'pre', ...style,
  }}>{children}</div>
);

// ---- 足（横から見た図）。原点＝かかとの底、つま先は +x 方向。長さ 300 ----
export const SHOE_LEN = 300;
const SHOE_PATH = 'M 4 -8 Q 2 0 16 0 L 282 0 Q 304 0 300 -20 Q 296 -46 252 -56 L 178 -78 Q 160 -112 128 -120 L 44 -120 Q 12 -118 8 -88 Z';
export const ShoeSide: React.FC<{ x: number; y: number; lift?: number; heelUp?: number; scale?: number; color?: string; accent?: string }> = ({
  x, y, lift = 0, heelUp = 0, scale = 1, color = '#E7EDF6', accent = C.navy3,
}) => (
  // heelUp: つま先を支点にかかとを持ち上げる角度（度）
  <g transform={`translate(${x} ${y - lift}) scale(${scale}) rotate(${heelUp} ${SHOE_LEN - 4} 0)`}>
    <path d={SHOE_PATH} fill={color} stroke={C.navy} strokeWidth={5} strokeLinejoin="round" />
    <path d="M 16 0 L 282 0 Q 300 0 300 -16 L 10 -16 Z" fill={accent} opacity={0.9} />
    <path d="M 60 -96 L 150 -96 M 70 -76 L 165 -76" stroke={C.navy3} strokeWidth={6} strokeLinecap="round" />
  </g>
);
// つま先の接地点（ローカル→ワールド座標）
export const toePoint = (x: number, y: number, scale = 1, lift = 0) => ({ x: x + (SHOE_LEN - 4) * scale, y: y - lift });

// ---- 足裏（真上から見た図）。原点＝左上、つま先が上。幅 116・長さ 290 ----
export const SOLE_PATH = 'M 58 0 C 104 0 118 54 114 106 C 110 156 96 196 94 228 C 92 268 78 290 58 290 C 38 290 22 268 20 228 C 18 196 2 156 2 106 C -2 54 12 0 58 0 Z';

// ---- 判定スタンプ ○ / × ----
export const Stamp: React.FC<{ ok: boolean; x: number; y: number; r?: number; p: number }> = ({ ok, x, y, r = 70, p }) => {
  const col = ok ? C.emerald : C.coral;
  const s = 0.4 + 0.6 * p;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={Math.min(1, p * 1.5)}>
      {ok ? (
        <circle r={r} fill="none" stroke={col} strokeWidth={r * 0.26} />
      ) : (
        <g stroke={col} strokeWidth={r * 0.28} strokeLinecap="round">
          <line x1={-r * 0.8} y1={-r * 0.8} x2={r * 0.8} y2={r * 0.8} />
          <line x1={r * 0.8} y1={-r * 0.8} x2={-r * 0.8} y2={r * 0.8} />
        </g>
      )}
    </g>
  );
};

// 接地点のパルス
export const Pulse: React.FC<{ x: number; y: number; t: number; color?: string; on: number }> = ({ x, y, t, color = C.yellow, on }) => {
  const ph = (t * 1.4) % 1;
  return (
    <g opacity={on}>
      <circle cx={x} cy={y} r={14} fill={color} />
      <circle cx={x} cy={y} r={14 + ph * 46} fill="none" stroke={color} strokeWidth={6} opacity={1 - ph} />
    </g>
  );
};
