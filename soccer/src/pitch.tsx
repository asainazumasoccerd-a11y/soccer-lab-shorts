import React from 'react';
import { C, FONT, SAFE } from './theme';

// ---- 真上から見たピッチ（攻撃方向は上＝ゴールが上） ----
// 座標はメートル：d = ゴールラインからの距離、w = 中央からの横位置（右が +）
// 幅 68m をセーフゾーン幅 850px に合わせる（12.5px/m）
export const PX = (SAFE.right - SAFE.left) / 68;
export const GOAL_Y = 690;
export const MID_X = (SAFE.left + SAFE.right) / 2;
export const HALF_D = 52.5;
export const PITCH_BOTTOM = 1425;
export const toX = (w: number) => MID_X + w * PX;
export const toY = (d: number) => GOAL_Y + d * PX;

export const BLUE = '#3D7BFF';

export const PitchTop: React.FC<{ dim?: number }> = ({ dim = 1 }) => {
  const L = SAFE.left, R = SAFE.right, Wd = R - L;
  const line = { stroke: 'rgba(255,255,255,0.75)', strokeWidth: 5, fill: 'none' } as const;
  const halfY = toY(HALF_D);
  return (
    <g opacity={dim}>
      <defs>
        <clipPath id="pitchClip"><rect x={L} y={GOAL_Y - 40} width={Wd} height={PITCH_BOTTOM - GOAL_Y + 40} /></clipPath>
      </defs>
      <g clipPath="url(#pitchClip)">
        <rect x={L} y={GOAL_Y - 40} width={Wd} height={PITCH_BOTTOM - GOAL_Y + 40} fill={C.pitch} />
        {Array.from({ length: 10 }, (_, i) => (
          <rect key={i} x={L} y={GOAL_Y + i * 75} width={Wd} height={37.5} fill={C.pitch2} />
        ))}
        {/* ゴールライン・タッチライン */}
        <rect x={L} y={GOAL_Y - 40} width={Wd} height={40} fill={C.navy2} />
        <line x1={L} y1={GOAL_Y} x2={R} y2={GOAL_Y} {...line} />
        <line x1={L + 2} y1={GOAL_Y} x2={L + 2} y2={PITCH_BOTTOM} {...line} />
        <line x1={R - 2} y1={GOAL_Y} x2={R - 2} y2={PITCH_BOTTOM} {...line} />
        {/* ゴール・ゴールエリア・ペナルティエリア */}
        <rect x={toX(-3.66)} y={GOAL_Y - 26} width={7.32 * PX} height={26} fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.9)" strokeWidth={5} />
        <rect x={toX(-9.16)} y={GOAL_Y} width={18.32 * PX} height={5.5 * PX} {...line} />
        <rect x={toX(-20.16)} y={GOAL_Y} width={40.32 * PX} height={16.5 * PX} {...line} />
        <circle cx={MID_X} cy={toY(11)} r={5} fill="rgba(255,255,255,0.75)" />
        <path d={arcPath()} {...line} />
        {/* ハーフウェーライン・センターサークル */}
        <line x1={L} y1={halfY} x2={R} y2={halfY} {...line} />
        <circle cx={MID_X} cy={halfY} r={9.15 * PX} {...line} />
        <circle cx={MID_X} cy={halfY} r={5} fill="rgba(255,255,255,0.75)" />
      </g>
    </g>
  );
};
// ペナルティアーク（ペナルティマークから 9.15m、エリア外の部分）
const arcPath = () => {
  const r = 9.15 * PX, cy = toY(11), edge = toY(16.5);
  const dy = edge - cy, dx = Math.sqrt(r * r - dy * dy);
  return `M ${MID_X - dx} ${edge} A ${r} ${r} 0 0 0 ${MID_X + dx} ${edge}`;
};

// ---- 選手：色つき円＋背番号 ----
export const Player: React.FC<{ x: number; y: number; team: 'yellow' | 'blue'; label: string; r?: number; ring?: number; ringColor?: string; opacity?: number }> = ({
  x, y, team, label, r = 34, ring = 0, ringColor = C.yellow, opacity = 1,
}) => (
  <g transform={`translate(${x} ${y})`} opacity={opacity}>
    {ring > 0 && <circle r={r + 14 + 6 * ring} fill="none" stroke={ringColor} strokeWidth={7} opacity={ring} />}
    <circle r={r} fill={team === 'yellow' ? C.yellow : BLUE} stroke={C.navy} strokeWidth={6} />
    <text y={label.length > 1 && !/\d/.test(label) ? 11 : 13} textAnchor="middle" fontFamily={FONT} fontWeight={900}
      fontSize={label.length > 1 ? 30 : 38} fill={team === 'yellow' ? C.navy : C.white}>{label}</text>
  </g>
);

export const Ball: React.FC<{ x: number; y: number; r?: number }> = ({ x, y, r = 15 }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r} fill={C.white} stroke={C.navy} strokeWidth={5} />
    <circle r={r * 0.36} fill={C.navy} />
  </g>
);

// 後方からの順番バッジ（①GK ②…）
export const CountBadge: React.FC<{ x: number; y: number; n: number; p: number }> = ({ x, y, n, p }) => (
  <g transform={`translate(${x} ${y}) scale(${0.5 + 0.5 * p})`} opacity={Math.min(1, p * 1.4)}>
    <circle r={25} fill={C.white} stroke={C.navy} strokeWidth={5} />
    <text y={11} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={32} fill={C.navy}>{n}</text>
  </g>
);

// ---- プレーのモデル ----
// u = 0 … 味方がボールを蹴った瞬間、u = 1 … 9番がパスを受けた瞬間
type P = { d: number; w: number };
export const KICKER: P = { d: 45, w: -8 };
export const BALL0: P = { d: 43.6, w: -6.8 };
export const RECEIVE: P = { d: 12.5, w: 17 };
export const NINE_LEVEL: P = { d: 26, w: 24 };      // 横並び（2人目の相手と同じ線）
export const NINE_AHEAD: P = { d: 22, w: 24 };      // 一歩ゴール側
export const OPP = {
  gk: { from: { d: 5, w: 0 }, to: { d: 6.5, w: 4 } },
  d2: { from: { d: 26, w: 1 }, to: { d: 20, w: 6 } },   // 後方から2人目
  d3: { from: { d: 31, w: -15 }, to: { d: 26, w: -9 } },
  d4: { from: { d: 33.5, w: 14 }, to: { d: 28, w: 15 } },
};
export const MATES = {
  m10: { from: { d: 36, w: -22 }, to: { d: 30, w: -18 } },
};
export const OFFSIDE_D = OPP.d2.from.d;

const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const mix = (a: P, b: P, u: number): P => ({ d: a.d + (b.d - a.d) * u, w: a.w + (b.w - a.w) * u });
const xy = (p: P) => ({ x: toX(p.w), y: toY(p.d) });

export const playState = (u: number, nineStart: P) => {
  const e = ease(Math.max(0, Math.min(1, u)));
  // ボールは蹴った直後から一定速度で受ける位置へ
  const bu = Math.max(0, Math.min(1, u));
  const ball = xy(mix(BALL0, RECEIVE, bu));
  return {
    ball,
    nine: xy(mix(nineStart, RECEIVE, e)),
    kicker: xy(mix(KICKER, { d: 41, w: -7 }, e)),
    gk: xy(mix(OPP.gk.from, OPP.gk.to, e)),
    d2: xy(mix(OPP.d2.from, OPP.d2.to, e)),
    d3: xy(mix(OPP.d3.from, OPP.d3.to, e)),
    d4: xy(mix(OPP.d4.from, OPP.d4.to, e)),
    m10: xy(mix(MATES.m10.from, MATES.m10.to, e)),
  };
};

// プレー全体を描く。passTrail：パスの軌跡（点線）の表示量
export const Play: React.FC<{ u: number; nineStart: P; ring9?: number; ring9Color?: string; trail?: number; under?: React.ReactNode; over?: React.ReactNode }> = ({
  u, nineStart, ring9 = 0, ring9Color = C.yellow, trail = 0, under, over,
}) => {
  const s = playState(u, nineStart);
  const b0 = xy(BALL0), r = xy(RECEIVE);
  return (
    <g>
      {under}
      {trail > 0 && (
        <line x1={b0.x} y1={b0.y} x2={b0.x + (r.x - b0.x) * trail} y2={b0.y + (r.y - b0.y) * trail}
          stroke={C.white} strokeWidth={6} strokeDasharray="16 14" strokeLinecap="round" opacity={0.55} />
      )}
      <Player {...s.gk} team="blue" label="GK" />
      <Player {...s.d2} team="blue" label="4" />
      <Player {...s.d3} team="blue" label="3" />
      <Player {...s.d4} team="blue" label="5" />
      <Player {...s.m10} team="yellow" label="10" opacity={0.85} />
      <Player {...s.kicker} team="yellow" label="8" />
      <Player {...s.nine} team="yellow" label="9" ring={ring9} ringColor={ring9Color} />
      <Ball {...s.ball} />
      {over}
    </g>
  );
};
