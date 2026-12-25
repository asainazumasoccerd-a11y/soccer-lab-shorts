import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Stamp, Txt } from './parts';
import { Marks, Subtitles, Sub } from './Subtitle';
import { Adult, Ball, Bubble, Dot, Field, GOAL, Gaze, PauseMark, Pos, Tag, bubbleW } from './sideline';
import timing from './timing/05-parent-voice.json';

// 5本目「試合中の親の声かけ、NGとOK」
// 平面図：ボールを持った子（黄色）・相手（青）・味方（黄色）、左のサイドライン外に親とコーチ
type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];

const MARKS: Marks = [
  [/声の指示/g, C.coral],
  [/答えを決める/g, C.coral],
  [/認めて/g, C.emerald],
];

// 字幕（＝音声）の時計で動かす。同じ文字列が複数あるときは n 番目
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
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const mix = (a: Pos, b: Pos, u: number): Pos => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });

// ---- 配置 ----
const CHILD0: Pos = { x: 745, y: 1330 };  // ドリブルの始点
const CHILD: Pos = { x: 700, y: 1150 };   // ボールを持って止まる位置
const CHILD2: Pos = { x: 850, y: 1065 };  // 次のプレーへ動き出した先
const OPP: Pos = { x: 790, y: 925 };
const MATE: Pos = { x: 850, y: 1235 };
const GOAL_T: Pos = { x: GOAL.x, y: GOAL.y + 6 };
const PARENT: Pos = { x: 150, y: 1280 };
const COACH: Pos = { x: 150, y: 890 };
const PARENT_HEAD: Pos = { x: 158, y: 1212 };
const STAMP: Pos = { x: 460, y: 1165 };
const ballOf = (p: Pos): Pos => ({ x: p.x - 4, y: p.y - 50 });
const SHOT_END: Pos = { x: 632, y: 770 };

// ---- 主要な時刻（字幕＝音声の時計） ----
const HOOK_SAY = cue('「シュート！」', 0, 0);        // 親の「シュート！」
const HOOK_STOP = HOOK_SAY + 0.18;                   // 足が止まる
const R0 = scene('reason').start;
const SEE_OPP = cue('相手と、');
const SEE_MATE = cue('味方と、');
const SEE_GOAL = cue('ゴールです。');
const OVER = cue('そこに大人の指示');                 // 指示が重なる
const DIM = cue('自分の判断より');                    // 視線が薄れる
const FIRST = cue('声の指示が先に');                  // 声の指示が先に来る → 視線が消える
const NG0 = scene('ng').start;
const NG_B = [cue('「シュート！」', 0, 1), cue('「パス！」'), cue('「下がれ！」')];
const NG_X = NG_B[2] + 0.45;
const CHOOSE = cue('子どもが選ぶ前に');
const DECIDE = cue('大人が答えを決める');
const OK0 = scene('ok').start;
const SHOT = OK0 + 0.12;
const SHOT_DUR = 0.55;
const DONE = cue('終わったプレー');
const OK_B = [cue('「ナイスチャレンジ！」', 0, 0), cue('「次、切り替えよう」')];
const OK_O = OK_B[1] + 0.9;
const ACCEPT = cue('選んだことを認めて');
const MOVE = cue('次のプレーに向かわせます');
const MOVE_DUR = 1.0;
const ROLES0 = scene('roles').start;
const ROLE = [cue('判断は子ども'), cue('指示はコーチ'), cue('応援は親')];
const SUM0 = scene('summary').start;

// 子の位置：ドリブル → 止まる → （OK）動き出す
const childPos = (t: number): Pos => {
  if (t < HOOK_STOP) return mix(CHILD0, CHILD, easeOut(lin(t, 0, HOOK_STOP)));
  if (t < MOVE) return CHILD;
  return mix(CHILD, CHILD2, ease(lin(t, MOVE, MOVE + MOVE_DUR)));
};

// ---------------- 盤面（全シーン共通） ----------------
const Board: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const enter = lin(t, 0, 0.3);
  const dim = lin(t, SUM0, SUM0 + 0.5, 1, 0.35);
  const child = childPos(t);
  const shake = (s: number, amp = 9) => (t > s ? Math.sin((t - s) * 42) * amp * lin(t, s, s + 0.45, 1, 0) : 0);

  // 子が止まった表示：フック → 理由の冒頭で解除 → 「声の指示が先に」で再び → OK の最初で解除
  const pause = t < R0 ? sp(HOOK_STOP + 0.05, 'thud') * lin(t, R0 - 0.2, R0 + 0.1, 1, 0)
    : t < OK0 ? sp(FIRST + 0.35, 'thud')
    : lin(t, OK0, OK0 + 0.15, 1, 0);
  // 止まる瞬間の小さな揺れ
  const stopJolt = shake(HOOK_STOP, 6);

  // 視線ライン（理由）。重なる → 薄れる → 消える
  const gazeOp = t < FIRST ? (t < DIM ? 1 : lin(t, DIM, DIM + 0.4, 1, 0.35)) : lin(t, FIRST, FIRST + 0.45, 0.35, 0);
  const gOpp = lin(t, SEE_OPP, SEE_OPP + 0.35), gMate = lin(t, SEE_MATE, SEE_MATE + 0.35), gGoal = lin(t, SEE_GOAL, SEE_GOAL + 0.35);
  const reasonOn = t >= R0 && t < NG0 + 0.3 ? 1 : 0;
  const tagOp = gazeOp * reasonOn;
  // NG：子が選ぶ前の選択肢（灰色の視線）→ 大人の答えが先に来る
  const chooseOp = t >= CHOOSE && t < OK0 + 0.3 ? lin(t, CHOOSE, CHOOSE + 0.35) * lin(t, DECIDE, DECIDE + 0.5, 1, 0.3) * lin(t, OK0, OK0 + 0.25, 1, 0) : 0;
  const ngCoverOp = lin(t, OK0, OK0 + 0.25, 1, 0);

  // フック・理由の「シュート！」吹き出し（同じ位置）
  const HB = { x: 228, y: 958, size: 72 };
  const hookP = t < R0 ? sp(HOOK_SAY - 0.05, 'thud') * lin(t, R0 - 0.25, R0, 1, 0) : sp(OVER + 0.05, 'thud') * lin(t, NG0 - 0.1, NG0 + 0.2, 1, 0);
  const hookShake = t < R0 ? shake(HOOK_SAY) : shake(OVER + 0.05);
  const grow = t < R0 ? 1 : 1 + 0.1 * ease(lin(t, DIM, DIM + 0.5));
  // 「声の指示が先に来る」：吹き出しから子への矢印（コーラル）
  const hbRight: Pos = { x: HB.x + bubbleW('シュート！', HB.size) - 10, y: HB.y + 60 };
  const firstArrow = t >= FIRST && t < NG0 + 0.2 ? lin(t, FIRST, FIRST + 0.4) * lin(t, NG0 - 0.1, NG0 + 0.2, 1, 0) : 0;

  // NG の吹き出し（3つ）
  const NGX = 90, NGY = [690, 822, 954], NGS = 60;
  const ngP = NG_B.map((s) => (t < OK0 + 0.3 ? sp(s - 0.04, 'thud') : 0));
  const ngText = ['シュート！', 'パス！', '下がれ！'];
  const decideArrow = t >= DECIDE && t < OK0 + 0.3 ? lin(t, DECIDE, DECIDE + 0.45) * ngCoverOp : 0;
  const xP = t < OK0 + 0.3 ? sp(NG_X, 'thud') * ngCoverOp : 0;

  // OK：シュート（終わったプレー）→ 吹き出し → ○ → 動き出す
  const shotU = lin(t, SHOT, SHOT + SHOT_DUR);
  const ballP = t < SHOT ? ballOf(child) : mix(ballOf(CHILD), SHOT_END, easeOut(shotU));
  const ballOp = t < SHOT ? 1 : lin(t, SHOT + SHOT_DUR - 0.15, SHOT + SHOT_DUR + 0.25, 1, 0);
  const okEnd = lin(t, ROLES0, ROLES0 + 0.3, 1, 0);
  const trailOp = t >= SHOT ? okEnd : 0;
  const trailCol = t < DONE ? C.white : C.mute;
  const OKX = 80, OKY = [760, 900], OKS = 54;
  const okP = OK_B.map((s) => (t >= OK0 ? sp(s - 0.04, 'thud') * okEnd : 0));
  const okText = ['ナイスチャレンジ！', '次、切り替えよう'];
  const oP = t >= OK0 ? sp(OK_O, 'thud') * okEnd : 0;
  const acceptRing = t >= ACCEPT ? sp(ACCEPT + 0.05) * okEnd : 0;
  const moveArrow = t >= MOVE ? lin(t, MOVE, MOVE + MOVE_DUR) * okEnd : 0;
  const okDimBubbles = lin(t, MOVE, MOVE + 0.4, 1, 0.55);

  // 役割：コーチ登場と、子・コーチ・親の輪
  const coachOn = t >= ROLES0 - 0.1 ? sp(ROLES0 + 0.05) : 0;
  const ringCol = [C.yellow, C.white, C.emerald];
  const roleRing = ROLE.map((s, i) => (t >= ROLES0 ? sp(s - 0.05) * lin(t, SUM0, SUM0 + 0.3, 1, 0) : 0) * (i < 3 ? 1 : 0));
  const ringPos = [child, COACH, PARENT];

  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
      <g opacity={dim * enter}>
        <Field />
        {/* 終わったプレー（シュートの軌跡） */}
        {trailOp > 0 && (() => {
          const a = ballOf(CHILD), b = mix(a, SHOT_END, easeOut(shotU));
          return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={trailCol} strokeWidth={7} strokeDasharray="16 13" strokeLinecap="round" opacity={0.75 * trailOp} />;
        })()}
        {/* 動き出し */}
        {moveArrow > 0 && <Gaze from={CHILD} to={CHILD2} draw={moveArrow} color={C.emerald} r0={40} r1={40} />}
        {/* 視線ライン（理由） */}
        {reasonOn > 0 && (
          <>
            <Gaze from={CHILD} to={OPP} draw={gOpp} opacity={gazeOp} />
            <Gaze from={CHILD} to={MATE} draw={gMate} opacity={gazeOp} />
            <Gaze from={CHILD} to={GOAL_T} draw={gGoal} opacity={gazeOp} r1={24} />
          </>
        )}
        {/* NG：子の選択肢（灰色） */}
        {chooseOp > 0 && (
          <>
            <Gaze from={CHILD} to={OPP} draw={1} color={C.mute} opacity={chooseOp} />
            <Gaze from={CHILD} to={MATE} draw={1} color={C.mute} opacity={chooseOp} />
            <Gaze from={CHILD} to={GOAL_T} draw={1} color={C.mute} opacity={chooseOp} r1={24} />
          </>
        )}
        <Dot p={OPP} team="blue" />
        <Dot p={MATE} team="yellow" />
        {/* 役割の輪 */}
        {roleRing.map((r, i) => r > 0 && (
          <circle key={i} cx={ringPos[i].x} cy={ringPos[i].y + (i === 0 ? 0 : -14)} r={(i === 0 ? 50 : 60) + 6 * (1 - r)} fill="none" stroke={ringCol[i]} strokeWidth={8} opacity={Math.min(1, r)} />
        ))}
        {acceptRing > 0 && <circle cx={child.x} cy={child.y} r={50 + 6 * (1 - acceptRing)} fill="none" stroke={C.emerald} strokeWidth={8} opacity={Math.min(1, acceptRing)} />}
        <g transform={`translate(${stopJolt} 0)`}>
          <Dot p={child} team="yellow" />
        </g>
        <Ball p={ballP} opacity={ballOp} />
        <PauseMark p={{ x: child.x + 44, y: child.y - 52 }} on={pause} />
        {/* 目標ラベル */}
        <Tag p={{ x: OPP.x, y: OPP.y - 66 }} text="相手" on={gOpp * tagOp} />
        <Tag p={{ x: MATE.x - 8, y: MATE.y + 70 }} text="味方" on={gMate * tagOp} />
        <Tag p={{ x: GOAL.x, y: GOAL.y - 66 }} text="ゴール" on={gGoal * tagOp} />
        {/* サイドライン外の大人 */}
        <Adult p={COACH} label="コーチ" color={C.navy3} opacity={coachOn} />
        <Adult p={PARENT} label="親" />

        {/* フック・理由の「シュート！」 */}
        <Bubble x={HB.x} y={HB.y} text="シュート！" size={HB.size} fill={C.coral} color={C.white} p={hookP} tail={PARENT_HEAD} shake={hookShake} grow={grow} />
        {firstArrow > 0 && <Gaze from={hbRight} to={child} draw={firstArrow} color={C.coral} r0={0} r1={44} />}

        {/* NG の吹き出し */}
        {ngText.map((s, i) => (
          <Bubble key={i} x={NGX} y={NGY[i]} text={s} size={NGS} fill={C.coral} color={C.white} p={ngP[i] * ngCoverOp}
            tail={i === 2 ? PARENT_HEAD : { x: NGX + 30, y: NGY[i] + 118 }} shake={shake(NG_B[i])} />
        ))}
        {decideArrow > 0 && <Gaze from={{ x: NGX + bubbleW('シュート！', NGS), y: NGY[0] + 50 }} to={child} draw={decideArrow} color={C.coral} r0={4} r1={46} />}
        <Stamp ok={false} x={STAMP.x} y={STAMP.y} r={64} p={xP} />

        {/* OK の吹き出し */}
        {okText.map((s, i) => (
          <Bubble key={i} x={OKX} y={OKY[i]} text={s} size={OKS} fill={C.emerald} color={C.navy} p={okP[i]} opacity={okDimBubbles}
            tail={i === 1 ? PARENT_HEAD : { x: OKX + 30, y: OKY[i] + 112 }} />
        ))}
        <Stamp ok x={STAMP.x} y={STAMP.y} r={60} p={oP} />
      </g>
    </svg>
  );
};

// ---------------- 1. フック ----------------
const Hook: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('hook');
  const a = sp(cue('その声で', -0.05), 'thud');
  const b = sp(cue('子どもの足が止まる', 0.05), 'thud');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 10}><Chip bg={C.emerald} size={36} style={{ transform: `scale(${sp(0.1)})`, transformOrigin: 'left center' }}>少年サッカー</Chip></Abs>
      <Abs y={SAFE.top + 78}>
        <div style={{ transform: `translateY(${(1 - a) * 30}px)`, opacity: a }}>
          <Txt size={84} stroke={9}>その声で</Txt>
        </div>
        <div style={{ transform: `scale(${b})`, transformOrigin: 'left center' }}>
          <Txt size={128} color={C.yellow} stroke={12}>足が止まる？</Txt>
        </div>
      </Abs>
    </AbsoluteFill>
  );
};

// ---------------- 2. 理由 ----------------
const Reason: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('reason');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 10}><Chip bg={C.emerald} size={40} style={{ transform: `scale(${sp(R0 + 0.15)})`, transformOrigin: 'left center' }}>理由</Chip></Abs>
    </AbsoluteFill>
  );
};

// NG / OK の見出し（チップ＋2行）
const VerdictHead: React.FC<{ ok: boolean; chipAt: number; headAt: number; l1: string; l2: string }> = ({ ok, chipAt, headAt, l1, l2 }) => {
  const sp = useSpring();
  const chip = sp(chipAt, 'thud');
  const head = sp(headAt, 'thud');
  const col = ok ? C.emerald : C.coral;
  return (
    <>
      <Abs y={SAFE.top + 10}>
        <div style={{ transform: `scale(${chip})`, transformOrigin: 'left center' }}>
          <Chip bg={col} color={ok ? C.navy : C.white} size={52}>{ok ? '○ OK' : '× NG'}</Chip>
        </div>
      </Abs>
      <Abs y={SAFE.top + 104}>
        <div style={{ transform: `translateY(${(1 - head) * 26}px)`, opacity: Math.min(1, head) }}>
          <Txt size={84} stroke={9}>{l1}</Txt>
          <Txt size={84} stroke={9} color={C.yellow}>{l2}</Txt>
        </div>
      </Abs>
    </>
  );
};

// ---------------- 3. NG ----------------
const Ng: React.FC = () => {
  const op = useSceneOpacity('ng');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <VerdictHead ok={false} chipAt={cue('NGは、', -0.05)} headAt={cue('判断の答えを言う', -0.05)} l1="判断の答えを" l2="言う声かけ" />
    </AbsoluteFill>
  );
};

// ---------------- 4. OK ----------------
const Ok: React.FC = () => {
  const op = useSceneOpacity('ok');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <VerdictHead ok chipAt={cue('OKは、', -0.05)} headAt={cue('終わったプレー', -0.05)} l1="終わったプレーへの" l2="声かけ" />
    </AbsoluteFill>
  );
};

// ---------------- 5. 役割 ----------------
const Roles: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('roles');
  const chip = sp(cue('役割は3つ', -0.05), 'thud');
  const rows: [string, string, string][] = [['判断は', '子ども', C.yellow], ['指示は', 'コーチ', C.white], ['応援は', '親', C.emerald]];
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 10}>
        <div style={{ transform: `scale(${chip})`, transformOrigin: 'left center' }}>
          <Chip bg={C.emerald} size={44}>役割は3つ</Chip>
        </div>
      </Abs>
      {rows.map(([a, b, col], i) => {
        const p = sp(ROLE[i] - 0.05, 'thud');
        // 読み上げ中の行を強調し、読み終えた行は少し下げる（最後は3つとも残す）
        const cur = t >= ROLE[i] && (i === 2 || t < ROLE[i + 1]);
        const settled = i < 2 && t >= ROLE[i + 1] && t < ROLE[2] + 0.9;
        return (
          <Abs key={i} y={SAFE.top + 96 + i * 104} style={{ opacity: Math.min(1, p) * (settled ? 0.5 : 1) }}>
            <div style={{
              display: 'flex', alignItems: 'baseline', gap: 10, transform: `translateX(${(1 - p) * -30}px) scale(${cur ? 1.04 : 1})`, transformOrigin: 'left center',
              borderLeft: `14px solid ${col}`, paddingLeft: 22,
            }}>
              <Txt size={78} stroke={9}>{a}</Txt>
              <Txt size={78} stroke={9} color={col}>{b}</Txt>
            </div>
          </Abs>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------------- 6. まとめ ----------------
const Summary: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('summary');
  const chip = sp(SUM0 + 0.15, 'thud');
  const no = sp(cue('「シュート！」より', -0.05), 'thud');
  const strike = lin(t, cue('「シュート！」より', 0.55), cue('「シュート！」より', 0.9));
  const main = sp(cue('「ナイスチャレンジ！」', -0.05, 1), 'thud');
  const subBtn = sp(T.sentences[T.sentences.length - 1].end + 0.1, 'thud');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 10} style={{ opacity: chip }}>
        <Chip bg={C.emerald} size={40}>声かけ</Chip>
      </Abs>
      <Abs y={SAFE.top + 92}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'baseline', opacity: no * (1 - 0.15 * main), transform: `translateY(${(1 - no) * 24}px)` }}>
          <div style={{ position: 'relative' }}>
            <Txt size={74} color={C.mute} stroke={8}>『シュート！』</Txt>
            <div style={{ position: 'absolute', left: 0, top: 44, height: 10, width: `${strike * 100}%`, background: C.coral, borderRadius: 5 }} />
          </div>
          <Txt size={74} stroke={8}>より</Txt>
        </div>
        <div style={{ transform: `scale(${main})`, transformOrigin: 'left center', marginTop: 10 }}>
          <Txt size={116} color={C.yellow} stroke={13}>『ナイス</Txt>
          <Txt size={116} color={C.yellow} stroke={13} style={{ marginLeft: 36 }}>チャレンジ！』</Txt>
        </div>
      </Abs>
      <Abs y={1110} center style={{ opacity: subBtn, transform: `scale(${0.7 + 0.3 * subBtn})` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, background: C.coral, borderRadius: 60, padding: '20px 44px' }}>
          <svg width={54} height={54} viewBox="0 0 54 54"><circle cx={27} cy={27} r={25} fill={C.white} /><path d="M 21 15 L 39 27 L 21 39 Z" fill={C.coral} /></svg>
          <Txt size={58} color={C.white}>チャンネル登録</Txt>
        </div>
        <Txt size={34} weight={700} color={C.white} style={{ marginTop: 16 }}>サッカー指導者ラボ</Txt>
      </Abs>
    </AbsoluteFill>
  );
};

export const ParentVoice: React.FC = () => {
  ensureFont();
  const { t } = useT();
  const vis = (id: SceneId) => t >= scene(id).start - 0.01 && t < scene(id).end + 0.3;
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <Board />
      {vis('hook') && <Hook />}
      {vis('reason') && <Reason />}
      {vis('ng') && <Ng />}
      {vis('ok') && <Ok />}
      {vis('roles') && <Roles />}
      {vis('summary') && <Summary />}
      <Subtitles subs={subs} marks={MARKS} />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};
