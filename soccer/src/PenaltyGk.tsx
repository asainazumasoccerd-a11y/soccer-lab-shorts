import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Stamp, Txt } from './parts';
import { Marks, Subtitles, Sub } from './Subtitle';
import { Tag } from './eightPitch';
import { Arrow, Cam, FOOT, Foot, GoalField, GoalFront, MARK, Man, P, PBall, X, ahead, at, behind, mix, onLine } from './penaltyPitch';
import timing from './timing/15-penalty-gk.json';

// 15本目「ペナルティーキック、キーパーはどこまで出られる？」
// フック（蹴られる前に前へ＝反則）→ クイズ（正面図＋平面図）→ 答え（蹴られる瞬間まで前は×）
// → 片足の条件・引用（触れている／真上／後方）→ 両足とも前は反則 → 蹴られた後は前に出てよい → まとめ → 予告

type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];
const MARKS: Marks = [[/片足の一部/g, C.yellow], [/真上/g, C.yellow], [/後方/g, C.yellow], [/触れて/g, C.yellow], [/セーブしに行ってよい/g, C.emerald]];

type SceneId = keyof Timing['scenes'];
const cue = (id: SceneId, contains: string, offset = 0) => {
  const s = subs.find((x) => x.scene === id && x.text.includes(contains));
  if (!s) throw new Error(`cue not found: ${id} ${contains}`);
  return s.start + offset;
};
const scene = (id: SceneId) => T.scenes[id];
const ORDER = T.sceneOrder as SceneId[];
const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

const LAST = T.sentences[T.sentences.length - 1];
const END_AT = LAST.end + 0.1; // 末尾2秒：シリーズ番号＋次回予告
const H_OUT = cue('hook', '前に出たら', -0.1);
const H_NG = cue('hook', '反則です', -0.05);
const Q0 = scene('question').start;
const Q_GK = cue('question', 'キーパーは');
const Q_HOW = cue('question', 'どこまで');
const A0 = scene('answer').start;
const A_UNTIL = cue('answer', '蹴られる瞬間まで');
const A_NO = cue('answer', '前に出られない');
const F0 = scene('feet').start;
const F_PART = cue('feet', '片足の一部');
const F_TOUCH = cue('feet', '触れているか');
const F_OVER = cue('feet', '真上か');
const F_BACK = cue('feet', '後方に');
const N0 = scene('ng').start;
const N_BOTH = cue('ng', '両足が');
const N_NG = cue('ng', '反則');
const R0 = scene('after').start;
const R_KICK = cue('after', '蹴られた後', 0.55);
const R_GO = cue('after', '前に出て');
const Z0 = scene('summary').start;
const Z_GO = cue('summary', 'ボールが蹴られて');

const useSceneOpacity = (id: SceneId) => {
  const { t } = useT();
  const s = scene(id);
  const first = id === ORDER[0], last = id === ORDER[ORDER.length - 1];
  return Math.min(first ? 1 : lin(t, s.start, s.start + 0.25), last ? 1 : lin(t, s.end - 0.05, s.end + 0.15, 1, 0));
};
const SceneBox: React.FC<{ id: SceneId; children: React.ReactNode }> = ({ id, children }) => {
  const { t } = useT();
  const op = useSceneOpacity(id);
  if (t < scene(id).start - 0.01 || t > scene(id).end + 0.2) return null;
  return <AbsoluteFill style={{ opacity: op }}>{children}</AbsoluteFill>;
};
const Abs: React.FC<{ x?: number; y: number; w?: number; center?: boolean; children: React.ReactNode; style?: React.CSSProperties }> = ({ x = SAFE.left, y, w = SAFE.right - SAFE.left, center, children, style }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: w, display: 'flex', flexDirection: 'column', alignItems: center ? 'center' : 'flex-start', ...style }}>{children}</div>
);
const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>{children}</svg>
);
const Head: React.FC<{ chip: string; chipBg?: string; chipColor?: string; t0: number; t1: number; t2: number; l1: string; l2: string; c2?: string; s1?: number; s2?: number }> = ({
  chip, chipBg = C.emerald, chipColor, t0, t1, t2, l1, l2, c2 = C.yellow, s1 = 80, s2 = 124,
}) => {
  const sp = useSpring();
  const a = sp(t1, 'thud');
  return (
    <>
      <Abs y={SAFE.top + 10}><Chip bg={chipBg} color={chipColor} size={40} style={{ transform: `scale(${sp(t0)})`, transformOrigin: 'left center' }}>{chip}</Chip></Abs>
      <Abs y={SAFE.top + 82}>
        <div style={{ transform: `translateY(${(1 - a) * 30}px)`, opacity: Math.min(1, a) }}><Txt size={s1} stroke={8}>{l1}</Txt></div>
        <div style={{ transform: `scale(${Math.min(1.06, sp(t2, 'thud'))})`, transformOrigin: 'left center' }}><Txt size={s2} color={c2} stroke={12}>{l2}</Txt></div>
      </Abs>
    </>
  );
};

// 出典・引用
const SOURCE_LINES = ['出典：JFAサッカー競技規則2026/27', '第14条『ペナルティーキック』'];
const QUOTE_LINES = ['「少なくとも片足の一部を', 'ゴールラインに触れさせているか、', 'ゴールラインの上方、または後方に」'];
const Source: React.FC<{ center?: boolean; size?: number }> = ({ center, size = 32 }) => (
  <div style={{ textAlign: center ? 'center' : 'left' }}>
    {SOURCE_LINES.map((l) => <Txt key={l} size={size} weight={700} color="#C9D4E5" style={{ lineHeight: 1.35 }}>{l}</Txt>)}
  </div>
);

// ---- 図 ----
const WIDE: Cam = { x0: 495, y0: 755, s: 47 };   // ゴールライン〜ペナルティーマークの手前
const R = 42;                                     // GK の円
const spot = at(WIDE, { x: 0, y: MARK });
const lineY = WIDE.y0;
const GK_Y = lineY - 4;                           // ライン上
const Note: React.FC<{ x: number; y: number; k: number; children: string; size?: number; color?: string }> = ({ x, y, k, children, size = 34, color = C.white }) => (
  <text x={x} y={y} textAnchor="middle" fontFamily="NotoSansJP" fontWeight={800} fontSize={size} fill={color} stroke={C.navy} strokeWidth={8} paintOrder="stroke" opacity={k}>{children}</text>
);

// フック：キッカーが蹴る前に GK がラインから前へ
const HookFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const out = ease(lin(t, H_OUT, H_OUT + 0.55));
  const gy = GK_Y + out * 150;
  const run = lin(t, 0, H_OUT + 0.5);
  return (
    <GoalField cam={WIDE} lineHi={0.35 + 0.25 * Math.sin(t * 8)}>
      {out > 0 && <circle cx={495} cy={GK_Y} r={R} fill="none" stroke={C.white} strokeWidth={5} strokeDasharray="13 10" opacity={0.7} />}
      <Man x={495 - 70 + 24 * run} y={spot.y + 104 - 26 * run} team="kicker" />
      <PBall x={spot.x} y={spot.y} />
      <Tag x={spot.x + 205} y={spot.y} p={sp(0.3)} text="まだ蹴る前" bg={C.white} fg={C.navy} size={42} />
      <Man x={495} y={gy} ring={out > 0.3 ? C.coral : undefined} />
      <X x={495 + 130} y={gy + 4} k={sp(H_NG, 'thud')} r={50} />
    </GoalField>
  );
};

// クイズ：ゴール正面図と平面図を同じ幅でそろえる
const Q_S = 100;
const QUEST: Cam = { x0: 495, y0: 1080, s: Q_S };
const QuestionFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const sway = 26 * Math.sin((t - Q0) * 3.2);
  const g = lin(t, Q_HOW - 0.1, Q_HOW + 0.7);
  return (
    <>
      <GoalField cam={QUEST} lineHi={0.4 * lin(t, Q_GK, Q_GK + 0.3)}>
        {[-1.6, 0, 1.6].map((dx, i) => <Arrow key={i} x={495 + sway + dx * 70} y1={1080 + 62} y2={1080 + 62 + g * [90, 160, 90][i]} color={C.yellow} w={13} dash />)}
        <Man x={495 + sway} y={1076} r={48} />
        <Note x={495} y={1375} k={Math.min(1, sp(Q_HOW + 0.35, 'thud'))} size={92} color={C.yellow}>？</Note>
        <Tag x={190} y={1190} p={1} text="真上から" bg={C.navy} fg={C.white} size={34} />
      </GoalField>
      <g clipPath="url(#qtop)">
        <GoalFront x0={495} yb={905} s={Q_S} sway={sway} />
        <Tag x={236} y={712} p={1} text="正面から" bg={C.navy} fg={C.white} size={34} />
      </g>
      <rect x={70} y={930} width={850} height={8} fill={C.navy} />
      <defs><clipPath id="qtop"><rect x={0} y={600} width={1080} height={330} /></clipPath></defs>
    </>
  );
};

// 答え：蹴られる瞬間まで、ラインの前は入れない
const AnswerFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const z = lin(t, A_NO - 0.1, A_NO + 0.25);
  const run = lin(t, A0, scene('answer').end);
  const push = 1 - Math.abs(2 * lin(t, A_NO, A_NO + 0.5) - 1);
  const gx = 495 + 60 * Math.sin((t - A0) * 2.4);
  return (
    <GoalField cam={WIDE} lineHi={0.55 + 0.35 * Math.sin(t * 7)}>
      <rect x={WIDE.x0 - 3.66 * WIDE.s} y={lineY} width={7.32 * WIDE.s} height={5.5 * WIDE.s} fill={C.coral} opacity={0.4 * z} />
      <Arrow x={gx} y1={lineY + 46} y2={lineY + 46 + 116 * z} color={C.coral} w={14} />
      <X x={gx} y={lineY + 118} k={sp(A_NO + 0.25, 'thud')} r={44} />
      <Man x={495 - 70 + 40 * run} y={spot.y + 104 - 40 * run} team="kicker" />
      <PBall x={spot.x} y={spot.y} />
      <Tag x={spot.x + 225} y={spot.y} p={sp(A_UNTIL, 'thud')} text="蹴る瞬間まで" bg={C.white} fg={C.navy} size={42} />
      <Man x={gx} y={GK_Y + 5 * push} ring={C.emerald} />
      <Tag x={760} y={lineY - 62} p={sp(A_UNTIL + 0.15, 'thud')} text="ライン上で待つ" bg={C.emerald} fg={C.navy} size={36} />
    </GoalField>
  );
};

// 片足の条件：3つの列（触れている／真上／後方）。もう片方の足は前にあってもよい
const FS = 560;
const COLS = [212, 495, 778];
const FEET: Cam = { x0: 495, y0: 985, s: FS };
const colP = (i: number, dx: number, y: number): P => ({ x: (COLS[i] - 495 + dx) / FS, y });
const OKS = [
  { p: onLine(colP(0, -52, 0.06)), other: ahead(colP(0, 56, 0.34)), label: '触れている', at: F_TOUCH, lift: 0 },
  { p: onLine(colP(1, -52, -0.06)), other: ahead(colP(1, 56, 0.34)), label: '真上', at: F_OVER, lift: 1 },
  { p: behind(colP(2, -52, -0.29)), other: ahead(colP(2, 56, 0.3)), label: '後方', at: F_BACK, lift: 0 },
];
const FeetFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  return (
    <GoalField cam={FEET} posts={false} lineHi={0.35 * lin(t, F_TOUCH - 0.2, F_TOUCH + 0.2)}>
      {[353, 636].map((x) => <line key={x} x1={x} x2={x} y1={600} y2={1440} stroke={C.navy} strokeWidth={8} />)}
      <Tag x={495} y={1355} p={sp(F0 + 0.25) * lin(t, F_TOUCH - 0.25, F_TOUCH - 0.05, 1, 0)} text="足を真上から見た図（下が前）" bg={C.white} fg={C.navy} size={38} />
      {OKS.map((o, i) => {
        const k = sp(o.at, 'thud');
        const on = lin(t, o.at, o.at + 0.15);
        const lift = o.lift * lin(t, o.at, o.at + 0.25);
        const appear = lin(t, F_PART + i * 0.12, F_PART + 0.25 + i * 0.12);
        return (
          <g key={i} opacity={0.25 * appear + 0.75 * Math.max(on, appear * 0.6)}>
            <Foot cam={FEET} p={o.other} color="#8C9BB5" opacity={0.75} />
            <Foot cam={FEET} p={o.p} color={on > 0.5 ? C.emerald : C.white} lift={lift} flip />
            <Tag x={COLS[i]} y={678} p={k} text={o.label} bg={C.emerald} fg={C.navy} size={i === 0 ? 42 : 50} />
            <Stamp ok x={COLS[i]} y={1350} r={38} p={k} />
          </g>
        );
      })}
    </GoalField>
  );
};

// 反則：片足が残る＝OK ／ 両足とも前＝反則
const NS = 600;
const NGC: Cam = { x0: 495, y0: 885, s: NS };
const half = (cx: number, dx: number, y: number): P => ({ x: (cx - 495 + dx) / NS, y });
const N_OKF = onLine(half(282, -62, 0.05)), N_OKO = ahead(half(282, 62, 0.33));
const N_F = [ahead(half(708, -62, 0.25)), ahead(half(708, 62, 0.35))];
const N_S = [onLine(half(708, -62, 0.02)), onLine(half(708, 62, 0.02))];
const NgFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const u = ease(lin(t, N_BOTH, N_BOTH + 0.5));
  const gap = lin(t, N_BOTH + 0.5, N_BOTH + 0.75);
  const ng = sp(N_NG, 'thud'), ok = sp(N0 + 0.7, 'thud');
  const f = N_F.map((p, i) => mix(N_S[i], p, u));
  return (
    <GoalField cam={NGC} posts={false}>
      <line x1={495} x2={495} y1={600} y2={1440} stroke={C.navy} strokeWidth={10} />
      <g opacity={lin(t, N_BOTH, N_BOTH + 0.3, 1, 0.85)}>
        <Foot cam={NGC} p={N_OKO} color="#8C9BB5" opacity={0.8} />
        <Foot cam={NGC} p={N_OKF} color={C.emerald} flip />
        <Tag x={282} y={690} p={ok} text="片足が残る" bg={C.emerald} fg={C.navy} size={46} />
        <Stamp ok x={282} y={1255} r={42} p={ok} />
      </g>
      {f.map((p, i) => {
        const q = at(NGC, { x: p.x, y: p.y - FOOT / 2 });
        return (
          <g key={i}>
            <Foot cam={NGC} p={p} color={u > 0.8 ? C.coral : C.white} flip={i === 0} />
            {gap > 0 && <g opacity={gap}><line x1={q.x} x2={q.x} y1={NGC.y0 + 2} y2={q.y - 2} stroke={C.yellow} strokeWidth={10} /><line x1={q.x - 26} x2={q.x + 26} y1={q.y - 3} y2={q.y - 3} stroke={C.yellow} strokeWidth={8} /></g>}
          </g>
        );
      })}
      <Tag x={708} y={690} p={sp(N_BOTH + 0.3, 'thud')} text="両足とも前" size={46} />
      <X x={708} y={1268} k={ng} r={44} />
      <g opacity={lin(t, N0 + 0.3, N0 + 0.6)}>
        <rect x={250} y={1348} width={490} height={66} rx={20} fill={C.white} stroke={C.navy} strokeWidth={5} />
        <PBall x={296} y={1381} r={22} />
        <text x={520} y={1394} textAnchor="middle" fontFamily="NotoSansJP" fontWeight={900} fontSize={36} fill={C.navy}>ボールはまだ蹴る前</text>
      </g>
    </GoalField>
  );
};

// 蹴られた後：GK が前に出てセーブに行く
const AfterFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const run = ease(lin(t, R0, R_KICK));
  const kicked = t >= R_KICK;
  const meet = { x: 495 + 92, y: lineY + 175 };
  const b = lin(t, R_KICK, R_GO + 0.95);
  const g = ease(lin(t, R_KICK + 0.2, R_GO + 0.95));
  const bx = spot.x + (meet.x + 6 - spot.x) * b, by = spot.y + (meet.y + 58 - spot.y) * b;
  const gx = 495 + (meet.x - 495) * g, gy = GK_Y + (meet.y - GK_Y) * g;
  return (
    <GoalField cam={WIDE} lineHi={kicked ? lin(t, R_KICK, R_KICK + 0.3, 0.7, 0) : 0.7}>
      {kicked && <line x1={spot.x} y1={spot.y} x2={bx} y2={by} stroke={C.white} strokeWidth={8} strokeDasharray="20 14" opacity={0.75} />}
      {g > 0 && <><circle cx={495} cy={GK_Y} r={R} fill="none" stroke={C.white} strokeWidth={5} strokeDasharray="13 10" opacity={0.7} /><line x1={495} y1={GK_Y} x2={gx} y2={gy} stroke={C.emerald} strokeWidth={14} /></>}
      <Man x={495 - 72 + 26 * run} y={spot.y + 116 - 60 * run} team="kicker" />
      <PBall x={bx} y={by} />
      <Man x={gx} y={gy} ring={kicked ? C.emerald : undefined} />
      <Tag x={spot.x + 190} y={spot.y} p={sp(R_KICK, 'thud')} text="蹴った！" bg={C.yellow} fg={C.navy} size={52} />
      <Tag x={meet.x + 178} y={meet.y - 8} p={sp(R_GO + 0.5, 'thud')} text="前へOK" bg={C.emerald} fg={C.navy} size={46} />
    </GoalField>
  );
};

const Fig: React.FC<{ id: SceneId; children: React.ReactNode }> = ({ id, children }) => (
  <SceneBox id={id}>
    <Svg>
      <defs><clipPath id={`c-${id}`}><rect x={SAFE.left} y={622} width={SAFE.right - SAFE.left} height={800} rx={18} /></clipPath></defs>
      <g clipPath={`url(#c-${id})`}>{children}</g>
    </Svg>
  </SceneBox>
);

const Heads: React.FC = () => {
  const sp = useSpring();
  const q = Math.min(1, sp(F0 + 0.05, 'soft'));
  return (
    <>
      <SceneBox id="hook"><Head chip="ペナルティーキック" t0={-1} t1={-1} t2={H_NG} l1="蹴られる前に前へ出たら" l2="反則" c2={C.coral} s1={74} s2={150} /></SceneBox>
      <SceneBox id="question"><Head chip="ペナルティーキック" chipBg={C.yellow} t0={Q0 + 0.1} t1={Q_GK} t2={Q_HOW - 0.05} l1="キーパーは" l2="どこまで出られる？" s1={92} s2={92} /></SceneBox>
      <SceneBox id="answer"><Head chip="答え" t0={A0 + 0.1} t1={A_UNTIL} t2={A_NO - 0.05} l1="蹴られる瞬間まで" l2="前に出られない" s1={92} s2={112} /></SceneBox>
      <SceneBox id="feet">
        <Abs y={SAFE.top + 20} style={{ opacity: q, transform: `translateY(${(1 - q) * 24}px)` }}>
          <div style={{ width: 850, boxSizing: 'border-box', background: C.navy2, border: `3px solid ${C.navy3}`, borderLeft: `14px solid ${C.yellow}`, borderRadius: 22, padding: '16px 10px 18px 22px' }}>
            {QUOTE_LINES.map((l) => <Txt key={l} size={47} style={{ lineHeight: 1.36, letterSpacing: 0, marginLeft: l.startsWith('「') ? -22 : 0 }}>{l}</Txt>)}
            <div style={{ marginTop: 10 }}><Source size={32} /></div>
          </div>
        </Abs>
      </SceneBox>
      <SceneBox id="ng"><Head chip="どうなると反則？" chipBg={C.coral} chipColor={C.white} t0={N0 + 0.1} t1={N_BOTH - 0.05} t2={N_NG - 0.05} l1="両足がラインより前" l2="反則" c2={C.coral} s1={88} s2={142} /></SceneBox>
      <SceneBox id="after"><Head chip="蹴られた後は？" t0={R0 + 0.1} t1={cue('after', '蹴られた後', 0)} t2={R_GO - 0.05} l1="蹴られた後なら" l2="前に出てOK" c2={C.emerald} s1={92} s2={138} /></SceneBox>
    </>
  );
};

// ---- まとめ ----
const Summary: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const row = (y: number, p: number, bar: string, a: string, b: string, fig: React.ReactNode) => (
    <div style={{ position: 'absolute', left: SAFE.left, top: y, width: 850, height: 350, background: C.navy2, borderRadius: 24, borderLeft: `14px solid ${bar}`, boxSizing: 'border-box', opacity: Math.min(1, p), transform: `translateX(${(1 - Math.min(1, p)) * 50}px)`, overflow: 'hidden' }}>
      <svg width={320} height={350} style={{ position: 'absolute', left: 0, top: 0 }}>{fig}</svg>
      <div style={{ position: 'absolute', left: 350, top: 0, height: 350, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <Txt size={42} color={C.mute} weight={800}>{a}</Txt>
        <Txt size={52} style={{ marginTop: 10, lineHeight: 1.3 }}>{b}</Txt>
      </div>
    </div>
  );
  const f: Cam = { x0: 160, y0: 160, s: 520 };
  const w: Cam = { x0: 160, y0: 90, s: 40 };
  const k = t < Z_GO ? 0 : ease(Math.min(1, ((t - Z_GO) % 1.5) / 0.8));
  return (
    <SceneBox id="summary">
      <Head chip="まとめ" t0={Z0 + 0.1} t1={Z0 + 0.3} t2={Z_GO - 0.05} l1="出られるのは" l2="蹴られてから" s1={92} s2={132} />
      {row(650, sp(Z0 + 0.25, 'soft'), C.yellow, '蹴られる瞬間まで', '片足の一部を\nライン・真上・\n後方に残す', (
        <GoalField cam={f} posts={false} lineHi={0.4}>
          <Foot cam={f} p={{ x: 0.12, y: 0.17 }} color="#8C9BB5" opacity={0.8} />
          <Foot cam={f} p={onLine({ x: -0.12, y: -0.02 })} color={C.emerald} flip />
        </GoalField>
      ))}
      {row(1020, sp(Z_GO - 0.45, 'soft'), C.emerald, '蹴られた後', '前に出て\nセーブOK', (
        <GoalField cam={w}>
          <line x1={160} y1={86} x2={160} y2={86 + 100 * k} stroke={C.emerald} strokeWidth={12} />
          <PBall x={160} y={330 - 88 * k} r={20} />
          <Man x={160} y={86 + 100 * k} r={36} ring={C.emerald} ringOp={k} />
        </GoalField>
      ))}
      <Abs y={1400} center style={{ opacity: lin(t, Z0 + 0.3, Z0 + 0.6) }}><Source center size={36} /></Abs>
    </SceneBox>
  );
};

const EndCard: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = lin(t, END_AT, END_AT + 0.2);
  if (op <= 0) return null;
  return (
    <AbsoluteFill style={{ background: C.navy, opacity: op }}>
      <Abs y={540} center><div style={{ transform: `scale(${sp(END_AT + 0.05, 'thud')})` }}><Chip bg={C.emerald} size={64}>判定図解 #15</Chip></div></Abs>
      <Abs y={760} center style={{ opacity: lin(t, END_AT + 0.05, END_AT + 0.25) }}>
        <Txt size={56} color={C.mute} weight={800}>次の練習</Txt>
        <div style={{ height: 24 }} />
        <div style={{ transform: `scale(${sp(END_AT + 0.12, 'thud')})` }}>
          <Txt size={92} color={C.yellow} stroke={10} style={{ textAlign: 'center' }}>{'シュートの前に、\nゴールとキーパーを\n見てる？'}</Txt>
        </div>
      </Abs>
      <Abs y={1310} center style={{ opacity: lin(t, END_AT + 0.3, END_AT + 0.6) }}><Txt size={38} weight={700}>サッカー指導者ラボ</Txt></Abs>
    </AbsoluteFill>
  );
};

export const PenaltyGk: React.FC = () => {
  ensureFont();
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <Fig id="hook"><HookFig /></Fig>
      <Fig id="question"><QuestionFig /></Fig>
      <Fig id="answer"><AnswerFig /></Fig>
      <Fig id="feet"><FeetFig /></Fig>
      <Fig id="ng"><NgFig /></Fig>
      <Fig id="after"><AfterFig /></Fig>
      <Heads />
      <Summary />
      <Subtitles subs={subs} marks={MARKS} />
      <EndCard />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};
