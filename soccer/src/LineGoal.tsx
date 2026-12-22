import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Stamp, Txt } from './parts';
import { Marks, Subtitles, Sub } from './Subtitle';
import { Arrow, Coach, Player, PlusOne, Pos, Tag } from './mirrorPitch';
import { Ball, Seg, Trail, crossTime, dirAt, posAt } from './sidegatePitch';
import {
  A1_HOME, A2_HOME, COURT, D_HOME, LBLUE, LinePitchCourt, MatchPitch,
} from './linegoalPitch';
import timing from './timing/10-linegoal.json';

// 10本目「2対1、パスかドリブルか選べる？ラインゴール練習」（台本A9：scripts/2026-11-29_u7-03-line.md）
// 冒頭：試合の平面図（2対1で横の味方がフリーなのに突っ込んで取られる）→ 逆再生で巻き戻し → ねらい（守備が寄ったらパス）
// 練習：真上から見た長方形のコート。攻撃（黄）は上の得点ラインへ、守備（青）は奪ったら下の得点ラインへ
type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];

const MARKS: Marks = [
  [/フリー/g, C.emerald],
  [/寄った/g, C.yellow],
  [/得点ライン/g, C.yellow],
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
const easeIO = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const deg = (a: Pos, b: Pos) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
const ballOf = (p: Pos, dir: number): Pos => ({ x: p.x + Math.cos((dir * Math.PI) / 180) * 50, y: p.y + Math.sin((dir * Math.PI) / 180) * 50 });

// ボールの持ち主の切り替え：[開始秒, 持ち主の番号, 移る秒数]。移る間はボールが前の持ち主の足元から次の持ち主の足元へ動く（パス）
type Hand = [number, number, number];
const ballAt = (t: number, hands: Hand[], feet: (i: number) => Pos): Pos => {
  let prev = hands[0][1];
  let cur = prev, s0 = -1, d = 0.001;
  for (const [s, o, dd] of hands) { if (t < s) break; prev = cur; cur = o; s0 = s; d = dd; }
  const u = s0 < 0 ? 1 : easeIO(lin(t, s0, s0 + d));
  const a = feet(prev), b = feet(cur);
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
};

// ---- 主要な時刻（字幕＝音声の時計） ----
const AIM0 = scene('aim').start;
const SET0 = scene('setup').start;
const HOW0 = scene('how').start;
const HOW2 = scene('how2').start;
const WIN0 = scene('win').start;
const TALK0 = scene('talk').start;
const LVL0 = scene('level').start;
const SUM0 = scene('summary').start;
const LAST = T.sentences[T.sentences.length - 1];
const END_AT = LAST.end + 0.1; // 末尾：シリーズ番号＋次回予告
const RESET = 0.5;

// 冒頭（試合）
const F_2V1 = cue('2対1で');
const F_FREE = cue('横の味方は', 0.1);
const F_GO = cue('ボールを持った子が');
const F_RUSH = cue('相手に突っ込んで');
const F_STEAL = cue('取られる', 0.05);
// 巻き戻し：効果音（synth.mjs が置いた rewind）と同じ区間。この間は盤面の時計を逆に進める
const REW0 = T.sfx[0].start;
const REW1 = T.sfx[0].end;
const REW_TO = F_GO - 0.1;
const mClock = (t: number) => (t < REW0 ? t : t < REW1 ? REW0 - (REW0 - REW_TO) * easeIO((t - REW0) / (REW1 - REW0)) : t);
// ねらい
const A_PURP = cue('この練習のねらいは');
const A_LEAN = cue('相手がどちらに寄った', -0.1);
const A_PASS = cue('パスかドリブルかを', -0.05);
const A_RUN = A_PASS + 0.55;

// 配置
const S_SPLIT = cue('攻撃2人を横に離し');
const S_DEF = cue('前に守備1人', -0.05);
const S_LINES = cue('コートの前と後ろの端が');
const S_TAG = cue('得点ラインです', -0.1);
// 攻撃の1点：守備がボールに寄る → 横の味方へパス → 味方がボールと一緒に上の得点ラインを越える
const H_GO = cue('攻撃のどちらかが', -0.1);
const H_PASS = Math.max(cue('ボールと一緒に', -0.3), H_GO + 1.05);
const H_RUN = Math.max(cue('相手側のライン', -0.3), H_PASS + 0.5);
// 守備の1点：パスコースを読んでカット → 逆側（下）の得点ラインへ運ぶ
const D_READ = cue('パスコースを読んで');
const D_CUT = D_READ + 1.25;
const D_RUN = cue('逆側のラインへ', -0.1);
// 声かけ
const ASK1 = cue('「出す前');
const ASK1B = cue('ボールと味方の間に');
const ASK2 = cue('見えていたら');
const ASK2B = cue('「ほかにどこが空いた');
// 発展
const NARROW = cue('コートの横幅を', -0.05);
// まとめ
const SU_1 = cue('守備がボールに寄ったら', -0.1);
const SU_2 = cue('パスの道に残ったら', -0.1);

// ================= 試合の平面図（冒頭） =================
// 黄＝味方、青＝相手。攻める方向は上。Y1 がボールを持ち、Y2 は横でフリー、B1 は正面の相手
const M_Y1: Pos = { x: 400, y: 1275 };
const M_Y2: Pos = { x: 745, y: 1235 };
const M_B1: Pos = { x: 455, y: 1035 };
const Y1_SEGS: Seg[] = [
  [F_GO, 1.0, { x: 440, y: 1135 }],
  [F_RUSH, 0.75, { x: 452, y: 1108 }],
  [REW1, 0.001, M_Y1],
  // ねらい：少し前へ運ぶ → 守備が寄ったらパス
  [A_PURP, 1.1, { x: 420, y: 1175 }],
  [A_RUN + 0.2, 1.6, { x: 470, y: 1010 }],
];
const Y2_SEGS: Seg[] = [
  [A_PURP + 0.2, 1.1, { x: 745, y: 1160 }],
  [A_RUN, 1.6, { x: 720, y: 870 }],
];
const B1_SEGS: Seg[] = [
  [F_RUSH + 0.2, 0.55, { x: 452, y: 1052 }],
  [F_STEAL + 0.1, 0.6, { x: 500, y: 1130 }, { x: 430, y: 1110 }],
  [REW1, 0.001, M_B1],
  [A_LEAN, 0.8, { x: 432, y: 1085 }], // ボールに寄る
  [A_PASS + 0.3, 0.9, { x: 560, y: 1050 }],
];
const M_OTHERS: { team: 'yellow' | 'blue'; p: Pos; gk?: boolean }[] = [
  { team: 'yellow', p: { x: 230, y: 1345 } },
  { team: 'blue', p: { x: 640, y: 800 } },
  { team: 'blue', p: { x: 495, y: 712 }, gk: true },
];
const M_HANDS: Hand[] = [[0, 0, 0.001], [F_STEAL, 2, 0.12], [REW1, 0, 0.001], [A_PASS, 1, 0.5]];
const mDir = (t: number, p0: Pos, segs: Seg[], still: number) => {
  const d = Math.abs(t - REW1) < 0.1 ? null : dirAt(t, p0, segs);
  return d ?? still;
};

const MatchBoard: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const tm = mClock(t);
  const y1 = posAt(tm, M_Y1, Y1_SEGS), y2 = posAt(tm, M_Y2, Y2_SEGS), b1 = posAt(tm, M_B1, B1_SEGS);
  const y1Dir = mDir(tm, M_Y1, Y1_SEGS, -90);
  const y2Dir = mDir(tm, M_Y2, Y2_SEGS, -90);
  const b1Dir = mDir(tm, M_B1, B1_SEGS, deg(b1, y1));
  const feet = (i: number) => (i === 0 ? ballOf(y1, y1Dir) : i === 1 ? ballOf(y2, y2Dir) : ballOf(b1, b1Dir));
  const ball = ballAt(tm, M_HANDS, feet);

  // 失敗の場面
  const tag2v1 = win(t, F_2V1, F_GO, 0.2);
  const free = t < REW0 ? lin(t, F_FREE, F_FREE + 0.25) : lin(t, REW1 - 0.15, REW1 + 0.05, 1, 0);
  const freePulse = 0.75 + 0.25 * Math.sin((t - F_FREE) * 6);
  const gone = lin(t, REW1 - 0.12, REW1 + 0.05, 1, 0);
  const steal = tm >= F_STEAL && t < REW1 ? Math.min(1, sp(F_STEAL)) * lin(tm, F_STEAL, F_STEAL + 0.1) : 0;
  const rw = win(t, REW0, REW1 - 0.1, 0.12);
  // ねらい
  const lean = win(t, A_LEAN + 0.4, SET0, 0.2);
  const gaze = win(t, A_LEAN, A_PASS, 0.2);
  const lane = win(t, A_LEAN + 0.5, A_PASS + 0.6, 0.2);
  const passTag = win(t, A_PASS + 0.1, SET0, 0.2);

  const on = lin(t, SET0 - 0.15, SET0 + 0.35, 1, 0) * lin(t, 0, 0.3);
  if (on <= 0.001) return null;
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{
      position: 'absolute', inset: 0,
      filter: rw > 0 ? `saturate(${1 - 0.55 * rw}) hue-rotate(${-28 * rw}deg) brightness(${1 - 0.06 * rw})` : undefined,
      transform: rw > 0 ? `translateX(${Math.sin(t * 95) * 3 * rw}px)` : undefined,
    }}>
      <g opacity={on}>
        <MatchPitch />
        {/* 攻める方向 */}
        <g opacity={0.6}>
          <line x1={140} y1={1235} x2={140} y2={1120} stroke={C.white} strokeWidth={7} strokeLinecap="round" />
          <path d="M 140 1096 L 124 1126 L 156 1126 Z" fill={C.white} />
          <text x={140} y={1272} textAnchor="middle" fontFamily="NotoSansJP" fontWeight={900} fontSize={26} fill={C.white}>攻める方向</text>
        </g>
        {/* 2対1の範囲 */}
        {tag2v1 > 0 && (
          <ellipse cx={590} cy={1165} rx={265} ry={190} fill="none" stroke={C.white} strokeWidth={5} strokeDasharray="14 12" opacity={0.7 * tag2v1} />
        )}
        {/* 突っ込んだ軌跡 */}
        <Trail p0={M_Y1} segs={Y1_SEGS} from={F_GO} to={Math.min(tm, F_RUSH + 0.75)} color={C.coral} opacity={t >= F_GO ? gone : 0} />
        {/* 横の味方はフリー */}
        {free > 0 && (
          <circle cx={y2.x} cy={y2.y} r={66} fill={C.emerald} fillOpacity={0.18 * freePulse} stroke={C.emerald} strokeWidth={7} strokeDasharray="14 9" opacity={free} />
        )}
        {/* ねらい：パスの道 */}
        {lane > 0 && (
          <line x1={y1.x + 40} y1={y1.y - 5} x2={y2.x - 45} y2={y2.y} stroke={C.emerald} strokeWidth={30} strokeLinecap="round" opacity={0.28 * lane} />
        )}
        <Arrow from={y1} to={b1} draw={gaze} color={C.yellow} opacity={gaze} r0={50} r1={50} width={7} />
        <Trail p0={M_Y2} segs={Y2_SEGS} from={A_RUN} to={Math.min(t, A_RUN + 1.6)} color={C.yellow} opacity={t >= A_RUN ? win(t, A_RUN, SET0, 0.2) : 0} />
        {M_OTHERS.map((o, i) => (
          <g key={i}>
            <Player p={o.p} team={o.team} dir={o.team === 'yellow' ? -90 : 90} r={30} opacity={0.55} />
            {o.gk && <text x={o.p.x} y={o.p.y + 9} textAnchor="middle" fontFamily="NotoSansJP" fontWeight={900} fontSize={24} fill={C.navy}>GK</text>}
          </g>
        ))}
        <Player p={b1} team="blue" dir={b1Dir} />
        <Player p={y2} team="yellow" dir={y2Dir} />
        <Player p={y1} team="yellow" dir={y1Dir} dirHi={gaze} />
        <Ball p={ball} />
        <Stamp ok={false} x={335} y={1060} r={42} p={steal} />
        {/* 札 */}
        <Tag p={{ x: 640, y: 1410 }} text="2対1" on={tag2v1} color={C.white} size={34} />
        <Tag p={{ x: M_Y2.x, y: M_Y2.y + 98 }} text="フリー" on={free * (1 - lin(t, REW1 - 0.3, REW1))} color={C.emerald} size={34} />
        <Tag p={{ x: 265, y: 980 }} text="寄った" on={lean} color={C.yellow} size={34} />
        <Tag p={{ x: 600, y: 1290 }} text="パス" on={passTag} color={C.emerald} size={36} />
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

// ================= 練習の平面図（配置〜発展） =================
const A1_SEGS: Seg[] = [
  [H_GO, 1.0, { x: 380, y: 1140 }],
  [HOW2 + 0.02, RESET, A1_HOME],
  [D_READ, 1.0, { x: 380, y: 1150 }],
  [D_CUT + 0.4, 1.4, { x: 450, y: 1250 }],
  [TALK0 + 0.02, RESET, { x: 380, y: 1150 }],
  [LVL0 + 0.02, RESET, A1_HOME],
  [NARROW + 0.1, 0.6, { x: A1_HOME.x + 35, y: A1_HOME.y }],
];
const A2_SEGS: Seg[] = [
  [H_GO, 1.0, { x: 650, y: 1160 }],
  [H_RUN, 1.5, { x: 665, y: 670 }],
  [HOW2 + 0.02, RESET, A2_HOME],
  [D_READ, 1.0, { x: 645, y: 1150 }],
  [TALK0 + 0.02, RESET, { x: 645, y: 1150 }],
  [LVL0 + 0.02, RESET, A2_HOME],
  [NARROW + 0.1, 0.6, { x: A2_HOME.x - 35, y: A2_HOME.y }],
];
const D_SEGS: Seg[] = [
  [H_GO + 0.3, 0.7, { x: 400, y: 1045 }],
  [H_RUN + 0.2, 1.2, { x: 560, y: 880 }],
  [HOW2 + 0.02, RESET, D_HOME],
  [D_READ + 0.35, 0.8, { x: 512, y: 1140 }],
  [D_RUN, 1.6, { x: 520, y: 1430 }, { x: 560, y: 1290 }],
  [TALK0 + 0.02, RESET, { x: 512, y: 1140 }],
  [LVL0 + 0.02, RESET, D_HOME],
];
const HANDS: Hand[] = [[0, 0, 0.001], [H_PASS, 1, 0.45], [HOW2 + 0.02, 0, 0.001], [D_CUT, 2, 0.3], [TALK0 + 0.02, 0, 0.001]];
const GOAL1 = crossTime(A2_HOME, A2_SEGS, COURT.top, H_RUN, H_RUN + 1.6);
const GOAL2 = crossTime(D_HOME, D_SEGS, COURT.bottom, D_RUN, D_RUN + 1.7);
const RESETS = [HOW2 + 0.02, TALK0 + 0.02, LVL0 + 0.02];
const inReset = (t: number) => RESETS.some((r) => t >= r && t < r + RESET + 0.05);

const Board: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const a1 = posAt(t, A1_HOME, A1_SEGS), a2 = posAt(t, A2_HOME, A2_SEGS), d = posAt(t, D_HOME, D_SEGS);
  const dir = (p0: Pos, segs: Seg[], still: number) => (inReset(t) ? null : dirAt(t, p0, segs)) ?? still;
  const a1Dir = dir(A1_HOME, A1_SEGS, -90), a2Dir = dir(A2_HOME, A2_SEGS, -90);
  // 守備の向き：止まっているときはボールを持つ選手の方
  const holderNow = t >= D_CUT && t < TALK0 ? 2 : t >= H_PASS + 0.3 && t < HOW2 ? 1 : 0;
  const dDir = dir(D_HOME, D_SEGS, holderNow === 1 ? deg(d, a2) : holderNow === 2 ? 90 : deg(d, a1));
  const feet = (i: number) => (i === 0 ? ballOf(a1, a1Dir) : i === 1 ? ballOf(a2, a2Dir) : ballOf(d, dDir));
  const ball = ballAt(t, HANDS, feet);

  // 配置
  const pA = Math.min(1, sp(S_SPLIT + 0.05)), pD = Math.min(1, sp(S_DEF + 0.1));
  const spread = win(t, S_SPLIT + 0.2, S_DEF + 0.6, 0.2);
  const lineHi = Math.max(win(t, S_LINES, HOW0 + 0.3, 0.3), 0);
  const lineTags = win(t, S_TAG, HOW0 + 0.6, 0.25);
  const dirArrows = win(t, S_TAG + 0.2, WIN0, 0.3);
  // 攻撃の1点
  const leanTag = win(t, H_GO + 0.9, H_RUN + 0.3, 0.2);
  const passLane = win(t, H_GO + 0.9, H_PASS + 0.4, 0.2);
  // 守備の1点
  const readTag = win(t, D_READ + 0.8, D_RUN, 0.2);
  const cutTag = win(t, D_CUT + 0.1, D_RUN + 0.6, 0.2);
  // 声かけ
  const qLane = win(t, ASK1B - 0.1, ASK2B, 0.25);
  const who = win(t, ASK1B + 0.5, ASK2B, 0.25);
  const front = win(t, ASK2B - 0.05, LVL0, 0.25);
  const coachOn = t >= TALK0 - 0.1 && t < LVL0 + 0.25 ? Math.min(1, sp(TALK0 + 0.05)) * lin(t, LVL0, LVL0 + 0.25, 1, 0) : 0;
  // 発展：横幅を少し狭く
  const nar = lin(t, NARROW + 0.1, NARROW + 0.7);
  const narrowOn = win(t, NARROW, SUM0 + 0.3, 0.25);

  const dim = Math.min(lin(t, WIN0, WIN0 + 0.3, 1, 0.25) + lin(t, TALK0 - 0.1, TALK0 + 0.2, 0, 0.75), 1);
  const enter = lin(t, SET0 - 0.15, SET0 + 0.35) * lin(t, SUM0, SUM0 + 0.3, 1, 0);
  if (enter <= 0.001) return null;
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
      <g opacity={enter * dim}>
        <LinePitchCourt inset={70 * nar} lineHi={lineHi} />
        {/* 得点ラインの札と進む向き */}
        <Tag p={{ x: 495, y: COURT.top - 34 }} text="攻撃の得点ライン" on={lineTags} color={C.yellow} size={30} />
        <Tag p={{ x: 495, y: COURT.bottom + 34 }} text="守備の得点ライン" on={lineTags} color={LBLUE} size={30} />
        {dirArrows > 0 && (
          <g opacity={dirArrows}>
            <line x1={COURT.right - 50} y1={1150} x2={COURT.right - 50} y2={930} stroke={C.yellow} strokeWidth={7} strokeLinecap="round" strokeDasharray="14 10" />
            <path d={`M ${COURT.right - 50} 900 l -16 32 l 32 0 Z`} fill={C.yellow} />
            <line x1={COURT.left + 50} y1={900} x2={COURT.left + 50} y2={1120} stroke={LBLUE} strokeWidth={7} strokeLinecap="round" strokeDasharray="14 10" />
            <path d={`M ${COURT.left + 50} 1150 l -16 -32 l 32 0 Z`} fill={LBLUE} />
          </g>
        )}
        {/* 横に離す */}
        {spread > 0 && <g opacity={spread}>
          <line x1={A1_HOME.x + 60} y1={A1_HOME.y} x2={A2_HOME.x - 60} y2={A2_HOME.y} stroke={C.white} strokeWidth={6} strokeDasharray="12 10" />
          <path d={`M ${A1_HOME.x + 50} ${A1_HOME.y} l 22 -14 l 0 28 Z`} fill={C.white} />
          <path d={`M ${A2_HOME.x - 50} ${A2_HOME.y} l -22 -14 l 0 28 Z`} fill={C.white} />
        </g>}
        {/* 攻撃の1点：空いたパスの道 */}
        {passLane > 0 && (
          <line x1={a1.x + 40} y1={a1.y} x2={a2.x - 40} y2={a2.y} stroke={C.emerald} strokeWidth={30} strokeLinecap="round" opacity={0.28 * passLane} />
        )}
        <Trail p0={A2_HOME} segs={A2_SEGS} from={H_RUN} to={Math.min(t, H_RUN + 1.5)} color={C.yellow} opacity={t >= H_RUN ? win(t, H_RUN, HOW2, 0.2) : 0} />
        <Trail p0={D_HOME} segs={D_SEGS} from={D_RUN} to={Math.min(t, D_RUN + 1.6)} color={LBLUE} opacity={t >= D_RUN ? win(t, D_RUN, WIN0, 0.2) : 0} />
        {/* 声かけ：ボールと味方の間 */}
        {qLane > 0 && (
          <g opacity={qLane}>
            <line x1={a1.x + 45} y1={a1.y} x2={a2.x - 45} y2={a2.y} stroke={C.white} strokeWidth={6} strokeDasharray="14 10" />
          </g>
        )}
        {who > 0 && <circle cx={d.x} cy={d.y} r={58} fill="none" stroke={C.coral} strokeWidth={7} opacity={who} />}
        {front > 0 && (
          <rect x={290} y={830} width={180} height={230} rx={34} fill={C.emerald} fillOpacity={0.2 * front} stroke={C.emerald} strokeWidth={6} strokeDasharray="16 10" opacity={front} />
        )}
        {/* 選手・ボール */}
        <Player p={d} team="blue" dir={dDir} opacity={pD} />
        <Player p={a2} team="yellow" dir={a2Dir} opacity={pA} />
        <Player p={a1} team="yellow" dir={a1Dir} opacity={pA} />
        <Ball p={ball} opacity={pA} />
        <PlusOne p={{ x: 780, y: COURT.top + 60 }} team="yellow" u={lin(t, GOAL1, GOAL1 + 1.3)} />
        <PlusOne p={{ x: 700, y: COURT.bottom - 30 }} team="blue" u={lin(t, GOAL2, GOAL2 + 1.3)} />
        {/* 札 */}
        <Tag p={{ x: 400, y: 960 }} text="寄った" on={leanTag * (1 - win(t, H_RUN + 0.2, HOW2))} color={C.yellow} size={32} />
        <Tag p={{ x: 520, y: 1240 }} text="空いた" on={passLane} color={C.emerald} size={32} />
        <Tag p={{ x: 512, y: 1040 }} text="パスコースを読む" on={readTag * (1 - cutTag)} color={LBLUE} size={30} />
        <Tag p={{ x: 660, y: 1040 }} text="カット" on={cutTag} color={LBLUE} size={34} />
        <Tag p={{ x: 512, y: 1240 }} text="？" on={qLane * (1 - who)} color={C.white} size={40} />
        <Tag p={{ x: 512, y: 1240 }} text="守備がいた" on={who} color={C.coral} size={30} />
        <Tag p={{ x: 380, y: 790 }} text="前が空いた" on={front} color={C.emerald} size={30} />
        {narrowOn > 0 && [COURT.left + 70 * nar, COURT.right - 70 * nar].map((x, k) => (
          <g key={k} opacity={narrowOn}>
            <path d={`M ${x + (k ? 34 : -34)} 1050 l ${k ? -24 : 24} -16 l 0 32 Z`} fill={C.yellow} />
          </g>
        ))}
        <Tag p={{ x: 495, y: 1430 }} text="横幅を少し狭く" on={narrowOn} color={C.yellow} size={30} />
        <Coach p={{ x: 830, y: 1250 }} opacity={coachOn} />
      </g>
    </svg>
  );
};

// スコア（図の外・上）
const Score: React.FC = () => {
  const { t } = useT();
  const on = win(t, HOW0 + 0.1, WIN0 + 0.2, 0.3);
  if (on <= 0) return null;
  const yv = t >= GOAL1 ? 1 : 0;
  const bv = t >= GOAL2 ? 1 : 0;
  const yp = t >= GOAL1 ? 1 + 0.25 * lin(t, GOAL1, GOAL1 + 0.4, 1, 0) : 1;
  const bp = t >= GOAL2 ? 1 + 0.25 * lin(t, GOAL2, GOAL2 + 0.4, 1, 0) : 1;
  const box = (label: string, n: number, col: string, pop: number, hi: boolean) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, background: C.navy2, borderRadius: 40, padding: '4px 24px', border: `5px solid ${hi ? col : C.navy3}`, transform: `scale(${pop})` }}>
      <div style={{ width: 30, height: 30, borderRadius: 15, background: col, border: `4px solid ${C.navy}` }} />
      <Txt size={36} color={C.white}>{label}</Txt>
      <Txt size={46} color={col}>{String(n)}</Txt>
    </div>
  );
  return (
    <Abs y={572} center style={{ opacity: on }}>
      <div style={{ display: 'flex', gap: 22, alignItems: 'center' }}>
        {box('攻撃', yv, C.yellow, yp, t < HOW2)}
        <Txt size={40} color={C.mute}>：</Txt>
        {box('守備', bv, LBLUE, bp, t >= HOW2)}
      </div>
    </Abs>
  );
};

// ---- 見出し ----
const Head: React.FC<{ chip: string; chipAt: number; chipBg?: string; chipColor?: string; children?: React.ReactNode }> = ({ chip, chipAt, chipBg = C.emerald, chipColor, children }) => {
  const sp = useSpring();
  const c = sp(chipAt, 'thud');
  return (
    <>
      <Abs y={SAFE.top + 10}>
        <div style={{ transform: `scale(${c})`, transformOrigin: 'left center' }}>
          <Chip bg={chipBg} color={chipColor} size={44}>{chip}</Chip>
        </div>
      </Abs>
      {children}
    </>
  );
};
const Line: React.FC<{ at: number; y: number; children: React.ReactNode; out?: number; center?: boolean }> = ({ at, y, children, out, center }) => {
  const { t } = useT();
  const sp = useSpring();
  const p = sp(at, 'thud');
  const o = out !== undefined ? lin(t, out, out + 0.2, 1, 0) : 1;
  if (t < at - 0.05 || o <= 0) return null;
  return (
    <Abs y={y} center={center} style={{ opacity: Math.min(1, p) * o, transform: `translateY(${(1 - Math.min(1, p)) * 24}px)` }}>{children}</Abs>
  );
};

// ---------------- シーン ----------------
// 冒頭〜ねらい：「試合でよくある失敗 ↓ この練習のねらい」のチップを縦に並べる
const Intro: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = lin(t, SET0, SET0 + 0.25, 1, 0);
  if (op <= 0) return null;
  const stages: { at: number; label: string; bg: string; color?: string }[] = [
    { at: 0.1, label: '試合でよくある失敗', bg: C.coral, color: C.white },
    { at: A_PURP - 0.05, label: 'この練習のねらい', bg: C.emerald },
  ];
  // 大見出し（ナレーションにない語）：失敗の場面の間だけ
  const h = sp(0.25, 'thud'), h2 = sp(0.45, 'thud');
  const hOut = lin(t, REW0, REW0 + 0.3, 1, 0);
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
                <Txt size={44} color={C.mute} style={{ opacity: Math.min(1, c) }}>↓</Txt>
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
      {hOut > 0 && (
        <Abs y={SAFE.top + 118} style={{ opacity: hOut }}>
          <div style={{ transform: `translateY(${(1 - Math.min(1, h)) * 30}px)`, opacity: Math.min(1, h) }}>
            <Txt size={92} stroke={10}>2対1</Txt>
          </div>
          <div style={{ transform: `scale(${h2})`, transformOrigin: 'left center' }}>
            <Txt size={112} color={C.yellow} stroke={12}>パスかドリブルか</Txt>
          </div>
        </Abs>
      )}
    </AbsoluteFill>
  );
};

const Setup: React.FC = () => {
  const op = useSceneOpacity('setup');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="① 配置" chipAt={SET0 + 0.1}>
        <Line at={SET0 + 0.2} y={SAFE.top + 92}><Txt size={64} stroke={8}>小1・攻撃2人、守備1人</Txt></Line>
        <Line at={SET0 + 0.5} y={SAFE.top + 176}><Txt size={40} stroke={7}>ボール1個・<span style={{ color: C.yellow }}>マーカー</span>（四隅と得点ライン）</Txt></Line>
        <Line at={SET0 + 0.8} y={SAFE.top + 236}><Txt size={32} weight={700} color={C.mute}>{'図鑑をもとに小1向けに調整\nコート広め・守備はゆっくりから'}</Txt></Line>
      </Head>
    </AbsoluteFill>
  );
};
const How: React.FC = () => {
  const op = useSceneOpacity('how');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="② やり方" chipAt={HOW0 + 0.1}>
        <Line at={cue('攻撃の1点', -0.05)} y={SAFE.top + 92}><Txt size={96} stroke={10} color={C.yellow}>攻撃の1点</Txt></Line>
      </Head>
    </AbsoluteFill>
  );
};
const How2: React.FC = () => {
  const op = useSceneOpacity('how2');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="② やり方" chipAt={HOW2 - 1}>
        <Line at={cue('守備の1点', -0.05)} y={SAFE.top + 92}><Txt size={96} stroke={10} color={LBLUE}>守備の1点</Txt></Line>
      </Head>
    </AbsoluteFill>
  );
};
const Win: React.FC = () => {
  const op = useSceneOpacity('win');
  const rules = ['先に得点したら、その1本は終了', 'ボールアウト・時間切れは両方0点', '同点なら次の得点で決着', 'セットが終わったら守備役を交代'];
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="勝ち負け" chipAt={WIN0 + 0.1} chipBg={C.yellow}>
        <Line at={cue('1本10秒', -0.05)} y={SAFE.top + 92}><Txt size={80} stroke={9}><span style={{ color: C.yellow }}>1本10秒</span>×3本</Txt></Line>
        <Line at={cue('3本で点の多い', -0.05)} y={SAFE.top + 196}><Txt size={70} stroke={8}>点の多い側が<span style={{ color: C.yellow }}>勝ち</span></Txt></Line>
      </Head>
      <Line at={cue('3本で点の多い', 0.3)} y={800} center>
        <div style={{ background: 'rgba(28,37,65,0.95)', border: `4px solid ${C.navy3}`, borderRadius: 28, padding: '26px 36px' }}>
          {rules.map((r) => <Txt key={r} size={46} weight={800} style={{ lineHeight: 1.6 }}>・{r}</Txt>)}
        </div>
      </Line>
    </AbsoluteFill>
  );
};
const Talk: React.FC = () => {
  const op = useSceneOpacity('talk');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="③ 声かけ" chipAt={TALK0 + 0.1}>
        <Line at={ASK1 - 0.05} y={SAFE.top + 92} out={ASK2B - 0.15}>
          <Txt size={74} stroke={9}>「出す前、</Txt>
          <Txt size={68} stroke={9} color={C.coral} style={{ marginLeft: 30 }}>ボールと味方の間に</Txt>
          <Txt size={68} stroke={9} color={C.coral} style={{ marginLeft: 30 }}>誰がいた？」</Txt>
        </Line>
        <Line at={ASK2B - 0.05} y={SAFE.top + 92}>
          <Txt size={80} stroke={10}>「ほかに</Txt>
          <Txt size={80} stroke={10} color={C.emerald} style={{ marginLeft: 30 }}>どこが空いた？」</Txt>
        </Line>
      </Head>
    </AbsoluteFill>
  );
};
const Level: React.FC = () => {
  const op = useSceneOpacity('level');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="④ 発展" chipAt={LVL0 + 0.1}>
        <Line at={NARROW - 0.05} y={SAFE.top + 92}>
          <Txt size={76} stroke={9}>コートの横幅を</Txt>
          <Txt size={96} stroke={10} color={C.yellow}>少し狭く</Txt>
        </Line>
      </Head>
    </AbsoluteFill>
  );
};

// まとめ：小さなコート2つ（ボールに寄った → パス／パスの道に残った → ドリブル）
const Mini: React.FC<{ kind: 'pass' | 'dribble'; p: number; draw: number }> = ({ kind, p, draw }) => {
  const A1 = { x: 95, y: 245 }, A2 = { x: 300, y: 245 };
  const D = kind === 'pass' ? { x: 112, y: 165 } : { x: 198, y: 238 };
  return (
    <svg width={400} height={330} viewBox="0 0 400 330">
      <rect x={10} y={10} width={380} height={310} rx={18} fill={C.pitch} />
      <line x1={30} y1={40} x2={370} y2={40} stroke={C.yellow} strokeWidth={6} />
      <line x1={30} y1={295} x2={370} y2={295} stroke={LBLUE} strokeWidth={6} />
      <g opacity={p}>
        {kind === 'pass' ? (
          <Arrow from={A1} to={A2} draw={draw} color={C.yellow} r0={34} r1={34} width={7} />
        ) : (
          <g opacity={draw > 0 ? 1 : 0}>
            <path d="M 95 210 Q 80 140 120 70" fill="none" stroke={C.yellow} strokeWidth={8} strokeDasharray="14 10" strokeLinecap="round"
              pathLength={1} style={{ strokeDasharray: `${draw} 1` }} />
            {draw > 0.95 && <path d="M 125 58 L 104 74 L 130 86 Z" fill={C.yellow} />}
          </g>
        )}
        <Player p={D} team="blue" dir={kind === 'pass' ? deg(D, A1) : 180} r={26} />
        <Player p={A2} team="yellow" dir={-90} r={26} />
        <Player p={A1} team="yellow" dir={-90} r={26} />
        <Ball p={{ x: A1.x + 10, y: A1.y - 36 }} />
      </g>
    </svg>
  );
};
const Summary: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('summary');
  const rows = [
    { at: SU_1, kind: 'pass' as const, l1: 'ボールに寄った', l2: 'パス', col: C.emerald, y: 610 },
    { at: SU_2, kind: 'dribble' as const, l1: 'パスの道に残った', l2: 'ドリブル', col: C.yellow, y: 990 },
  ];
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="まとめ" chipAt={SUM0 + 0.1}>
        <Line at={cue('まとめると', 0)} y={SAFE.top + 88}><Txt size={84} stroke={9}>守備を見て<span style={{ color: C.yellow }}>選ぶ</span></Txt></Line>
      </Head>
      {rows.map((r, i) => {
        const p = Math.min(1, sp(i === 0 ? SUM0 + 0.3 : SUM0 + 0.6, 'soft'));
        const hi = Math.min(1, sp(r.at, 'thud'));
        return (
          <div key={i} style={{ position: 'absolute', left: SAFE.left, top: r.y, width: SAFE.right - SAFE.left, height: 330, opacity: p, transform: `translateX(${(1 - p) * 40}px)` }}>
            <div style={{ position: 'absolute', left: 0, top: 0, width: 430, height: 330, background: C.navy2, borderRadius: 18, border: `4px solid ${hi > 0.05 ? r.col : C.navy3}`, padding: '0 0 0 28px', display: 'flex', flexDirection: 'column', justifyContent: 'center', boxSizing: 'border-box' }}>
              <Txt size={30} weight={800} color={C.mute}>守備が</Txt>
              <Txt size={i === 0 ? 50 : 44} stroke={0}>{r.l1}</Txt>
              <div style={{ marginTop: 14, transform: `scale(${0.6 + 0.4 * hi})`, transformOrigin: 'left center', opacity: 0.25 + 0.75 * hi }}>
                <Txt size={i === 0 ? 76 : 62} color={r.col} stroke={8}>→ {r.l2}</Txt>
              </div>
            </div>
            <div style={{ position: 'absolute', left: 450, top: 0 }}>
              <Mini kind={r.kind} p={1} draw={lin(t, r.at + 0.1, r.at + 0.7)} />
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// 末尾約2秒：シリーズ番号＋次回予告
const EndCard: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = lin(t, END_AT, END_AT + 0.2);
  if (op <= 0) return null;
  return (
    <AbsoluteFill style={{ background: C.navy, opacity: op }}>
      <Abs y={560} center>
        <div style={{ transform: `scale(${sp(END_AT + 0.05, 'thud')})` }}>
          <Chip bg={C.emerald} size={64}>判定図解 #10</Chip>
        </div>
      </Abs>
      <Abs y={800} center style={{ opacity: lin(t, END_AT + 0.05, END_AT + 0.25) }}>
        <Txt size={56} color={C.mute} weight={800}>次の判定</Txt>
        <div style={{ height: 24 }} />
        <div style={{ transform: `scale(${sp(END_AT + 0.12, 'thud')})`, textAlign: 'center' }}>
          <Txt size={84} color={C.yellow} stroke={10} style={{ textAlign: 'center' }}>{'8人制に\nオフサイドはある？'}</Txt>
        </div>
      </Abs>
      <Abs y={1260} center style={{ opacity: lin(t, END_AT + 0.3, END_AT + 0.6) }}>
        <Txt size={38} weight={700} color={C.white}>サッカー指導者ラボ</Txt>
      </Abs>
    </AbsoluteFill>
  );
};

export const LineGoal: React.FC = () => {
  ensureFont();
  const { t } = useT();
  const vis = (id: SceneId) => t >= scene(id).start - 0.01 && t < scene(id).end + 0.3;
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <MatchBoard />
      <Board />
      <Score />
      <Intro />
      {vis('setup') && <Setup />}
      {vis('how') && <How />}
      {vis('how2') && <How2 />}
      {vis('win') && <Win />}
      {vis('talk') && <Talk />}
      {vis('level') && <Level />}
      {vis('summary') && <Summary />}
      <Subtitles subs={subs} marks={MARKS} />
      <EndCard />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};
export const LINEGOAL_DEBUG = { AIM0, REW0, REW1, GOAL1, GOAL2, END_AT };
