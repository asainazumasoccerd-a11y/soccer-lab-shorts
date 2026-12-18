import React from 'react';
import { C } from './theme';

// 正面から見た選手の模式図（頭＝円、胴体、腕・脚＝線）。顔・ユニフォームの細部は描かない
// ローカル座標：原点＝腰の中央、上が -y。画面右が選手の左腕だが、ここでは画面の左右で 'l' / 'r' と呼ぶ
export type Side = 'l' | 'r';
export type Pose = {
  la1: number; la2: number; // 画面左の腕：上腕の角度（真下=0、体の外側へ +）、前腕の曲げ（上腕からの相対角度）
  ra1: number; ra2: number; // 画面右の腕
  knee: number;             // 走る姿勢で画面左の膝を上げる量 0..1
  bob: number;              // 上下の揺れ（px）
};
export const NEUTRAL: Pose = { la1: 9, la2: 3, ra1: 9, ra2: 3, knee: 0, bob: 0 };
// 腕を横に大きく広げた姿勢（体の動きによらない位置）
export const WIDE: Pose = { la1: 92, la2: 2, ra1: 92, ra2: 2, knee: 0, bob: 0 };
// 走る姿勢：肘を曲げ、腕は体の横
export const RUN: Pose = { la1: 14, la2: -112, ra1: 16, ra2: -40, knee: 1, bob: 0 };

export const mixPose = (a: Pose, b: Pose, u: number): Pose => {
  const m = (k: keyof Pose) => a[k] + (b[k] - a[k]) * u;
  return { la1: m('la1'), la2: m('la2'), ra1: m('ra1'), ra2: m('ra2'), knee: m('knee'), bob: m('bob') };
};

export const HEAD = { y: -300, r: 50 };
export const SHOULDER = { x: 80, y: -212 };      // 肩関節
export const SHOULDER_TOP = { x: 76, y: -236 };  // 肩の上面（ボールが当たる位置）
export const ARMPIT_Y = -190;                     // 脇の下の最も奥の位置（腕の上限）
const L1 = 118, L2 = 110, ARM_W = 30, HAND_R = 19;

type P = { x: number; y: number };
const rad = (d: number) => (d * Math.PI) / 180;
export const armJoints = (side: Side, a1: number, a2: number) => {
  const sx = side === 'r' ? 1 : -1;
  const s = { x: sx * SHOULDER.x, y: SHOULDER.y };
  const e = { x: s.x + sx * L1 * Math.sin(rad(a1)), y: s.y + L1 * Math.cos(rad(a1)) };
  const h = { x: e.x + sx * L2 * Math.sin(rad(a1 + a2)), y: e.y + L2 * Math.cos(rad(a1 + a2)) };
  return { s, e, h };
};
export const joints = (p: Pose) => ({ l: armJoints('l', p.la1, p.la2), r: armJoints('r', p.ra1, p.ra2) });
// 線分上の点（0=始点, 1=終点）
export const along = (a: P, b: P, u: number): P => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
// ローカル→画面座標
export const toWorld = (p: P, x: number, y: number, s: number, bob = 0): P => ({ x: x + p.x * s, y: y + (p.y + bob) * s });
// 体の横幅（腕を含む）。帯の表示に使う
export const silhouetteX = (p: Pose) => {
  const j = joints(p);
  const xs = [j.l.s.x, j.l.e.x, j.l.h.x, j.r.s.x, j.r.e.x, j.r.h.x];
  return { min: Math.min(...xs, -82) - ARM_W / 2 - 4, max: Math.max(...xs, 82) + ARM_W / 2 + 4 };
};

const BODY = '#B8C7DD';
const LINE = C.navy;

const Arm: React.FC<{ side: Side; a1: number; a2: number; hi?: string }> = ({ side, a1, a2, hi }) => {
  const { s, e, h } = armJoints(side, a1, a2);
  const d = `M ${s.x} ${s.y} L ${e.x} ${e.y} L ${h.x} ${h.y}`;
  return (
    <g>
      {hi && <path d={d} fill="none" stroke={hi} strokeWidth={ARM_W + 22} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />}
      <path d={d} fill="none" stroke={LINE} strokeWidth={ARM_W + 10} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={BODY} strokeWidth={ARM_W} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={h.x} cy={h.y} r={HAND_R} fill={BODY} stroke={LINE} strokeWidth={5} />
    </g>
  );
};

const Leg: React.FC<{ side: Side; knee: number }> = ({ side, knee }) => {
  const sx = side === 'r' ? 1 : -1;
  const hip = { x: sx * 32, y: -6 };
  // 膝を上げると正面からは太ももが短く見える
  const kn = { x: sx * (40 - 6 * knee), y: 150 - 70 * knee };
  const ft = { x: sx * (46 - 2 * knee), y: 292 - 80 * knee };
  const d = `M ${hip.x} ${hip.y} L ${kn.x} ${kn.y} L ${ft.x} ${ft.y}`;
  return (
    <g>
      <path d={d} fill="none" stroke={LINE} strokeWidth={44} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={BODY} strokeWidth={34} strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx={ft.x + sx * 10} cy={ft.y + 14} rx={30} ry={13} fill={BODY} stroke={LINE} strokeWidth={5} />
    </g>
  );
};

export const Figure: React.FC<{
  pose: Pose; x: number; y: number; s?: number; opacity?: number;
  armHi?: Partial<Record<Side, string>>; shoulderHi?: { side: Side; color: string; p: number };
}> = ({ pose, x, y, s = 1, opacity = 1, armHi = {}, shoulderHi }) => (
  <g transform={`translate(${x} ${y + pose.bob * s}) scale(${s})`} opacity={opacity}>
    <Leg side="r" knee={0} />
    <Leg side="l" knee={pose.knee} />
    {/* 首・胴体 */}
    <rect x={-20} y={-262} width={40} height={36} fill={BODY} stroke={LINE} strokeWidth={5} />
    <path d="M -74 -238 Q -92 -236 -88 -206 L -56 0 Q 0 10 56 0 L 88 -206 Q 92 -236 74 -238 Z"
      fill={BODY} stroke={LINE} strokeWidth={6} strokeLinejoin="round" />
    {shoulderHi && shoulderHi.p > 0 && (
      <circle cx={(shoulderHi.side === 'r' ? 1 : -1) * 72} cy={-222} r={34 + 6 * shoulderHi.p} fill={shoulderHi.color} opacity={0.55 * shoulderHi.p} />
    )}
    <Arm side="l" a1={pose.la1} a2={pose.la2} hi={armHi.l} />
    <Arm side="r" a1={pose.ra1} a2={pose.ra2} hi={armHi.r} />
    <circle cy={HEAD.y} r={HEAD.r} fill={BODY} stroke={LINE} strokeWidth={6} />
  </g>
);

// 正面図用のボール（大きめ）
export const BallF: React.FC<{ x: number; y: number; r?: number; opacity?: number }> = ({ x, y, r = 30, opacity = 1 }) => (
  <g transform={`translate(${x} ${y})`} opacity={opacity}>
    <circle r={r} fill={C.white} stroke={C.navy} strokeWidth={5} />
    <path d={`M 0 ${-r * 0.42} L ${r * 0.4} ${-r * 0.13} L ${r * 0.25} ${r * 0.34} L ${-r * 0.25} ${r * 0.34} L ${-r * 0.4} ${-r * 0.13} Z`} fill={C.navy} />
  </g>
);

// 当たった瞬間の衝撃線
export const Burst: React.FC<{ x: number; y: number; p: number; color?: string }> = ({ x, y, p, color = C.yellow }) => {
  if (p <= 0 || p >= 1) return null;
  const r0 = 34 + 30 * p, r1 = r0 + 26;
  return (
    <g transform={`translate(${x} ${y})`} opacity={1 - p} stroke={color} strokeWidth={8} strokeLinecap="round">
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
        const a = (k * Math.PI) / 4 + 0.3;
        return <line key={k} x1={r0 * Math.cos(a)} y1={r0 * Math.sin(a)} x2={r1 * Math.cos(a)} y2={r1 * Math.sin(a)} />;
      })}
    </g>
  );
};

// 正面から見たゴール（枠とネット）
export const GoalF: React.FC<{ x: number; y: number; w: number; h: number; opacity?: number; ripple?: number }> = ({ x, y, w, h, opacity = 1, ripple = 0 }) => {
  const cols = 9, rows = 5;
  const bulge = (i: number, n: number) => Math.sin((i / n) * Math.PI) * ripple * 10;
  return (
    <g opacity={opacity}>
      <rect x={x} y={y} width={w} height={h} fill={C.navy2} opacity={0.6} />
      {Array.from({ length: cols - 1 }, (_, i) => {
        const xx = x + (w * (i + 1)) / cols;
        return <line key={`c${i}`} x1={xx} y1={y} x2={xx + bulge(i + 1, cols)} y2={y + h} stroke={C.mute} strokeWidth={2} opacity={0.5} />;
      })}
      {Array.from({ length: rows - 1 }, (_, i) => {
        const yy = y + (h * (i + 1)) / rows;
        return <line key={`r${i}`} x1={x} y1={yy} x2={x + w} y2={yy + bulge(i + 1, rows)} stroke={C.mute} strokeWidth={2} opacity={0.5} />;
      })}
      <path d={`M ${x} ${y + h} L ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h}`} fill="none" stroke={C.white} strokeWidth={14} strokeLinejoin="round" />
      <line x1={x - 40} y1={y + h} x2={x + w + 40} y2={y + h} stroke={C.white} strokeWidth={5} opacity={0.6} />
    </g>
  );
};
