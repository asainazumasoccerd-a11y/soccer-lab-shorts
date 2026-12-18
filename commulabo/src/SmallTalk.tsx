// コミュラボ Shorts 3本目「雑談が止まる質問」
// 実写・外部画像・AI人物なし。エレベーター枠・人型ピクト・吹き出し・図解はすべてコード描画。
// タイムライン（文・字幕・キューの時刻）は voice/synth.py が書き出す timeline3.json から読む。
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline3.json';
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
export const SMALLTALK_FRAMES = Math.max(40 * FPS, Math.min(48 * FPS, Math.ceil((T.audio_duration + 4.3) * FPS)));
const END = SMALLTALK_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  hookEnd: S.s6.start - 0.1,
  bigStart: S.s6.start - 0.35,
  bigEnd: S.s9.start - 0.1,
  shrinkStart: S.s9.start - 0.35,
  shrinkEnd: S.s11.start - 0.1,
  convStart: S.s11.start - 0.35,
  convEnd: S.s13.start - 0.1,
  sumStart: S.s13.start - 0.35,
  cta: S.s13.end + 0.25,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  '最近どうですか？まあ、普通です話題がない最近どう？要約普通昨日、何時に帰れました？昨日は早かったです。今日は残業ですけど雑談は話題探し質問を小さくするチャンネル登録▲F0123456789';

/* ---------------- 部品 ---------------- */

/** 人型ピクト（頭＋胴の図形のみ。顔・身体の描写はしない） */
const Person: React.FC<{color: string; size?: number; tilt?: number; style?: React.CSSProperties}> = ({color, size = 1, tilt = 0, style}) => (
  <svg width={240 * size} height={380 * size} viewBox="0 0 240 380" style={{overflow: 'visible', transform: `rotate(${tilt}deg)`, transformOrigin: '50% 100%', ...style}}>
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
}> = ({side, size, p, children, color, style, pad}) => {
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
          boxShadow: '0 16px 40px rgba(0,0,0,0.4)',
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

const Cross: React.FC<{size?: number; p?: number}> = ({size = 64, p = 1}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink: 0, opacity: clamp01(p * 2), transform: `scale(${0.4 + 0.6 * clamp01(p)})`}}>
    <circle cx={32} cy={32} r={30} fill={C.coral} />
    <path d="M21 21 L43 43 M43 21 L21 43" stroke={C.white} strokeWidth={8} strokeLinecap="round" />
  </svg>
);

const Bell: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink: 0}}>
    <path d="M32 8 C20 8 16 18 16 28 V40 L10 48 H54 L48 40 V28 C48 18 44 8 32 8 Z" fill={C.yellow} />
    <circle cx={32} cy={54} r={6} fill={C.yellow} />
  </svg>
);

/** 沈黙の「…」（3つの点が順に出る） */
const Dots: React.FC<{t: number; t0: number; size?: number; color?: string}> = ({t, t0, size = 30, color = C.white}) => (
  <div style={{display: 'flex', gap: size * 0.9}}>
    {[0, 1, 2].map((k) => {
      const p = ease(t, t0 + k * 0.28, 0.2);
      return <div key={k} style={{width: size, height: size, borderRadius: size / 2, background: color, opacity: p, transform: `scale(${0.3 + 0.7 * p})`}} />;
    })}
  </div>
);

/* ---------------- シーン1: エレベーターで2人 → 沈黙 ---------------- */
const EL = {left: SAFE.left + 40, top: 370, w: 760, h: 990};

const Hook: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, -1, B.hookEnd, 0.3);
  if (v <= 0) return null;
  const frame = ease(t, 0, 0.35);
  const pp = pop(t, 0.15, 13);
  const floor = 1 + Math.min(8, Math.floor(t / 1.4));
  const q = pop(t, Q.kiki - 0.05, 12);
  const a = pop(t, S.s4.start - 0.1, 12);
  const silent = S.s4.end + 0.25;
  const end = ease(t, S.s5.start - 0.1, 0.5); // 会話が終わる: 吹き出しが沈み、2人が離れる
  return (
    <Fill style={{opacity: v}}>
      {/* 階数表示 */}
      <div style={{position: 'absolute', left: EL.left + EL.w / 2 - 110, top: 270, width: 220, height: 80, borderRadius: 18, background: '#000', border: `4px solid ${C.navy3}`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, opacity: frame}}>
        <span style={{color: C.yellow, fontSize: 40, fontWeight: 900}}>▲</span>
        <span style={{color: C.yellow, fontSize: 54, fontWeight: 900, fontVariantNumeric: 'tabular-nums'}}>{floor}F</span>
      </div>
      {/* エレベーターの箱 */}
      <div
        style={{
          position: 'absolute',
          left: EL.left,
          top: EL.top,
          width: EL.w,
          height: EL.h,
          borderRadius: 34,
          border: `10px solid ${C.navy3}`,
          background: `linear-gradient(180deg, ${C.navy2}, #141C33)`,
          boxSizing: 'border-box',
          overflow: 'hidden',
          opacity: frame,
          transform: `scale(${0.94 + 0.06 * frame})`,
        }}
      >
        {/* 奥の壁パネルと手すり */}
        {[1, 2].map((k) => (
          <div key={k} style={{position: 'absolute', left: (EL.w / 3) * k - 2, top: 0, width: 4, height: '100%', background: 'rgba(255,255,255,0.06)'}} />
        ))}
        <div style={{position: 'absolute', left: 30, right: 30, top: 640, height: 12, borderRadius: 6, background: 'rgba(255,255,255,0.14)'}} />
        {/* 2人（左: 同僚＝白、右: 自分＝エメラルド） */}
        <div style={{position: 'absolute', left: 90 - end * 30, top: 590 + (1 - pp) * 60, opacity: clamp01(pp * 2)}}>
          <Person color="rgba(255,255,255,0.92)" size={0.95} tilt={-5 * end} />
        </div>
        <div style={{position: 'absolute', left: 430 + end * 30, top: 590 + (1 - pp) * 60, opacity: clamp01(pp * 2)}}>
          <Person color={C.emerald} size={0.95} tilt={5 * end} />
        </div>
        {/* 沈黙 */}
        <div style={{position: 'absolute', left: 0, width: '100%', top: 560, display: 'flex', justifyContent: 'center', opacity: t < S.s4.start ? 1 : ease(t, silent - 0.05, 0.1)}}>
          {t < S.s3.start - 0.2 ? <Dots t={t} t0={0.6} size={26} color="rgba(255,255,255,0.45)" /> : t >= silent ? <Dots t={t} t0={silent} size={34} /> : null}
        </div>
      </div>
      {/* 吹き出し（字幕は出さない） */}
      <div style={{position: 'absolute', right: 1080 - (EL.left + EL.w - 50), top: 470 + end * 30, opacity: 1 - 0.6 * end}}>
        <Bubble side="right" size={64} p={q}>
          最近どうですか？
        </Bubble>
      </div>
      <div style={{position: 'absolute', left: EL.left + 60, top: 680 + end * 30, opacity: 1 - 0.6 * end}}>
        <Bubble side="left" size={64} p={a}>
          まあ、普通です
        </Bubble>
      </div>
    </Fill>
  );
};

/* ---------------- シーン2: 大きい質問（相手が答えを選べない → 要約させる） ---------------- */
const CARDS = [
  {x: 70, y: 860, r: -6},
  {x: 300, y: 820, r: 5},
  {x: 120, y: 1040, r: 4},
  {x: 360, y: 1010, r: -4},
  {x: 80, y: 1220, r: -3},
  {x: 310, y: 1200, r: 6},
];
const FUNNEL = {x: 250, y: 1120};

const BlankCard: React.FC<{w?: number}> = ({w = 190}) => (
  <div style={{width: w, height: 120, borderRadius: 22, background: C.navy2, border: '4px solid rgba(255,255,255,0.35)', boxSizing: 'border-box', padding: '26px 22px', display: 'flex', flexDirection: 'column', gap: 18}}>
    <div style={{height: 16, borderRadius: 8, background: 'rgba(255,255,255,0.4)', width: '85%'}} />
    <div style={{height: 16, borderRadius: 8, background: 'rgba(255,255,255,0.25)', width: '55%'}} />
  </div>
);

const BigQuestion: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.bigStart, B.bigEnd, 0.3);
  if (v <= 0) return null;
  // s6: 話題がない → ×
  const c1 = pop(t, Q.wadai - 0.1, 12);
  const strike = ease(t, Q.dewa, 0.3);
  const cross = pop(t, Q.dewa + 0.15, 11);
  const dimTop = ease(t, S.s7.start - 0.2, 0.3);
  // s7: 大きな吹き出し
  const bq = pop(t, S.s7.start - 0.1, 11);
  const grow = ease(t, S.s7.start + 0.2, 0.8);
  const person = pop(t, Q.aite - 0.15, 12);
  // s8: 選択肢が1語に要約される
  const fun = ease(t, Q.yoyaku - 0.1, 0.55);
  const yo = pop(t, Q.yoyaku - 0.05, 12);
  const fu = pop(t, Q.yoyaku + 0.55, 11);
  return (
    <Fill style={{opacity: v}}>
      {/* 話題がない（×） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 290 + 420 * (1 - dimTop), display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 22, opacity: clamp01(c1 * 2) * (1 - 0.65 * dimTop), transform: `scale(${(0.6 + 0.4 * c1) * (1.35 - 0.6 * dimTop)})`, transformOrigin: '50% 0%'}}>
        <div style={{position: 'relative'}}>
          <Chip bg="rgba(255,255,255,0.12)" color={C.white} size={68} style={{border: '4px solid rgba(255,255,255,0.3)'}}>
            話題がない
          </Chip>
          <div style={{position: 'absolute', left: 10, top: '50%', height: 10, width: `calc(${strike * 100}% - 20px)`, background: C.coral, borderRadius: 5}} />
        </div>
        <Cross size={96} p={cross} />
      </div>
      {/* 大きすぎる質問 */}
      <div style={{position: 'absolute', right: 1080 - SAFE.right - 20, top: 460, opacity: clamp01(bq * 2)}}>
        <Bubble side="right" size={128} p={bq} style={{transform: `scale(${(0.4 + 0.6 * bq) * (0.82 + 0.18 * grow)})`}}>
          最近どう？
        </Bubble>
      </div>
      {/* 相手と、選べない答えの候補 */}
      <div style={{position: 'absolute', left: 620, top: 960 + (1 - person) * 60, opacity: clamp01(person * 2)}}>
        <Person color="rgba(255,255,255,0.92)" size={0.9} />
      </div>
      {[0, 1, 2].map((k) => {
        const p = pop(t, Q.erabe - 0.1 + k * 0.18, 10) * (1 - fun);
        const pos = [
          {x: 610, y: 820, s: 100, r: -12},
          {x: 760, y: 770, s: 130, r: 8},
          {x: 860, y: 880, s: 90, r: 14},
        ][k];
        return (
          <div key={k} style={{position: 'absolute', left: pos.x, top: pos.y, opacity: clamp01(p * 2), transform: `scale(${p}) rotate(${pos.r + Math.sin(t * 4 + k) * 6}deg)`}}>
            <Stroked size={pos.s} color={C.yellow} stroke={C.navy} sw={16}>
              ？
            </Stroked>
          </div>
        );
      })}
      {CARDS.map((c, i) => {
        const p = pop(t, Q.aite + 0.1 + i * 0.09, 12);
        const x = c.x + (FUNNEL.x - c.x - 95) * fun;
        const y = c.y + (FUNNEL.y - c.y - 60) * fun;
        return (
          <div key={i} style={{position: 'absolute', left: x, top: y, opacity: clamp01(p * 2) * (1 - ease(t, Q.yoyaku + 0.35, 0.2)), transform: `scale(${(0.5 + 0.5 * p) * (1 - 0.6 * fun)}) rotate(${c.r * (1 - fun) + Math.sin(t * 3 + i) * 2}deg)`}}>
            <BlankCard />
          </div>
        );
      })}
      {/* 要約 → 「普通」 */}
      <div style={{position: 'absolute', left: FUNNEL.x - 120, width: 240, top: FUNNEL.y - 190, display: 'flex', justifyContent: 'center', opacity: clamp01(yo * 2), transform: `scale(${0.5 + 0.5 * yo})`}}>
        <Chip bg={C.yellow} size={64} style={{border: `5px solid ${C.navy}`}}>
          要約
        </Chip>
      </div>
      <div style={{position: 'absolute', left: FUNNEL.x - 70, top: FUNNEL.y - 40}}>
        <Bubble side="left" size={72} p={fu}>
          普通
        </Bubble>
      </div>
    </Fill>
  );
};

/* ---------------- シーン3: 小さい質問へ縮める ---------------- */
const BIG = {w: 840, h: 388};
const Shrink: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.shrinkStart, B.shrinkEnd, 0.3);
  if (v <= 0) return null;
  const p0 = pop(t, B.shrinkStart + 0.05, 13);
  const range = ease(t, Q.chokkin - 0.05, 0.6); // 最近（広い範囲）→ 昨日（1点）
  const sh = ease(t, Q.chiisaku - 0.05, 0.6); // 吹き出しが縮む
  const hl = ease(t, S.s10.start, 0.3);
  const axis = ease(t, B.shrinkStart + 0.2, 0.5);
  const cy = 330 + BIG.h / 2;
  const N = 8;
  const ax0 = SAFE.left + 40;
  const ax1 = SAFE.right - 40;
  const tx = (k: number) => ax0 + ((ax1 - ax0) * k) / (N - 1);
  // 括弧の範囲: 0..6 → 6 のみ
  const bl = interpolate(range, [0, 1], [tx(0) - 20, tx(6) - 34]);
  const br = interpolate(range, [0, 1], [tx(6) + 20, tx(6) + 34]);
  const axY = 1080;
  return (
    <Fill style={{opacity: v}}>
      {/* 縮む前の大きさ（点線で残す） */}
      <div style={{position: 'absolute', left: CX - BIG.w / 2, top: cy - BIG.h / 2, width: BIG.w, height: BIG.h, borderRadius: 66, border: '6px dashed rgba(255,255,255,0.45)', boxSizing: 'border-box', opacity: sh}} />
      {/* 大きい質問 */}
      <div style={{position: 'absolute', left: CX - BIG.w / 2, top: cy - BIG.h / 2, width: BIG.w, height: BIG.h, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: clamp01(p0 * 2) * (1 - ease(t, Q.chiisaku + 0.05, 0.3)), transform: `scale(${(0.7 + 0.3 * p0) * (1 - 0.4 * sh)})`}}>
        <Bubble side="right" size={120} p={1} pad={[50, 60]}>
          <div>最近</div>
          <div>どうですか？</div>
        </Bubble>
      </div>
      {/* 小さい質問（字幕は出さない） */}
      <div style={{position: 'absolute', left: CX - BIG.w / 2, top: cy - BIG.h / 2, width: BIG.w, height: BIG.h, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: ease(t, Q.chiisaku + 0.1, 0.3), transform: `scale(${1.5 - 0.5 * sh})`}}>
        <Bubble side="right" size={60} p={1}>
          <div>
            <span style={{background: `rgba(255,230,0,${hl})`, borderRadius: 10, padding: '0 6px'}}>昨日</span>、
          </div>
          <div>何時に帰れました？</div>
        </Bubble>
      </div>
      {/* 時間軸: 最近 → 昨日 */}
      <div style={{position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', opacity: axis}}>
        <div style={{position: 'absolute', left: ax0 - 20, top: axY - 4, width: ax1 - ax0 + 40, height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.5)'}} />
        {Array.from({length: N}).map((_, k) => (
          <div
            key={k}
            style={{
              position: 'absolute',
              left: tx(k) - (k === N - 1 ? 18 : 11),
              top: axY - (k === N - 1 ? 18 : 11),
              width: k === N - 1 ? 36 : 22,
              height: k === N - 1 ? 36 : 22,
              borderRadius: 18,
              background: k === N - 1 ? C.emerald : k === 6 ? (range > 0.5 ? C.yellow : C.white) : `rgba(255,255,255,${0.85 - 0.5 * range})`,
            }}
          />
        ))}
        {/* 範囲の括弧 */}
        <svg width={1080} height={200} style={{position: 'absolute', left: 0, top: axY - 140, overflow: 'visible'}}>
          <path d={`M${bl} 110 V80 H${br} V110`} fill="none" stroke={range < 0.5 ? C.white : C.yellow} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        <div style={{position: 'absolute', left: (bl + br) / 2 - 150, width: 300, top: axY - 160, textAlign: 'center', transform: 'translateY(-50%)'}}>
          <div style={{position: 'absolute', width: '100%', opacity: 1 - clamp01(range * 2)}}>
            <Stroked size={70} color={C.white} stroke={C.navy} sw={14} style={{display: 'inline-block'}}>
              最近
            </Stroked>
          </div>
          <div style={{position: 'absolute', width: '100%', opacity: clamp01(range * 2 - 1)}}>
            <Stroked size={70} color={C.yellow} stroke={C.navy} sw={14} style={{display: 'inline-block'}}>
              昨日
            </Stroked>
          </div>
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- シーン4: 会話が続く（吹き出しが交互に増える） ---------------- */
const MORE = [
  {side: 'right' as const, w: 420},
  {side: 'left' as const, w: 520},
  {side: 'right' as const, w: 340},
  {side: 'left' as const, w: 460},
];
const LineBubble: React.FC<{side: 'left' | 'right'; w: number; p: number}> = ({side, w, p}) => (
  <Bubble side={side} size={44} p={p} pad={[30, 34]}>
    <div style={{width: w - 68, display: 'flex', flexDirection: 'column', gap: 14}}>
      <div style={{height: 16, borderRadius: 8, background: 'rgba(11,19,43,0.35)', width: '90%'}} />
      <div style={{height: 16, borderRadius: 8, background: 'rgba(11,19,43,0.22)', width: '60%'}} />
    </div>
  </Bubble>
);

const Conversation: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.convStart, B.convEnd, 0.3);
  if (v <= 0) return null;
  const q = ease(t, B.convStart, 0.3);
  const r1 = pop(t, S.s11.start - 0.12, 12);
  const r2 = ease(t, Q.kyo - 0.05, 0.25);
  const hl = ease(t, Q.kyo + 0.25, 0.3);
  const L = SAFE.left + 20;
  const R = 1080 - SAFE.right + 20;
  return (
    <Fill style={{opacity: v}}>
      {/* 自分の小さい質問 */}
      <div style={{position: 'absolute', right: R, top: 300, opacity: q, transform: `translateY(${(1 - q) * 30}px)`}}>
        <Bubble side="right" size={54} p={1}>
          <div>昨日、</div>
          <div>何時に帰れました？</div>
        </Bubble>
      </div>
      {/* 相手の返事（字幕は出さない） */}
      <div style={{position: 'absolute', left: L, top: 540}}>
        <Bubble side="left" size={58} p={r1}>
          <div>昨日は早かったです。</div>
          <div style={{opacity: 0.15 + 0.85 * r2}}>
            <span style={{background: `rgba(255,230,0,${hl})`, borderRadius: 10, padding: '0 6px', margin: '0 -6px'}}>今日は残業</span>ですけど
          </div>
        </Bubble>
      </div>
      {/* ここから交互に続く */}
      {MORE.map((m, k) => {
        const p = pop(t, Q.hiro - 0.35 + k * 0.32, 12);
        return (
          <div key={k} style={{position: 'absolute', top: 800 + k * 150, ...(m.side === 'right' ? {right: R} : {left: L})}}>
            <LineBubble side={m.side} w={m.w} p={p} />
          </div>
        );
      })}
    </Fill>
  );
};

/* ---------------- シーン5: まとめ＋チャンネル登録 ---------------- */
const Summary: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sumStart, END + 1, 0.3);
  if (v <= 0) return null;
  const m0 = pop(t, S.s13.start - 0.1, 12);
  const m1 = pop(t, Q.sagashi - 0.05, 12);
  const strike = ease(t, Q.shitsumon - 0.45, 0.3);
  const m2 = pop(t, Q.shitsumon - 0.1, 12);
  const m3 = pop(t, Q.shitsumon + 0.25, 10);
  const fig = ease(t, Q.shitsumon + 0.5, 0.4);
  const sh = ease(t, Q.shitsumon + 1.0, 0.6);
  const cta = pop(t, B.cta, 12);
  const tap = t > B.cta + 1.0 ? Math.max(0, Math.sin((t - B.cta - 1.0) * 5)) : 0;
  return (
    <Fill style={{opacity: v}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 300, textAlign: 'center'}}>
        <div style={{opacity: clamp01(m0 * 2), transform: `translateY(${(1 - m0) * 30}px)`}}>
          <Stroked size={72} color={C.white} stroke={C.navy} sw={14} style={{display: 'inline-block'}}>
            雑談は
          </Stroked>
        </div>
        <div style={{marginTop: 24, display: 'flex', justifyContent: 'center', opacity: clamp01(m1 * 2) * (1 - 0.45 * strike), transform: `scale(${0.6 + 0.4 * m1})`}}>
          <div style={{position: 'relative'}}>
            <Chip bg="rgba(255,255,255,0.12)" color={C.white} size={68} style={{border: '4px solid rgba(255,255,255,0.3)'}}>
              話題探し
            </Chip>
            <div style={{position: 'absolute', left: 10, top: '50%', height: 10, width: `calc(${strike * 100}% - 20px)`, background: C.coral, borderRadius: 5}} />
          </div>
        </div>
      </div>
      {/* まとめの一文（字幕は出さない） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 590, textAlign: 'center'}}>
        <div style={{opacity: clamp01(m2 * 2), transform: `translateY(${(1 - m2) * 40}px)`}}>
          <Stroked size={96} color={C.white} stroke={C.navy} sw={18} style={{display: 'inline-block'}}>
            質問を
          </Stroked>
        </div>
        <div style={{marginTop: 16, opacity: clamp01(m3 * 2), transform: `scale(${0.6 + 0.4 * m3})`}}>
          <Stroked size={150} color={C.yellow} stroke={C.navy} sw={28} style={{display: 'inline-block', filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            小さくする
          </Stroked>
        </div>
      </div>
      {/* 図: 大きい吹き出し → 小さい吹き出し */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 960, height: 190, opacity: fig}}>
        <div style={{position: 'absolute', left: 40, top: 0, width: 330, height: 180, borderRadius: 60, border: '6px dashed rgba(255,255,255,0.5)', boxSizing: 'border-box'}} />
        <svg width={120} height={60} viewBox="0 0 120 60" style={{position: 'absolute', left: 395, top: 60}}>
          <path d="M8 30 H100 M80 10 L104 30 L80 50" fill="none" stroke={C.yellow} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={160} strokeDashoffset={160 * (1 - sh)} />
        </svg>
        <div style={{position: 'absolute', left: 560, top: 40, transform: `scale(${1.6 - 0.6 * sh})`, transformOrigin: '50% 50%'}}>
          <div style={{width: 200, height: 110, borderRadius: 40, borderBottomRightRadius: 10, background: C.emerald, boxShadow: '0 0 40px rgba(0,209,178,0.45)', opacity: clamp01(sh * 3)}} />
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

export const SmallTalk: React.FC = () => {
  useFonts(ALL_TEXT);
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={t} />
      <Hook t={t} />
      <BigQuestion t={t} />
      <Shrink t={t} />
      <Conversation t={t} />
      <Summary t={t} />
      <Subtitles t={t} />
      <Audio src={staticFile('narration3.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル ---------------- */
export const SmallTalkThumb: React.FC = () => {
  useFonts('雑談が止まる質問最近どう？まあ、普通です');
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      {/* 吹き出しモチーフ: 大きい質問 → 短い返事 → 沈黙 */}
      <div style={{position: 'absolute', right: 120, top: 290, transform: 'rotate(3deg)'}}>
        <Bubble side="right" size={120} p={1}>
          最近どう？
        </Bubble>
      </div>
      <div style={{position: 'absolute', left: 110, top: 1360, transform: 'rotate(-3deg)'}}>
        <Bubble side="left" size={84} p={1}>
          まあ、普通です
        </Bubble>
      </div>
      <div style={{position: 'absolute', left: 0, width: '100%', top: 1580, display: 'flex', justifyContent: 'center'}}>
        <Dots t={10} t0={0} size={40} />
      </div>
      {/* タイトル */}
      <div style={{position: 'absolute', top: 590, width: '100%', textAlign: 'center'}}>
        <Stroked size={190} color={C.white} stroke="#000" sw={34} style={{display: 'inline-block'}}>
          雑談が
        </Stroked>
        <div style={{transform: 'rotate(-4deg)', marginTop: 10}}>
          <Stroked size={230} color={C.yellow} stroke="#000" sw={42} style={{display: 'inline-block'}}>
            止まる
          </Stroked>
          <br />
          <Stroked size={230} color={C.yellow} stroke="#000" sw={42} style={{display: 'inline-block'}}>
            質問
          </Stroked>
        </div>
      </div>
    </AbsoluteFill>
  );
};
