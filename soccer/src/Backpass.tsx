import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Stamp, Txt } from './parts';
import { Marks, Subtitles, Sub } from './Subtitle';
import { BLUE, GOAL_Y, MID_X, PX, PitchTop, Player, Ball, toX, toY } from './pitch';
import timing from './timing/07-backpass.json';

// 7本目「バックパス、キーパーは手で取れる？」
// 真上から見たピッチ（pitch.tsx を拡大表示）。味方ドット（黄）・キーパー（黄 GK）・相手（青）・ボール軌跡

type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];

const MARKS: Marks = [
  [/手で取れます/g, C.emerald],
  [/反則/g, C.coral],
  [/意図的に/g, C.yellow],
];

const cue = (contains: string, offset = 0) => {
  const s = subs.find((x) => x.text.includes(contains));
  if (!s) throw new Error(`cue not found: ${contains}`);
  return s.start + offset;
};
type SceneId = keyof Timing['scenes'];
const scene = (id: SceneId) => T.scenes[id];
const sceneAt = (t: number): SceneId => (T.sceneOrder as SceneId[]).find((id) => t < scene(id).end) || 'summary';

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

// ---- 座標（メートル：d＝ゴールラインからの距離、w＝中央からの横位置） ----
type M = { d: number; w: number };
const mixM = (a: M, b: M, u: number): M => ({ d: a.d + (b.d - a.d) * u, w: a.w + (b.w - a.w) * u });

// カメラ：ゴールラインを画面 y=BASE_Y に置き、ZOOM 倍に拡大（スローインの場面だけ引いてタッチラインを見せる）
const BASE_Y = 760;
const ZOOM = 1.3;
const ZOOM_WIDE = 0.9;
const zoomAt = (t: number) => {
  const th = scene('throw'), fk = scene('ifk');
  if (t < th.start) return ZOOM;
  if (t < fk.start) return ZOOM + (ZOOM_WIDE - ZOOM) * ease(lin(t, th.start, th.start + 0.7));
  return ZOOM_WIDE + (ZOOM - ZOOM_WIDE) * ease(lin(t, fk.start, fk.start + 0.6));
};
// メートル → 画面座標
const scr = (t: number, p: M) => {
  const z = zoomAt(t);
  return { x: MID_X + (toX(p.w) - MID_X) * z, y: BASE_Y + (toY(p.d) - GOAL_Y) * z };
};
const CLIP = { x: SAFE.left, y: 690, w: SAFE.right - SAFE.left, h: 1420 - 690 };

// ---- 選手の位置 ----
const GK: M = { d: 8, w: 0 };
const GK_BALL: M = { d: 11.9, w: 0.5 };     // キーパーがボールを受ける位置（体の前）
const MATE: M = { d: 25, w: -10 };          // バックパスを蹴る味方
const OPP: M = { d: 21, w: 9 };             // シュートを打つ相手
const DEFL: M = { d: 15, w: 4.6 };          // シュートが当たって跳ねる味方
const DEFL_TO: M = { d: 11.7, w: -1.4 };
const THROWER: M = { d: 20, w: 35 };        // スローインの味方（タッチラインの外）
const OPP7: M = { d: 23, w: -6 };

// ---- 主要な時刻（字幕＝音声の時計） ----
const H_KICK = cue('味方からのバックパス', 0.75);   // フック：味方が蹴る
const H_HOLD = cue('キーパーは手で', 0.55);          // ボールはキーパーの手前で止まる（？）
const A_CATCH = cue('取れません', -0.15);            // 答え：手でキャッチ
const A_X = cue('取れません', 0.05);
const Q_IN = cue('味方が意図的にキック', -0.1);      // 引用
const Q_OUT = scene('answer').end - 0.3;
const OK_RESET = scene('ok').start;
const S1_KICK = cue('相手のシュートや', -0.25);       // OK例① 相手のシュート
const S1_CATCH = S1_KICK + 0.75;
const S2_KICK = cue('味方に当たって', -0.15);        // OK例② 味方に当たって跳ねた
const S2_HIT = S2_KICK + 0.55;
const S2_CATCH = S2_HIT + 0.6;
const AX_KICK = cue('味方が意図的に', 0.1);          // 軸：味方が蹴る瞬間を強調
const TH_THROW = cue('味方のスローインを', 0.55);    // スローイン
const TH_CATCH = TH_THROW + 0.9;
const TH_X = cue('手で触るのも反則', 0.35);
const FK_IN = cue('相手チームの間接', -0.1);         // 間接フリーキック
const SU_KICK = cue('バックパスは足で', 0.0);         // まとめ：足で受ける
const SU_RECV = SU_KICK + 0.85;
const SU_2 = cue('手で取れるのは', -0.05);
const END_AT = cue('意図的なキックじゃない', 0.9);

// ---- ボール ----
const lerpBall = (t: number, t0: number, t1: number, a: M, b: M) => mixM(a, b, lin(t, t0, t1));
const ballAt = (t: number): { p: M; h: number } | null => {
  const sc = sceneAt(t);
  if (sc === 'hook') {
    const stop = mixM(MATE, GK_BALL, 0.8);
    return { p: lerpBall(t, H_KICK, H_KICK + 1.0, mixM(MATE, GK_BALL, 0.04), stop), h: 0 };
  }
  if (sc === 'answer') {
    const stop = mixM(MATE, GK_BALL, 0.8);
    return { p: lerpBall(t, A_CATCH - 0.3, A_CATCH, stop, GK_BALL), h: 0 };
  }
  if (sc === 'ok') {
    if (t < S1_KICK) return { p: mixM(OPP, GK, 0.06), h: 0 };
    if (t < S2_KICK - 0.25) return { p: lerpBall(t, S1_KICK, S1_CATCH, mixM(OPP, GK, 0.06), { d: 11.7, w: 1.6 }), h: 0 };
    if (t < S2_HIT) return { p: lerpBall(t, S2_KICK, S2_HIT, mixM(OPP, DEFL, 0.12), mixM(OPP, DEFL, 0.86)), h: 0 };
    const u = lin(t, S2_HIT, S2_CATCH);
    return { p: mixM(mixM(OPP, DEFL, 0.86), DEFL_TO, u), h: 2.2 * 4 * u * (1 - u) };
  }
  if (sc === 'axis') {
    return { p: lerpBall(t, AX_KICK, AX_KICK + 1.1, mixM(MATE, GK_BALL, 0.04), mixM(MATE, GK_BALL, 0.62)), h: 0 };
  }
  if (sc === 'throw') {
    const a: M = { d: THROWER.d, w: THROWER.w - 1.2 };
    const u = lin(t, TH_THROW, TH_CATCH);
    return { p: mixM(a, GK_BALL, u), h: 6 * 4 * u * (1 - u) };
  }
  if (sc === 'ifk') return { p: GK_BALL, h: 0 };
  return { p: lerpBall(t, SU_KICK, SU_RECV, mixM(MATE, GK_BALL, 0.04), { d: 11.9, w: 0.5 }), h: 0 };
};

// ---- 手（グローブ）と足のアイコン ----
const Gloves: React.FC<{ x: number; y: number; p: number; color: string }> = ({ x, y, p, color }) => (
  <g transform={`translate(${x} ${y}) scale(${0.5 + 0.5 * p})`} opacity={Math.min(1, p * 1.4)}>
    {[-1, 1].map((sx) => (
      <g key={sx} transform={`translate(${sx * 30} -4) rotate(${sx * 18})`}>
        <path d="M -13 20 L -13 -4 Q -13 -22 0 -22 Q 13 -22 13 -4 L 13 20 Z" fill={C.white} stroke={color} strokeWidth={6} strokeLinejoin="round" />
        <ellipse cx={sx * -16} cy={4} rx={7} ry={11} fill={C.white} stroke={color} strokeWidth={5} transform={`rotate(${sx * -30} ${sx * -16} 4)`} />
      </g>
    ))}
  </g>
);
const SOLE = 'M 58 0 C 104 0 118 54 114 106 C 110 156 96 196 94 228 C 92 268 78 290 58 290 C 38 290 22 268 20 228 C 18 196 2 156 2 106 C -2 54 12 0 58 0 Z';
const Foot: React.FC<{ x: number; y: number; p: number }> = ({ x, y, p }) => (
  <g transform={`translate(${x} ${y}) scale(${(0.5 + 0.5 * p) * 0.3}) rotate(200) translate(-58 -145)`} opacity={Math.min(1, p * 1.4)}>
    <path d={SOLE} fill={C.emerald} stroke={C.navy} strokeWidth={22} />
  </g>
);
// 蹴った瞬間の印
const KickBurst: React.FC<{ x: number; y: number; t: number; at: number; color?: string }> = ({ x, y, t, at, color = C.yellow }) => {
  const u = lin(t, at, at + 0.45);
  if (u <= 0 || u >= 1) return null;
  return (
    <g transform={`translate(${x} ${y})`} opacity={1 - u}>
      {[0, 60, 120, 180, 240, 300].map((a) => {
        const r0 = 40 + 30 * u, r1 = 62 + 40 * u, rad = (a * Math.PI) / 180;
        return <line key={a} x1={Math.cos(rad) * r0} y1={Math.sin(rad) * r0} x2={Math.cos(rad) * r1} y2={Math.sin(rad) * r1} stroke={color} strokeWidth={8} strokeLinecap="round" />;
      })}
    </g>
  );
};
// パスの軌跡（点線）
const Trail: React.FC<{ a: { x: number; y: number }; b: { x: number; y: number }; u: number; color?: string; arc?: number; op?: number }> = ({ a, b, u, color = C.white, arc = 0, op = 0.6 }) => {
  if (u <= 0) return null;
  const n = 24, pts: string[] = [];
  for (let i = 0; i <= n; i++) {
    const k = (i / n) * Math.min(1, u);
    pts.push(`${a.x + (b.x - a.x) * k},${a.y + (b.y - a.y) * k - arc * 4 * k * (1 - k)}`);
  }
  return <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth={6} strokeDasharray="16 13" strokeLinecap="round" opacity={op} />;
};

// ---- ピッチ（全シーン共通の図） ----
const Board: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const sc = sceneAt(t);
  const z = zoomAt(t);
  const P = (m: M) => scr(t, m);
  const r = 34 * z;
  const gk = P(GK);
  const ball = ballAt(t);
  const bxy = ball ? P(ball.p) : null;
  // まとめでチャンネル登録が出たら図を薄く
  const dim = sc === 'summary' ? lin(t, SU_2, SU_2 + 0.5, 1, 0) : 1;
  const areaGlow = sc === 'answer' ? lin(t, A_X, A_X + 0.3) * 0.16 : 0;
  // 人の出入り
  const mateOp = sc === 'ok' || sc === 'throw' || sc === 'ifk' ? 0 : 1;
  const oppOp = sc === 'ok' || sc === 'ifk' ? 1 : 0;
  const deflOp = sc === 'ok' ? lin(t, S2_KICK - 0.6, S2_KICK - 0.2) : 0;
  const throwOp = sc === 'throw' ? lin(t, scene('throw').start + 0.2, scene('throw').start + 0.6) : 0;

  // 選手の位置（間接FKでは相手がボールへ寄る）
  const fkU = ease(lin(t, FK_IN, FK_IN + 1.0));
  const opp9 = sc === 'ifk' ? mixM(OPP, { d: 17.5, w: 4.5 }, fkU) : OPP;
  const opp7 = sc === 'ifk' ? mixM(OPP7, { d: 18, w: -4 }, fkU) : OPP7;
  const gkM = sc === 'ifk' ? mixM(GK, { d: 5.5, w: -1.5 }, fkU) : GK;

  // 判定スタンプ（キーパーの右上）
  const stampXY = { x: gk.x + 130, y: gk.y + 10 };
  let stamp: React.ReactNode = null;
  if (sc === 'answer') stamp = <Stamp ok={false} x={stampXY.x} y={stampXY.y} r={60} p={sp(A_X, 'thud')} />;
  if (sc === 'ok') {
    const p1 = sp(S1_CATCH, 'thud') * lin(t, S2_KICK - 0.5, S2_KICK - 0.2, 1, 0);
    const p2 = sp(S2_CATCH, 'thud');
    stamp = <>{p1 > 0.01 && <Stamp ok x={stampXY.x} y={stampXY.y} r={48} p={p1} />}{t > S2_CATCH && <Stamp ok x={stampXY.x} y={stampXY.y} r={48} p={p2} />}</>;
  }
  if (sc === 'throw') stamp = <Stamp ok={false} x={P(GK).x + 100} y={P(GK).y + 6} r={52} p={sp(TH_X, 'thud')} />;
  if (sc === 'ifk') stamp = null;

  // 手・足のアイコン（ボールの位置に）
  let hands: React.ReactNode = null;
  if (bxy) {
    if (sc === 'answer') hands = <Gloves x={bxy.x} y={bxy.y} p={sp(A_CATCH, 'snappy')} color={C.coral} />;
    if (sc === 'ok') {
      const c1 = t < S2_KICK - 0.25 ? sp(S1_CATCH - 0.05) : 0;
      const c2 = t >= S2_CATCH - 0.05 ? sp(S2_CATCH - 0.05) : 0;
      if (c1 > 0.01) hands = <Gloves x={bxy.x} y={bxy.y} p={c1} color={C.emerald} />;
      if (c2 > 0.01) hands = <Gloves x={bxy.x} y={bxy.y} p={c2} color={C.emerald} />;
    }
    if (sc === 'throw') hands = <Gloves x={bxy.x} y={bxy.y} p={t > TH_CATCH - 0.05 ? sp(TH_CATCH - 0.05) : 0} color={C.coral} />;
  }

  // 軌跡
  const trails: React.ReactNode[] = [];
  if (sc === 'hook' || sc === 'answer') trails.push(<Trail key="h" a={P(MATE)} b={P(GK_BALL)} u={lin(t, H_KICK, H_KICK + 1.25)} />);
  if (sc === 'ok') {
    if (t < S2_KICK - 0.25) trails.push(<Trail key="s1" a={P(OPP)} b={P({ d: 11.7, w: 1.6 })} u={lin(t, S1_KICK, S1_CATCH)} color={BLUE} op={0.9} />);
    else {
      trails.push(<Trail key="s2a" a={P(OPP)} b={P(mixM(OPP, DEFL, 0.86))} u={lin(t, S2_KICK, S2_HIT)} color={BLUE} op={0.9} />);
      trails.push(<Trail key="s2b" a={P(mixM(OPP, DEFL, 0.86))} b={P(DEFL_TO)} u={lin(t, S2_HIT, S2_CATCH)} arc={2.2 * PX * z} op={0.7} />);
    }
  }
  if (sc === 'axis') trails.push(<Trail key="ax" a={P(MATE)} b={P(GK_BALL)} u={lin(t, AX_KICK, AX_KICK + 1.6)} color={C.yellow} op={0.85} />);
  if (sc === 'throw') trails.push(<Trail key="th" a={P({ d: THROWER.d, w: THROWER.w - 1.2 })} b={P(GK_BALL)} u={lin(t, TH_THROW, TH_CATCH)} arc={6 * PX * z} op={0.7} />);
  if (sc === 'summary') trails.push(<Trail key="su" a={P(MATE)} b={P({ d: 11.9, w: 0.5 })} u={lin(t, SU_KICK, SU_RECV)} />);

  // 「？」（フック：ボールはキーパーの手前で止まる）
  const qP = sc === 'hook' ? sp(H_HOLD, 'thud') : sc === 'answer' ? lin(t, A_CATCH - 0.35, A_CATCH - 0.1, 1, 0) : 0;
  // 軸：蹴った味方の輪
  const ring = sc === 'axis' ? lin(t, AX_KICK - 0.3, AX_KICK) : 0;
  // まとめ：足で受けた
  const footP = sc === 'summary' ? sp(SU_RECV - 0.05) : 0;
  const ballH = ball ? ball.h * PX * z : 0;

  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
      <defs>
        <clipPath id="bpClip"><rect x={CLIP.x} y={CLIP.y} width={CLIP.w} height={CLIP.h} rx={18} /></clipPath>
      </defs>
      <g clipPath="url(#bpClip)" opacity={dim}>
        <rect x={CLIP.x} y={CLIP.y} width={CLIP.w} height={CLIP.h} fill={C.navy2} />
        <g transform={`translate(${MID_X} ${BASE_Y}) scale(${z}) translate(${-MID_X} ${-GOAL_Y})`}>
          <PitchTop />
          {/* 自陣ペナルティーエリアの強調（答えの場面） */}
          <rect x={toX(-20.16)} y={GOAL_Y} width={40.32 * PX} height={16.5 * PX} fill="none" stroke={C.coral} strokeWidth={6} opacity={areaGlow * 6} />
        </g>
        {trails}
        {/* 相手 */}
        <Player {...P(opp9)} team="blue" label="9" r={r} opacity={oppOp} />
        <Player {...P(opp7)} team="blue" label="7" r={r} opacity={sc === 'ifk' ? 1 : 0} />
        {/* 味方 */}
        <Player {...P(MATE)} team="yellow" label="4" r={r} opacity={mateOp} ring={ring} ringColor={C.yellow} />
        <Player {...P(DEFL)} team="yellow" label="3" r={r} opacity={deflOp} />
        <Player {...P(THROWER)} team="yellow" label="2" r={r} opacity={throwOp} />
        {sc === 'throw' && (
          // スローイン：頭上の両手
          <g opacity={throwOp * lin(t, TH_THROW + 0.2, TH_THROW + 0.5, 1, 0.35)}>
            <Gloves x={P(THROWER).x - 6} y={P(THROWER).y - r - 22} p={1} color={C.navy3} />
          </g>
        )}
        {/* キーパー */}
        <Player {...P(gkM)} team="yellow" label="GK" r={r} ring={sc === 'answer' || sc === 'throw' ? lin(t, sc === 'answer' ? A_X : TH_X, (sc === 'answer' ? A_X : TH_X) + 0.25) : sc === 'summary' ? footP : 0}
          ringColor={sc === 'summary' ? C.emerald : C.coral} />
        {sc === 'axis' && <KickBurst {...P(MATE)} t={t} at={AX_KICK} />}
        {(sc === 'hook') && <KickBurst {...P(MATE)} t={t} at={H_KICK} color={C.white} />}
        {sc === 'ok' && <KickBurst {...P(OPP)} t={t} at={S1_KICK} color={BLUE} />}
        {sc === 'ok' && <KickBurst {...P(OPP)} t={t} at={S2_KICK} color={BLUE} />}
        {sc === 'ok' && <KickBurst {...P(mixM(OPP, DEFL, 0.86))} t={t} at={S2_HIT} color={C.white} />}
        {sc === 'summary' && <KickBurst {...P(MATE)} t={t} at={SU_KICK} color={C.white} />}
        {bxy && <Ball x={bxy.x} y={bxy.y - ballH} r={15 * z} />}
        {hands}
        {sc === 'summary' && bxy && <Foot x={bxy.x + 46} y={bxy.y + 18} p={footP} />}
        {stamp}
        {qP > 0.01 && (
          <g transform={`translate(${P(GK_BALL).x + 78} ${P(GK_BALL).y + 58}) scale(${qP})`}>
            <circle r={40} fill={C.yellow} stroke={C.navy} strokeWidth={6} />
            <text y={19} textAnchor="middle" fontFamily="NotoSansJP" fontWeight={900} fontSize={56} fill={C.navy}>?</text>
          </g>
        )}
        {sc === 'ifk' && (
          // 相手ボールの印（ボールの周りの青い輪）
          <circle cx={P(GK_BALL).x} cy={P(GK_BALL).y} r={30 * z} fill="none" stroke={BLUE} strokeWidth={8} opacity={lin(t, FK_IN, FK_IN + 0.3)} />
        )}
      </g>
    </svg>
  );
};

// ---- 見出し ----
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

// 出典表記（小さく）
const SOURCE_LINES = ['出典：JFAサッカー競技規則2026/27', '第12条『間接フリーキック』'];
const Source: React.FC<{ center?: boolean; color?: string }> = ({ center, color = C.mute }) => (
  <div style={{ textAlign: center ? 'center' : 'left' }}>
    {SOURCE_LINES.map((l) => <Txt key={l} size={30} weight={700} color={color} style={{ lineHeight: 1.35 }}>{l}</Txt>)}
  </div>
);
// 条文の引用（答えの場面、「味方が意図的にキックしたボールを…」から次の場面の直前まで）
const QUOTE_LINES = ['「ボールが味方競技者によって', '意図的にゴールキーパーに', 'キックされる」'];
const Quote: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const p = Math.min(1, sp(Q_IN, 'soft'));
  const out = lin(t, Q_OUT, Q_OUT + 0.3, 1, 0);
  if (t < Q_IN || out <= 0) return null;
  return (
    <Abs y={SAFE.top + 12} style={{ opacity: p * out, transform: `translateY(${(1 - p) * 24}px)` }}>
      <div style={{ background: 'rgba(28,37,65,0.94)', border: `3px solid ${C.navy3}`, borderLeft: `14px solid ${C.coral}`, borderRadius: 22, padding: '18px 28px 16px 28px' }}>
        {QUOTE_LINES.map((l) => <Txt key={l} size={52} weight={900} style={{ lineHeight: 1.34 }}>{l}</Txt>)}
        <div style={{ marginTop: 10 }}><Source /></div>
      </div>
    </Abs>
  );
};

// 1. フック
const Hook: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('hook');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <SceneChip bg={C.emerald} p={sp(0.1)}>少年サッカー</SceneChip>
      <Abs y={SAFE.top + 82}>
        <Head2 a={sp(cue('味方からのバックパス', -0.1), 'thud')} b={sp(cue('キーパーは手で', -0.05), 'thud')} l1="味方からのバックパス" l2="手で取れる？" s1={72} s2={124} />
      </Abs>
    </AbsoluteFill>
  );
};

// 2. 答え
const Answer: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('answer');
  const headOut = lin(t, Q_IN - 0.35, Q_IN - 0.05, 1, 0);
  return (
    <AbsoluteFill style={{ opacity: op }}>
      {headOut > 0 && (
        <div style={{ opacity: headOut }}>
          <SceneChip bg={C.coral} color={C.white} p={sp(scene('answer').start + 0.15)}>答え</SceneChip>
          <Abs y={SAFE.top + 96}>
            <div style={{ transform: `scale(${sp(cue('取れません', -0.05), 'thud')})`, transformOrigin: 'left center' }}>
              <Txt size={150} color={C.coral} stroke={14}>取れない</Txt>
            </div>
          </Abs>
        </div>
      )}
      <Quote />
    </AbsoluteFill>
  );
};

// 3. OK例
const Ok: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('ok');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <SceneChip bg={C.emerald} p={sp(scene('ok').start + 0.15)}>ただし</SceneChip>
      <Abs y={SAFE.top + 96}>
        <div style={{ transform: `scale(${sp(S1_CATCH - 0.1, 'thud')})`, transformOrigin: 'left center' }}>
          <Txt size={124} color={C.emerald} stroke={12}>手で取れる</Txt>
        </div>
        <div style={{ display: 'flex', gap: 16, marginTop: 14 }}>
          <div style={{ transform: `scale(${sp(S1_CATCH, 'snappy')})`, transformOrigin: 'left center' }}>
            <Chip bg={C.navy2} color={C.white} size={40} style={{ border: `3px solid ${BLUE}` }}>相手のシュート</Chip>
          </div>
          <div style={{ transform: `scale(${sp(S2_CATCH, 'snappy')})`, transformOrigin: 'left center' }}>
            <Chip bg={C.navy2} color={C.white} size={40} style={{ border: `3px solid ${C.yellow}` }}>跳ね返り</Chip>
          </div>
        </div>
      </Abs>
    </AbsoluteFill>
  );
};

// 4. 軸
const Axis: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('axis');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 20}>
        <Head2 a={sp(cue('味方が意図的に', -0.1), 'thud')} b={sp(cue('味方が意図的に', 0.35), 'thud')} l1="味方が" l2={'意図的に\n蹴ったか'} s1={88} s2={118} />
      </Abs>
    </AbsoluteFill>
  );
};

// 5. スローイン
const Throw: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('throw');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <SceneChip bg={C.coral} color={C.white} p={sp(scene('throw').start + 0.15)}>これも反則</SceneChip>
      <Abs y={SAFE.top + 96}>
        <Head2 a={sp(cue('味方のスローインを', 0), 'thud')} b={sp(TH_X - 0.05, 'thud')} l1="スローインを" l2="直接、手で×" c2={C.coral} s1={84} s2={116} />
      </Abs>
    </AbsoluteFill>
  );
};

// 6. 間接フリーキック
const Ifk: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('ifk');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <SceneChip bg={C.coral} color={C.white} p={sp(scene('ifk').start + 0.15)}>反則したら</SceneChip>
      <Abs y={SAFE.top + 96}>
        <Head2 a={sp(FK_IN, 'thud')} b={sp(FK_IN + 0.35, 'thud')} l1="相手チームの" l2="間接フリーキック" s1={80} s2={104} />
      </Abs>
    </AbsoluteFill>
  );
};

// 7. まとめ
const Summary: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('summary');
  const a = sp(cue('バックパスは足で', -0.05), 'thud');
  const b = sp(SU_RECV - 0.1, 'thud');
  const c = sp(SU_2, 'soft');
  const subBtn = sp(END_AT, 'thud');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <SceneChip bg={C.emerald} p={sp(scene('summary').start + 0.15)}>まとめ</SceneChip>
      <Abs y={SAFE.top + 82}>
        <Head2 a={a} b={b} l1="バックパスは" l2="足で受ける" c2={C.emerald} s1={84} s2={136} />
        <div style={{ opacity: Math.min(1, c), transform: `translateY(${(1 - Math.min(1, c)) * 20}px)`, marginTop: 18 }}>
          <Txt size={54} stroke={7}>{'手で取れるのは'}</Txt>
          <Txt size={62} color={C.yellow} stroke={8}>{'意図的なキックじゃないとき'}</Txt>
        </div>
      </Abs>
      <Abs y={1120} center style={{ opacity: Math.min(1, subBtn), transform: `scale(${0.7 + 0.3 * subBtn})` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, background: C.coral, borderRadius: 60, padding: '20px 44px' }}>
          <svg width={54} height={54} viewBox="0 0 54 54"><circle cx={27} cy={27} r={25} fill={C.white} /><path d="M 21 15 L 39 27 L 21 39 Z" fill={C.coral} /></svg>
          <Txt size={58} color={C.white}>チャンネル登録</Txt>
        </div>
        <Txt size={34} weight={700} color={C.white} style={{ marginTop: 16 }}>サッカー指導者ラボ</Txt>
      </Abs>
      <Abs y={1330} center style={{ opacity: lin(t, SU_2 + 0.2, SU_2 + 0.6) }}>
        <Source center color="#C9D4E5" />
      </Abs>
    </AbsoluteFill>
  );
};

export const Backpass: React.FC = () => {
  ensureFont();
  const { t } = useT();
  const vis = (id: SceneId) => t >= scene(id).start - 0.01 && t < scene(id).end + 0.3;
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <Board />
      {vis('hook') && <Hook />}
      {vis('answer') && <Answer />}
      {vis('ok') && <Ok />}
      {vis('axis') && <Axis />}
      {vis('throw') && <Throw />}
      {vis('ifk') && <Ifk />}
      {vis('summary') && <Summary />}
      <Subtitles subs={subs} marks={MARKS} />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};
