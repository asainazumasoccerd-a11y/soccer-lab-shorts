import React from 'react';
import { C, FONT } from './theme';
import { BLUE, Ball } from './pitch';

// ---- 8人制コート（全面・真上から。黄色が上へ攻める） ----
// 座標はメートル：d = 上のゴールラインからの距離、w = 中央からの横位置（右が +）
// 寸法は作図用の一般的な比率（8人制 68×50m、11人制 105×68m）。画面に数値は出さない
export type FieldSpec = { len: number; wid: number; pa: number; ga: number; circle: number; goal: number };
export const F8: FieldSpec = { len: 68, wid: 50, pa: 12, ga: 4, circle: 7, goal: 5 };
export const F11: FieldSpec = { len: 105, wid: 68, pa: 16.5, ga: 5.5, circle: 9.15, goal: 7.32 };

// カメラ：cx = コート中央の画面x、top = ゴールラインの画面y、s = px/m
export type Cam = { cx: number; top: number; s: number };
export type P = { d: number; w: number };
export const at = (c: Cam, p: P) => ({ x: c.cx + p.w * c.s, y: c.top + p.d * c.s });
export const mixCam = (a: Cam, b: Cam, u: number): Cam => ({ cx: a.cx + (b.cx - a.cx) * u, top: a.top + (b.top - a.top) * u, s: a.s + (b.s - a.s) * u });
export const mixP = (a: P, b: P, u: number): P => ({ d: a.d + (b.d - a.d) * u, w: a.w + (b.w - a.w) * u });

export const Field: React.FC<{ cam: Cam; f?: FieldSpec }> = ({ cam, f = F8 }) => {
  const { cx, top, s } = cam;
  const L = cx - (f.wid / 2) * s, Wd = f.wid * s, Hd = f.len * s;
  const sw = Math.max(3, Math.min(5, s * 0.4));
  const line = { stroke: 'rgba(255,255,255,0.78)', strokeWidth: sw, fill: 'none' } as const;
  const box = (depth: number) => { const w = f.goal + depth * 2; return { x: cx - (w / 2) * s, width: w * s, height: depth * s }; };
  const pa = box(f.pa), ga = box(f.ga), g = f.goal * s, gh = 2 * s;
  const n = 10, band = Hd / n;
  return (
    <g>
      <rect x={L} y={top} width={Wd} height={Hd} fill={C.pitch} />
      {Array.from({ length: n / 2 }, (_, i) => <rect key={i} x={L} y={top + i * 2 * band} width={Wd} height={band} fill={C.pitch2} />)}
      <rect x={L} y={top} width={Wd} height={Hd} {...line} />
      <line x1={L} y1={top + Hd / 2} x2={L + Wd} y2={top + Hd / 2} {...line} />
      <circle cx={cx} cy={top + Hd / 2} r={f.circle * s} {...line} />
      {[pa, ga].map((b, i) => (
        <g key={i}>
          <rect {...b} y={top} {...line} />
          <rect {...b} y={top + Hd - b.height} {...line} />
        </g>
      ))}
      <rect x={cx - g / 2} y={top - gh} width={g} height={gh} fill="rgba(255,255,255,0.14)" stroke={C.white} strokeWidth={sw} />
      <rect x={cx - g / 2} y={top + Hd} width={g} height={gh} fill="rgba(255,255,255,0.14)" stroke={C.white} strokeWidth={sw} />
    </g>
  );
};

// ---- 選手 ----
export type Man = P & { team: 'yellow' | 'blue'; label: string };
export type Team = Man[];
const men = (team: Man['team'], rows: [string, number, number][]): Man[] => rows.map(([label, d, w]) => ({ team, label, d, w }));
export const MEN8: Man[] = [
  ...men('blue', [['GK', 3, 0], ['2', 17, -10], ['3', 18, 7], ['4', 20, 18], ['5', 28, -14], ['6', 30, 4], ['7', 29, 18], ['9', 43, 1]]),
  ...men('yellow', [['9', 11, -1], ['10', 24, -20], ['7', 24, 11], ['8', 35, -7], ['5', 45, -14], ['4', 46, 11], ['3', 54, -2], ['GK', 65, 0]]),
];
export const MEN11: Man[] = [
  ...men('blue', [['GK', 4, 0], ['2', 24, -22], ['4', 22, -8], ['5', 23, 8], ['3', 26, 22], ['6', 38, -14], ['8', 36, 3], ['7', 39, 18], ['11', 55, -18], ['9', 58, 0], ['10', 55, 18]]),
  ...men('yellow', [['9', 15, -1], ['11', 30, -28], ['7', 31, 28], ['8', 44, -6], ['10', 46, 11], ['6', 57, -9], ['2', 72, -22], ['4', 75, -7], ['5', 75, 8], ['3', 72, 22], ['GK', 101, 0]]),
];
export const KICK8: P = { d: 33.3, w: -6 }, RECV8: P = { d: 13.8, w: -1.7 };
export const KICK11: P = { d: 42, w: -5.4 }, RECV11: P = { d: 18.2, w: -1.7 };

// オフサイドライン＝後方から2人目の相手。配置から求め、9番がその先にいること・人数を検査する
const offsideLine = (all: Man[], n: number) => {
  for (const t of ['yellow', 'blue']) if (all.filter((m) => m.team === t).length !== n) throw new Error(`${t} が ${n} 人ではない`);
  const d2 = all.filter((m) => m.team === 'blue').map((m) => m.d).sort((a, b) => a - b)[1];
  const nine = all.find((m) => m.team === 'yellow' && m.label === '9')!;
  const kicker = all.find((m) => m.team === 'yellow' && m.label === '8')!;
  if (!(nine.d < d2 && nine.d < kicker.d)) throw new Error('9番がオフサイドラインより手前にいる');
  return d2;
};
export const LINE8 = offsideLine(MEN8, 8);
export const LINE11 = offsideLine(MEN11, 11);

export const radius = (s: number) => Math.max(12, Math.min(34, s * 2));
export const Dot: React.FC<{ x: number; y: number; team: Man['team']; label: string; r: number; ring?: number; ringColor?: string; opacity?: number }> = ({ x, y, team, label, r, ring = 0, ringColor = C.coral, opacity = 1 }) => (
  <g transform={`translate(${x} ${y})`} opacity={opacity}>
    {ring > 0 && <circle r={r + 6 + r * 0.35 * ring} fill="none" stroke={ringColor} strokeWidth={Math.max(5, r * 0.22)} opacity={ring} />}
    <circle r={r} fill={team === 'yellow' ? C.yellow : BLUE} stroke={C.navy} strokeWidth={Math.max(3, r * 0.17)} />
    {r >= 20 && <text y={r * 0.36} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={r * (label.length > 1 ? 0.88 : 1.08)} fill={team === 'yellow' ? C.navy : C.white}>{label}</text>}
  </g>
);

// 図の本体：コート＋（あれば）オフサイドライン＋選手＋ボール
export const Match: React.FC<{
  cam: Cam; f?: FieldSpec; men?: Man[]; lineD?: number; line?: number; lineOff?: number; zone?: number;
  ball?: P; trail?: [P, P]; trailP?: number; ring9?: number; ring9Color?: string; allRing?: number; skip?: string; children?: React.ReactNode;
}> = ({ cam, f = F8, men: list = MEN8, lineD = LINE8, line = 0, lineOff = 0, zone = 0, ball, trail, trailP = 0, ring9 = 0, ring9Color, allRing = 0, skip, children }) => {
  const r = radius(cam.s), L = cam.cx - (f.wid / 2) * cam.s, Wd = f.wid * cam.s, ly = cam.top + lineD * cam.s;
  const w = Math.max(6, Math.min(11, cam.s * 0.8));
  const col = lineOff > 0.5 ? C.mute : C.yellow;
  return (
    <g>
      <Field cam={cam} f={f} />
      {zone > 0 && <rect x={L} y={cam.top} width={Wd} height={lineD * cam.s} fill={C.coral} opacity={0.34 * zone} />}
      {line > 0 && (
        <g opacity={1 - 0.45 * lineOff}>
          {lineOff < 0.5 && <line x1={L} y1={ly} x2={L + Wd * line} y2={ly} stroke={C.yellow} strokeWidth={w * 2.6} opacity={0.25} />}
          <line x1={L} y1={ly} x2={L + Wd * line} y2={ly} stroke={col} strokeWidth={w} strokeDasharray={lineOff > 0.5 ? '16 14' : undefined} />
        </g>
      )}
      {trail && trailP > 0 && (() => {
        const a = at(cam, trail[0]), b = at(cam, mixP(trail[0], trail[1], trailP));
        return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={C.white} strokeWidth={Math.max(4, w * 0.6)} strokeDasharray="14 12" opacity={0.75} />;
      })()}
      {list.filter((m) => `${m.team}${m.label}` !== skip).map((m) => {
        const nine = m.team === 'yellow' && m.label === '9';
        return <Dot key={m.team + m.label} {...at(cam, m)} team={m.team} label={r >= 20 ? m.label : ''} r={r * (nine && ring9 > 0 && r < 20 ? 1.2 : 1)}
          ring={nine && ring9 > 0 ? ring9 : allRing} ringColor={nine && ring9 > 0 ? ring9Color : C.white} />;
      })}
      {ball && <Ball {...at(cam, ball)} r={Math.max(9, Math.min(16, r * 0.55))} />}
      {children}
    </g>
  );
};

// 図の中の札
export const Tag: React.FC<{ x: number; y: number; p: number; text: string; bg?: string; fg?: string; size?: number }> = ({ x, y, p, text, bg = C.coral, fg = C.white, size = 44 }) => {
  const w = [...text].length * size + size * 1.1, h = size * 1.6;
  return p <= 0.01 ? null : (
    <g transform={`translate(${x} ${y}) scale(${0.5 + 0.5 * p})`} opacity={Math.min(1, p * 1.5)}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h * 0.3} fill={bg} stroke={C.navy} strokeWidth={5} />
      <text y={size * 0.36} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={size} fill={fg}>{text}</text>
    </g>
  );
};
