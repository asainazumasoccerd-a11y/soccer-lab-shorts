import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Stamp, Txt } from './parts';
import { Marks, Subtitles, Sub } from './Subtitle';
import { Arrow, Coach, Player, PlusOne, Pos, Tag } from './mirrorPitch';
import { Ball, Seg, Trail, dirAt, posAt } from './sidegatePitch';
import { BOTTOM_GOAL, COURT3, Court3, GOAL_HALF, GOAL_HALF_SMALL, G_BLUE, TOP_GOAL } from './game3v3Pitch';
import timing from './timing/13-3v3.json';

// 13本目「3対3、空いてる味方は見えてる？」（台本A10：scripts/2026-11-29_u7-04-game.md）
// 冒頭から最後まで同じ3対3のコート1枚で見せる：
// 全員がボールに集まって取られる → 逆再生 → 離れてつなぐ → 配置 → やり方 → 勝ち負け → 声かけ → 発展 → まとめ
type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];
const MARKS: Marks = [
  [/空いてる味方|空き/g, C.emerald],
  [/取られる/g, C.coral],
  [/受け場所/g, C.emerald],
  [/相手の寄り方/g, C.yellow],
];

const cue = (contains: string, offset = 0, n = 0) => {
  const s = subs.filter((x) => x.text.includes(contains))[n];
  if (!s) throw new Error(`cue not found: ${contains} #${n}`);
  return s.start + offset;
};
type SceneId = keyof Timing['scenes'];
const scene = (id: SceneId) => T.scenes[id];
const useSceneOpacity = (id: SceneId) => {
  const { t } = useT();
  const s = scene(id);
  return Math.min(lin(t, s.start, s.start + 0.25), lin(t, s.end - 0.05, s.end + 0.12, 1, 0));
};
const Abs: React.FC<{ x?: number; y: number; w?: number; center?: boolean; children: React.ReactNode; style?: React.CSSProperties }> = ({ x = SAFE.left, y, w = SAFE.right - SAFE.left, center, children, style }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: w, display: 'flex', flexDirection: 'column', alignItems: center ? 'center' : 'flex-start', ...style }}>{children}</div>
);
const win = (t: number, a: number, b: number, f = 0.25) => Math.min(lin(t, a, a + f), lin(t, b - f, b, 1, 0));
const easeIO = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const deg = (a: Pos, b: Pos) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
const ballOf = (p: Pos, dir: number): Pos => ({ x: p.x + Math.cos((dir * Math.PI) / 180) * 50, y: p.y + Math.sin((dir * Math.PI) / 180) * 50 });

// ---- 時刻（字幕＝音声の時計） ----
const AIM0 = scene('aim').start, SET0 = scene('setup').start, HOW0 = scene('how').start, HOW2 = scene('how2').start;
const WIN0 = scene('win').start, TALK0 = scene('talk').start, LVL0 = scene('level').start, SUM0 = scene('summary').start;
const LAST = T.sentences[T.sentences.length - 1];
const END_AT = LAST.end + 0.05; // 末尾約2秒：シリーズ番号＋次回予告
const RS = 0.5;

const F_GATHER = cue('全員がボールに集まる');
const F_NONE = cue('空いてる味方が消えます');
const F_OPP = cue('相手も集まり');
const F_NOPASS = cue('パス先がなく');
const F_STEAL = cue('取られる');
const REW0 = T.sfx[0].start, REW1 = T.sfx[0].end;
const REW_TO = F_GATHER - 0.05;
const mClock = (t: number) => (t < REW0 ? t : t < REW1 ? REW0 - (REW0 - REW_TO) * easeIO((t - REW0) / (REW1 - REW0)) : t);

const A_SPREAD = cue('離れて空きを作り', -0.1);
const A_LOOK = cue('空いてる味方を見て', -0.05);
const A_PASS = cue('つなぐ判断', -0.1);

const S_6 = cue('6人なら3対3');
const S_GOAL = cue('両端にミニゴール', -0.05);

const H_DIR = cue('両チームが', -0.1);
const H_SPREAD = cue('味方2人が左右に', -0.05);
const H_SPOT = cue('異なる受け場所', -0.05);
const H_OPEN = cue('ボールを持った子が', -0.1);   // 2番への道が空いている
const H_CLOSE = cue('相手の寄り方', -0.15);        // 相手が動いて、道に入る
const H_PASS = cue('相手の寄り方', 0.95);
const H_SHOT = H_PASS + 0.75;
const H_GOAL = H_SHOT + 0.42;

const D_STEAL = HOW2 + RS + 0.4;
const D_PASS = cue('そのまま反対の', -0.1);
const D_SHOT = cue('ゴールを攻める', -0.05, 1);
const D_GOAL = D_SHOT + 0.42;

const K_MOVE = cue('相手はどう動いた', -0.1);
const K_PICK = cue('それを見て', -0.05);
const L_NARROW = cue('ゴールの幅を', -0.05);
const L_SIDE = cue('横のスペースも', -0.1);

const Z_SPREAD = cue('離れて受け場所', -0.05);
const Z_LOOK = cue('出す前に見直し', -0.05);
const Z_PASS = cue('空いた別の味方へ', -0.1);

// ---- 選手（黄＝味方 0,1,2／青＝相手 3,4,5） ----
const HOME: Pos[] = [
  { x: 495, y: 1230 }, { x: 330, y: 1150 }, { x: 660, y: 1150 },
  { x: 495, y: 985 }, { x: 370, y: 900 }, { x: 620, y: 900 },
];
const TEAM = ['yellow', 'yellow', 'yellow', 'blue', 'blue', 'blue'] as const;
// 離れた位置（味方が左右へ）
const WIDE_L: Pos = { x: 225, y: 1075 }, WIDE_R: Pos = { x: 765, y: 1060 };
const LANE_BLOCK: Pos = { x: 355, y: 1160 };  // 左の味方へのパスの道に入った相手
const rs = (at: number): Seg[][] => HOME.map((h) => [[at, RS, h]]);
const reset = [rs(SET0 + 0.02),
  [HOME[0], WIDE_L, WIDE_R, HOME[3], HOME[4], HOME[5]].map((h): Seg[] => [[HOW2 + 0.02, RS, h]]),
  rs(WIN0 + 0.02), rs(SUM0 + 0.02)];
const back = (i: number, k: number) => reset[k][i][0];
const T_POS: Pos[] = [{ x: 495, y: 1230 }, WIDE_L, WIDE_R, { x: 505, y: 1090 }, LANE_BLOCK, { x: 610, y: 910 }];
const talk = (i: number): Seg => [TALK0 + 0.02, RS, i === 4 ? { x: 330, y: 930 } : T_POS[i]];
const REWOUND = (i: number): Seg => [REW1, 0.001, HOME[i]];

const SEGS: Seg[][] = [
  [ // 0：ボールを持つ味方
    [F_GATHER, 1.2, { x: 495, y: 1200 }], REWOUND(0),
    [A_PASS + 0.3, 0.7, { x: 550, y: 1195 }], back(0, 0),
    back(0, 1), [D_STEAL + 0.25, 0.7, { x: 605, y: 1235 }], back(0, 2), talk(0), back(0, 3),
  ],
  [ // 1：左の味方
    [F_GATHER, 1.4, { x: 400, y: 1195 }], REWOUND(1),
    [A_SPREAD, 1.0, WIDE_L], back(1, 0),
    [H_SPREAD, 1.2, WIDE_L], [H_SHOT - 0.4, 1.0, { x: 270, y: 950 }],
    back(1, 1), back(1, 2), talk(1), back(1, 3), [Z_SPREAD, 1.0, WIDE_L],
  ],
  [ // 2：右の味方（最後に空く）
    [F_GATHER + 0.1, 1.4, { x: 590, y: 1195 }], REWOUND(2),
    [A_SPREAD, 1.0, WIDE_R], [A_PASS + 0.45, 0.8, { x: 730, y: 900 }], back(2, 0),
    [H_SPREAD, 1.2, WIDE_R], [H_PASS + 0.35, 0.6, { x: 710, y: 950 }],
    back(2, 1), back(2, 2), talk(2), back(2, 3), [Z_SPREAD, 1.0, WIDE_R], [Z_PASS + 0.45, 0.8, { x: 700, y: 900 }],
  ],
  [ // 3：正面の相手
    [F_OPP - 0.1, 1.0, { x: 495, y: 1080 }], [F_STEAL + 0.12, 0.55, { x: 725, y: 1080 }, { x: 620, y: 900 }], REWOUND(3),
    [A_SPREAD + 0.2, 1.0, { x: 495, y: 1095 }], back(3, 0),
    [H_SPREAD + 0.4, 1.2, { x: 505, y: 1090 }],
    back(3, 1), [D_STEAL - 0.45, 0.45, { x: 495, y: 1130 }], [D_STEAL + 0.05, 0.5, { x: 615, y: 1105 }], back(3, 2), talk(3), back(3, 3),
    [Z_SPREAD + 0.3, 1.0, { x: 505, y: 1090 }],
  ],
  [ // 4：左の相手（パスの道に入る）
    [F_OPP, 1.0, { x: 400, y: 1095 }], REWOUND(4),
    [A_SPREAD + 0.2, 1.0, { x: 330, y: 1060 }], back(4, 0),
    [H_SPREAD + 0.4, 1.2, { x: 330, y: 930 }], [H_CLOSE, 0.6, LANE_BLOCK],
    back(4, 1), [D_STEAL, 1.2, { x: 385, y: 1240 }], back(4, 2), talk(4), [K_MOVE + 0.1, 0.7, LANE_BLOCK], back(4, 3),
    [Z_SPREAD + 0.3, 0.8, { x: 330, y: 930 }], [Z_LOOK - 0.3, 0.6, LANE_BLOCK],
  ],
  [ // 5：右の相手（中央に残る）
    [F_OPP, 1.0, { x: 592, y: 1098 }], REWOUND(5),
    [A_SPREAD + 0.2, 1.0, { x: 590, y: 900 }], back(5, 0),
    [H_SPREAD + 0.4, 1.2, { x: 610, y: 910 }], [H_SHOT - 0.3, 0.6, { x: 622, y: 948 }],
    back(5, 1), back(5, 2), talk(5), back(5, 3),
    [Z_SPREAD + 0.3, 1.0, { x: 600, y: 910 }],
  ],
];
SEGS.forEach((s) => s.forEach((x, i) => { if (i && x[0] < s[i - 1][0]) throw new Error('動きの順番が前後している'); }));

// ボールの持ち主：[開始, 番号, 移る秒数]。6＝上のゴール、7＝下のゴール
type Hand = [number, number, number];
const HANDS: Hand[] = [
  [0, 0, 0.001], [F_STEAL, 3, 0.1], [REW1, 0, 0.001], [A_PASS, 2, 0.45],
  [SET0 + 0.02, 0, RS], [H_PASS, 2, 0.45], [H_SHOT, 6, 0.42],
  [HOW2 + 0.02, 0, RS], [D_STEAL, 3, 0.12], [D_PASS, 4, 0.4], [D_SHOT, 7, 0.42],
  [WIN0 + 0.02, 0, RS], [Z_PASS, 2, 0.45],
];
const ballAt = (t: number, feet: (i: number) => Pos): Pos => {
  let prev = 0, cur = 0, s0 = -1, d = 0.001;
  for (const [s, o, dd] of HANDS) { if (t < s) break; prev = cur; cur = o; s0 = s; d = dd; }
  const u = s0 < 0 ? 1 : easeIO(lin(t, s0, s0 + d));
  const a = feet(prev), b = feet(cur);
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
};
const holderAt = (t: number) => { let c = 0; for (const [s, o] of HANDS) { if (t < s) break; c = o; } return c; };
const RESETS = [SET0, HOW2, WIN0, TALK0, SUM0];
const inReset = (t: number) => RESETS.some((r) => t >= r && t < r + RS + 0.1) || Math.abs(t - REW1) < 0.1;

const Lane: React.FC<{ a: Pos; b: Pos; color: string; on: number }> = ({ a, b, color, on }) => {
  if (on <= 0.001) return null;
  const l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
  return <line x1={a.x + ux * 44} y1={a.y + uy * 44} x2={b.x - ux * 44} y2={b.y - uy * 44} stroke={color} strokeWidth={30} strokeLinecap="round" opacity={0.36 * on} />;
};
const Ring: React.FC<{ p: Pos; on: number; color?: string; t: number }> = ({ p, on, color = C.emerald, t }) => on <= 0.001 ? null : (
  <circle cx={p.x} cy={p.y} r={62} fill={color} fillOpacity={0.14 + 0.08 * Math.sin(t * 6)} stroke={color} strokeWidth={7} strokeDasharray="14 9" opacity={on} />
);

const Board: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const tm = mClock(t);
  const P = HOME.map((h, i) => posAt(tm, h, SEGS[i]));
  const holder = holderAt(tm);
  const isTalk = t >= TALK0 && t < SUM0;
  const face = (i: number) => {
    const still = TEAM[i] === 'yellow' ? -90 : holder < 3 ? deg(P[i], P[holder]) : 90;
    if (inReset(tm)) return still;
    const m = dirAt(tm, HOME[i], SEGS[i]);
    // ボールを持つ味方は、つなぐ直前に受ける味方の方を向かず、ボールは前に置いたままにする
    return i === 0 || (isTalk && i < 3) ? still : m ?? still;
  };
  const D = P.map((_, i) => face(i));
  const feet = (i: number): Pos => (i === 6 ? TOP_GOAL : i === 7 ? BOTTOM_GOAL : ballOf(P[i], D[i]));
  const ball = ballAt(tm, feet);

  // 失敗
  const failOn = lin(t, REW1 - 0.15, REW1 + 0.02, 1, 0);
  const crowd = win(tm, F_GATHER + 0.9, F_STEAL + 9, 0.3) * failOn * (t < REW1 ? 1 : 0);
  const noPass = win(t, F_NOPASS - 0.05, REW0 + 0.1, 0.15);
  const steal = tm >= F_STEAL && t < REW1 ? Math.min(1, sp(F_STEAL)) * lin(tm, F_STEAL, F_STEAL + 0.1) : 0;
  const rw = win(t, REW0, REW1, 0.1);
  // ねらい
  const aSpread = win(t, A_SPREAD + 0.1, A_LOOK + 0.1, 0.2);
  const aLook = win(t, A_LOOK, A_PASS + 0.35, 0.15);
  const aOpen = win(t, A_LOOK, SET0, 0.15);
  // 配置
  const goalHi = Math.max(win(t, S_GOAL, HOW0 + 0.2), win(t, H_DIR, H_SPREAD), win(t, L_NARROW, SUM0));
  const goalTag = win(t, S_GOAL, HOW0 + 0.1);
  const teamTag = win(t, S_6 + 0.2, HOW0 + 0.1);
  // やり方
  const dirs = win(t, H_DIR, H_SPREAD + 0.2);
  const spots = win(t, H_SPOT, H_OPEN + 0.2);
  const open1 = win(t, H_OPEN, H_CLOSE + 0.35, 0.15);
  const shut1 = win(t, H_CLOSE + 0.35, H_PASS + 0.45, 0.12);
  const open2 = win(t, H_PASS - 0.4, H_SHOT, 0.15);
  const cut = win(t, D_STEAL + 0.05, D_SHOT, 0.15);
  // 声かけ
  const before = win(t, TALK0 + 0.45, K_PICK + 0.1, 0.2);
  const moved = win(t, K_MOVE + 0.5, K_PICK + 0.1, 0.2);
  const pick = win(t, K_PICK + 0.1, LVL0 + 0.1, 0.2);
  const coachOn = win(t, TALK0 + 0.1, LVL0 + 0.15, 0.2);
  // 発展
  const half = GOAL_HALF + (GOAL_HALF_SMALL - GOAL_HALF) * lin(t, L_NARROW + 0.2, L_NARROW + 0.8) * lin(t, SUM0, SUM0 + 0.4, 1, 0);
  const narrow = win(t, L_NARROW + 0.1, SUM0 + 0.1);
  const side = win(t, L_SIDE, SUM0 + 0.1);
  // まとめ
  const zSpread = win(t, Z_SPREAD + 0.3, Z_LOOK, 0.2);
  const zShut = win(t, Z_LOOK + 0.1, Z_PASS + 0.4, 0.15);
  const zOpen = win(t, Z_LOOK + 0.4, END_AT, 0.15);

  const dim = Math.min(1, lin(t, WIN0, WIN0 + 0.3, 1, 0.2) + lin(t, TALK0 - 0.1, TALK0 + 0.2, 0, 0.8));
  const ghost: Pos = { x: 330, y: 930 };
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{
      position: 'absolute', inset: 0,
      filter: rw > 0 ? `saturate(${1 - 0.55 * rw}) hue-rotate(${-28 * rw}deg) brightness(${1 - 0.06 * rw})` : undefined,
      transform: rw > 0 ? `translateX(${Math.sin(t * 95) * 3 * rw}px)` : undefined,
    }}>
      <g opacity={dim}>
        <Court3 goalHalf={half} goalHi={goalHi} />
        {/* 失敗：密集の範囲 */}
        {crowd > 0 && <ellipse cx={495} cy={1145} rx={190} ry={135} fill={C.coral} fillOpacity={0.12} stroke={C.coral} strokeWidth={6} strokeDasharray="16 12" opacity={crowd} />}
        {/* ねらい・受け場所の空き */}
        <Ring p={P[1]} on={Math.max(aSpread, spots, zSpread)} t={t} />
        <Ring p={P[2]} on={Math.max(aOpen, aSpread, spots, open2, zSpread, zOpen, side, pick)} t={t} />
        <Ring p={P[1]} on={side} t={t} />
        {/* パスの道 */}
        <Lane a={P[0]} b={P[2]} color={C.emerald} on={Math.max(aLook, open2, win(t, Z_LOOK + 0.4, Z_PASS + 0.45, 0.15))} />
        <Lane a={P[0]} b={P[1]} color={C.emerald} on={Math.max(open1, before * (1 - moved))} />
        <Lane a={P[0]} b={P[1]} color={C.coral} on={Math.max(shut1, moved, zShut)} />
        <Arrow from={P[0]} to={P[2]} draw={pick} color={C.white} opacity={pick} r0={60} r1={70} width={7} />
        <Trail p0={HOME[2]} segs={SEGS[2]} from={Z_PASS + 0.45} to={Math.min(t, Z_PASS + 1.25)} color={C.yellow} opacity={t > Z_PASS + 0.45 ? 1 : 0} />
        {/* 攻める向き */}
        {dirs > 0 && (
          <g opacity={dirs}>
            <line x1={800} y1={1230} x2={800} y2={920} stroke={C.yellow} strokeWidth={9} strokeDasharray="16 11" strokeLinecap="round" />
            <path d="M 800 884 l -20 38 l 40 0 Z" fill={C.yellow} />
            <line x1={190} y1={900} x2={190} y2={1210} stroke={G_BLUE} strokeWidth={9} strokeDasharray="16 11" strokeLinecap="round" />
            <path d="M 190 1246 l -20 -38 l 40 0 Z" fill={G_BLUE} />
          </g>
        )}
        {/* 声かけ：相手の動く前の位置 */}
        {before > 0 && <circle cx={ghost.x} cy={ghost.y} r={42} fill="none" stroke={G_BLUE} strokeWidth={6} strokeDasharray="10 9" opacity={before} />}
        {moved > 0 && <Arrow from={ghost} to={LANE_BLOCK} draw={moved} color={C.white} opacity={moved} r0={50} r1={64} width={7} />}
        {/* 選手・ボール */}
        {[5, 4, 3, 2, 1, 0].map((i) => <Player key={i} p={P[i]} team={TEAM[i]} dir={D[i]} />)}
        <Ball p={ball} />
        <Stamp ok={false} x={300} y={985} r={42} p={steal} />
        <PlusOne p={{ x: 660, y: COURT3.top + 40 }} team="yellow" u={lin(t, H_GOAL, H_GOAL + 1.1)} />
        <PlusOne p={{ x: 660, y: COURT3.bottom + 30 }} team="blue" u={lin(t, D_GOAL, D_GOAL + 1)} />
        {/* 札 */}
        <Tag p={{ x: 495, y: 1335 }} text="空き 0人" on={crowd * (1 - noPass) * (t < F_NOPASS ? 1 : 0)} color={C.coral} size={32} />
        <Tag p={{ x: 495, y: 1335 }} text="パス先なし" on={noPass} color={C.coral} size={38} />
        <Tag p={{ x: 750, y: 1165 }} text="空いてる" on={aLook} color={C.emerald} size={34} />
        <Tag p={{ x: 495, y: 790 }} text="ミニゴール" on={goalTag} color={C.yellow} size={32} />
        <Tag p={{ x: 495, y: 1335 }} text="ミニゴール" on={goalTag} color={G_BLUE} size={32} />
        <Tag p={{ x: 760, y: 900 }} text="3人" on={teamTag} color={G_BLUE} size={36} />
        <Tag p={{ x: 780, y: 1230 }} text="3人" on={teamTag} color={C.yellow} size={36} />
        <Tag p={{ x: 300, y: 1255 }} text="空いた" on={open1} color={C.emerald} size={34} />
        <Tag p={{ x: 300, y: 1255 }} text="閉じた" on={Math.max(shut1, zShut)} color={C.coral} size={34} />
        <Tag p={{ x: 740, y: 1165 }} text="こっちが空いた" on={Math.max(open2, win(t, Z_LOOK + 0.4, Z_PASS + 0.6, 0.15))} color={C.emerald} size={30} />
        <Tag p={{ x: 740, y: 1165 }} text="奪った" on={cut * (1 - lin(t, D_PASS, D_PASS + 0.2))} color={G_BLUE} size={34} />
        <Tag p={{ x: 330, y: 850 }} text="受ける前" on={before} color={G_BLUE} size={30} />
        <Tag p={{ x: 300, y: 1255 }} text="受けた後" on={moved} color={C.coral} size={30} />
        <Tag p={{ x: 690, y: 1200 }} text="？" on={pick} color={C.white} size={36} />
        <Tag p={{ x: 495, y: 800 }} text="幅をせまく" on={narrow} color={C.yellow} size={32} />
        <Tag p={{ x: 230, y: 1175 }} text="横" on={side} color={C.emerald} size={34} />
        <Tag p={{ x: 760, y: 1165 }} text="横" on={side} color={C.emerald} size={34} />
        <Coach p={{ x: 775, y: 1272 }} opacity={coachOn} />
      </g>
      {/* 逆再生中：走査線と「⏪ 巻き戻し」の札（記号は図形で描く） */}
      {rw > 0 && (
        <g opacity={rw}>
          <clipPath id="g3-clip"><rect x={70} y={680} width={850} height={770} rx={24} /></clipPath>
          <g clipPath="url(#g3-clip)">
            <rect x={70} y={680} width={850} height={770} fill="#3D7BFF" opacity={0.1} />
            {Array.from({ length: 65 }, (_, i) => (
              <rect key={i} x={70} y={680 + ((i * 12 + (t * 240) % 12) % 774)} width={850} height={3} fill={C.white} opacity={0.07} />
            ))}
            <rect x={70} y={680 + ((t * 900) % 770)} width={850} height={18} fill={C.white} opacity={0.12} />
          </g>
          <rect x={70} y={680} width={850} height={770} rx={24} fill="none" stroke={C.white} strokeWidth={6} opacity={0.8} />
          <g transform="translate(100 696)">
            <rect width={262} height={66} rx={33} fill={C.navy} stroke={C.white} strokeWidth={4} />
            <g fill={C.white} opacity={0.6 + 0.4 * Math.abs(Math.sin(t * 9))}>
              <path d="M 52 33 L 76 17 L 76 49 Z" /><path d="M 28 33 L 52 17 L 52 49 Z" />
            </g>
            <text x={92} y={45} fontFamily="NotoSansJP" fontWeight={900} fontSize={34} fill={C.white}>巻き戻し</text>
          </g>
        </g>
      )}
    </svg>
  );
};

// スコア（図の外・上）
const Score: React.FC = () => {
  const { t } = useT();
  const on = win(t, HOW0 + 0.1, WIN0 + 0.15, 0.25);
  if (on <= 0) return null;
  const box = (label: string, at: number, col: string) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, background: C.navy2, borderRadius: 40, padding: '4px 26px', border: `5px solid ${t >= at ? col : C.navy3}`, transform: `scale(${t >= at ? 1 + 0.2 * lin(t, at, at + 0.4, 1, 0) : 1})` }}>
      <div style={{ width: 30, height: 30, borderRadius: 15, background: col }} />
      <Txt size={38}>{label}</Txt>
      <Txt size={48} color={col}>{t >= at ? '1' : '0'}</Txt>
    </div>
  );
  return (
    <Abs y={580} center style={{ opacity: on }}>
      <div style={{ display: 'flex', gap: 26, alignItems: 'center' }}>{box('黄', H_GOAL, C.yellow)}{box('青', D_GOAL, G_BLUE)}</div>
    </Abs>
  );
};

// ---- 見出し ----
const Line: React.FC<{ at: number; y: number; children: React.ReactNode; out?: number; center?: boolean }> = ({ at, y, children, out, center }) => {
  const { t } = useT();
  const sp = useSpring();
  const p = Math.min(1, sp(at, 'thud'));
  const o = out !== undefined ? lin(t, out, out + 0.15, 1, 0) : 1;
  if (t < at - 0.05 || o <= 0) return null;
  return <Abs y={y} center={center} style={{ opacity: p * o, transform: `translateY(${(1 - p) * 24}px)` }}>{children}</Abs>;
};
const Scene: React.FC<{ id: SceneId; chip: string; bg?: string; color?: string; still?: boolean; children?: React.ReactNode }> = ({ id, chip, bg = C.emerald, color, still, children }) => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity(id);
  const s = scene(id);
  if (t < s.start - 0.01 || t > s.end + 0.2) return null;
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 10}>
        <div style={{ transform: `scale(${still ? 1 : sp(s.start + 0.05, 'thud')})`, transformOrigin: 'left center' }}>
          <Chip bg={bg} color={color} size={48}>{chip}</Chip>
        </div>
      </Abs>
      {children}
    </AbsoluteFill>
  );
};
const H1 = SAFE.top + 100;
const Y: React.FC<{ c?: string; children: React.ReactNode }> = ({ c = C.yellow, children }) => <span style={{ color: c }}>{children}</span>;

const Fail: React.FC = () => {
  const { t } = useT();
  const op = lin(t, REW1 - 0.1, REW1 + 0.1, 1, 0);
  if (op <= 0) return null;
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 10}><Chip bg={C.coral} color={C.white} size={48}>試合でよくある失敗</Chip></Abs>
      <Abs y={H1 + 4}><Txt size={104} stroke={10}>3対3</Txt></Abs>
      <Line at={0.2} y={H1 + 128}><Txt size={82} color={C.yellow} stroke={11}>どこに出せる？</Txt></Line>
    </AbsoluteFill>
  );
};
const RULES = ['外に出たら相手ボールでドリブルイン', '失点した側は中央から再開'];
const Rules: React.FC = () => {
  const { t } = useT();
  const on = win(t, WIN0 + 0.4, TALK0 + 0.1, 0.25);
  if (on <= 0) return null;
  return (
    <Abs y={900} center style={{ opacity: on }}>
      <div style={{ background: 'rgba(28,37,65,0.95)', border: `4px solid ${C.navy3}`, borderRadius: 28, padding: '28px 34px' }}>
        <Txt size={38} color={C.emerald}>再開のしかた</Txt>
        {RULES.map((r) => <Txt key={r} size={42} weight={800} style={{ lineHeight: 1.7 }}>・{r}</Txt>)}
      </div>
    </Abs>
  );
};

const EndCard: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = lin(t, END_AT, END_AT + 0.15);
  if (op <= 0) return null;
  return (
    <AbsoluteFill style={{ background: C.navy, opacity: op }}>
      <Abs y={560} center>
        <div style={{ transform: `scale(${sp(END_AT, 'thud')})` }}><Chip bg={C.emerald} size={64}>判定図解 #13</Chip></div>
      </Abs>
      <Abs y={800} center>
        <Txt size={56} color={C.mute} weight={800}>次の判定</Txt>
        <div style={{ height: 24 }} />
        <Txt size={84} color={C.yellow} stroke={10} style={{ textAlign: 'center' }}>{'コーナーキック、\nボールは\nどこに置く？'}</Txt>
      </Abs>
      <Abs y={1290} center><Txt size={38} weight={700}>サッカー指導者ラボ</Txt></Abs>
    </AbsoluteFill>
  );
};

export const ThreeV3: React.FC = () => {
  ensureFont();
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <Board />
      <Score />
      <Fail />
      <Scene id="aim" chip="この練習のねらい">
        <Line at={AIM0 + 0.15} y={H1}><Txt size={88} stroke={10}>離れる<Y c={C.mute}> → </Y><Y>つなぐ</Y></Txt></Line>
      </Scene>
      <Scene id="setup" chip="① 配置">
        <Line at={S_6 - 0.05} y={H1}><Txt size={84} stroke={10}>6人なら<Y>3対3</Y></Txt></Line>
        <Line at={S_6 + 0.2} y={H1 + 108}><Txt size={44} stroke={7}>4人なら2対2／コート四隅にマーカー</Txt></Line>
        <Line at={S_6 + 0.4} y={H1 + 172}><Txt size={34} weight={700} color={C.mute}>{'準備：ボール・ビブス・マーカー・ミニゴール\nゴールがなければマーカーで代用'}</Txt></Line>
      </Scene>
      <Scene id="how" chip="② やり方">
        <Line at={HOW0 + 0.15} y={H1} out={H_SPREAD - 0.15}><Txt size={88} stroke={10}>攻める向きは<Y>逆</Y></Txt></Line>
        <Line at={H_SPREAD} y={H1} out={H_OPEN - 0.1}><Txt size={88} stroke={10}>まず<Y>左右へ</Y></Txt></Line>
        <Line at={H_OPEN + 0.05} y={H1}><Txt size={88} stroke={10}>閉じたら<Y>逆を見る</Y></Txt></Line>
      </Scene>
      <Scene id="how2" chip="② やり方" still>
        <Line at={HOW2 + 0.1} y={H1}><Txt size={88} stroke={10}>奪ったら<Y c={G_BLUE}>攻守交代</Y></Txt></Line>
      </Scene>
      <Scene id="win" chip="勝ち負け" bg={C.yellow}>
        <Line at={cue('2分で', -0.05)} y={H1}><Txt size={72} stroke={9}><Y>2分</Y>で点が多い方が<Y>勝ち</Y></Txt></Line>
        <Line at={cue('同点なら', -0.05)} y={H1 + 116}><Txt size={64} stroke={8}>同点なら<Y>次の1点で決着</Y></Txt></Line>
      </Scene>
      <Rules />
      <Scene id="talk" chip="③ 声かけ">
        <Line at={cue('「受ける前', -0.05)} y={H1} out={cue('次に', -0.1)}>
          <Txt size={80} stroke={10}>「受ける前と後で、</Txt>
          <Txt size={80} stroke={10} color={C.yellow}>相手はどう動いた？」</Txt>
        </Line>
        <Line at={cue('次に', 0.05)} y={H1}>
          <Txt size={80} stroke={10}>「それを見て、</Txt>
          <Txt size={80} stroke={10} color={C.yellow}>何を選んだ？」</Txt>
        </Line>
      </Scene>
      <Scene id="level" chip="④ 発展">
        <Line at={L_NARROW} y={H1}><Txt size={92} stroke={10}>ゴールの幅を<Y>せまく</Y></Txt></Line>
      </Scene>
      <Scene id="summary" chip="まとめ">
        {([['1', '離れて受け場所を作る', Z_SPREAD], ['2', '出す前に見直す', Z_LOOK], ['3', '空いた別の味方へ', Z_PASS]] as const).map(([n, s, at], i) => (
          <Line key={n} at={at} y={H1 - 6 + i * 102}><Txt size={72} stroke={9}><Y c={C.emerald}>{n} </Y><Y c={i === 2 ? C.yellow : C.white}>{s}</Y></Txt></Line>
        ))}
      </Scene>
      <Subtitles subs={subs} marks={MARKS} />
      <EndCard />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};
