// コミュラボ Shorts 9本目「頼みごとを断られにくくする一言」
// 実写・外部画像・AI人物なし。人型ピクト・吹き出し・時計・箱はすべてコード描画。
// タイムライン（文・字幕・キューの時刻）は voice/synth.py が書き出す timeline9.json から読む。
// 構成: 答え先出し(s1) → 場面圧縮: 「ちょっと手伝って」で相手が重さを測れず困る(s2)
//      → 返し: 範囲を数字で切る(s3) → 範囲（30分）＋代替（来週でもOK）の2つの箱(s4) → 締め(s5) → シリーズ表記・次回予告(s6-s7)
// 部品（Person/Bubble/Check/Unknown）と字幕は8本目 Apology.tsx と同じもの。テンポも8本目改訂版に合わせる。
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline9.json';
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

// テンポ: 8本目改訂版と同じ（ばね1.8倍速、イーズ0.55倍の時間）
const SPEED = 1.8;
const pop = (t: number, t0: number, damping = 11) => pop0(t0 + (t - t0) * SPEED, t0, damping);
const ease = (t: number, t0: number, d = 0.3) => ease0(t, t0, d * 0.55);
const S = Object.fromEntries(T.sentences.map((s) => [s.id, s]));
const Q = T.cues;

// 尺は音声実尺から決める（34〜40秒）
export const REQUEST_FRAMES = Math.max(34 * FPS, Math.min(40 * FPS, Math.ceil((T.audio_duration + 0.9) * FPS)));
const END = REQUEST_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  openEnd: S.s1.end + 0.15,
  sceneStart: S.s1.end + 0.05,
  sceneEnd: S.s3.start + 0.05,
  askStart: S.s3.start - 0.1,
  askEnd: S.s4.end + 1.0,
  sumStart: S.s4.end + 0.9,
  sumEnd: S.s5.end + 1.0,
  endStart: S.s5.end + 0.9,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  '頼みごとを断られにくくする一言30分だけお願いできますかちょっと手伝って時間作業量？範囲代替資料の確認難しければ来週でもOK頼みごとは範囲を切って断る道も置く迷う瞬間の返し#9次回相手が怒っている時の最初の一言';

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

/** 中身が分からない箱（点線・コーラル） */
const Unknown: React.FC<{label: string; p: number; wob: number}> = ({label, p, wob}) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 18,
      padding: '16px 30px',
      borderRadius: 26,
      border: `6px dashed ${C.coral}`,
      background: 'rgba(11,19,43,0.6)',
      opacity: clamp01(p * 2),
      transform: `scale(${0.5 + 0.5 * p}) rotate(${Math.sin(wob * Math.PI * 4) * 4 * (1 - wob)}deg)`,
      transformOrigin: '0% 50%',
    }}
  >
    <span style={{fontSize: 56, fontWeight: 900, color: C.white}}>{label}</span>
    <span style={{fontSize: 70, fontWeight: 900, color: C.coral}}>？</span>
  </div>
);

/** 時計（30分＝半周の扇がイエローで塗られる）。p は扇の伸び 0→1 */
const Clock: React.FC<{size: number; p?: number; style?: React.CSSProperties}> = ({size, p = 1, style}) => {
  const a = Math.PI * clamp01(p); // 0〜180度（30分）
  const x = 50 + 40 * Math.sin(a);
  const y = 50 - 40 * Math.cos(a);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{flexShrink: 0, ...style}}>
      <circle cx={50} cy={50} r={46} fill={C.white} stroke={C.navy} strokeWidth={5} />
      {p > 0.01 && <path d={`M50 50 L50 10 A40 40 0 ${a > Math.PI ? 1 : 0} 1 ${x} ${y} Z`} fill={C.yellow} />}
      {[0, 1, 2, 3].map((k) => (
        <rect key={k} x={48} y={6} width={4} height={9} rx={2} fill={C.navy} transform={`rotate(${k * 90} 50 50)`} />
      ))}
      <path d={`M50 50 L${50 + 34 * Math.sin(a)} ${50 - 34 * Math.cos(a)}`} stroke={C.navy} strokeWidth={6} strokeLinecap="round" />
      <path d="M50 50 L50 26" stroke={C.navy} strokeWidth={7} strokeLinecap="round" />
      <circle cx={50} cy={50} r={6} fill={C.navy} />
    </svg>
  );
};

/** カレンダー（来週の欄に矢印で移る） */
const Calendar: React.FC<{size: number; p?: number}> = ({size, p = 1}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{flexShrink: 0, overflow: 'visible'}}>
    <rect x={6} y={14} width={88} height={80} rx={12} fill={C.white} stroke={C.navy} strokeWidth={5} />
    <rect x={6} y={14} width={88} height={22} rx={10} fill={C.emerald} />
    <rect x={24} y={6} width={8} height={18} rx={4} fill={C.navy} />
    <rect x={68} y={6} width={8} height={18} rx={4} fill={C.navy} />
    {[0, 1, 2, 3].map((c) =>
      [0, 1].map((r) => <rect key={`${c}-${r}`} x={16 + c * 19} y={46 + r * 22} width={13} height={13} rx={3} fill={r === 1 && c === 2 ? C.emerald : C.navy3} opacity={r === 1 && c === 2 ? 1 : 0.5} />)
    )}
    <path
      d="M28 52 C 40 70, 50 72, 60 74"
      fill="none"
      stroke={C.coral}
      strokeWidth={5}
      strokeLinecap="round"
      strokeDasharray="60"
      strokeDashoffset={60 * (1 - clamp01(p))}
    />
  </svg>
);

/** 重さの分からない重り（コーラルの「？」） */
const Weight: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size * 0.9} viewBox="0 0 100 90" style={{overflow: 'visible'}}>
    <path d="M36 22 C 36 6, 64 6, 64 22" fill="none" stroke={C.navy3} strokeWidth={8} />
    <path d="M22 22 H78 L94 86 H6 Z" fill={C.navy3} stroke="rgba(255,255,255,0.5)" strokeWidth={3} strokeLinejoin="round" />
    <text x={50} y={74} textAnchor="middle" fontSize={50} fontWeight={900} fill={C.coral} fontFamily={FONT}>
      ？
    </text>
  </svg>
);

/* ---------------- シーン1: 答えを先に出す（0フレーム目から「30分だけ」を表示） ---------------- */
const Open: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, -1, B.openEnd, 0.12);
  if (v <= 0) return null;
  const hl = pop(t, Q.sanju - 0.05, 10);
  const ck = ease(t, Q.sanju, 0.9);
  const ob = pop(t, Q.onegai - 0.05, 11);
  return (
    <Fill style={{opacity: v}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 290, textAlign: 'center'}}>
        <Stroked size={56} color={C.white} stroke={C.navy} sw={11} style={{display: 'inline-block'}}>
          頼みごとを断られにくくする一言
        </Stroked>
      </div>
      {/* 最初のフレームで「30分だけ」と分かる見出し */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 410, textAlign: 'center'}}>
        <div style={{display: 'inline-block', transform: `scale(${1 + 0.1 * Math.sin(Math.PI * clamp01(hl))})`}}>
          <Stroked size={190} color={C.yellow} stroke={C.navy} sw={32} style={{filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            30分だけ
          </Stroked>
        </div>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 650, textAlign: 'center'}}>
        <div style={{display: 'inline-block', transform: `scale(${1 + 0.06 * Math.sin(Math.PI * clamp01(ob))})`}}>
          <Stroked size={100} color={C.white} stroke={C.navy} sw={18}>
            お願いできますか
          </Stroked>
        </div>
      </div>
      {/* 相手（白）と自分（エメラルド）。自分の吹き出しは時計＋30分 */}
      <div style={{position: 'absolute', left: SAFE.left + 60, top: 1190}}>
        <Person color="rgba(255,255,255,0.92)" size={0.6} />
      </div>
      <div style={{position: 'absolute', left: SAFE.right - 60 - 144, top: 1190}}>
        <Person color={C.emerald} size={0.6} />
      </div>
      <div style={{position: 'absolute', right: 1080 - SAFE.right + 20, top: 960}}>
        <Bubble side="right" size={78} p={1} pad={[20, 40]}>
          <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
            <Clock size={96} p={0.25 + 0.75 * ck} />
            30分
          </div>
        </Bubble>
      </div>
    </Fill>
  );
};

/* ---------------- シーン2: 場面圧縮（「ちょっと手伝って」→ 相手は重さが分からず困る） ---------------- */
const SELF_X = SAFE.right - 144 - 10;
const Scene: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sceneStart, B.sceneEnd, 0.12);
  if (v <= 0) return null;
  const me = pop(t, S.s2.start - 0.3, 13);
  const ask = pop(t, S.s2.start - 0.05, 11);
  const pa = pop(t, Q.tanomu, 13);
  // 「相手は」で重りが落ちてくる → 「どれくらい重いか」で大きさが定まらない
  const wt = pop(t, Q.aite + 0.05, 9);
  const unsure = t > Q.omoi ? Math.sin((t - Q.omoi) * 9) * 0.18 * clamp01((t - Q.omoi) * 3) : 0;
  const u1 = pop(t, Q.omoi - 0.05, 11);
  const u2 = pop(t, Q.omoi + 0.25, 11);
  const wob = ease(t, Q.wakaranai, 0.9);
  // 「返事を」で相手の「…」。返事が出ないまま相手が縮み、汗が落ちる
  const re = pop(t, Q.henji - 0.05, 11);
  const squash = ease(t, Q.henji + 0.3, 0.5) * 0.6 + ease(t, S.s2.end, 0.6) * 0.4;
  const drop = (k: number) => clamp01((t - (Q.henji + 0.5 + k * 0.3)) / 0.6);
  const dots = (k: number) => (t > Q.henji ? 0.35 + 0.65 * (Math.floor((t - Q.henji) * 4) % 3 === k ? 1 : 0) : 0.35);

  return (
    <Fill style={{opacity: v}}>
      {/* 自分（エメラルド）と「ちょっと手伝って」（字幕は出さず吹き出しで見せる） */}
      <div style={{position: 'absolute', left: SELF_X, top: 300 + (1 - me) * 40, opacity: clamp01(me * 2)}}>
        <Person color={C.emerald} size={0.6} />
      </div>
      <div style={{position: 'absolute', right: 1080 - SELF_X + 10, top: 330}}>
        <Bubble side="right" size={70} p={ask} pad={[26, 40]}>
          ちょっと手伝って
        </Bubble>
      </div>
      {/* 時間も作業量も分からない */}
      <div style={{position: 'absolute', left: SAFE.left + 10, top: 600, display: 'flex', flexDirection: 'column', gap: 30}}>
        <Unknown label="時間" p={u1} wob={wob} />
        <Unknown label="作業量" p={u2} wob={wob} />
      </div>
      {/* 重さの分からない重り（相手の上で大きさが揺れる） */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.left + 330,
          top: 880 - (1 - wt) * 260,
          opacity: clamp01(wt * 2),
          transform: `scale(${1 + unsure})`,
          transformOrigin: '50% 100%',
        }}
      >
        <Weight size={190} />
      </div>
      {/* 相手（白） */}
      <div style={{position: 'absolute', left: SAFE.left + 30, top: 1180 + (1 - pa) * 40, opacity: clamp01(pa * 2)}}>
        <Person color="rgba(255,255,255,0.92)" size={0.6} squash={squash} />
        {[0, 1].map((k) => (
          <svg key={k} width={34} height={46} viewBox="0 0 34 46" style={{position: 'absolute', left: k ? 150 : -20, top: 20 + 70 * drop(k), opacity: drop(k) > 0 ? 1 - drop(k) * 0.8 : 0}}>
            <path d="M17 2 C 26 18 32 26 32 32 A15 15 0 0 1 2 32 C 2 26 8 18 17 2 Z" fill={C.coral} />
          </svg>
        ))}
      </div>
      {/* 返事に詰まる「…」 */}
      <div style={{position: 'absolute', left: SAFE.left + 230, top: 1150}}>
        <Bubble side="left" size={56} p={re} pad={[26, 36]}>
          <div style={{display: 'flex', gap: 16, padding: '10px 0'}}>
            {[0, 1, 2].map((k) => (
              <div key={k} style={{width: 24, height: 24, borderRadius: 12, background: C.navy3, opacity: dots(k)}} />
            ))}
          </div>
        </Bubble>
      </div>
    </Fill>
  );
};

/* ---------------- シーン3: 返し（範囲を数字で切る → 範囲＋代替の2つの箱） ---------------- */
const BAR_W = CW - 40;
const CUT = 0.36; // 切る位置（バーの左から）
const BOX_W = (CW - 40 - 30) / 2;
const Ask: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.askStart, B.askEnd, 0.12);
  if (v <= 0) return null;
  // s3: 「？」まで続く頼みごとのバー → 「数字で」で目盛り → 「切ります」で切れて左が「30分」になる
  const bar = ease(t, B.askStart + 0.05, 0.5);
  const tick = ease(t, Q.suuji, 0.4);
  const cutLine = ease(t, Q.kiru + 0.05, 0.3);
  const fill = ease(t, Q.kiru + 0.2, 0.4);
  const rest = ease(t, Q.kiru + 0.35, 0.5);
  // s4: 2つの箱が並ぶ
  const b1 = pop(t, S.s4.start - 0.05, 12);
  const l30 = pop(t, Q.b1_30 + 0.05, 10);
  const ck = ease(t, Q.b1_30 + 0.1, 0.9);
  const b2 = pop(t, Q.b2 - 0.05, 12);
  const l2 = pop(t, Q.raishu - 0.05, 10);
  const cal = ease(t, Q.raishu + 0.1, 0.8);
  // s4 の後の間: 相手が出て、どちらも選べる（両方の箱が光る）
  const pa = pop(t, S.s4.end + 0.05, 13);
  const ar = ease(t, S.s4.end + 0.2, 0.4);
  const ok = pop(t, S.s4.end + 0.45, 10);
  const glow = Math.sin(Math.PI * clamp01((t - S.s4.end - 0.3) / 0.6));

  const box = (p: number, border: string): React.CSSProperties => ({
    width: BOX_W,
    height: 500,
    background: C.navy2,
    border: `5px solid ${border}`,
    borderRadius: 30,
    padding: '22px 22px 26px',
    boxSizing: 'border-box',
    opacity: clamp01(p * 2),
    transform: `translateY(${(1 - p) * 40}px) scale(${0.85 + 0.15 * p})`,
    boxShadow: `0 0 ${44 * Math.max(0, glow)}px ${border}, 0 16px 40px rgba(0,0,0,0.4)`,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 14,
  });

  return (
    <Fill style={{opacity: v}}>
      {/* 範囲のバー（s3）。s4では上に残して「30分」の区間を示す */}
      <div style={{position: 'absolute', left: SAFE.left + 20, top: 320, width: BAR_W, height: 120, opacity: bar}}>
        {/* 切られる前のバー（右に「？」） */}
        <div
          style={{
            position: 'absolute',
            left: BAR_W * CUT,
            top: 0,
            width: BAR_W * (1 - CUT),
            height: '100%',
            borderRadius: '0 30px 30px 0',
            border: `6px dashed ${C.coral}`,
            borderLeft: 'none',
            boxSizing: 'border-box',
            background: 'rgba(255,255,255,0.06)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            paddingRight: 30,
            opacity: 1 - 0.75 * rest,
            transform: `translateX(${rest * 30}px)`,
          }}
        >
          <span style={{fontSize: 80, fontWeight: 900, color: C.coral}}>？</span>
        </div>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: BAR_W * CUT,
            height: '100%',
            borderRadius: '30px 0 0 30px',
            border: `6px ${fill > 0.5 ? 'solid' : 'dashed'} ${fill > 0.5 ? C.yellow : C.coral}`,
            borderRight: 'none',
            boxSizing: 'border-box',
            background: `rgba(255,230,0,${fill})`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span style={{fontSize: 70, fontWeight: 900, color: C.navy, opacity: fill, transform: `scale(${0.6 + 0.4 * fill})`}}>30分</span>
        </div>
        {/* 数字の目盛り */}
        {[1, 2, 3, 4, 5, 6, 7, 8].map((k) => (
          <div key={k} style={{position: 'absolute', left: (BAR_W * k) / 9 - 2, top: 130, width: 4, height: 22, borderRadius: 2, background: C.white, opacity: 0.6 * clamp01(tick * 9 - k + 1)}} />
        ))}
        {/* 切れ目（イエローの線が上から下へ） */}
        <div style={{position: 'absolute', left: BAR_W * CUT - 5, top: -30, width: 10, height: 180 * cutLine, borderRadius: 5, background: C.yellow, boxShadow: `0 0 20px ${C.yellow}`}} />
      </div>

      {/* 2つの箱: 範囲（30分）＋代替（来週でもOK） */}
      <div style={{position: 'absolute', left: SAFE.left + 20, top: 540, width: CW - 40, display: 'flex', gap: 30}}>
        <div style={box(b1, C.yellow)}>
          <Chip bg={C.yellow} size={46}>
            範囲
          </Chip>
          <Clock size={150} p={0.15 + 0.85 * ck} />
          <Stroked size={48} color={C.white} stroke={C.navy} sw={8}>
            資料の確認
          </Stroked>
          <div style={{opacity: clamp01(l30 * 2), transform: `scale(${0.5 + 0.5 * l30})`}}>
            <Stroked size={76} color={C.yellow} stroke={C.navy} sw={14}>
              30分だけ
            </Stroked>
          </div>
        </div>
        <div style={box(b2, C.emerald)}>
          <Chip bg={C.emerald} size={46}>
            代替
          </Chip>
          <Calendar size={150} p={cal} />
          <div style={{opacity: clamp01(l2 * 2)}}>
            <Stroked size={48} color={C.white} stroke={C.navy} sw={8}>
              難しければ
            </Stroked>
          </div>
          <div style={{opacity: clamp01(l2 * 2), transform: `scale(${0.5 + 0.5 * l2})`}}>
            <Stroked size={66} color={C.emerald} stroke={C.navy} sw={12}>
              来週でもOK
            </Stroked>
          </div>
        </div>
      </div>

      {/* 相手（白）: どちらでも返事ができる */}
      <div style={{position: 'absolute', left: SAFE.left + CW / 2 - 54, top: 1150 + (1 - pa) * 40, opacity: clamp01(pa * 2)}}>
        <Person color="rgba(255,255,255,0.92)" size={0.45} />
        <div style={{position: 'absolute', left: 130, top: 0}}>
          <Check size={80} p={ok} />
        </div>
      </div>
      {[-1, 1].map((d) => (
        <svg key={d} width={160} height={110} viewBox="0 0 160 110" style={{position: 'absolute', left: SAFE.left + CW / 2 - 80 + d * 150, top: 1050, opacity: ar, transform: `scaleX(${d})`}}>
          <path d="M20 100 C 60 90, 110 60, 130 14 M106 22 L132 10 L140 38" fill="none" stroke={C.yellow} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="220" strokeDashoffset={220 * (1 - ar)} />
        </svg>
      ))}
    </Fill>
  );
};

/* ---------------- シーン4: 締め（頼みごとは、範囲を切って、断る道も置く） ---------------- */
const Summary: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sumStart, B.sumEnd, 0.12);
  if (v <= 0) return null;
  const m0 = pop(t, B.sumStart + 0.05, 12);
  const m1 = pop(t, Q.m_hanni + 0.05, 10);
  const m2 = pop(t, Q.m_michi + 0.05, 10);
  const ck = ease(t, Q.m_hanni + 0.1, 0.8);
  const cal = ease(t, Q.m_michi + 0.15, 0.8);
  // s5 の後の間: 2つの印が順に光る
  const g1 = Math.sin(Math.PI * clamp01((t - S.s5.end) / 0.5));
  const g2 = Math.sin(Math.PI * clamp01((t - S.s5.end - 0.35) / 0.5));
  const row = (p: number, icon: React.ReactNode, text: string, color: string, g: number) => (
    <div style={{display: 'flex', alignItems: 'center', gap: 26, opacity: clamp01(p * 2), transform: `scale(${0.6 + 0.4 * p})`, transformOrigin: '0% 50%'}}>
      <div style={{borderRadius: 30, padding: 12, background: C.navy2, border: `5px solid ${color}`, boxShadow: `0 0 ${46 * Math.max(0, g)}px ${color}`}}>{icon}</div>
      <Stroked size={110} color={color} stroke={C.navy} sw={22} style={{filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
        {text}
      </Stroked>
    </div>
  );
  return (
    <Fill style={{opacity: v}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 320, textAlign: 'center', opacity: clamp01(m0 * 2), transform: `translateY(${(1 - m0) * 30}px)`}}>
        <Stroked size={110} color={C.white} stroke={C.navy} sw={20} style={{display: 'inline-block'}}>
          頼みごとは
        </Stroked>
      </div>
      <div style={{position: 'absolute', left: SAFE.left + 10, top: 560, display: 'flex', flexDirection: 'column', gap: 60}}>
        {row(m1, <Clock size={130} p={0.15 + 0.85 * ck} />, '範囲を切って', C.yellow, g1)}
        {row(m2, <Calendar size={130} p={cal} />, '断る道も置く', C.emerald, g2)}
      </div>
    </Fill>
  );
};

/* ---------------- シーン5: シリーズ表記＋次回予告（末尾） ---------------- */
const EndCard: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.endStart, END + 1, 0.12);
  if (v <= 0) return null;
  const sr = pop(t, B.endStart, 12);
  const no = pop(t, S.s6.start + 0.6, 9);
  const nx = pop(t, S.s7.start - 0.1, 12);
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
            #9
          </Chip>
        </div>
      </div>
      {/* 次回予告（字幕は出さない） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 560, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26}}>
        <div style={{opacity: clamp01(nx * 2), transform: `scale(${0.5 + 0.5 * nx})`}}>
          <Chip bg={C.emerald} size={58}>
            次回
          </Chip>
        </div>
        <div style={{opacity: clamp01(nt * 2), transform: `translateY(${(1 - nt) * 40}px)`, textAlign: 'center'}}>
          <Stroked size={80} color={C.white} stroke={C.navy} sw={15}>
            相手が怒っている時の
          </Stroked>
          <Stroked size={90} color={C.white} stroke={C.navy} sw={16} style={{marginTop: 10}}>
            最初の
          </Stroked>
        </div>
        <div style={{opacity: clamp01(nt * 2), transform: `scale(${0.6 + 0.4 * nt})`}}>
          <Stroked size={160} color={C.yellow} stroke={C.navy} sw={28} style={{filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            一言
          </Stroked>
        </div>
        {/* 次回のモチーフ: コーラルの吹き出し（中身は伏せる） */}
        <div style={{opacity: clamp01(nt * 2), marginTop: -6}}>
          <Bubble side="left" size={50} p={nt} pad={[24, 40]} color={C.coral}>
            <div style={{display: 'flex', gap: 18, padding: '8px 0'}}>
              {[0, 1, 2].map((k) => (
                <div key={k} style={{width: 22, height: 22, borderRadius: 11, background: C.navy}} />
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

export const Request: React.FC = () => {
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
      <Audio src={staticFile('narration9.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル ---------------- */
export const RequestThumb: React.FC = () => {
  useFonts('頼みごとを断られにくくする一言ちょっと手伝って？30分だけ');
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      {/* 吹き出しモチーフ: 上「ちょっと手伝って？」（白・薄め、重さが分からない） → 下「30分だけ」（エメラルド＋時計） */}
      <div style={{position: 'absolute', left: 90, top: 300, opacity: 0.72, transform: 'rotate(-4deg)', display: 'flex', alignItems: 'center', gap: 20}}>
        <Bubble side="left" size={68} p={1} pad={[20, 40]}>
          ちょっと手伝って
        </Bubble>
        <span style={{fontSize: 120, fontWeight: 900, color: C.coral, WebkitTextStroke: `10px ${C.navy}`, paintOrder: 'stroke fill'}}>？</span>
      </div>
      <div style={{position: 'absolute', right: 180, top: 1360, transform: 'rotate(-2deg)'}}>
        <Bubble side="right" size={92} p={1} pad={[26, 46]}>
          <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
            <Clock size={120} />
            30分だけ
          </div>
        </Bubble>
      </div>
      {/* タイトル */}
      <div style={{position: 'absolute', top: 620, width: '100%', textAlign: 'center'}}>
        <Stroked size={130} color={C.white} stroke="#000" sw={26} style={{display: 'inline-block'}}>
          頼みごとを
        </Stroked>
        <div style={{marginTop: 14}}>
          <Stroked size={116} color={C.white} stroke="#000" sw={24} style={{display: 'inline-block'}}>
            断られにくくする
          </Stroked>
        </div>
        <div style={{transform: 'rotate(-4deg)', marginTop: 20}}>
          <Stroked size={250} color={C.yellow} stroke="#000" sw={44} style={{display: 'inline-block'}}>
            一言
          </Stroked>
        </div>
      </div>
    </AbsoluteFill>
  );
};
