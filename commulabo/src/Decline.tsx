// コミュラボ Shorts 1本目「「空いてる？」に即答しない返し」
// 実写・外部画像・人物なし。吹き出し・カード・図解はすべてコード描画。
// タイムライン（文・字幕・キューの時刻）は voice/synth.py が書き出す timeline.json から読む。
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline.json';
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

// 尺は音声実尺から決める: ナレーション終了後にCTAを約4.3秒残す（40〜48秒に収める）
export const DECLINE_FRAMES = Math.max(40 * FPS, Math.min(48 * FPS, Math.ceil((T.audio_duration + 4.3) * FPS)));
const END = DECLINE_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  hookEnd: S.s2.start - 0.15,
  whyStart: S.s2.start - 0.35,
  whyEnd: S.s4.start - 0.1,
  ansStart: S.s4.start - 0.3,
  ansEnd: S.s6.start - 0.1,
  dgStart: S.s6.start - 0.3,
  dgEnd: S.s8.start - 0.1,
  sumStart: S.s8.start - 0.3,
  cta: S.s9.end + 0.25,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  '今日このあと、空いてる？はい即答しない予定体力未確認確認して、10分後に返事します保留期限＋相手待てるあなた行く代案断る確認してから答える方が、約束を守れるチャンネル登録断り方月火水木金土日→✓';

/* ---------------- アイコン ---------------- */

const Check: React.FC<{p: number; size?: number; color?: string}> = ({p, size = 64, color = C.emerald}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink: 0, transform: `scale(${0.6 + 0.4 * clamp01(p)})`, opacity: clamp01(p * 3)}}>
    <circle cx={32} cy={32} r={30} fill={color} />
    <path d="M18 33 L28 43 L47 22" fill="none" stroke={C.navy} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={50} strokeDashoffset={50 * (1 - clamp01(p))} />
  </svg>
);

const Cross: React.FC<{size?: number; color?: string}> = ({size = 64, color = C.coral}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink: 0}}>
    <circle cx={32} cy={32} r={30} fill={color} />
    <path d="M21 21 L43 43 M43 21 L21 43" stroke={C.white} strokeWidth={8} strokeLinecap="round" />
  </svg>
);

/** 代案: 入れ替え矢印 */
const Swap: React.FC<{size?: number; color?: string}> = ({size = 64, color = C.yellow}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink: 0}}>
    <circle cx={32} cy={32} r={30} fill={color} />
    <path d="M16 25 H46 M38 17 L46 25 L38 33" fill="none" stroke={C.navy} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M48 41 H18 M26 33 L18 41 L26 49" fill="none" stroke={C.navy} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** 時計（sweep: 0→1 で針と扇形が進む） */
const Clock: React.FC<{size: number; sweep?: number; color?: string; label?: string}> = ({size, sweep = 0, color = C.emerald, label}) => {
  const a = sweep * Math.PI * 2;
  const r = 40;
  const x = 50 + r * Math.sin(a);
  const y = 50 - r * Math.cos(a);
  const large = sweep > 0.5 ? 1 : 0;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{flexShrink: 0, overflow: 'visible'}}>
      <circle cx={50} cy={50} r={46} fill={C.navy2} stroke={C.white} strokeWidth={5} />
      {sweep > 0.001 && sweep < 0.999 && <path d={`M50 50 L50 ${50 - r} A${r} ${r} 0 ${large} 1 ${x} ${y} Z`} fill={color} opacity={0.85} />}
      {sweep >= 0.999 && <circle cx={50} cy={50} r={r} fill={color} opacity={0.85} />}
      {Array.from({length: 12}).map((_, i) => {
        const b = (i / 12) * Math.PI * 2;
        return <line key={i} x1={50 + 38 * Math.sin(b)} y1={50 - 38 * Math.cos(b)} x2={50 + 43 * Math.sin(b)} y2={50 - 43 * Math.cos(b)} stroke="rgba(255,255,255,0.6)" strokeWidth={2.5} />;
      })}
      <line x1={50} y1={50} x2={50 + 34 * Math.sin(a)} y2={50 - 34 * Math.cos(a)} stroke={C.white} strokeWidth={5} strokeLinecap="round" />
      <line x1={50} y1={50} x2={50} y2={28} stroke={C.white} strokeWidth={6} strokeLinecap="round" />
      <circle cx={50} cy={50} r={5} fill={C.white} />
      {label && (
        <text x={50} y={122} textAnchor="middle" fontSize={22} fontWeight={900} fill={C.white} fontFamily={FONT}>
          {label}
        </text>
      )}
    </svg>
  );
};

/** カレンダー（文字は曜日のみ。予定はバー表現） */
const Calendar: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{flexShrink: 0}}>
    <rect x={8} y={14} width={84} height={78} rx={10} fill="#F5F7FF" />
    <rect x={8} y={14} width={84} height={20} rx={10} fill={C.emerald} />
    <rect x={8} y={26} width={84} height={8} fill={C.emerald} />
    <rect x={24} y={6} width={8} height={18} rx={4} fill={C.navy3} />
    <rect x={68} y={6} width={8} height={18} rx={4} fill={C.navy3} />
    {Array.from({length: 3}).map((_, r) =>
      Array.from({length: 5}).map((_, c) => (
        <rect key={`${r}-${c}`} x={16 + c * 14.5} y={42 + r * 15} width={10} height={10} rx={2} fill={r === 1 && c === 2 ? C.coral : 'rgba(11,19,43,0.18)'} />
      )),
    )}
  </svg>
);

/** 体力ゲージ（電池型。残量は不明として斜線＋「？」なしのグレー） */
const Gauge: React.FC<{size: number; level: number}> = ({size, level}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{flexShrink: 0}}>
    <rect x={10} y={26} width={72} height={48} rx={10} fill="none" stroke={C.white} strokeWidth={6} />
    <rect x={84} y={40} width={8} height={20} rx={3} fill={C.white} />
    <rect x={18} y={34} width={56 * level} height={32} rx={5} fill={C.yellow} />
    <line x1={18} y1={66} x2={74} y2={34} stroke="rgba(255,255,255,0.35)" strokeWidth={4} strokeDasharray="6 6" />
  </svg>
);

const Bell: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink: 0}}>
    <path d="M32 8 C20 8 16 18 16 28 V40 L10 48 H54 L48 40 V28 C48 18 44 8 32 8 Z" fill={C.yellow} />
    <circle cx={32} cy={54} r={6} fill={C.yellow} />
  </svg>
);

/** 斜めのスタンプ */
const Stamp: React.FC<{p: number; children: React.ReactNode; size?: number; color?: string}> = ({p, children, size = 60, color = C.coral}) => (
  <div
    style={{
      display: 'inline-block',
      padding: `${size * 0.12}px ${size * 0.4}px`,
      border: `${size * 0.1}px solid ${color}`,
      borderRadius: size * 0.22,
      color,
      fontSize: size,
      fontWeight: 900,
      lineHeight: 1.15,
      background: 'rgba(11,19,43,0.88)',
      transform: `rotate(-10deg) scale(${1.6 - 0.6 * p})`,
      opacity: clamp01(p * 2),
      whiteSpace: 'nowrap',
      boxShadow: `0 0 30px rgba(255,90,95,${0.35 * p})`,
    }}
  >
    {children}
  </div>
);

/* ---------------- 吹き出し ---------------- */

/** 受信の吹き出し（左・白） */
const InBubble: React.FC<{text: string; size: number; p: number; style?: React.CSSProperties}> = ({text, size, p, style}) => (
  <div style={{position: 'relative', display: 'inline-block', transformOrigin: '0% 100%', transform: `scale(${0.4 + 0.6 * p})`, opacity: clamp01(p * 2), ...style}}>
    <div
      style={{
        background: C.white,
        color: C.navy,
        fontSize: size,
        fontWeight: 900,
        padding: `${size * 0.42}px ${size * 0.6}px`,
        borderRadius: size * 0.55,
        borderBottomLeftRadius: size * 0.12,
        whiteSpace: 'nowrap',
        lineHeight: 1.2,
        boxShadow: '0 16px 40px rgba(0,0,0,0.4)',
      }}
    >
      {text}
    </div>
    <svg width={size * 0.6} height={size * 0.5} viewBox="0 0 30 25" style={{position: 'absolute', left: -size * 0.28, bottom: 0}}>
      <path d="M30 0 V25 H0 C12 22 22 14 30 0 Z" fill={C.white} />
    </svg>
  </div>
);

/** 返信入力欄（「はい」が入りかけて止まる） */
const ReplyBox: React.FC<{t: number; x: number; y: number; w: number}> = ({t, x, y, w}) => {
  const typed = t >= Q.hai + 0.22 ? 'はい' : t >= Q.hai ? 'は' : '';
  const frozen = ease(t, Q.kotaete, 0.25);
  const cursorOn = Math.floor(t * 2.4) % 2 === 0;
  const shake = frozen > 0 && frozen < 1 ? Math.sin(t * 90) * 8 * (1 - frozen) : 0;
  const h = 150;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, transform: `translateX(${shake}px)`}}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: w - h - 24,
          height: h,
          borderRadius: h / 2,
          background: 'rgba(28,37,65,0.95)',
          border: `5px solid ${frozen > 0.5 ? C.coral : 'rgba(255,255,255,0.3)'}`,
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          paddingLeft: 54,
        }}
      >
        <div style={{fontSize: 76, fontWeight: 900, color: C.white, lineHeight: 1}}>{typed}</div>
        <div style={{width: 7, height: 78, marginLeft: 6, borderRadius: 3, background: frozen > 0.5 ? C.coral : C.emerald, opacity: cursorOn ? 1 : 0.15}} />
      </div>
      {/* 送信ボタン: 止まると一時停止マークに変わる */}
      <div
        style={{
          position: 'absolute',
          right: 0,
          top: 0,
          width: h,
          height: h,
          borderRadius: h / 2,
          background: frozen > 0.5 ? C.coral : C.emerald,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `scale(${1 + 0.12 * Math.sin(frozen * Math.PI)})`,
        }}
      >
        {frozen > 0.5 ? (
          <svg width={70} height={70} viewBox="0 0 64 64">
            <rect x={14} y={10} width={13} height={44} rx={4} fill={C.white} />
            <rect x={37} y={10} width={13} height={44} rx={4} fill={C.white} />
          </svg>
        ) : (
          <svg width={74} height={74} viewBox="0 0 64 64">
            <path d="M10 32 L54 12 L42 54 L32 36 Z" fill={C.navy} />
          </svg>
        )}
      </div>
    </div>
  );
};

/* ---------------- シーン1: フック ---------------- */
const Hook: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, -1, B.hookEnd, 0.3);
  if (v <= 0) return null;
  const pb = pop(t, 0.05, 12);
  const big = pop(t, Q.komatta - 0.1, 10);
  return (
    <Fill style={{opacity: v}}>
      {/* 受信: 誘い */}
      <div style={{position: 'absolute', left: SAFE.left + 30, top: 360}}>
        <InBubble text="今日このあと、空いてる？" size={66} p={pb} />
      </div>
      {/* 大文字: 即答しない */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 640, textAlign: 'center', opacity: clamp01(big * 2), transform: `scale(${0.5 + 0.5 * big}) rotate(-3deg)`}}>
        <Stroked size={160} color={C.yellow} stroke={C.navy} sw={28} style={{display: 'inline-block', filter: 'drop-shadow(0 12px 30px rgba(0,0,0,0.5))'}}>
          即答しない
        </Stroked>
      </div>
      {/* 返信欄 */}
      <ReplyBox t={t} x={SAFE.left + 10} y={1040} w={CW - 20} />
    </Fill>
  );
};

/* ---------------- シーン2: 理由（未確認） ---------------- */
const InfoCard: React.FC<{t: number; at: number; stampAt: number; x: number; label: string; icon: React.ReactNode; dim: number}> = ({t, at, stampAt, x, label, icon, dim}) => {
  const p = pop(t, at, 13);
  const sp = ease(t, stampAt, 0.22);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: 360,
        width: 400,
        height: 600,
        borderRadius: 40,
        background: 'rgba(28,37,65,0.9)',
        border: '4px solid rgba(255,255,255,0.14)',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        paddingTop: 50,
        opacity: clamp01(p * 2) * (1 - 0.45 * dim),
        transform: `translateY(${(1 - p) * 60}px) scale(${1 - 0.08 * dim})`,
      }}
    >
      {icon}
      <div style={{fontSize: 72, fontWeight: 900, color: C.white, marginTop: 24}}>{label}</div>
      <div style={{position: 'absolute', bottom: 40}}>
        <Stamp p={sp} size={62}>
          未確認
        </Stamp>
      </div>
    </div>
  );
};

const Why: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.whyStart, B.whyEnd, 0.3);
  if (v <= 0) return null;
  const dim = ease(t, S.s3.start - 0.1, 0.4);
  const cp = pop(t, Q.jikan - 0.15, 12);
  const sweep = ease(t, Q.jikan, 1.0) * 0.17; // 約10分ぶん
  return (
    <Fill style={{opacity: v}}>
      <InfoCard t={t} at={Q.yotei - 0.1} stampAt={Q.mikakunin} x={SAFE.left} label="予定" icon={<Calendar size={210} />} dim={dim} />
      <InfoCard t={t} at={Q.tairyoku - 0.1} stampAt={Q.mikakunin + 0.12} x={SAFE.left + CW - 400} label="体力" icon={<Gauge size={210} level={0.45} />} dim={dim} />
      {/* まず時間を買う: 時計が進む（文字なし） */}
      <div
        style={{
          position: 'absolute',
          left: CX - 190,
          top: 1010,
          opacity: clamp01(cp * 2),
          transform: `scale(${0.5 + 0.5 * cp})`,
          filter: 'drop-shadow(0 0 40px rgba(0,209,178,0.35))',
        }}
      >
        <Clock size={380} sweep={sweep} />
      </div>
    </Fill>
  );
};

/* ---------------- シーン3: 結論（返しの一言） ---------------- */
const Answer: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.ansStart, B.ansEnd, 0.3);
  if (v <= 0) return null;
  const pin = pop(t, B.ansStart + 0.05, 13);
  const pb = pop(t, S.s5.start - 0.12, 12);
  const l2 = ease(t, Q.juppun - 0.05, 0.25);
  const l3 = ease(t, Q.henji - 0.05, 0.25);
  const line: React.CSSProperties = {display: 'block', lineHeight: 1.22};
  return (
    <Fill style={{opacity: v}}>
      <div style={{position: 'absolute', left: SAFE.left + 30, top: 330, opacity: 0.75}}>
        <InBubble text="空いてる？" size={56} p={pin} />
      </div>
      {/* 送信: 返しの一言（特大） */}
      <div
        style={{
          position: 'absolute',
          right: 1080 - SAFE.right,
          top: 560,
          transformOrigin: '100% 100%',
          transform: `scale(${0.4 + 0.6 * pb})`,
          opacity: clamp01(pb * 2),
        }}
      >
        <div
          style={{
            background: C.emerald,
            color: C.navy,
            fontWeight: 900,
            fontSize: 124,
            padding: '56px 60px 62px',
            borderRadius: 64,
            borderBottomRightRadius: 14,
            boxShadow: '0 24px 60px rgba(0,0,0,0.45), 0 0 60px rgba(0,209,178,0.3)',
            whiteSpace: 'nowrap',
            letterSpacing: '-0.02em',
          }}
        >
          <span style={line}>確認して、</span>
          <span style={{...line, opacity: 0.25 + 0.75 * l2}}>
            <span style={{background: C.yellow, borderRadius: 18, padding: '0 14px', margin: '0 -6px'}}>10分後</span>に
          </span>
          <span style={{...line, opacity: 0.25 + 0.75 * l3}}>返事します</span>
        </div>
        <svg width={70} height={56} viewBox="0 0 30 24" style={{position: 'absolute', right: -32, bottom: 0}}>
          <path d="M0 0 V24 H30 C18 21 8 13 0 0 Z" fill={C.emerald} />
        </svg>
      </div>
    </Fill>
  );
};

/* ---------------- シーン4: 図解（保留＋期限 → 3択） ---------------- */
const ChoiceCard: React.FC<{t: number; at: number; x: number; label: string; color: string; icon: React.ReactNode; hi: number}> = ({t, at, x, label, color, icon, hi}) => {
  const p = pop(t, at - 0.08, 12);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: 1010,
        width: 256,
        height: 330,
        borderRadius: 36,
        background: 'rgba(28,37,65,0.95)',
        border: `6px solid ${color}`,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 26,
        opacity: clamp01(p * 2),
        transform: `translateY(${(1 - p) * 70 - hi * 14}px)`,
        boxShadow: `0 0 ${20 + 30 * hi}px ${color}55`,
      }}
    >
      {icon}
      <div style={{fontSize: 80, fontWeight: 900, color: C.white, lineHeight: 1}}>{label}</div>
    </div>
  );
};

const Diagram: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.dgStart, B.dgEnd, 0.3);
  if (v <= 0) return null;
  const ph = pop(t, Q.horyu - 0.1, 12);
  const pk = pop(t, Q.kigen - 0.05, 12);
  const pa = pop(t, Q.aite - 0.05, 12);
  const pt = ease(t, Q.anata - 0.1, 0.4);
  const sweep = ease(t, Q.anata, S.s7.end - Q.anata + 0.4);
  const hi = (k: number) => Math.sin(clamp01((t - Q.erabu - k * 0.18) / 0.5) * Math.PI);
  const cw = 256;
  const gap = (CW - cw * 3) / 2;
  return (
    <Fill style={{opacity: v}}>
      {/* 2軸: 保留 ＋ 期限 */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 330, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 30}}>
        <div style={{opacity: clamp01(ph * 2), transform: `scale(${0.5 + 0.5 * ph})`}}>
          <Chip bg={C.emerald} size={88}>保留</Chip>
        </div>
        <div style={{fontSize: 96, fontWeight: 900, color: C.white, opacity: clamp01(pk * 2)}}>＋</div>
        <div style={{opacity: clamp01(pk * 2), transform: `scale(${0.5 + 0.5 * pk})`, display: 'flex', alignItems: 'center', gap: 18}}>
          <Chip bg={C.yellow} size={88}>期限</Chip>
        </div>
      </div>
      {/* → 相手 ✓ */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 22, opacity: clamp01(pa * 2), transform: `translateY(${(1 - pa) * 30}px)`}}>
        <svg width={60} height={80} viewBox="0 0 30 40">
          <path d="M15 2 V34 M5 24 L15 36 L25 24" fill="none" stroke={C.white} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div style={{display: 'flex', alignItems: 'center', gap: 18, background: 'rgba(28,37,65,0.95)', border: '4px solid rgba(255,255,255,0.2)', borderRadius: 60, padding: '14px 40px 14px 28px'}}>
          <Check p={ease(t, Q.aite + 0.25, 0.4)} size={70} />
          <div style={{fontSize: 70, fontWeight: 900, color: C.white}}>相手</div>
        </div>
      </div>
      {/* 10分の帯: あなたが選ぶ時間 */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 690, opacity: pt, transform: `translateY(${(1 - pt) * 40}px)`}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 24}}>
          <Clock size={150} sweep={sweep} color={C.yellow} />
          <div style={{flex: 1}}>
            <div style={{fontSize: 64, fontWeight: 900, color: C.yellow, lineHeight: 1, marginBottom: 18}}>10分</div>
            <div style={{position: 'relative', height: 34, borderRadius: 17, background: 'rgba(255,255,255,0.14)', overflow: 'hidden'}}>
              <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${sweep * 100}%`, background: C.yellow, borderRadius: 17}} />
            </div>
          </div>
        </div>
        {/* 帯から3択へ枝分かれ */}
        <svg width={CW} height={150} viewBox={`0 0 ${CW} 150`} style={{position: 'absolute', top: 170, left: 0, overflow: 'visible'}}>
          {[0, 1, 2].map((k) => {
            const cx = cw / 2 + k * (cw + gap);
            const p = ease(t, [Q.iku, Q.daian, Q.kotowaru][k] - 0.2, 0.3);
            return <path key={k} d={`M${CW / 2} 0 C${CW / 2} 70 ${cx} 60 ${cx} 140`} fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={6} strokeDasharray={220} strokeDashoffset={220 * (1 - p)} strokeLinecap="round" />;
          })}
        </svg>
      </div>
      <ChoiceCard t={t} at={Q.iku} x={SAFE.left} label="行く" color={C.emerald} icon={<Check p={1} size={120} />} hi={hi(0)} />
      <ChoiceCard t={t} at={Q.daian} x={SAFE.left + cw + gap} label="代案" color={C.yellow} icon={<Swap size={120} />} hi={hi(1)} />
      <ChoiceCard t={t} at={Q.kotowaru} x={SAFE.left + 2 * (cw + gap)} label="断る" color={C.coral} icon={<Cross size={120} />} hi={hi(2)} />
    </Fill>
  );
};

/* ---------------- シーン5: まとめ＋チャンネル登録 ---------------- */
const Summary: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sumStart, END + 1, 0.3);
  if (v <= 0) return null;
  // s8: 返しの一言（小）に ✓ … 失礼ではない
  const pr = pop(t, B.sumStart + 0.05, 13);
  const ok = ease(t, Q.shitsurei, 0.4);
  const up = ease(t, S.s9.start - 0.35, 0.45);
  const m1 = pop(t, S.s9.start - 0.1, 12);
  const m2 = pop(t, Q.yakusoku - 0.1, 10);
  const cta = pop(t, B.cta, 12);
  const tap = t > B.cta + 1.0 ? Math.max(0, Math.sin((t - B.cta - 1.0) * 5)) : 0;
  return (
    <Fill style={{opacity: v}}>
      <div
        style={{
          position: 'absolute',
          right: 1080 - SAFE.right,
          top: 380 - up * 90,
          transformOrigin: '100% 0%',
          transform: `scale(${(0.5 + 0.5 * pr) * (1 - 0.42 * up)})`,
          opacity: clamp01(pr * 2) * (1 - 0.35 * up),
          display: 'flex',
          alignItems: 'center',
          gap: 26,
        }}
      >
        <div style={{transform: `scale(${ok})`}}>
          <Check p={ok} size={120} />
        </div>
        <div style={{background: C.emerald, color: C.navy, fontWeight: 900, fontSize: 64, padding: '30px 40px', borderRadius: 44, borderBottomRightRadius: 12, lineHeight: 1.25, whiteSpace: 'nowrap'}}>
          確認して、
          <br />
          10分後に返事します
        </div>
      </div>
      {/* s9: まとめの一文（字幕は出さない） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 700, textAlign: 'center'}}>
        <div style={{opacity: clamp01(m1 * 2), transform: `translateY(${(1 - m1) * 40}px)`}}>
          <Stroked size={66} color={C.white} stroke={C.navy} sw={14} style={{display: 'inline-block'}}>
            確認してから答える方が、
          </Stroked>
        </div>
        <div style={{marginTop: 26, opacity: clamp01(m2 * 2), transform: `scale(${0.6 + 0.4 * m2})`}}>
          <Stroked size={150} color={C.yellow} stroke={C.navy} sw={28} style={{display: 'inline-block', filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            約束を守れる
          </Stroked>
        </div>
      </div>
      {/* チャンネル登録 */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1200, display: 'flex', justifyContent: 'center', opacity: clamp01(cta * 2), transform: `scale(${(0.6 + 0.4 * cta) * (1 - 0.05 * tap)})`}}>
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

export const Decline: React.FC = () => {
  useFonts(ALL_TEXT);
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={t} />
      <Hook t={t} />
      <Why t={t} />
      <Answer t={t} />
      <Diagram t={t} />
      <Summary t={t} />
      <Subtitles t={t} />
      <Audio src={staticFile('narration.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル ---------------- */
export const DeclineThumb: React.FC = () => {
  useFonts('断り方空いてる？即答しない');
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      {/* 背景の図解: 受信の吹き出し・時計・返信の吹き出し */}
      <div style={{position: 'absolute', left: 60, top: 1430, opacity: 0.45}}>
        <div style={{width: 400, height: 130, borderRadius: 65, borderBottomLeftRadius: 16, background: C.white, opacity: 0.9}} />
      </div>
      <div style={{position: 'absolute', left: 600, top: 1380, opacity: 0.6}}>
        <Clock size={300} sweep={0.17} />
      </div>
      <div style={{position: 'absolute', left: 160, top: 1640, opacity: 0.4}}>
        <div style={{width: 420, height: 130, borderRadius: 65, borderBottomRightRadius: 16, background: C.emerald}} />
      </div>
      <Fill style={{background: 'radial-gradient(ellipse 95% 40% at 50% 40%, rgba(11,19,43,0.92), rgba(11,19,43,0.1) 100%)'}} />
      {/* 上部バッジ */}
      <div style={{position: 'absolute', top: 300, width: '100%', textAlign: 'center'}}>
        <Chip bg={C.emerald} color={C.navy} size={88} style={{border: '6px solid #000', boxShadow: '0 12px 40px rgba(0,0,0,0.45)'}}>
          断り方
        </Chip>
      </div>
      {/* 「空いてる？」吹き出し */}
      <div style={{position: 'absolute', top: 520, width: '100%', display: 'flex', justifyContent: 'center'}}>
        <div style={{position: 'relative'}}>
          <div style={{background: C.navy2, border: '8px solid #fff', borderRadius: 90, padding: '18px 56px 30px'}}>
            <Stroked size={140} color={C.white} stroke="#000" sw={24}>
              空いてる？
            </Stroked>
          </div>
          <svg width={110} height={80} viewBox="0 0 44 32" style={{position: 'absolute', left: 70, bottom: -66}}>
            <path d="M4 0 L40 0 L8 30 Z" fill={C.navy2} stroke="#fff" strokeWidth={3.2} strokeLinejoin="round" />
            <rect x={0} y={-4} width={44} height={5.5} fill={C.navy2} />
          </svg>
        </div>
      </div>
      {/* 即答しない（特大） */}
      <div style={{position: 'absolute', top: 830, width: '100%', textAlign: 'center', transform: 'rotate(-4deg)'}}>
        <Stroked size={230} color={C.yellow} stroke="#000" sw={38} style={{display: 'inline-block'}}>
          即答
        </Stroked>
        <br />
        <Stroked size={230} color={C.yellow} stroke="#000" sw={38} style={{display: 'inline-block'}}>
          しない
        </Stroked>
      </div>
    </AbsoluteFill>
  );
};
