import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Txt } from './parts';
import { Marks, Subtitles, Sub } from './Subtitle';
import { Area, Arrow, BLUE, Coach, HOME, Lane, MK, Marker, Player, PlusOne, Pos, Tag, Timer, X_L, X_MID, X_R, Y_BLUE, Y_YEL } from './mirrorPitch';
import timing from './timing/06-mirror.json';

// 6本目「U7ミラー対決：相手を見て選ぶ練習」（台本A7：scripts/2026-11-29_u7-01-mirror.md）
// 平面図：青（上・下向き）と黄（下・上向き）が向かい合い、それぞれの左右にフラットマーカー
type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];

const MARKS: Marks = [
  [/黄/g, C.yellow],
  [/青/g, '#7FA8FF'],
  [/腰|一歩目|体の向き/g, C.yellow],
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
const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const mix = (a: Pos, b: Pos, u: number): Pos => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });

// 区間つきの移動：[開始秒, 秒数, 行き先x] の列を順に適用
type Move = [number, number, number];
const xAt = (t: number, x0: number, moves: Move[]) => {
  let x = x0;
  for (const [s, d, to] of moves) {
    if (t < s) break;
    x = x + (to - x) * ease(lin(t, s, s + d));
  }
  return x;
};
const STEP = 0.5;   // マーカーまでの移動
const BACK = 0.55;  // 中央へ戻る

// ---- 主要な時刻（字幕＝音声の時計） ----
const HOOK0 = scene('hook').start;
const SET0 = scene('setup').start;
const MK_ON = [cue('それぞれの左右に', 0.1), cue('マーカーを1つずつ', 0.0)];
const LANES = cue('ぶつからないよう');
const LANE_MOVE = cue('横に動くレーン');
const HOW0 = scene('how').start;
// 1回目：黄が左 → 青が1秒以内に同じ側（青に1点）
const Y1_GO = cue('黄が左のマーカー', 0.75);
const Y1_TOUCH = Y1_GO + STEP;
const B1_GO = Y1_TOUCH + 0.22;
const B1_TOUCH = B1_GO + STEP;
const RULE_A = cue('1秒以内に触れたら');
const BACK1 = RULE_A + 0.25;
// 2回目：黄が右 → 青が間に合わない（黄に1点）
const RULE_B = cue('触れなければ');
const Y2_TOUCH = RULE_B + 0.05;
const Y2_GO = Y2_TOUCH - STEP;
const Y2_LATE = Y2_TOUCH + 1.0;
const B2_GO = Y2_TOUCH + 0.75;
const B2_TOUCH = B2_GO + STEP + 0.05;
const LEADER = cue('リーダーは、');
const BACK2 = LEADER + 0.05;
const CHOOSE = cue('反応しにくい側');
const READ0 = cue('まねする側は');
const HIP = cue('腰や一歩目');
const FIRST_STEP = HIP + 0.55;
const REACT = FIRST_STEP + 0.45;
const WIN0 = scene('win').start;
const SWAP = cue('3回で交代', 0.35);
const TOTAL = cue('両方の役割の合計点');
const TIE = cue('同点なら');
const TALK0 = scene('talk').start;
const ASK = cue('「相手のどこを見たら');
const FEET = cue('足だけでなく');
const BODY = cue('腰や体の向き');
const LVL0 = scene('level').start;
const L_GO = cue('リーダーが途中で一度', 0.0);
const L_TURN = cue('方向を変えても', -0.15);
const L_TOUCH = L_TURN + 0.9;
const LB_GO = L_GO + 0.3;
const LB_TURN = L_TURN + 0.25;
const LB_TOUCH = L_TOUCH + 0.55;
const JUDGE = cue('タッチした側で判定');
const END = T.sentences[T.sentences.length - 1].end;

const yelX = (t: number) => xAt(t, X_MID, [
  [Y1_GO, STEP, X_L], [BACK1, BACK, X_MID],
  [Y2_GO, STEP, X_R], [BACK2, BACK, X_MID],
  [FIRST_STEP, 0.3, X_MID + 34], [WIN0, BACK, X_MID],
  [L_GO, 0.75, X_MID - 150], [L_TURN, L_TOUCH - L_TURN, X_R],
]);
const bluX = (t: number) => xAt(t, X_MID, [
  [B1_GO, STEP, X_L], [BACK1, BACK, X_MID],
  [B2_GO, STEP + 0.05, X_R], [BACK2 + 0.1, BACK, X_MID],
  [REACT, 0.35, X_MID + 40], [WIN0, BACK, X_MID],
  [LB_GO, 0.7, X_MID - 110], [LB_TURN, LB_TOUCH - LB_TURN, X_R],
]);
// 体の向き：基本は相手の方向。一歩目の前に腰が右へ向く
const yelDir = (t: number) => {
  const lean = t < WIN0 ? lin(t, HIP, HIP + 0.3) * 38 : 38 * lin(t, WIN0, WIN0 + 0.3, 1, 0);
  return -90 + lean;
};

// ---------------- 盤面（全シーン共通） ----------------
const Board: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const enter = lin(t, 0, 0.3);
  const yel: Pos = { x: yelX(t), y: Y_YEL };
  const blu: Pos = { x: bluX(t), y: Y_BLUE };

  // フック：向かい合う視線
  const hookGaze = t < SET0 + 0.3 ? lin(t, cue('見る練習', -0.1), cue('見る練習', 0.3)) * lin(t, SET0, SET0 + 0.3, 1, 0) : 0;
  // 配置：マーカー・レーン
  const mkOn = [Math.min(1, sp(MK_ON[0])), Math.min(1, sp(MK_ON[1]))];
  const laneOn = lin(t, LANES, LANES + 0.35);
  const laneHi = t < HOW0 ? lin(t, LANES, LANES + 0.3) * lin(t, HOW0 - 0.3, HOW0, 1, 0) : 0;
  const laneArrow = t >= LANE_MOVE && t < HOW0 + 0.2 ? lin(t, LANE_MOVE, LANE_MOVE + 0.45) * lin(t, HOW0 - 0.2, HOW0 + 0.2, 1, 0) : 0;
  const gapTag = t >= LANES && t < HOW0 + 0.2 ? lin(t, LANES + 0.2, LANES + 0.5) * lin(t, HOW0 - 0.2, HOW0 + 0.2, 1, 0) : 0;
  const laneDim = t >= HOW0 ? 0.55 : 1;

  // 1回目
  const sameSide1 = t >= Y1_TOUCH && t < BACK1 + 0.3 ? lin(t, Y1_TOUCH, Y1_TOUCH + 0.3) * lin(t, BACK1, BACK1 + 0.3, 1, 0) : 0;
  const timer1On = t >= Y1_TOUCH && t < BACK1 + 0.3 ? lin(t, BACK1, BACK1 + 0.3, 1, 0) : 0;
  const timer1U = lin(t, Y1_TOUCH, Y1_TOUCH + 1);
  const timer1State = t >= B1_TOUCH ? 'ok' : 'run';
  // 2回目
  const timer2On = t >= Y2_TOUCH && t < BACK2 + 0.3 ? lin(t, BACK2, BACK2 + 0.3, 1, 0) : 0;
  const timer2U = lin(t, Y2_TOUCH, Y2_TOUCH + 1);
  const timer2State = t >= Y2_LATE ? 'late' : 'run';
  // 触れたマーカーの強調
  const hiYL = t >= Y1_TOUCH && t < BACK1 + 0.3 ? lin(t, Y1_TOUCH, Y1_TOUCH + 0.15) * lin(t, BACK1, BACK1 + 0.3, 1, 0) : 0;
  const hiBL = t >= B1_TOUCH && t < BACK1 + 0.3 ? lin(t, B1_TOUCH, B1_TOUCH + 0.15) * lin(t, BACK1, BACK1 + 0.3, 1, 0) : 0;
  const hiYR2 = t >= Y2_TOUCH && t < BACK2 + 0.3 ? lin(t, Y2_TOUCH, Y2_TOUCH + 0.15) * lin(t, BACK2, BACK2 + 0.3, 1, 0) : 0;
  const hiBR2 = t >= B2_TOUCH && t < BACK2 + 0.3 ? lin(t, B2_TOUCH, B2_TOUCH + 0.15) * lin(t, BACK2, BACK2 + 0.3, 1, 0) : 0;

  // リーダーが選ぶ：左右の候補（交互に点滅）
  const chooseOn = t >= CHOOSE && t < READ0 + 0.2 ? lin(t, CHOOSE, CHOOSE + 0.3) * lin(t, READ0 - 0.1, READ0 + 0.2, 1, 0) : 0;
  const blink = (k: number) => 0.45 + 0.55 * (0.5 + 0.5 * Math.sin((t - CHOOSE) * 6 + k * Math.PI));
  // まねする側が読む：青から黄への視線、腰・一歩目
  const readGaze = t >= READ0 && t < WIN0 + 0.2 ? lin(t, READ0, READ0 + 0.4) * lin(t, WIN0 - 0.1, WIN0 + 0.2, 1, 0) : 0;
  const hipHi = t >= HIP && t < WIN0 + 0.2 ? lin(t, HIP, HIP + 0.25) * lin(t, WIN0 - 0.1, WIN0 + 0.2, 1, 0) : 0;
  const stepTag = t >= FIRST_STEP && t < WIN0 + 0.2 ? lin(t, FIRST_STEP, FIRST_STEP + 0.25) * lin(t, WIN0 - 0.1, WIN0 + 0.2, 1, 0) : 0;

  // 役割（リーダー／まね）の札。交代で入れ替わる
  const roleOn = t >= HOW0 && t < TALK0 + 0.2 ? lin(t, HOW0 + 0.1, HOW0 + 0.4) * lin(t, TALK0 - 0.1, TALK0 + 0.2, 1, 0) : 0;
  const swapped = t >= SWAP;
  const swapPop = swapped ? Math.min(1, sp(SWAP, 'thud')) : 1;

  // 声かけ：コーチ、足（灰）→ 腰・体の向き（黄）
  const coachOn = t >= TALK0 - 0.1 && t < LVL0 + 0.2 ? Math.min(1, sp(TALK0 + 0.05)) * lin(t, LVL0 - 0.1, LVL0 + 0.2, 1, 0) : 0;
  const feetTag = t >= FEET && t < LVL0 + 0.2 ? lin(t, FEET, FEET + 0.25) * lin(t, LVL0 - 0.1, LVL0 + 0.2, 1, 0) : 0;
  const feetDim = lin(t, BODY, BODY + 0.3, 1, 0.45);
  const bodyHi = t >= BODY && t < LVL0 + 0.2 ? lin(t, BODY, BODY + 0.25) * lin(t, LVL0 - 0.1, LVL0 + 0.2, 1, 0) : 0;
  const talkDir = bodyHi > 0 ? -90 + 30 * Math.sin((t - BODY) * 3.2) * bodyHi : yelDir(t);

  // 発展：方向転換の軌跡、タッチした側で判定
  const lvlTrail = t >= L_GO && t < END + 2 ? lin(t, L_GO, L_GO + 0.2) : 0;
  const turnTag = t >= L_TURN && t < JUDGE + 0.1 ? lin(t, L_TURN, L_TURN + 0.25) * lin(t, JUDGE - 0.1, JUDGE + 0.2, 1, 0) : 0;
  const hiYR3 = t >= L_TOUCH ? lin(t, L_TOUCH, L_TOUCH + 0.15) : 0;
  const hiBR3 = t >= LB_TOUCH ? lin(t, LB_TOUCH, LB_TOUCH + 0.15) : 0;
  const judgeLink = t >= JUDGE ? lin(t, JUDGE, JUDGE + 0.4) : 0;
  const ghostL = t >= L_TURN - 0.2 && t < JUDGE + 0.3 ? lin(t, L_TURN - 0.2, L_TURN) * lin(t, JUDGE, JUDGE + 0.3, 1, 0.0) : 0;
  const timer3On = t >= L_TOUCH ? 1 : 0;
  const timer3U = lin(t, L_TOUCH, L_TOUCH + 1);
  const timer3State = t >= LB_TOUCH ? 'ok' : 'run';

  const endDim = lin(t, END + 0.05, END + 0.4, 1, 0.35);

  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
      <g opacity={enter * endDim}>
        <Area />
        <g opacity={laneDim}>
          <Lane y={Y_BLUE} color={BLUE} on={laneOn} hi={laneHi} />
          <Lane y={Y_YEL} color={C.yellow} on={laneOn} hi={laneHi} />
        </g>
        {/* レーンの横移動（両向き矢印） */}
        {laneArrow > 0 && [Y_BLUE, Y_YEL].map((y, i) => (
          <g key={i} opacity={laneArrow}>
            <Arrow from={{ x: X_MID, y: y + 0 }} to={{ x: X_L, y }} draw={laneArrow} color={i ? C.yellow : '#7FA8FF'} r0={50} r1={40} width={7} />
            <Arrow from={{ x: X_MID, y: y + 0 }} to={{ x: X_R, y }} draw={laneArrow} color={i ? C.yellow : '#7FA8FF'} r0={50} r1={40} width={7} />
          </g>
        ))}
        <Tag p={{ x: X_MID, y: (Y_BLUE + Y_YEL) / 2 }} text="ぶつからない間隔" on={gapTag} color={C.white} size={34} />
        {/* 画面の同じ側（縦の点線） */}
        {sameSide1 > 0 && (
          <g opacity={sameSide1}>
            <line x1={X_L} y1={Y_YEL - 50} x2={X_L} y2={Y_BLUE + 50} stroke={C.white} strokeWidth={6} strokeDasharray="14 12" />
            <Tag p={{ x: X_L + 10, y: (Y_BLUE + Y_YEL) / 2 }} text="同じ側" on={sameSide1} color={C.white} size={34} />
          </g>
        )}
        {judgeLink > 0 && (
          <g opacity={judgeLink}>
            <line x1={X_R} y1={Y_YEL - 50} x2={X_R} y2={Y_BLUE + 50} stroke={C.emerald} strokeWidth={7} strokeDasharray="14 12" />
            <Tag p={{ x: X_R - 40, y: (Y_BLUE + Y_YEL) / 2 }} text="タッチした側" on={judgeLink} color={C.emerald} size={34} />
          </g>
        )}
        {/* フックの視線 */}
        {hookGaze > 0 && (
          <>
            <Arrow from={HOME.yel} to={HOME.blue} draw={hookGaze} color={C.yellow} r0={64} r1={66} />
          </>
        )}
        {/* マーカー */}
        <Marker p={MK.blueL} on={mkOn[0]} hi={hiBL} hiColor={C.emerald} />
        <Marker p={MK.blueR} on={mkOn[1]} hi={Math.max(hiBR2 * 0.9, hiBR3)} hiColor={hiBR3 > 0 ? C.emerald : C.coral} />
        <Marker p={MK.yelL} on={mkOn[0]} hi={hiYL} />
        <Marker p={MK.yelR} on={mkOn[1]} hi={Math.max(hiYR2, hiYR3)} />
        {/* リーダーの候補（左右） */}
        {chooseOn > 0 && (
          <>
            <Arrow from={HOME.yel} to={MK.yelL} draw={1} color={C.yellow} opacity={chooseOn * blink(0)} r0={50} r1={42} />
            <Arrow from={HOME.yel} to={MK.yelR} draw={1} color={C.yellow} opacity={chooseOn * blink(1)} r0={50} r1={42} />
          </>
        )}
        {/* 読む視線（青 → 黄） */}
        <Arrow from={blu} to={yel} draw={readGaze} color={'#7FA8FF'} opacity={readGaze} r0={64} r1={92} />
        {/* 発展：最初に向かった方向（薄い影）と方向転換 */}
        {ghostL > 0 && (
          <g opacity={ghostL * 0.8}>
            <Arrow from={HOME.yel} to={{ x: X_MID - 150, y: Y_YEL }} draw={1} color={C.mute} r0={44} r1={0} width={7} />
          </g>
        )}
        {lvlTrail > 0 && t >= L_TURN && (
          <Arrow from={{ x: X_MID - 150, y: Y_YEL }} to={MK.yelR} draw={lin(t, L_TURN, L_TOUCH)} color={C.yellow} r0={0} r1={44} />
        )}
        {/* タイマー */}
        <Timer p={blu} u={timer1U} on={timer1On} state={timer1State} />
        <Timer p={blu} u={timer2U} on={timer2On} state={timer2State} />
        <Timer p={blu} u={timer3U} on={timer3On * lin(t, END + 0.05, END + 0.3, 1, 0)} state={timer3State} />
        {/* 選手 */}
        <Player p={blu} team="blue" dir={90} opacity={Math.min(1, sp(HOOK0 + 0.05))} />
        <Player p={yel} team="yellow" dir={talkDir} opacity={Math.min(1, sp(HOOK0 + 0.1))} dirHi={Math.max(hipHi, bodyHi)} />
        {/* +1 */}
        <PlusOne p={{ x: X_L + 100, y: Y_BLUE - 40 }} team="blue" u={lin(t, B1_TOUCH, B1_TOUCH + 1.2)} />
        <PlusOne p={{ x: X_R, y: Y_YEL - 80 }} team="yellow" u={lin(t, Y2_LATE, Y2_LATE + 1.2)} />
        <PlusOne p={{ x: X_R - 100, y: Y_BLUE - 40 }} team="blue" u={lin(t, LB_TOUCH, LB_TOUCH + 1.2)} />
        {/* 役割の札 */}
        {roleOn > 0 && (
          <g opacity={roleOn}>
            <Tag p={{ x: blu.x, y: Y_BLUE - 96 }} text={swapped ? 'リーダー' : 'まねする側'} on={swapPop} color={'#7FA8FF'} size={30} />
            <g opacity={1 - stepTag}><Tag p={{ x: yel.x, y: Y_YEL + 100 }} text={swapped ? 'まねする側' : 'リーダー'} on={swapPop} color={C.yellow} size={30} /></g>
          </g>
        )}
        <Tag p={{ x: yel.x + 120, y: Y_YEL - 80 }} text="腰" on={hipHi} color={C.yellow} size={34} />
        <Tag p={{ x: yel.x + 40, y: Y_YEL + 100 }} text="一歩目" on={stepTag} color={C.yellow} size={34} />
        {/* 声かけ */}
        <Coach p={{ x: 150, y: 1030 }} opacity={coachOn} />
        <g opacity={feetDim}>
          <Tag p={{ x: X_MID - 160, y: Y_YEL + 92 }} text="足" on={feetTag} color={C.mute} size={34} />
        </g>
        <Tag p={{ x: X_MID + 170, y: Y_YEL - 84 }} text="腰・体の向き" on={bodyHi} color={C.yellow} size={34} />
        <Tag p={{ x: X_MID - 150, y: Y_YEL + 92 }} text="途中で方向転換" on={turnTag} color={C.yellow} size={32} />
      </g>
    </svg>
  );
};

// スコア（図の外・上）
const Score: React.FC = () => {
  const { t } = useT();
  const on = t >= HOW0 && t < TALK0 + 0.2 ? lin(t, HOW0 + 0.1, HOW0 + 0.4) * lin(t, TALK0 - 0.1, TALK0 + 0.2, 1, 0) : 0;
  if (on <= 0) return null;
  const b = t >= B1_TOUCH ? 1 : 0;
  const y = t >= Y2_LATE ? 1 : 0;
  const bp = t >= B1_TOUCH ? 1 + 0.25 * lin(t, B1_TOUCH, B1_TOUCH + 0.4, 1, 0) : 1;
  const yp = t >= Y2_LATE ? 1 + 0.25 * lin(t, Y2_LATE, Y2_LATE + 0.4, 1, 0) : 1;
  const hiB = t >= RULE_A && t < RULE_B ? 1 : 0;
  const hiY = t >= RULE_B && t < LEADER ? 1 : 0;
  const hiAll = t >= TOTAL && t < TIE + 1.6 ? 1 : 0;
  const box = (label: string, n: number, col: string, pop: number, hi: number) => (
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
    <Abs y={578} center style={{ opacity: on }}>
      <div style={{ display: 'flex', gap: 26, alignItems: 'center' }}>
        {box('黄', y, C.yellow, yp, hiY || hiAll)}
        <Txt size={44} color={C.mute}>{hiAll ? '合計' : '：'}</Txt>
        {box('青', b, '#7FA8FF', bp, hiB || hiAll)}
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
  const a = sp(cue('ドリブル練習の前に', -0.05), 'thud');
  const b = sp(cue('見る練習', -0.05), 'thud');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 10}><Chip bg={C.emerald} size={40} style={{ transform: `scale(${sp(0.1)})`, transformOrigin: 'left center' }}>U7ミラー対決</Chip></Abs>
      <Abs y={SAFE.top + 92}>
        <div style={{ transform: `translateY(${(1 - a) * 30}px)`, opacity: Math.min(1, a) }}>
          <Txt size={80} stroke={9}>ドリブル練習の前に</Txt>
        </div>
        <div style={{ transform: `scale(${b})`, transformOrigin: 'left center' }}>
          <Txt size={150} color={C.yellow} stroke={14}>見る練習</Txt>
        </div>
      </Abs>
    </AbsoluteFill>
  );
};

const Setup: React.FC = () => {
  const op = useSceneOpacity('setup');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="① 配置" chipAt={SET0 + 0.1}>
        <Line at={SET0 + 0.2} y={SAFE.top + 96}><Txt size={70} stroke={8}>2人1組・マーカー4枚</Txt></Line>
        <Line at={SET0 + 0.5} y={SAFE.top + 186}><Txt size={70} stroke={8} color={C.yellow}>ボールなし</Txt></Line>
      </Head>
    </AbsoluteFill>
  );
};

const How: React.FC = () => {
  const op = useSceneOpacity('how');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="② やり方" chipAt={HOW0 + 0.1}>
        <Line at={HOW0 + 0.2} y={SAFE.top + 92} out={RULE_A - 0.1}>
          <div style={{ display: 'flex', gap: 30 }}>
            <Txt size={62} stroke={8} color={C.yellow}>黄＝リーダー</Txt>
          </div>
          <Txt size={62} stroke={8} color={'#7FA8FF'}>青＝まねする側</Txt>
        </Line>
        <Line at={RULE_A - 0.05} y={SAFE.top + 92} out={LEADER - 0.1}>
          <Txt size={62} stroke={8}>1秒以内に触れたら <span style={{ color: '#7FA8FF' }}>青+1</span></Txt>
        </Line>
        <Line at={RULE_B - 0.05} y={SAFE.top + 180} out={LEADER - 0.1}>
          <Txt size={62} stroke={8}>触れなければ <span style={{ color: C.yellow }}>黄+1</span></Txt>
        </Line>
        <Line at={LEADER - 0.05} y={SAFE.top + 92}>
          <Txt size={62} stroke={8} color={C.yellow}>黄＝リーダー</Txt>
          <Txt size={62} stroke={8} color={'#7FA8FF'}>青＝まねする側</Txt>
        </Line>
      </Head>
    </AbsoluteFill>
  );
};

const Win: React.FC = () => {
  const op = useSceneOpacity('win');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="勝ち負け" chipAt={WIN0 + 0.1} chipBg={C.yellow}>
        <Line at={cue('3回で交代', -0.05)} y={SAFE.top + 88}><Txt size={60} stroke={8}>3回で<span style={{ color: C.yellow }}>交代</span></Txt></Line>
        <Line at={TOTAL - 0.05} y={SAFE.top + 166}><Txt size={60} stroke={8}><span style={{ color: C.yellow }}>合計点</span>が多い方の勝ち</Txt></Line>
        <Line at={TIE - 0.05} y={SAFE.top + 244}><Txt size={54} stroke={8} color={C.mute}>同点なら1回ずつ追加</Txt></Line>
      </Head>
    </AbsoluteFill>
  );
};

const Talk: React.FC = () => {
  const op = useSceneOpacity('talk');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Head chip="③ 声かけ" chipAt={TALK0 + 0.1}>
        <Line at={ASK - 0.05} y={SAFE.top + 96}>
          <Txt size={84} stroke={10}>「相手のどこを</Txt>
          <Txt size={84} stroke={10} color={C.yellow} style={{ marginLeft: 40 }}>見たら動けた？」</Txt>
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
        <Line at={L_GO - 0.05} y={SAFE.top + 92} out={cue('得点は、', -0.1)}>
          <Txt size={72} stroke={9}>途中で一度</Txt>
          <Txt size={72} stroke={9} color={C.yellow}>方向を変えてもOK</Txt>
        </Line>
        <Line at={cue('得点は、', -0.05)} y={SAFE.top + 92}>
          <Txt size={72} stroke={9}>得点は</Txt>
          <Txt size={72} stroke={9} color={C.emerald}>タッチした側で判定</Txt>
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

export const Mirror: React.FC = () => {
  ensureFont();
  const { t } = useT();
  const vis = (id: SceneId) => t >= scene(id).start - 0.01 && t < scene(id).end + 0.3;
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <Board />
      <Score />
      {vis('hook') && <Hook />}
      {vis('setup') && <Setup />}
      {vis('how') && <How />}
      {vis('win') && <Win />}
      {vis('talk') && <Talk />}
      {vis('level') && <Level />}
      <Subtitles subs={subs} marks={MARKS} />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};
