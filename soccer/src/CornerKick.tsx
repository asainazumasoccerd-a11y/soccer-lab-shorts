import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Txt } from './parts';
import { Marks, Subtitles, Sub } from './Subtitle';
import { Tag } from './eightPitch';
import { A, ARC, B, BR, CBall, CC, Cam, CornerField, Cross, KEEP, P, Player, Ring, at, far, inside, mix, mixCam, outside, polar } from './cornerPitch';
import timing from './timing/14-cornerkick.json';

// 14本目「コーナーキック、ボールはどこに置く？」
// フック（アークの外＝やり直し）→ クイズ（A・B・Cの3か所）→ 答え・引用（A＝中はOK、C＝外は置き直し）
// → B＝ラインに一部かかればOK（拡大）→ 相手は9.15m以上 → 動けばインプレー（エリアの中のまま）→ まとめ → 予告

type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];
const MARKS: Marks = [[/置き直し/g, C.coral], [/エリアの一部/g, C.emerald], [/9\.15m以上/g, C.yellow], [/始まる/g, C.yellow]];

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
const H_NG = cue('やり直しです', -0.1);
const Q0 = scene('question').start;
const Q_WHERE = cue('ボールは', 0);
const A0 = scene('answer').start;
const A_IN = cue('コーナーエリアの中。', 0);
const A_OUT = cue('アークの外は', 0);
const A_FIX = cue('置き直し。', 0);
const L0 = scene('line').start;
const L_PART = cue('ボールの一部が', 0);
const L_OK = cue('かかっていれば', 0);
const L_LINE = cue('ラインはエリアの一部', 0);
const O0 = scene('opponent').start;
const O_BACK = cue('ボールが動くまで', -0.2);
const O_DIST = cue('アークから9.15m', 0);
const I0 = scene('inplay').start;
const I_KICK = cue('明らかに動けば', 0.1);
const I_ON = cue('インプレー。', 0);
const I_STAY = cue('エリアを出なくても', 0);
const Z0 = scene('summary').start;
const Z_PUT = cue('置くのは', 0);
const Z_GO = cue('ボールが動けば開始', 0);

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
const SOURCE_LINES = ['出典：JFAサッカー競技規則2026/27', '第17条『コーナーキック』'];
const QUOTE_LINES = ['「コーナーエリアの中に', '置かなければならない」'];
const Source: React.FC<{ center?: boolean; size?: number }> = ({ center, size = 32 }) => (
  <div style={{ textAlign: center ? 'center' : 'left' }}>
    {SOURCE_LINES.map((l) => <Txt key={l} size={size} weight={700} color="#C9D4E5" style={{ lineHeight: 1.35 }}>{l}</Txt>)}
  </div>
);

// ---- 図 ----
const CLOSE: Cam = { x0: 190, y0: 1300, s: 470 };   // コーナーエリア全体
const EDGE: Cam = { x0: -390, y0: 1643, s: 1000 };  // アークのラインに寄る
const FAR: Cam = { x0: 150, y0: 1330, s: 53 };      // 9.15m が入る
const Letter: React.FC<{ p: P; text: string; k: number; dx?: number; dy?: number }> = ({ p, text, k, dx = 0, dy = -100 }) => {
  const q = at(CLOSE, p);
  return <Tag x={q.x + dx} y={q.y + dy} p={k} text={text} bg={C.yellow} fg={C.navy} size={46} />;
};

// フック：アークの外に置く → ×
const H_SPOT = outside({ x: 1.02, y: 0.86 });
const HookFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const u = 1 - Math.pow(1 - lin(t, 0, 0.9), 2);
  const leave = ease(lin(t, 1.0, 1.7));
  return (
    <CornerField cam={CLOSE} arcPulse={t < H_NG ? 0.25 + 0.25 * Math.sin(t * 9) : 0}>
      <Player cam={CLOSE} p={mix(mix({ x: 1.75, y: 1.5 }, { x: 1.27, y: 1.06 }, u), { x: 1.4, y: 1.2 }, leave)} label="10" />
      <CBall cam={CLOSE} p={mix({ x: 1.55, y: 1.33 }, H_SPOT, u)} />
      <Cross cam={CLOSE} p={H_SPOT} k={sp(H_NG, 'thud')} r={88} />
    </CornerField>
  );
};

// クイズ：A・B・C の3か所
const QuestionFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const k = [0, 1, 2].map((i) => sp(Q0 + 0.25 + i * 0.35, 'thud'));
  const w = (i: number) => (t > Q_WHERE ? 7 * Math.sin((t - Q_WHERE) * 9 - i * 1.3) : 0);
  return (
    <CornerField cam={CLOSE}>
      {[A, B, CC].map((p, i) => <CBall key={i} cam={CLOSE} p={p} opacity={Math.min(1, k[i])} />)}
      <Letter p={A} text="A" k={k[0]} dy={-104 + w(0)} />
      <Letter p={B} text="B" k={k[1]} dy={-104 + w(1)} />
      <Letter p={CC} text="C" k={k[2]} dy={-104 + w(2)} />
    </CornerField>
  );
};

// 答え：A は ○、C は × → 中へ置き直す
const FIX = inside({ x: 0.71, y: 0.2 });
const AnswerFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const ok = sp(A_IN, 'thud'), ng = sp(A_OUT + 0.1, 'thud');
  const mv = ease(lin(t, A_FIX + 0.35, A_FIX + 0.95));
  const c = mix(CC, FIX, mv);
  const a = at(CLOSE, A), cq = at(CLOSE, CC);
  return (
    <CornerField cam={CLOSE} area={1 + 0.6 * lin(t, A_IN - 0.1, A_IN + 0.15) * (0.6 + 0.4 * Math.sin(t * 7))}>
      <g opacity={lin(t, A_IN, A_IN + 0.3, 1, 0.45)}><CBall cam={CLOSE} p={B} /><Letter p={B} text="B" k={1} dy={-104} /></g>
      <CBall cam={CLOSE} p={A} />
      <Ring cam={CLOSE} p={A} k={ok} color={C.emerald} />
      <Letter p={A} text="A" k={lin(t, A_IN - 0.05, A_IN + 0.05, 1, 0)} dy={-104} />
      <Tag x={a.x} y={a.y - 118} p={ok} text="中はOK" bg={C.emerald} fg={C.navy} size={46} />
      {mv > 0 && <circle cx={cq.x} cy={cq.y} r={BR * CLOSE.s} fill="none" stroke={C.coral} strokeWidth={6} strokeDasharray="14 10" />}
      <CBall cam={CLOSE} p={c} />
      {mv === 0 && <Cross cam={CLOSE} p={CC} k={ng} r={66} />}
      <Ring cam={CLOSE} p={FIX} k={sp(A_FIX + 0.95, 'thud')} color={C.emerald} />
      <Letter p={CC} text="C" k={lin(t, A_OUT, A_OUT + 0.1, 1, 0)} dy={-104} />
      <Tag x={cq.x - 30} y={cq.y - 130} p={ng} text="外はNG" size={46} />
    </CornerField>
  );
};

// B：ラインに寄る。かかっている部分を黄色、すき間をコーラルで示す
const GAP_DEG = 22;
const OUT2 = outside(polar(ARC + BR + 0.07, GAP_DEG));
const LineFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const cam = mixCam(CLOSE, EDGE, ease(lin(t, L0 + 0.1, L0 + 0.95)));
  const b = at(cam, B), o = at(cam, OUT2), hi = lin(t, L_PART + 0.45, L_PART + 0.75);
  const ng = sp(L_OK + 0.75, 'thud');
  const e1 = at(cam, polar(ARC, GAP_DEG)), e2 = at(cam, polar(ARC + 0.07, GAP_DEG));
  const line = lin(t, L_LINE, L_LINE + 0.3);
  return (
    <CornerField cam={cam} arcHi={0.75 * line} labels={lin(t, L0, L0 + 0.3, 1, 0)}>
      <defs><clipPath id="arcArea"><circle cx={cam.x0} cy={cam.y0} r={ARC * cam.s} /></clipPath></defs>
      <CBall cam={cam} p={B} />
      <g clipPath="url(#arcArea)" opacity={hi}><circle cx={b.x} cy={b.y} r={BR * cam.s} fill={C.yellow} opacity={0.92} /></g>
      <Ring cam={cam} p={B} k={sp(L_OK, 'thud')} color={C.emerald} w={15} />
      <Letter p={B} text="B" k={lin(t, L0 + 0.1, L0 + 0.3, 1, 0)} dy={-104} />
      <Tag x={b.x + 325} y={b.y - 60} p={sp(L_PART + 0.55, 'thud')} text="かかっている" bg={C.yellow} fg={C.navy} size={46} />
      {ng > 0.01 && (
        <g opacity={Math.min(1, ng)}>
          <CBall cam={cam} p={OUT2} />
          <line x1={e1.x} y1={e1.y} x2={e2.x} y2={e2.y} stroke={C.coral} strokeWidth={16} />
          <Tag x={o.x - 20} y={o.y + 160} p={ng} text="すき間があるとNG" size={40} />
        </g>
      )}
      <g opacity={line}><Tag x={at(cam, polar(0.8, 38)).x + 35} y={at(cam, polar(0.8, 38)).y + 10} p={sp(L_LINE + 0.05, 'thud')} text="ラインもエリア" bg={C.emerald} fg={C.navy} size={44} /></g>
    </CornerField>
  );
};

// 相手：アークから9.15m以上（下がる前 → 下がった後）
const OPP = [
  { label: '4', from: polar(6.6, 16), to: far(polar(11.3, 20)) },
  { label: '5', from: polar(6.2, 50), to: far(polar(11.5, 46)) },
  { label: '8', from: polar(7.2, 78), to: far(polar(11.2, 72)) },
];
const OpponentFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const cam = mixCam(CLOSE, FAR, ease(lin(t, O0, O0 + 0.7)));
  const back = ease(lin(t, O_BACK, O_BACK + 0.9));
  const zone = lin(t, O0 + 0.5, O0 + 0.8);
  const d = lin(t, O_DIST, O_DIST + 0.5);
  const DEG = 33;
  const p1 = at(cam, polar(ARC, DEG)), p2 = at(cam, polar(ARC + KEEP * d, DEG)), m = at(cam, polar(ARC + KEEP * 0.52, DEG));
  return (
    <CornerField cam={cam} zone={zone * (0.85 + 0.15 * Math.sin(t * 7))} labels={lin(t, O0, O0 + 0.2, 1, 0)}>
      {d > 0 && <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={C.yellow} strokeWidth={9} />}
      {d > 0 && <circle cx={p1.x} cy={p1.y} r={10} fill={C.yellow} />}
      {d > 0 && <circle cx={p2.x} cy={p2.y} r={10} fill={C.yellow} />}
      <Tag x={m.x} y={m.y} p={sp(O_DIST + 0.25, 'thud')} text="9.15m" bg={C.yellow} fg={C.navy} size={60} />
      <g opacity={zone}>
        {OPP.map((o) => <Player key={o.label} cam={cam} p={mix(o.from, o.to, back)} team="blue" label={o.label} r={32} ring={back < 1 ? 1 : 0} />)}
        <Player cam={cam} p={{ x: -0.75, y: -0.95 }} label="10" r={28} />
      </g>
      <CBall cam={cam} p={A} min={16} />
    </CornerField>
  );
};

// インプレー：エリアの中で動いただけで始まる
const K_FROM = inside({ x: 0.3, y: 0.34 });
const K_TO = inside({ x: 0.64, y: 0.38 });
const InplayFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const k = 1 - Math.pow(1 - lin(t, I_KICK, I_KICK + 0.6), 2);
  const run = ease(lin(t, I_KICK - 0.35, I_KICK));
  const mate = ease(lin(t, I_KICK + 0.2, I_STAY + 0.7));
  const a = at(CLOSE, K_FROM), b = at(CLOSE, mix(K_FROM, K_TO, k));
  return (
    <CornerField cam={CLOSE} arcPulse={t > I_STAY ? 0.25 + 0.25 * Math.sin(t * 9) : 0}>
      {k > 0 && <circle cx={a.x} cy={a.y} r={BR * CLOSE.s} fill="none" stroke={C.white} strokeWidth={5} strokeDasharray="12 9" opacity={0.8} />}
      {k > 0 && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={C.yellow} strokeWidth={10} />}
      <Player cam={CLOSE} p={mix({ x: -0.12, y: 0.42 }, { x: 0.1, y: 0.36 }, run)} label="10" />
      <CBall cam={CLOSE} p={mix(K_FROM, K_TO, k)} />
      <Player cam={CLOSE} p={mix({ x: 1.7, y: 1.05 }, { x: 1.2, y: 0.62 }, mate)} label="7" />
      <Tag x={495} y={700} p={sp(I_ON, 'thud')} text="プレー開始！" bg={C.emerald} fg={C.navy} size={58} />
      <Tag x={at(CLOSE, K_TO).x - 20} y={at(CLOSE, K_TO).y - 110} p={sp(I_STAY, 'thud')} text="まだエリアの中" bg={C.white} fg={C.navy} size={38} />
      <Ring cam={CLOSE} p={K_TO} k={sp(I_STAY, 'thud')} color={C.yellow} pad={16} w={9} />
    </CornerField>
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
  const q = Math.min(1, sp(A0 + 0.05, 'soft'));
  return (
    <>
      <SceneBox id="hook"><Head chip="コーナーキック" t0={-1} t1={-1} t2={H_NG} l1="アークの外に置いたら" l2="やり直し" c2={C.coral} s1={82} s2={150} /></SceneBox>
      <SceneBox id="question"><Head chip="判定クイズ" chipBg={C.yellow} t0={Q0 + 0.1} t1={Q0 + 0.25} t2={Q_WHERE - 0.05} l1="コーナーキックのボール" l2="どこに置く？" s1={74} s2={138} /></SceneBox>
      <SceneBox id="answer">
        <Abs y={SAFE.top + 20} style={{ opacity: q, transform: `translateY(${(1 - q) * 24}px)` }}>
          <div style={{ width: 850, boxSizing: 'border-box', background: C.navy2, border: `3px solid ${C.navy3}`, borderLeft: `14px solid ${C.yellow}`, borderRadius: 22, padding: '18px 26px 20px' }}>
            {QUOTE_LINES.map((l) => <Txt key={l} size={68} style={{ lineHeight: 1.32, marginLeft: l.startsWith('「') ? -14 : 20 }}>{l}</Txt>)}
            <div style={{ marginTop: 12, marginLeft: 20 }}><Source size={34} /></div>
          </div>
        </Abs>
      </SceneBox>
      <SceneBox id="line"><Head chip="Bはどっち？" chipBg={C.yellow} t0={L0 + 0.1} t1={L_PART} t2={L_OK - 0.05} l1="ラインに一部でも" l2="かかればOK" c2={C.emerald} s1={92} s2={138} /></SceneBox>
      <SceneBox id="opponent"><Head chip="相手の位置" chipBg={C.coral} chipColor={C.white} t0={O0 + 0.1} t1={cue('相手は、', -0.05)} t2={O_BACK} l1="相手はまだ" l2="近づけない" s1={92} s2={138} /></SceneBox>
      <SceneBox id="inplay"><Head chip="いつ始まる？" t0={I0 + 0.05} t1={cue('蹴って', 0)} t2={I_ON - 0.05} l1="明らかに動けば" l2="インプレー" s1={92} s2={138} /></SceneBox>
    </>
  );
};

// ---- まとめ ----
const Summary: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const cam: Cam = { x0: 62, y0: 292, s: 178 };
  const row = (y: number, p: number, bar: string, a: string, b: string, fig: React.ReactNode) => (
    <div style={{ position: 'absolute', left: SAFE.left, top: y, width: 850, height: 350, background: C.navy2, borderRadius: 24, borderLeft: `14px solid ${bar}`, boxSizing: 'border-box', opacity: Math.min(1, p), transform: `translateX(${(1 - Math.min(1, p)) * 50}px)`, overflow: 'hidden' }}>
      <svg width={330} height={350} style={{ position: 'absolute', left: 0, top: 0 }}>{fig}</svg>
      <div style={{ position: 'absolute', left: 362, top: 0, height: 350, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <Txt size={42} color={C.mute} weight={800}>{a}</Txt>
        <Txt size={54} style={{ marginTop: 10, lineHeight: 1.28 }}>{b}</Txt>
      </div>
    </div>
  );
  const ph = t < Z_GO ? 0 : ((t - Z_GO) % 1.2) / 1.2;
  const k = 1 - Math.pow(1 - Math.min(1, ph * 2), 2);
  const ng: P = { x: 1.2, y: 0.42 };
  return (
    <SceneBox id="summary">
      <Head chip="まとめ" t0={Z0 + 0.1} t1={Z0 + 0.3} t2={Z_GO - 0.05} l1="置くのは中" l2="動けば開始" s1={114} s2={122} />
      {row(650, sp(Z0 + 0.25, 'soft'), C.emerald, 'ボールを置く場所', 'アークの内側\nラインもOK', (
        <CornerField cam={cam} labels={0}>
          {[A, B].map((p, i) => <g key={i}><CBall cam={cam} p={p} min={20} /><Ring cam={cam} p={p} k={sp(Z_PUT + 0.1 + i * 0.25, 'thud')} color={C.emerald} pad={16} w={9} /></g>)}
          <CBall cam={cam} p={outside(ng)} min={18} />
          <Cross cam={cam} p={ng} k={sp(Z_PUT + 0.7, 'thud')} r={30} />
        </CornerField>
      ))}
      {row(1020, sp(Z_GO - 0.45, 'soft'), C.yellow, 'プレー開始', '蹴って明らかに\n動いたとき', (
        <CornerField cam={cam} labels={0}>
          <Player cam={cam} p={{ x: 0.0 + 0.04 * k, y: 0.36 }} label="" r={26} />
          <line x1={at(cam, K_FROM).x} y1={at(cam, K_FROM).y} x2={at(cam, mix(K_FROM, K_TO, k)).x} y2={at(cam, mix(K_FROM, K_TO, k)).y} stroke={C.yellow} strokeWidth={8} />
          <CBall cam={cam} p={mix(K_FROM, K_TO, k)} min={20} />
        </CornerField>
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
      <Abs y={540} center><div style={{ transform: `scale(${sp(END_AT + 0.05, 'thud')})` }}><Chip bg={C.emerald} size={64}>判定図解 #14</Chip></div></Abs>
      <Abs y={760} center style={{ opacity: lin(t, END_AT + 0.05, END_AT + 0.25) }}>
        <Txt size={56} color={C.mute} weight={800}>次の判定</Txt>
        <div style={{ height: 24 }} />
        <div style={{ transform: `scale(${sp(END_AT + 0.12, 'thud')})` }}>
          <Txt size={92} color={C.yellow} stroke={10} style={{ textAlign: 'center' }}>{'ペナルティーキック、\nキーパーはどこまで\n出られる？'}</Txt>
        </div>
      </Abs>
      <Abs y={1310} center style={{ opacity: lin(t, END_AT + 0.3, END_AT + 0.6) }}><Txt size={38} weight={700}>サッカー指導者ラボ</Txt></Abs>
    </AbsoluteFill>
  );
};

export const CornerKick: React.FC = () => {
  ensureFont();
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <Fig id="hook"><HookFig /></Fig>
      <Fig id="question"><QuestionFig /></Fig>
      <Fig id="answer"><AnswerFig /></Fig>
      <Fig id="line"><LineFig /></Fig>
      <Fig id="opponent"><OpponentFig /></Fig>
      <Fig id="inplay"><InplayFig /></Fig>
      <Heads />
      <Summary />
      <Subtitles subs={subs} marks={MARKS} />
      <EndCard />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};
