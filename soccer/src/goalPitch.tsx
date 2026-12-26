import React from 'react';
import { C, FONT } from './theme';
import { BLUE, Ball } from './pitch';

// ---- ゴールキック用：自陣ゴール前の平面図（真上から。自陣ゴールが下、黄色＝守備側＝ゴールキックを蹴る側） ----
// 座標はメートル：d = ゴールラインからの距離（上が +）、w = 中央からの横位置（右が +）
// 寸法は11人制の比率（ペナルティーエリア 40.32×16.5m、ゴールエリア 18.32×5.5m）。画面に数値は出さない
export const PA = { d: 16.5, w: 20.16 };
export const GA = { d: 5.5, w: 9.16 };
const GOAL_W = 7.32;
export type P = { d: number; w: number };
export type Cam = { cx: number; y0: number; s: number }; // y0 = ゴールラインの画面y、s = px/m
export const at = (c: Cam, p: P) => ({ x: c.cx + p.w * c.s, y: c.y0 - p.d * c.s });
export const mix = (a: P, b: P, u: number): P => ({ d: a.d + (b.d - a.d) * u, w: a.w + (b.w - a.w) * u });
export const mixCam = (a: Cam, b: Cam, u: number): Cam => ({ cx: a.cx + (b.cx - a.cx) * u, y0: a.y0 + (b.y0 - a.y0) * u, s: a.s + (b.s - a.s) * u });

// 配置の検査：ボールはゴールエリアの中、相手はペナルティーエリアの外
export const inGA = (p: P): P => { if (p.d < 0 || p.d > GA.d || Math.abs(p.w) > GA.w) throw new Error(`ゴールエリアの外: ${p.d},${p.w}`); return p; };
export const outPA = (p: P, m = 1.4): P => { if (p.d < PA.d + m && Math.abs(p.w) < PA.w + m) throw new Error(`ペナルティーエリアの中: ${p.d},${p.w}`); return p; };
export const inPA = (p: P): P => { if (p.d > PA.d || Math.abs(p.w) > PA.w) throw new Error(`ペナルティーエリアの外: ${p.d},${p.w}`); return p; };

// ボールを置く場所の例（左右・前後）
export const SPOTS: P[] = [{ d: 4.5, w: -7.7 }, { d: 1.7, w: 6.9 }, { d: 4.7, w: 3.2 }, { d: 1.5, w: -5.2 }, { d: 4.4, w: 7.7 }, { d: 4.6, w: -2.6 }].map(inGA);
export const CENTER: P = inGA({ d: 2.9, w: 0 });

const LW = (s: number) => Math.max(4, Math.min(8, s * 0.2));
export const GoalField: React.FC<{ cam: Cam; ga?: number; pa?: number; labels?: number; paPulse?: number; far?: number }> = ({ cam, ga = 1, pa = 1, labels = 1, paPulse = 0, far = 40 }) => {
  const { cx, y0, s } = cam;
  const half = 34;
  const lw = LW(s), white = 'rgba(255,255,255,0.75)';
  const box = (b: P) => ({ x: cx - b.w * s, y: y0 - b.d * s, width: b.w * 2 * s, height: b.d * s });
  const g = GOAL_W * s;
  const fs = Math.min(46, s * 1.95);
  return (
    <g>
      <rect x={cx - half * s} y={y0 - far * s} width={half * 2 * s} height={(far + 10) * s} fill={C.pitch} />
      {Array.from({ length: 5 }, (_, i) => <rect key={i} x={cx - half * s} y={y0 - (i * 11 + 5.5) * s} width={half * 2 * s} height={5.5 * s} fill={C.pitch2} />)}
      {/* ペナルティーエリア（大きい四角）＝イエロー */}
      <rect {...box(PA)} fill={C.yellow} opacity={0.13 * pa} />
      <path d={`M ${cx - 7.31 * s} ${y0 - PA.d * s} A ${9.15 * s} ${9.15 * s} 0 0 1 ${cx + 7.31 * s} ${y0 - PA.d * s}`} stroke={white} strokeWidth={lw * 0.8} fill="none" />
      {/* ゴールエリア（小さい四角）＝エメラルド */}
      <rect {...box(GA)} fill={C.emerald} opacity={0.42 * ga} />
      <line x1={cx - half * s} x2={cx + half * s} y1={y0} y2={y0} stroke={white} strokeWidth={lw} />
      {paPulse > 0 && <rect {...box(PA)} fill="none" stroke={C.yellow} strokeWidth={lw * 4} opacity={0.35 * paPulse} />}
      <rect {...box(PA)} fill="none" stroke={C.yellow} strokeWidth={lw * 1.3} />
      <rect {...box(GA)} fill="none" stroke={C.emerald} strokeWidth={lw * 1.4} />
      <rect x={cx - g / 2} y={y0} width={g} height={1.9 * s} fill="rgba(255,255,255,0.16)" stroke={C.white} strokeWidth={lw} />
      {labels > 0 && (
        <g opacity={labels} fontFamily={FONT} fontWeight={900} fontSize={fs} stroke={C.navy} strokeWidth={8} style={{ paintOrder: 'stroke' }}>
          <text x={cx} y={y0 - PA.d * s + fs * 1.3} textAnchor="middle" fill={C.yellow}>ペナルティーエリア</text>
          <text x={cx} y={y0 - GA.d * s - fs * 0.45} textAnchor="middle" fill={C.emerald}>ゴールエリア</text>
        </g>
      )}
    </g>
  );
};

export const Man: React.FC<{ cam: Cam; p: P; team?: 'yellow' | 'blue'; label: string; r?: number; ring?: number; ringColor?: string; opacity?: number }> = ({ cam, p, team = 'yellow', label, r = 32, ring = 0, ringColor = C.white, opacity = 1 }) => {
  const { x, y } = at(cam, p);
  return (
    <g transform={`translate(${x} ${y})`} opacity={opacity}>
      {ring > 0 && <circle r={r + 13} fill="none" stroke={ringColor} strokeWidth={7} opacity={ring} />}
      <circle r={r} fill={team === 'yellow' ? C.yellow : BLUE} stroke={C.navy} strokeWidth={5} />
      <text y={r * 0.36} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={r * (label.length > 1 ? 0.88 : 1.08)} fill={team === 'yellow' ? C.navy : C.white}>{label}</text>
    </g>
  );
};
export const GBall: React.FC<{ cam: Cam; p: P; r?: number }> = ({ cam, p, r = 18 }) => <Ball {...at(cam, p)} r={r} />;

// ボールを置いた場所の ○ 印
export const Spot: React.FC<{ cam: Cam; p: P; k: number; r?: number; ball?: boolean; color?: string }> = ({ cam, p, k, r = 38, ball, color = C.white }) => {
  const { x, y } = at(cam, p);
  return k <= 0.01 ? null : (
    <g transform={`translate(${x} ${y})`} opacity={Math.min(1, k * 1.5)}>
      <g transform={`scale(${0.5 + 0.5 * k})`}><circle r={r} fill="rgba(11,19,43,0.35)" stroke={color} strokeWidth={r * 0.2} /></g>
      {ball && <Ball x={0} y={0} r={r * 0.46} />}
    </g>
  );
};
export const Trail: React.FC<{ cam: Cam; a: P; b: P; u: number }> = ({ cam, a, b, u }) => {
  const p = at(cam, a), q = at(cam, mix(a, b, u));
  return u <= 0 ? null : <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={C.white} strokeWidth={6} strokeDasharray="16 13" opacity={0.75} />;
};
