import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Stamp, Txt } from './parts';
import { Marks, Subtitles, Sub } from './Subtitle';
import {
  BALL_DANGO, BALL_SPREAD, Ball, COURT, Court, Dot, MEN, PASS_TO, Pos, ZoneCount, mixPos, yellowCount, zoneOf,
} from './court';
import timing from './timing/03-dango.json';

type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];

const MARKS: Marks = [
  [/団子サッカー/g, C.yellow],
  [/蹴るチャンス/g, C.yellow],
  [/ボールは来ません/g, C.coral],
  [/空いたエリア/g, C.emerald],
  [/パスが通る/g, C.emerald],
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
const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

// ---- 主要な時刻（字幕＝音声の時計） ----
const ZONES_AT = cue('コートを3つに');           // エリア分け
const SCATTER = cue('1つのエリアに', 0.3);        // 黄色・青が各エリア2人以内へ散る
const SCATTER_DUR = 1.6;
const COUNT_AT = SCATTER + SCATTER_DUR - 0.1;     // エリアごとの人数表示
const AWAY_AT = cue('離れた場所にいる');          // ボールから離れた子
const OPEN_AT = cue('空いたエリアで');            // 空いたエリアで待つ子
const PASS_AT = cue('パスが通る', 0.05);          // パス
const PASS_DUR = 0.75;
const GAME = scene('summary').start;              // 試合（エリアなし）へ
const GAME_DUR = 1.3;
const END_AT = cue('それが団子', -0.1);            // チャンネル登録の表示
// 理由のシーン
const TOUCH = cue('ボールに集まれば', 0.2);        // 密集の中でボールに触れる子（7番）
const OUT = cue('離れて待つと');                   // 10番が離れて待つ
const NO_BALL = cue('ボールは来ません', -0.1);      // ボールは来ない
const BACK = cue('だから集まる方が', 0.2);          // 10番は団子へ戻る
const REASON_END = scene('voice').start;
const WAIT: Pos = { x: 705, y: 745 };

const passTarget = MEN.find((m) => m.id === PASS_TO)!;
const TOUCHER = MEN.find((m) => m.id === 'y7')!;
const footOf = (p: Pos): Pos => ({ x: p.x - 30, y: p.y + 30 });

// 時刻 → 各選手の位置
const manPos = (m: (typeof MEN)[number], t: number, i: number): Pos => {
  if (t < SCATTER) {
    // 団子：その場で小刻みに揺れる（移動はしない）
    const a = 2.5;
    // 理由のシーンだけ、10番が離れて待ってから戻る
    const base = m.id === PASS_TO
      ? mixPos(m.dango, WAIT, easeInOut(lin(t, OUT, OUT + 0.8)) * (1 - easeInOut(lin(t, BACK, BACK + 0.8))))
      : m.dango;
    return { x: base.x + a * Math.sin(t * 9 + i * 1.7), y: base.y + a * Math.cos(t * 8 + i * 2.3) };
  }
  if (t < GAME) {
    // 散る順番を少しずらす
    const u = easeInOut(lin(t, SCATTER + (i % 5) * 0.07, SCATTER + SCATTER_DUR - 0.28 + (i % 5) * 0.07));
    return mixPos(m.dango, m.spread, u);
  }
  return mixPos(m.spread, m.game, easeInOut(lin(t, GAME + 0.1, GAME + GAME_DUR)));
};
const ballPos = (t: number): Pos => {
  if (t < SCATTER) {
    // 7番がボールに触れている（密集の中で小さく動く）
    const toward = { x: TOUCHER.dango.x + 26, y: TOUCHER.dango.y + 4 };
    const k = lin(t, TOUCH, TOUCH + 0.3) * lin(t, REASON_END, REASON_END + 0.3, 1, 0);
    const b = mixPos(BALL_DANGO, toward, k * (0.55 + 0.45 * Math.sin((t - TOUCH) * 6)));
    return b;
  }
  if (t < PASS_AT) return mixPos(BALL_DANGO, BALL_SPREAD, easeInOut(lin(t, SCATTER, SCATTER + SCATTER_DUR)));
  const recv = footOf(passTarget.spread);
  if (t < GAME) return mixPos(BALL_SPREAD, recv, lin(t, PASS_AT, PASS_AT + PASS_DUR));
  return mixPos(recv, footOf(passTarget.game), easeInOut(lin(t, GAME + 0.1, GAME + GAME_DUR)));
};

// ---------------- 盤面（全シーン共通） ----------------
const Board: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const enter = lin(t, 0, 0.35);
  const zonesOn = t < GAME ? lin(t, ZONES_AT, ZONES_AT + 0.5) : lin(t, GAME, GAME + 0.6, 1, 0);
  const zoneDraw = lin(t, ZONES_AT, ZONES_AT + 0.6);
  const dim = t < END_AT ? 1 : lin(t, END_AT, END_AT + 0.5, 1, 0.4);

  const ball = ballPos(t);
  const pos = MEN.map((m, i) => manPos(m, t, i));
  const recv = pos[MEN.indexOf(passTarget)];

  // 団子を囲む点線（フック）
  const clump = sp(cue('団子サッカー', 0.9)) * lin(t, scene('reason').start, scene('reason').start + 0.4, 1, 0);
  // 理由：ボールに触れる子の強調・離れた子へボールは来ない
  const touchRing = sp(TOUCH) * lin(t, REASON_END - 0.2, REASON_END + 0.2, 1, 0);
  const noLine = lin(t, NO_BALL, NO_BALL + 0.45) * lin(t, BACK - 0.1, BACK + 0.2, 1, 0);
  const noX = sp(NO_BALL + 0.45, 'thud') * lin(t, BACK - 0.1, BACK + 0.2, 1, 0);
  const waitRing = sp(OUT + 0.6) * lin(t, BACK - 0.1, BACK + 0.2, 1, 0);
  // 人数表示（●●）
  const countP = t < GAME ? [0, 1, 2].map((z) => sp(COUNT_AT + z * 0.15)) : [0, 0, 0].map(() => lin(t, GAME, GAME + 0.4, 1, 0));
  // ボールのあるエリア（中央）は定員いっぱい → 「離れた場所にいる理由」で点滅
  const fullPulse = t >= AWAY_AT && t < OPEN_AT ? Math.max(0, Math.sin((t - AWAY_AT) * 7)) : 0;
  // ボールから離れた黄色（別エリアの子）
  const away = t >= AWAY_AT && t < GAME ? sp(AWAY_AT + 0.3) * lin(t, OPEN_AT - 0.2, OPEN_AT + 0.1, 1, 0) : 0;
  // 空いたエリアで待つ子
  const open = t >= OPEN_AT && t < GAME ? sp(OPEN_AT + 0.1, 'soft') * lin(t, GAME - 0.2, GAME + 0.2, 1, 0) : 0;
  const trail = t >= PASS_AT && t < GAME ? lin(t, PASS_AT, PASS_AT + PASS_DUR) * lin(t, GAME - 0.3, GAME + 0.1, 1, 0) : 0;
  const ok = t < GAME ? sp(cue('増えます', 0.05), 'thud') * lin(t, GAME - 0.3, GAME, 1, 0) : 0;

  // 試合：空いている場所の「？」
  const qSpots: Pos[] = [{ x: 700, y: 960 }, { x: 300, y: 1010 }];
  const qOn = t >= GAME ? qSpots.map((_, k) => sp(cue('空いてるエリア', 0.25 + k * 0.25))) : [0, 0];

  const awayIds = MEN.filter((m) => m.team === 'yellow' && zoneOf(m.spread.y) !== zoneOf(BALL_SPREAD.y));
  const b0 = BALL_SPREAD, r = footOf(passTarget.spread);
  return (
    <Svg>
      <g opacity={dim * enter}>
        <Court zones={zonesOn} zoneDraw={zoneDraw} />
        {/* 空いたエリア（待つ子の周りのスペース） */}
        {open > 0 && (
          <circle cx={recv.x - 10} cy={recv.y + 10} r={95 * open} fill={C.emerald} opacity={0.22} stroke={C.emerald} strokeWidth={5} strokeDasharray="14 10" />
        )}
        {clump > 0 && (
          <circle cx={BALL_DANGO.x} cy={BALL_DANGO.y} r={185 + 10 * (1 - clump)} fill="none" stroke={C.white} strokeWidth={7} strokeDasharray="20 14" opacity={0.85 * clump} />
        )}
        {qOn.map((q, k) => q > 0 && (
          <g key={k} transform={`translate(${qSpots[k].x} ${qSpots[k].y}) scale(${q})`} opacity={Math.min(1, q * 1.4)}>
            <circle r={62} fill={C.emerald} opacity={0.2} stroke={C.emerald} strokeWidth={6} strokeDasharray="14 10" />
            <text y={24} textAnchor="middle" fontFamily="NotoSansJP" fontWeight={900} fontSize={68} fill={C.emerald}>？</text>
          </g>
        ))}
        {noLine > 0 && (() => {
          // ボールから待つ子へ向かう点線は途中で止まる（届かない）
          const a = BALL_DANGO, w = WAIT, f = 0.5 * noLine;
          return <line x1={a.x} y1={a.y} x2={a.x + (w.x - a.x) * f} y2={a.y + (w.y - a.y) * f}
            stroke={C.white} strokeWidth={6} strokeDasharray="14 12" strokeLinecap="round" opacity={0.7} />;
        })()}
        {trail > 0 && (
          <line x1={b0.x} y1={b0.y} x2={b0.x + (r.x - b0.x) * trail} y2={b0.y + (r.y - b0.y) * trail}
            stroke={C.white} strokeWidth={6} strokeDasharray="16 14" strokeLinecap="round" opacity={0.6} />
        )}
        {MEN.map((m, i) => {
          const isAway = awayIds.includes(m);
          return (
            <g key={m.id}>
              {isAway && away > 0 && <circle cx={pos[i].x} cy={pos[i].y} r={48 + 6 * away} fill="none" stroke={C.emerald} strokeWidth={7} opacity={away} />}
              {m.id === PASS_TO && waitRing > 0 && <circle cx={pos[i].x} cy={pos[i].y} r={50} fill="none" stroke={C.white} strokeWidth={6} strokeDasharray="10 8" opacity={waitRing} />}
              {m.id === PASS_TO && open > 0 && <circle cx={pos[i].x} cy={pos[i].y} r={50} fill="none" stroke={C.emerald} strokeWidth={7} opacity={open} />}
              <Dot p={pos[i]} team={m.team} label={m.label} opacity={m.id === 'y7' || m.id === PASS_TO ? 1 : 1 - 0.5 * touchRing} />
            </g>
          );
        })}
        {touchRing > 0 && (() => {
          // ボールに触れる7番を前面に出して白い輪で強調
          const p = pos[MEN.indexOf(TOUCHER)];
          return (
            <g>
              <circle cx={p.x} cy={p.y} r={50 + 3 * Math.sin(t * 10)} fill={C.navy} opacity={0.35 * touchRing} />
              <circle cx={p.x} cy={p.y} r={50 + 3 * Math.sin(t * 10)} fill="none" stroke={C.white} strokeWidth={8} opacity={touchRing} />
              <Dot p={p} team="yellow" label={TOUCHER.label} />
            </g>
          );
        })()}
        <Ball x={ball.x} y={ball.y} />
        {[0, 1, 2].map((z) => <ZoneCount key={z} zone={z} n={yellowCount[z]} p={countP[z]} pulse={z === 1 ? fullPulse : 0} />)}
        <Stamp ok x={recv.x + 60} y={recv.y - 120} r={64} p={ok} />
        <Stamp ok={false} x={BALL_DANGO.x + (WAIT.x - BALL_DANGO.x) * 0.58} y={BALL_DANGO.y + (WAIT.y - BALL_DANGO.y) * 0.58} r={44} p={noX} />
      </g>
    </Svg>
  );
};

// ---------------- 1. フック ----------------
const Hook: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('hook');
  const a = sp(cue('低学年の試合で', -0.1), 'thud');
  const b = sp(cue('全員がボールに', 0.1), 'thud');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 10}><Chip bg={C.emerald} size={36} style={{ transform: `scale(${sp(0.1)})`, transformOrigin: 'left center' }}>少年サッカー</Chip></Abs>
      <Abs y={SAFE.top + 78}>
        <GainHead a={a} b={b} />
      </Abs>
    </AbsoluteFill>
  );
};

// 大文字「集まる方が、子どもには得」（フックと理由のシーンで共通）
const GainHead: React.FC<{ a: number; b: number }> = ({ a, b }) => (
  <>
    <div style={{ transform: `translateY(${(1 - a) * 30}px)`, opacity: a }}>
      <Txt size={70} stroke={8}>集まる方が、</Txt>
    </div>
    <div style={{ transform: `scale(${b})`, transformOrigin: 'left center' }}>
      <Txt size={132} color={C.yellow} stroke={12}>子どもには得</Txt>
    </div>
  </>
);

// ---------------- 2. 理由 ----------------
const Reason: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('reason');
  const s0 = scene('reason').start;
  const chip = sp(s0 + 0.15) * lin(t, cue('だから集まる方が', -0.2), cue('だから集まる方が', 0.1), 1, 0);
  const a = sp(cue('だから集まる方が', -0.05), 'thud');
  const b = sp(cue('子どもには得', -0.05), 'thud');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 10} style={{ opacity: chip }}>
        <Chip bg={C.emerald} size={40}>理由</Chip>
      </Abs>
      <Abs y={SAFE.top + 78}><GainHead a={a} b={b} /></Abs>
    </AbsoluteFill>
  );
};

// ---------------- 3. 声かけだけでは変わらない ----------------
const Bubble: React.FC<{ x: number; y: number; w: number; size: number; p: number; shake: number; tail: Pos }> = ({ x, y, w, size, p, shake, tail }) => {
  const h = size * 1.6;
  return (
    <g opacity={Math.min(1, p * 1.5)} transform={`translate(${shake} 0)`}>
      <g transform={`translate(${x} ${y + h}) scale(${0.5 + 0.5 * p}) translate(${-x} ${-(y + h)})`}>
        <path d={`M ${x + 50} ${y + h - 4} L ${tail.x} ${tail.y} L ${x + 120} ${y + h - 4} Z`} fill={C.white} stroke={C.navy} strokeWidth={6} strokeLinejoin="round" />
        <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={C.white} stroke={C.navy} strokeWidth={6} />
        <rect x={x + 44} y={y + h - 10} width={84} height={14} fill={C.white} />
        <text x={x + w / 2} y={y + h / 2 + size * 0.36} textAnchor="middle" fontFamily="NotoSansJP" fontWeight={900} fontSize={size} fill={C.coral}>離れろ！</text>
      </g>
    </g>
  );
};
const Voice: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('voice');
  const at = cue('「離れろ」', -0.1);
  const p1 = sp(at, 'thud');
  const p2 = sp(at + 0.9, 'thud');
  const shake = (s: number) => Math.sin((t - s) * 40) * 8 * lin(t, s, s + 0.5, 1, 0) * (t > s ? 1 : 0);
  const coach: Pos = { x: 108, y: 650 };
  const coachOn = sp(scene('voice').start + 0.1);
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Svg>
        <g opacity={coachOn} transform={`translate(${coach.x} ${coach.y})`}>
          <circle r={34} fill={C.navy3} stroke={C.white} strokeWidth={5} />
          <text y={68} textAnchor="middle" fontFamily="NotoSansJP" fontWeight={800} fontSize={26} fill={C.white}>コーチ</text>
          <path d="M -10 -6 L 12 -6 L 12 8 L -10 8 Z M 12 -2 L 20 -2" stroke={C.white} strokeWidth={4} fill="none" />
        </g>
        <Bubble x={90} y={400} w={430} size={96} p={p1} shake={shake(at)} tail={{ x: coach.x + 10, y: coach.y - 40 }} />
        <Bubble x={560} y={300} w={300} size={64} p={p2} shake={shake(at + 0.9)} tail={{ x: 560, y: 470 }} />
      </Svg>
    </AbsoluteFill>
  );
};

// ---------------- 3. ルール提示 ----------------
const RuleHead: React.FC<{ p: number; compact?: boolean }> = ({ p, compact }) => compact ? (
  <div style={{ display: 'flex', alignItems: 'center', gap: 14, background: C.navy2, border: `3px solid ${C.navy3}`, borderRadius: 40, padding: '10px 26px', opacity: p }}>
    <Txt size={40} weight={800}>1エリアに味方は</Txt>
    <Txt size={44} color={C.yellow}>2人まで</Txt>
  </div>
) : (
  <div style={{ transform: `scale(${p})`, transformOrigin: 'left center' }}>
    <Txt size={76} stroke={8}>1エリアに</Txt>
    <div style={{ display: 'flex', alignItems: 'baseline' }}>
      <Txt size={112} stroke={11}>味方は</Txt>
      <Txt size={112} color={C.yellow} stroke={11}>2人まで</Txt>
    </div>
  </div>
);
const Rule: React.FC = () => {
  const sp = useSpring();
  const op = useSceneOpacity('rule');
  const s0 = scene('rule').start;
  const head = sp(cue('1つのエリアに', 0.1), 'thud');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 10}>
        <Chip bg={C.emerald} size={40} style={{ transform: `scale(${sp(s0 + 0.15)})`, transformOrigin: 'left center' }}>練習のルール</Chip>
      </Abs>
      <Abs y={SAFE.top + 82}><RuleHead p={head} /></Abs>
    </AbsoluteFill>
  );
};

// ---------------- 4. 変化 ----------------
const Change: React.FC = () => {
  const op = useSceneOpacity('change');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 10}>
        <Chip bg={C.emerald} size={40}>練習のルール</Chip>
        <div style={{ marginTop: 16 }}><RuleHead p={1} compact /></div>
      </Abs>
    </AbsoluteFill>
  );
};

// ---------------- 5. まとめ ----------------
const Summary: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('summary');
  const s0 = scene('summary').start;
  const game = sp(s0 + 0.15) * lin(t, cue('集まるな', -0.2), cue('集まるな', 0.1), 1, 0);
  const no = sp(cue('集まるな'), 'thud');
  const strike = lin(t, cue('集まるな', 0.75), cue('集まるな', 1.1));
  const main = sp(cue('空いてるエリア', -0.05), 'thud');
  const subBtn = sp(cue('それが団子', 0.4), 'thud');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 10} style={{ opacity: game }}>
        <Chip bg={C.emerald} size={40}>声かけ</Chip>
      </Abs>
      <Abs y={SAFE.top + 14}>
        <div style={{ position: 'relative', opacity: no * (1 - 0.5 * main), transform: `translateY(${(1 - no) * 24}px)` }}>
          <Txt size={60} color={C.mute} weight={800}>集まるな</Txt>
          <div style={{ position: 'absolute', left: -6, top: 36, height: 8, width: `${strike * 252}px`, background: C.coral, borderRadius: 4 }} />
        </div>
        <div style={{ transform: `scale(${main})`, transformOrigin: 'left center', marginTop: 4 }}>
          <Txt size={92} color={C.yellow} stroke={11}>『空いてる</Txt>
          <Txt size={92} color={C.yellow} stroke={11}>{'　エリアはどこ？』'}</Txt>
        </div>
      </Abs>
      <Abs y={1080} center style={{ opacity: subBtn, transform: `scale(${0.7 + 0.3 * subBtn})` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, background: C.coral, borderRadius: 60, padding: '20px 44px' }}>
          <svg width={54} height={54} viewBox="0 0 54 54"><circle cx={27} cy={27} r={25} fill={C.white} /><path d="M 21 15 L 39 27 L 21 39 Z" fill={C.coral} /></svg>
          <Txt size={58} color={C.white}>チャンネル登録</Txt>
        </div>
        <Txt size={34} weight={700} color={C.white} style={{ marginTop: 16 }}>サッカー指導者ラボ</Txt>
      </Abs>
    </AbsoluteFill>
  );
};

export const Dango: React.FC = () => {
  ensureFont();
  const { t } = useT();
  const vis = (id: SceneId) => t >= scene(id).start - 0.01 && t < scene(id).end + 0.3;
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <Board />
      {vis('hook') && <Hook />}
      {vis('reason') && <Reason />}
      {vis('voice') && <Voice />}
      {vis('rule') && <Rule />}
      {vis('change') && <Change />}
      {vis('summary') && <Summary />}
      <Subtitles subs={subs} marks={MARKS} />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};

export { COURT };
