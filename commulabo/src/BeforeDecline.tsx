// コミュラボ Shorts 6本目「断る前に言う一言」
// 実写・外部画像・AI人物なし。人型ピクト・吹き出し・扉・箱・バーはすべてコード描画。
// タイムライン（文・字幕・キューの時刻）は voice/synth.py が書き出す timeline6.json から読む。
// 構成: 答え先出し(s1) → 場面圧縮: 即「できません」で扉が閉じる／分からないまま引き受ける(s2-s4)
//      → 条件確認: 「いつまでに」「どこまで」の箱が開く(s5-s6) → 3択と条件を添えて断る(s7-s8)
//      → 締め(s9) → シリーズ表記・次回予告(s10-s11)
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline6.json';
import {useFonts} from './fonts';
import {Background, Chip, Fill, Stroked, clamp01, ease, pop, sceneVis} from './parts';
import {C, CW, FONT, FPS, SAFE} from './theme';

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
export const BEFORE_DECLINE_FRAMES = Math.max(40 * FPS, Math.min(48 * FPS, Math.ceil((T.audio_duration + 1.0) * FPS)));
const END = BEFORE_DECLINE_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  openEnd: S.s2.start - 0.1,
  sceneStart: S.s2.start - 0.3,
  sceneEnd: S.s5.start - 0.1,
  askStart: S.s5.start - 0.3,
  askEnd: S.s9.start - 0.1,
  sumStart: S.s9.start - 0.35,
  sumEnd: S.s10.start - 0.1,
  endStart: S.s10.start - 0.35,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  '断る前の一言断る前に、いつまでに必要ですか？と聞くできません期限範囲？いつまでにどこまでそのまま範囲を絞れば期限を延ばせばできる条件を添えて断る断るかどうかは条件を聞いてから決める迷う瞬間の返し#6次回質問攻めにならない聞き返し断る前に言う一言';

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
  textColor?: string;
  style?: React.CSSProperties;
  pad?: [number, number];
  border?: string;
}> = ({side, size, p, children, color, textColor, style, pad, border}) => {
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
          color: textColor ?? C.navy,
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
  <svg width={size} height={size} viewBox="0 0 64 64" style={{opacity: clamp01(p * 2), transform: `scale(${0.4 + 0.6 * clamp01(p)})`, flexShrink: 0}}>
    <circle cx={32} cy={32} r={30} fill={C.emerald} />
    <path d="M18 33 L28 43 L47 22" fill="none" stroke={C.navy} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Cross: React.FC<{size: number; p?: number}> = ({size, p = 1}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{opacity: clamp01(p * 2), transform: `scale(${0.4 + 0.6 * clamp01(p)})`, flexShrink: 0}}>
    <circle cx={32} cy={32} r={30} fill={C.coral} />
    <path d="M21 21 L43 43 M43 21 L21 43" fill="none" stroke={C.white} strokeWidth={8} strokeLinecap="round" />
  </svg>
);

/** 依頼の書類アイコン（吹き出しの中身。文字は書かない） */
const Doc: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size * 1.2} viewBox="0 0 50 60" style={{flexShrink: 0}}>
    <path d="M4 2 H34 L46 14 V58 H4 Z" fill={C.navy3} />
    <path d="M34 2 V14 H46" fill="none" stroke={C.white} strokeWidth={3} />
    {[24, 34, 44].map((y, k) => (
      <rect key={k} x={11} y={y} width={k === 2 ? 18 : 28} height={4} rx={2} fill="rgba(255,255,255,0.8)" />
    ))}
  </svg>
);

/** 点線の「？」タグ（期限・範囲が分からない） */
const UnknownTag: React.FC<{label: string; color: string; p: number}> = ({label, color, p}) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      padding: '12px 28px',
      borderRadius: 24,
      border: `5px dashed ${color}`,
      color,
      fontSize: 50,
      fontWeight: 900,
      lineHeight: 1.1,
      opacity: clamp01(p * 2),
      transform: `scale(${0.5 + 0.5 * p})`,
      background: 'rgba(11,19,43,0.6)',
    }}
  >
    {label}
    <span style={{fontSize: 56}}>？</span>
  </div>
);

/** カレンダー（いつまでに）。期限の日に黄色の丸 */
const Calendar: React.FC<{size: number; mark?: number}> = ({size, mark = 1}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <rect x={6} y={14} width={88} height={80} rx={12} fill={C.white} />
    <rect x={6} y={14} width={88} height={22} rx={10} fill={C.coral} />
    <rect x={6} y={26} width={88} height={10} fill={C.coral} />
    <rect x={26} y={6} width={8} height={18} rx={4} fill={C.navy3} />
    <rect x={66} y={6} width={8} height={18} rx={4} fill={C.navy3} />
    {[0, 1, 2].map((r) =>
      [0, 1, 2, 3].map((c) => <rect key={`${r}${c}`} x={16 + c * 19} y={44 + r * 16} width={11} height={9} rx={2} fill={r === 1 && c === 2 ? C.navy : 'rgba(58,80,107,0.45)'} />),
    )}
    <circle cx={16 + 2 * 19 + 5.5} cy={44 + 16 + 4.5} r={11} fill="none" stroke={C.yellow} strokeWidth={4} opacity={mark} />
  </svg>
);

/** 範囲バー（どこまで）。全体の枠と、ここまでの塗り＋旗 */
const Range: React.FC<{w: number; fill?: number}> = ({w, fill = 1}) => {
  const h = w * 0.42;
  const f = 0.62 * fill;
  return (
    <svg width={w} height={h} viewBox="0 0 200 84">
      <rect x={4} y={34} width={192} height={40} rx={12} fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth={5} strokeDasharray="10 8" />
      <rect x={4} y={34} width={192 * f} height={40} rx={12} fill={C.emerald} />
      <path d={`M${4 + 192 * f} 80 V6`} stroke={C.yellow} strokeWidth={6} strokeLinecap="round" />
      <path d={`M${4 + 192 * f} 6 L${4 + 192 * f + 34} 14 L${4 + 192 * f} 24 Z`} fill={C.yellow} />
    </svg>
  );
};

/* ---------------- シーン1: 答えを先に出す（0フレーム目から一言とテロップを表示） ---------------- */
const Open: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, -1, B.openEnd, 0.2);
  if (v <= 0) return null;
  const hl = Math.max(0.35, ease(t, Q.itsu - 0.1, 0.35));
  const kiku = pop(t, Q.kiku - 0.1, 10);
  return (
    <Fill style={{opacity: v}}>
      {/* 最初のフレームで「断る前の一言」と分かる見出し */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 280, display: 'flex', justifyContent: 'center'}}>
        <Chip bg={C.yellow} size={50}>
          断る前の一言
        </Chip>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 420, textAlign: 'center'}}>
        <Stroked size={110} color={C.white} stroke={C.navy} sw={20} style={{display: 'inline-block'}}>
          断る前に、
        </Stroked>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 600, display: 'flex', justifyContent: 'center'}}>
        <Bubble side="right" size={100} p={1} pad={[40, 56]}>
          <div>
            <span style={{background: `rgba(255,230,0,${hl})`, borderRadius: 12, padding: '0 8px', margin: '0 -8px'}}>いつまでに</span>
          </div>
          <div>必要ですか？</div>
        </Bubble>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 960, textAlign: 'center'}}>
        <div style={{display: 'inline-block', transform: `scale(${1 + 0.12 * Math.sin(Math.PI * clamp01(kiku))})`}}>
          <Stroked size={150} color={C.yellow} stroke={C.navy} sw={28} style={{filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            と聞く
          </Stroked>
        </div>
      </div>
      {/* 相手（白）と自分（エメラルド） */}
      <div style={{position: 'absolute', left: SAFE.left + 60, top: 1190}}>
        <Person color="rgba(255,255,255,0.92)" size={0.6} />
      </div>
      <div style={{position: 'absolute', left: SAFE.right - 60 - 144, top: 1190}}>
        <Person color={C.emerald} size={0.6} />
      </div>
    </Fill>
  );
};

/* ---------------- シーン2: 場面圧縮（即「できません」→扉が閉じる／分からないまま引き受ける→間に合わない） ---------------- */
const ROW = {top: 820, h: 180, w: 180, gap: 40};
const Scene: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sceneStart, B.sceneEnd, 0.25);
  if (v <= 0) return null;
  // s2
  const pp = pop(t, S.s2.start - 0.2, 13);
  const req = pop(t, S.s2.start + 0.1, 12);
  const muri = ease(t, Q.muri, 0.4);
  const no = pop(t, Q.dekimasen - 0.05, 10);
  // s3
  const tag1 = pop(t, S.s3.start - 0.1, 12);
  const tag2 = pop(t, Q.hani - 0.1, 12);
  const blocks = [0, 1, 2, 3].map((i) => pop(t, Q.dekiru - 0.25 + i * 0.1, 13));
  const glow = ease(t, Q.dekiru + 0.15, 0.3);
  const close = interpolate(t, [Q.tojite - 0.05, Q.tojite + 0.5], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => 1 - Math.pow(1 - x, 3)});
  const shut = pop(t, Q.tojite + 0.5, 9);
  // s4
  const offDoor = 1 - ease(t, S.s4.start - 0.2, 0.3);
  const noOff = 1 - ease(t, Q.hikiuke - 0.1, 0.25);
  const yes = pop(t, Q.hikiuke, 11);
  const axis = ease(t, S.s4.start, 0.4);
  const bar = interpolate(t, [Q.hikiuke + 0.1, Q.maniawanai + 0.9], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const late = pop(t, Q.maniawanai + 0.55, 9);

  const selfX = SAFE.right - 144 - 10;
  const doorL = SAFE.left - 20;
  const doorW = CW + 40;
  const DL = SAFE.left + 40; // 時間軸の左端
  const DR = SAFE.right - 20;
  const deadX = DL + (DR - DL) * 0.58;
  const barEnd = DL + (DR - DL) * 0.92 * bar;
  return (
    <Fill style={{opacity: v}}>
      {/* 相手（白）→ 依頼の吹き出し */}
      <div style={{position: 'absolute', left: SAFE.left + 10, top: 300 + (1 - pp) * 40, opacity: clamp01(pp * 2)}}>
        <Person color="rgba(255,255,255,0.92)" size={0.6} />
      </div>
      <div style={{position: 'absolute', left: SAFE.left + 180, top: 290}}>
        <Bubble side="left" size={60} p={req} pad={[22, 34]}>
          <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
            <Doc size={64} />
            <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
              {[1, 0.7].map((r, k) => (
                <div key={k} style={{height: 16, width: 170 * r, borderRadius: 8, background: 'rgba(11,19,43,0.3)'}} />
              ))}
            </div>
          </div>
        </Bubble>
      </div>
      {/* 自分（エメラルド）。無理だと思った瞬間に沈む */}
      <div style={{position: 'absolute', left: selfX, top: 300 + (1 - pp) * 40, opacity: clamp01(pp * 2)}}>
        <Person color={C.emerald} size={0.6} squash={0.8 * muri * noOff} />
        <div style={{position: 'absolute', left: -70, top: 10}}>
          <Check size={64} p={yes} />
        </div>
      </div>
      {/* 即「できません」（字幕と同時。扉が閉じる起点） */}
      <div style={{position: 'absolute', right: 1080 - selfX + 24, top: 470, opacity: noOff}}>
        <Bubble side="right" size={76} p={no} color={C.coral} textColor={C.white}>
          できません
        </Bubble>
      </div>

      {/* 期限・範囲が分からない */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 660, display: 'flex', justifyContent: 'center', gap: 40}}>
        <UnknownTag label="期限" color={C.yellow} p={tag1} />
        <UnknownTag label="範囲" color={C.emerald} p={tag2} />
      </div>

      {/* 仕事のブロック: 左2つは「できる部分」（エメラルド＋チェック）。扉が閉じると全部見えなくなる */}
      <Fill style={{opacity: offDoor}}>
        {[0, 1, 2, 3].map((i) => {
          const can = i < 2;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: SAFE.left + i * (ROW.w + ROW.gap),
                top: ROW.top,
                width: ROW.w,
                height: ROW.h,
                borderRadius: 28,
                background: can ? C.emerald : 'transparent',
                border: can ? 'none' : '6px dashed rgba(255,255,255,0.35)',
                boxSizing: 'border-box',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: clamp01(blocks[i] * 2),
                transform: `scale(${0.5 + 0.5 * blocks[i]})`,
                boxShadow: can ? `0 0 ${50 * glow}px rgba(0,209,178,${0.7 * glow}), 0 14px 34px rgba(0,0,0,0.4)` : 'none',
              }}
            >
              {can ? (
                <svg width={90} height={90} viewBox="0 0 64 64">
                  <path d="M14 33 L27 46 L50 20" fill="none" stroke={C.navy} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <div style={{fontSize: 70, fontWeight: 900, color: 'rgba(255,255,255,0.4)'}}>？</div>
              )}
            </div>
          );
        })}
        {/* 扉（左右から閉じる） */}
        {close > 0 &&
          [0, 1].map((k) => (
            <div
              key={k}
              style={{
                position: 'absolute',
                left: k === 0 ? doorL : doorL + doorW / 2,
                top: ROW.top - 40,
                width: doorW / 2,
                height: ROW.h + 80,
                background: C.navy3,
                border: `6px solid ${C.coral}`,
                boxSizing: 'border-box',
                borderRadius: k === 0 ? '24px 0 0 24px' : '0 24px 24px 0',
                transformOrigin: k === 0 ? '0% 50%' : '100% 50%',
                transform: `scaleX(${close})`,
                boxShadow: '0 16px 40px rgba(0,0,0,0.5)',
              }}
            >
              <div style={{position: 'absolute', top: '50%', [k === 0 ? 'right' : 'left']: 22, width: 18, height: 70, marginTop: -35, borderRadius: 9, background: 'rgba(255,255,255,0.7)'}} />
            </div>
          ))}
        <div style={{position: 'absolute', left: doorL + doorW / 2 - 55, top: ROW.top + ROW.h / 2 - 55}}>
          <Cross size={110} p={shut} />
        </div>
      </Fill>

      {/* s4: 分からないまま引き受ける → 期限を越える */}
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: axis}}>
        <path d={`M${DL} 1110 H${DR}`} stroke="rgba(255,255,255,0.5)" strokeWidth={8} strokeLinecap="round" />
        <path d={`M${deadX} 840 V1140`} stroke={C.coral} strokeWidth={8} strokeDasharray="18 14" strokeLinecap="round" />
        <path d={`M${deadX} 840 L${deadX + 70} 862 L${deadX} 886 Z`} fill={C.coral} />
        <rect x={DL} y={950} width={Math.max(0, Math.min(barEnd, deadX) - DL)} height={90} rx={20} fill={C.emerald} />
        {barEnd > deadX && <rect x={deadX} y={950} width={barEnd - deadX} height={90} rx={20} fill={C.coral} />}
      </svg>
      <div style={{position: 'absolute', left: deadX - 55, top: 1150}}>
        <Cross size={110} p={late} />
      </div>
    </Fill>
  );
};

/* ---------------- シーン3〜4: 条件を聞く（2つの箱が開く）→ 3択 → 条件を添えて断る ---------------- */
const BOXW = 380;
const BOXH = 300;
const LidBox: React.FC<{label: string; color: string; open: number; p: number; children: React.ReactNode}> = ({label, color, open, p, children}) => (
  <div style={{position: 'relative', width: BOXW, height: BOXH, opacity: clamp01(p * 2), transform: `scale(${0.5 + 0.5 * p})`, transformOrigin: '50% 100%'}}>
    {/* 中身（開くと上に出る） */}
    <div style={{position: 'absolute', left: 0, width: BOXW, top: 70 - 250 * open, height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: clamp01(open * 1.5)}}>
      {children}
    </div>
    {/* 本体 */}
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 80,
        width: BOXW,
        height: BOXH - 80,
        borderRadius: '0 0 30px 30px',
        background: color,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 68,
        fontWeight: 900,
        color: C.navy,
        boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
      }}
    >
      {label}
    </div>
    {/* ふた（左端を支点に開く） */}
    <div
      style={{
        position: 'absolute',
        left: -14,
        top: 20,
        width: BOXW + 28,
        height: 64,
        borderRadius: 18,
        background: color,
        filter: 'brightness(0.82)',
        transformOrigin: '50% 100%',
        transform: `translateY(${-90 * open}px) rotate(${-14 * open}deg)`,
        opacity: 1 - open,
        boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
      }}
    />
  </div>
);

/** 3択の行 */
const OptRow: React.FC<{y: number; p: number; dim: number; x: number; kind: 0 | 1 | 2; label: string}> = ({y, p, dim, x, kind, label}) => (
  <div
    style={{
      position: 'absolute',
      left: SAFE.left,
      width: CW,
      top: y,
      height: 160,
      borderRadius: 30,
      background: C.navy2,
      border: '4px solid rgba(255,255,255,0.12)',
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      padding: '0 26px',
      gap: 22,
      opacity: clamp01(p * 2),
      transform: `translateX(${(1 - p) * 120}px)`,
      boxShadow: '0 14px 34px rgba(0,0,0,0.35)',
    }}
  >
    <svg width={170} height={94} viewBox="0 0 200 110" style={{flexShrink: 0, opacity: 1 - 0.6 * dim}}>
      {kind === 0 && (
        <>
          <rect x={6} y={40} width={130} height={40} rx={10} fill={C.emerald} />
          <path d="M160 14 V100" stroke={C.coral} strokeWidth={6} strokeDasharray="10 8" strokeLinecap="round" />
        </>
      )}
      {kind === 1 && (
        <>
          <rect x={6} y={40} width={188} height={40} rx={10} fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={4} strokeDasharray="8 7" />
          <rect x={6} y={40} width={96} height={40} rx={10} fill={C.emerald} />
          <path d="M130 14 V100" stroke={C.coral} strokeWidth={6} strokeDasharray="10 8" strokeLinecap="round" />
          <path d="M108 26 V94" stroke={C.yellow} strokeWidth={6} strokeLinecap="round" />
        </>
      )}
      {kind === 2 && (
        <>
          <rect x={6} y={40} width={140} height={40} rx={10} fill={C.emerald} />
          <path d="M110 14 V100" stroke="rgba(255,90,95,0.45)" strokeWidth={5} strokeDasharray="8 8" strokeLinecap="round" />
          <path d="M170 14 V100" stroke={C.coral} strokeWidth={6} strokeDasharray="10 8" strokeLinecap="round" />
          <path d="M118 22 H158 M148 12 L160 22 L148 32" fill="none" stroke={C.yellow} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
    <div style={{flex: 1, fontSize: 50, fontWeight: 900, color: C.white, whiteSpace: 'nowrap', letterSpacing: '-0.02em', opacity: 1 - 0.6 * dim}}>
      {label}
      <span style={{color: C.emerald}}>できる</span>
    </div>
    <div style={{position: 'relative', width: 76, height: 76}}>
      <div style={{position: 'absolute', inset: 0}}>
        <Check size={76} p={p * (1 - x)} />
      </div>
      <div style={{position: 'absolute', inset: 0}}>
        <Cross size={76} p={x} />
      </div>
    </div>
  </div>
);

const Ask: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.askStart, B.askEnd, 0.25);
  if (v <= 0) return null;
  // s5〜s6
  const me = pop(t, S.s5.start - 0.2, 12);
  const qb = pop(t, S.s5.start + 0.1, 11);
  const bx1 = pop(t, S.s5.start + 0.2, 13);
  const bx2 = pop(t, S.s5.start + 0.4, 13);
  const op1 = ease(t, S.s6.start + 0.05, 0.5);
  const op2 = ease(t, Q.dokomade + 0.05, 0.5);
  const meOff = 1 - ease(t, S.s7.start - 0.2, 0.3);
  // s7: 箱を上に小さく寄せて、3択を並べる
  const up = interpolate(t, [S.s7.start - 0.15, S.s7.start + 0.45], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2)});
  const o = [Q.opt1, Q.opt2, Q.opt3].map((c) => pop(t, c - 0.1, 13));
  // s8: どれも無理なら → 条件を添えて断る
  const xs = [0, 1, 2].map((i) => pop(t, S.s8.start + i * 0.12, 11));
  const dim = ease(t, S.s8.start, 0.3);
  const head = pop(t, Q.riyu - 0.2, 12);
  const tagA = pop(t, Q.riyu + 0.15, 12);
  const tagB = pop(t, Q.riyu + 0.35, 12);
  const decl = pop(t, Q.riyu + 0.6, 11);
  const link = ease(t, Q.riyu + 0.8, 0.4);

  const boxTop = interpolate(up, [0, 1], [760, 330]);
  const boxScale = interpolate(up, [0, 1], [1, 0.42]);
  const selfX = SAFE.right - 144 - 10;
  return (
    <Fill style={{opacity: v}}>
      {/* 自分が聞く（中身は箱で見せる。字幕は台本どおり） */}
      <div style={{position: 'absolute', left: selfX, top: 300 + (1 - me) * 40, opacity: clamp01(me * 2) * meOff}}>
        <Person color={C.emerald} size={0.6} />
      </div>
      <div style={{position: 'absolute', right: 1080 - selfX + 24, top: 340, opacity: meOff}}>
        <Bubble side="right" size={90} p={qb} pad={[18, 50]}>
          ？
        </Bubble>
      </div>
      {/* 2つの箱 */}
      <div style={{position: 'absolute', left: SAFE.left + 20, top: boxTop, width: 800, display: 'flex', gap: 40, transform: `scale(${boxScale})`, transformOrigin: '50% 0%'}}>
        <LidBox label="いつまでに" color={C.yellow} open={op1} p={bx1}>
          <Calendar size={190} mark={ease(t, S.s6.start + 0.4, 0.3)} />
        </LidBox>
        <LidBox label="どこまで" color={C.emerald} open={op2} p={bx2}>
          <Range w={300} fill={ease(t, Q.dokomade + 0.3, 0.6)} />
        </LidBox>
      </div>
      {/* 3択（字幕は出さず行の文字で見せる） */}
      <OptRow y={520} p={o[0]} dim={dim} x={xs[0]} kind={0} label="そのまま" />
      <OptRow y={700} p={o[1]} dim={dim} x={xs[1]} kind={1} label="範囲を絞れば" />
      <OptRow y={880} p={o[2]} dim={dim} x={xs[2]} kind={2} label="期限を延ばせば" />
      {/* どれも無理なら、条件を添えて断る */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1090, display: 'flex', justifyContent: 'center', opacity: clamp01(head * 2), transform: `scale(${0.6 + 0.4 * head})`}}>
        <Chip bg={C.coral} color={C.white} size={52}>
          条件を添えて断る
        </Chip>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20}}>
        <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
          <div style={{opacity: clamp01(tagA * 2), transform: `scale(${0.5 + 0.5 * tagA})`}}>
            <Chip bg={C.yellow} size={44}>
              期限
            </Chip>
          </div>
          <div style={{opacity: clamp01(tagB * 2), transform: `scale(${0.5 + 0.5 * tagB})`}}>
            <Chip bg={C.emerald} size={44}>
              範囲
            </Chip>
          </div>
        </div>
        <svg width={90} height={60} viewBox="0 0 90 60" style={{opacity: link}}>
          <path d={`M6 30 H${6 + 70 * link}`} stroke={C.white} strokeWidth={8} strokeLinecap="round" />
          {link > 0.9 && <path d="M60 14 L80 30 L60 46" fill="none" stroke={C.white} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />}
        </svg>
        <div style={{marginBottom: 10}}>
          <Bubble side="right" size={64} p={decl} color={C.white} border={C.coral}>
            できません
          </Bubble>
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- シーン5: 締め ---------------- */
const Summary: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sumStart, B.sumEnd, 0.3);
  if (v <= 0) return null;
  const m0 = pop(t, S.s9.start - 0.1, 12);
  const m1 = pop(t, Q.m_joken + 0.05, 12);
  const m2 = pop(t, Q.m_kimeru + 0.05, 10);
  const d0 = pop(t, Q.m_joken + 0.2, 12);
  const d1 = ease(t, Q.m_joken + 0.6, 0.4);
  const d2 = pop(t, Q.m_kimeru + 0.3, 11);
  const d3 = pop(t, Q.m_kimeru + 0.5, 11);
  return (
    <Fill style={{opacity: v}}>
      {/* まとめの一文（字幕は出さない） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 290, textAlign: 'center'}}>
        <div style={{opacity: clamp01(m0 * 2), transform: `translateY(${(1 - m0) * 30}px)`}}>
          <Stroked size={76} color={C.white} stroke={C.navy} sw={14} style={{display: 'inline-block'}}>
            断るかどうかは
          </Stroked>
        </div>
        <div style={{marginTop: 22, opacity: clamp01(m1 * 2), transform: `translateY(${(1 - m1) * 40}px)`}}>
          <Stroked size={96} color={C.white} stroke={C.navy} sw={18} style={{display: 'inline-block'}}>
            条件を聞いてから
          </Stroked>
        </div>
        <div style={{marginTop: 10, opacity: clamp01(m2 * 2), transform: `scale(${0.6 + 0.4 * m2})`}}>
          <Stroked size={170} color={C.yellow} stroke={C.navy} sw={30} style={{display: 'inline-block', filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            決める
          </Stroked>
        </div>
      </div>
      {/* 図: 条件（2つの箱）→ できる／断る に分かれる */}
      <div style={{position: 'absolute', left: SAFE.left + 30, top: 960, display: 'flex', flexDirection: 'column', gap: 20, opacity: clamp01(d0 * 2), transform: `scale(${0.6 + 0.4 * d0})`, transformOrigin: '0% 50%'}}>
        {[
          {l: 'いつまでに', c: C.yellow},
          {l: 'どこまで', c: C.emerald},
        ].map((b) => (
          <div key={b.l} style={{width: 260, height: 100, borderRadius: 22, background: b.c, color: C.navy, fontSize: 44, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            {b.l}
          </div>
        ))}
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: d1}}>
        <path d={`M${SAFE.left + 320} 1070 H${SAFE.left + 400}`} stroke={C.white} strokeWidth={10} strokeLinecap="round" />
        <path d={`M${SAFE.left + 400} 1070 C ${SAFE.left + 450} 1070 ${SAFE.left + 450} 990 ${SAFE.left + 500} 990`} fill="none" stroke={C.emerald} strokeWidth={10} strokeLinecap="round" />
        <path d={`M${SAFE.left + 400} 1070 C ${SAFE.left + 450} 1070 ${SAFE.left + 450} 1150 ${SAFE.left + 500} 1150`} fill="none" stroke={C.coral} strokeWidth={10} strokeLinecap="round" />
      </svg>
      <div style={{position: 'absolute', left: SAFE.left + 520, top: 950, opacity: clamp01(d2 * 2), transform: `scale(${0.5 + 0.5 * d2})`, transformOrigin: '0% 50%'}}>
        <Chip bg={C.emerald} size={56}>
          できる
        </Chip>
      </div>
      <div style={{position: 'absolute', left: SAFE.left + 520, top: 1110, opacity: clamp01(d3 * 2), transform: `scale(${0.5 + 0.5 * d3})`, transformOrigin: '0% 50%'}}>
        <Chip bg={C.coral} color={C.white} size={56}>
          断る
        </Chip>
      </div>
    </Fill>
  );
};

/* ---------------- シーン6: シリーズ表記＋次回予告（末尾） ---------------- */
const EndCard: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.endStart, END + 1, 0.3);
  if (v <= 0) return null;
  const sr = pop(t, S.s10.start - 0.1, 12);
  const no = pop(t, S.s10.start + 0.9, 9);
  const nx = pop(t, S.s11.start - 0.1, 12);
  const nt = pop(t, Q.next - 0.05, 11);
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
            #6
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
          <Stroked size={86} color={C.white} stroke={C.navy} sw={16}>
            質問攻めにならない
          </Stroked>
        </div>
        <div style={{opacity: clamp01(nt * 2), transform: `scale(${0.6 + 0.4 * nt})`}}>
          <Stroked size={150} color={C.yellow} stroke={C.navy} sw={28} style={{filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            聞き返し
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

export const BeforeDecline: React.FC = () => {
  useFonts(ALL_TEXT);
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={t} />
      <Open t={t} />
      <Scene t={t} />
      <Ask t={t} />
      <Summary t={t} />
      <EndCard t={t} />
      <Subtitles t={t} />
      <Audio src={staticFile('narration6.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル ---------------- */
export const BeforeDeclineThumb: React.FC = () => {
  useFonts('断る前に言う一言いつまでに必要ですか？');
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      {/* 吹き出しモチーフ: 依頼（白）→ 断る前の一言（エメラルド） */}
      <div style={{position: 'absolute', left: 110, top: 330, transform: 'rotate(-3deg)'}}>
        <Bubble side="left" size={70} p={1} pad={[30, 44]}>
          <div style={{display: 'flex', alignItems: 'center', gap: 30}}>
            <Doc size={84} />
            <div style={{display: 'flex', flexDirection: 'column', gap: 20}}>
              {[1, 0.75, 0.5].map((r, k) => (
                <div key={k} style={{height: 20, width: 300 * r, borderRadius: 10, background: 'rgba(11,19,43,0.3)'}} />
              ))}
            </div>
          </div>
        </Bubble>
      </div>
      <div style={{position: 'absolute', right: 170, top: 1320, transform: 'rotate(-2deg)', display: 'flex', alignItems: 'center', gap: 24}}>
        <Check size={100} />
        <Bubble side="right" size={84} p={1} pad={[30, 46]}>
          <div>いつまでに</div>
          <div>必要ですか？</div>
        </Bubble>
      </div>
      {/* タイトル */}
      <div style={{position: 'absolute', top: 640, width: '100%', textAlign: 'center'}}>
        <Stroked size={180} color={C.white} stroke="#000" sw={32} style={{display: 'inline-block'}}>
          断る前に
        </Stroked>
        <div style={{transform: 'rotate(-4deg)', marginTop: 10}}>
          <Stroked size={176} color={C.yellow} stroke="#000" sw={36} style={{display: 'inline-block'}}>
            言う一言
          </Stroked>
        </div>
      </div>
    </AbsoluteFill>
  );
};
