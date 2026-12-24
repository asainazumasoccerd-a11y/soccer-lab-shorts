// コミュラボ Shorts 10本目「相手が怒っている時の最初の一言」（交渉術シリーズ #1）
// 実写・外部画像・AI人物なし。人型ピクト・吹き出し・時計・箱はすべてコード描画。
// タイムライン（文・字幕・キューの時刻）は voice/synth.py が書き出す timeline10.json から読む。
// 構成: 肩書き＋答え先出し(s1-s2) → 場面圧縮: 謝り続ける自分に矛先が集中(s3)
//      → 返し: 分かった落ち度＝謝る／分からない分＝事実確認 の2箱(s4-s6) → 締め: 矢印が人から事実へ(s7) → シリーズ表記・次回予告(s8-s9)
// 部品（Person/Bubble/Check）と字幕は9本目 Request.tsx と同じもの。テンポも8本目改訂版・9本目に合わせる。
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline10.json';
import {useFonts} from './fonts';
import {Background, Chip, Fill, Stroked, clamp01, ease as ease0, pop as pop0, sceneVis} from './parts';
import {C, CW, FONT, FPS, SAFE} from './theme';

type TL = {
  sentences: {id: string; start: number; end: number}[];
  subs: {text: string; hide: boolean; start: number; end: number}[];
  cues: Record<string, number>;
  audio_duration: number;
};
const T = timeline as TL;

// テンポ: 8本目改訂版・9本目と同じ（ばね1.8倍速、イーズ0.55倍の時間）
const SPEED = 1.8;
const pop = (t: number, t0: number, damping = 11) => pop0(t0 + (t - t0) * SPEED, t0, damping);
const ease = (t: number, t0: number, d = 0.3) => ease0(t, t0, d * 0.55);
const S = Object.fromEntries(T.sentences.map((s) => [s.id, s]));
const Q = T.cues;

// 尺は音声実尺から決める（34〜40秒）
export const ANGER_FRAMES = Math.max(34 * FPS, Math.min(40 * FPS, Math.ceil((T.audio_duration + 0.9) * FPS)));
const END = ANGER_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  openEnd: S.s2.end + 0.2,
  sceneStart: S.s2.end + 0.1,
  sceneEnd: S.s4.start - 0.05,
  boxStart: S.s4.start - 0.15,
  boxEnd: S.s7.start - 0.1,
  turnStart: S.s7.start - 0.2,
  turnEnd: S.s8.start - 0.05,
  endStart: S.s8.start - 0.15,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  '元保険会社の示談交渉担当が解説相手が怒っている時の最初の一言まず、事実を1つだけ確認させてくださいすみません何が起きた？起きたこと分かった落ち度分からない分謝る事実確認いつ、どの場面で起きましたか人事実次回『上司に確認します』が交渉を止める理由交渉の返し#1';

/* ---------------- 部品 ---------------- */

/** 人型ピクト（頭＋胴の図形のみ。顔・身体の描写はしない） */
const Person: React.FC<{color: string; size?: number; squash?: number; style?: React.CSSProperties}> = ({color, size = 1, squash = 0, style}) => (
  <svg
    width={240 * size}
    height={380 * size}
    viewBox="0 0 240 380"
    style={{overflow: 'visible', transform: `scale(${1 + 0.06 * squash}, ${1 - 0.12 * squash})`, transformOrigin: '50% 100%', ...style}}
  >
    <circle cx={120} cy={75} r={70} fill={color} />
    <path d="M10 380 V260 C10 190 60 160 120 160 C180 160 230 190 230 260 V380 Z" fill={color} />
  </svg>
);

/** 吹き出し。side=right は自分（エメラルド）、left は相手（白） */
const Bubble: React.FC<{
  side: 'left' | 'right';
  size: number;
  p: number;
  children: React.ReactNode;
  color?: string;
  textColor?: string;
  style?: React.CSSProperties;
  pad?: [number, number];
  border?: string;
  dashed?: boolean;
}> = ({side, size, p, children, color, textColor, style, pad, border, dashed}) => {
  const bg = color ?? (side === 'right' ? C.emerald : C.white);
  const [py, px] = pad ?? [size * 0.42, size * 0.6];
  return (
    <div
      style={{
        position: 'relative',
        display: 'inline-block',
        transformOrigin: side === 'right' ? '100% 100%' : '0% 100%',
        transform: `scale(${0.4 + 0.6 * p})`,
        opacity: clamp01(p * 2),
        ...style,
      }}
    >
      <div
        style={{
          background: dashed ? 'rgba(11,19,43,0.5)' : bg,
          color: textColor ?? C.navy,
          fontSize: size,
          fontWeight: 900,
          padding: `${py}px ${px}px`,
          borderRadius: size * 0.55,
          [side === 'right' ? 'borderBottomRightRadius' : 'borderBottomLeftRadius']: size * 0.12,
          border: dashed ? `${Math.max(4, size * 0.08)}px dashed ${bg}` : undefined,
          whiteSpace: 'nowrap',
          lineHeight: 1.22,
          letterSpacing: '-0.02em',
          boxShadow: dashed ? 'none' : border ? `0 0 0 ${size * 0.08}px ${border}, 0 16px 40px rgba(0,0,0,0.4)` : '0 16px 40px rgba(0,0,0,0.4)',
        }}
      >
        {children}
      </div>
      {!dashed && (
        <svg
          width={size * 0.6}
          height={size * 0.5}
          viewBox="0 0 30 25"
          style={{position: 'absolute', bottom: 0, ...(side === 'right' ? {right: -size * 0.28} : {left: -size * 0.28})}}
        >
          <path d={side === 'right' ? 'M0 0 V25 H30 C18 22 8 14 0 0 Z' : 'M30 0 V25 H0 C12 22 22 14 30 0 Z'} fill={bg} />
        </svg>
      )}
    </div>
  );
};

const Check: React.FC<{size: number; p?: number}> = ({size, p = 1}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{opacity: clamp01(p * 2), transform: `scale(${0.4 + 0.6 * clamp01(p)})`, flexShrink: 0}}>
    <circle cx={32} cy={32} r={30} fill={C.emerald} />
    <path d="M18 33 L28 43 L47 22" fill="none" stroke={C.navy} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** 怒りの吹き出し（コーラルのギザギザ＋怒りマーク）。t で小刻みに揺れる */
const BURST = Array.from({length: 28}, (_, i) => {
  const a = (Math.PI * 2 * i) / 28;
  const r = i % 2 ? 0.8 : 1;
  return `${100 + 98 * r * Math.cos(a)},${80 + 78 * r * Math.sin(a)}`;
}).join(' ');
const AngerBubble: React.FC<{size: number; p?: number; t?: number; style?: React.CSSProperties}> = ({size, p = 1, t = 0, style}) => (
  <svg
    width={size}
    height={size * 0.95}
    viewBox="0 0 200 190"
    style={{overflow: 'visible', opacity: clamp01(p * 2), transform: `scale(${0.4 + 0.6 * p}) rotate(${Math.sin(t * 22) * 2}deg)`, filter: 'drop-shadow(0 14px 26px rgba(0,0,0,0.4))', ...style}}
  >
    <path d="M58 130 L52 188 L104 140 Z" fill={C.coral} />
    <polygon points={BURST} fill={C.coral} />
    {[0, 90, 180, 270].map((r) => (
      <path key={r} d="M108 48 C 108 64, 116 72, 132 72" fill="none" stroke={C.navy} strokeWidth={11} strokeLinecap="round" transform={`rotate(${r} 100 80)`} />
    ))}
  </svg>
);

/** 時計（「いつ」） */
const Clock: React.FC<{size: number; turn?: number}> = ({size, turn = 1}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{flexShrink: 0}}>
    <circle cx={50} cy={50} r={46} fill={C.white} stroke={C.navy} strokeWidth={5} />
    {[0, 1, 2, 3].map((k) => (
      <rect key={k} x={48} y={8} width={4} height={9} rx={2} fill={C.navy} transform={`rotate(${k * 90} 50 50)`} />
    ))}
    <path d="M50 50 V20" stroke={C.navy} strokeWidth={6} strokeLinecap="round" transform={`rotate(${360 * turn} 50 50)`} />
    <path d="M50 50 L70 58" stroke={C.navy} strokeWidth={7} strokeLinecap="round" />
    <circle cx={50} cy={50} r={6} fill={C.navy} />
  </svg>
);

/** 場面（枠の中の一場面と目印のピン） */
const Place: React.FC<{size: number; p?: number}> = ({size, p = 1}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{flexShrink: 0, overflow: 'visible'}}>
    <rect x={5} y={14} width={90} height={76} rx={12} fill={C.white} stroke={C.navy} strokeWidth={5} />
    <path d="M12 74 H88" stroke={C.navy3} strokeWidth={6} strokeLinecap="round" />
    <rect x={16} y={52} width={20} height={22} rx={3} fill={C.navy3} opacity={0.6} />
    <rect x={66} y={42} width={18} height={32} rx={3} fill={C.navy3} opacity={0.6} />
    <g transform={`translate(0 ${-26 * (1 - clamp01(p))})`} opacity={clamp01(p * 2)}>
      <path d="M51 74 C 40 58, 35 51, 35 43 A16 16 0 0 1 67 43 C 67 51, 62 58, 51 74 Z" fill={C.emerald} stroke={C.navy} strokeWidth={4} />
      <circle cx={51} cy={43} r={6} fill={C.navy} />
    </g>
  </svg>
);

/** 肩書き（シリーズの軸。イエローの札に濃紺文字で最大に見せる） */
const Credential: React.FC<{k?: number}> = ({k = 1}) => (
  <div
    style={{
      display: 'inline-block',
      background: C.yellow,
      color: C.navy,
      borderRadius: 34 * k,
      padding: `${16 * k}px ${26 * k}px ${22 * k}px`,
      textAlign: 'center',
      fontWeight: 900,
      whiteSpace: 'nowrap',
      letterSpacing: '-0.02em',
      boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
    }}
  >
    <div style={{fontSize: 134 * k, lineHeight: 1.14}}>元保険会社の</div>
    <div style={{fontSize: 88 * k, lineHeight: 1.16}}>示談交渉担当が解説</div>
  </div>
);

const WHITE = 'rgba(255,255,255,0.92)';

/* ---------------- シーン1: 肩書き＋答え先出し（0フレーム目から両方を表示） ---------------- */
const Open: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, -1, B.openEnd, 0.12);
  if (v <= 0) return null;
  // 肩書きは s1 の間は最大、s2 から少し縮んで「相手が怒っている時の最初の一言」に場所をゆずる
  const sh = ease(t, S.s2.start - 0.1, 0.5);
  const topic = pop(t, S.s2.start, 12);
  const bump = (t0: number) => 1 + 0.07 * Math.sin(Math.PI * clamp01(pop(t, t0 - 0.05, 10)));
  const glow = Math.sin(Math.PI * clamp01((t - Q.jijitsu) / 0.8));
  const calm = ease(t, Q.kakunin, 1.2);
  return (
    <Fill style={{opacity: v}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 268, textAlign: 'center', transform: `scale(${1 - 0.3 * sh})`, transformOrigin: '50% 0%'}}>
        <Credential />
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 512, textAlign: 'center', opacity: clamp01(topic * 2), transform: `translateY(${(1 - topic) * 20}px)`}}>
        <Stroked size={56} color={C.white} stroke={C.navy} sw={11} style={{display: 'inline-block'}}>
          相手が怒っている時の最初の一言
        </Stroked>
      </div>
      {/* 答え: 自分（エメラルド）の吹き出し */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 624, display: 'flex', justifyContent: 'center'}}>
        <Bubble side="right" size={80} p={1} pad={[22, 34]} style={{filter: `drop-shadow(0 0 ${50 * Math.max(0, glow)}px ${C.emerald})`}}>
          <div style={{textAlign: 'center'}}>
            <div style={{fontSize: 114, lineHeight: 1.2, transform: `scale(${bump(Q.jijitsu)})`}}>事実を1つだけ</div>
            <div style={{fontSize: 82, lineHeight: 1.25, transform: `scale(${bump(Q.kakunin)})`}}>確認させてください</div>
          </div>
        </Bubble>
      </div>
      {/* 怒っている相手（白＋コーラル）と自分（エメラルド） */}
      <div style={{position: 'absolute', left: SAFE.left + 60, top: 1300}}>
        <Person color={WHITE} size={0.7} />
      </div>
      <div style={{position: 'absolute', left: SAFE.left + 150, top: 1050}}>
        <AngerBubble size={270 - 50 * calm} t={t * (1 - calm)} />
      </div>
      <div style={{position: 'absolute', left: SAFE.right - 60 - 168, top: 1300}}>
        <Person color={C.emerald} size={0.7} />
      </div>
    </Fill>
  );
};

/* ---------------- シーン2: 場面圧縮（謝り続ける → 何が起きたか曖昧 → 矛先が自分に集中） ---------------- */
const SELF_X = SAFE.right - 168 - 20;
const Scene: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sceneStart, B.sceneEnd, 0.12);
  if (v <= 0) return null;
  const s0 = S.s3.start;
  const me = pop(t, B.sceneStart + 0.05, 13);
  const an = pop(t, B.sceneStart + 0.1, 9);
  const sorry = [s0 - 0.05, Q.ayamari + 0.05, Q.ayamari + 0.55].map((x) => pop(t, x, 11));
  const wh = pop(t, Q.nani - 0.05, 11);
  const vague = ease(t, Q.aimai, 1.4);
  const wob = clamp01((t - Q.aimai) / 0.9);
  const hit = pop(t, Q.kochira, 9);
  const squash = ease(t, Q.kochira, 0.6);
  // 矛先: 3本の矢印が順に自分へ伸び、文の後も脈打つ
  const beat = t > Q.kochira ? 0.5 + 0.5 * Math.sin((t - Q.kochira) * 11) : 0;
  const arrows = ['M355 735 C 460 725, 580 760, 668 850', 'M345 800 C 440 805, 540 840, 650 892', 'M325 870 C 420 925, 520 955, 648 940'];
  return (
    <Fill style={{opacity: v}}>
      {/* 謝罪の吹き出しが積み重なる */}
      {sorry.map((p, i) => (
        <div key={i} style={{position: 'absolute', right: 1080 - SAFE.right + 20 + [0, 50, 10][i], top: [600, 460, 320][i], opacity: [1, 0.88, 0.76][i]}}>
          <Bubble side="right" size={62} p={p} pad={[20, 34]}>
            すみません
          </Bubble>
        </div>
      ))}
      <div style={{position: 'absolute', left: SAFE.left + 30, top: 860}}>
        <Person color={WHITE} size={0.7} />
      </div>
      <div style={{position: 'absolute', left: SAFE.left + 40, top: 560}}>
        <AngerBubble size={290 + 40 * hit} p={an} t={t} />
      </div>
      <div style={{position: 'absolute', left: SELF_X, top: 860 + (1 - me) * 40, opacity: clamp01(me * 2)}}>
        <Person color={C.emerald} size={0.7} squash={squash} />
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <defs>
          <marker id="ah" viewBox="0 0 10 10" refX={5} refY={5} markerWidth={3.6} markerHeight={3.6} orient="auto">
            <path d="M0 0 L10 5 L0 10 Z" fill={C.coral} />
          </marker>
        </defs>
        {arrows.map((d, i) => {
          const p = ease(t, Q.hokosaki + i * 0.18, 0.6);
          return p > 0.01 ? (
            <path key={i} d={d} fill="none" stroke={C.coral} strokeWidth={16 + 7 * beat} pathLength={100} strokeDasharray="100 200" strokeDashoffset={100 * (1 - p)} markerEnd={p > 0.9 ? 'url(#ah)' : undefined} />
          ) : null;
        })}
      </svg>
      {/* 何が起きたかは「？」のまま薄れる */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1200, display: 'flex', justifyContent: 'center'}}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            padding: '16px 40px',
            borderRadius: 28,
            border: `6px dashed ${C.white}`,
            background: 'rgba(11,19,43,0.6)',
            opacity: clamp01(wh * 2) * (1 - 0.5 * vague),
            filter: `blur(${3.5 * vague}px)`,
            transform: `scale(${0.5 + 0.5 * wh}) rotate(${Math.sin(wob * Math.PI * 4) * 3 * (1 - wob)}deg)`,
          }}
        >
          <span style={{fontSize: 66, fontWeight: 900, color: C.white}}>何が起きた</span>
          <span style={{fontSize: 90, lineHeight: 1.1, fontWeight: 900, color: C.yellow}}>？</span>
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- シーン3: 返し（分かった落ち度＝謝る／分からない分＝事実確認 → 問いの一言） ---------------- */
const BOX_W = (CW - 30) / 2;
const Boxes: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.boxStart, B.boxEnd, 0.12);
  if (v <= 0) return null;
  const top = pop(t, B.boxStart + 0.05, 12);
  const l1 = ease(t, S.s4.start + 0.1, 0.5);
  const b1 = pop(t, S.s4.start + 0.25, 12);
  const r1 = pop(t, Q.ochido + 0.55, 10);
  const l2 = ease(t, S.s5.start - 0.2, 0.5);
  const b2 = pop(t, S.s5.start - 0.05, 12);
  const r2 = pop(t, Q.hitotsu, 10);
  const q = pop(t, S.s6.start - 0.05, 11);
  const clock = ease(t, S.s6.start, 1.4);
  const place = pop(t, Q.bamen, 10);
  const focus = ease(t, S.s6.start - 0.1, 0.5); // 問いの場面では右の箱が光り、左は少し引く
  const box = (p: number, color: string, dim: number, glow: number): React.CSSProperties => ({
    width: BOX_W,
    height: 440,
    background: C.navy2,
    border: `6px solid ${color}`,
    borderRadius: 30,
    padding: '26px 10px',
    boxSizing: 'border-box',
    opacity: clamp01(p * 2) * (1 - dim),
    transform: `translateY(${(1 - p) * -40}px) scale(${0.85 + 0.15 * p})`,
    boxShadow: `0 0 ${46 * glow}px ${color}, 0 16px 40px rgba(0,0,0,0.4)`,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'space-between',
  });
  return (
    <Fill style={{opacity: v}}>
      {/* 起きたこと → 2つに分ける */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 280, textAlign: 'center', opacity: clamp01(top * 2), transform: `scale(${0.6 + 0.4 * top})`}}>
        <Chip bg={C.white} size={60}>
          起きたこと
        </Chip>
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {[
          {d: 'M470 390 V440 H252 V490', p: l1, c: C.emerald},
          {d: 'M470 390 V440 H688 V490', p: l2, c: C.yellow},
        ].map((x, i) => (
          <path key={i} d={x.d} fill="none" stroke={x.c} strokeWidth={10} strokeLinejoin="round" pathLength={100} strokeDasharray="100 200" strokeDashoffset={100 * (1 - x.p)} opacity={x.p > 0.01 ? 1 : 0} />
        ))}
      </svg>
      <div style={{position: 'absolute', left: SAFE.left, top: 490, width: CW, display: 'flex', gap: 30}}>
        <div style={box(b1, C.emerald, 0.4 * focus, 0)}>
          <Stroked size={50} color={C.white} stroke={C.navy} sw={8}>
            分かった落ち度
          </Stroked>
          <Check size={130} p={b1} />
          <div style={{opacity: clamp01(r1 * 2), transform: `scale(${0.5 + 0.5 * r1})`}}>
            <Stroked size={118} color={C.emerald} stroke={C.navy} sw={18}>
              謝る
            </Stroked>
          </div>
        </div>
        <div style={box(b2, C.yellow, 0, focus)}>
          <Stroked size={50} color={C.white} stroke={C.navy} sw={8}>
            分からない分
          </Stroked>
          <span style={{fontSize: 130, lineHeight: 1, fontWeight: 900, color: C.yellow}}>？</span>
          <div style={{opacity: clamp01(r2 * 2), transform: `scale(${0.5 + 0.5 * r2})`}}>
            <Stroked size={92} color={C.yellow} stroke={C.navy} sw={16} style={{lineHeight: 1.4}}>
              事実確認
            </Stroked>
          </div>
        </div>
      </div>
      {/* 問いの一言（字幕は出さず吹き出しで見せる） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW - 20, top: 1020, display: 'flex', justifyContent: 'center'}}>
        <Bubble side="right" size={80} p={q} pad={[26, 40]}>
          <div style={{display: 'flex', alignItems: 'center', gap: 20}}>
            <Clock size={110} turn={clock} />
            <span style={{fontSize: 96}}>いつ、</span>
          </div>
          <div style={{display: 'flex', alignItems: 'center', gap: 20, marginTop: 10, opacity: 0.25 + 0.75 * clamp01(place)}}>
            <Place size={110} p={place} />
            <span style={{fontSize: 96}}>どの場面で</span>
          </div>
          <div style={{textAlign: 'center', marginTop: 6}}>起きましたか</div>
        </Bubble>
      </div>
    </Fill>
  );
};

/* ---------------- シーン4: 締め（矢印が人から事実へ向き直る） ---------------- */
const Turn: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.turnStart, B.turnEnd, 0.12);
  if (v <= 0) return null;
  const a = pop(t, B.turnStart + 0.05, 10);
  const h = pop(t, B.turnStart + 0.15, 12);
  const f = pop(t, B.turnStart + 0.3, 12);
  const tr = ease(t, Q.muku - 0.1, 1.3);
  const g = tr * (0.7 + 0.3 * Math.sin((t - Q.muku) * 7));
  const ang = -33 + 66 * tr;
  const label = (text: string, color: string) => (
    <Stroked size={100} color={color} stroke={C.navy} sw={18}>
      {text}
    </Stroked>
  );
  const arrow = 'M120 -24 H275 V-66 L365 0 L275 66 V24 H120 Z';
  return (
    <Fill style={{opacity: v}}>
      {/* 人 */}
      <div style={{position: 'absolute', left: 600, top: 340, display: 'flex', alignItems: 'center', gap: 24, opacity: clamp01(h * 2) * (1 - 0.6 * tr)}}>
        <Person color={C.emerald} size={0.72} />
        {label('人', C.white)}
      </div>
      {/* 事実（時計・場面） */}
      <div
        style={{
          position: 'absolute',
          left: 520,
          top: 950,
          width: 370,
          boxSizing: 'border-box',
          padding: '26px 10px 18px',
          borderRadius: 34,
          background: C.navy2,
          border: `7px solid ${C.yellow}`,
          boxShadow: `0 0 ${70 * g}px ${C.yellow}`,
          textAlign: 'center',
          opacity: clamp01(f * 2) * (0.5 + 0.5 * tr),
          transform: `scale(${(0.7 + 0.3 * f) * (0.94 + 0.06 * tr)})`,
        }}
      >
        <div style={{display: 'flex', gap: 22, justifyContent: 'center'}}>
          <Clock size={145} turn={tr} />
          <Place size={145} p={tr} />
        </div>
        {label('事実', C.yellow)}
      </div>
      {/* 怒りから伸びる矢印。根元を軸に回る */}
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: clamp01(a * 2)}}>
        <g transform={`translate(210 800) rotate(${ang})`}>
          <path d={arrow} fill={C.coral} stroke={C.navy} strokeWidth={6} strokeLinejoin="round" />
          <path d={arrow} fill={C.yellow} stroke={C.navy} strokeWidth={6} strokeLinejoin="round" opacity={tr} />
        </g>
      </svg>
      <div style={{position: 'absolute', left: SAFE.left + 15, top: 675}}>
        <AngerBubble size={300 - 40 * tr} p={a} t={t * (1 - tr)} />
      </div>
    </Fill>
  );
};

/* ---------------- シーン5: シリーズ表記＋次回予告（末尾） ---------------- */
const EndCard: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.endStart, END + 1, 0.12);
  if (v <= 0) return null;
  const c0 = pop(t, B.endStart, 12);
  const sr = pop(t, Q.kaeshi - 0.05, 12);
  const no = pop(t, Q.kaeshi + 0.65, 9);
  const nx = pop(t, S.s9.start - 0.1, 12);
  const nt = pop(t, Q.next - 0.05, 11);
  const st = pop(t, Q.tomeru - 0.05, 10);
  return (
    <Fill style={{opacity: v}}>
      {/* シリーズ表記（字幕は出さない） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 280, textAlign: 'center', opacity: clamp01(c0 * 2), transform: `scale(${0.7 + 0.3 * c0})`}}>
        <Chip bg={C.yellow} size={122} style={{padding: '14px 36px 20px', borderRadius: 34, letterSpacing: '-0.02em'}}>
          元保険会社の
        </Chip>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 30}}>
        <div style={{opacity: clamp01(sr * 2), transform: `translateY(${(1 - sr) * 30}px)`}}>
          <Stroked size={112} color={C.white} stroke={C.navy} sw={18}>
            交渉の返し
          </Stroked>
        </div>
        <div style={{opacity: clamp01(no * 2), transform: `scale(${0.5 + 0.5 * no})`}}>
          <Stroked size={140} color={C.yellow} stroke={C.navy} sw={22}>
            #1
          </Stroked>
        </div>
      </div>
      {/* 次回予告（字幕は出さない） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 780, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 30}}>
        <div style={{opacity: clamp01(nx * 2), transform: `scale(${0.5 + 0.5 * nx})`}}>
          <Chip bg={C.emerald} size={58}>
            次回
          </Chip>
        </div>
        <Bubble side="left" size={80} p={nt} pad={[28, 20]}>
          『上司に確認します』
        </Bubble>
        <div style={{opacity: clamp01(st * 2), transform: `translateY(${(1 - st) * 30}px)`, textAlign: 'center'}}>
          <Stroked size={92} color={C.white} stroke={C.navy} sw={16}>
            が交渉を<span style={{color: C.coral}}>止める</span>
          </Stroked>
          <Stroked size={150} color={C.yellow} stroke={C.navy} sw={26} style={{marginTop: 14}}>
            理由
          </Stroked>
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- 字幕（白文字＋濃紺縁取り＋座布団。hide の箇所は出さない） ---------------- */
const Subtitles: React.FC<{t: number}> = ({t}) => {
  const subs = T.subs.map((s, i) => {
    const next = T.subs[i + 1];
    const hold = next && next.start - s.end < 0.45 ? next.start : s.end + 0.15;
    return {...s, until: hold};
  });
  const cur = subs.find((s) => t >= s.start - 0.03 && t < s.until);
  if (!cur || cur.hide) return null;
  const inP = ease(t, cur.start - 0.03, 0.12);
  const lines = cur.text.split('/');
  return (
    <div style={{position: 'absolute', left: SAFE.left, width: CW, bottom: 1920 - SAFE.bottom + 20, display: 'flex', justifyContent: 'center'}}>
      <div
        style={{
          background: 'rgba(11,19,43,0.86)',
          border: '3px solid rgba(255,255,255,0.14)',
          borderRadius: 26,
          padding: '18px 34px 22px',
          textAlign: 'center',
          opacity: inP,
          transform: `translateY(${(1 - inP) * 12}px)`,
          boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
        }}
      >
        {lines.map((l, i) => (
          <Stroked key={i} size={60} color={C.white} stroke={C.navy} sw={12} style={{lineHeight: 1.32}}>
            {l}
          </Stroked>
        ))}
      </div>
    </div>
  );
};

export const Anger: React.FC = () => {
  useFonts(ALL_TEXT);
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={t} />
      <Open t={t} />
      <Scene t={t} />
      <Boxes t={t} />
      <Turn t={t} />
      <EndCard t={t} />
      <Subtitles t={t} />
      <Audio src={staticFile('narration10.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル（肩書きをタイトルと同等の大きさで入れる） ---------------- */
export const AngerThumb: React.FC = () => {
  useFonts(ALL_TEXT);
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      <div style={{position: 'absolute', top: 262, width: '100%', textAlign: 'center'}}>
        <Credential k={1.08} />
      </div>
      <div style={{position: 'absolute', left: 100, top: 625}}>
        <AngerBubble size={270} style={{transform: 'rotate(-6deg)'}} />
      </div>
      {/* タイトル */}
      <div style={{position: 'absolute', top: 690, left: 390}}>
        <Stroked size={170} color={C.white} stroke="#000" sw={32}>
          相手が
        </Stroked>
      </div>
      <div style={{position: 'absolute', top: 900, width: '100%', textAlign: 'center'}}>
        <Stroked size={132} color={C.white} stroke="#000" sw={26} style={{display: 'inline-block'}}>
          怒っている時の
        </Stroked>
        <div style={{transform: 'rotate(-3deg)', marginTop: 22}}>
          <Stroked size={186} color={C.yellow} stroke="#000" sw={36} style={{display: 'inline-block'}}>
            最初の一言
          </Stroked>
        </div>
      </div>
      <div style={{position: 'absolute', right: 150, top: 1400, transform: 'rotate(-2deg)'}}>
        <Bubble side="right" size={108} p={1} pad={[30, 44]}>
          事実を1つだけ
        </Bubble>
      </div>
    </AbsoluteFill>
  );
};
