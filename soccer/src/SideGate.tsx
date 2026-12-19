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

// 冒頭の説明（試合での失敗 → この練習のねらい）：相手が正面に寄ってきたのに直進 → 取られる → 空いた逆へ
const WHY0 = scene('why').start;
const FAIL0 = cue('正面に来た相手に');
const H_STEAL = cue('ボールを取られる', 0.05);
const PURP = cue('この練習のねらいは');
const SEE = cue('相手を見て、');
const H_ALT = cue('空いた逆へ運ぶ', -0.1);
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
  // 冒頭の説明：直進
  [FAIL0 + 0.2, 1.8, { x: 495, y: 1075 }],
  [PURP + 0.05, RESET, { x: 495, y: 1180 }],
  [SET0 + 0.05, RESET, HOME_A],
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
  [FAIL0 + 0.3, 1.5, { x: 520, y: 1012 }],
  [PURP + 0.05, RESET, { x: 548, y: 1000 }],
  [SET0 + 0.05, RESET, HOME_D],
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
const OWN: [number, number][] = [[H_STEAL, 1], [PURP + 0.05, 0], [STEAL2, 1], [TALK0 + 0.02, 0], [STOLE + 0.1, 1], [LVL0 + 0.02, 0]];
const ownerU = (t: number) => {
  let u = 0;
  let prev = 0;
  for (const [s, o] of OWN) { if (t < s) break; u = prev + (o - prev) * lin(t, s, s + 0.15); prev = o; }
  return u;
};
// 選手の向き：移動中は進行方向（戻る動きを除く）、止まっているときは相手の方
const RESETS = [PURP + 0.05, SET0 + 0.05, HOW2 + 0.02, TALK0 + 0.02, LVL0 + 0.02];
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

  // フック
  const hookX = win(t, H_STEAL + 0.05, PURP);
  const hookAlt = win(t, H_ALT, SET0);
  const straightTag = win(t, FAIL0 + 0.5, H_STEAL + 0.4);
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
  const gaze = Math.max(win(t, LOOK, STOLE), win(t, SEE, SET0));
  const tagLook = win(t, LOOK2, STOLE);
  const ctrArrow = win(t, ASK2B - 0.2, LVL0);
  const coachOn = t >= TALK0 - 0.1 && t < LVL0 + 0.25 ? Math.min(1, sp(TALK0 + 0.05)) * lin(t, LVL0, LVL0 + 0.25, 1, 0) : 0;
  // 発展
  const narrowOn = win(t, NARROW, END + 3);

  // 勝ち負けの場面・終わりは図を暗く
  const dim = Math.min(lin(t, WIN0, WIN0 + 0.3, 1, 0.3) + lin(t, TALK0 - 0.1, TALK0 + 0.2, 0, 0.7), lin(t, END + 0.05, END + 0.4, 1, 0.35));
  const enter = lin(t, 0, 0.3);

  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
      <g opacity={enter * dim}>
        <Area />
        {/* 門 */}
        <Gate x={GATE_L} y={GATE_Y} half={half} color={C.emerald} on={gL} hi={Math.max(hiL, hiSetup)} />
        <Gate x={GATE_R} y={GATE_Y} half={half} color={C.emerald} on={gR} hi={hiSetup} />
        <Gate x={GATE_C} y={COUNTER_Y} color={C.coral} on={gC} hi={Math.max(hiC, hiCtrSetup)} />
        {/* 軌跡 */}
        <Trail p0={HOME_A} segs={A_SEGS} from={FAIL0 + 0.2} to={Math.min(t, FAIL0 + 2.0)} color={C.coral} opacity={win(t, FAIL0 + 0.2, PURP)} />
        <Trail p0={HOME_A} segs={A_SEGS} from={A_CUT} to={Math.min(t, A_CUT + 1.8)} color={C.yellow} opacity={win(t, A_CUT, HOW2)} />
        <Trail p0={HOME_D} segs={D_SEGS} from={D_RUN} to={Math.min(t, D_RUN + 2.3)} color={LBLUE} opacity={win(t, D_RUN, WIN0)} />
        <Trail p0={HOME_A} segs={A_SEGS} from={L_RUN} to={Math.min(t, L_RUN + 1.65)} color={C.yellow} opacity={win(t, L_RUN, END + 3)} />
        {/* フック：逆（空いた側）への曲線 */}
        {hookAlt > 0 && (
          <g opacity={hookAlt}>
            <path d="M 468 1165 Q 300 1150 290 900" fill="none" stroke={C.yellow} strokeWidth={9} strokeDasharray="18 12" strokeLinecap="round"
              strokeDashoffset={0} pathLength={1} style={{ strokeDasharray: `${lin(t, H_ALT, H_ALT + 0.45)} 1` }} />
            <path d="M 290 878 L 272 914 L 308 914 Z" fill={C.yellow} opacity={lin(t, H_ALT + 0.35, H_ALT + 0.45)} />
          </g>
        )}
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
        <Stamp ok={false} x={590} y={1110} r={46} p={hookX ? Math.min(1, sp(H_STEAL + 0.05)) * hookX : 0} />
        <PlusOne p={{ x: GATE_L + 140, y: GATE_Y - 10 }} team="yellow" u={lin(t, GOAL1, GOAL1 + 1.3)} />
        <PlusOne p={{ x: GATE_C + 160, y: COUNTER_Y - 30 }} team="blue" u={lin(t, GOAL2, GOAL2 + 1.3)} />
        {/* 札 */}
        <Tag p={{ x: 640, y: 1170 }} text="まっすぐ" on={straightTag} color={C.coral} size={32} />
        <Tag p={{ x: 335, y: 1040 }} text="逆" on={hookAlt} color={C.yellow} size={44} />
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
  const c1 = sp(WHY0 + 0.1, 'thud');
  const c2 = sp(PURP - 0.05, 'thud');
  const dim1 = lin(t, PURP - 0.05, PURP + 0.25, 1, 0.45);
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 10}>
        <div style={{ transform: `scale(${c1})`, transformOrigin: 'left center', opacity: dim1 }}>
          <Chip bg={C.coral} color={C.white} size={56}>試合でよくある失敗</Chip>
        </div>
      </Abs>
      {t >= PURP - 0.05 && (
        <>
          <Abs y={SAFE.top + 104} x={SAFE.left + 40}>
            <Txt size={56} color={C.mute} style={{ opacity: Math.min(1, c2) }}>↓</Txt>
          </Abs>
          <Abs y={SAFE.top + 178}>
            <div style={{ transform: `scale(${c2})`, transformOrigin: 'left center' }}>
              <Chip bg={C.emerald} size={56}>この練習のねらい</Chip>
            </div>
          </Abs>
        </>
      )}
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

