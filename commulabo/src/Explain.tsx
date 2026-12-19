// コミュラボ Shorts 5本目「説明が長い人の返し」（改訂: 答え先出し構成）
// 実写・外部画像・AI人物なし。人型ピクト・吹き出し・箱の並び・括弧はすべてコード描画。
// タイムライン（文・字幕・キューの時刻）は voice/synth.py が書き出す timeline5.json から読む。
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline5.json';
import {useFonts} from './fonts';
import {Background, Chip, Fill, Stroked, clamp01, ease, pop, sceneVis} from './parts';
import {C, CW, CX, FONT, FPS, SAFE} from './theme';

type TL = {
  sentences: {id: string; start: number; end: number}[];
  subs: {text: string; hide: boolean; start: number; end: number}[];
  cues: Record<string, number>;
  audio_duration: number;
};
const T = timeline as TL;
const S = Object.fromEntries(T.sentences.map((s) => [s.id, s]));
const Q = T.cues;

// 尺は音声実尺から決める: 次回予告の後に約1秒残す（40〜48秒に収める）
export const EXPLAIN_FRAMES = Math.max(40 * FPS, Math.min(48 * FPS, Math.ceil((T.audio_duration + 1.0) * FPS)));
const END = EXPLAIN_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
// 構成: 答え先出し(s1-s3) → 場面と理由(s4-s7) → 並び替え(s8-s9) → まとめ・CTA(s10-s11) → シリーズ表記・次回予告(s12-s13)
const B = {
  openEnd: S.s4.start - 0.1,
  flowStart: S.s4.start - 0.35,
  flowEnd: S.s10.start - 0.1,
  sumStart: S.s10.start - 0.35,
  sumEnd: S.s12.start - 0.1,
  endStart: S.s12.start - 0.35,
  cta: S.s11.start - 0.1,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  '上司で、結論は？経緯結論理由12先説明は結論を先に置く登録すると次の返しも見逃さない迷う瞬間の返し#5次回断る前に言う一言説明が長い人の返し結論はAです。理由は2つあります？';

/* ---------------- 部品 ---------------- */

/** 人型ピクト（頭＋胴の図形のみ。顔・身体の描写はしない） */
const Person: React.FC<{color: string; size?: number; tilt?: number; squash?: number; style?: React.CSSProperties}> = ({color, size = 1, tilt = 0, squash = 0, style}) => (
  <svg
    width={240 * size}
    height={380 * size}
    viewBox="0 0 240 380"
    style={{overflow: 'visible', transform: `rotate(${tilt}deg) scale(${1 + 0.06 * squash}, ${1 - 0.1 * squash})`, transformOrigin: '50% 100%', ...style}}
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
  style?: React.CSSProperties;
  pad?: [number, number];
  border?: string;
}> = ({side, size, p, children, color, style, pad, border}) => {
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
          background: bg,
          color: C.navy,
          fontSize: size,
          fontWeight: 900,
          padding: `${py}px ${px}px`,
          borderRadius: size * 0.55,
          [side === 'right' ? 'borderBottomRightRadius' : 'borderBottomLeftRadius']: size * 0.12,
          whiteSpace: 'nowrap',
          lineHeight: 1.22,
          letterSpacing: '-0.02em',
          boxShadow: border ? `0 0 0 ${size * 0.08}px ${border}, 0 16px 40px rgba(0,0,0,0.4)` : '0 16px 40px rgba(0,0,0,0.4)',
        }}
      >
        {children}
      </div>
      <svg
        width={size * 0.6}
        height={size * 0.5}
        viewBox="0 0 30 25"
        style={{position: 'absolute', bottom: 0, ...(side === 'right' ? {right: -size * 0.28} : {left: -size * 0.28})}}
      >
        <path d={side === 'right' ? 'M0 0 V25 H30 C18 22 8 14 0 0 Z' : 'M30 0 V25 H0 C12 22 22 14 30 0 Z'} fill={bg} />
      </svg>
    </div>
  );
};

const Check: React.FC<{size: number; p?: number}> = ({size, p = 1}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{opacity: clamp01(p * 2), transform: `scale(${0.4 + 0.6 * clamp01(p)})`}}>
    <circle cx={32} cy={32} r={30} fill={C.emerald} />
    <path d="M18 33 L28 43 L47 22" fill="none" stroke={C.navy} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Bell: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink: 0}}>
    <path d="M32 8 C20 8 16 18 16 28 V40 L10 48 H54 L48 40 V28 C48 18 44 8 32 8 Z" fill={C.yellow} />
    <circle cx={32} cy={54} r={6} fill={C.yellow} />
  </svg>
);

/** 「？」の丸バッジ */
const QMark: React.FC<{size: number; p: number; bg?: string; color?: string}> = ({size, p, bg = C.yellow, color = C.navy}) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      background: bg,
      color,
      fontSize: size * 0.72,
      fontWeight: 900,
      lineHeight: `${size}px`,
      textAlign: 'center',
      opacity: clamp01(p * 2),
      transform: `scale(${0.4 + 0.6 * p})`,
      boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
    }}
  >
    ？
  </div>
);

/** 長い吹き出しの本文の線（行ごとに長さを変える） */
const ROW_W = [0.94, 0.78, 0.88, 0.62, 0.9, 0.72, 0.84, 0.56, 0.92, 0.68];

/* ---------------- 箱（話す順の1ブロック） ---------------- */
type BoxKind = 'keii' | 'ketsu' | 'riyu';
const BOX = {w: 180, h: 200, gap: 40, top: 760};
const slotX = (i: number) => SAFE.left + i * (BOX.w + BOX.gap);

const Box: React.FC<{
  kind: BoxKind;
  x: number;
  y: number;
  p: number;
  scale?: number;
  hidden?: number; // 0→1 で中身が見えなくなる（聞き手から見た結論）
  glow?: number;
  dim?: number;
  num?: number;
  border?: string;
}> = ({kind, x, y, p, scale = 1, hidden = 0, glow = 0, dim = 0, num, border}) => {
  const bg = kind === 'ketsu' ? C.yellow : kind === 'riyu' ? C.emerald : C.navy2;
  const fg = kind === 'keii' ? C.white : C.navy;
  const label = kind === 'ketsu' ? '結論' : kind === 'riyu' ? '理由' : '経緯';
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: BOX.w,
        height: BOX.h,
        opacity: clamp01(p * 2) * (1 - 0.55 * dim),
        transform: `scale(${(0.5 + 0.5 * p) * scale})`,
        transformOrigin: '50% 50%',
      }}
    >
      {/* 中身 */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 30,
          background: bg,
          border: kind === 'keii' ? `6px solid ${border ?? 'rgba(255,255,255,0.35)'}` : border ? `6px solid ${border}` : 'none',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          opacity: 1 - hidden,
          boxShadow: glow > 0 ? `0 0 ${60 * glow}px rgba(255,230,0,${0.75 * glow}), 0 14px 34px rgba(0,0,0,0.4)` : '0 14px 34px rgba(0,0,0,0.4)',
        }}
      >
        <div style={{fontSize: 58, fontWeight: 900, color: fg, lineHeight: 1}}>{label}</div>
        <div style={{display: 'flex', flexDirection: 'column', gap: 10, width: 110}}>
          {[1, 0.7].map((r, k) => (
            <div key={k} style={{height: 12, borderRadius: 6, width: `${r * 100}%`, background: kind === 'keii' ? 'rgba(255,255,255,0.3)' : 'rgba(11,19,43,0.3)'}} />
          ))}
        </div>
        {num !== undefined && (
          <div style={{position: 'absolute', left: -14, top: -18, width: 64, height: 64, borderRadius: 32, background: C.navy, border: `5px solid ${C.emerald}`, boxSizing: 'border-box', color: C.white, fontSize: 38, fontWeight: 900, lineHeight: '54px', textAlign: 'center'}}>
            {num}
          </div>
        )}
      </div>
      {/* 見えない結論（点線の枠＋？） */}
      {hidden > 0 && (
        <div style={{position: 'absolute', inset: 0, borderRadius: 30, border: '6px dashed rgba(255,230,0,0.8)', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: hidden}}>
          <div style={{fontSize: 96, fontWeight: 900, color: C.yellow}}>？</div>
        </div>
      )}
    </div>
  );
};

/** 自分の返しの吹き出し（冒頭で提示、並び替えの場面で再提示） */
const ReplyBubble: React.FC<{p: number; hlA: number; hlB: number}> = ({p, hlA, hlB}) => (
  <div style={{position: 'absolute', right: 1080 - SAFE.right + 24, top: 300}}>
    <Bubble side="right" size={66} p={p} pad={[36, 46]}>
      <div>
        <span style={{background: `rgba(255,230,0,${hlA})`, borderRadius: 10, padding: '0 6px', margin: '0 -6px'}}>結論はAです</span>。
      </div>
      <div>
        理由は<span style={{boxShadow: `inset 0 -26px 0 rgba(255,255,255,${0.75 * hlB})`, borderRadius: 6}}>2つ</span>あります
      </div>
    </Bubble>
  </div>
);

/** 理由は数で: 括弧＋「2」 */
const Count2: React.FC<{p: number}> = ({p}) => (
  <>
    <div style={{position: 'absolute', left: slotX(1), width: BOX.w * 2 + BOX.gap, top: BOX.top + BOX.h + 26, opacity: clamp01(p * 2), transform: `scaleX(${0.4 + 0.6 * p})`}}>
      <svg width={BOX.w * 2 + BOX.gap} height={50} viewBox={`0 0 ${BOX.w * 2 + BOX.gap} 50`}>
        <path d={`M8 4 V20 H${BOX.w * 2 + BOX.gap - 8} V4 M${(BOX.w * 2 + BOX.gap) / 2} 20 V46`} fill="none" stroke={C.emerald} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
    <div style={{position: 'absolute', left: slotX(1) + BOX.w + BOX.gap / 2 - 43, top: BOX.top + BOX.h + 76, width: 86, height: 86, borderRadius: 43, background: C.emerald, color: C.navy, fontSize: 60, fontWeight: 900, lineHeight: '86px', textAlign: 'center', opacity: clamp01(p * 2), transform: `scale(${0.4 + 0.6 * p})`}}>
      2
    </div>
  </>
);

const SakiChip: React.FC<{p: number}> = ({p}) => (
  <div style={{position: 'absolute', left: slotX(0) + BOX.w / 2 - 60, top: BOX.top - 100, opacity: clamp01(p * 2), transform: `scale(${0.5 + 0.5 * p})`}}>
    <Chip bg={C.yellow} size={56} style={{width: 120, textAlign: 'center', padding: '10px 0', boxSizing: 'border-box'}}>
      先
    </Chip>
  </div>
);

/* ---------------- シーン1: 答えを先に出す（0フレーム目から返しの一言を表示） ---------------- */
const Open: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, -1, B.openEnd, 0.2);
  if (v <= 0) return null;
  const hlA = Math.max(0.35, ease(t, 0.15, 0.4));
  const hlB = ease(t, Q.futatsu, 0.3);
  const r1 = pop(t, Q.futatsu - 0.15, 12);
  const r2 = pop(t, Q.futatsu + 0.15, 12);
  const cnt = pop(t, Q.futatsu + 0.4, 10);
  const saki = pop(t, S.s3.start, 11);
  const arrow = ease(t, Q.junban - 0.1, 0.6);
  const keii = pop(t, Q.junban + 0.2, 12);
  const ok = pop(t, Q.mijikaku + 0.3, 11);
  const ax1 = slotX(2) + BOX.w;
  return (
    <Fill style={{opacity: v}}>
      <ReplyBubble p={1} hlA={hlA} hlB={hlB} />
      <Box kind="ketsu" x={slotX(0)} y={BOX.top} p={1} glow={saki} />
      <Box kind="riyu" x={slotX(1)} y={BOX.top} p={r1} num={1} />
      <Box kind="riyu" x={slotX(2)} y={BOX.top} p={r2} num={2} />
      <Count2 p={cnt} />
      <SakiChip p={saki} />
      {/* この順番: 短い矢印＋経緯は後ろに小さく */}
      <div style={{position: 'absolute', left: slotX(3) + 20, top: BOX.top + 50}}>
        <Box kind="keii" x={0} y={0} p={keii} scale={0.55} dim={0.5} />
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: clamp01(arrow * 3)}}>
        <path d={`M${SAFE.left + 10} 1160 H${SAFE.left + 10 + (ax1 - SAFE.left - 10) * arrow}`} stroke={C.emerald} strokeWidth={12} strokeLinecap="round" />
        {arrow > 0.95 && <path d={`M${ax1 - 28} 1138 L${ax1} 1160 L${ax1 - 28} 1182`} fill="none" stroke={C.emerald} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
      <div style={{position: 'absolute', left: ax1 + 30, top: 1118}}>
        <Check size={84} p={ok} />
      </div>
    </Fill>
  );
};

/* ---------------- シーン2〜3: 経緯→結論の並び（聞き手が迷う・割り込まれる）→ 結論→理由へ並び替え ---------------- */
const Flow: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.flowStart, B.flowEnd, 0.25);
  if (v <= 0) return null;
  // --- s4: 経緯×3 → 結論（最後）
  const kp = [0, 1, 2].map((i) => pop(t, Q.keii - 0.35 + i * 0.28, 13));
  const kp3 = pop(t, Q.saigo - 0.05, 10);
  const arrow = ease(t, S.s4.start - 0.1, Q.saigo - S.s4.start + 0.3);
  // --- s5: 聞き手から結論が見えない、経緯のどこが大事か分からない
  const lp = pop(t, S.s5.start - 0.15, 13);
  const hide = ease(t, Q.shiranai - 0.15, 0.3) * (1 - ease(t, S.s8.start - 0.3, 0.3));
  const qs = [0, 1, 2].map((i) => pop(t, Q.doko - 0.05 + i * 0.18, 11));
  const confuse = ease(t, Q.handan, 0.3);
  // --- s6〜s7: 長く感じて、途中で聞かれる
  const long = ease(t, Q.nagaku - 0.1, 0.5) * (1 - ease(t, Q.kikare, 0.25));
  const boss = ease(t, Q.kikare - 0.2, 0.3);
  const ip = pop(t, Q.kikare + 0.25, 10);
  const offB = 1 - ease(t, S.s8.start - 0.35, 0.3); // s5〜s7 の要素を消す
  // --- s8: 並び替え（結論を先に、理由を数で）
  const re = interpolate(t, [S.s8.start - 0.1, S.s8.start + 0.6], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2)});
  const bub = pop(t, S.s8.start - 0.1, 13);
  const saki = pop(t, S.s8.start + 0.6, 11);
  const r1 = pop(t, Q.kazu - 0.15, 12);
  const r2 = pop(t, Q.kazu + 0.15, 12);
  const kazu = pop(t, Q.kazu + 0.45, 10);
  const ok = pop(t, S.s8.end + 0.05, 11);
  // --- s9: 経緯は後ろに小さく、聞かれたら話す
  const small = ease(t, S.s9.start - 0.15, 0.5);
  const ask = pop(t, Q.hanaseba - 0.15, 11);
  const talk = ease(t, Q.hanaseba + 0.35, 0.3);

  const kx = interpolate(re, [0, 1], [slotX(3), slotX(0)]);
  const ky = BOX.top - 150 * Math.sin(Math.PI * re);
  const pileX = slotX(3) + 40 * small;
  const pileY = BOX.top + 60 * small;
  const keiiPos = (i: number) => ({
    x: interpolate(re, [0, 1], [slotX(i), pileX + (i - 1) * 14]),
    y: interpolate(re, [0, 1], [BOX.top, pileY + (i - 1) * -14]),
  });
  const pileScale = 1 - 0.12 * re - 0.33 * small;
  const LX = SAFE.left + 60; // 聞き手（上司）ピクトの左端
  const LY = 1165;
  const lineCol = long > 0.05 ? C.coral : 'rgba(255,255,255,0.5)';
  return (
    <Fill style={{opacity: v}}>
      {/* 返しの一言（再提示。字幕は出さない） */}
      <ReplyBubble p={bub} hlA={saki} hlB={kazu} />
      {/* 話す順の矢印 */}
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: (1 - 0.6 * small) * clamp01(arrow * 3)}}>
        <path d={`M${SAFE.left + 10} 1020 H${SAFE.left + 10 + (CW - 20) * arrow}`} stroke={lineCol} strokeWidth={8 + 6 * long} strokeLinecap="round" />
        {arrow > 0.95 && <path d={`M${SAFE.right - 36} 1000 L${SAFE.right - 10} 1020 L${SAFE.right - 36} 1040`} fill="none" stroke={lineCol} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
      {/* 経緯の箱 */}
      {[0, 1, 2].map((i) => {
        const pos = keiiPos(i);
        return <Box key={i} kind="keii" x={pos.x} y={pos.y} p={kp[i]} scale={pileScale} dim={0.5 * small * (1 - talk)} border={talk > 0.5 ? C.emerald : undefined} />;
      })}
      {/* 経緯の上の「？」（どこが大事か分からない） */}
      {[0, 1, 2].map((i) => (
        <div key={i} style={{position: 'absolute', left: slotX(i) + BOX.w / 2 - 38, top: BOX.top - 96, opacity: offB}}>
          <QMark size={76} p={qs[i]} />
        </div>
      ))}
      <Box kind="riyu" x={slotX(1)} y={BOX.top} p={r1} num={1} />
      <Box kind="riyu" x={slotX(2)} y={BOX.top} p={r2} num={2} />
      <Box kind="ketsu" x={kx} y={ky} p={kp3} hidden={hide} glow={saki * (1 - small * 0.6)} />
      <SakiChip p={saki} />
      <Count2 p={kazu} />
      {/* 「長い」: 矢印に沿った括弧（文字なし） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1046, opacity: long * offB}}>
        <svg width={CW} height={40} viewBox={`0 0 ${CW} 40`}>
          <path d={`M10 4 V30 H${CW - 10} V4`} fill="none" stroke={C.coral} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      {/* 聞き手（上司） */}
      <div style={{position: 'absolute', left: LX, top: LY + (1 - lp) * 60, opacity: clamp01(lp * 2)}}>
        <Person color="rgba(255,255,255,0.92)" size={0.72} tilt={-7 * confuse * offB} squash={0.6 * long * offB} />
        <div style={{position: 'absolute', left: 0, width: 173, top: 290, display: 'flex', justifyContent: 'center', opacity: boss * offB}}>
          <Chip bg={C.navy3} color={C.white} size={30}>
            上司
          </Chip>
        </div>
        <div style={{position: 'absolute', left: 150, top: -40, opacity: offB * (1 - boss)}}>
          <QMark size={80} p={pop(t, Q.handan, 10)} bg={C.coral} color={C.white} />
        </div>
        <div style={{position: 'absolute', left: 150, top: -40}}>
          <Check size={84} p={ok * (1 - ask)} />
        </div>
        <div style={{position: 'absolute', left: 180, top: -70}}>
          <Bubble side="left" size={58} p={ask}>
            ？
          </Bubble>
        </div>
      </div>
      {/* 割り込み「で、結論は？」（字幕は出さない） */}
      <div style={{position: 'absolute', left: LX + 200, top: LY - 95, opacity: offB}}>
        <Bubble side="left" size={76} p={ip} border={C.coral}>
          で、結論は？
        </Bubble>
      </div>
      {/* 聞かれた → 経緯を話す線 */}
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: talk}}>
        <path d={`M${LX + 290} ${LY - 80} Q ${pileX + 110} ${LY - 60} ${pileX + 100} ${pileY + BOX.h * 0.9}`} fill="none" stroke={C.emerald} strokeWidth={8} strokeDasharray="4 18" strokeLinecap="round" />
      </svg>
    </Fill>
  );
};

/* ---------------- シーン4: まとめ ---------------- */
const Mini: React.FC<{kind: BoxKind; w: number; p: number; dashed?: boolean}> = ({kind, w, p, dashed}) => {
  const bg = kind === 'ketsu' ? C.yellow : kind === 'riyu' ? C.emerald : C.navy2;
  return (
    <div
      style={{
        width: w,
        height: 96,
        borderRadius: 20,
        background: dashed ? 'transparent' : bg,
        border: kind === 'keii' ? `5px ${dashed ? 'dashed' : 'solid'} rgba(255,255,255,0.4)` : 'none',
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: w > 120 ? 44 : 30,
        fontWeight: 900,
        color: kind === 'keii' ? 'rgba(255,255,255,0.8)' : C.navy,
        opacity: clamp01(p * 2),
        transform: `scale(${0.5 + 0.5 * p})`,
        flexShrink: 0,
      }}
    >
      {kind === 'ketsu' ? '結論' : kind === 'riyu' ? '理由' : '経緯'}
    </div>
  );
};

const Summary: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sumStart, B.sumEnd, 0.3);
  if (v <= 0) return null;
  const m0 = pop(t, S.s10.start - 0.1, 12);
  const m1 = pop(t, Q.m_ketsu + 0.05, 12);
  const m2 = pop(t, Q.m_saki + 0.05, 10);
  const rowA = ease(t, Q.m_saki, 0.4);
  const rowB = (k: number) => pop(t, Q.m_mijikaku + k * 0.15, 12);
  const barB = ease(t, Q.m_mijikaku + 0.3, 0.5);
  const x0 = SAFE.left + 60;
  const WA = 4 * 150 + 3 * 16;
  return (
    <Fill style={{opacity: v}}>
      {/* まとめの一文（字幕は出さない） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 290, textAlign: 'center'}}>
        <div style={{opacity: clamp01(m0 * 2), transform: `translateY(${(1 - m0) * 30}px)`}}>
          <Stroked size={76} color={C.white} stroke={C.navy} sw={14} style={{display: 'inline-block'}}>
            説明は
          </Stroked>
        </div>
        <div style={{marginTop: 22, opacity: clamp01(m1 * 2), transform: `translateY(${(1 - m1) * 40}px)`}}>
          <Stroked size={110} color={C.white} stroke={C.navy} sw={20} style={{display: 'inline-block'}}>
            結論を
          </Stroked>
        </div>
        <div style={{marginTop: 10, opacity: clamp01(m2 * 2), transform: `scale(${0.6 + 0.4 * m2})`}}>
          <Stroked size={150} color={C.yellow} stroke={C.navy} sw={28} style={{display: 'inline-block', filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            先に置く
          </Stroked>
        </div>
      </div>
      {/* 図: 経緯から（長い） vs 結論から（短い） */}
      <div style={{position: 'absolute', left: x0, top: 820, opacity: rowA * (1 - 0.45 * barB), display: 'flex', gap: 16}}>
        <Mini kind="keii" w={150} p={1} />
        <Mini kind="keii" w={150} p={1} />
        <Mini kind="keii" w={150} p={1} />
        <Mini kind="ketsu" w={150} p={1} />
      </div>
      <div style={{position: 'absolute', left: x0, top: 930, width: WA * rowA, height: 14, borderRadius: 7, background: C.coral, opacity: 1 - 0.45 * barB}} />
      <div style={{position: 'absolute', left: x0, top: 990, display: 'flex', gap: 16, alignItems: 'center'}}>
        <Mini kind="ketsu" w={150} p={rowB(0)} />
        <Mini kind="riyu" w={150} p={rowB(1)} />
        <Mini kind="riyu" w={150} p={rowB(2)} />
        <div style={{marginLeft: 16, transform: 'scale(0.75)', transformOrigin: '0% 50%'}}>
          <Mini kind="keii" w={110} p={rowB(3)} dashed />
        </div>
      </div>
      <div style={{position: 'absolute', left: x0, top: 1100, width: (3 * 150 + 2 * 16) * barB, height: 14, borderRadius: 7, background: C.emerald}} />
      <div style={{position: 'absolute', left: x0 + 3 * 150 + 2 * 16 + 24, top: 1086, opacity: barB}}>
        <Check size={44} p={barB} />
      </div>
    </Fill>
  );
};

/* ---------------- CTA（利益で書く。s11 から最後まで表示） ---------------- */
const Cta: React.FC<{t: number}> = ({t}) => {
  const cta = pop(t, B.cta, 12);
  if (t < B.cta - 0.05) return null;
  const tap = t > B.cta + 1.0 ? Math.max(0, Math.sin((t - B.cta - 1.0) * 5)) * (t < S.s12.start ? 1 : 0) : 0;
  return (
    <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1230, display: 'flex', justifyContent: 'center', opacity: clamp01(cta * 2), transform: `scale(${(0.6 + 0.4 * cta) * (1 - 0.05 * tap)})`}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 26, background: C.coral, borderRadius: 60, padding: '22px 50px', boxShadow: '0 16px 44px rgba(255,90,95,0.45)'}}>
        <Bell size={84} />
        <div style={{color: C.white, fontWeight: 900, lineHeight: 1.15, whiteSpace: 'nowrap'}}>
          <div style={{fontSize: 40}}>登録すると</div>
          <div style={{fontSize: 60}}>次の返しも見逃さない</div>
        </div>
      </div>
    </div>
  );
};

/* ---------------- シーン5: シリーズ表記＋次回予告（末尾） ---------------- */
const EndCard: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.endStart, END + 1, 0.3);
  if (v <= 0) return null;
  const sr = pop(t, S.s12.start - 0.1, 12);
  const no = pop(t, S.s12.start + 0.9, 9);
  const nx = pop(t, S.s13.start - 0.1, 12);
  const nt = pop(t, Q.kotowaru - 0.05, 11);
  return (
    <Fill style={{opacity: v}}>
      {/* シリーズ表記（字幕は出さない） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 30}}>
        <div style={{opacity: clamp01(sr * 2), transform: `translateY(${(1 - sr) * 30}px)`}}>
          <Stroked size={82} color={C.white} stroke={C.navy} sw={14}>
            迷う瞬間の返し
          </Stroked>
        </div>
        <div style={{opacity: clamp01(no * 2), transform: `scale(${0.5 + 0.5 * no})`}}>
          <Chip bg={C.yellow} size={88}>
            #5
          </Chip>
        </div>
      </div>
      {/* 次回予告（字幕は出さない） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 560, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34}}>
        <div style={{opacity: clamp01(nx * 2), transform: `scale(${0.5 + 0.5 * nx})`}}>
          <Chip bg={C.emerald} size={58}>
            次回
          </Chip>
        </div>
        <div style={{opacity: clamp01(nt * 2), transform: `translateY(${(1 - nt) * 40}px)`}}>
          <Stroked size={104} color={C.white} stroke={C.navy} sw={20}>
            断る前に言う
          </Stroked>
        </div>
        <div style={{opacity: clamp01(nt * 2), transform: `scale(${0.6 + 0.4 * nt})`}}>
          <Stroked size={150} color={C.yellow} stroke={C.navy} sw={28} style={{filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            一言
          </Stroked>
        </div>
        {/* 次回のモチーフ: 白い吹き出し（中身は伏せる） */}
        <div style={{opacity: clamp01(nt * 2), marginTop: -10}}>
          <Bubble side="left" size={50} p={nt} pad={[24, 40]}>
            <div style={{display: 'flex', gap: 18, padding: '8px 0'}}>
              {[0, 1, 2].map((k) => (
                <div key={k} style={{width: 22, height: 22, borderRadius: 11, background: C.navy3}} />
              ))}
            </div>
          </Bubble>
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

export const Explain: React.FC = () => {
  useFonts(ALL_TEXT);
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={t} />
      <Open t={t} />
      <Flow t={t} />
      <Summary t={t} />
      <EndCard t={t} />
      <Cta t={t} />
      <Subtitles t={t} />
      <Audio src={staticFile('narration5.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル ---------------- */
export const ExplainThumb: React.FC = () => {
  useFonts('説明が長い人の返しで、結論は？結論はAです。');
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      {/* 吹き出しモチーフ: 長く伸びた説明 ＋「で、結論は？」の割り込み */}
      <div style={{position: 'absolute', left: 90, top: 300, width: 640, height: 250, borderRadius: 44, borderBottomLeftRadius: 10, background: C.emerald, padding: '34px 40px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 22, opacity: 0.9, transform: 'rotate(-3deg)', boxShadow: '0 16px 40px rgba(0,0,0,0.4)'}}>
        {ROW_W.slice(0, 5).map((r, k) => (
          <div key={k} style={{height: 18, borderRadius: 9, background: 'rgba(11,19,43,0.38)', width: `${r * 100}%`, flexShrink: 0}} />
        ))}
      </div>
      <div style={{position: 'absolute', right: 160, top: 400, transform: 'rotate(4deg)'}}>
        <Bubble side="left" size={92} p={1} border={C.coral}>
          で、結論は？
        </Bubble>
      </div>
      <div style={{position: 'absolute', right: 150, top: 1380, transform: 'rotate(-2deg)', display: 'flex', alignItems: 'center', gap: 24}}>
        <Check size={100} />
        <Bubble side="right" size={80} p={1}>
          結論はAです。
        </Bubble>
      </div>
      {/* タイトル */}
      <div style={{position: 'absolute', top: 690, width: '100%', textAlign: 'center'}}>
        <Stroked size={180} color={C.white} stroke="#000" sw={32} style={{display: 'inline-block'}}>
          説明が
        </Stroked>
        <div style={{transform: 'rotate(-4deg)', marginTop: 10}}>
          <Stroked size={176} color={C.yellow} stroke="#000" sw={36} style={{display: 'inline-block'}}>
            長い人の
          </Stroked>
        </div>
        <div style={{marginTop: 10}}>
          <Stroked size={200} color={C.white} stroke="#000" sw={36} style={{display: 'inline-block'}}>
            返し
          </Stroked>
        </div>
      </div>
    </AbsoluteFill>
  );
};
