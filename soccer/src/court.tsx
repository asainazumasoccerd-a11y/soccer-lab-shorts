import React from 'react';
import { C, FONT } from './theme';
import { BLUE, Ball } from './pitch';

// ---- 低学年の試合・練習用コート（真上から見た全面図。黄色は上へ攻める） ----
// 座標はピクセル。コートを縦（長さ方向）に3つのエリアへ分ける
export const COURT = { left: 150, right: 840, top: 600, bottom: 1420 };
export const COURT_W = COURT.right - COURT.left;
export const COURT_H = COURT.bottom - COURT.top;
export const COURT_MID_X = (COURT.left + COURT.right) / 2;
// エリアの境界（上＝相手ゴール側から 0,1,2）
export const ZONE_Y = [COURT.top, COURT.top + COURT_H / 3, COURT.top + (COURT_H * 2) / 3, COURT.bottom];
export const zoneOf = (y: number) => (y < ZONE_Y[1] ? 0 : y < ZONE_Y[2] ? 1 : 2);
export const ZONE_FILL = [C.emerald, C.yellow, C.emerald];
export const ZONE_ALPHA = [0.2, 0.13, 0.2];

export const Court: React.FC<{ zones?: number; zoneDraw?: number }> = ({ zones = 0, zoneDraw = 1 }) => {
  const { left: L, right: R, top: T, bottom: B } = COURT;
  const line = { stroke: 'rgba(255,255,255,0.75)', strokeWidth: 5, fill: 'none' } as const;
  const midY = (T + B) / 2;
  const goalW = 130;
  return (
    <g>
      <rect x={L} y={T} width={COURT_W} height={COURT_H} fill={C.pitch} />
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={L} y={T + i * 90} width={COURT_W} height={45} fill={C.pitch2} />
      ))}
      {/* 3つのエリアの色分け */}
      {zones > 0 && [0, 1, 2].map((z) => (
        <rect key={z} x={L} y={ZONE_Y[z]} width={COURT_W} height={ZONE_Y[z + 1] - ZONE_Y[z]}
          fill={ZONE_FILL[z]} opacity={ZONE_ALPHA[z] * zones} />
      ))}
      <rect x={L} y={T} width={COURT_W} height={COURT_H} {...line} />
      <line x1={L} y1={midY} x2={R} y2={midY} {...line} opacity={0.5} />
      <circle cx={COURT_MID_X} cy={midY} r={70} {...line} opacity={0.5} />
      {/* ゴール */}
      <rect x={COURT_MID_X - goalW / 2} y={T - 24} width={goalW} height={24} fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.9)" strokeWidth={5} />
      <rect x={COURT_MID_X - goalW / 2} y={B} width={goalW} height={24} fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.9)" strokeWidth={5} />
      <rect x={COURT_MID_X - 130} y={T} width={260} height={90} {...line} opacity={0.6} />
      <rect x={COURT_MID_X - 130} y={B - 90} width={260} height={90} {...line} opacity={0.6} />
      {/* エリアの境界線（左から右へ引く） */}
      {zones > 0 && [1, 2].map((z) => (
        <line key={z} x1={L} y1={ZONE_Y[z]} x2={L + COURT_W * zoneDraw} y2={ZONE_Y[z]}
          stroke={C.white} strokeWidth={8} strokeDasharray="22 14" opacity={zones} />
      ))}
    </g>
  );
};

// ---- 選手の配置 ----
export type Team = 'yellow' | 'blue';
export type Pos = { x: number; y: number };
export type Man = { id: string; team: Team; label: string; dango: Pos; spread: Pos; game: Pos };

// 団子：ボールの周りに内側6人・外側4人
export const BALL_DANGO: Pos = { x: 495, y: 1000 };
const ring = (r: number, deg: number): Pos => ({
  x: BALL_DANGO.x + r * Math.cos((deg * Math.PI) / 180),
  y: BALL_DANGO.y + r * Math.sin((deg * Math.PI) / 180),
});

// spread：ルールあり（各エリアの黄色は 2・2・1 人、青も 2・2・1 人）
// game：試合（エリアなし）で広がった絵
export const MEN: Man[] = [
  { id: 'y7', team: 'yellow', label: '7', dango: ring(66, 200), spread: { x: 455, y: 1035 }, game: { x: 470, y: 1060 } },
  { id: 'y5', team: 'yellow', label: '5', dango: ring(66, 80), spread: { x: 705, y: 1075 }, game: { x: 720, y: 1110 } },
  { id: 'y9', team: 'yellow', label: '9', dango: ring(66, 320), spread: { x: 300, y: 745 }, game: { x: 290, y: 790 } },
  { id: 'y10', team: 'yellow', label: '10', dango: ring(128, 30), spread: { x: 695, y: 770 }, game: { x: 680, y: 820 } },
  { id: 'y3', team: 'yellow', label: '3', dango: ring(128, 210), spread: { x: 370, y: 1270 }, game: { x: 300, y: 1250 } },
  { id: 'b6', team: 'blue', label: '6', dango: ring(66, 20), spread: { x: 430, y: 955 }, game: { x: 440, y: 1000 } },
  { id: 'b8', team: 'blue', label: '8', dango: ring(66, 140), spread: { x: 345, y: 985 }, game: { x: 330, y: 1150 } },
  { id: 'b2', team: 'blue', label: '2', dango: ring(66, 260), spread: { x: 450, y: 665 }, game: { x: 470, y: 700 } },
  { id: 'b4', team: 'blue', label: '4', dango: ring(128, 120), spread: { x: 560, y: 730 }, game: { x: 590, y: 760 } },
  { id: 'b10', team: 'blue', label: '10', dango: ring(128, 300), spread: { x: 620, y: 1250 }, game: { x: 640, y: 1290 } },
];
export const BALL_SPREAD: Pos = { x: 490, y: 1000 };   // 7番の足元
export const PASS_TO = 'y10';                         // 空いたエリアで待つ子

// 検査：ルール配置で各エリアの黄色が 2 人以内
for (const team of ['yellow', 'blue'] as Team[]) {
  const n = [0, 0, 0];
  MEN.filter((m) => m.team === team).forEach((m) => { n[zoneOf(m.spread.y)]++; });
  if (n.some((k) => k > 2)) throw new Error(`${team}: 1エリア2人を超える配置 ${n}`);
}
export const yellowCount = [0, 1, 2].map((z) => MEN.filter((m) => m.team === 'yellow' && zoneOf(m.spread.y) === z).length);

export const mixPos = (a: Pos, b: Pos, u: number): Pos => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });

export const Dot: React.FC<{ p: Pos; team: Team; label: string; r?: number; opacity?: number }> = ({ p, team, label, r = 34, opacity = 1 }) => (
  <g transform={`translate(${p.x} ${p.y})`} opacity={opacity}>
    <circle r={r} fill={team === 'yellow' ? C.yellow : BLUE} stroke={C.navy} strokeWidth={6} />
    <text y={label.length > 1 ? 11 : 13} textAnchor="middle" fontFamily={FONT} fontWeight={900}
      fontSize={label.length > 1 ? 30 : 36} fill={team === 'yellow' ? C.navy : C.white}>{label}</text>
  </g>
);
export { Ball };

// エリアごとの黄色の人数（●＝いる、○＝空き枠。定員2）
export const ZoneCount: React.FC<{ zone: number; n: number; p: number; pulse?: number }> = ({ zone, n, p, pulse = 0 }) => {
  const x = COURT.left + 14, y = ZONE_Y[zone] + 14;
  return (
    <g transform={`translate(${x} ${y}) scale(${(0.6 + 0.4 * p) * (1 + 0.12 * pulse)})`} opacity={Math.min(1, p * 1.5)}>
      <rect width={112} height={58} rx={29} fill={C.navy} opacity={0.9} stroke={pulse > 0 ? C.yellow : C.navy3} strokeWidth={4} />
      {[0, 1].map((i) => (
        <circle key={i} cx={32 + i * 48} cy={29} r={15} fill={i < n ? C.yellow : 'none'} stroke={C.yellow} strokeWidth={4} />
      ))}
    </g>
  );
};
