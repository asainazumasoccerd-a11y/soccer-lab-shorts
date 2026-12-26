import React from 'react';
import { C, FONT } from './theme';
import { BLUE } from './pitch';
import { BallTop } from './linePitch';

// ---- ペナルティーキック用：ゴール前の平面図（真上から。奥＝ゴール、手前＝キッカー） ----
// 座標はメートル：x = ゴール中央から右が +、y = ゴールラインの前側の端から手前（キッカー側）が +
// 寸法は実寸比：ゴール幅 7.32m、ライン幅 12cm、ペナルティーマーク 11m、ゴールエリア 5.5m、足 29cm
export const LINE = 0.12;
export const GOAL_W = 7.32;
export const MARK = 11;
export const FOOT = 0.29;
export type P = { x: number; y: number };
export type Cam = { x0: number; y0: number; s: number };
export const at = (c: Cam, p: P) => ({ x: c.x0 + p.x * c.s, y: c.y0 + p.y * c.s });
export const mix = (a: P, b: P, u: number): P => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });

// 足の配置の検査（p = 足の中心、つま先は手前向き）。ラインの範囲は y = -LINE 〜 0
const fail = (m: string, p: P) => { throw new Error(`${m}: y=${p.y}`); };
const back = (p: P) => p.y - FOOT / 2, front = (p: P) => p.y + FOOT / 2;
export const onLine = (p: P): P => (back(p) < 0 && front(p) > -LINE ? p : fail('足の一部がラインにかかっていない', p));
export const behind = (p: P): P => (front(p) < -LINE ? p : fail('足全体がラインの後方にない', p));
export const ahead = (p: P): P => (back(p) > 0 ? p : fail('足全体がラインより前に出ていない', p));

const WHITE = 'rgba(255,255,255,0.93)';
const NET = 'rgba(255,255,255,0.2)';

export const GoalField: React.FC<{ cam: Cam; lineHi?: number; posts?: boolean; children?: React.ReactNode }> = ({ cam, lineHi = 0, posts = true, children }) => {
  const { x0, y0, s } = cam;
  const lw = Math.max(8, LINE * s), W = 2400;
  const stripe = s > 200 ? 0.3 * s : 1.8 * s;
  const gl = x0 - (GOAL_W / 2) * s, gr = x0 + (GOAL_W / 2) * s, gd = 1.6 * s;
  const net = s > 200 ? 0.14 * s : 26;
  return (
    <g>
      <rect x={-200} y={-200} width={W} height={W} fill="#141D36" />
      <rect x={-200} y={y0 - lw} width={W} height={W} fill={C.pitch} />
      {Array.from({ length: Math.ceil(W / stripe / 2) }, (_, i) => <rect key={i} x={-200} y={y0 + (i * 2 + 1) * stripe} width={W} height={stripe} fill={C.pitch2} />)}
      {/* ゴールの内側（ネット） */}
      <g stroke={NET} strokeWidth={3}>
        {Array.from({ length: Math.floor((Math.min(gr, 1200) - Math.max(gl, -100)) / net) + 1 }, (_, i) => { const x = Math.max(gl, -100) + i * net; return <line key={`v${i}`} x1={x} x2={x} y1={y0 - lw - gd} y2={y0 - lw} />; })}
        {Array.from({ length: Math.floor(gd / net) + 1 }, (_, i) => <line key={`h${i}`} x1={gl} x2={gr} y1={y0 - lw - gd + i * net} y2={y0 - lw - gd + i * net} />)}
      </g>
      {posts && <rect x={gl} y={y0 - lw - gd} width={gr - gl} height={gd} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={5} />}
      {/* ゴールエリア・ペナルティーマーク */}
      <rect x={x0 - 9.16 * s} y={y0 - lw} width={18.32 * s} height={5.5 * s + lw} fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={Math.min(lw, 10)} />
      <circle cx={x0} cy={y0 + MARK * s} r={Math.max(7, 0.11 * s)} fill={WHITE} />
      {/* ゴールライン */}
      <rect x={-200} y={y0 - lw} width={W} height={lw} fill={WHITE} />
      {lineHi > 0 && <rect x={gl} y={y0 - lw - 3} width={gr - gl} height={lw + 6} fill={C.yellow} opacity={lineHi} />}
      {posts && [gl, gr].map((x) => <rect key={x} x={x - 9} y={y0 - lw / 2 - 11} width={18} height={22} rx={4} fill={C.white} stroke={C.navy} strokeWidth={4} />)}
      {children}
    </g>
  );
};

export const Man: React.FC<{ x: number; y: number; team?: 'gk' | 'kicker'; r?: number; ring?: string; ringOp?: number }> = ({ x, y, team = 'gk', r = 42, ring, ringOp = 1 }) => (
  <g transform={`translate(${x} ${y})`}>
    {ring && <circle r={r + 12} fill="none" stroke={ring} strokeWidth={8} opacity={ringOp} />}
    <circle r={r} fill={team === 'gk' ? C.yellow : BLUE} stroke={C.navy} strokeWidth={5} />
    <text y={r * 0.33} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={r * 0.92} fill={team === 'gk' ? C.navy : C.white}>{team === 'gk' ? 'GK' : '10'}</text>
  </g>
);
export const PBall: React.FC<{ x: number; y: number; r?: number }> = ({ x, y, r = 24 }) => <BallTop x={x} y={y} r={r} />;

// 靴を真上から見た形（幅116・長さ290、つま先が上）。履き口と靴ひもを描いて足と分かるようにする
const SHOE_TOP = 'M 56 0 C 98 0 116 46 114 98 C 113 140 104 170 104 214 C 104 262 88 290 60 290 C 32 290 16 262 15 214 C 14 170 2 140 2 96 C 2 44 18 0 56 0 Z';
// 真上から見た足。つま先が手前（下）。lift > 0 で影をずらして浮かせる
export const Foot: React.FC<{ cam: Cam; p: P; color?: string; opacity?: number; lift?: number; flip?: boolean; glow?: string }> = ({ cam, p, color = C.white, opacity = 1, lift = 0, flip, glow }) => {
  const q = at(cam, p), k = (FOOT * cam.s) / 290;
  const tf = `scale(${flip ? k : -k} ${-k}) translate(-58 -145)`;
  const shape = (props: React.SVGProps<SVGPathElement>) => <path d={SHOE_TOP} transform={tf} {...props} />;
  return (
    <g opacity={opacity}>
      {lift > 0 && <g transform={`translate(${q.x + 22 * lift} ${q.y + 26 * lift})`}>{shape({ fill: '#000', opacity: 0.5 })}</g>}
      <g transform={`translate(${q.x - 4 * lift} ${q.y - 6 * lift}) scale(${1 + 0.1 * lift})`}>
        {glow && shape({ fill: 'none', stroke: glow, strokeWidth: 34 / k / 1.6, strokeLinejoin: 'round' })}
        {shape({ fill: color, stroke: C.navy, strokeWidth: 6 / k })}
        <g transform={tf}>
          <ellipse cx={60} cy={222} rx={29} ry={44} fill={C.navy} opacity={0.85} />
          <path d="M 34 96 H 82 M 33 122 H 84 M 34 148 H 84" stroke={C.navy} strokeWidth={9} strokeLinecap="round" opacity={0.75} />
          <path d="M 14 52 Q 58 78 104 52" stroke={C.navy} strokeWidth={7} fill="none" opacity={0.55} />
        </g>
      </g>
    </g>
  );
};

export const Arrow: React.FC<{ x: number; y1: number; y2: number; color: string; w?: number; dash?: boolean; opacity?: number }> = ({ x, y1, y2, color, w = 12, dash, opacity = 1 }) => {
  if (Math.abs(y2 - y1) < 26) return null;
  const d = Math.sign(y2 - y1);
  return (
    <g opacity={opacity}>
      <line x1={x} y1={y1} x2={x} y2={y2 - d * 22} stroke={color} strokeWidth={w} strokeDasharray={dash ? '22 14' : undefined} />
      <path d={`M ${x - w * 2.2} ${y2 - d * 30} L ${x + w * 2.2} ${y2 - d * 30} L ${x} ${y2} Z`} fill={color} />
    </g>
  );
};
export const X: React.FC<{ x: number; y: number; k: number; r?: number }> = ({ x, y, k, r = 80 }) => {
  if (k <= 0.01) return null;
  const d = r * (0.5 + 0.5 * k);
  const g = (w: number, c: string) => <g stroke={c} strokeWidth={w} strokeLinecap="round"><line x1={x - d} y1={y - d} x2={x + d} y2={y + d} /><line x1={x + d} y1={y - d} x2={x - d} y2={y + d} /></g>;
  return <g opacity={Math.min(1, k * 1.5)}>{g(r * 0.42, C.navy)}{g(r * 0.26, C.coral)}</g>;
};

// ゴール正面図（模式図）。x0 = 中央、yb = 地面、s = px/m。平面図と同じ幅でそろえる
export const GoalFront: React.FC<{ x0: number; yb: number; s: number; sway?: number }> = ({ x0, yb, s, sway = 0 }) => {
  const w = GOAL_W * s, h = 2.44 * s, l = x0 - w / 2, gx = x0 + sway;
  const limb = (d: string, c: string, sw: number) => <><path d={d} stroke={C.navy} strokeWidth={sw + 9} strokeLinecap="round" strokeLinejoin="round" fill="none" /><path d={d} stroke={c} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" fill="none" /></>;
  return (
    <g>
      <rect x={l} y={yb - h} width={w} height={h} fill="#101A34" />
      <g stroke={NET} strokeWidth={3}>
        {Array.from({ length: 30 }, (_, i) => <line key={`v${i}`} x1={l + (i * w) / 29} x2={l + (i * w) / 29} y1={yb - h} y2={yb} />)}
        {Array.from({ length: 10 }, (_, i) => <line key={`h${i}`} x1={l} x2={l + w} y1={yb - h + (i * h) / 9} y2={yb - h + (i * h) / 9} />)}
      </g>
      <rect x={-200} y={yb} width={2400} height={400} fill={C.pitch} />
      <rect x={-200} y={yb - 4} width={2400} height={12} fill={WHITE} />
      <path d={`M ${l} ${yb + 6} V ${yb - h} H ${l + w} V ${yb + 6}`} fill="none" stroke={C.white} strokeWidth={14} strokeLinejoin="round" />
      {limb(`M ${gx - 16} ${yb - 0.85 * s} L ${gx - 30} ${yb - 4}`, C.navy3, 20)}
      {limb(`M ${gx + 16} ${yb - 0.85 * s} L ${gx + 30} ${yb - 4}`, C.navy3, 20)}
      {limb(`M ${gx - 26} ${yb - 1.38 * s} L ${gx - 92} ${yb - 1.3 * s}`, C.yellow, 18)}
      {limb(`M ${gx + 26} ${yb - 1.38 * s} L ${gx + 92} ${yb - 1.3 * s}`, C.yellow, 18)}
      <rect x={gx - 34} y={yb - 1.48 * s} width={68} height={0.72 * s} rx={20} fill={C.yellow} stroke={C.navy} strokeWidth={5} />
      <text x={gx} y={yb - 1.0 * s} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={34} fill={C.navy}>GK</text>
      <circle cx={gx} cy={yb - 1.68 * s} r={24} fill="#F3D3B3" stroke={C.navy} strokeWidth={5} />
    </g>
  );
};
