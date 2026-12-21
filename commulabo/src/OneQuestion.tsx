// コミュラボ Shorts 7本目「質問攻めにならない聞き返し」
// 実写・外部画像・AI人物なし。人型ピクト・吹き出し・バーはすべてコード描画。
// タイムライン（文・字幕・キューの時刻）は voice/synth.py が書き出す timeline7.json から読む。
// 構成: 答え先出し(s1) → 場面圧縮: 質問の吹き出しが3つ並び、相手の答えが短くなる(s2-s4)
//      → 返し: 吹き出しを1つに絞る → 答えが返る → 次の質問が決まる(s5-s7)
//      → 締め(s8-s9) → シリーズ表記・次回予告(s10-s11)
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline7.json';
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

// テンポ改訂: 図解の動きを共通部品より速くする（ばねは1.5倍速、イーズは0.65倍の時間）
const SPEED = 1.5;
const pop = (t: number, t0: number, damping = 11) => pop0(t0 + (t - t0) * SPEED, t0, damping);
const ease = (t: number, t0: number, d = 0.3) => ease0(t, t0, d * 0.65);
const S = Object.fromEntries(T.sentences.map((s) => [s.id, s]));
const Q = T.cues;

// 尺は音声実尺から決める: 次回予告の後は短く切る（38〜42秒に収める）
export const ONE_QUESTION_FRAMES = Math.max(38 * FPS, Math.min(42 * FPS, Math.ceil((T.audio_duration + 0.4) * FPS)));
const END = ONE_QUESTION_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  openEnd: S.s1.end + 0.15,
  sceneStart: S.s1.end + 0.05,
  sceneEnd: S.s4.end + 0.55,
  askStart: S.s4.end + 0.45,
  askEnd: S.s7.end + 0.85,
  sumStart: S.s7.end + 0.75,
  sumEnd: S.s9.end + 0.75,
  endStart: S.s9.end + 0.65,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  '質問攻めにならない聞き返しは1回に1つ？いつまでですか誰が担当ですか予算はいくらですかまず1つだけ聞いていいですか期限はどうなっていますか次の質問迷う瞬間の返し#7次回謝りすぎない謝り方…';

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

/** 「1」の丸バッジ（1つに絞った印） */
const OneBadge: React.FC<{size: number; p?: number}> = ({size, p = 1}) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      background: C.yellow,
      color: C.navy,
      fontSize: size * 0.62,
      fontWeight: 900,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: `0 0 0 ${size * 0.08}px ${C.navy}, 0 10px 24px rgba(0,0,0,0.45)`,
      opacity: clamp01(p * 2),
      transform: `scale(${0.4 + 0.6 * clamp01(p)})`,
      flexShrink: 0,
    }}
  >
    1
  </div>
);

/** 答えの中身（文字の代わりに横棒。w で長さ） */
const AnswerBars: React.FC<{w: number; rows?: number}> = ({w, rows = 2}) => (
  <div style={{display: 'flex', flexDirection: 'column', gap: 14, padding: '6px 0'}}>
    {Array.from({length: rows}).map((_, k) => (
      <div key={k} style={{height: 18, width: Math.max(18, w * (k === rows - 1 && rows > 1 ? 0.65 : 1)), borderRadius: 9, background: 'rgba(11,19,43,0.35)'}} />
    ))}
  </div>
);

/** 小さな吹き出しアイコン（文字なし） */
const MiniBubble: React.FC<{color: string; w?: number}> = ({color, w = 110}) => (
  <svg width={w} height={w * 0.8} viewBox="0 0 110 88">
    <rect x={4} y={4} width={102} height={64} rx={26} fill={color} />
    <path d="M78 64 L98 86 L66 66 Z" fill={color} />
    <text x={55} y={50} textAnchor="middle" fontSize={44} fontWeight={900} fill={C.navy} fontFamily={FONT}>
      ？
    </text>
  </svg>
);

/* ---------------- シーン1: 答えを先に出す（0フレーム目から見出しを表示） ---------------- */
const Open: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, -1, B.openEnd, 0.12);
  if (v <= 0) return null;
  const hl = pop(t, Q.ikkai - 0.05, 10);
  const kiku = pop(t, Q.kiku - 0.1, 11);
  return (
    <Fill style={{opacity: v}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 290, textAlign: 'center'}}>
        <Stroked size={76} color={C.white} stroke={C.navy} sw={14} style={{display: 'inline-block'}}>
          質問攻めにならない
        </Stroked>
      </div>
      {/* 最初のフレームで「聞き返しは1回に1つ」と分かる見出し */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 410, textAlign: 'center'}}>
        <Stroked size={130} color={C.white} stroke={C.navy} sw={22} style={{display: 'inline-block'}}>
          聞き返しは
        </Stroked>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 580, textAlign: 'center'}}>
        <div style={{display: 'inline-block', transform: `scale(${1 + 0.1 * Math.sin(Math.PI * clamp01(hl))})`}}>
          <Stroked size={180} color={C.yellow} stroke={C.navy} sw={32} style={{filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            1回に1つ
          </Stroked>
        </div>
      </div>
      {/* 自分（エメラルド）が「？」を1つだけ、相手（白）へ */}
      <div style={{position: 'absolute', left: SAFE.left + 60, top: 1190}}>
        <Person color="rgba(255,255,255,0.92)" size={0.6} />
      </div>
      <div style={{position: 'absolute', left: SAFE.right - 60 - 144, top: 1190}}>
        <Person color={C.emerald} size={0.6} />
      </div>
      <div style={{position: 'absolute', right: 1080 - (SAFE.right - 60 - 144) + 10, top: 960, display: 'flex', alignItems: 'center', gap: 22}}>
        <OneBadge size={96} p={1} />
        <div style={{transform: `scale(${1 + 0.12 * Math.sin(Math.PI * clamp01(kiku))})`, transformOrigin: '100% 100%'}}>
          <Bubble side="right" size={110} p={1} pad={[20, 60]}>
            ？
          </Bubble>
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- シーン2: 場面圧縮（質問を3つ並べる → 相手の答えが短くなる） ---------------- */
const QS = ['いつまでですか？', '誰が担当ですか？', '予算はいくらですか？'];
const QY = [560, 730, 900];
const SELF_X = SAFE.right - 144 - 10;
const Scene: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sceneStart, B.sceneEnd, 0.12);
  if (v <= 0) return null;
  // s2: 自分が出る → 「つい並べる」で空の吹き出し枠が3つ並ぶ
  const me = pop(t, S.s2.start - 0.25, 13);
  const frames = [0, 1, 2].map((i) => pop(t, Q.narabe + i * 0.15, 12));
  // 「分からないことが多いと」: 自分のまわりに「？」が増える（並べ始めると消える）
  const qm = [0, 1, 2, 3, 4].map((i) => pop(t, S.s2.start + 0.1 + i * 0.2, 11));
  const qmOff = 1 - ease(t, Q.narabe - 0.1, 0.3);
  const QM = [
    {x: -150, y: 30, s: 90, r: -12},
    {x: -60, y: -60, s: 70, r: 8},
    {x: -250, y: -20, s: 80, r: 14},
    {x: -260, y: 120, s: 64, r: -4},
    {x: -130, y: 190, s: 110, r: 10},
  ];
  // s3: 台詞に合わせて吹き出しが埋まる
  const fill = [S.s3.start - 0.05, Q.q2 - 0.05, Q.q3 - 0.05].map((c) => pop(t, c, 11));
  // s4: 相手に負担がのしかかり、答えが短くなる
  // s3 の後の間: 相手が出て、質問がミニ吹き出しになって相手の頭上に落ちる
  const pa = pop(t, S.s3.end + 0.05, 13);
  const load = [0, 1, 2].map((i) => pop(t, S.s3.end + 0.3 + i * 0.18, 10));
  const squash = Math.max(0.35 * ease(t, S.s3.end + 0.45, 0.4), ease(t, Q.futan, 0.4));
  const ans = pop(t, Q.mijikaku - 0.9, 12);
  // 「短くなります」から s4 の後の間にかけて答えが縮み続け、矢印が下がる
  const shrink = interpolate(t, [Q.mijikaku - 0.1, S.s4.end + 0.4], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => 1 - Math.pow(1 - x, 2)});
  const arrow = pop(t, Q.mijikaku + 0.35, 10);
  const sink = ease(t, S.s4.end, 0.6);

  return (
    <Fill style={{opacity: v}}>
      {/* 自分（エメラルド） */}
      <div style={{position: 'absolute', left: SELF_X, top: 300 + (1 - me) * 40, opacity: clamp01(me * 2)}}>
        <Person color={C.emerald} size={0.6} />
        {QM.map((m, i) => (
          <div key={i} style={{position: 'absolute', left: 50 + m.x, top: m.y, fontSize: m.s, fontWeight: 900, color: i % 2 ? C.yellow : C.white, opacity: clamp01(qm[i] * 2) * qmOff * 0.9, transform: `scale(${0.4 + 0.6 * qm[i]}) rotate(${m.r}deg)`}}>
            ？
          </div>
        ))}
      </div>
      {/* 質問の吹き出し3つ */}
      {QS.map((q, i) => (
        <div key={i} style={{position: 'absolute', right: 1080 - SAFE.right + 20, top: QY[i]}}>
          <div style={{position: 'relative'}}>
            <Bubble side="right" size={62} p={frames[i]} dashed pad={[22, 36]} style={{opacity: clamp01(frames[i] * 2) * (1 - fill[i])}}>
              <span style={{visibility: 'hidden'}}>{q}</span>
            </Bubble>
            <div style={{position: 'absolute', right: 0, top: 0}}>
              <Bubble side="right" size={62} p={fill[i]} pad={[22, 36]}>
                {q}
              </Bubble>
            </div>
          </div>
        </div>
      ))}
      {/* 相手（白）: 3つの重りがのって沈む */}
      <div style={{position: 'absolute', left: SAFE.left + 30, top: 1180 + (1 - pa) * 40, opacity: clamp01(pa * 2)}}>
        <div style={{position: 'absolute', left: 0, top: 0}}>
          <Person color="rgba(255,255,255,0.92)" size={0.6} squash={0.9 * squash} />
        </div>
        {/* 重り（ミニ吹き出し）が頭上に積まれる */}
        <div style={{position: 'absolute', left: 4, top: -200 + 26 * squash, display: 'flex', flexDirection: 'column-reverse', alignItems: 'center', gap: 0}}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{opacity: clamp01(load[i] * 2), transform: `translateY(${(1 - load[i]) * -120}px) rotate(${(i - 1) * 6}deg)`, marginTop: i === 2 ? 0 : -18}}>
              <MiniBubble color={C.emerald} w={104} />
            </div>
          ))}
        </div>
      </div>
      {/* 相手の答え: 長い → 短い */}
      <div style={{position: 'absolute', left: SAFE.left + 230, top: 1270, display: 'flex', alignItems: 'center', gap: 26}}>
        <Bubble side="left" size={56} p={ans} pad={[24, 34]}>
          <AnswerBars w={interpolate(shrink, [0, 1], [440, 60])} rows={shrink > 0.6 ? 1 : 2} />
        </Bubble>
        <svg width={90} height={110} viewBox="0 0 90 110" style={{opacity: clamp01(arrow * 2), transform: `translateY(${sink * 28}px) scale(${0.4 + 0.6 * clamp01(arrow)})`}}>
          <path d="M45 8 V80" stroke={C.coral} strokeWidth={14} strokeLinecap="round" />
          <path d="M14 62 L45 98 L76 62" fill="none" stroke={C.coral} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </Fill>
  );
};

/* ---------------- シーン3: 返し（吹き出しを1つに絞る → 答えが返る → 次の質問が決まる） ---------------- */
const Ask: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.askStart, B.askEnd, 0.12);
  if (v <= 0) return null;
  // s5: 3つの吹き出しが1つにまとまる
  const me = pop(t, B.askStart, 13);
  const icons = pop(t, B.askStart + 0.1, 12);
  const merge = interpolate(t, [S.s5.start + 0.05, S.s6.start - 0.15], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2)});
  const one = pop(t, S.s6.start - 0.2, 10);
  // s6: 1つだけ聞く
  const qa = pop(t, S.s6.start - 0.05, 11);
  const qb = pop(t, Q.kigen - 0.05, 11);
  // s7: 答えが返る → 次の質問が決まる
  // s6 の後の間: 相手が出て答え始める
  const dimA = ease(t, S.s6.end + 0.05, 0.4);
  const pa = pop(t, S.s6.end + 0.05, 13);
  const ans = pop(t, S.s6.end + 0.3, 11);
  const ok = pop(t, Q.kotae + 0.2, 10);
  const link = ease(t, Q.tsugi - 0.6, 0.5);
  const nx = pop(t, Q.tsugi + 0.05, 11);
  // s7 の後の間: 点線の「次の質問」が塗りの吹き出しに決まる
  const fix = pop(t, S.s7.end + 0.05, 11);

  const iconX = (i: number) => interpolate(merge, [0, 1], [SAFE.left + 40 + i * 150, SAFE.left + 40 + 150]);
  return (
    <Fill style={{opacity: v}}>
      {/* 自分（エメラルド） */}
      <div style={{position: 'absolute', left: SELF_X + 24, top: 290 + (1 - me) * 40, opacity: clamp01(me * 2)}}>
        <Person color={C.emerald} size={0.5} />
      </div>
      {/* 3つ → 1つ（ミニ吹き出しが重なり、「1」が付く） */}
      {[0, 2, 1].map((i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: iconX(i),
            top: 330,
            opacity: clamp01(icons * 2) * (i === 1 ? 1 : 1 - clamp01(merge * 1.3)),
            transform: `scale(${(0.5 + 0.5 * icons) * (i === 1 ? 1 + 0.15 * merge : 1)})`,
          }}
        >
          <MiniBubble color={i === 1 ? C.emerald : 'rgba(255,255,255,0.85)'} w={130} />
        </div>
      ))}
      <div style={{position: 'absolute', left: SAFE.left + 40 + 150 + 120, top: 300}}>
        <OneBadge size={80} p={one} />
      </div>
      {/* 1つだけ聞く（字幕は出さず吹き出しで見せる） */}
      <div style={{position: 'absolute', right: 1080 - SAFE.right + 20, top: 530, opacity: 1 - 0.55 * dimA}}>
        <Bubble side="right" size={60} p={qa} pad={[24, 40]}>
          <div>まず1つだけ</div>
          <div>聞いていいですか？</div>
        </Bubble>
      </div>
      <div style={{position: 'absolute', right: 1080 - SAFE.right + 20, top: 760}}>
        <Bubble side="right" size={66} p={qb} pad={[26, 44]} border={C.yellow}>
          <div>期限は</div>
          <div>どうなっていますか？</div>
        </Bubble>
      </div>
      {/* 相手（白）: 沈まずに答えが返る */}
      <div style={{position: 'absolute', left: SAFE.left + 20, top: 1000 + (1 - pa) * 40, opacity: clamp01(pa * 2)}}>
        <Person color="rgba(255,255,255,0.92)" size={0.5} />
      </div>
      <div style={{position: 'absolute', left: SAFE.left + 180, top: 1010, display: 'flex', alignItems: 'center', gap: 20}}>
        <Bubble side="left" size={56} p={ans} pad={[24, 34]}>
          <AnswerBars w={430} rows={2} />
        </Bubble>
        <Check size={80} p={ok} />
      </div>
      {/* 答え → 次の質問 */}
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: link}}>
        <path d={`M${SAFE.left + 360} 1180 C ${SAFE.left + 360} ${1180 + 90 * link} ${SAFE.left + 420} 1290 ${SAFE.left + 470 + 20 * link} 1290`} fill="none" stroke={C.yellow} strokeWidth={10} strokeLinecap="round" />
        {link > 0.9 && <path d={`M${SAFE.left + 462} 1266 L${SAFE.left + 494} 1290 L${SAFE.left + 462} 1314`} fill="none" stroke={C.yellow} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
      <div style={{position: 'absolute', right: 1080 - SAFE.right + 20, top: 1220}}>
        <div style={{position: 'relative'}}>
          <Bubble side="right" size={60} p={nx} pad={[22, 40]} dashed style={{opacity: clamp01(nx * 2) * (1 - clamp01(fix * 2))}}>
            <span style={{color: C.emerald}}>次の質問</span>
          </Bubble>
          <div style={{position: 'absolute', right: 0, top: 0}}>
            <Bubble side="right" size={60} p={fix} pad={[22, 40]}>
              次の質問
            </Bubble>
          </div>
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- シーン4: 締め（会話が続く図） ---------------- */
const Summary: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sumStart, B.sumEnd, 0.12);
  if (v <= 0) return null;
  const m0 = pop(t, S.s8.start - 0.1, 12);
  const m1 = pop(t, Q.m_ikkai + 0.05, 10);
  // s9: Q（1つ）→ A → Q → A … と交互に続く
  const N = 5;
  const ps = Array.from({length: N}).map((_, i) => pop(t, S.s8.end - 0.3 + i * 0.4, 12));
  const scroll = Math.max(0, t - S.s8.end) * 45;
  return (
    <Fill style={{opacity: v}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 300, textAlign: 'center'}}>
        <div style={{opacity: clamp01(m0 * 2), transform: `translateY(${(1 - m0) * 30}px)`}}>
          <Stroked size={110} color={C.white} stroke={C.navy} sw={20} style={{display: 'inline-block'}}>
            聞き返しは、
          </Stroked>
        </div>
        <div style={{marginTop: 20, opacity: clamp01(m1 * 2), transform: `scale(${0.6 + 0.4 * m1})`}}>
          <Stroked size={190} color={C.yellow} stroke={C.navy} sw={34} style={{display: 'inline-block', filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            1回に1つ
          </Stroked>
        </div>
      </div>
      {/* 会話の流れ（字幕「それで会話は止まりません」と同時） */}
      {ps.map((p, i) => {
        const mine = i % 2 === 0;
        const y = 820 + i * 130 - scroll;
        return mine ? (
          <div key={i} style={{position: 'absolute', right: 1080 - SAFE.right + 20, top: y, display: 'flex', alignItems: 'center', gap: 16}}>
            <OneBadge size={60} p={p} />
            <Bubble side="right" size={56} p={p} pad={[14, 44]}>
              ？
            </Bubble>
          </div>
        ) : (
          <div key={i} style={{position: 'absolute', left: SAFE.left + 20, top: y}}>
            <Bubble side="left" size={50} p={p} pad={[18, 30]}>
              <AnswerBars w={300} rows={2} />
            </Bubble>
          </div>
        );
      })}
    </Fill>
  );
};

/* ---------------- シーン5: シリーズ表記＋次回予告（末尾） ---------------- */
const EndCard: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.endStart, END + 1, 0.12);
  if (v <= 0) return null;
  const sr = pop(t, B.endStart, 12);
  const no = pop(t, S.s10.start + 0.6, 9);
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
            #7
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
          <Stroked size={96} color={C.white} stroke={C.navy} sw={16}>
            謝りすぎない
          </Stroked>
        </div>
        <div style={{opacity: clamp01(nt * 2), transform: `scale(${0.6 + 0.4 * nt})`}}>
          <Stroked size={150} color={C.yellow} stroke={C.navy} sw={28} style={{filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            謝り方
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

export const OneQuestion: React.FC = () => {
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
      <Audio src={staticFile('narration7.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル ---------------- */
export const OneQuestionThumb: React.FC = () => {
  useFonts('質問攻めにならない聞き返しまず1つだけ？');
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      {/* 吹き出しモチーフ: 並べた質問（白・3つ） → 1つに絞った質問（エメラルド） */}
      <div style={{position: 'absolute', left: 90, top: 300, display: 'flex', gap: 14, transform: 'rotate(-4deg)'}}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{opacity: 0.55 + 0.15 * i}}>
            <Bubble side="left" size={70} p={1} pad={[16, 40]}>
              ？
            </Bubble>
          </div>
        ))}
      </div>
      <div style={{position: 'absolute', right: 180, top: 1370, transform: 'rotate(-2deg)', display: 'flex', alignItems: 'center', gap: 24}}>
        <OneBadge size={110} />
        <Bubble side="right" size={84} p={1} pad={[28, 46]}>
          <div>まず1つだけ</div>
        </Bubble>
      </div>
      {/* タイトル */}
      <div style={{position: 'absolute', top: 560, width: '100%', textAlign: 'center'}}>
        <Stroked size={150} color={C.white} stroke="#000" sw={28} style={{display: 'inline-block'}}>
          質問攻めに
        </Stroked>
        <div style={{marginTop: 6}}>
          <Stroked size={150} color={C.white} stroke="#000" sw={28} style={{display: 'inline-block'}}>
            ならない
          </Stroked>
        </div>
        <div style={{transform: 'rotate(-4deg)', marginTop: 14}}>
          <Stroked size={190} color={C.yellow} stroke="#000" sw={38} style={{display: 'inline-block'}}>
            聞き返し
          </Stroked>
        </div>
      </div>
    </AbsoluteFill>
  );
};
