import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, SOLE_PATH, Txt } from './parts';
import { Marks, Subtitles, Sub } from './Subtitle';
import { BALL_Y, BOARD, LX, OE, P_OUT, R, SLIVER, LineView } from './linePitch';
import timing from './timing/09-line.json';

// 9本目「このボール、もう出た？ライン判定の見方」
// 真上から見たタッチライン付近の拡大図（ボールとラインの実寸比：ボール直径22cm・ライン幅12cm）。
// かかっている（イン）／全体が越えた（アウト）／空中（真上から見た位置で判定）／足は外・ボールは中（続行）

type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];

const MARKS: Marks = [
  [/インプレー|中なら|中です/g, C.emerald],
  [/全体/g, C.yellow],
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
const mv = (t: number, t0: number, t1: number, a: number, b: number) => a + (b - a) * ease(lin(t, t0, t1));

// ---- 主要な時刻（字幕＝音声の時計） ----
const LAST = T.sentences[T.sentences.length - 1];
const END_AT = LAST.end + 0.1;                         // 末尾2秒：シリーズ番号＋次回予告
const H_IN = cue('まだ中です', -0.15);
const Q_ROLL = scene('question').start + 0.1;
const Q_MARK = cue('もう出たと', 0.1);
const AX_GUIDE = cue('見るのは', 0);
const AX_MOVE0 = cue('ボールの全体が', 0.05);
const AX_MOVE1 = cue('ラインを越えたか', 0.55);
const IP_BACK = scene('inplay').start + 0.05;
const IP_GLOW = cue('かかっていれば', -0.25);
const IP_IN = cue('まだインプレー', 0);
const AR_FLY0 = cue('空中でも同じ', 0.15);
const AR_FLY1 = cue('真上から見て', -0.2);
const AR_IN = cue('真上から見て', 0.25);
const AR_GO0 = cue('全体が越えたかで', 0.0);
const AR_GO1 = AR_GO0 + 0.9;
const AR_LAND1 = AR_GO1 + 0.8;
const FT_ROLL = scene('feet').start + 0.05;
const FT_FEET = cue('選手の足が', 0.1);
const FT_GO = cue('プレーは続き', 0);
const SU_1 = cue('ライン判定は', -0.1);
const QUOTE_IN = scene('axis').start + 0.1;

const AIR_START = 300;
const FEET_X = 585;

type BallState = { x: number; lift: number };
const ballAt = (t: number): BallState => {
  const sc = sceneAt(t);
  if (sc === 'hook') return { x: mv(t, 0.15, 1.1, 260, SLIVER), lift: 0 };
  if (sc === 'question') return { x: mv(t, Q_ROLL, Q_ROLL + 0.9, 330, SLIVER), lift: 0 };
  if (sc === 'axis') return { x: mv(t, AX_MOVE0, AX_MOVE1, SLIVER, P_OUT), lift: 0 };
  if (sc === 'inplay') return { x: mv(t, IP_BACK, IP_BACK + 0.7, P_OUT, SLIVER), lift: 0 };
  if (sc === 'air') {
    if (t < AR_GO0) {
      const u = lin(t, AR_FLY0, AR_FLY1);
      return { x: mv(t, AR_FLY0, AR_FLY1, AIR_START, SLIVER), lift: Math.sin((Math.PI / 2) * u) };
    }
    if (t < AR_GO1) return { x: mv(t, AR_GO0, AR_GO1, SLIVER, P_OUT + 10), lift: 1 };
    const u = lin(t, AR_GO1, AR_LAND1);
    return { x: P_OUT + 10 + (840 - P_OUT - 10) * u, lift: Math.cos((Math.PI / 2) * u) };
  }
  if (sc === 'feet') return { x: mv(t, FT_ROLL, FT_ROLL + 0.8, 300, FEET_X), lift: 0 };
  return { x: SLIVER, lift: 0 };
};
// ボールの内側の端がラインの外側の端を越えた時刻（＝アウトになった瞬間）
const crossTime = (t0: number, t1: number) => {
  for (let t = t0; t <= t1; t += 1 / 240) if (ballAt(t).x - R > OE) return t;
  return t1;
};
const AX_OUT = crossTime(AX_MOVE0, AX_MOVE1);
const AR_OUT = crossTime(AR_GO0, AR_GO1);

// ---- 判定の札（図の左下。ライン・ボールには重ねない） ----
type Verdict = 'in' | 'out' | 'q' | 'go';
const VERDICT: Record<Verdict, { bg: string; fg: string; mark: string; label: string }> = {
  in: { bg: C.emerald, fg: C.navy, mark: '○', label: 'イン' },
  out: { bg: C.coral, fg: C.white, mark: '×', label: 'アウト' },
  q: { bg: C.yellow, fg: C.navy, mark: '', label: '？' },
  go: { bg: C.emerald, fg: C.navy, mark: '○', label: '続行' },
};
const VerdictTag: React.FC<{ v: Verdict; p: number }> = ({ v, p }) => {
  if (p <= 0.01) return null;
  const d = VERDICT[v];
  return (
    <div style={{ position: 'absolute', left: BOARD.x0 + 28, top: BOARD.y1 - 136, transform: `scale(${0.5 + 0.5 * p})`, transformOrigin: 'left center', opacity: Math.min(1, p * 1.5) }}>
      <Chip bg={d.bg} color={d.fg} size={64} style={{ border: `5px solid ${C.navy}` }}>{d.mark ? `${d.mark} ${d.label}` : d.label}</Chip>
    </div>
  );
};

// ---- 足（真上から見た足裏）。ライン外に置く ----
const Soles: React.FC<{ p: number }> = ({ p }) => (
  <g opacity={Math.min(1, p * 1.4)}>
    {[{ x: 690, y: 900, r: -12 }, { x: 790, y: 980, r: 8 }].map((f, i) => (
      <g key={i} transform={`translate(${f.x} ${f.y}) rotate(${f.r}) scale(${0.62 * (0.6 + 0.4 * p)})`}>
        <path d={SOLE_PATH} fill={C.navy3} stroke={C.white} strokeWidth={8} />
      </g>
    ))}
  </g>
);

// ---- 図（全シーン共通） ----
const Board: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const sc = sceneAt(t);
  if (sc === 'summary') return null;
  const b = ballAt(t);
  // シーンの切り替えでボールを置き直すときは一瞬だけ薄くする
  const sceneStart = scene(sc).start;
  const fadeIn = sc === 'hook' ? 1 : lin(t, sceneStart, sceneStart + 0.2);
  let overlap = 0, guide = 0, gap = 0, tick = 0, proj = 0;
  if (sc === 'hook') { overlap = lin(t, H_IN - 0.1, H_IN + 0.15); guide = overlap; }
  if (sc === 'axis') { guide = lin(t, AX_GUIDE, AX_GUIDE + 0.3); tick = lin(t, AX_MOVE0 - 0.3, AX_MOVE0); gap = lin(t, AX_OUT, AX_OUT + 0.15); }
  if (sc === 'inplay') { overlap = lin(t, IP_GLOW, IP_GLOW + 0.25); guide = 1; }
  if (sc === 'air') {
    proj = lin(t, AR_FLY0, AR_FLY0 + 0.3);
    guide = lin(t, AR_IN - 0.3, AR_IN);
    overlap = t < AR_GO0 ? lin(t, AR_IN - 0.15, AR_IN + 0.1) : lin(t, AR_GO0, AR_GO0 + 0.2, 1, 0);
    gap = t < AR_GO1 + 0.1 ? lin(t, AR_OUT, AR_OUT + 0.15) : lin(t, AR_GO1 + 0.1, AR_GO1 + 0.3, 1, 0);
  }
  if (sc === 'feet') guide = 0;
  // 空中の一時停止の印
  const pause = sc === 'air' ? Math.min(lin(t, AR_FLY1, AR_FLY1 + 0.15), lin(t, AR_GO0 - 0.1, AR_GO0, 1, 0)) : 0;
  const pause2 = sc === 'air' ? Math.min(lin(t, AR_OUT, AR_OUT + 0.1), lin(t, AR_GO1, AR_GO1 + 0.1, 1, 0)) : 0;
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
      <LineView ballX={b.x} lift={b.lift} ballOpacity={fadeIn} overlap={overlap} guide={guide} gap={gap} tick={tick} proj={proj}
        q={sc === 'question' ? sp(Q_MARK, 'thud') : 0} ballRing={sc === 'feet' ? lin(t, FT_GO - 0.1, FT_GO + 0.2) : 0}>
        {sc === 'feet' && <Soles p={sp(FT_FEET)} />}
        {sc === 'feet' && (
          <text x={750} y={1200} textAnchor="middle" fontFamily="NotoSansJP" fontWeight={900} fontSize={40} fill={C.white} opacity={lin(t, FT_FEET + 0.2, FT_FEET + 0.5)}>選手の足</text>
        )}
        {Math.max(pause, pause2) > 0.01 && (
          <g transform={`translate(${BOARD.x0 + 46} ${BOARD.y0 + 92})`} opacity={Math.max(pause, pause2)}>
            <rect x={-8} y={-34} width={190} height={56} rx={14} fill="rgba(11,19,43,0.8)" />
            <rect x={6} y={-24} width={10} height={36} fill={C.white} /><rect x={24} y={-24} width={10} height={36} fill={C.white} />
            <text x={48} y={10} fontFamily="NotoSansJP" fontWeight={800} fontSize={32} fill={C.white}>一時停止</text>
          </g>
        )}
      </LineView>
    </svg>
  );
};

const Verdicts: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const sc = sceneAt(t);
  if (sc === 'hook') return <VerdictTag v="in" p={sp(H_IN, 'thud')} />;
  if (sc === 'question') return <VerdictTag v="q" p={sp(Q_MARK, 'thud')} />;
  if (sc === 'axis') return <VerdictTag v="out" p={sp(AX_OUT, 'thud')} />;
  if (sc === 'inplay') return <VerdictTag v="in" p={sp(IP_IN, 'thud')} />;
  if (sc === 'air') {
    if (t < AR_GO0) return <VerdictTag v="in" p={sp(AR_IN, 'thud')} />;
    return <VerdictTag v="out" p={t < AR_OUT ? 0 : sp(AR_OUT, 'thud')} />;
  }
  if (sc === 'feet') return <VerdictTag v="go" p={sp(FT_GO, 'thud')} />;
  return null;
};

// ---- 見出し ----
const Head2: React.FC<{ a: number; b: number; l1: string; l2: string; c2?: string; s1?: number; s2?: number }> = ({ a, b, l1, l2, c2 = C.yellow, s1 = 72, s2 = 132 }) => (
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
const SOURCE_LINES = ['出典：JFAサッカー競技規則2026/27 第9条', '『ボールインプレーおよびボールアウトオブプレー』'];
const Source: React.FC<{ center?: boolean; color?: string; size?: number }> = ({ center, color = C.mute, size = 28 }) => (
  <div style={{ textAlign: center ? 'center' : 'left' }}>
    {SOURCE_LINES.map((l) => <Txt key={l} size={size} weight={700} color={color} style={{ lineHeight: 1.35 }}>{l}</Txt>)}
  </div>
);
// 条文の引用（軸の場面）
const QUOTE_LINES = ['「グラウンド上または空中に', 'かかわらず、ボールが', 'ゴールラインまたはタッチラインを', '完全に越えた」'];

const SceneBox: React.FC<{ id: SceneId; children: React.ReactNode }> = ({ id, children }) => {
  const op = useSceneOpacity(id);
  return <AbsoluteFill style={{ opacity: op }}>{children}</AbsoluteFill>;
};

const Hook: React.FC = () => {
  const sp = useSpring();
  return (
    <SceneBox id="hook">
      <SceneChip bg={C.emerald} p={sp(0.1)}>少年サッカー</SceneChip>
      <Abs y={SAFE.top + 82}>
        <Head2 a={sp(cue('ラインにかかって', -0.1), 'thud')} b={sp(H_IN - 0.05, 'thud')} l1="ラインにかかってたら" l2="まだ中" c2={C.emerald} s2={150} />
      </Abs>
    </SceneBox>
  );
};
const Question: React.FC = () => {
  const sp = useSpring();
  return (
    <SceneBox id="question">
      <SceneChip bg={C.yellow} p={sp(scene('question').start + 0.15)}>判定クイズ</SceneChip>
      <Abs y={SAFE.top + 82}>
        <Head2 a={sp(cue('このボール', -0.1), 'thud')} b={sp(cue('もう出たと', -0.05), 'thud')} l1="このボール" l2="もう出た？" s1={84} s2={150} />
      </Abs>
    </SceneBox>
  );
};
const Axis: React.FC = () => {
  const sp = useSpring();
  const p = Math.min(1, sp(QUOTE_IN, 'soft'));
  return (
    <SceneBox id="axis">
      <Abs y={SAFE.top + 4} style={{ opacity: p, transform: `translateY(${(1 - p) * 24}px)` }}>
        <div style={{ background: 'rgba(28,37,65,0.94)', border: `3px solid ${C.navy3}`, borderLeft: `14px solid ${C.yellow}`, borderRadius: 22, padding: '14px 24px 12px 24px' }}>
          {QUOTE_LINES.map((l) => <Txt key={l} size={46} weight={900} style={{ lineHeight: 1.3 }}>{l}</Txt>)}
          <div style={{ marginTop: 8 }}><Source size={26} /></div>
        </div>
      </Abs>
    </SceneBox>
  );
};
const InPlay: React.FC = () => {
  const sp = useSpring();
  return (
    <SceneBox id="inplay">
      <SceneChip bg={C.emerald} p={sp(scene('inplay').start + 0.15)}>ケース1</SceneChip>
      <Abs y={SAFE.top + 82}>
        <Head2 a={sp(cue('一部でも', -0.1), 'thud')} b={sp(IP_IN - 0.05, 'thud')} l1="少しでも" l2="かかればイン" c2={C.emerald} s1={84} s2={124} />
      </Abs>
    </SceneBox>
  );
};
const Air: React.FC = () => {
  const sp = useSpring();
  return (
    <SceneBox id="air">
      <SceneChip bg={C.yellow} p={sp(scene('air').start + 0.15)}>ケース2</SceneChip>
      <Abs y={SAFE.top + 82}>
        <Head2 a={sp(cue('空中でも同じ', -0.1), 'thud')} b={sp(cue('空中でも同じ', 0.5), 'thud')} l1="空中でも" l2="同じ" s1={84} s2={150} />
      </Abs>
    </SceneBox>
  );
};
const Feet: React.FC = () => {
  const sp = useSpring();
  return (
    <SceneBox id="feet">
      <SceneChip bg={C.coral} color={C.white} p={sp(scene('feet').start + 0.15)}>ケース3</SceneChip>
      <Abs y={SAFE.top + 82}>
        <Head2 a={sp(cue('選手の足が', -0.1), 'thud')} b={sp(cue('ボールが中なら', -0.05), 'thud')} l1="見るのは" l2="ボールだけ" c2={C.emerald} s1={84} s2={132} />
      </Abs>
    </SceneBox>
  );
};

// まとめ：3つの小さな図（かかる＝イン／全体が越えた＝アウト／空中も同じ）
const MINI = [
  { label: ['少しでも', 'かかる'], v: 'in' as Verdict, x: SLIVER, lift: 0, overlap: 1, gap: 0 },
  { label: ['全体が', '越えた'], v: 'out' as Verdict, x: P_OUT, lift: 0, overlap: 0, gap: 1 },
  { label: ['空中も', '同じ'], v: 'in' as Verdict, x: SLIVER, lift: 1, overlap: 1, gap: 0 },
];
const Summary: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const s0 = scene('summary').start;
  const rowY = [700, 925, 1150];
  return (
    <SceneBox id="summary">
      <SceneChip bg={C.emerald} p={sp(s0 + 0.15)}>まとめ</SceneChip>
      <Abs y={SAFE.top + 82}>
        <Head2 a={sp(cue('まとめると', -0.1), 'thud')} b={sp(SU_1 + 0.3, 'thud')} l1="ライン判定は" l2="ボールの全体" s1={84} s2={136} />
      </Abs>
      {MINI.map((m, i) => {
        const p = sp(s0 + 0.3 + i * 0.35, 'soft');
        const d = VERDICT[m.v];
        return (
          <div key={i} style={{ position: 'absolute', left: BOARD.x0, top: rowY[i], width: BOARD.x1 - BOARD.x0, height: 205, opacity: Math.min(1, p), transform: `translateX(${(1 - Math.min(1, p)) * 40}px)` }}>
            <div style={{ position: 'absolute', left: 0, top: 0, width: 440, height: 205, background: C.navy2, borderRadius: 18, display: 'flex', alignItems: 'center', gap: 22, paddingLeft: 26 }}>
              <div>{m.label.map((l) => <Txt key={l} size={50} stroke={0}>{l}</Txt>)}</div>
              <Chip bg={d.bg} color={d.fg} size={44}>{`${d.mark} ${d.label}`}</Chip>
            </div>
            <svg width={400} height={205} viewBox="0 0 400 205" style={{ position: 'absolute', left: 450, top: 0 }}>
              <defs><clipPath id={`mini${i}`}><rect width={400} height={205} rx={18} /></clipPath></defs>
              <g clipPath={`url(#mini${i})`}>
                {/* 図の中心（ライン中心 LX, ボール高さ BALL_Y）を小枠の中央付近へ */}
                <g transform={`translate(${170} ${102}) scale(0.62) translate(${-LX} ${-BALL_Y})`}>
                  <LineView ballX={m.x} lift={m.lift} overlap={m.overlap} guide={1} gap={m.gap} tick={0} proj={m.lift} q={0} ballRing={0} mini />
                </g>
              </g>
            </svg>
          </div>
        );
      })}
      <Abs y={1405} center style={{ opacity: lin(t, s0 + 0.5, s0 + 0.9) }}>
        <Source center color="#C9D4E5" size={30} />
      </Abs>
    </SceneBox>
  );
};

// 末尾2秒：シリーズ番号＋次回予告
const EndCard: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = lin(t, END_AT, END_AT + 0.2);
  if (op <= 0) return null;
  return (
    <AbsoluteFill style={{ background: C.navy, opacity: op }}>
      <Abs y={560} center>
        <div style={{ transform: `scale(${sp(END_AT + 0.05, 'thud')})` }}>
          <Chip bg={C.emerald} size={64}>判定図解 #9</Chip>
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

export const Line: React.FC = () => {
  ensureFont();
  const { t } = useT();
  const vis = (id: SceneId) => t >= scene(id).start - 0.01 && t < scene(id).end + 0.3;
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <Board />
      <Verdicts />
      {vis('hook') && <Hook />}
      {vis('question') && <Question />}
      {vis('axis') && <Axis />}
      {vis('inplay') && <InPlay />}
      {vis('air') && <Air />}
      {vis('feet') && <Feet />}
      {vis('summary') && <Summary />}
      <Subtitles subs={subs} marks={MARKS} />
      <EndCard />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};

