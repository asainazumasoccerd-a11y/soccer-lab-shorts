import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Stamp, Txt } from './parts';
import { Marks, Subtitles, Sub } from './Subtitle';
import { Area, Arrow, Coach, Player, PlusOne, Pos, Tag } from './mirrorPitch';
import {
  Ball, COUNTER_Y, GATE_C, GATE_HALF, GATE_L, GATE_R, GATE_Y, Gate, HOME_A, HOME_D, Seg, Trail, crossTime, dirAt, posAt,
} from './sidegatePitch';
import timing from './timing/08-sidegate.json';

// 8本目「1対1サイドゲート突破：逆を取る声かけ」（台本A8：scripts/2026-11-29_u7-02-gates.md）
// 平面図：攻撃（黄）は上へ。正面に左右2つの攻撃用の門（エメラルド）、スタート側の中央に守備のカウンター用の門（コーラル）
type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];
const LBLUE = '#7FA8FF';

const MARKS: Marks = [
  [/空いた左|空いた/g, C.emerald],
  [/カウンター用の門/g, C.coral],
  [/相手を見たか|相手を見て/g, C.yellow],
  [/まっすぐ進んで/g, C.coral],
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
  const first = id === T.sceneOrder[0];
  const last = id === T.sceneOrder[T.sceneOrder.length - 1];
  return Math.min(first ? 1 : lin(t, s.start, s.start + 0.25), last ? 1 : lin(t, s.end, s.end + 0.25, 1, 0));
};
const Abs: React.FC<{ x?: number; y: number; w?: number; center?: boolean; children: React.ReactNode; style?: React.CSSProperties }> = ({ x = SAFE.left, y, w = SAFE.right - SAFE.left, center, children, style }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: w, display: 'flex', flexDirection: 'column', alignItems: center ? 'center' : 'flex-start', ...style }}>{children}</div>
);
const win = (t: number, a: number, b: number, fade = 0.25) => (t >= a - 0.01 && t < b + fade ? lin(t, a, a + fade) * lin(t, b, b + fade, 1, 0) : 0);

// ---- 主要な時刻（字幕＝音声の時計） ----
const SET0 = scene('setup').start;
const HOW0 = scene('how').start;
const HOW2 = scene('how2').start;
const WIN0 = scene('win').start;
const TALK0 = scene('talk').start;
const LVL0 = scene('level').start;
const END = T.sentences[T.sentences.length - 1].end;
const RESET = 0.5;

// 冒頭の説明（試合でよくある失敗 → 本当は → この練習のねらい）。試合の平面図（MatchBoard）で見せる
const WHY0 = scene('why').start;
const M_FWD = cue('前に運ぶとき');
const M_RUSH = cue('正面の相手に突っ込み');
const M_STEAL = cue('取られ、', 0.05);
const M_BACK = cue('攻め返される');
const M_REAL = cue('横にスペースがあり');
const M_THERE = cue('そこへ運べば');
const M_THROUGH = cue('抜けられた場面です');
const PURP = cue('この練習のねらいは');
const SEE = cue('相手を見て、');
const M_ALT = cue('空いた逆へ運ぶ', -0.1);
// 配置
const G_LR = [cue('攻撃側の正面に', 1.15), cue('攻撃側の正面に', 1.45)];
const START_TAG = cue('スタート側の中央に');
const G_CTR = cue('守備のカウンター用の門', 0.35);
// 攻撃の1点：守備が右に寄る → 空いた左の門へ
const D_RIGHT = cue('守備が右に寄ったら', 0.1);
const OPEN_L = cue('空いた左へ');
const A_CUT = OPEN_L + 0.08;
// 守備の1点：進路を読んで奪う → 逆方向へ運び、カウンター用の門
const READ = cue('攻撃の進路を読んで');
const STEAL2 = READ + 1.1;
const CONT = cue('奪ったらプレーを続け');
const D_RUN = cue('逆方向へ運び', 0.05);
// 声かけ
const ASK1 = cue('「相手が寄ったとき');
const ASK1B = cue('どっちが空いた');
const LOOK = cue('返答のあと');
const LOOK2 = cue('方向転換の前に');
const STOLE = cue('守備で奪った子には');
const ASK2 = cue('「奪ったあと');
const ASK2B = cue('どこが空いた');
// 発展
const L_RUN = cue('門が安定して', 0.15);
const NARROW = cue('攻撃用の門の幅を');

const D_PUSHED: Pos = { x: 645, y: 1000 };
const A_SEGS: Seg[] = [
  // 攻撃の1点：空いた左へ
  [A_CUT, 1.3, { x: 268, y: 865 }, { x: 330, y: 1180 }],
  [A_CUT + 1.3, 0.5, { x: 250, y: 695 }],
  [HOW2 + 0.02, RESET, HOME_A],
  // 守備の1点：右へ向かって奪われる → 追いかける
  [READ + 0.05, 1.0, { x: 585, y: 1085 }],
  [CONT + 1.0, 3.0, { x: 545, y: 1235 }, { x: 545, y: 1140 }],
  [TALK0 + 0.02, RESET, HOME_A],
  // 声かけ（奪われた場面）
  [STOLE, 0.6, { x: 545, y: 1120 }],
  [LVL0 + 0.02, RESET, HOME_A],
  // 発展：門を通る
  [L_RUN, 1.2, { x: 268, y: 865 }, { x: 330, y: 1180 }],
  [L_RUN + 1.2, 0.45, { x: 250, y: 695 }],
];
const D_SEGS: Seg[] = [
  [D_RIGHT, 0.6, D_PUSHED],
  [A_CUT + 0.3, 1.1, { x: 470, y: 930 }],
  [HOW2 + 0.02, RESET, HOME_D],
  [READ + 0.2, 0.85, { x: 628, y: 990 }],
  [D_RUN, 2.3, { x: 495, y: 1388 }, { x: 800, y: 1200 }],
  [TALK0 + 0.02, RESET, D_PUSHED],
  [STOLE, 0.6, { x: 640, y: 1000 }],
  [LVL0 + 0.02, RESET, HOME_D],
  [L_RUN + 0.3, 0.9, { x: 440, y: 930 }],
];
const aAt = (t: number) => posAt(t, HOME_A, A_SEGS);
const dAt = (t: number) => posAt(t, HOME_D, D_SEGS);
// 門の通過（得点）
const GOAL1 = crossTime(HOME_A, A_SEGS, GATE_Y, A_CUT, A_CUT + 2);
const GOAL2 = crossTime(HOME_D, D_SEGS, COUNTER_Y, D_RUN, D_RUN + 2.4);
const GOAL3 = crossTime(HOME_A, A_SEGS, GATE_Y, L_RUN, L_RUN + 2);

// ボールの持ち主：0=攻撃 1=守備（切り替えは0.15秒）
const OWN: [number, number][] = [[STEAL2, 1], [TALK0 + 0.02, 0], [STOLE + 0.1, 1], [LVL0 + 0.02, 0]];
const ownerU = (t: number) => {
  let u = 0;
  let prev = 0;
  for (const [s, o] of OWN) { if (t < s) break; u = prev + (o - prev) * lin(t, s, s + 0.15); prev = o; }
  return u;
};
// 選手の向き：移動中は進行方向（戻る動きを除く）、止まっているときは相手の方
const RESETS = [ HOW2 + 0.02, TALK0 + 0.02, LVL0 + 0.02];
const inReset = (t: number) => RESETS.some((r) => t >= r && t < r + RESET + 0.05);
const facing = (t: number, me: Pos, other: Pos, p0: Pos, segs: Seg[]) => {
  const d = inReset(t) ? null : dirAt(t, p0, segs);
  return d ?? (Math.atan2(other.y - me.y, other.x - me.x) * 180) / Math.PI;
};
const ballOf = (p: Pos, dir: number): Pos => ({ x: p.x + Math.cos((dir * Math.PI) / 180) * 50, y: p.y + Math.sin((dir * Math.PI) / 180) * 50 });

// ---------------- 盤面（全シーン共通） ----------------
const Board: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const a = aAt(t), d = dAt(t);
  const aDir = facing(t, a, d, HOME_A, A_SEGS);
  const dDir = facing(t, d, a, HOME_D, D_SEGS);
  const u = ownerU(t);
  const ba = ballOf(a, aDir), bd = ballOf(d, dDir);
  const ball = { x: ba.x + (bd.x - ba.x) * u, y: ba.y + (bd.y - ba.y) * u };

  // 門の出現（フックでは出さない）と、発展での幅
  const gL = Math.min(1, sp(G_LR[0])), gR = Math.min(1, sp(G_LR[1])), gC = Math.min(1, sp(G_CTR));
  const half = GATE_HALF - 26 * lin(t, NARROW + 0.1, NARROW + 0.7);
  // 門の強調
  const hiL = Math.max(win(t, OPEN_L, HOW2), win(t, ASK1B, LOOK, 0.3) * 0.8, win(t, GOAL3, END + 2));
  const hiC = Math.max(win(t, GOAL2 - 0.1, WIN0), win(t, ASK2B - 0.2, LVL0, 0.3));
  const hiSetup = win(t, G_LR[0], START_TAG) * 0.6;
  const hiCtrSetup = win(t, G_CTR, HOW0) * 0.6;

  // 配置の札
  const tagGates = win(t, G_LR[1], HOW0);
  const tagStart = win(t, START_TAG, HOW0);
  const tagCtr = win(t, G_CTR, HOW0);
  // 攻撃の1点
  const tagRight = win(t, D_RIGHT + 0.5, HOW2);
  const tagOpen = win(t, OPEN_L, GOAL1 + 0.6);
  // 守備の1点
  const tagRead = win(t, STEAL2 - 0.1, D_RUN);
  const readArrow = win(t, READ + 0.15, STEAL2);
  const tagChase = win(t, CONT + 1.4, WIN0);
  // 声かけ
  const qOn = win(t, ASK1, LOOK);
  const gaze = win(t, LOOK, STOLE);
  const tagLook = win(t, LOOK2, STOLE);
  const ctrArrow = win(t, ASK2B - 0.2, LVL0);
  const coachOn = t >= TALK0 - 0.1 && t < LVL0 + 0.25 ? Math.min(1, sp(TALK0 + 0.05)) * lin(t, LVL0, LVL0 + 0.25, 1, 0) : 0;
  // 発展
  const narrowOn = win(t, NARROW, END + 3);

  // 勝ち負けの場面・終わりは図を暗く
  const dim = Math.min(lin(t, WIN0, WIN0 + 0.3, 1, 0.3) + lin(t, TALK0 - 0.1, TALK0 + 0.2, 0, 0.7), lin(t, END + 0.05, END + 0.4, 1, 0.35));
  const enter = lin(t, SET0 - 0.15, SET0 + 0.35); // 冒頭（フック・説明）は試合の図を出し、配置から練習の図に切り替える

  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
      <g opacity={enter * dim}>
        <Area />
        {/* 門 */}
        <Gate x={GATE_L} y={GATE_Y} half={half} color={C.emerald} on={gL} hi={Math.max(hiL, hiSetup)} />
        <Gate x={GATE_R} y={GATE_Y} half={half} color={C.emerald} on={gR} hi={hiSetup} />
        <Gate x={GATE_C} y={COUNTER_Y} color={C.coral} on={gC} hi={Math.max(hiC, hiCtrSetup)} />
        {/* 軌跡 */}
        <Trail p0={HOME_A} segs={A_SEGS} from={A_CUT} to={Math.min(t, A_CUT + 1.8)} color={C.yellow} opacity={win(t, A_CUT, HOW2)} />
        <Trail p0={HOME_D} segs={D_SEGS} from={D_RUN} to={Math.min(t, D_RUN + 2.3)} color={LBLUE} opacity={win(t, D_RUN, WIN0)} />
        <Trail p0={HOME_A} segs={A_SEGS} from={L_RUN} to={Math.min(t, L_RUN + 1.65)} color={C.yellow} opacity={win(t, L_RUN, END + 3)} />
        {/* 守備が読む矢印 */}
        <Arrow from={HOME_D} to={{ x: 628, y: 990 }} draw={readArrow} color={LBLUE} opacity={readArrow} r0={40} r1={0} width={7} />
        {/* 声かけ：見る（攻撃 → 守備）、奪ったあと空いた門（守備 → カウンター用の門） */}
        <Arrow from={a} to={d} draw={gaze} color={C.yellow} opacity={gaze} r0={50} r1={50} width={7} />
        <Arrow from={d} to={{ x: GATE_C, y: COUNTER_Y }} draw={lin(t, ASK2B - 0.2, ASK2B + 0.3)} color={LBLUE} opacity={ctrArrow} r0={50} r1={40} width={8} />
        {/* 選手・ボール */}
        <Player p={d} team="blue" dir={dDir} opacity={Math.min(1, sp(0.1))} />
        <Player p={a} team="yellow" dir={aDir} opacity={Math.min(1, sp(0.15))} dirHi={gaze} />
        <Ball p={ball} opacity={Math.min(1, sp(0.2))} />
        {/* 判定・得点 */}
        <PlusOne p={{ x: GATE_L + 140, y: GATE_Y - 10 }} team="yellow" u={lin(t, GOAL1, GOAL1 + 1.3)} />
        <PlusOne p={{ x: GATE_C + 160, y: COUNTER_Y - 30 }} team="blue" u={lin(t, GOAL2, GOAL2 + 1.3)} />
        {/* 札 */}
        <Tag p={{ x: GATE_L, y: GATE_Y + 64 }} text="攻撃の門" on={tagGates} color={C.emerald} size={30} />
        <Tag p={{ x: GATE_R, y: GATE_Y + 64 }} text="攻撃の門" on={tagGates} color={C.emerald} size={30} />
        <Tag p={{ x: 225, y: 1220 }} text="スタート" on={tagStart} color={C.white} size={30} />
        <Tag p={{ x: 760, y: COUNTER_Y }} text="カウンターの門" on={tagCtr} color={C.coral} size={30} />
        <Tag p={{ x: D_PUSHED.x + 10, y: D_PUSHED.y + 78 }} text="右に寄った" on={tagRight * (1 - win(t, A_CUT + 0.3, HOW2))} color={LBLUE} size={30} />
        <Tag p={{ x: GATE_L, y: GATE_Y + 64 }} text="空いた" on={tagOpen} color={C.emerald} size={32} />
        <Tag p={{ x: 740, y: 935 }} text="読んで奪う" on={tagRead} color={LBLUE} size={30} />
        <Tag p={{ x: 330, y: 1240 }} text="追いかけてOK" on={tagChase} color={C.yellow} size={30} />
        <Tag p={{ x: GATE_L, y: GATE_Y + 64 }} text="？" on={qOn} color={C.white} size={36} />
        <Tag p={{ x: GATE_R, y: GATE_Y + 64 }} text="？" on={qOn} color={C.white} size={36} />
        <Tag p={{ x: 300, y: 1130 }} text="方向転換の前に見る" on={tagLook} color={C.yellow} size={30} />
        <Tag p={{ x: GATE_C - 230, y: COUNTER_Y }} text="空いた？" on={ctrArrow} color={C.coral} size={30} />
        {narrowOn > 0 && [GATE_L, GATE_R].map((x) => (
          <g key={x} opacity={narrowOn}>
            {[-1, 1].map((k) => (
              <path key={k} d={`M ${x + k * (half + 58)} ${GATE_Y} l ${-k * 22} -14 l 0 28 Z`} fill={C.yellow} />
            ))}
          </g>
        ))}
        <Tag p={{ x: GATE_R, y: GATE_Y + 64 }} text="幅を少し狭く" on={narrowOn} color={C.yellow} size={30} />
        <Coach p={{ x: 830, y: 1250 }} opacity={coachOn} />
      </g>
    </svg>
  );
};

// ---------------- 冒頭：試合の平面図（相手ゴールが上、攻める方向は上） ----------------
// 黄＝味方（ボールを持つのは Y1）、青＝相手。正面の相手 B1 にそのまま突っ込んで奪われ、攻め返される
// → 失敗の動きを逆再生（巻き戻し）して運ぶ前の位置に戻し、横（左）のスペースへ運べば抜けられた、を見せる
const M_Y1: Pos = { x: 495, y: 1290 };
const M_B1: Pos = { x: 505, y: 1040 };
const M_SPACE = { x: 205, y: 900, w: 215, h: 250 }; // 左の空いたスペース
// 巻き戻し：効果音（synth.mjs が置いた rewind）と同じ区間。この間は時計を逆に進める
const REW0 = T.sfx[0].start;
const REW1 = T.sfx[0].end;
const REW_TO = M_FWD - 0.1; // 運ぶ前まで戻す
const easeIO = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
// 盤面の時計：巻き戻し中は REW0 → REW_TO へ逆に進む。REW1 以降は通常の時計（選手は REW1 で元の位置に置き直す）
const mClock = (t: number) => (t < REW0 ? t : t < REW1 ? REW0 - (REW0 - REW_TO) * easeIO((t - REW0) / (REW1 - REW0)) : t);
const M_RW = REW1;
const Y1_RUN: Pos = { x: 310, y: 870 };
const Y1_SEGS: Seg[] = [
  [M_FWD, 1.1, { x: 495, y: 1190 }],
  [M_RUSH, 1.1, { x: 495, y: 1140 }],
  [M_BACK + 0.1, 0.9, { x: 455, y: 1185 }],
  [M_RW, 0.001, M_Y1],
  [M_REAL, 0.9, { x: 495, y: 1180 }],
  // ねらい：空いた逆へ運ぶ
  [M_ALT, 1.3, Y1_RUN, { x: 300, y: 1140 }],
];
const B1_SEGS: Seg[] = [
  [M_RUSH + 0.3, 0.9, { x: 505, y: 1050 }],
  [M_BACK - 0.1, 0.85, { x: 625, y: 1320 }, { x: 700, y: 1110 }],
  [M_RW, 0.001, M_B1],
  [M_REAL + 0.1, 0.8, { x: 560, y: 1010 }], // やり直しの場面では、相手はやや右（中央寄り）に立っている
];
// その他の選手（動きは攻め返しのときだけ）
const M_OTHERS: { team: 'yellow' | 'blue'; p0: Pos; segs: Seg[]; gk?: boolean }[] = [
  { team: 'yellow', p0: { x: 290, y: 1335 }, segs: [] },
  { team: 'yellow', p0: { x: 800, y: 1110 }, segs: [[M_BACK + 0.2, 1.0, { x: 840, y: 1170 }], [M_RW, 0.001, { x: 800, y: 1110 }]] },
  { team: 'yellow', p0: { x: 640, y: 880 }, segs: [] },
  { team: 'blue', p0: { x: 720, y: 975 }, segs: [[M_BACK, 0.85, { x: 720, y: 1250 }], [M_RW, 0.001, { x: 720, y: 975 }]] },
  { team: 'blue', p0: { x: 610, y: 790 }, segs: [] },
  { team: 'blue', p0: { x: 395, y: 775 }, segs: [] },
  { team: 'blue', p0: { x: 495, y: 712 }, segs: [], gk: true },
];
const M_OWN: [number, number][] = [[M_STEAL, 1], [M_RW, 0]];
const mOwnerU = (t: number) => {
  let u = 0, prev = 0;
  for (const [s0, o] of M_OWN) { if (t < s0) break; u = prev + (o - prev) * lin(t, s0, s0 + 0.15); prev = o; }
  return u;
};
const mFacing = (t: number, me: Pos, p0: Pos, segs: Seg[], still: number) => {
  const d = Math.abs(t - M_RW) < 0.1 ? null : dirAt(t, p0, segs);
  return d ?? still;
};

const PitchLines: React.FC = () => {
  const st = { stroke: 'rgba(255,255,255,0.42)', strokeWidth: 4, fill: 'none' } as const;
  return (
    <g>
      <rect x={70} y={660} width={850} height={740} rx={24} fill={C.pitch} />
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={70} y={678 + i * 74} width={850} height={37} fill={C.pitch2} />
      ))}
      <line x1={95} y1={690} x2={895} y2={690} {...st} />
      <line x1={95} y1={690} x2={95} y2={1400} {...st} />
      <line x1={895} y1={690} x2={895} y2={1400} {...st} />
      <rect x={270} y={690} width={450} height={150} {...st} />
      <rect x={385} y={690} width={220} height={52} {...st} />
      <path d="M 435 840 A 80 80 0 0 0 555 840" {...st} />
      <rect x={440} y={668} width={110} height={22} fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.6)" strokeWidth={4} />
      <line x1={95} y1={1385} x2={895} y2={1385} {...st} />
      <path d="M 385 1385 A 110 110 0 0 1 605 1385" {...st} />
    </g>
  );
};

const MatchBoard: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const tm = mClock(t); // 盤面の時計（巻き戻し中は逆に進む）
  const y1 = posAt(tm, M_Y1, Y1_SEGS), b1 = posAt(tm, M_B1, B1_SEGS);
  const y1Dir = mFacing(tm, y1, M_Y1, Y1_SEGS, -90);
  const b1Dir = mFacing(tm, b1, M_B1, B1_SEGS, 90);
  const u = mOwnerU(tm);
  const by = ballOf(y1, y1Dir), bb = ballOf(b1, b1Dir);
  const ball = { x: by.x + (bb.x - by.x) * u, y: by.y + (bb.y - by.y) * u };

  // 失敗の場面
  const dirTag = win(t, M_FWD, M_RUSH, 0.3);
  const gone = lin(t, REW1 - 0.12, REW1 + 0.05, 1, 0); // 失敗の跡は巻き戻しの終わりに消す
  const rushTrail = t >= M_FWD ? gone : 0;
  // 正面の相手の輪と札は、ぶつかる前（味方が近づく前）に消す
  const frontRing = win(t, M_RUSH, M_RUSH + 0.85, 0.2);
  const steal = tm >= M_STEAL && t < REW1 ? Math.min(1, sp(M_STEAL)) * lin(tm, M_STEAL, M_STEAL + 0.1) : 0;
  const back = win(t, M_BACK, REW0, 0.15);
  const backTrail = tm >= M_BACK - 0.1 ? gone : 0;
  // 巻き戻しの表示
  const rw = win(t, REW0, REW1 - 0.1, 0.12);
  // 本当は：横のスペース
  const space = win(t, M_REAL, SET0, 0.3);
  const spacePulse = 0.75 + 0.25 * Math.sin((t - M_REAL) * 5);
  const there = win(t, M_THERE, SET0, 0.2);
  const throughTag = win(t, M_THROUGH, SET0, 0.25);
  // ねらい
  const gazeM = win(t, SEE, M_ALT, 0.2);
  const altTag = win(t, M_ALT, SET0, 0.25);

  const on = lin(t, SET0 - 0.15, SET0 + 0.35, 1, 0) * lin(t, 0, 0.3);
  if (on <= 0.001) return null;
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{
      position: 'absolute', inset: 0,
      filter: rw > 0 ? `saturate(${1 - 0.55 * rw}) hue-rotate(${-28 * rw}deg) brightness(${1 - 0.06 * rw})` : undefined,
      transform: rw > 0 ? `translateX(${Math.sin(t * 95) * 3 * rw}px)` : undefined,
    }}>
      <g opacity={on}>
        <PitchLines />
        {/* 攻める方向 */}
        <g opacity={0.55 + 0.45 * dirTag}>
          <line x1={140} y1={1235} x2={140} y2={1120} stroke={C.white} strokeWidth={7} strokeLinecap="round" />
          <path d="M 140 1096 L 124 1126 L 156 1126 Z" fill={C.white} />
          <text x={140} y={1272} textAnchor="middle" fontFamily="NotoSansJP" fontWeight={900} fontSize={26} fill={C.white}>攻める方向</text>
        </g>
        {/* 横のスペース */}
        {space > 0 && (
          <rect x={M_SPACE.x} y={M_SPACE.y} width={M_SPACE.w} height={M_SPACE.h} rx={36}
            fill={C.emerald} fillOpacity={0.22 * spacePulse * space} stroke={C.emerald} strokeWidth={6} strokeDasharray="16 10" opacity={space} />
        )}
        {/* 突っ込んだ軌跡 */}
        <Trail p0={M_Y1} segs={Y1_SEGS} from={M_FWD} to={Math.min(tm, M_RUSH + 1.1)} color={C.coral} opacity={rushTrail} />
        {/* 攻め返し */}
        <Trail p0={M_B1} segs={B1_SEGS} from={M_BACK - 0.1} to={Math.min(tm, M_BACK + 0.75)} color={C.coral} opacity={backTrail} />
        {/* そこへ運べば：空いた側への曲線 */}
        {there > 0 && (
          <g opacity={there}>
            <path d="M 470 1165 Q 300 1140 310 880" fill="none" stroke={C.yellow} strokeWidth={10} strokeLinecap="round"
              pathLength={1} style={{ strokeDasharray: `${lin(t, M_THERE, M_THERE + 0.6)} 1` }} />
            <path d="M 310 852 L 291 892 L 330 892 Z" fill={C.yellow} opacity={lin(t, M_THERE + 0.5, M_THERE + 0.6)} />
          </g>
        )}
        <Arrow from={y1} to={b1} draw={gazeM} color={C.yellow} opacity={gazeM} r0={50} r1={50} width={7} />
        {/* 選手 */}
        {M_OTHERS.map((o, i) => {
          const p = posAt(tm, o.p0, o.segs);
          const d = (Math.abs(tm - M_RW) < 0.1 ? null : dirAt(tm, o.p0, o.segs)) ?? (o.team === 'yellow' ? -90 : 90);
          return (
            <g key={i}>
              <Player p={p} team={o.team} dir={d} r={30} opacity={0.9} />
              {o.gk && <text x={p.x} y={p.y + 9} textAnchor="middle" fontFamily="NotoSansJP" fontWeight={900} fontSize={24} fill={C.navy}>GK</text>}
            </g>
          );
        })}
        {frontRing > 0 && <circle cx={b1.x} cy={b1.y} r={52} fill="none" stroke={C.coral} strokeWidth={6} opacity={frontRing} />}
        <Player p={b1} team="blue" dir={b1Dir} />
        <Player p={y1} team="yellow" dir={y1Dir} dirHi={gazeM} />
        <Ball p={ball} />
        <Stamp ok={false} x={395} y={1095} r={42} p={steal} />
        {/* 札 */}
        <Tag p={{ x: 640, y: 1290 }} text="前へ運ぶ" on={dirTag} color={C.white} size={30} />
        <Tag p={{ x: M_B1.x - 175, y: M_B1.y }} text="正面の相手" on={frontRing} color={C.coral} size={30} />
        <Tag p={{ x: 800, y: 1352 }} text="攻め返される" on={back} color={C.coral} size={30} />
        <Tag p={{ x: M_SPACE.x + M_SPACE.w / 2, y: M_SPACE.y + M_SPACE.h / 2 + 30 }} text="スペース" on={space * (1 - throughTag)} color={C.emerald} size={32} />
        <Tag p={{ x: 200, y: 815 }} text="抜けられた" on={throughTag} color={C.emerald} size={32} />
        <Tag p={{ x: 250, y: 1065 }} text="逆" on={altTag} color={C.yellow} size={42} />
      </g>
      {/* 巻き戻し中：走査線と「⏪ 巻き戻し」の札（記号は図形で描く） */}
      {rw > 0 && (
        <g opacity={rw * on}>
          <clipPath id="mb-clip"><rect x={70} y={660} width={850} height={740} rx={24} /></clipPath>
          <g clipPath="url(#mb-clip)">
            <rect x={70} y={660} width={850} height={740} fill="#3D7BFF" opacity={0.1} />
            {Array.from({ length: 62 }, (_, i) => (
              <rect key={i} x={70} y={660 + ((i * 12 + (t * 240) % 12) % 744)} width={850} height={3} fill={C.white} opacity={0.07} />
            ))}
            <rect x={70} y={660 + ((t * 900) % 740)} width={850} height={18} fill={C.white} opacity={0.12} />
          </g>
          <rect x={70} y={660} width={850} height={740} rx={24} fill="none" stroke={C.white} strokeWidth={6} opacity={0.8} />
          <g transform="translate(110 696)">
            <rect width={262} height={66} rx={33} fill={C.navy} stroke={C.white} strokeWidth={4} />
            <g fill={C.white} opacity={0.6 + 0.4 * Math.abs(Math.sin(t * 9))}>
              <path d="M 52 33 L 76 17 L 76 49 Z" />
              <path d="M 28 33 L 52 17 L 52 49 Z" />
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
  const on = win(t, HOW0 + 0.1, WIN0 - 0.05, 0.3);
  if (on <= 0) return null;
  const yv = t >= GOAL1 ? 1 : 0;
  const bv = t >= GOAL2 ? 1 : 0;
  const yp = t >= GOAL1 ? 1 + 0.25 * lin(t, GOAL1, GOAL1 + 0.4, 1, 0) : 1;
  const bp = t >= GOAL2 ? 1 + 0.25 * lin(t, GOAL2, GOAL2 + 0.4, 1, 0) : 1;
  const box = (label: string, n: number, col: string, pop: number, hi: boolean) => (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 16, background: C.navy2, borderRadius: 40, padding: '6px 26px',
      border: `5px solid ${hi ? col : C.navy3}`, transform: `scale(${pop})`,
    }}>
      <div style={{ width: 34, height: 34, borderRadius: 17, background: col, border: `4px solid ${C.navy}` }} />
      <Txt size={40} color={C.white}>{label}</Txt>
      <Txt size={52} color={col}>{String(n)}</Txt>
    </div>
  );
  return (
    <Abs y={566} center style={{ opacity: on }}>
      <div style={{ display: 'flex', gap: 26, alignItems: 'center' }}>
        {box('攻撃', yv, C.yellow, yp, t < HOW2)}
        <Txt size={44} color={C.mute}>：</Txt>
        {box('守備', bv, LBLUE, bp, t >= HOW2)}
      </div>
    </Abs>
  );
};

const Head: React.FC<{ chip: string; chipAt: number; chipBg?: string; children?: React.ReactNode }> = ({ chip, chipAt, chipBg = C.emerald, children }) => {
  const sp = useSpring();
  const c = sp(chipAt, 'thud');
  return (
    <>
      <Abs y={SAFE.top + 10}>
        <div style={{ transform: `scale(${c})`, transformOrigin: 'left center' }}>
          <Chip bg={chipBg} size={44}>{chip}</Chip>
        </div>
      </Abs>
      {children}
    </>
  );
};
const Line: React.FC<{ at: number; y: number; children: React.ReactNode; out?: number }> = ({ at, y, children, out }) => {
  const { t } = useT();
  const sp = useSpring();
  const p = sp(at, 'thud');
  const o = out !== undefined ? lin(t, out, out + 0.2, 1, 0) : 1;
  if (t < at - 0.05 || o <= 0) return null;
  return (
    <Abs y={y} style={{ opacity: Math.min(1, p) * o, transform: `translateY(${(1 - Math.min(1, p)) * 24}px)` }}>{children}</Abs>
  );
};

// ---------------- シーン ----------------
const Hook: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('hook');
  const a = sp(cue('速さより', -0.05), 'thud');
  const b = sp(cue('相手の逆', -0.05), 'thud');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 10}><Chip bg={C.emerald} size={40} style={{ transform: `scale(${sp(0.1)})`, transformOrigin: 'left center' }}>1対1サイドゲート突破</Chip></Abs>
      <Abs y={SAFE.top + 92}>
        <div style={{ transform: `translateY(${(1 - a) * 30}px)`, opacity: Math.min(1, a) }}>
          <Txt size={84} stroke={9}>速さより、</Txt>
        </div>
        <div style={{ transform: `scale(${b})`, transformOrigin: 'left center' }}>
          <Txt size={150} color={C.yellow} stroke={14}>相手の逆</Txt>
        </div>
      </Abs>
    </AbsoluteFill>
  );
};

const Why: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('why');
  const stages: { at: number; label: string; bg: string; color?: string }[] = [
    { at: WHY0 + 0.1, label: '試合でよくある失敗', bg: C.coral, color: C.white },
    { at: M_REAL - 0.05, label: '本当は', bg: C.yellow },
    { at: PURP - 0.05, label: 'この練習のねらい', bg: C.emerald },
  ];
  return (
    <AbsoluteFill style={{ opacity: op }}>
      {stages.map((st, i) => {
        if (t < st.at - 0.02) return null;
        const c = sp(st.at, 'thud');
        const next = stages[i + 1];
        const dim = next ? lin(t, next.at, next.at + 0.3, 1, 0.45) : 1;
        return (
          <React.Fragment key={i}>
            {i > 0 && (
              <Abs y={SAFE.top + i * 120 - 46} x={SAFE.left + 40}>
                <Txt size={44} color={C.mute} style={{ opacity: Math.min(1, c) * dim }}>↓</Txt>
              </Abs>
            )}
            <Abs y={SAFE.top + 10 + i * 120}>
              <div style={{ transform: `scale(${c})`, transformOrigin: 'left center', opacity: dim }}>
                <Chip bg={st.bg} color={st.color} size={50}>{st.label}</Chip>
              </div>
            </Abs>
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};

const Setup: React.FC = () => {
  const op = useSceneOpacity('setup');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="① 配置" chipAt={SET0 + 0.1}>
        <Line at={SET0 + 0.2} y={SAFE.top + 96}><Txt size={70} stroke={8}>小1・2人</Txt></Line>
        <Line at={SET0 + 0.5} y={SAFE.top + 186}><Txt size={64} stroke={8}>ボール1個・<span style={{ color: C.yellow }}>マーカー6枚</span></Txt></Line>
      </Head>
    </AbsoluteFill>
  );
};

const How: React.FC = () => {
  const op = useSceneOpacity('how');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="② やり方" chipAt={HOW0 + 0.1}>
        <Line at={cue('攻撃の1点', -0.05)} y={SAFE.top + 92}>
          <Txt size={96} stroke={10} color={C.yellow}>攻撃の1点</Txt>
        </Line>
      </Head>
    </AbsoluteFill>
  );
};

const How2: React.FC = () => {
  const op = useSceneOpacity('how2');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="② やり方" chipAt={HOW2 - 1}>
        <Line at={cue('守備の1点', -0.05)} y={SAFE.top + 92}>
          <Txt size={96} stroke={10} color={LBLUE}>守備の1点</Txt>
        </Line>
      </Head>
    </AbsoluteFill>
  );
};

const Win: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('win');
  const sc = Math.min(1, sp(WIN0 + 0.15, 'soft'));
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="勝ち負け" chipAt={WIN0 + 0.1} chipBg={C.yellow}>
        <Line at={cue('30秒で', -0.05)} y={SAFE.top + 88}><Txt size={66} stroke={8}><span style={{ color: C.yellow }}>30秒</span>で得点が多い方の勝ち</Txt></Line>
        <Line at={cue('得点が多い方', 0.1)} y={SAFE.top + 178}><Txt size={48} stroke={7}>役割は1本ごとに交代</Txt></Line>
        <Line at={cue('得点が多い方', 0.35)} y={SAFE.top + 244}><Txt size={48} stroke={7}>同点なら次の得点で決着</Txt></Line>
        <Line at={cue('得点が多い方', 0.6)} y={SAFE.top + 310}><Txt size={44} stroke={7} color={C.mute}>得点・ボールアウトで終了→スタートから再開</Txt></Line>
      </Head>
      <Abs y={900} center style={{ opacity: sc, transform: `scale(${0.8 + 0.2 * sc})` }}>
        <div style={{ display: 'flex', gap: 30, alignItems: 'center', background: C.navy2, border: `5px solid ${C.navy3}`, borderRadius: 40, padding: '22px 40px' }}>
          <Txt size={60} color={C.yellow}>攻撃 1</Txt>
          <Txt size={56} color={C.mute}>：</Txt>
          <Txt size={60} color={LBLUE}>守備 1</Txt>
        </div>
      </Abs>
    </AbsoluteFill>
  );
};

const Talk: React.FC = () => {
  const op = useSceneOpacity('talk');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="③ 声かけ" chipAt={TALK0 + 0.1}>
        <Line at={ASK1 - 0.05} y={SAFE.top + 96} out={ASK2 - 0.15}>
          <Txt size={80} stroke={10}>「相手が寄ったとき、</Txt>
          <Txt size={80} stroke={10} color={C.emerald} style={{ marginLeft: 40 }}>どっちが空いた？」</Txt>
        </Line>
        <Line at={ASK2 - 0.05} y={SAFE.top + 96}>
          <Txt size={80} stroke={10}>「奪ったあと、</Txt>
          <Txt size={80} stroke={10} color={C.coral} style={{ marginLeft: 40 }}>どこが空いた？」</Txt>
        </Line>
      </Head>
    </AbsoluteFill>
  );
};

const Level: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('level');
  const cta = sp(END + 0.1, 'thud');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="④ 発展" chipAt={LVL0 + 0.1}>
        <Line at={NARROW - 0.05} y={SAFE.top + 92}>
          <Txt size={76} stroke={9}>攻撃用の門の幅を</Txt>
          <Txt size={76} stroke={9} color={C.yellow}>少し狭く</Txt>
        </Line>
      </Head>
      {t >= END && (
        <Abs y={1460} center style={{ opacity: Math.min(1, cta), transform: `scale(${0.7 + 0.3 * Math.min(1, cta)})` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 22, background: C.coral, borderRadius: 60, padding: '20px 44px' }}>
            <svg width={54} height={54} viewBox="0 0 54 54"><circle cx={27} cy={27} r={25} fill={C.white} /><path d="M 21 15 L 39 27 L 21 39 Z" fill={C.coral} /></svg>
            <Txt size={58} color={C.white}>チャンネル登録</Txt>
          </div>
          <Txt size={34} weight={700} color={C.white} style={{ marginTop: 16 }}>サッカー指導者ラボ</Txt>
        </Abs>
      )}
    </AbsoluteFill>
  );
};

export const SideGate: React.FC = () => {
  ensureFont();
  const { t } = useT();
  const vis = (id: SceneId) => t >= scene(id).start - 0.01 && t < scene(id).end + 0.3;
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <MatchBoard />
      <Board />
      <Score />
      {vis('hook') && <Hook />}
      {vis('why') && <Why />}
      {vis('setup') && <Setup />}
      {vis('how') && <How />}
      {vis('how2') && <How2 />}
      {vis('win') && <Win />}
      {vis('talk') && <Talk />}
      {vis('level') && <Level />}
      <Subtitles subs={subs} marks={MARKS} />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};

