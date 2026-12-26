import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Stamp, Txt } from './parts';
import { Marks, Subtitles, Sub } from './Subtitle';
import {
  ARMPIT_Y, BallF, Burst, Figure, GoalF, NEUTRAL, Pose, RUN, SHOULDER_TOP, WIDE,
  along, joints, mixPose, silhouetteX, toWorld,
} from './figure';
import timing from './timing/04-handball.json';

type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];

const MARKS: Marks = [
  [/反則にはなりません/g, C.emerald],
  [/ハンドではありません/g, C.emerald],
  [/反則/g, C.coral],
  [/手を動かして/g, C.yellow],
  [/腕を広げて/g, C.yellow],
];

const cue = (contains: string, offset = 0) => {
  const s = subs.find((x) => x.text.includes(contains));
  if (!s) throw new Error(`cue not found: ${contains}`);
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
const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>{children}</svg>
);
const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
type P = { x: number; y: number };
const mix = (a: P, b: P, u: number): P => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
// 放物線っぽく落ちる跳ね返り
const arc = (a: P, b: P, u: number, h: number): P => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - h * 4 * u * (1 - u) });

// ---- 選手の位置（画面座標） ----
const FIG = { x: 495, y: 1060, s: 1.15 };
const GOAL_FIG = { x: 735, y: 1175, s: 0.82 };
const GOAL = { x: 95, y: 905, w: 400, h: 270 };

// ---- 主要な時刻（字幕＝音声の時計） ----
const H_HIT = cue('手に当たったのに', 0.55);        // フック：腕に当たる
const AX_HAND = cue('手の動きと', 0.05);             // 軸：手の動き
const AX_ARM = cue('腕の位置', 0.0);                 // 軸：腕の位置
const MOVE = cue('ボールの方向に', 0.75);            // 反則1：手がボールの方向へ動く
const MOVE_DUR = 0.45;
const F1_HIT = MOVE + MOVE_DUR;
const F1_X = cue('意図的なハンドで', 0.85);
const SPREAD = cue('腕を広げて', -0.1);              // 反則2：腕を広げる
const F2_HIT = cue('そこに当たったら', 0.25);
const F2_X = cue('そこに当たったら', 0.95);
const S_HIT = cue('当たっただけなら', 0.15);         // セーフ：走る腕に当たる
const S_OK = cue('反則にはなりません', 0.05);
const SH_HIT = cue('肩に当たった', 0.35);            // 肩
const SH_LINE = cue('腕ではないので', -0.1);
const SH_OK = cue('ハンドではありません', 0.05);
const A_HIT = cue('手に当たって直接', 0.25);         // 得点：手に当たって直接ゴール
const B_HIT = cue('または当たった直後に', 0.4);      // 得点：当たった直後にゴール
const G_X = cue('得点は認められません', 0.0);
const END_AT = cue('広げてた', 0.5);

const GOAL_POSE: Pose = { ...NEUTRAL, la1: 24, la2: 4 };

// 時刻 → 姿勢
const poseAt = (t: number): Pose => {
  const sc = T.scenes;
  if (t < sc.foul1.start) {
    // 軸のシーン：手を少し動かして見せる
    const u = lin(t, AX_HAND, AX_HAND + 0.9);
    const b = Math.sin(Math.PI * u);
    return { ...NEUTRAL, ra1: NEUTRAL.ra1 + 32 * b, ra2: NEUTRAL.ra2 + 10 * b };
  }
  if (t < sc.foul2.start) {
    const reach: Pose = { ...NEUTRAL, ra1: 74, ra2: 16 };
    return mixPose(NEUTRAL, reach, ease(lin(t, MOVE, MOVE + MOVE_DUR)));
  }
  if (t < sc.safe.start) {
    const reach: Pose = { ...NEUTRAL, ra1: 74, ra2: 16 };
    const back = mixPose(reach, NEUTRAL, ease(lin(t, sc.foul2.start, sc.foul2.start + 0.4)));
    return mixPose(back, WIDE, ease(lin(t, SPREAD, SPREAD + 0.5)));
  }
  if (t < sc.shoulder.start) {
    // 走る姿勢：腕を小さく振る
    const u = ease(lin(t, sc.safe.start, sc.safe.start + 0.5));
    const w = Math.sin((t - sc.safe.start) * 7.5);
    const run: Pose = { ...RUN, la1: RUN.la1 + 6 * w, ra1: RUN.ra1 - 6 * w, bob: 6 * Math.abs(w) };
    return mixPose(WIDE, run, u);
  }
  if (t < sc.goal.start) return mixPose(RUN, NEUTRAL, ease(lin(t, sc.shoulder.start, sc.shoulder.start + 0.45)));
  if (t < sc.summary.start) return mixPose(NEUTRAL, GOAL_POSE, ease(lin(t, sc.goal.start, sc.goal.start + 0.5)));
  return mixPose(GOAL_POSE, NEUTRAL, ease(lin(t, sc.summary.start, sc.summary.start + 0.5)));
};
const figAt = (t: number) => {
  const sc = T.scenes;
  const u = t < sc.summary.start ? ease(lin(t, sc.goal.start, sc.goal.start + 0.6)) : 1 - ease(lin(t, sc.summary.start, sc.summary.start + 0.6));
  return { x: FIG.x + (GOAL_FIG.x - FIG.x) * u, y: FIG.y + (GOAL_FIG.y - FIG.y) * u, s: FIG.s + (GOAL_FIG.s - FIG.s) * u };
};
// 時刻 t の体の一点（ローカル）を画面座標へ
const world = (t: number, pick: (j: ReturnType<typeof joints>) => P) => {
  const f = figAt(t), p = poseAt(t);
  return toWorld(pick(joints(p)), f.x, f.y, f.s, p.bob);
};

// 各場面のボール：飛んでくる → 当たる → 跳ね返る
type Shot = { from: P; t0: number; hit: number; to: (t: number) => P; contact: P; after: P; afterDur: number; h?: number };
const shot = (from: P, flight: number, hit: number, contact: P, after: P, afterDur = 0.7, h = 60): Shot =>
  ({ from, t0: hit - flight, hit, to: () => contact, contact, after, afterDur, h });

const C_HOOK = world(H_HIT, (j) => along(j.r.e, j.r.h, 0.5));
const C_F1 = world(F1_HIT, (j) => j.r.h);
const C_F2 = world(F2_HIT, (j) => along(j.r.e, j.r.h, 0.45));
const C_SAFE = world(S_HIT, (j) => along(j.r.s, j.r.e, 0.62));
const C_SH = (() => { const f = figAt(SH_HIT); return toWorld({ x: SHOULDER_TOP.x + 6, y: SHOULDER_TOP.y - 26 }, f.x, f.y, f.s); })();
const C_A = world(A_HIT, (j) => j.l.h);
const C_B = world(B_HIT, (j) => j.l.h);
const IN_NET_A: P = { x: 250, y: 1080 };
const IN_NET_B: P = { x: 330, y: 1110 };
const FOOT_B: P = { x: GOAL_FIG.x - 70, y: GOAL_FIG.y + 300 * GOAL_FIG.s };

const SHOTS: Shot[] = [
  shot({ x: 1030, y: 640 }, 0.5, H_HIT, { x: C_HOOK.x + 26, y: C_HOOK.y - 6 }, { x: 1010, y: 1300 }, 0.8, 120),
  shot({ x: 1030, y: 520 }, 0.6, F1_HIT, { x: C_F1.x + 20, y: C_F1.y - 26 }, { x: 960, y: 1330 }, 0.8, 80),
  shot({ x: 1000, y: 470 }, 0.55, F2_HIT, { x: C_F2.x, y: C_F2.y - 40 }, { x: 1010, y: 1250 }, 0.8, 140),
  shot({ x: 1030, y: 660 }, 0.5, S_HIT, { x: C_SAFE.x + 40, y: C_SAFE.y }, { x: 970, y: 1340 }, 0.8, 80),
  shot({ x: 880, y: 470 }, 0.55, SH_HIT, C_SH, { x: 1010, y: 980 }, 0.7, 110),
];
const ballAt = (t: number): { p: P; on: number } | null => {
  for (const s of SHOTS) {
    if (t >= s.t0 && t < s.hit) return { p: mix(s.from, s.contact, lin(t, s.t0, s.hit)), on: lin(t, s.t0, s.t0 + 0.1) };
    if (t >= s.hit && t < s.hit + s.afterDur) {
      const u = lin(t, s.hit, s.hit + s.afterDur);
      return { p: arc(s.contact, s.after, u, s.h || 60), on: lin(t, s.hit + s.afterDur - 0.2, s.hit + s.afterDur, 1, 0) };
    }
  }
  // 得点：A 手に当たってそのままゴール
  const aFrom: P = { x: 640, y: 560 };
  if (t >= A_HIT - 0.5 && t < A_HIT) return { p: mix(aFrom, { x: C_A.x, y: C_A.y - 30 }, lin(t, A_HIT - 0.5, A_HIT)), on: lin(t, A_HIT - 0.5, A_HIT - 0.4) };
  if (t >= A_HIT && t < A_HIT + 0.45) return { p: mix({ x: C_A.x, y: C_A.y - 30 }, IN_NET_A, ease(lin(t, A_HIT, A_HIT + 0.45))), on: 1 };
  if (t >= A_HIT + 0.45 && t < B_HIT - 0.6) return { p: IN_NET_A, on: lin(t, B_HIT - 0.9, B_HIT - 0.6, 1, 0) };
  // 得点：B 手に当たって足元に落ち、直後にゴール
  if (t >= B_HIT - 0.5 && t < B_HIT) return { p: mix(aFrom, { x: C_B.x, y: C_B.y - 30 }, lin(t, B_HIT - 0.5, B_HIT)), on: lin(t, B_HIT - 0.5, B_HIT - 0.4) };
  if (t >= B_HIT && t < B_HIT + 0.4) return { p: arc({ x: C_B.x, y: C_B.y - 30 }, FOOT_B, lin(t, B_HIT, B_HIT + 0.4), 40), on: 1 };
  if (t >= B_HIT + 0.4 && t < B_HIT + 0.6) return { p: FOOT_B, on: 1 };
  if (t >= B_HIT + 0.6 && t < B_HIT + 1.0) return { p: mix(FOOT_B, IN_NET_B, ease(lin(t, B_HIT + 0.6, B_HIT + 1.0))), on: 1 };
  if (t >= B_HIT + 1.0 && t < scene('summary').start + 0.3) return { p: IN_NET_B, on: lin(t, scene('summary').start - 0.1, scene('summary').start + 0.3, 1, 0) };
  return null;
};

// 帯：腕を含む体の横幅（ローカル座標の y 範囲）
const BAND_Y0 = -262, BAND_Y1 = -150;
const Band: React.FC<{ x0: number; x1: number; color: string; dashed?: boolean; fill?: number; p: number; f: { x: number; y: number; s: number } }> = ({ x0, x1, color, dashed, fill = 0.2, p, f }) => (
  <rect x={f.x + x0 * f.s} y={f.y + BAND_Y0 * f.s} width={(x1 - x0) * f.s} height={(BAND_Y1 - BAND_Y0) * f.s} rx={18}
    fill={dashed ? 'none' : color} fillOpacity={fill} stroke={color} strokeWidth={6} strokeDasharray={dashed ? '18 12' : undefined} opacity={p} />
);
const Arrow: React.FC<{ a: P; b: P; color: string; p: number }> = ({ a, b, color, p }) => {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const h = 22;
  return (
    <g opacity={p} stroke={color} strokeWidth={8} strokeLinecap="round" fill="none">
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      <path d={`M ${b.x - h * Math.cos(ang - 0.5)} ${b.y - h * Math.sin(ang - 0.5)} L ${b.x} ${b.y} L ${b.x - h * Math.cos(ang + 0.5)} ${b.y - h * Math.sin(ang + 0.5)}`} strokeLinejoin="round" />
    </g>
  );
};
const STAMP: P = { x: 215, y: 760 };

// ---------------- 盤面（全シーン共通） ----------------
const Board: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const sc = T.scenes;
  const pose = poseAt(t);
  const f = figAt(t);
  const j = joints(pose);
  const W = (p: P) => toWorld(p, f.x, f.y, f.s, pose.bob);
  const inScene = (id: SceneId) => t >= sc[id].start && t < sc[id].end;
  const fadeOut = (id: SceneId) => lin(t, sc[id].end - 0.2, sc[id].end + 0.1, 1, 0);

  const figOp = lin(t, 0, 0.3) * (t < sc.summary.start ? 1 : lin(t, sc.summary.start, sc.summary.start + 0.5, 1, 0.22));

  // 軸：手の動き（手の輪と弧の矢印）・腕の位置（腕の強調）
  const handRing = inScene('axis') ? sp(AX_HAND - 0.1) * (t < AX_ARM ? 1 : lin(t, AX_ARM, AX_ARM + 0.3, 1, 0.35)) * fadeOut('axis') : 0;
  const armHiAx = inScene('axis') ? lin(t, AX_ARM, AX_ARM + 0.25) * fadeOut('axis') : 0;
  // 反則1：手の軌跡の矢印
  const f1Arrow = inScene('foul1') ? lin(t, MOVE, MOVE + MOVE_DUR) * fadeOut('foul1') : 0;
  const handFrom = toWorld(joints(NEUTRAL).r.h, FIG.x, FIG.y, FIG.s);
  const handTo = toWorld(joints({ ...NEUTRAL, ra1: 74, ra2: 16 }).r.h, FIG.x, FIG.y, FIG.s);
  // 反則2：体の幅（点線）と、広げた腕の幅（帯）
  const natural = silhouetteX(NEUTRAL);
  const now = silhouetteX(pose);
  const f2Band = inScene('foul2') ? lin(t, SPREAD + 0.1, SPREAD + 0.5) * fadeOut('foul2') : 0;
  // セーフ：走る腕は体の幅の中
  const sBand = inScene('safe') ? lin(t, sc.safe.start + 0.5, sc.safe.start + 0.9) * fadeOut('safe') : 0;
  // 肩：腕の上限（脇の下）の線と「肩」「腕」
  const shHi = inScene('shoulder') ? sp(SH_HIT) * fadeOut('shoulder') : 0;
  const shLine = inScene('shoulder') ? lin(t, SH_LINE, SH_LINE + 0.35) * fadeOut('shoulder') : 0;
  // 得点：ゴール
  const goalOn = t < sc.summary.start ? lin(t, sc.goal.start + 0.1, sc.goal.start + 0.5) : lin(t, sc.summary.start, sc.summary.start + 0.4, 1, 0);
  const ripple = Math.max(lin(t, A_HIT + 0.45, A_HIT + 0.6) * lin(t, A_HIT + 0.6, A_HIT + 1.1, 1, 0), lin(t, B_HIT + 1.0, B_HIT + 1.15) * lin(t, B_HIT + 1.15, B_HIT + 1.65, 1, 0));

  const ball = ballAt(t);
  const bursts: [number, P, string][] = [
    [H_HIT, SHOTS[0].contact, C.yellow], [F1_HIT, SHOTS[1].contact, C.coral], [F2_HIT, SHOTS[2].contact, C.coral],
    [S_HIT, SHOTS[3].contact, C.emerald], [SH_HIT, SHOTS[4].contact, C.emerald],
    [A_HIT, { x: C_A.x, y: C_A.y - 30 }, C.coral], [B_HIT, { x: C_B.x, y: C_B.y - 30 }, C.coral],
  ];
  const armHi = armHiAx > 0 ? { r: `rgba(255,230,0,${armHiAx})` }
    : inScene('foul2') && f2Band > 0 ? { l: `rgba(255,90,95,${f2Band})`, r: `rgba(255,90,95,${f2Band})` }
    : inScene('foul1') && t >= F1_HIT ? { r: `rgba(255,90,95,${lin(t, F1_HIT, F1_HIT + 0.2) * fadeOut('foul1')})` }
    : inScene('safe') && t >= S_HIT ? { r: `rgba(0,209,178,${lin(t, S_HIT, S_HIT + 0.2) * fadeOut('safe')})` }
    : {};

  const elbowR = W(j.r.e);
  return (
    <Svg>
      <GoalF x={GOAL.x} y={GOAL.y} w={GOAL.w} h={GOAL.h} opacity={goalOn} ripple={ripple} />
      {f2Band > 0 && (
        <>
          <Band x0={now.min} x1={now.max} color={C.coral} p={f2Band} f={f} fill={0.22} />
          <Band x0={natural.min} x1={natural.max} color={C.white} dashed p={f2Band} f={f} />
          {(['l', 'r'] as const).map((sd) => {
            const sx = sd === 'r' ? 1 : -1;
            const y = f.y + (BAND_Y0 - 34) * f.s;
            return <Arrow key={sd} a={{ x: f.x + sx * (natural.max + 6) * f.s, y }} b={{ x: f.x + sx * (now.max - 8) * f.s, y }} color={C.coral} p={f2Band} />;
          })}
        </>
      )}
      {sBand > 0 && <Band x0={now.min} x1={now.max} color={C.emerald} p={sBand} f={f} fill={0.18} />}
      <Figure pose={pose} x={f.x} y={f.y} s={f.s} opacity={figOp} armHi={armHi}
        shoulderHi={shHi > 0 ? { side: 'r', color: C.emerald, p: shHi } : undefined} />
      {/* 走る動きの線 */}
      {inScene('safe') && (
        <g opacity={lin(t, sc.safe.start + 0.3, sc.safe.start + 0.7) * fadeOut('safe')} stroke={C.mute} strokeWidth={6} strokeLinecap="round">
          {[0, 1, 2].map((k) => {
            const y = f.y - 120 + k * 70, o = ((t * 2.2 + k * 0.33) % 1) * 30;
            return <line key={k} x1={f.x - 250 - o} y1={y} x2={f.x - 190 - o} y2={y} />;
          })}
        </g>
      )}
      {/* 軸：手の輪 */}
      {handRing > 0 && (() => { const h = W(j.r.h); return <circle cx={h.x} cy={h.y} r={44} fill="none" stroke={C.yellow} strokeWidth={8} opacity={handRing} />; })()}
      {/* 反則1：手がボールの方向へ動いた軌跡 */}
      {f1Arrow > 0 && <Arrow a={{ x: handFrom.x + 30, y: handFrom.y - 10 }} b={mix({ x: handFrom.x + 30, y: handFrom.y - 10 }, { x: handTo.x - 14, y: handTo.y + 34 }, f1Arrow)} color={C.yellow} p={Math.min(1, f1Arrow * 3)} />}
      {/* 肩：腕の上限（脇の下）の線と注記 */}
      {shLine > 0 && (() => {
        const a = W({ x: 50, y: ARMPIT_Y }), b = W({ x: 132, y: ARMPIT_Y });
        const sh = W({ x: 76, y: -250 });
        return (
          <g opacity={shLine}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={C.yellow} strokeWidth={7} strokeDasharray="14 9" strokeLinecap="round" />
            <text x={sh.x + 70} y={sh.y - 34} fontFamily="NotoSansJP" fontWeight={900} fontSize={50} fill={C.emerald} stroke={C.navy} strokeWidth={10} paintOrder="stroke">肩</text>
            <text x={elbowR.x + 46} y={elbowR.y + 18} fontFamily="NotoSansJP" fontWeight={900} fontSize={50} fill={C.white} stroke={C.navy} strokeWidth={10} paintOrder="stroke">腕</text>
          </g>
        );
      })()}
      {ball && <BallF x={ball.p.x} y={ball.p.y} opacity={ball.on} r={t >= sc.goal.start && t < sc.summary.start + 0.5 ? 30 : 36} />}
      {bursts.map(([at, p, col], k) => <Burst key={k} x={p.x} y={p.y} p={lin(t, at, at + 0.35)} color={col} />)}
      <Stamp ok={false} x={STAMP.x} y={STAMP.y} r={72} p={inScene('foul1') ? sp(F1_X, 'thud') * fadeOut('foul1') : 0} />
      <Stamp ok={false} x={STAMP.x - 10} y={STAMP.y - 150} r={66} p={inScene('foul2') ? sp(F2_X, 'thud') * fadeOut('foul2') : 0} />
      <Stamp ok x={STAMP.x} y={STAMP.y} r={72} p={inScene('safe') ? sp(S_OK, 'thud') * fadeOut('safe') : 0} />
      <Stamp ok x={STAMP.x} y={STAMP.y} r={72} p={inScene('shoulder') ? sp(SH_OK, 'thud') * fadeOut('shoulder') : 0} />
      <Stamp ok={false} x={GOAL.x + GOAL.w / 2} y={GOAL.y + GOAL.h / 2} r={100} p={inScene('goal') ? sp(G_X, 'thud') * fadeOut('goal') : 0} />
    </Svg>
  );
};

// ---------------- 見出し ----------------
const Head2: React.FC<{ a: number; b: number; l1: string; l2: string; c2?: string; s1?: number; s2?: number }> = ({ a, b, l1, l2, c2 = C.yellow, s1 = 70, s2 = 116 }) => (
  <>
    <div style={{ transform: `translateY(${(1 - a) * 30}px)`, opacity: Math.min(1, a) }}>
      <Txt size={s1} stroke={8}>{l1}</Txt>
    </div>
    <div style={{ transform: `scale(${b})`, transformOrigin: 'left center' }}>
      <Txt size={s2} color={c2} stroke={12}>{l2}</Txt>
    </div>
  </>
);
const SceneChip: React.FC<{ bg: string; p: number; children: React.ReactNode; color?: string }> = ({ bg, p, children, color }) => (
  <Abs y={SAFE.top + 10}><Chip bg={bg} color={color} size={40} style={{ transform: `scale(${p})`, transformOrigin: 'left center' }}>{children}</Chip></Abs>
);

// 1. フック
const Hook: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('hook');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <SceneChip bg={C.emerald} p={sp(0.1)}>少年サッカー</SceneChip>
      <Abs y={SAFE.top + 82}>
        <Head2 a={sp(cue('手に当たったのに', -0.1), 'thud')} b={sp(cue('笛が鳴らない', -0.05), 'thud')} l1="手に当たったのに" l2="笛が鳴らない？" />
      </Abs>
    </AbsoluteFill>
  );
};

// 出典表記（小さく）
const SOURCE_LINES = ['出典：JFAサッカー競技規則2026/27', '第12条「ボールを手や腕で扱う」'];
const Source: React.FC<{ center?: boolean; color?: string }> = ({ center, color = C.mute }) => (
  <div style={{ textAlign: center ? 'center' : 'left' }}>
    {SOURCE_LINES.map((l) => <Txt key={l} size={30} weight={700} color={color} style={{ lineHeight: 1.35 }}>{l}</Txt>)}
  </div>
);
// 条文の引用（軸のシーンの冒頭、ナレーション「見るのは、当たったかどうかだけじゃありません」の間）
const QUOTE_LINES = ['「競技者の手や腕にボールが', '触れることのすべてが、', '反則になるわけではない」'];
const QUOTE_IN = scene('axis').start + 0.3; // フックの見出しが消えてから
const QUOTE_OUT = AX_HAND - 0.35;
const Quote: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const p = sp(QUOTE_IN, 'soft');
  const out = lin(t, QUOTE_OUT, QUOTE_OUT + 0.3, 1, 0);
  if (out <= 0) return null;
  return (
    <Abs y={SAFE.top + 12} style={{ opacity: Math.min(1, p) * out, transform: `translateY(${(1 - Math.min(1, p)) * 24}px)` }}>
      <div style={{ background: 'rgba(28,37,65,0.94)', border: `3px solid ${C.navy3}`, borderLeft: `14px solid ${C.emerald}`, borderRadius: 22, padding: '20px 30px 18px 30px' }}>
        {QUOTE_LINES.map((l) => <Txt key={l} size={56} weight={900} style={{ lineHeight: 1.36 }}>{l}</Txt>)}
        <div style={{ marginTop: 12 }}><Source /></div>
      </div>
    </Abs>
  );
};

// 2. 軸
const AxisRow: React.FC<{ n: string; label: string; p: number; active: boolean }> = ({ n, label, p, active }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 20, transform: `scale(${p})`, transformOrigin: 'left center', opacity: Math.min(1, p) * (active ? 1 : 0.55), marginTop: 6 }}>
    <div style={{ width: 84, height: 84, borderRadius: 42, background: active ? C.yellow : C.navy3, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Txt size={56} color={C.navy}>{n}</Txt>
    </div>
    <Txt size={100} color={active ? C.yellow : C.white} stroke={11}>{label}</Txt>
  </div>
);
const Axis: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('axis');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Quote />
      <SceneChip bg={C.emerald} p={sp(QUOTE_OUT + 0.3)}>判定で見るのは</SceneChip>
      <Abs y={SAFE.top + 84}>
        <AxisRow n="1" label="手の動き" p={sp(AX_HAND - 0.1, 'thud')} active={t < AX_ARM} />
        <AxisRow n="2" label="腕の位置" p={sp(AX_ARM - 0.05, 'thud')} active={t >= AX_ARM} />
      </Abs>
    </AbsoluteFill>
  );
};

// 3. 反則1
const Foul1: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('foul1');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <SceneChip bg={C.coral} color={C.white} p={sp(scene('foul1').start + 0.15)}>反則 ①</SceneChip>
      <Abs y={SAFE.top + 90}>
        <div style={{ transform: `scale(${sp(F1_HIT, 'thud')})`, transformOrigin: 'left center' }}>
          <Txt size={80} color={C.yellow} stroke={10}>手を動かして触れた</Txt>
        </div>
      </Abs>
    </AbsoluteFill>
  );
};

// 4. 反則2
const Foul2: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('foul2');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <SceneChip bg={C.coral} color={C.white} p={sp(scene('foul2').start + 0.15)}>反則 ②</SceneChip>
      <Abs y={SAFE.top + 90}>
        <div style={{ transform: `scale(${sp(F2_HIT, 'thud')})`, transformOrigin: 'left center' }}>
          <Txt size={80} color={C.yellow} stroke={10}>広げた腕に当たった</Txt>
        </div>
      </Abs>
    </AbsoluteFill>
  );
};

// 5. セーフ（走る腕）
const Safe: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('safe');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 60}>
        <Head2 a={sp(cue('走る動きに', 0), 'thud')} b={sp(S_OK - 0.05, 'thud')} l1="動きに合った位置なら" l2="反則じゃない" c2={C.emerald} s1={72} />
      </Abs>
    </AbsoluteFill>
  );
};

// 5b. 肩
const Shoulder: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('shoulder');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 90}>
        <div style={{ transform: `scale(${sp(SH_LINE, 'thud')})`, transformOrigin: 'left center' }}>
          <Txt size={116} color={C.emerald} stroke={12}>肩は腕じゃない</Txt>
        </div>
      </Abs>
    </AbsoluteFill>
  );
};

// 6. 例外：得点
const Goal: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('goal');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <SceneChip bg={C.coral} color={C.white} p={sp(scene('goal').start + 0.15)}>例外：得点</SceneChip>
      <Abs y={SAFE.top + 82}>
        <Head2 a={sp(cue('偶然でも', -0.05), 'thud')} b={sp(G_X - 0.05, 'thud')} l1="偶然でも" l2="得点は認められない" s2={88} />
      </Abs>
    </AbsoluteFill>
  );
};

// 7. まとめ
const Summary: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('summary');
  const a = sp(cue('当たった？より', -0.05), 'thud');
  const b = sp(cue('手を動かした？', -0.05), 'thud');
  const c = sp(cue('広げてた？', -0.05), 'thud');
  const subBtn = sp(END_AT, 'thud');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <SceneChip bg={C.emerald} p={sp(scene('summary').start + 0.15)}>声かけ</SceneChip>
      <Abs y={SAFE.top + 90}>
        <div style={{ opacity: Math.min(1, a), transform: `translateY(${(1 - a) * 24}px)` }}>
          <Txt size={74} stroke={8}>{'「当たった？」より'}</Txt>
        </div>
        <div style={{ transform: `scale(${b})`, transformOrigin: 'left center', marginTop: 10 }}>
          <Txt size={92} color={C.yellow} stroke={11}>{'「手を動かした？」'}</Txt>
        </div>
        <div style={{ transform: `scale(${c})`, transformOrigin: 'left center', marginTop: 4 }}>
          <Txt size={92} color={C.yellow} stroke={11}>{'「広げてた？」'}</Txt>
        </div>
      </Abs>
      <Abs y={1110} center style={{ opacity: Math.min(1, subBtn), transform: `scale(${0.7 + 0.3 * subBtn})` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, background: C.coral, borderRadius: 60, padding: '20px 44px' }}>
          <svg width={54} height={54} viewBox="0 0 54 54"><circle cx={27} cy={27} r={25} fill={C.white} /><path d="M 21 15 L 39 27 L 21 39 Z" fill={C.coral} /></svg>
          <Txt size={58} color={C.white}>チャンネル登録</Txt>
        </div>
        <Txt size={34} weight={700} color={C.white} style={{ marginTop: 16 }}>サッカー指導者ラボ</Txt>
      </Abs>
      <Abs y={1310} center style={{ opacity: lin(useT().t, scene('summary').start + 0.3, scene('summary').start + 0.7) }}>
        <Source center color="#C9D4E5" />
      </Abs>
    </AbsoluteFill>
  );
};

export const Handball: React.FC = () => {
  ensureFont();
  const { t } = useT();
  const vis = (id: SceneId) => t >= scene(id).start - 0.01 && t < scene(id).end + 0.3;
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <Board />
      {vis('hook') && <Hook />}
      {vis('axis') && <Axis />}
      {vis('foul1') && <Foul1 />}
      {vis('foul2') && <Foul2 />}
      {vis('safe') && <Safe />}
      {vis('shoulder') && <Shoulder />}
      {vis('goal') && <Goal />}
      {vis('summary') && <Summary />}
      <Subtitles subs={subs} marks={MARKS} />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};
