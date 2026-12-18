// コミュラボ Shorts 4本目「返信を急かさない返し」
// 実写・外部画像・AI人物なし。チャット風画面・時計・カレンダー・人型ピクト・吹き出しはすべてコード描画。
// 特定アプリの画面・ロゴは再現しない（汎用のチャット枠のみ）。
// タイムライン（文・字幕・キューの時刻）は voice/synth.py が書き出す timeline4.json から読む。
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline4.json';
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
export const REPLY_FRAMES = Math.max(40 * FPS, Math.min(48 * FPS, Math.ceil((T.audio_duration + 4.3) * FPS)));
const END = REPLY_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  hookEnd: S.s3.start - 0.05,
  pushStart: S.s3.start - 0.3,
  pushEnd: S.s5.start - 0.1,
  replyStart: S.s5.start - 0.35,
  replyEnd: S.s8.start - 0.1,
  chooseStart: S.s8.start - 0.35,
  chooseEnd: S.s9.start - 0.1,
  sumStart: S.s9.start - 0.35,
  cta: S.s9.end + 0.3,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  '相手相談既読見た？今すぐ答える負担内容が重い答える材料が揃っていない急ぎじゃないので、明日の昼までに分かれば大丈夫です期限＋急ぎじゃないセット今夜朝昼明日距離は答える時刻を選べる距離チャンネル登録返信を急かさない返し0123456789:→✓';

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

/** 文字の代わりに置く本文の線 */
const Lines: React.FC<{w: number; color?: string; rows?: number[]}> = ({w, color = 'rgba(11,19,43,0.35)', rows = [0.92, 0.7, 0.48]}) => (
  <div style={{width: w, display: 'flex', flexDirection: 'column', gap: 16}}>
    {rows.map((r, i) => (
      <div key={i} style={{height: 18, borderRadius: 9, background: color, width: `${r * 100}%`}} />
    ))}
  </div>
);

/** アナログ時計。hours は 0〜12 の経過時間（10時起点）、wedge は経過範囲の塗り */
const Clock: React.FC<{size: number; hours: number; wedge?: boolean}> = ({size, hours, wedge = true}) => {
  const r = 100;
  const start = 10; // 10:00
  const hA = ((start + hours) % 12) * 30; // 時針の角度
  const mA = (hours % 1) * 360;
  const a0 = start * 30;
  const sweep = Math.min(359.9, hours * 30);
  const pt = (deg: number, rr: number) => [110 + rr * Math.sin((deg * Math.PI) / 180), 110 - rr * Math.cos((deg * Math.PI) / 180)];
  const [x0, y0] = pt(a0, 92);
  const [x1, y1] = pt(a0 + sweep, 92);
  return (
    <svg width={size} height={size} viewBox="0 0 220 220">
      <circle cx={110} cy={110} r={r + 4} fill={C.navy} stroke={C.white} strokeWidth={8} />
      {wedge && hours > 0.01 && (
        <path d={`M110 110 L${x0} ${y0} A92 92 0 ${sweep > 180 ? 1 : 0} 1 ${x1} ${y1} Z`} fill="rgba(255,230,0,0.32)" />
      )}
      {Array.from({length: 12}).map((_, k) => {
        const [ax, ay] = pt(k * 30, 84);
        const [bx, by] = pt(k * 30, k % 3 === 0 ? 70 : 76);
        return <line key={k} x1={ax} y1={ay} x2={bx} y2={by} stroke="rgba(255,255,255,0.7)" strokeWidth={k % 3 === 0 ? 7 : 4} strokeLinecap="round" />;
      })}
      <line x1={110} y1={110} x2={pt(hA, 50)[0]} y2={pt(hA, 50)[1]} stroke={C.yellow} strokeWidth={11} strokeLinecap="round" />
      <line x1={110} y1={110} x2={pt(mA, 74)[0]} y2={pt(mA, 74)[1]} stroke={C.white} strokeWidth={6} strokeLinecap="round" />
      <circle cx={110} cy={110} r={9} fill={C.yellow} />
    </svg>
  );
};

/** カレンダー（明日の昼に印） */
const Calendar: React.FC<{w: number; mark: number}> = ({w, mark}) => {
  const h = w * 1.02;
  return (
    <div style={{position: 'relative', width: w, height: h, borderRadius: 30, background: C.white, overflow: 'hidden', boxShadow: '0 18px 44px rgba(0,0,0,0.45)'}}>
      <div style={{height: h * 0.24, background: C.coral, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <div style={{fontSize: w * 0.15, fontWeight: 900, color: C.white}}>明日</div>
      </div>
      {[0.28, 0.72].map((x) => (
        <div key={x} style={{position: 'absolute', left: w * x - 9, top: -12, width: 18, height: 44, borderRadius: 9, background: C.navy3}} />
      ))}
      {/* 朝・昼・夜の3段（昼に印） */}
      {['朝', '昼', '夜'].map((k, i) => {
        const on = i === 1;
        return (
          <div
            key={k}
            style={{
              position: 'absolute',
              left: w * 0.1,
              width: w * 0.8,
              top: h * 0.3 + i * h * 0.22,
              height: h * 0.18,
              borderRadius: 16,
              background: on ? `rgba(255,230,0,${0.25 + 0.75 * mark})` : 'rgba(11,19,43,0.08)',
              display: 'flex',
              alignItems: 'center',
              paddingLeft: w * 0.08,
              boxSizing: 'border-box',
              gap: w * 0.06,
              color: on ? C.navy : 'rgba(11,19,43,0.35)',
              fontSize: w * 0.12,
              fontWeight: 900,
            }}
          >
            {k}
            {on && (
              <div style={{marginLeft: 'auto', marginRight: w * 0.06, opacity: mark, transform: `scale(${0.5 + 0.5 * mark})`}}>
                <Flag size={w * 0.14} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

const Flag: React.FC<{size: number; color?: string}> = ({size, color = C.coral}) => (
  <svg width={size} height={size} viewBox="0 0 64 64">
    <path d="M14 6 V60" stroke={C.navy} strokeWidth={7} strokeLinecap="round" />
    <path d="M16 8 H54 L44 22 L54 36 H16 Z" fill={color} />
  </svg>
);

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

/** 考え中の「…」 */
const Dots: React.FC<{t: number; t0: number; size?: number; color?: string}> = ({t, t0, size = 30, color = C.white}) => (
  <div style={{display: 'flex', gap: size * 0.9}}>
    {[0, 1, 2].map((k) => {
      const p = ease(t, t0 + k * 0.28, 0.2);
      const bob = Math.sin((t - t0) * 5 - k * 0.9) * size * 0.15 * p;
      return <div key={k} style={{width: size, height: size, borderRadius: size / 2, background: color, opacity: p, transform: `translateY(${bob}px) scale(${0.3 + 0.7 * p})`}} />;
    })}
  </div>
);

/** 時間帯アイコン（朝=日の出、昼=太陽、夜=月） */
const TimeIcon: React.FC<{kind: '朝' | '昼' | '夜'; size: number; color: string}> = ({kind, size, color}) => (
  <svg width={size} height={size} viewBox="0 0 64 64">
    {kind === '昼' && (
      <>
        <circle cx={32} cy={32} r={13} fill={color} />
        {Array.from({length: 8}).map((_, k) => {
          const a = (k * Math.PI) / 4;
          return <line key={k} x1={32 + 19 * Math.cos(a)} y1={32 + 19 * Math.sin(a)} x2={32 + 27 * Math.cos(a)} y2={32 + 27 * Math.sin(a)} stroke={color} strokeWidth={5} strokeLinecap="round" />;
        })}
      </>
    )}
    {kind === '朝' && (
      <>
        <path d="M14 42 A18 18 0 0 1 50 42 Z" fill={color} />
        <line x1={6} y1={46} x2={58} y2={46} stroke={color} strokeWidth={5} strokeLinecap="round" />
        {[-60, -30, 0, 30, 60].map((d) => {
          const a = ((d - 90) * Math.PI) / 180;
          return <line key={d} x1={32 + 23 * Math.cos(a)} y1={42 + 23 * Math.sin(a)} x2={32 + 29 * Math.cos(a)} y2={42 + 29 * Math.sin(a)} stroke={color} strokeWidth={4} strokeLinecap="round" />;
        })}
      </>
    )}
    {kind === '夜' && <path d="M40 8 A24 24 0 1 0 56 44 A19 19 0 1 1 40 8 Z" fill={color} />}
  </svg>
);

/* ---------------- シーン1: 相談を送って半日 → 「見た？」を打ちかける ---------------- */
const P = {left: SAFE.left + 20, top: 290, w: 800, h: 1150};

const Hook: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, -1, B.hookEnd, 0.2);
  if (v <= 0) return null;
  const fr = 1; // 1フレーム目から画面を見せる
  const msg = 1;
  const kidoku = ease(t, 0.4, 0.25);
  // 時計: 半日（10:00 → 22:00）進む
  const hours = 12 * interpolate(t, [0.6, Q.hanichi + 1.2], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => 1 - Math.pow(1 - x, 2)});
  const hh = Math.floor(10 + hours);
  const mm = Math.floor((hours % 1) * 60);
  const clk = Math.max(0.5, pop(t, 0.05, 13));
  // 「見た？」を入力欄に打つ
  const typed = '見た？'.slice(0, Math.floor(interpolate(t, [S.s2.start - 0.1, Q.saisoku - 0.1], [0, 3.99], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})));
  const hot = ease(t, Q.saisoku - 0.1, 0.25);
  const pulse = hot * (0.5 + 0.5 * Math.sin(t * 10));
  return (
    <Fill style={{opacity: v}}>
      <div
        style={{
          position: 'absolute',
          left: P.left,
          top: P.top,
          width: P.w,
          height: P.h,
          borderRadius: 44,
          background: C.navy2,
          border: `6px solid ${C.navy3}`,
          boxSizing: 'border-box',
          overflow: 'hidden',
          opacity: fr,
          transform: `scale(${0.95 + 0.05 * fr})`,
        }}
      >
        {/* ヘッダー（汎用。特定アプリの意匠は使わない） */}
        <div style={{height: 120, background: 'rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', gap: 24, paddingLeft: 34}}>
          <svg width={30} height={44} viewBox="0 0 30 44">
            <path d="M24 4 L6 22 L24 40" fill="none" stroke={C.white} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{width: 72, height: 72, borderRadius: 36, background: 'rgba(255,255,255,0.18)', overflow: 'hidden', position: 'relative'}}>
            <div style={{position: 'absolute', left: 22, top: 12, width: 28, height: 28, borderRadius: 14, background: C.white}} />
            <div style={{position: 'absolute', left: 12, top: 44, width: 48, height: 40, borderRadius: 24, background: C.white}} />
          </div>
          <div style={{fontSize: 50, fontWeight: 900, color: C.white}}>相手</div>
        </div>
        {/* 自分の相談メッセージ＋既読 */}
        <div style={{position: 'absolute', right: 50, top: 170}}>
          <Bubble side="right" size={44} p={msg} pad={[30, 36]}>
            <Chip bg={C.navy} color={C.emerald} size={34} style={{marginBottom: 18}}>
              相談
            </Chip>
            <Lines w={460} />
          </Bubble>
          <div style={{position: 'absolute', left: -150, bottom: 0, textAlign: 'right', width: 130, opacity: kidoku, color: 'rgba(255,255,255,0.75)', fontSize: 30, fontWeight: 700, lineHeight: 1.3}}>
            <div style={{color: C.yellow}}>既読</div>
            <div>10:00</div>
          </div>
        </div>
        {/* 時計（半日進む） */}
        <div style={{position: 'absolute', left: 0, width: '100%', top: 470, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, opacity: clamp01(clk * 2), transform: `scale(${0.6 + 0.4 * clk})`}}>
          <Clock size={330} hours={hours} />
          <div style={{fontSize: 64, fontWeight: 900, color: C.white, fontVariantNumeric: 'tabular-nums', letterSpacing: '0.02em'}}>
            {String(hh).padStart(2, '0')}:{String(mm).padStart(2, '0')}
          </div>
        </div>
        {/* 入力欄 */}
        <div style={{position: 'absolute', left: 30, right: 30, bottom: 34, height: 120, display: 'flex', alignItems: 'center', gap: 20}}>
          <div
            style={{
              flex: 1,
              height: 110,
              borderRadius: 55,
              background: 'rgba(255,255,255,0.1)',
              border: `4px solid ${typed ? C.coral : 'rgba(255,255,255,0.2)'}`,
              display: 'flex',
              alignItems: 'center',
              paddingLeft: 40,
              fontSize: 58,
              fontWeight: 900,
              color: C.white,
            }}
          >
            {typed}
            {t > S.s2.start - 0.3 && <span style={{display: 'inline-block', width: 5, height: 60, marginLeft: 6, background: C.white, opacity: Math.sin(t * 12) > 0 ? 1 : 0}} />}
          </div>
          <div style={{width: 110, height: 110, borderRadius: 55, background: typed ? C.coral : 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 ${40 * pulse}px rgba(255,90,95,0.8)`}}>
            <svg width={56} height={56} viewBox="0 0 64 64">
              <path d="M8 32 L56 10 L44 56 L32 36 Z" fill={C.white} />
            </svg>
          </div>
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- シーン2: 催促が相手に重なる → 返信が遅い理由 ---------------- */
const PX = CX - 120; // 相手ピクトの左端
const PY = 760; // 相手ピクトの上端

const Push: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.pushStart, B.pushEnd, 0.25);
  if (v <= 0) return null;
  const pp = pop(t, B.pushStart + 0.05, 13);
  // 「見た？」が飛んで相手に重なる
  const fly = ease(t, S.s3.start - 0.25, 0.6);
  const hit = pop(t, S.s3.start + 0.3, 9);
  // 「今すぐ答える」が相手に乗る
  const drop = interpolate(t, [Q.imasugu - 0.1, Q.imasugu + 0.35], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => x * x});
  const land = t > Q.imasugu + 0.35 ? pop(t, Q.imasugu + 0.35, 8) : 0;
  const squash = drop >= 1 ? 1 - 0.5 * Math.max(0, 1 - land) + 0.0 : 0;
  const plus = pop(t, Q.futan - 0.05, 10);
  // s4: 重なりを外し、相手は考え中 → 理由カード
  const why = ease(t, S.s4.start - 0.25, 0.5);
  const c1 = pop(t, Q.omoi - 0.1, 12);
  const c2 = pop(t, Q.zairyo - 0.1, 12);
  const think = Q.omoi - 0.3;
  const many = ease(t, Q.ooi - 0.1, 0.4);
  const py = PY - 430 * why;
  const ps = 1 - 0.3 * why;
  const fx = interpolate(fly, [0, 1], [640, PX + 150]);
  const fy = interpolate(fly, [0, 1], [1250, PY + 120]);
  return (
    <Fill style={{opacity: v}}>
      {/* 相手 */}
      <div style={{position: 'absolute', left: PX, top: py + (1 - pp) * 60, opacity: clamp01(pp * 2), transform: `scale(${ps})`, transformOrigin: '50% 0%'}}>
        <Person color="rgba(255,255,255,0.92)" squash={squash * (1 - why)} tilt={-4 * squash * (1 - why)} />
        {/* 考え中 */}
        <div style={{position: 'absolute', left: 270, top: 40, opacity: ease(t, think, 0.3)}}>
          <Dots t={t} t0={think} size={34} color={C.yellow} />
        </div>
      </div>
      {/* 「今すぐ答える」の重り */}
      <div
        style={{
          position: 'absolute',
          left: CX - 210,
          width: 420,
          top: interpolate(drop, [0, 1], [180, PY - 120]) + 30 * squash * 0.4,
          opacity: clamp01(drop * 4) * (1 - why),
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <div style={{position: 'relative', background: C.coral, borderRadius: 22, padding: '22px 34px', fontSize: 62, fontWeight: 900, color: C.white, whiteSpace: 'nowrap', boxShadow: '0 16px 40px rgba(0,0,0,0.45)'}}>
          今すぐ答える
          <div style={{position: 'absolute', right: -34, top: -40, width: 84, height: 84, borderRadius: 42, background: C.yellow, color: C.navy, fontSize: 70, lineHeight: '80px', textAlign: 'center', opacity: clamp01(plus * 2), transform: `scale(${0.4 + 0.6 * plus})`}}>
            ＋
          </div>
        </div>
      </div>
      {/* 「見た？」の吹き出し（相手側に重なる） */}
      <div style={{position: 'absolute', left: fx, top: fy, opacity: clamp01(fly * 3) * (1 - why), transform: `scale(${(0.7 + 0.5 * fly) * (1 + 0.12 * (hit - 1) * -1)})`, transformOrigin: '0% 100%'}}>
        <Bubble side="right" size={78} p={1} border={C.coral}>
          見た？
        </Bubble>
      </div>
      {/* 返信が遅い理由: 2枚のカード（字幕は出さない） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 690, display: 'flex', gap: 40, justifyContent: 'center', opacity: why}}>
        {[
          {p: c1, label: ['内容が', '重い'], icon: 'weight'},
          {p: c2, label: ['答える材料が', '揃っていない'], icon: 'pieces'},
        ].map((c, i) => (
          <div
            key={i}
            style={{
              width: 400,
              height: 560,
              borderRadius: 34,
              background: C.navy2,
              border: `5px solid ${many > 0.5 ? C.yellow : 'rgba(255,255,255,0.25)'}`,
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 36,
              opacity: clamp01(c.p * 2),
              transform: `scale(${0.6 + 0.4 * c.p})`,
            }}
          >
            {c.icon === 'weight' ? (
              <svg width={220} height={220} viewBox="0 0 100 100">
                <path d="M34 30 A16 16 0 0 1 66 30" fill="none" stroke={C.coral} strokeWidth={9} />
                <path d="M22 34 H78 L88 90 H12 Z" fill={C.coral} />
                <rect x={30} y={56} width={40} height={14} rx={7} fill="rgba(11,19,43,0.35)" />
              </svg>
            ) : (
              <svg width={220} height={220} viewBox="0 0 100 100">
                {[0, 1, 2].map((r) => (
                  <g key={r}>
                    <rect x={10} y={10 + r * 30} width={22} height={22} rx={5} fill={r === 0 ? C.emerald : 'none'} stroke={r === 0 ? C.emerald : 'rgba(255,255,255,0.55)'} strokeWidth={4} strokeDasharray={r === 0 ? undefined : '5 4'} />
                    {r === 0 && <path d="M15 21 L20 26 L28 15" fill="none" stroke={C.navy} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />}
                    <rect x={42} y={16 + r * 30} width={r === 0 ? 48 : 40} height={10} rx={5} fill={r === 0 ? C.white : 'rgba(255,255,255,0.3)'} />
                  </g>
                ))}
              </svg>
            )}
            <div style={{textAlign: 'center'}}>
              {c.label.map((l, k) => (
                <Stroked key={k} size={56} color={k === c.label.length - 1 ? C.yellow : C.white} stroke={C.navy} sw={10} style={{lineHeight: 1.25}}>
                  {l}
                </Stroked>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Fill>
  );
};

/* ---------------- シーン3: 急かさない返し＋カレンダー → 期限と「急ぎじゃない」をセット ---------------- */
const Reply3: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.replyStart, B.replyEnd, 0.25);
  if (v <= 0) return null;
  const ph = ease(t, Q.kou - 0.1, 0.3); // こう送ります: 空の吹き出し枠
  const b = pop(t, S.s6.start - 0.1, 13);
  const l1 = ease(t, S.s6.start - 0.05, 0.25);
  const l2 = ease(t, Q.ashita - 0.05, 0.25);
  const l3 = ease(t, Q.wakareba - 0.05, 0.25);
  const cal = pop(t, Q.ashita + 0.05, 12);
  const mark = ease(t, Q.ashita + 0.5, 0.3);
  // s7
  const k1 = pop(t, S.s7.start - 0.1, 11);
  const k2 = pop(t, Q.isogi - 0.05, 11);
  const set = ease(t, Q.set - 0.05, 0.4);
  const hlA = ease(t, S.s7.start - 0.1, 0.3); // 期限 → 「明日の昼までに」
  const hlB = ease(t, Q.isogi - 0.05, 0.3); // 急ぎじゃない → 「急ぎじゃないので、」
  const R = 1080 - SAFE.right + 24;
  return (
    <Fill style={{opacity: v}}>
      {/* 送る前の空の吹き出し */}
      <div style={{position: 'absolute', right: R, top: 300, width: 780, height: 330, borderRadius: 50, border: '6px dashed rgba(255,255,255,0.5)', boxSizing: 'border-box', opacity: ph * (1 - clamp01(b * 3))}} />
      {/* 返しの一言（字幕は出さない） */}
      <div style={{position: 'absolute', right: R, top: 300}}>
        <Bubble side="right" size={66} p={b} pad={[38, 46]}>
          <div style={{opacity: 0.2 + 0.8 * l1}}>
            <span style={{boxShadow: `inset 0 -26px 0 rgba(255,255,255,${0.75 * hlB})`, borderRadius: 6}}>急ぎじゃないので</span>、
          </div>
          <div style={{opacity: 0.2 + 0.8 * l2}}>
            <span style={{background: `rgba(255,230,0,${hlA})`, borderRadius: 10, padding: '0 6px', margin: '0 -6px'}}>明日の昼までに</span>
          </div>
          <div style={{opacity: 0.2 + 0.8 * l3}}>分かれば大丈夫です</div>
        </Bubble>
      </div>
      {/* カレンダー */}
      <div style={{position: 'absolute', left: CX - 175, top: 730, opacity: clamp01(cal * 2), transform: `scale(${(0.6 + 0.4 * cal) * (1 - 0.18 * set)})`, transformOrigin: '50% 0%'}}>
        <Calendar w={350} mark={mark} />
      </div>
      {/* 期限 ＋ 急ぎじゃない = セット */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1180 - 40 * set, display: 'flex', justifyContent: 'center'}}>
        <div style={{position: 'relative', display: 'flex', alignItems: 'center', gap: 22, padding: '34px 34px 30px', borderRadius: 40, border: `6px solid rgba(255,230,0,${set})`, background: `rgba(255,230,0,${0.08 * set})`}}>
          <div style={{opacity: clamp01(k1 * 2), transform: `scale(${0.5 + 0.5 * k1})`}}>
            <Chip bg={C.yellow} size={62}>
              期限
            </Chip>
          </div>
          <div style={{fontSize: 70, fontWeight: 900, color: C.white, opacity: clamp01(k2 * 2)}}>＋</div>
          <div style={{opacity: clamp01(k2 * 2), transform: `scale(${0.5 + 0.5 * k2})`}}>
            <Chip bg={C.white} size={62}>
              急ぎじゃない
            </Chip>
          </div>
          <div style={{position: 'absolute', left: '50%', top: -36, transform: `translateX(-50%) scale(${0.5 + 0.5 * set})`, opacity: set}}>
            <Chip bg={C.yellow} size={44}>
              セット
            </Chip>
          </div>
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- シーン4: 相手が朝／昼／夜から答える時刻を選ぶ ---------------- */
const SLOTS: {k: '夜' | '朝' | '昼'; sub: string}[] = [
  {k: '夜', sub: '今夜'},
  {k: '朝', sub: '明日'},
  {k: '昼', sub: '明日'},
];
const Choose: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.chooseStart, B.chooseEnd, 0.25);
  if (v <= 0) return null;
  const pp = pop(t, B.chooseStart + 0.05, 13);
  const axis = ease(t, B.chooseStart + 0.1, 0.5);
  const y = 1080;
  const x0 = SAFE.left + 50;
  const x1 = SAFE.right - 50;
  const sx = (i: number) => x0 + 190 + i * ((x1 - x0 - 330) / 2); // 最後の枠と旗が右160pxに入らないように
  // 選択カーソル: 夜→朝→昼→朝 と動いて止まる
  const hop = interpolate(t, [Q.jikoku - 0.1, Q.erabe - 0.1, Q.erabe + 0.4, S.s8.end + 0.2], [0, 1, 2, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => x});
  const cur = interpolate(hop, [0, 1, 2], [sx(0), sx(1), sx(2)]);
  const curP = ease(t, Q.jikoku - 0.2, 0.25);
  const lineToX = cur;
  return (
    <Fill style={{opacity: v}}>
      {/* 相手（選ぶ側） */}
      <div style={{position: 'absolute', left: CX - 110, top: 330 + (1 - pp) * 60, opacity: clamp01(pp * 2)}}>
        <Person color="rgba(255,255,255,0.92)" size={0.92} />
      </div>
      {/* 相手から選んだ時刻への線 */}
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: curP}}>
        <path d={`M${CX} 690 Q ${CX} ${y - 220} ${lineToX} ${y - 120}`} fill="none" stroke={C.emerald} strokeWidth={8} strokeDasharray="4 18" strokeLinecap="round" />
      </svg>
      {/* 時間軸: 今 → 今夜 → 明日朝 → 明日昼（期限） */}
      <div style={{position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', opacity: axis}}>
        <div style={{position: 'absolute', left: x0, top: y - 5, width: (sx(2) + 110 - x0) * axis, height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.5)'}} />
        <div style={{position: 'absolute', left: x0 - 14, top: y - 14, width: 28, height: 28, borderRadius: 14, background: C.white}} />
        <div style={{position: 'absolute', left: x0 - 40, width: 80, top: y + 34, textAlign: 'center', fontSize: 44, fontWeight: 900, color: C.white}}>今</div>
        {/* 期限の旗 */}
        <div style={{position: 'absolute', left: sx(2) + 100, top: y - 78, opacity: ease(t, B.chooseStart + 0.4, 0.3)}}>
          <Flag size={80} />
        </div>
      </div>
      {SLOTS.map((s, i) => {
        const p = pop(t, B.chooseStart + 0.25 + i * 0.15, 12);
        const near = clamp01(1 - Math.abs(hop - i));
        const chk = pop(t, Q.erabe + 0.15 + i * 0.22, 11);
        return (
          <div key={s.k} style={{position: 'absolute', left: sx(i) - 95, top: y - 95, width: 190, opacity: clamp01(p * 2), transform: `scale(${(0.5 + 0.5 * p) * (1 + 0.12 * near)})`}}>
            <div
              style={{
                width: 190,
                height: 190,
                borderRadius: 95,
                background: C.navy2,
                border: `7px solid ${near > 0.5 ? C.emerald : 'rgba(255,255,255,0.35)'}`,
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: near > 0.5 ? '0 0 40px rgba(0,209,178,0.5)' : 'none',
              }}
            >
              <TimeIcon kind={s.k} size={84} color={s.k === '夜' ? C.white : C.yellow} />
              <div style={{fontSize: 50, fontWeight: 900, color: C.white, lineHeight: 1.1}}>{s.k}</div>
            </div>
            <div style={{textAlign: 'center', marginTop: 14, fontSize: 40, fontWeight: 700, color: C.dim}}>{s.sub}</div>
            <div style={{position: 'absolute', right: -6, top: -10}}>
              <Check size={70} p={chk} />
            </div>
          </div>
        );
      })}
      {/* カーソル */}
      <div style={{position: 'absolute', left: cur - 30, top: y - 190, opacity: curP}}>
        <svg width={60} height={60} viewBox="0 0 60 60">
          <path d="M30 56 L8 22 H52 Z" fill={C.emerald} />
        </svg>
      </div>
    </Fill>
  );
};

/* ---------------- シーン5: まとめ＋チャンネル登録 ---------------- */
const Summary: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sumStart, END + 1, 0.3);
  if (v <= 0) return null;
  const m0 = pop(t, S.s9.start - 0.1, 12);
  const m1 = pop(t, Q.k_aite + 0.1, 12);
  const m2 = pop(t, Q.k_erabe + 0.05, 10);
  const fig = ease(t, Q.kimari - 0.2, 0.4);
  const dots = (k: number) => pop(t, Q.kimari + 0.1 + k * 0.18, 11);
  const cta = pop(t, B.cta, 12);
  const tap = t > B.cta + 1.0 ? Math.max(0, Math.sin((t - B.cta - 1.0) * 5)) : 0;
  return (
    <Fill style={{opacity: v}}>
      {/* まとめの一文（字幕は出さない） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 300, textAlign: 'center'}}>
        <div style={{opacity: clamp01(m0 * 2), transform: `translateY(${(1 - m0) * 30}px)`}}>
          <Stroked size={76} color={C.white} stroke={C.navy} sw={14} style={{display: 'inline-block'}}>
            距離は
          </Stroked>
        </div>
        <div style={{marginTop: 26, opacity: clamp01(m1 * 2), transform: `translateY(${(1 - m1) * 40}px)`}}>
          <Stroked size={100} color={C.white} stroke={C.navy} sw={18} style={{display: 'inline-block'}}>
            答える時刻を
          </Stroked>
        </div>
        <div style={{marginTop: 14, opacity: clamp01(m2 * 2), transform: `scale(${0.6 + 0.4 * m2})`}}>
          <Stroked size={146} color={C.yellow} stroke={C.navy} sw={28} style={{display: 'inline-block', filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            選べる距離
          </Stroked>
        </div>
      </div>
      {/* 図: 自分 ↔ 相手の間に、選べる3つの時刻 */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 850, height: 300, opacity: fig}}>
        <div style={{position: 'absolute', left: 30, top: 40}}>
          <Person color="rgba(255,255,255,0.92)" size={0.62} />
        </div>
        <div style={{position: 'absolute', right: 30, top: 40}}>
          <Person color={C.emerald} size={0.62} />
        </div>
        <svg width={CW} height={300} style={{position: 'absolute', left: 0, top: 0}}>
          <path d={`M200 ${236} H${CW - 200}`} stroke="rgba(255,255,255,0.6)" strokeWidth={8} strokeLinecap="round" />
          <path d={`M222 216 L196 236 L222 256 M${CW - 222} 216 L${CW - 196} 236 L${CW - 222} 256`} fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div style={{position: 'absolute', left: 0, width: '100%', top: 80, display: 'flex', justifyContent: 'center', gap: 26}}>
          {(['夜', '朝', '昼'] as const).map((k, i) => {
            const p = dots(i);
            return (
              <div key={k} style={{width: 110, height: 110, borderRadius: 55, background: C.navy2, border: `6px solid ${C.emerald}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: clamp01(p * 2), transform: `scale(${0.5 + 0.5 * p})`}}>
                <TimeIcon kind={k} size={64} color={k === '夜' ? C.white : C.yellow} />
              </div>
            );
          })}
        </div>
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

export const Reply: React.FC = () => {
  useFonts(ALL_TEXT);
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={t} />
      <Hook t={t} />
      <Push t={t} />
      <Reply3 t={t} />
      <Choose t={t} />
      <Summary t={t} />
      <Subtitles t={t} />
      <Audio src={staticFile('narration4.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル ---------------- */
export const ReplyThumb: React.FC = () => {
  useFonts('返信を急かさない返し見た？急ぎじゃないので、');
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      {/* 吹き出しモチーフ: 催促（×）→ 急かさない返し */}
      <div style={{position: 'absolute', right: 150, top: 300, transform: 'rotate(3deg)', display: 'flex', alignItems: 'center', gap: 30}}>
        <svg width={110} height={110} viewBox="0 0 64 64">
          <circle cx={32} cy={32} r={30} fill={C.coral} />
          <path d="M21 21 L43 43 M43 21 L21 43" stroke={C.white} strokeWidth={8} strokeLinecap="round" />
        </svg>
        <Bubble side="right" size={120} p={1} border={C.coral}>
          見た？
        </Bubble>
      </div>
      <div style={{position: 'absolute', right: 150, top: 1380, transform: 'rotate(-2deg)', display: 'flex', alignItems: 'center', gap: 24}}>
        <Check size={100} />
        <Bubble side="right" size={80} p={1}>
          急ぎじゃないので、
        </Bubble>
      </div>
      {/* タイトル */}
      <div style={{position: 'absolute', top: 590, width: '100%', textAlign: 'center'}}>
        <Stroked size={180} color={C.white} stroke="#000" sw={32} style={{display: 'inline-block'}}>
          返信を
        </Stroked>
        <div style={{transform: 'rotate(-4deg)', marginTop: 10}}>
          <Stroked size={176} color={C.yellow} stroke="#000" sw={36} style={{display: 'inline-block'}}>
            急かさない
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
