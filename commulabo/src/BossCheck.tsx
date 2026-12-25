// コミュラボ Shorts 11本目「『上司に確認します』が交渉を止める理由」（交渉術シリーズ #2）
// 実写・外部画像・AI人物なし。人型ピクト・吹き出し・時計・箱・矢印はすべてコード描画。
// タイムライン（文・字幕・キューの時刻）は voice/synth.py が書き出す timeline11.json から読む。
// 構成: 肩書き＋答え先出し(s1) → 場面圧縮: 相手側に「範囲？ 期限？」の空白が並び、交渉の矢印が止まる(s2)
//      → 返し: 決められる範囲＝自分で判断／超える分＝確認＋期限 の2箱(s3-s5) → 締め: 空白が埋まり矢印が動き直す(s6-s7) → シリーズ表記・次回予告(s8-s9)
// 部品（Person/Bubble/Check/Clock/Credential）と字幕は10本目 Anger.tsx と同じもの。
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline11.json';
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

// テンポ: 8本目改訂版・9本目・10本目と同じ（ばね1.8倍速、イーズ0.55倍の時間）
const SPEED = 1.8;
const pop = (t: number, t0: number, damping = 11) => pop0(t0 + (t - t0) * SPEED, t0, damping);
const ease = (t: number, t0: number, d = 0.3) => ease0(t, t0, d * 0.55);
const S = Object.fromEntries(T.sentences.map((s) => [s.id, s]));
const Q = T.cues;

// 尺は音声実尺から決める（34〜40秒）
export const BOSS_CHECK_FRAMES = Math.max(34 * FPS, Math.min(40 * FPS, Math.ceil((T.audio_duration + 0.9) * FPS)));
const END = BOSS_CHECK_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  openEnd: S.s2.start + 0.05,
  sceneStart: S.s2.start - 0.05,
  sceneEnd: S.s3.start - 0.05,
  boxStart: S.s3.start - 0.15,
  boxEnd: S.s6.start - 0.1,
  goStart: S.s6.start - 0.2,
  goEnd: S.s8.start - 0.05,
  endStart: S.s8.start - 0.15,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  '元保険会社の示談交渉担当が解説『上司に確認します』の前に決められる範囲と期限を先に言う範囲？期限？交渉金額○○まで超える分自分で判断確認＋期限明日の午前中持ち帰ります次回金額の話で先に数字を言わない方がいい場面交渉の返し#2が交渉を止める理由';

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

/** 範囲の図（棒を途中で区切る） */
const RangeIcon: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size * 0.6} viewBox="0 0 100 60" style={{flexShrink: 0}}>
    <rect x={3} y={18} width={94} height={26} rx={8} fill={C.navy3} opacity={0.45} />
    <path d="M11 18 H60 V44 H11 A8 8 0 0 1 3 36 V26 A8 8 0 0 1 11 18 Z" fill={C.emerald} />
    <rect x={57} y={6} width={7} height={50} rx={3} fill={C.navy} />
  </svg>
);

/** 「○○」。フォントの字形は線が細いので輪を描く */
const Maru: React.FC<{size: number; color: string}> = ({size, color}) => (
  <span style={{display: 'inline-flex', gap: size * 0.12, verticalAlign: '-0.08em'}}>
    {[0, 1].map((k) => (
      <span key={k} style={{width: size, height: size, boxSizing: 'border-box', borderRadius: '50%', border: `${size * 0.17}px solid ${color}`}} />
    ))}
  </span>
);

/** 相手に渡す札（範囲・期限）。白地に図と文字 */
const Card: React.FC<{kind: 'range' | 'limit'; w: number; h: number; note?: React.ReactNode; turn?: number}> = ({kind, w, h, note, turn = 1}) => (
  <div
    style={{
      width: w,
      height: h,
      boxSizing: 'border-box',
      background: C.white,
      border: `7px solid ${kind === 'range' ? C.emerald : C.yellow}`,
      borderRadius: 28,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      color: C.navy,
      fontWeight: 900,
      whiteSpace: 'nowrap',
      boxShadow: '0 14px 34px rgba(0,0,0,0.4)',
    }}
  >
    <div style={{height: 96, display: 'flex', alignItems: 'center'}}>{kind === 'range' ? <RangeIcon size={150} /> : <Clock size={92} turn={turn} />}</div>
    <div style={{fontSize: 70, lineHeight: 1.15}}>{kind === 'range' ? '範囲' : '期限'}</div>
    {note && <div style={{fontSize: 40, lineHeight: 1.15}}>{note}</div>}
  </div>
);

/** 相手側の空白（破線の枠に「範囲？」「期限？」） */
const Blank: React.FC<{label: string; w: number; h: number; p: number; t?: number; alarm?: number}> = ({label, w, h, p, t = 0, alarm = 0}) => (
  <div
    style={{
      width: w,
      height: h,
      boxSizing: 'border-box',
      border: `7px dashed ${alarm > 0.5 ? C.coral : C.white}`,
      borderRadius: 28,
      background: 'rgba(11,19,43,0.6)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      fontWeight: 900,
      opacity: clamp01(p * 2),
      transform: `scale(${0.5 + 0.5 * p}) rotate(${Math.sin(t * 9) * 1.6 * alarm}deg)`,
    }}
  >
    <div style={{fontSize: 70, lineHeight: 1.15, color: C.white}}>{label}</div>
    <div style={{fontSize: 124, lineHeight: 1.1, color: C.yellow}}>？</div>
  </div>
);

/** 交渉の矢印レーン。pos だけ右へ流れる。stop=1 で赤くなって止まる */
const LANE = {x: SAFE.left + 10, y: 1130, w: CW - 20, h: 150};
const Lane: React.FC<{pos: number; stop: number; go?: number; p?: number}> = ({pos, stop, go = 0, p = 1}) => {
  const step = 132;
  const off = ((pos % step) + step) % step;
  return (
    <div style={{position: 'absolute', left: LANE.x, top: LANE.y, width: LANE.w, opacity: clamp01(p * 2)}}>
      <svg width={LANE.w} height={LANE.h} style={{borderRadius: 34, display: 'block', boxShadow: `0 0 ${60 * go}px ${C.yellow}`}}>
        <rect width={LANE.w} height={LANE.h} fill={C.navy2} />
        {Array.from({length: 9}, (_, i) => (
          <g key={i} transform={`translate(${i * step - step + off} ${LANE.h / 2})`}>
            {[
              {c: C.emerald, o: 1 - stop},
              {c: C.coral, o: stop},
              {c: C.yellow, o: go},
            ].map((x, k) => (
              <path key={k} d="M0 -46 H44 L92 0 L44 46 H0 L48 0 Z" fill={x.c} opacity={x.o} />
            ))}
          </g>
        ))}
        <rect x={4} y={4} width={LANE.w - 8} height={LANE.h - 8} rx={30} fill="none" stroke={go > 0.5 ? C.yellow : stop > 0.5 ? C.coral : C.emerald} strokeWidth={8} />
      </svg>
      <div style={{position: 'absolute', left: 0, right: 0, top: -48, textAlign: 'center'}}>
        <Chip bg={go > 0.5 ? C.yellow : stop > 0.5 ? C.coral : C.emerald} size={52}>
          交渉
        </Chip>
      </div>
    </div>
  );
};

/* ---------------- シーン1: 肩書き＋答え先出し（0フレーム目から両方を表示） ---------------- */
const Open: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, -1, B.openEnd, 0.12);
  if (v <= 0) return null;
  const glow = Math.sin(Math.PI * clamp01((t - 0.9) / 0.9));
  // 2枚の札が自分から相手へ動く（0フレーム目から見えている）
  const m1 = ease(t, 0.5, 1.4);
  const m2 = ease(t, 0.9, 1.4);
  return (
    <Fill style={{opacity: v}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 262, textAlign: 'center'}}>
        <Credential />
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 590, textAlign: 'center'}}>
        <Stroked size={62} color={C.white} stroke={C.navy} sw={11} style={{display: 'inline-block'}}>
          「上司に確認します」の前に
        </Stroked>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 690, display: 'flex', justifyContent: 'center'}}>
        <Bubble side="right" size={80} p={1} pad={[22, 30]} style={{filter: `drop-shadow(0 0 ${50 * Math.max(0, glow)}px ${C.emerald})`}}>
          <div style={{textAlign: 'center'}}>
            <div style={{fontSize: 92, lineHeight: 1.25}}>決められる範囲と</div>
            <div style={{fontSize: 104, lineHeight: 1.25}}>期限を先に言う</div>
          </div>
        </Bubble>
      </div>
      <div style={{position: 'absolute', left: SAFE.left + 5, top: 1130}}>
        <Person color={WHITE} size={0.68} />
      </div>
      <div style={{position: 'absolute', left: SAFE.right - 5 - 163, top: 1130}}>
        <Person color={C.emerald} size={0.68} />
      </div>
      <div style={{position: 'absolute', left: 262 - 18 * m1, top: 1140}}>
        <Card kind="range" w={205} h={230} />
      </div>
      <div style={{position: 'absolute', left: 490 - 25 * m2, top: 1140}}>
        <Card kind="limit" w={205} h={230} turn={ease(t, 0.3, 3.5)} />
      </div>
    </Fill>
  );
};

/* ---------------- シーン2・4の共通配置: 上段=自分、下段=相手と2つの枠、最下段=交渉のレーン ---------------- */
const SLOT = {w: 285, h: 280, y: 720, x: [285, 595]};
const Pair: React.FC<{me: number; you: number}> = ({me, you}) => (
  <>
    <div style={{position: 'absolute', left: SAFE.right - 178, top: 340 + (1 - me) * 30, opacity: clamp01(me * 2)}}>
      <Person color={C.emerald} size={0.7} />
    </div>
    <div style={{position: 'absolute', left: SAFE.left + 15, top: 727 + (1 - you) * 30, opacity: clamp01(you * 2)}}>
      <Person color={WHITE} size={0.7} />
    </div>
  </>
);

const FLOW = 330; // レーンの流れる速さ px/s
/* ---------------- シーン2: 場面圧縮（「上司に確認します」だけ → 空白が並ぶ → 交渉が止まる） ---------------- */
const Scene: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sceneStart, B.sceneEnd, 0.12);
  if (v <= 0) return null;
  const say = pop(t, S.s2.start, 11);
  const stop = ease(t, Q.tomeru + 0.1, 0.5);
  // 止まるまで流れ、0.4秒で減速して停止
  const run = Math.min(t, Q.tomeru) - B.sceneStart + 0.2 * ease(t, Q.tomeru, 0.7);
  const jolt = Math.sin(clamp01((t - Q.tomeru - 0.2) / 0.4) * Math.PI * 4) * 8 * (1 - clamp01((t - Q.tomeru - 0.2) / 0.4));
  const b1 = pop(t, Q.aite - 0.05, 11);
  const b2 = pop(t, Q.aite + 0.3, 11);
  const alarm = ease(t, Q.wakaranai, 0.4);
  const wait = pop(t, Q.matsu - 0.05, 10);
  return (
    <Fill style={{opacity: v}}>
      <Pair me={pop(t, B.sceneStart, 13)} you={pop(t, B.sceneStart + 0.1, 13)} />
      <div style={{position: 'absolute', right: 1080 - SAFE.right + 200, top: 350}}>
        <Bubble side="right" size={98} p={say} pad={[26, 38]}>
          <div>上司に</div>
          <div>確認します</div>
        </Bubble>
      </div>
      {['範囲', '期限'].map((l, i) => (
        <div key={l} style={{position: 'absolute', left: SLOT.x[i], top: SLOT.y}}>
          <Blank label={l} w={SLOT.w} h={SLOT.h} p={i ? b2 : b1} t={t + i} alarm={alarm} />
        </div>
      ))}
      <div style={{position: 'absolute', inset: 0, transform: `translateX(${jolt}px)`}}>
        <Lane pos={run * FLOW} stop={stop} />
      </div>
      {/* 待つ: 止まったレーンの上で時計だけが回る */}
      <div style={{position: 'absolute', left: 690, top: LANE.y - 12, opacity: clamp01(wait * 2), transform: `scale(${0.4 + 0.6 * wait})`, filter: 'drop-shadow(0 10px 24px rgba(0,0,0,0.6))'}}>
        <Clock size={174} turn={(t - Q.matsu) * 0.8} />
      </div>
    </Fill>
  );
};

/* ---------------- シーン3: 返し（金額の棒を区切る → 決められる範囲＝自分で判断／超える分＝確認＋期限） ---------------- */
const BOX_W = (CW - 30) / 2;
const Boxes: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.boxStart, B.boxEnd, 0.12);
  if (v <= 0) return null;
  const bar = ease(t, B.boxStart + 0.05, 0.9);
  const cut = pop(t, Q.hani - 0.05, 9);
  const b1 = pop(t, Q.hani + 0.15, 12);
  const b2 = pop(t, Q.kigen - 0.05, 12);
  const clock = ease(t, Q.kigen, 2.4) + ease(t, Q.asu, 2.4);
  const r1 = pop(t, Q.handan - 0.05, 10);
  const ck = pop(t, Q.handan + 0.35, 10);
  const r2 = pop(t, Q.kakunin - 0.05, 10);
  const r3 = pop(t, Q.asu - 0.05, 10);
  const f1 = ease(t, S.s4.start - 0.05, 0.4) * (1 - ease(t, S.s5.start - 0.05, 0.4));
  const f2 = ease(t, S.s5.start - 0.05, 0.4);
  const box = (p: number, color: string, glow: number): React.CSSProperties => ({
    width: BOX_W,
    height: 740,
    background: C.navy2,
    border: `7px solid ${color}`,
    borderRadius: 32,
    padding: '34px 6px 34px',
    boxSizing: 'border-box',
    opacity: clamp01(p * 2),
    transform: `translateY(${(1 - p) * -40}px) scale(${0.85 + 0.15 * p})`,
    boxShadow: `0 0 ${56 * glow}px ${color}, 0 16px 40px rgba(0,0,0,0.4)`,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'space-between',
  });
  const show = (p: number): React.CSSProperties => ({opacity: clamp01(p * 2), transform: `scale(${0.5 + 0.5 * p})`});
  return (
    <Fill style={{opacity: v}}>
      {/* 金額の棒。○○ で区切る */}
      <div style={{position: 'absolute', left: SAFE.left, top: 285}}>
        <Chip bg={C.white} size={56}>
          金額
        </Chip>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 278, textAlign: 'center', ...show(cut)}}>
        <Maru size={72} color={C.yellow} />
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <rect x={SAFE.left} y={400} width={CW * bar} height={76} rx={22} fill={C.navy3} />
        <g opacity={clamp01(cut)}>
          <path d="M72 400 H470 V476 H72 A22 22 0 0 1 50 454 V422 A22 22 0 0 1 72 400 Z" fill={C.emerald} />
          <path d="M470 400 H868 A22 22 0 0 1 890 422 V454 A22 22 0 0 1 868 476 H470 Z" fill={C.yellow} opacity={clamp01(b2)} />
          <rect x={463} y={376 - 40 * (1 - cut)} width={14} height={124} rx={7} fill={C.white} stroke={C.navy} strokeWidth={4} />
        </g>
        <path d="M252 480 V540" stroke={C.emerald} strokeWidth={12} opacity={clamp01(b1)} />
        <path d="M688 480 V540" stroke={C.yellow} strokeWidth={12} opacity={clamp01(b2)} />
      </svg>
      <div style={{position: 'absolute', left: SAFE.left, top: 540, width: CW, display: 'flex', gap: 30}}>
        <div style={box(b1, C.emerald, f1)}>
          <Stroked size={54} color={C.white} stroke={C.navy} sw={8}>
            決められる範囲
          </Stroked>
          <div style={{position: 'relative', height: 304}}>
            <Person color={C.emerald} size={0.8} />
            <div style={{position: 'absolute', right: -46, bottom: -8, height: 126, borderRadius: '50%', background: C.navy2, boxShadow: `0 0 0 ${10 * clamp01(ck)}px ${C.navy2}`, opacity: clamp01(ck * 2)}}>
              <Check size={126} p={ck} />
            </div>
          </div>
          <div style={{height: 210, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', ...show(r1)}}>
            <Stroked size={92} color={C.emerald} stroke={C.navy} sw={16}>
              自分で
            </Stroked>
            <Stroked size={104} color={C.emerald} stroke={C.navy} sw={18}>
              判断
            </Stroked>
          </div>
        </div>
        <div style={box(b2, C.yellow, f2)}>
          <Stroked size={54} color={C.white} stroke={C.navy} sw={8}>
            超える分
          </Stroked>
          <div style={{height: 304, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18}}>
            <Clock size={205} turn={clock} />
            <div style={show(r3)}>
              <Chip bg={C.white} size={48}>
                明日の午前中
              </Chip>
            </div>
          </div>
          <div style={{height: 210, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
            <div style={show(r2)}>
              <Stroked size={92} color={C.yellow} stroke={C.navy} sw={16}>
                確認
              </Stroked>
            </div>
            <div style={show(r3)}>
              <Stroked size={104} color={C.yellow} stroke={C.navy} sw={18}>
                ＋期限
              </Stroked>
            </div>
          </div>
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- シーン4: 締め（空白が範囲と期限で埋まり、止まっていた矢印が動き直す） ---------------- */
const Go: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.goStart, B.goEnd, 0.12);
  if (v <= 0) return null;
  const say = pop(t, S.s6.start - 0.05, 11);
  const ok = pop(t, S.s6.start + 0.65, 10);
  const put = [ease(t, Q.hani2 - 0.05, 0.8), ease(t, Q.kigen2 + 0.05, 0.8)];
  const go = ease(t, Q.mochi, 0.6);
  const run = Math.max(0, t - Q.mochi) * clamp01((t - Q.mochi) / 0.5);
  const from = {x: 700, y: 400};
  return (
    <Fill style={{opacity: v}}>
      <Pair me={1} you={1} />
      <div style={{position: 'absolute', right: 1080 - SAFE.right + 200, top: 400}}>
        <Bubble side="right" size={92} p={say} pad={[30, 34]}>
          持ち帰ります
        </Bubble>
      </div>
      <div style={{position: 'absolute', left: SAFE.left - 2, top: 335}}>
        <Check size={110} p={ok} />
      </div>
      {(['range', 'limit'] as const).map((k, i) => {
        const p = put[i];
        const x = from.x + (SLOT.x[i] - from.x) * p;
        const y = from.y + (SLOT.y - from.y) * p;
        return (
          <React.Fragment key={k}>
            <div style={{position: 'absolute', left: SLOT.x[i], top: SLOT.y, opacity: 1 - clamp01((p - 0.8) * 5)}}>
              <Blank label={i ? '期限' : '範囲'} w={SLOT.w} h={SLOT.h} p={1} alarm={1} t={t + i} />
            </div>
            {p > 0.01 && (
              <div style={{position: 'absolute', left: x, top: y, transform: `scale(${0.4 + 0.6 * p})`, transformOrigin: '50% 50%', opacity: clamp01(p * 4)}}>
                <Card kind={k} w={SLOT.w} h={SLOT.h} note={i ? '明日の午前中' : <><Maru size={36} color={C.navy} />まで</>} turn={p} />
              </div>
            )}
          </React.Fragment>
        );
      })}
      <Lane pos={run * FLOW * 1.35} stop={1 - go} go={go} />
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
  const s1 = pop(t, Q.suuji - 0.05, 11);
  const st = pop(t, Q.bamen - 0.05, 10);
  return (
    <Fill style={{opacity: v}}>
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
            #2
          </Stroked>
        </div>
      </div>
      {/* 次回予告（字幕は出さない） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 780, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28}}>
        <div style={{opacity: clamp01(nx * 2), transform: `scale(${0.5 + 0.5 * nx})`}}>
          <Chip bg={C.emerald} size={58}>
            次回
          </Chip>
        </div>
        <div style={{opacity: clamp01(nt * 2), transform: `scale(${0.6 + 0.4 * nt})`}}>
          <Chip bg={C.white} size={84}>
            金額の話で
          </Chip>
        </div>
        <div style={{opacity: clamp01(s1 * 2), transform: `translateY(${(1 - s1) * 30}px)`, textAlign: 'center'}}>
          <Stroked size={108} color={C.white} stroke={C.navy} sw={18}>
            先に数字を
          </Stroked>
          <Stroked size={108} color={C.white} stroke={C.navy} sw={18} style={{marginTop: 12}}>
            <span style={{color: C.coral}}>言わない</span>方がいい
          </Stroked>
        </div>
        <div style={{opacity: clamp01(st * 2), transform: `scale(${0.6 + 0.4 * st})`}}>
          <Stroked size={150} color={C.yellow} stroke={C.navy} sw={26}>
            場面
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

export const BossCheck: React.FC = () => {
  useFonts(ALL_TEXT);
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={t} />
      <Open t={t} />
      <Scene t={t} />
      <Boxes t={t} />
      <Go t={t} />
      <EndCard t={t} />
      <Subtitles t={t} />
      <Audio src={staticFile('narration11.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル（肩書きをタイトルと同等の大きさで入れる） ---------------- */
export const BossCheckThumb: React.FC = () => {
  useFonts(ALL_TEXT);
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      <div style={{position: 'absolute', top: 262, width: '100%', textAlign: 'center'}}>
        <Credential k={1.08} />
      </div>
      {/* タイトル */}
      <div style={{position: 'absolute', top: 640, width: '100%', textAlign: 'center'}}>
        <Stroked size={150} color={C.white} stroke="#000" sw={30} style={{textAlign: 'left', marginLeft: 60}}>
          『上司に
        </Stroked>
        <Stroked size={150} color={C.white} stroke="#000" sw={30} style={{display: 'inline-block', marginLeft: 70}}>
          確認します』
        </Stroked>
        <Stroked size={120} color={C.white} stroke="#000" sw={24} style={{marginTop: 24}}>
          が交渉を
        </Stroked>
        <div style={{transform: 'rotate(-3deg)', marginTop: 18}}>
          <Stroked size={186} color={C.yellow} stroke="#000" sw={36} style={{display: 'inline-block'}}>
            <span style={{color: C.coral}}>止める</span>理由
          </Stroked>
        </div>
      </div>
      {/* 相手側に残る空白 */}
      <div style={{position: 'absolute', left: 0, width: '100%', top: 1400, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 36}}>
        <Person color={WHITE} size={0.68} />
        <Blank label="範囲" w={270} h={258} p={1} />
        <Blank label="期限" w={270} h={258} p={1} />
      </div>
    </AbsoluteFill>
  );
};
