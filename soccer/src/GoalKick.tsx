import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Txt } from './parts';
import { Marks, Subtitles, Sub } from './Subtitle';
import { Tag } from './eightPitch';
import { CENTER, Cam, GBall, GoalField, Man, P, SPOTS, Spot, Trail, at, inGA, inPA, mix, mixCam, outPA } from './goalPitch';
import timing from './timing/12-goalkick.json';

// 12本目「ゴールキックはどこから蹴る？」
// フック（ゴールエリア内のあちこちにボールを置く）→ クイズ（真ん中だけ？）→ 引用（止めて・好きな場所から・守備側が蹴る）
// → キーパー以外でもOK → 相手はペナルティーエリアの外 → 味方は中で短いパス → まとめ → 予告

type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];
const MARKS: Marks = [[/好きな場所/g, C.emerald], [/守備側/g, C.yellow], [/明らかに動く/g, C.yellow], [/外で/g, C.coral], [/短いパス/g, C.yellow]];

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
const H_ANY = cue('どこから蹴っても', 0);
const Q0 = scene('question').start;
const Q_ASK = cue('置かないと', 0);
const A0 = scene('axis').start;
const A_ANY = cue('好きな場所から', 0);
const A_KICK = cue('守備側の選手', 0);
const K0 = scene('anyone').start;
const K_OK = cue('大丈夫です', 0);
const O0 = scene('opponent').start;
const O_BALL = cue('ボールが蹴られて', 0);
const O_WAIT = cue('外で待ちます', 0);
const O_KICK = T.sentences.find((s) => s.scene === 'opponent')!.end + 0.1; // 文の終わりで蹴る → 相手が入れる
const M0 = scene('mate').start;
const M_IN = subs.find((s) => s.text === 'ペナルティーエリアの中にいてもいいので、')!.start;
const M_PASS = cue('短いパスで', 0);
const Z0 = scene('summary').start;
const Z_FREE = cue('中なら自由', 0);
const Z_OUT = cue('相手は外で', 0);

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
const SOURCE_LINES = ['出典：JFAサッカー競技規則2026/27', '第16条『ゴールキック』'];
const QUOTE_LINES = ['「ゴールエリア内の任意の地点から', '守備側チームの競技者によって', 'けられる」'];
const Source: React.FC<{ center?: boolean; size?: number }> = ({ center, size = 32 }) => (
  <div style={{ textAlign: center ? 'center' : 'left' }}>
    {SOURCE_LINES.map((l) => <Txt key={l} size={size} weight={700} color="#C9D4E5" style={{ lineHeight: 1.35 }}>{l}</Txt>)}
  </div>
);

// ---- 図：1つのピッチをカメラでつなぐ ----
const NEAR: Cam = { cx: 495, y0: 1345, s: 40 };   // ゴールエリアを大きく
const FAR: Cam = { cx: 495, y0: 1382, s: 20.4 };  // ペナルティーエリアの外まで
const behind = (b: P): P => (b.d > 3 ? { d: b.d - 2.3, w: b.w * 0.94 } : { d: b.d + 0.3, w: b.w - Math.sign(b.w || 1) * 2.4 });
const hop = (list: P[], times: number[], t: number, dur = 0.26) => {
  let i = 0;
  while (i < times.length - 1 && t >= times[i + 1]) i++;
  const u = i === 0 ? 1 : ease(lin(t, times[i], times[i] + dur));
  return { i, u, p: i === 0 ? list[0] : mix(list[i - 1], list[i], u) };
};

// フック：ボールが左右・前後に移り、置いた場所に ○ が残る
const H_TIMES = SPOTS.map((_, i) => 0.25 + i * Math.max(0.42, (H_ANY + 0.5 - 0.25) / (SPOTS.length - 1)));
H_TIMES[0] = 0;
const HookFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const h = hop(SPOTS, H_TIMES, t);
  const last = SPOTS[SPOTS.length - 1];
  const kt = H_TIMES[SPOTS.length - 1] + 0.75;
  const k = lin(t, kt, kt + 0.45);
  const to: P = { d: 22, w: -8 };
  const gk = mix(behind(h.i ? SPOTS[h.i - 1] : SPOTS[0]), behind(SPOTS[h.i]), h.u);
  return (
    <g>
      <GoalField cam={NEAR} ga={0.8 + 0.35 * Math.sin(t * 6)} />
      {SPOTS.map((p, i) => <Spot key={i} cam={NEAR} p={p} k={sp(H_TIMES[i] + (i ? 0.2 : 0), 'thud')} color={C.white} />)}
      <Man cam={NEAR} p={mix(gk, last, 0.45 * lin(t, kt - 0.2, kt))} label="GK" r={36} />
      <Trail cam={NEAR} a={last} b={to} u={k} />
      <GBall cam={NEAR} p={k > 0 ? mix(last, to, k) : h.p} r={20} />
    </g>
  );
};

// クイズ：真ん中の1点と、左右の候補
const QuestionFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const p = sp(cue('真ん中に', 0), 'thud');
  const c = at(NEAR, CENTER);
  const others = [SPOTS[0], SPOTS[4], SPOTS[3], SPOTS[1]];
  return (
    <g>
      <GoalField cam={NEAR} ga={0.6} />
      <circle cx={c.x} cy={c.y} r={58 + 6 * Math.sin(t * 8)} fill="none" stroke={C.coral} strokeWidth={10} strokeDasharray="20 13" opacity={Math.min(1, p)} />
      <Man cam={NEAR} p={{ d: 0.3, w: -1.9 }} label="GK" r={36} />
      <GBall cam={NEAR} p={CENTER} r={22} />
      {others.map((o, i) => <Tag key={i} {...at(NEAR, o)} p={sp(Q_ASK + 0.15 + i * 0.16, 'thud')} text="？" bg={C.navy} fg={C.yellow} size={46} />)}
    </g>
  );
};

// 引用：止める → 好きな場所 → 守備側が蹴る
const A_LIST = [CENTER, SPOTS[0], SPOTS[1], SPOTS[2]].map(inGA);
const AxisFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const roll = lin(t, A0 + 0.05, A0 + 0.55);
  const from: P = { d: 5.4, w: 5 };
  const times = [0, A_ANY - 0.05, A_ANY + 0.5, A_ANY + 1.05];
  const h = hop(A_LIST, times, t);
  const ball = t < times[1] ? mix(from, CENTER, 1 - Math.pow(1 - roll, 2)) : h.p;
  const spot = A_LIST[3];
  const kt = A_KICK + 0.75;
  const run = ease(lin(t, kt - 0.35, kt));
  const k = lin(t, kt, kt + 0.5);
  const to: P = { d: 21, w: 9 };
  const gk = mix(behind(A_LIST[Math.max(0, h.i - 1)]), behind(A_LIST[h.i]), h.u);
  const stop = at(NEAR, CENTER);
  const gkp = mix(gk, spot, 0.45 * run), g = at(NEAR, gkp);
  return (
    <g>
      <GoalField cam={NEAR} ga={1 + 0.3 * lin(t, A_ANY, A_ANY + 0.3)} />
      {A_LIST.map((p, i) => i > 0 && <Spot key={i} cam={NEAR} p={p} k={sp(times[i] + 0.2, 'thud')} />)}
      <Trail cam={NEAR} a={spot} b={to} u={k} />
      <Man cam={NEAR} p={gkp} label="GK" r={36} ring={lin(t, A_KICK, A_KICK + 0.15)} />
      <GBall cam={NEAR} p={k > 0 ? mix(spot, to, k) : ball} r={20} />
      <g opacity={lin(t, times[1] - 0.15, times[1], 1, 0)}><Tag x={stop.x + 135} y={stop.y} p={sp(A0 + 0.6, 'thud')} text="止める" bg={C.white} fg={C.navy} size={44} /></g>
      <Tag x={g.x + 10} y={g.y + 84} p={sp(A_KICK, 'thud')} text="守備側" bg={C.yellow} fg={C.navy} size={40} />
    </g>
  );
};

// キーパー以外：4番が蹴る
const AnyoneFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const spot = SPOTS[0];
  const enter = ease(lin(t, K0, K0 + 0.6));
  const kt = K_OK + 0.45;
  const run = ease(lin(t, kt - 0.3, kt));
  const k = lin(t, kt, kt + 0.45);
  const four = mix(mix({ d: 9, w: -11 }, behind(spot), enter), spot, 0.45 * run);
  const f = at(NEAR, four);
  const to: P = { d: 21, w: -2 };
  return (
    <g>
      <GoalField cam={NEAR} />
      <Spot cam={NEAR} p={spot} k={1} />
      <Trail cam={NEAR} a={spot} b={to} u={k} />
      <Man cam={NEAR} p={mix(behind(SPOTS[2]), { d: 1.2, w: 0.5 }, enter)} label="GK" r={36} opacity={0.75} />
      <Man cam={NEAR} p={four} label="4" r={36} ring={lin(t, K0 + 0.3, K0 + 0.5)} />
      <GBall cam={NEAR} p={mix(spot, to, k)} r={20} />
      <Tag x={f.x + 175} y={f.y + 6} p={sp(K_OK - 0.05, 'thud')} text="4番でもOK" bg={C.emerald} fg={C.navy} size={40} />
    </g>
  );
};

// 相手・味方の配置（相手は必ずペナルティーエリアの外、短いパスを受ける味方は中）
const OPP = [
  { label: '9', from: { d: 27, w: 0 }, wait: outPA({ d: 18.4, w: -1.5 }), press: { d: 11, w: 0 } },
  { label: '11', from: { d: 26, w: -14 }, wait: outPA({ d: 18.5, w: -11.5 }), press: { d: 12.5, w: -10 } },
  { label: '7', from: { d: 27, w: 14 }, wait: outPA({ d: 18.4, w: 10.5 }), press: { d: 12, w: 9 } },
  { label: '10', from: { d: 31, w: 6 }, wait: outPA({ d: 24, w: 4.5 }), press: { d: 19, w: 4 } },
];
const OK_SPOT = inGA({ d: 4.4, w: 5 });

const OpponentFig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { t } = useT();
  const sp = useSpring();
  const come = ease(lin(t, O0 + 0.35, O0 + 1.25));
  const k = lin(t, O_KICK, O_KICK + 0.55), press = ease(lin(t, O_KICK + 0.12, O_KICK + 0.95));
  const run = ease(lin(t, O_KICK - 0.3, O_KICK));
  const to: P = { d: 37, w: 12 };
  const waiting = t < O_KICK + 0.05;
  const b = at(cam, OK_SPOT);
  const pulse = t > O0 + 1 && waiting ? 0.55 + 0.45 * Math.sin(t * 9) : 0;
  return (
    <g>
      <GoalField cam={cam} paPulse={pulse} labels={lin(t, O_KICK, O_KICK + 0.2, 1, 0)} />
      <Trail cam={cam} a={OK_SPOT} b={to} u={k} />
      {OPP.map((o) => <Man key={o.label} cam={cam} p={mix(mix(o.from, o.wait, come), o.press, press)} team="blue" label={o.label} r={30} ring={waiting ? lin(t, O_WAIT, O_WAIT + 0.2) : 0} ringColor={C.coral} />)}
      <Man cam={cam} p={mix({ d: 1.6, w: 4.4 }, OK_SPOT, 0.4 * run)} label="GK" r={30} />
      <GBall cam={cam} p={mix(OK_SPOT, to, k)} r={16} />
      {waiting && <Tag x={b.x + 156} y={b.y + 8} p={sp(O_BALL, 'thud')} text="まだ動いていない" bg={C.white} fg={C.navy} size={30} />}
      {waiting && <Tag x={495} y={780} p={sp(O_WAIT, 'thud')} text="相手は外" bg={C.coral} size={52} />}
      {!waiting && <Tag x={495} y={705} p={sp(O_KICK + 0.12, 'thud')} text="ボールが動いた！" bg={C.emerald} fg={C.navy} size={50} />}
    </g>
  );
};

// 味方は中で受けられる
const M_SPOT = inGA({ d: 4.3, w: -5.5 });
const RECV = inPA({ d: 9.6, w: -15.2 });
const NEXT: P = { d: 25, w: -17.5 };
const MATES = [{ label: '3', p: RECV }, { label: '4', p: inPA({ d: 9.6, w: 14 }) }];
const MateFig: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const cam = FAR;
  const kt = M_PASS + 0.35;
  const k = lin(t, kt, kt + 0.55), k2 = lin(t, kt + 1.0, kt + 1.6);
  const recvBall: P = { d: RECV.d + 1.3, w: RECV.w + 1.1 };
  const press = ease(lin(t, kt + 0.1, kt + 1.7));
  const ring = lin(t, M_IN, M_IN + 0.2);
  const run = ease(lin(t, kt - 0.3, kt));
  return (
    <g>
      <GoalField cam={cam} pa={1 + 0.8 * ring} paPulse={t < kt ? ring * 0.6 : 0} labels={lin(t, kt + 0.1, kt + 0.35, 1, 0)} />
      <Trail cam={cam} a={M_SPOT} b={recvBall} u={k} />
      <Trail cam={cam} a={recvBall} b={NEXT} u={k2} />
      {OPP.slice(0, 3).map((o) => <Man key={o.label} cam={cam} p={mix(o.wait, mix(o.wait, o.press, 0.75), press)} team="blue" label={o.label} r={30} />)}
      <Man cam={cam} p={{ d: 26.3, w: -18.4 }} label="6" r={30} />
      {MATES.map((m) => <Man key={m.label} cam={cam} p={m.p} label={m.label} r={30} ring={ring} ringColor={C.emerald} />)}
      <Man cam={cam} p={mix({ d: 1.6, w: -4.6 }, M_SPOT, 0.4 * run)} label="GK" r={30} />
      <GBall cam={cam} p={k2 > 0 ? mix(recvBall, NEXT, k2) : mix(M_SPOT, recvBall, k)} r={16} />
      {MATES.map((m, i) => { const q = at(cam, m.p); return <Tag key={m.label} x={q.x + (i ? -4 : 14)} y={q.y + 74} p={sp(M_IN + 0.1 + i * 0.15, 'thud')} text="味方OK" bg={C.emerald} fg={C.navy} size={32} />; })}
      <g opacity={lin(t, kt, kt + 0.2, 1, 0)}><Tag x={495} y={905} p={sp(M0 + 0.35, 'thud')} text="相手は外" bg={C.coral} size={44} /></g>
    </g>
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
  const { t } = useT();
  const sp = useSpring();
  const q = Math.min(1, sp(A0 + 0.05, 'soft'));
  return (
    <>
      <SceneBox id="hook"><Head chip="ゴールキック" t0={-1} t1={-1} t2={cue('ゴールエリアの中なら', -0.35)} l1="ゴールエリアの中なら" l2="どこでもOK" s1={82} s2={138} /></SceneBox>
      <SceneBox id="question"><Head chip="判定クイズ" chipBg={C.yellow} t0={Q0 + 0.15} t1={cue('真ん中に', -0.1)} t2={cue('真ん中に', 0.15)} l1="置くのは" l2="真ん中だけ？" s1={92} s2={134} /></SceneBox>
      <SceneBox id="axis">
        <Abs y={SAFE.top + 6} style={{ opacity: q, transform: `translateY(${(1 - q) * 24}px)` }}>
          <div style={{ width: 850, boxSizing: 'border-box', background: C.navy2, border: `3px solid ${C.navy3}`, borderLeft: `14px solid ${C.yellow}`, borderRadius: 22, padding: '14px 22px 16px' }}>
            {QUOTE_LINES.map((l) => <Txt key={l} size={49} style={{ lineHeight: 1.36 }}>{l}</Txt>)}
            <div style={{ marginTop: 8 }}><Source size={31} /></div>
          </div>
        </Abs>
      </SceneBox>
      <SceneBox id="anyone"><Head chip="蹴る人" t0={K0 + 0.05} t1={K0 + 0.2} t2={K_OK - 0.05} l1="キーパー以外の" l2="味方でもOK" c2={C.emerald} s1={92} s2={134} /></SceneBox>
      <SceneBox id="opponent">{t < O_KICK + 0.12 ? (
        <Head chip="相手の位置" chipBg={C.coral} chipColor={C.white} t0={O0 + 0.1} t1={cue('相手は、', -0.05)} t2={cue('ボールが蹴られて', -0.05)} l1="相手は" l2="まだ入れない" s1={92} s2={134} />
      ) : (
        <Head chip="相手の位置" chipBg={C.coral} chipColor={C.white} t0={-1} t1={-1} t2={O_KICK + 0.12} l1="動いたら" l2="入ってOK" c2={C.emerald} s1={92} s2={134} />
      )}</SceneBox>
      <SceneBox id="mate"><Head chip="味方の位置" t0={M0 + 0.1} t1={cue('味方は', -0.05)} t2={M_IN - 0.05} l1="味方は" l2="中にいてOK" c2={C.emerald} s1={92} s2={134} /></SceneBox>
    </>
  );
};

// ---- まとめ ----
const Summary: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const cam: Cam = { cx: 165, y0: 300, s: 7.6 };
  const h = hop(SPOTS, SPOTS.map((_, i) => Z0 + 0.4 + i * 0.6), t, 0.2);
  const row = (y: number, p: number, bar: string, a: string, b: string, fig: React.ReactNode) => (
    <div style={{ position: 'absolute', left: SAFE.left, top: y, width: 850, height: 350, background: C.navy2, borderRadius: 24, borderLeft: `14px solid ${bar}`, boxSizing: 'border-box', opacity: Math.min(1, p), transform: `translateX(${(1 - Math.min(1, p)) * 50}px)`, overflow: 'hidden' }}>
      <svg width={330} height={350} style={{ position: 'absolute', left: 0, top: 0 }}>{fig}</svg>
      <div style={{ position: 'absolute', left: 362, top: 0, height: 350, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <Txt size={46} color={C.mute} weight={800}>{a}</Txt>
        <Txt size={56} style={{ marginTop: 10, lineHeight: 1.28 }}>{b}</Txt>
      </div>
    </div>
  );
  const gaCam: Cam = { cx: 165, y0: 250, s: 16 };
  return (
    <SceneBox id="summary">
      <Head chip="まとめ" t0={Z0 + 0.1} t1={cue('置く場所は', -0.05)} t2={Z_OUT - 0.05} l1="置く場所は自由" l2="相手は外で待つ" s1={114} s2={114} />
      {row(650, sp(Z0 + 0.25, 'soft'), C.emerald, 'ボールを置く場所', 'ゴールエリアの\n中ならどこでも', (
        <g>
          <GoalField cam={gaCam} labels={0} ga={1.2} />
          {SPOTS.map((p, i) => <Spot key={i} cam={gaCam} p={p} k={sp(Z_FREE - 0.4 + i * 0.1, 'thud')} r={17} />)}
          <GBall cam={gaCam} p={h.p} r={12} />
        </g>
      ))}
      {row(1020, sp(Z_OUT - 0.35, 'soft'), C.coral, '相手の選手', 'ボールが動くまで\nエリアの外', (
        <g>
          <GoalField cam={cam} labels={0} paPulse={0.5 + 0.5 * Math.sin(t * 8)} />
          {OPP.map((o) => <Man key={o.label} cam={cam} p={{ d: o.wait.d + 1.6, w: o.wait.w }} team="blue" label="" r={15} ring={0} />)}
          <Man cam={cam} p={{ d: 0.9, w: 5 }} label="" r={15} />
          <GBall cam={cam} p={OK_SPOT} r={10} />
        </g>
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
      <Abs y={540} center><div style={{ transform: `scale(${sp(END_AT + 0.05, 'thud')})` }}><Chip bg={C.emerald} size={64}>判定図解 #12</Chip></div></Abs>
      <Abs y={760} center style={{ opacity: lin(t, END_AT + 0.05, END_AT + 0.25) }}>
        <Txt size={56} color={C.mute} weight={800}>次の練習</Txt>
        <div style={{ height: 24 }} />
        <div style={{ transform: `scale(${sp(END_AT + 0.12, 'thud')})` }}>
          <Txt size={104} color={C.yellow} stroke={10} style={{ textAlign: 'center' }}>{'3対3、\n空いてる味方は\n見えてる？'}</Txt>
        </div>
      </Abs>
      <Abs y={1310} center style={{ opacity: lin(t, END_AT + 0.3, END_AT + 0.6) }}><Txt size={38} weight={700}>サッカー指導者ラボ</Txt></Abs>
    </AbsoluteFill>
  );
};

export const GoalKick: React.FC = () => {
  ensureFont();
  const { t } = useT();
  const cam = mixCam(NEAR, FAR, ease(lin(t, O0, O0 + 0.7)));
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <Fig id="hook"><HookFig /></Fig>
      <Fig id="question"><QuestionFig /></Fig>
      <Fig id="axis"><AxisFig /></Fig>
      <Fig id="anyone"><AnyoneFig /></Fig>
      <Fig id="opponent"><OpponentFig cam={cam} /></Fig>
      <Fig id="mate"><MateFig /></Fig>
      <Heads />
      <Summary />
      <Subtitles subs={subs} marks={MARKS} />
      <EndCard />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};
