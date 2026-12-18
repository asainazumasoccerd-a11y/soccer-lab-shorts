// コミュラボ Shorts 2本目「同じ仕事を振られた時の返し」
// 実写・外部画像・人物なし。吹き出し・カード・図解はすべてコード描画。
// タイムライン（文・字幕・キューの時刻）は voice/synth.py が書き出す timeline2.json から読む。
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline2.json';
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
export const BOUNDARY_FRAMES = Math.max(40 * FPS, Math.min(48 * FPS, Math.ceil((T.audio_duration + 4.3) * FPS)));
const END = BOUNDARY_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  hookEnd: S.s3.start - 0.15,
  whyStart: S.s3.start - 0.35,
  whyEnd: S.s5.start - 0.1,
  ansStart: S.s5.start - 0.3,
  ansEnd: S.s7.start - 0.1,
  dgStart: S.s7.start - 0.3,
  dgEnd: S.s11.start - 0.1,
  sumStart: S.s11.start - 0.3,
  cta: S.s11.end + 0.25,
};

const ASK = 'これもお願い';
const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  'これもお願いまた同じ仕事自分の優先順位を決めるのは相手月火水木金今はAを優先しています。来週月曜なら対応できます今の優先業務対応できる時期境界線12待つ別の人に頼む引き受ける量は、あなたが決められるチャンネル登録断り方境界線の返し';

/* ---------------- アイコン ---------------- */

const Check: React.FC<{p: number; size?: number; color?: string}> = ({p, size = 64, color = C.emerald}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink: 0, opacity: clamp01(p * 3)}}>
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

/** 待つ: 砂時計 */
const Hourglass: React.FC<{size: number; t: number}> = ({size, t}) => {
  const f = (t * 0.5) % 1;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink: 0}}>
      <rect x={14} y={6} width={36} height={6} rx={3} fill={C.white} />
      <rect x={14} y={52} width={36} height={6} rx={3} fill={C.white} />
      <path d="M18 12 H46 C46 24 36 28 34 32 C36 36 46 40 46 52 H18 C18 40 28 36 30 32 C28 28 18 24 18 12 Z" fill="none" stroke={C.white} strokeWidth={4} strokeLinejoin="round" />
      <path d={`M${22 + 6 * f} ${16 + 12 * f} H${42 - 6 * f} L32 30 Z`} fill={C.emerald} />
      <path d={`M22 50 H42 L${36 - 4 * (1 - f)} ${50 - 12 * f} H${28 + 4 * (1 - f)} Z`} fill={C.emerald} />
    </svg>
  );
};

/** 別の人に頼む: 依頼が横へ移る矢印 */
const Pass: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink: 0}}>
    <rect x={4} y={18} width={22} height={18} rx={5} fill={C.white} />
    <path d="M8 36 L6 44 L14 36 Z" fill={C.white} />
    <path d="M30 27 H52 M44 19 L52 27 L44 35" fill="none" stroke={C.yellow} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
    <circle cx={50} cy={50} r={9} fill="none" stroke={C.yellow} strokeWidth={5} />
    <circle cx={50} cy={50} r={3} fill={C.yellow} />
  </svg>
);

const Bell: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink: 0}}>
    <path d="M32 8 C20 8 16 18 16 28 V40 L10 48 H54 L48 40 V28 C48 18 44 8 32 8 Z" fill={C.yellow} />
    <circle cx={32} cy={54} r={6} fill={C.yellow} />
  </svg>
);

/** 順番バッジ */
const Badge: React.FC<{n: string; p: number; size?: number; color?: string}> = ({n, p, size = 84, color = C.yellow}) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      background: color,
      color: C.navy,
      fontSize: size * 0.62,
      fontWeight: 900,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      border: `5px solid ${C.navy}`,
      boxShadow: '0 8px 20px rgba(0,0,0,0.4)',
      transform: `scale(${clamp01(p) * (1 + 0.25 * Math.sin(clamp01(p) * Math.PI))})`,
      opacity: clamp01(p * 3),
      lineHeight: 1,
    }}
  >
    {n}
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

/** 自分の仕事Aカード */
const TaskA: React.FC<{w: number; h: number; grey?: number; size?: number}> = ({w, h, grey = 0, size = 1}) => (
  <div
    style={{
      width: w,
      height: h,
      borderRadius: 28 * size,
      background: grey > 0.5 ? C.navy3 : C.emerald,
      display: 'flex',
      alignItems: 'center',
      gap: 26 * size,
      paddingLeft: 26 * size,
      boxSizing: 'border-box',
      boxShadow: '0 12px 30px rgba(0,0,0,0.35)',
      filter: `saturate(${1 - 0.8 * grey})`,
      opacity: 1 - 0.35 * grey,
    }}
  >
    <div style={{width: h - 40 * size, height: h - 40 * size, borderRadius: 20 * size, background: C.navy, color: C.emerald, fontSize: (h - 40 * size) * 0.72, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1}}>A</div>
    <div style={{fontSize: 56 * size, fontWeight: 900, color: C.navy, whiteSpace: 'nowrap'}}>自分の仕事</div>
  </div>
);

/** 依頼の行（白） */
const AskRow: React.FC<{w: number; h: number}> = ({w, h}) => (
  <div
    style={{
      width: w,
      height: h,
      borderRadius: 28,
      borderBottomLeftRadius: 8,
      background: C.white,
      display: 'flex',
      alignItems: 'center',
      paddingLeft: 36,
      boxSizing: 'border-box',
      boxShadow: '0 12px 30px rgba(0,0,0,0.35)',
      fontSize: 52,
      fontWeight: 900,
      color: C.navy,
      whiteSpace: 'nowrap',
    }}
  >
    {ASK}
  </div>
);

/* ---------------- シーン1: フック ---------------- */
const PILE = [
  {x: SAFE.left + 40, y: 720, rot: -3, at: 0.05},
  {x: SAFE.left + 150, y: 575, rot: 2.5, at: 0.5},
  {x: SAFE.left + 70, y: 430, rot: -1.5, at: 0.95},
];

const Hook: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, -1, B.hookEnd, 0.3);
  if (v <= 0) return null;
  const big = pop(t, Q.mata - 0.08, 10);
  const pa = pop(t, Q.jibun - 0.15, 13);
  const push = ease(t, Q.atomawashi, 0.5);
  // 吹き出しの山が少しずつ下へ迫る
  const press = ease(t, Q.atomawashi, 0.6) * 60;
  return (
    <Fill style={{opacity: v}}>
      {PILE.map((b, i) => {
        const p = pop(t, b.at, 11);
        // 新しい吹き出しが来るたびに下の吹き出しが沈む
        const sink = PILE.slice(i + 1).reduce((a, nb) => a + 14 * ease(t, nb.at, 0.25), 0);
        return (
          <div key={i} style={{position: 'absolute', left: b.x, top: b.y + sink + press, transform: `rotate(${b.rot}deg)`}}>
            <InBubble text={ASK} size={68} p={p} />
          </div>
        );
      })}
      {/* 大文字: また同じ仕事 */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 930 + press, textAlign: 'center', opacity: clamp01(big * 2), transform: `scale(${0.5 + 0.5 * big}) rotate(-3deg)`}}>
        <Stroked size={128} color={C.yellow} stroke={C.navy} sw={26} style={{display: 'inline-block', filter: 'drop-shadow(0 12px 30px rgba(0,0,0,0.5))'}}>
          また同じ仕事
        </Stroked>
      </div>
      {/* 自分の仕事A: 押し下げられて後回しに */}
      <div style={{position: 'absolute', left: CX - 280, top: 1150 + push * 120, opacity: clamp01(pa * 2), transform: `translateY(${(1 - pa) * 50}px) rotate(${push * 4}deg)`}}>
        <TaskA w={560} h={130} grey={push} />
      </div>
    </Fill>
  );
};

/* ---------------- シーン2: 理由（優先順位を相手が決める） ---------------- */
const ROW_H = 112;
const ROW_GAP = 18;
const Why: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.whyStart, B.whyEnd, 0.3);
  if (v <= 0) return null;
  const arrivals = [S.s3.start - 0.1, S.s3.start + 0.45, S.s3.start + 1.0];
  const nIn = arrivals.map((a) => ease(t, a, 0.35));
  const aRow = nIn.reduce((x, y) => x + y, 0); // Aの段（0→3）
  const top = 300;
  const rowX = SAFE.left + 110;
  const rowW = CW - 130;
  const big1 = pop(t, Q.yusen - 0.1, 12);
  const big2 = pop(t, Q.aite - 0.05, 9);
  const bigOut = ease(t, S.s4.start - 0.25, 0.3);
  const grid = ease(t, S.s4.start - 0.1, 0.35);
  return (
    <Fill style={{opacity: v}}>
      {/* 優先順位の段 1〜4 */}
      {[0, 1, 2, 3].map((k) => (
        <div key={k} style={{position: 'absolute', left: SAFE.left, top: top + k * (ROW_H + ROW_GAP) + (ROW_H - 76) / 2, opacity: k === 0 || aRow > k - 0.5 ? 1 : 0.25}}>
          <Badge n={String(k + 1)} p={1} size={76} color={k === 0 ? C.yellow : 'rgba(255,255,255,0.85)'} />
        </div>
      ))}
      {/* 相手の依頼が上から割り込む */}
      {arrivals.map((a, i) => {
        const p = nIn[i];
        if (p <= 0) return null;
        // i番目の依頼は、後から来た依頼の数だけ下に下がる
        const below = nIn.slice(i + 1).reduce((x, y) => x + y, 0);
        const y = top + below * (ROW_H + ROW_GAP) - (1 - p) * 180;
        return (
          <div key={i} style={{position: 'absolute', left: rowX, top: y, opacity: clamp01(p * 2)}}>
            <AskRow w={rowW} h={ROW_H} />
          </div>
        );
      })}
      <div style={{position: 'absolute', left: rowX, top: top + aRow * (ROW_H + ROW_GAP)}}>
        <TaskA w={rowW} h={ROW_H} grey={clamp01(aRow / 3)} size={0.9} />
      </div>
      {/* 優先順位を決めるのは相手（字幕は出さない） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 880, textAlign: 'center', opacity: 1 - bigOut}}>
        <div style={{opacity: clamp01(big1 * 2), transform: `translateY(${(1 - big1) * 30}px)`}}>
          <Stroked size={76} color={C.white} stroke={C.navy} sw={16} style={{display: 'inline-block'}}>
            優先順位を決めるのは
          </Stroked>
        </div>
        <div style={{marginTop: 10, opacity: clamp01(big2 * 2), transform: `scale(${0.5 + 0.5 * big2})`}}>
          <Stroked size={180} color={C.yellow} stroke={C.navy} sw={30} style={{display: 'inline-block', filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            相手
          </Stroked>
        </div>
      </div>
      {/* 予定表: 自分の予定が「空き」扱いになり、依頼で埋まる */}
      {grid > 0 && <WeekGrid t={t} p={grid} />}
    </Fill>
  );
};

const WeekGrid: React.FC<{t: number; p: number}> = ({t, p}) => {
  const days = ['月', '火', '水', '木', '金'];
  const cw = 150;
  const gap = (CW - cw * 5) / 4;
  const mine: [number, number][] = [[0, 1], [1, 0], [2, 2], [3, 1], [4, 0], [4, 2]];
  const blank = ease(t, Q.aite_jikan, 0.4);
  return (
    <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 920, opacity: p, transform: `translateY(${(1 - p) * 40}px)`}}>
      {days.map((d, i) => (
        <div key={d} style={{position: 'absolute', left: i * (cw + gap), width: cw, top: 0}}>
          <div style={{height: 70, borderRadius: 18, background: C.navy2, color: C.white, fontSize: 46, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{d}</div>
          {[0, 1, 2].map((r) => {
            const isMine = mine.some(([c, rr]) => c === i && rr === r);
            if (!isMine) return <div key={r} style={{marginTop: 14, height: 92, borderRadius: 16, background: 'rgba(255,255,255,0.06)'}} />;
            const k = mine.findIndex(([c, rr]) => c === i && rr === r);
            const fill = ease(t, Q.atsukawa - 0.1 + k * 0.12, 0.25);
            return (
              <div key={r} style={{position: 'relative', marginTop: 14, height: 92}}>
                {/* 自分の予定 → 点線の「空き」 */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 16,
                    background: C.emerald,
                    opacity: 1 - blank,
                  }}
                />
                <div style={{position: 'absolute', inset: 0, borderRadius: 16, border: '5px dashed rgba(255,255,255,0.6)', opacity: blank}} />
                {/* 依頼で埋まる */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 16,
                    borderBottomLeftRadius: 4,
                    background: C.white,
                    opacity: clamp01(fill * 2),
                    transform: `translateY(${(1 - fill) * -60}px)`,
                    boxShadow: '0 8px 18px rgba(0,0,0,0.35)',
                  }}
                />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

/* ---------------- シーン3: 結論（返しの一言） ---------------- */
const Answer: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.ansStart, B.ansEnd, 0.3);
  if (v <= 0) return null;
  const pin = pop(t, B.ansStart + 0.05, 13);
  const pb = pop(t, S.s6.start - 0.12, 12);
  const l2 = ease(t, Q.raishu - 0.05, 0.25);
  const line: React.CSSProperties = {display: 'block', lineHeight: 1.24};
  const hl = (bg: string): React.CSSProperties => ({background: bg, color: C.navy, borderRadius: 16, padding: '0 12px', margin: '0 4px'});
  return (
    <Fill style={{opacity: v}}>
      <div style={{position: 'absolute', left: SAFE.left + 30, top: 330, opacity: 0.75}}>
        <InBubble text={ASK} size={56} p={pin} />
      </div>
      {/* 送信: 返しの一言（特大・字幕は出さない） */}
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
            fontSize: 90,
            padding: '44px 46px 50px',
            borderRadius: 60,
            borderBottomRightRadius: 14,
            boxShadow: '0 24px 60px rgba(0,0,0,0.45), 0 0 60px rgba(0,209,178,0.3)',
            whiteSpace: 'nowrap',
            letterSpacing: '-0.03em',
          }}
        >
          <span style={line}>
            今は<span style={hl(C.white)}>A</span>を
          </span>
          <span style={line}>優先しています。</span>
          <span style={{...line, opacity: 0.25 + 0.75 * l2, marginTop: 14}}>
            <span style={hl(C.yellow)}>来週月曜</span>なら
          </span>
          <span style={{...line, opacity: 0.25 + 0.75 * l2}}>対応できます</span>
        </div>
        <svg width={70} height={56} viewBox="0 0 30 24" style={{position: 'absolute', right: -32, bottom: 0}}>
          <path d="M0 0 V24 H30 C18 21 8 13 0 0 Z" fill={C.emerald} />
        </svg>
      </div>
    </Fill>
  );
};

/* ---------------- シーン4: 図解（境界線の2要素 → 順番 → 相手の2択） ---------------- */
const ElemCard: React.FC<{p: number; color: string; head: React.ReactNode; l1: string; l2: string; badge?: number}> = ({p, color, head, l1, l2, badge = 0}) => (
  <div
    style={{
      position: 'relative',
      width: 400,
      height: 380,
      borderRadius: 40,
      background: 'rgba(28,37,65,0.95)',
      border: `6px solid ${color}`,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 22,
      opacity: clamp01(p * 2),
      transform: `translateY(${(1 - p) * 60}px)`,
      boxShadow: `0 0 34px ${color}44`,
    }}
  >
    {head}
    <div style={{textAlign: 'center', fontWeight: 900, color: C.white, lineHeight: 1.18}}>
      <div style={{fontSize: 52}}>{l1}</div>
      <div style={{fontSize: 70}}>{l2}</div>
    </div>
    {badge > 0 && (
      <div style={{position: 'absolute', left: -22, top: -26}}>
        <Badge n="1" p={badge} />
      </div>
    )}
  </div>
);

const ChoiceCard: React.FC<{p: number; color: string; icon: React.ReactNode; lines: string[]; hi: number}> = ({p, color, icon, lines, hi}) => (
  <div
    style={{
      width: 400,
      height: 400,
      borderRadius: 40,
      background: 'rgba(28,37,65,0.95)',
      border: `6px solid ${color}`,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 22,
      opacity: clamp01(p * 2),
      transform: `translateY(${(1 - p) * 70 - hi * 14}px)`,
      boxShadow: `0 0 ${20 + 30 * hi}px ${color}66`,
    }}
  >
    {icon}
    <div style={{textAlign: 'center', fontWeight: 900, color: C.white, lineHeight: 1.12}}>
      {lines.map((l) => (
        <div key={l} style={{fontSize: 76}}>
          {l}
        </div>
      ))}
    </div>
  </div>
);

const Diagram: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.dgStart, B.dgEnd, 0.3);
  if (v <= 0) return null;
  const p1 = pop(t, Q.gyomu - 0.1, 12);
  const p2 = pop(t, Q.jiki - 0.05, 12);
  const line = ease(t, Q.kyokai - 0.05, 0.5);
  const chip = pop(t, Q.kyokai + 0.25, 11);
  const ask = pop(t, S.s8.start + 0.2, 12);
  const bump = ease(t, Q.kyokai + 0.35, 0.18) - ease(t, Q.kyokai + 0.53, 0.25);
  // s9: 断る（×）→ 消えて順番（1, 2）
  const cross = pop(t, Q.kotowaru - 0.05, 12) * (1 - ease(t, Q.junban - 0.2, 0.3));
  const order = ease(t, Q.junban, 0.3);
  const lineDim = ease(t, Q.junban, 0.4);
  // s10: 2要素カードを上に縮め、相手の2択を出す
  const c = ease(t, S.s10.start - 0.3, 0.45);
  const pa = pop(t, Q.aite2 - 0.05, 12);
  const pm = pop(t, Q.matsu - 0.08, 12);
  const pb = pop(t, Q.betsu - 0.08, 12);
  const hi = (k: number) => Math.sin(clamp01((t - Q.erabu - k * 0.2) / 0.55) * Math.PI);
  const lineY = 780;
  return (
    <Fill style={{opacity: v}}>
      {/* 境界線の2要素（s10で上へ縮む） */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.left,
          width: CW,
          top: 300,
          display: 'flex',
          justifyContent: 'space-between',
          transformOrigin: '50% 0%',
          transform: `translateY(${-30 * c}px) scale(${1 - 0.42 * c})`,
        }}
      >
        <ElemCard
          p={p1}
          color={C.emerald}
          head={<div style={{width: 130, height: 130, borderRadius: 26, background: C.emerald, color: C.navy, fontSize: 104, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1}}>A</div>}
          l1="今の"
          l2="優先業務"
          badge={order * (1 - c)}
        />
        <ElemCard
          p={p2}
          color={C.yellow}
          head={<Chip bg={C.yellow} size={66} style={{padding: '22px 30px'}}>来週月曜</Chip>}
          l1="対応できる"
          l2="時期"
        />
      </div>
      {/* 境界線と、線の手前で止まる依頼（s10で消える） */}
      <Fill style={{opacity: 1 - c}}>
        <svg width={CW} height={20} viewBox={`0 0 ${CW} 20`} style={{position: 'absolute', left: SAFE.left, top: lineY - 10, overflow: 'visible'}}>
          {line > 0.01 && <line x1={0} y1={10} x2={CW * line} y2={10} stroke={C.yellow} strokeWidth={12} strokeDasharray="34 20" strokeLinecap="round" opacity={1 - 0.5 * lineDim} />}
        </svg>
        <div style={{position: 'absolute', left: SAFE.left, width: CW, top: lineY - 58, display: 'flex', justifyContent: 'center', opacity: clamp01(chip * 2), transform: `scale(${0.5 + 0.5 * chip})`}}>
          <Chip bg={C.yellow} size={76} style={{border: `6px solid ${C.navy}`}}>
            境界線
          </Chip>
        </div>
        <div style={{position: 'absolute', left: SAFE.left + 60, top: 920 - bump * 40, display: 'flex', alignItems: 'center', gap: 26}}>
          <div style={{position: 'relative'}}>
            <InBubble text={ASK} size={64} p={ask} />
            {/* ×（断る、ではない） */}
            <div style={{position: 'absolute', right: -40, top: -40, opacity: clamp01(cross * 2), transform: `scale(${0.4 + 0.6 * cross})`}}>
              <Cross size={110} />
            </div>
            <div style={{position: 'absolute', left: -30, top: -36}}>
              <Badge n="2" p={order} />
            </div>
          </div>
          <div style={{opacity: order, transform: `translateX(${(1 - order) * 40}px)`}}>
            <Chip bg={C.yellow} size={56}>来週月曜</Chip>
          </div>
        </div>
      </Fill>
      {/* 相手の2択 */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 560, display: 'flex', justifyContent: 'center', opacity: clamp01(pa * 2) * c, transform: `scale(${0.6 + 0.4 * pa})`}}>
        <Chip bg={C.coral} color={C.white} size={70} style={{padding: '16px 52px'}}>
          相手
        </Chip>
      </div>
      <svg width={CW} height={150} viewBox={`0 0 ${CW} 150`} style={{position: 'absolute', left: SAFE.left, top: 660, overflow: 'visible', opacity: c}}>
        {[0, 1].map((k) => {
          const x = k === 0 ? 200 : CW - 200;
          const p = ease(t, (k === 0 ? Q.matsu : Q.betsu) - 0.25, 0.3);
          return <path key={k} d={`M${CW / 2} 0 C${CW / 2} 70 ${x} 50 ${x} 130`} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={7} strokeDasharray={260} strokeDashoffset={260 * (1 - p)} strokeLinecap="round" />;
        })}
      </svg>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 800, display: 'flex', justifyContent: 'space-between', opacity: c}}>
        <ChoiceCard p={pm} color={C.emerald} icon={<Hourglass size={140} t={t} />} lines={['待つ']} hi={hi(0)} />
        <ChoiceCard p={pb} color={C.yellow} icon={<Pass size={140} />} lines={['別の人に', '頼む']} hi={hi(1)} />
      </div>
    </Fill>
  );
};

/* ---------------- シーン5: まとめ＋チャンネル登録 ---------------- */
const Summary: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sumStart, END + 1, 0.3);
  if (v <= 0) return null;
  const m1 = pop(t, S.s11.start - 0.1, 12);
  const m2 = pop(t, Q.anata - 0.1, 10);
  const cta = pop(t, B.cta, 12);
  const tap = t > B.cta + 1.0 ? Math.max(0, Math.sin((t - B.cta - 1.0) * 5)) : 0;
  return (
    <Fill style={{opacity: v}}>
      {/* まとめの一文（字幕は出さない） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 520, textAlign: 'center'}}>
        <div style={{opacity: clamp01(m1 * 2), transform: `translateY(${(1 - m1) * 40}px)`}}>
          <Stroked size={84} color={C.white} stroke={C.navy} sw={16} style={{display: 'inline-block'}}>
            引き受ける量は、
          </Stroked>
        </div>
        <div style={{marginTop: 30, opacity: clamp01(m2 * 2), transform: `scale(${0.6 + 0.4 * m2})`}}>
          <Stroked size={130} color={C.yellow} stroke={C.navy} sw={26} style={{display: 'inline-block', filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            あなたが
          </Stroked>
          <br />
          <Stroked size={150} color={C.yellow} stroke={C.navy} sw={28} style={{display: 'inline-block', filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            決められる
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

export const Boundary: React.FC = () => {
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
      <Audio src={staticFile('narration2.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル ---------------- */
export const BoundaryThumb: React.FC = () => {
  useFonts('断り方また同じ仕事境界線の返しこれもお願い');
  const pile = [
    {x: 90, y: 1600, rot: -4},
    {x: 250, y: 1470, rot: 3},
    {x: 120, y: 1345, rot: -2},
  ];
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      {/* 背景の図解: 積み上がる吹き出しと、手前の境界線 */}
      {pile.map((b, i) => (
        <div key={i} style={{position: 'absolute', left: b.x, top: b.y, transform: `rotate(${b.rot}deg)`, opacity: 0.55 + i * 0.12}}>
          <InBubble text={ASK} size={72} p={1} />
        </div>
      ))}
      <svg width={1080} height={20} style={{position: 'absolute', left: 0, top: 1265}}>
        <line x1={60} y1={10} x2={1020} y2={10} stroke={C.yellow} strokeWidth={14} strokeDasharray="40 24" strokeLinecap="round" />
      </svg>
      <Fill style={{background: 'radial-gradient(ellipse 95% 38% at 50% 38%, rgba(11,19,43,0.92), rgba(11,19,43,0.1) 100%)'}} />
      {/* 上部バッジ */}
      <div style={{position: 'absolute', top: 300, width: '100%', textAlign: 'center'}}>
        <Chip bg={C.emerald} color={C.navy} size={88} style={{border: '6px solid #000', boxShadow: '0 12px 40px rgba(0,0,0,0.45)'}}>
          断り方
        </Chip>
      </div>
      {/* また同じ仕事（白・大） */}
      <div style={{position: 'absolute', top: 530, width: '100%', textAlign: 'center'}}>
        <Stroked size={140} color={C.white} stroke="#000" sw={26} style={{display: 'inline-block'}}>
          また同じ仕事
        </Stroked>
      </div>
      {/* 境界線の返し（イエロー特大・黒太縁取り） */}
      <div style={{position: 'absolute', top: 760, width: '100%', textAlign: 'center', transform: 'rotate(-4deg)'}}>
        <Stroked size={225} color={C.yellow} stroke="#000" sw={40} style={{display: 'inline-block'}}>
          境界線の
        </Stroked>
        <br />
        <Stroked size={225} color={C.yellow} stroke="#000" sw={40} style={{display: 'inline-block'}}>
          返し
        </Stroked>
      </div>
    </AbsoluteFill>
  );
};
