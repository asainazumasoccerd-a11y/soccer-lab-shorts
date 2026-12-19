// コミュラボ Shorts 5本目「説明が長い人の返し」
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

// 尺は音声実尺から決める: ナレーション終了後にCTAを約4.3秒以上残す（40〜48秒に収める）
export const EXPLAIN_FRAMES = Math.max(40 * FPS, Math.min(48 * FPS, Math.ceil((T.audio_duration + 4.3) * FPS)));
const END = EXPLAIN_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  hookEnd: S.s3.start - 0.05,
  flowStart: S.s3.start - 0.3,
  flowEnd: S.s10.start - 0.1,
  sumStart: S.s10.start - 0.35,
  cta: S.s10.end + 0.3,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  '上司で、結論は？経緯結論理由12先説明は結論を先に置く短チャンネル登録説明が長い人の返し結論はAです。理由は2つあります？';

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

/* ---------------- シーン1: 説明の吹き出しが長く伸びる → 「で、結論は？」の割り込み ---------------- */
const Hook: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, -1, B.hookEnd, 0.2);
  if (v <= 0) return null;
  const cut = Q.kikare + 0.2; // 割り込みの瞬間（「聞かれます」の手前）
  // 吹き出しが伸びる（1フレーム目から2行見せる）
  const g = interpolate(t, [0, cut], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => 1 - Math.pow(1 - x, 1.4)});
  const bw = 430 + 390 * g;
  const bh = 190 + 270 * g;
  const rows = Math.max(2, Math.floor((bh - 70) / 42));
  const hit = ease(t, cut, 0.2);
  const shake = t > cut ? Math.sin((t - cut) * 60) * 14 * Math.max(0, 1 - (t - cut) / 0.4) : 0;
  const ip = pop(t, cut, 10);
  const boss = Math.max(0.6, pop(t, 0, 13));
  const right = 1080 - SAFE.right;
  return (
    <Fill style={{opacity: v}}>
      {/* 上司 */}
      <div style={{position: 'absolute', left: 80, top: 300, opacity: clamp01(boss * 2), transform: `scale(${0.8 + 0.2 * boss})`, transformOrigin: '50% 100%'}}>
        <Person color="rgba(255,255,255,0.92)" size={0.72} squash={0.4 * hit} />
        <div style={{position: 'absolute', left: 0, width: 173, top: 290, display: 'flex', justifyContent: 'center'}}>
          <Chip bg={C.navy3} color={C.white} size={34}>
            上司
          </Chip>
        </div>
      </div>
      {/* 割り込みの吹き出し（字幕は出さない） */}
      <div style={{position: 'absolute', left: 300, top: 330}}>
        <Bubble side="left" size={80} p={ip} border={C.coral}>
          で、結論は？
        </Bubble>
      </div>
      {/* 自分 */}
      <div style={{position: 'absolute', left: SAFE.right - 175, top: 1170}}>
        <Person color={C.emerald} size={0.72} />
      </div>
      {/* 長く伸びる説明の吹き出し */}
      <div
        style={{
          position: 'absolute',
          right: right + 10,
          top: 1130 - bh,
          width: bw,
          height: bh,
          transform: `translateX(${shake}px)`,
          opacity: 1 - 0.5 * hit,
        }}
      >
        <div style={{position: 'absolute', inset: 0, borderRadius: 50, borderBottomRightRadius: 10, background: C.emerald, boxShadow: '0 16px 40px rgba(0,0,0,0.4)', overflow: 'hidden', padding: '40px 46px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 24}}>
          {Array.from({length: rows}).map((_, k) => {
            // 最後の行は伸びている途中
            const last = k === rows - 1 && hit < 1;
            const grow = last ? clamp01(((bh - 70) / 42) % 1 + 0.2) : 1;
            return <div key={k} style={{height: 18, borderRadius: 9, flexShrink: 0, background: 'rgba(11,19,43,0.38)', width: `${ROW_W[k % ROW_W.length] * 100 * grow}%`}} />;
          })}
        </div>
        <svg width={36} height={30} viewBox="0 0 30 25" style={{position: 'absolute', bottom: 0, right: -17}}>
          <path d="M0 0 V25 H30 C18 22 8 14 0 0 Z" fill={C.emerald} />
        </svg>
        {/* 止められた印 */}
        <div style={{position: 'absolute', left: -30, top: -30, opacity: hit}}>
          <svg width={90} height={90} viewBox="0 0 64 64">
            <circle cx={32} cy={32} r={30} fill={C.coral} />
            <rect x={18} y={28} width={28} height={8} rx={4} fill={C.white} />
          </svg>
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- シーン2〜4: 箱の並び（経緯→結論 / 結論→理由 / 経緯は後ろに小さく） ---------------- */
const Flow: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.flowStart, B.flowEnd, 0.25);
  if (v <= 0) return null;
  // --- s3: 経緯×3 → 結論（最後）
  const kp = [0, 1, 2].map((i) => pop(t, Q.keii - 0.35 + i * 0.28, 13));
  const kp3 = pop(t, Q.saigo - 0.05, 10);
  const arrow = ease(t, S.s3.start - 0.1, Q.saigo - S.s3.start + 0.3);
  // --- s4: 聞き手から結論が見えない、経緯のどこが大事か分からない
  const lp = pop(t, S.s4.start - 0.15, 13);
  const hide = ease(t, Q.shiranai - 0.15, 0.3) * (1 - ease(t, S.s6.start - 0.2, 0.3));
  const qs = [0, 1, 2].map((i) => pop(t, Q.doko - 0.05 + i * 0.18, 11));
  const confuse = ease(t, Q.handan, 0.3);
  // --- s5: 長く感じる
  const long = ease(t, Q.nagaku - 0.1, 0.5);
  const offB = 1 - ease(t, S.s6.start - 0.35, 0.3); // s4〜s5 の要素を消す
  // --- s6〜s7: 並び替え
  const ph = ease(t, Q.kou - 0.1, 0.3);
  const bub = pop(t, S.s7.start - 0.1, 13);
  const l1 = ease(t, S.s7.start - 0.05, 0.25);
  const l2 = ease(t, Q.riyu - 0.05, 0.25);
  const re = interpolate(t, [S.s7.start - 0.05, S.s7.start + 0.7], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2)});
  const r1 = pop(t, Q.futatsu - 0.05, 12);
  const r2 = pop(t, Q.futatsu + 0.25, 12);
  const ok = pop(t, S.s7.end + 0.05, 11);
  // --- s8: 結論が先、理由は数で
  const saki = pop(t, Q.saki - 0.1, 11);
  const kazu = pop(t, Q.kazu - 0.05, 10);
  // --- s9: 経緯は後ろに小さく、聞かれたら話す
  const small = ease(t, S.s9.start - 0.15, 0.5);
  const ask = pop(t, Q.hanaseba - 0.15, 11);
  const talk = ease(t, Q.hanaseba + 0.35, 0.3);

  // 結論の箱: slot3 → slot0（弧を描いて手前へ）
  const kx = interpolate(re, [0, 1], [slotX(3), slotX(0)]);
  const ky = BOX.top - 150 * Math.sin(Math.PI * re);
  // 経緯の箱: 並び → slot3 に重ねる → 後ろに小さく
  const pileX = slotX(3) + 40 * small;
  const pileY = BOX.top + 60 * small;
  const keiiPos = (i: number) => ({
    x: interpolate(re, [0, 1], [slotX(i), pileX + (i - 1) * 14]),
    y: interpolate(re, [0, 1], [BOX.top, pileY + (i - 1) * -14]),
  });
  const pileScale = 1 - 0.12 * re - 0.33 * small;
  const LX = CX - 86; // 聞き手ピクトの左端
  const LY = 1165;
  return (
    <Fill style={{opacity: v}}>
      {/* 自分の返し（字幕は出さない） */}
      <div style={{position: 'absolute', right: 1080 - SAFE.right + 24, top: 300, width: 800, height: 250, borderRadius: 50, border: '6px dashed rgba(255,255,255,0.5)', boxSizing: 'border-box', opacity: ph * (1 - clamp01(bub * 3))}} />
      <div style={{position: 'absolute', right: 1080 - SAFE.right + 24, top: 300}}>
        <Bubble side="right" size={66} p={bub} pad={[36, 46]}>
          <div style={{opacity: 0.2 + 0.8 * l1}}>
            <span style={{background: `rgba(255,230,0,${saki})`, borderRadius: 10, padding: '0 6px', margin: '0 -6px'}}>結論はAです</span>。
          </div>
          <div style={{opacity: 0.2 + 0.8 * l2}}>
            理由は<span style={{boxShadow: `inset 0 -26px 0 rgba(255,255,255,${0.75 * kazu})`, borderRadius: 6}}>2つ</span>あります
          </div>
        </Bubble>
      </div>

      {/* 話す順の矢印 */}
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: (1 - 0.6 * small) * clamp01(arrow * 3)}}>
        <path d={`M${SAFE.left + 10} 1020 H${SAFE.left + 10 + (CW - 20) * arrow}`} stroke={long > 0 && offB > 0 ? C.coral : 'rgba(255,255,255,0.5)'} strokeWidth={8 + 6 * long * offB} strokeLinecap="round" />
        {arrow > 0.95 && <path d={`M${SAFE.right - 36} 1000 L${SAFE.right - 10} 1020 L${SAFE.right - 36} 1040`} fill="none" stroke={long > 0 && offB > 0 ? C.coral : 'rgba(255,255,255,0.5)'} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />}
      </svg>

      {/* 経緯の箱 */}
      {[0, 1, 2].map((i) => {
        const pos = keiiPos(i);
        return (
          <Box
            key={i}
            kind="keii"
            x={pos.x}
            y={pos.y}
            p={kp[i]}
            scale={pileScale}
            dim={0.5 * small * (1 - talk)}
            border={talk > 0.5 ? C.emerald : undefined}
          />
        );
      })}
      {/* 経緯の上の「？」（どこが大事か分からない） */}
      {[0, 1, 2].map((i) => (
        <div key={i} style={{position: 'absolute', left: slotX(i) + BOX.w / 2 - 38, top: BOX.top - 96, opacity: offB}}>
          <QMark size={76} p={qs[i]} />
        </div>
      ))}
      {/* 理由の箱 */}
      <Box kind="riyu" x={slotX(1)} y={BOX.top} p={r1} num={1} />
      <Box kind="riyu" x={slotX(2)} y={BOX.top} p={r2} num={2} />
      {/* 結論の箱 */}
      <Box kind="ketsu" x={kx} y={ky} p={kp3} hidden={hide} glow={saki * (1 - small * 0.6)} />
      {/* 「先」 */}
      <div style={{position: 'absolute', left: slotX(0) + BOX.w / 2 - 60, top: BOX.top - 100, opacity: clamp01(saki * 2), transform: `scale(${0.5 + 0.5 * saki})`}}>
        <Chip bg={C.yellow} size={56} style={{width: 120, textAlign: 'center', padding: '10px 0', boxSizing: 'border-box'}}>
          先
        </Chip>
      </div>
      {/* 理由は数で: 括弧＋「2」 */}
      <div style={{position: 'absolute', left: slotX(1), width: BOX.w * 2 + BOX.gap, top: BOX.top + BOX.h + 26, opacity: clamp01(kazu * 2), transform: `scaleX(${0.4 + 0.6 * kazu})`}}>
        <svg width={BOX.w * 2 + BOX.gap} height={50} viewBox={`0 0 ${BOX.w * 2 + BOX.gap} 50`}>
          <path d={`M8 4 V20 H${BOX.w * 2 + BOX.gap - 8} V4 M${(BOX.w * 2 + BOX.gap) / 2} 20 V46`} fill="none" stroke={C.emerald} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div style={{position: 'absolute', left: slotX(1) + BOX.w + BOX.gap / 2 - 43, top: BOX.top + BOX.h + 76, width: 86, height: 86, borderRadius: 43, background: C.emerald, color: C.navy, fontSize: 60, fontWeight: 900, lineHeight: '86px', textAlign: 'center', opacity: clamp01(kazu * 2), transform: `scale(${0.4 + 0.6 * kazu})`}}>
        2
      </div>

      {/* 「長い」: 矢印に沿った括弧（文字なし） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1046, opacity: long * offB}}>
        <svg width={CW} height={40} viewBox={`0 0 ${CW} 40`}>
          <path d={`M10 4 V30 H${CW - 10} V4`} fill="none" stroke={C.coral} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      {/* 聞き手 */}
      <div style={{position: 'absolute', left: LX, top: LY + (1 - lp) * 60, opacity: clamp01(lp * 2)}}>
        <Person color="rgba(255,255,255,0.92)" size={0.72} tilt={-7 * confuse * offB} squash={0.6 * long * offB} />
        <div style={{position: 'absolute', left: 150, top: -40, opacity: offB}}>
          <QMark size={80} p={pop(t, Q.handan, 10)} bg={C.coral} color={C.white} />
        </div>
        <div style={{position: 'absolute', left: 150, top: -40}}>
          <Check size={84} p={ok * (1 - ask)} />
        </div>
        {/* 経緯を聞く（s9） */}
        <div style={{position: 'absolute', left: 180, top: -70}}>
          <Bubble side="left" size={58} p={ask}>
            ？
          </Bubble>
        </div>
      </div>
      {/* 聞かれた → 経緯を話す線 */}
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: talk}}>
        <path d={`M${LX + 290} ${LY - 80} Q ${pileX + 110} ${LY - 60} ${pileX + 100} ${pileY + BOX.h * 0.9}`} fill="none" stroke={C.emerald} strokeWidth={8} strokeDasharray="4 18" strokeLinecap="round" />
      </svg>
    </Fill>
  );
};

/* ---------------- シーン5: まとめ＋チャンネル登録 ---------------- */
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
  const v = sceneVis(t, B.sumStart, END + 1, 0.3);
  if (v <= 0) return null;
  const m0 = pop(t, S.s10.start - 0.1, 12);
  const m1 = pop(t, Q.m_ketsu + 0.05, 12);
  const m2 = pop(t, Q.m_saki + 0.05, 10);
  const rowA = ease(t, Q.m_saki, 0.4);
  const rowB = (k: number) => pop(t, Q.mijikaku + k * 0.15, 12);
  const barB = ease(t, Q.mijikaku + 0.3, 0.5);
  const cta = pop(t, B.cta, 12);
  const tap = t > B.cta + 1.0 ? Math.max(0, Math.sin((t - B.cta - 1.0) * 5)) : 0;
  const x0 = SAFE.left + 60;
  const WA = 4 * 150 + 3 * 16; // 648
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
      {/* チャンネル登録 */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1240, display: 'flex', justifyContent: 'center', opacity: clamp01(cta * 2), transform: `scale(${(0.6 + 0.4 * cta) * (1 - 0.05 * tap)})`}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 22, background: C.coral, borderRadius: 70, padding: '28px 56px', boxShadow: '0 16px 44px rgba(255,90,95,0.45)'}}>
          <Bell size={78} />
          <div style={{fontSize: 74, fontWeight: 900, color: C.white, whiteSpace: 'nowrap'}}>チャンネル登録</div>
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
      <Hook t={t} />
      <Flow t={t} />
      <Summary t={t} />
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
