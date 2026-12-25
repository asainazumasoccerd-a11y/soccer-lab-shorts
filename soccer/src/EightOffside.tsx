import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, FONT, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Txt } from './parts';
import { Marks, Subtitles, Sub } from './Subtitle';
import { Cam, Dot, F11, F8, Field, KICK11, KICK8, LINE11, LINE8, MEN11, MEN8, Match, RECV11, RECV8, Tag, at, mixCam, mixP, radius } from './eightPitch';
import timing from './timing/11-8aside-offside.json';

// 11本目「8人制にオフサイドはある？」
// フック（オフサイドの場面）→ クイズ（コート全体）→ 変えている部分（人数・コート・交代・時間）→ 引用（変えていない）
// → 11人制と並べて同じ判定 → 要項でなしの例外 → まとめ → 予告

type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];
const MARKS: Marks = [[/人数|コートの大きさ|交代|試合時間/g, C.yellow], [/入っていません/g, C.emerald], [/要項/g, C.yellow]];

const cue = (contains: string, offset = 0) => {
  const s = subs.find((x) => x.text.includes(contains));
  if (!s) throw new Error(`cue not found: ${contains}`);
  return s.start + offset;
};
type SceneId = keyof Timing['scenes'];
const scene = (id: SceneId) => T.scenes[id];
const ORDER = T.sceneOrder as SceneId[];
const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

const LAST = T.sentences[T.sentences.length - 1];
const END_AT = LAST.end + 0.1; // 末尾2秒：シリーズ番号＋次回予告
const H_LINE = cue('オフサイドはあります', -0.35);
const H_TAG = cue('オフサイドはあります', 0.1);
const Q0 = scene('question').start;
const Q_ASK = cue('オフサイドはあると', 0);
const C0 = scene('changes').start;
const C_N = subs.find((s) => s.text === '人数、')!.start;
const C_COURT = cue('コートの大きさ', 0);
const C_SWAP = subs.find((s) => s.text === '交代、')!.start;
const C_TIME = cue('試合時間', 0);
const A0 = scene('axis').start;
const A_NOT = cue('変えている部分に', 0.1);
const S0 = scene('same').start;
const S_SAME = cue('11人制と同じ', 0);
const V0 = scene('caveat').start;
const V_OFF = cue('要項でなしに', 0);
const M0 = scene('summary').start;
const M_YES = cue('原則あり', 0);
const M_CHECK = cue('大会要項を確認', 0);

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
        <div style={{ transform: `scale(${sp(t2, 'thud')})`, transformOrigin: 'left center' }}><Txt size={s2} color={c2} stroke={12}>{l2}</Txt></div>
      </Abs>
    </>
  );
};

// 出典・引用
const SOURCE_LINES = ['出典：JFA 8人制サッカー競技規則［2020.12.01］／', 'サッカー競技規則2026/27 第11条『オフサイド』'];
const Source: React.FC<{ center?: boolean; color?: string; size?: number }> = ({ center, color = '#C9D4E5', size = 30 }) => (
  <div style={{ textAlign: center ? 'center' : 'left' }}>
    {SOURCE_LINES.map((l) => <Txt key={l} size={size} weight={700} color={color} style={{ lineHeight: 1.35 }}>{l}</Txt>)}
  </div>
);
const QUOTE_LINES = ['「これ以外の部分は', '『サッカー競技規則』の規定が', '適用されます」'];

// ---- フック〜引用は1つのコートをカメラでつなぐ ----
const CAM_HOOK: Cam = { cx: 495, top: 690, s: 17 };
const CAM_FULL: Cam = { cx: 495, top: 670, s: 10.8 };
const CAM_SIDE: Cam = { cx: 335, top: 783, s: 6.9 };
const GHOST: Cam = { cx: 335, top: 655, s: 6.9 }; // 同じ縮尺の11人制コート

const MainBoard: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  if (t > scene('axis').end + 0.2) return null;
  let cam = mixCam(CAM_HOOK, CAM_FULL, ease(lin(t, Q0 - 0.05, Q0 + 0.6)));
  if (t >= C0 - 0.05) cam = mixCam(CAM_FULL, CAM_SIDE, ease(lin(t, C0 - 0.05, C0 + 0.6)));
  const hook = t < Q0;
  const inAxis = t >= A0;
  const fadeQ = lin(t, Q0 - 0.05, Q0 + 0.25, 1, 0);
  const ball = t < Q0 + 0.6
    ? mixP(KICK8, RECV8, lin(t, -0.45, 0.4))
    : mixP(RECV8, KICK8, ease(lin(t, Q0 + 0.6, Q0 + 1.4)));
  const line = inAxis ? lin(t, A_NOT, A_NOT + 0.35) : lin(t, H_LINE, H_LINE + 0.3) * fadeQ;
  const nRing = Math.min(lin(t, C_N, C_N + 0.15), lin(t, C_COURT + 0.1, C_COURT + 0.35, 1, 0));
  const ghost = lin(t, C_COURT, C_COURT + 0.35);
  // 交代：黄色4番がタッチラインの外へ、入れ替わりに1人が入る
  const four = MEN8.find((m) => m.team === 'yellow' && m.label === '4')!;
  const sw = ease(lin(t, C_SWAP, C_SWAP + 0.9));
  const swOn = t >= C0 + 0.6;
  const out = at(cam, { d: four.d + 3 * Math.sin(Math.PI * sw), w: four.w + (29.5 - four.w) * sw });
  const inn = at(cam, { d: four.d - 4 + 4 * sw, w: 29.5 + (four.w - 29.5) * sw });
  const op = lin(t, scene('axis').end - 0.05, scene('axis').end + 0.15, 1, 0);
  const tag = at(cam, { d: 8, w: 13 });
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Svg>
        <defs><clipPath id="mb"><rect x={SAFE.left - 4} y={600} width={SAFE.right - SAFE.left + 8} height={1040} /></clipPath></defs>
        <g clipPath="url(#mb)">
          {ghost > 0 && (
            <g opacity={ghost}>
              <rect x={GHOST.cx - (F11.wid / 2) * GHOST.s} y={GHOST.top} width={F11.wid * GHOST.s} height={F11.len * GHOST.s} fill={C.navy2} stroke={C.mute} strokeWidth={5} strokeDasharray="18 12" />
              <text x={GHOST.cx} y={GHOST.top + 78} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={38} fill={C.mute}>11人制のコート</text>
              <text x={GHOST.cx} y={CAM_SIDE.top + F8.len * CAM_SIDE.s + 72} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={40} fill={C.white}>8人制のコート</text>
            </g>
          )}
          <Match cam={cam} line={line} zone={inAxis ? line : line * 0.9} ball={ball}
            trail={[KICK8, RECV8]} trailP={t < Q0 ? lin(t, -0.45, 0.4) * fadeQ : 0}
            ring9={inAxis ? line : lin(t, H_LINE + 0.1, H_LINE + 0.3) * fadeQ} ring9Color={C.coral} allRing={nRing} skip={swOn ? 'yellow4' : undefined}>
            {swOn && <Dot {...out} team="yellow" label="4" r={radius(cam.s)} ring={nRing} ringColor={C.white} opacity={1 - 0.65 * sw} />}
            {swOn && t > C_SWAP - 0.2 && <Dot {...inn} team="yellow" label="" r={radius(cam.s)} opacity={lin(t, C_SWAP - 0.2, C_SWAP)} />}
          </Match>
          {hook && <Tag {...tag} p={sp(H_TAG, 'thud')} text="オフサイド" size={52} />}
        </g>
      </Svg>
    </AbsoluteFill>
  );
};

const Hook: React.FC = () => (
  <SceneBox id="hook">
    <Head chip="少年サッカー" t0={-1} t1={-1} t2={H_LINE + 0.1} l1="8人制でも" l2="オフサイドあり" s1={104} s2={116} />
  </SceneBox>
);
const Question: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const p = sp(Q_ASK + 0.5, 'thud');
  const beat = 1 + 0.05 * Math.sin(t * 7);
  const choice = (x: number, label: string, bg: string, fg: string) => (
    <div style={{ position: 'absolute', left: x, top: 960, width: 142, height: 142, borderRadius: 30, background: bg, border: `5px solid ${C.navy}`, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${p * beat})` }}>
      <Txt size={58} color={fg}>{label}</Txt>
    </div>
  );
  return (
    <SceneBox id="question">
      <Head chip="判定クイズ" chipBg={C.yellow} t0={Q0 + 0.15} t1={cue('8人制に', -0.05)} t2={Q_ASK - 0.05} l1="8人制に" l2="オフサイドはある？" s1={92} s2={94} />
      {choice(66, 'あり', C.emerald, C.navy)}
      {choice(782, 'なし', C.coral, C.white)}
    </SceneBox>
  );
};

// 変えている部分のカード
const Icon: React.FC<{ k: number; t: number }> = ({ k, t }) => {
  const st = { stroke: C.navy, strokeWidth: 6, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <svg width={72} height={72} viewBox="0 0 72 72">
      {k === 0 && <g fill={C.navy}><circle cx={24} cy={22} r={11} /><path d="M6 60 Q6 38 24 38 Q42 38 42 60 Z" /><circle cx={50} cy={26} r={9} /><path d="M46 60 Q46 46 42 42 Q66 34 66 60 Z" /></g>}
      {k === 1 && <g {...st}><rect x={14} y={6} width={44} height={60} /><path d="M14 36 H58" /><circle cx={36} cy={36} r={9} /></g>}
      {k === 2 && <g {...st}><path d="M8 26 H60 M46 12 L60 26 L46 38" /><path d="M64 50 H12 M26 38 L12 50 L26 64" /></g>}
      {k === 3 && <g {...st}><circle cx={36} cy={36} r={28} /><path d="M36 36 V18" transform={`rotate(${Math.max(0, t - C_TIME) * 220} 36 36)`} /><path d="M36 36 H48" /></g>}
    </svg>
  );
};
const CARDS = ['人数', 'コート', '交代', '時間'];
const CARD_T = [C_N, C_COURT, C_SWAP, C_TIME];
const Cards: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  if (t < C0 || t > scene('axis').end + 0.2) return null;
  const op = lin(t, scene('axis').end - 0.05, scene('axis').end + 0.15, 1, 0) * lin(t, C0, C0 + 0.25);
  const dim = lin(t, A_NOT - 0.1, A_NOT + 0.2, 1, 0.5);
  const off = sp(cue('オフサイドは、', 0.05), 'thud'), not = sp(A_NOT + 0.35, 'thud');
  const X = 625, WD = 295;
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <div style={{ opacity: dim }}>
        <Abs x={X} y={652} w={WD} center><Txt size={38} color={C.yellow}>変えている部分</Txt></Abs>
        {CARDS.map((c, i) => {
          const p = sp(CARD_T[i], 'thud');
          return (
            <div key={c} style={{ position: 'absolute', left: X, top: 712 + i * 104, width: WD, height: 92, borderRadius: 20, border: `4px dashed ${C.navy3}` }}>
              <div style={{ position: 'absolute', inset: -4, borderRadius: 20, background: C.yellow, display: 'flex', alignItems: 'center', gap: 18, paddingLeft: 20, transform: `scale(${p})`, opacity: Math.min(1, p * 2) }}>
                <Icon k={i} t={t} /><Txt size={52} color={C.navy}>{c}</Txt>
              </div>
            </div>
          );
        })}
        <Abs x={X} y={1126} w={WD} center style={{ opacity: lin(t, C_TIME + 0.4, C_TIME + 0.6) }}><Txt size={34} color={C.mute} weight={800}>など</Txt></Abs>
      </div>
      {off > 0.01 && (
        <div style={{ position: 'absolute', left: X, top: 1196, width: WD, transform: `scale(${off})`, background: C.emerald, borderRadius: 22, padding: '16px 0 18px', textAlign: 'center', boxShadow: `0 0 0 6px ${C.navy}` }}>
          <Txt size={52} color={C.navy}>オフサイド</Txt>
          <div style={{ height: 50, transform: `scale(${not})` }}><Txt size={40} color={C.navy} weight={900}>変えていない</Txt></div>
        </div>
      )}
    </AbsoluteFill>
  );
};
const Changes: React.FC = () => (
  <SceneBox id="changes">
    <Head chip="11人制とくらべると" t0={C0 + 0.15} t1={C0 + 0.3} t2={C0 + 0.55} l1="8人制の" l2="違いはここ" s1={92} s2={132} />
  </SceneBox>
);
const Axis: React.FC = () => {
  const sp = useSpring();
  const p = Math.min(1, sp(A0 + 0.05, 'soft'));
  return (
    <SceneBox id="axis">
      <Abs y={SAFE.top + 6} style={{ opacity: p, transform: `translateY(${(1 - p) * 24}px)` }}>
        <div style={{ width: 850, boxSizing: 'border-box', background: C.navy2, border: `3px solid ${C.navy3}`, borderLeft: `14px solid ${C.yellow}`, borderRadius: 22, padding: '18px 26px 18px' }}>
          {QUOTE_LINES.map((l) => <Txt key={l} size={54} style={{ lineHeight: 1.36 }}>{l}</Txt>)}
          <div style={{ marginTop: 10 }}><Source size={29} /></div>
        </div>
      </Abs>
    </SceneBox>
  );
};

// ---- 11人制と並べる ----
const Same: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const c8: Cam = { cx: 260, top: 720, s: 7.4 }, c11: Cam = { cx: 724, top: 720, s: 5.75 };
  const L0 = S0 + 0.9;
  const kick = lin(t, S0 + 0.35, L0);
  const ln = lin(t, L0, L0 + 0.3);
  const eq = sp(S_SAME + 0.25, 'thud');
  return (
    <SceneBox id="same">
      <Head chip="結論" t0={S0 + 0.1} t1={cue('だから判定は', -0.05)} t2={S_SAME - 0.05} l1="判定は" l2="11人制と同じ" c2={C.emerald} s1={88} s2={130} />
      <Svg>
        {([[c8, F8, MEN8, LINE8, KICK8, RECV8], [c11, F11, MEN11, LINE11, KICK11, RECV11]] as const).map(([c, f, m, d, k, r], i) => (
          <g key={i}>
            <text x={c.cx} y={690} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={48} fill={C.white}>{i ? '11人制' : '8人制'}</text>
            <Match cam={c} f={f} men={m} lineD={d} line={ln} zone={ln} ball={mixP(k, r, kick)} trail={[k, r]} trailP={kick} ring9={ln} ring9Color={C.coral} />
            <Tag x={c.cx} y={1400} p={sp(L0 + 0.25, 'thud')} text="オフサイド" size={52} />
          </g>
        ))}
        <g transform={`translate(484 1400) scale(${eq})`}>
          <circle r={38} fill={C.emerald} stroke={C.navy} strokeWidth={6} />
          <path d="M-17 -9 H17 M-17 10 H17" stroke={C.navy} strokeWidth={9} strokeLinecap="round" />
        </g>
      </Svg>
    </SceneBox>
  );
};

// ---- 大会要項の紙 ----
const Doc: React.FC<{ x: number; y: number; k?: number; mark: number; bare?: boolean }> = ({ x, y, k = 1, mark, bare }) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M0 18 Q0 0 18 0 H282 L350 68 V522 Q350 540 332 540 H18 Q0 540 0 522 Z" fill="#F3F6FB" />
    <path d="M282 0 L350 68 H300 Q282 68 282 50 Z" fill="#B9C6D8" />
    <text x={28} y={86} fontFamily={FONT} fontWeight={900} fontSize={54} fill={C.navy}>大会要項</text>
    {[140, 176, 212].map((yy, i) => <rect key={yy} x={28} y={yy} width={[290, 250, 276][i]} height={14} rx={7} fill="#C3CEDD" />)}
    {[450, 486].map((yy, i) => <rect key={yy} x={28} y={yy} width={[270, 200][i]} height={14} rx={7} fill="#C3CEDD" />)}
    {bare ? <rect x={28} y={262} width={294 * mark} height={150} rx={14} fill={C.yellow} opacity={0.55} /> : (
      <g>
        <rect x={16} y={252} width={318 * mark} height={168} rx={16} fill={C.yellow} />
        <text x={32} y={312} fontFamily={FONT} fontWeight={900} fontSize={46} fill={C.navy}>オフサイド</text>
        <text x={32} y={392} fontFamily={FONT} fontWeight={900} fontSize={66} fill={C.coral} stroke={C.navy} strokeWidth={0} opacity={mark}>なし</text>
        <text x={190} y={388} fontFamily={FONT} fontWeight={800} fontSize={34} fill={C.navy} opacity={mark}>（例）</text>
      </g>
    )}
    {bare && [288, 324, 360].map((yy, i) => <rect key={yy} x={44} y={yy} width={[250, 210, 240][i]} height={14} rx={7} fill="#8FA0B8" />)}
  </g>
);
const Caveat: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const cam: Cam = { cx: 292, top: 700, s: 8.8 };
  const off = lin(t, V_OFF + 0.2, V_OFF + 0.6);
  const d = Math.min(1, sp(V0 + 0.6, 'soft'));
  return (
    <SceneBox id="caveat">
      <Head chip="注意" chipBg={C.coral} chipColor={C.white} t0={V0 + 0.1} t1={V0 + 0.25} t2={V0 + 0.6} l1="大会によっては" l2="例外がある" s1={88} s2={132} />
      <Svg>
        <Match cam={cam} line={1} lineOff={off} zone={1 - off} ball={mixP(KICK8, RECV8, lin(t, V0 + 0.5, V0 + 1.3))} trail={[KICK8, RECV8]} trailP={lin(t, V0 + 0.5, V0 + 1.3)}
          ring9={1} ring9Color={off > 0.5 ? C.emerald : C.coral} />
        <g opacity={d} transform={`translate(${(1 - d) * 60} 0)`}><Doc x={556} y={740} k={1.04} mark={ease(lin(t, V_OFF, V_OFF + 0.4))} /></g>
      </Svg>
    </SceneBox>
  );
};

// ---- まとめ ----
const Summary: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const row = (y: number, p: number, bar: string, a: string, b: string, fig: React.ReactNode) => (
    <div style={{ position: 'absolute', left: SAFE.left, top: y, width: 850, height: 350, background: C.navy2, borderRadius: 24, borderLeft: `14px solid ${bar}`, boxSizing: 'border-box', opacity: Math.min(1, p), transform: `translateX(${(1 - Math.min(1, p)) * 50}px)`, overflow: 'hidden' }}>
      <svg width={330} height={350} style={{ position: 'absolute', left: 14, top: 0 }}>{fig}</svg>
      <div style={{ position: 'absolute', left: 366, top: 0, height: 350, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <Txt size={46} color={C.mute} weight={800}>{a}</Txt>
        <Txt size={60} color={C.white} style={{ marginTop: 10, lineHeight: 1.25 }}>{b}</Txt>
      </div>
    </div>
  );
  return (
    <SceneBox id="summary">
      <Head chip="まとめ" t0={M0 + 0.1} t1={M_YES - 0.05} t2={M_CHECK - 0.05} l1="原則あり" l2="大会要項を確認" s1={116} s2={116} />
      {row(650, sp(M0 + 0.25, 'soft'), C.emerald, '8人制の判定', '11人制と\n同じ', (
        <Match cam={{ cx: 165, top: 34, s: 5.9 }} line={1} zone={1} ring9={1} ring9Color={C.coral} ball={RECV8} />
      ))}
      {row(1020, sp(M_CHECK - 0.35, 'soft'), C.yellow, '低学年・地域大会', 'なしの\n場合あり', (
        <Doc x={62} y={24} k={0.56} bare mark={ease(lin(t, M_CHECK, M_CHECK + 0.4))} />
      ))}
      <Abs y={1405} center style={{ opacity: lin(t, M0 + 0.3, M0 + 0.6) }}><Source center size={32} /></Abs>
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
      <Abs y={560} center><div style={{ transform: `scale(${sp(END_AT + 0.05, 'thud')})` }}><Chip bg={C.emerald} size={64}>判定図解 #11</Chip></div></Abs>
      <Abs y={800} center style={{ opacity: lin(t, END_AT + 0.05, END_AT + 0.25) }}>
        <Txt size={56} color={C.mute} weight={800}>次の判定</Txt>
        <div style={{ height: 24 }} />
        <div style={{ transform: `scale(${sp(END_AT + 0.12, 'thud')})` }}>
          <Txt size={100} color={C.yellow} stroke={10} style={{ textAlign: 'center' }}>{'ゴールキックは\nどこから蹴る？'}</Txt>
        </div>
      </Abs>
      <Abs y={1260} center style={{ opacity: lin(t, END_AT + 0.3, END_AT + 0.6) }}><Txt size={38} weight={700}>サッカー指導者ラボ</Txt></Abs>
    </AbsoluteFill>
  );
};

export const EightOffside: React.FC = () => {
  ensureFont();
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <MainBoard />
      <Cards />
      <Hook /><Question /><Changes /><Axis /><Same /><Caveat /><Summary />
      <Subtitles subs={subs} marks={MARKS} />
      <EndCard />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};
