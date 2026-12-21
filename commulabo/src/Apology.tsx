// コミュラボ Shorts 8本目「謝りすぎない謝り方」
// 実写・外部画像・AI人物なし。人型ピクト・吹き出し・箱・バーはすべてコード描画。
// タイムライン（文・字幕・キューの時刻）は voice/synth.py が書き出す timeline8.json から読む。
// 構成: 答え先出し(s1) → 場面圧縮: 「すみません」の吹き出しが積み上がり、相手が困る(s2-s3)
//      → 返し: 謝罪1回→原因→対策の3つの箱(s4-s6) → 締め(s7-s8) → シリーズ表記・次回予告(s9-s10)
// 部品（Person/Bubble/Check/OneBadge）と字幕は7本目 OneQuestion.tsx と同じもの。テンポも7本目改訂版に合わせる。
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline8.json';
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

// テンポ改訂: ばねは1.8倍速、イーズは0.55倍の時間（7本目改訂版より速い）
const SPEED = 1.8;
const pop = (t: number, t0: number, damping = 11) => pop0(t0 + (t - t0) * SPEED, t0, damping);
const ease = (t: number, t0: number, d = 0.3) => ease0(t, t0, d * 0.55);
const S = Object.fromEntries(T.sentences.map((s) => [s.id, s]));
const Q = T.cues;

// 尺は音声実尺から決める（テンポ改訂: 34〜38秒）
export const APOLOGY_FRAMES = Math.max(34 * FPS, Math.min(38 * FPS, Math.ceil((T.audio_duration + 0.9) * FPS)));
const END = APOLOGY_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  openEnd: S.s1.end + 0.15,
  sceneStart: S.s1.end + 0.05,
  sceneEnd: S.s3.end + 0.4,
  askStart: S.s3.end + 0.3,
  askEnd: S.s6.end + 0.65,
  sumStart: S.s6.end + 0.55,
  sumEnd: S.s8.end + 0.6,
  endStart: S.s8.end + 0.5,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  '謝りすぎない謝り方謝るのは1回だけすみません大丈夫です…原因対策？謝罪申し訳ありません確認漏れ送る前にチェックリストで確認1回1つ謝罪は1回、残りは原因と対策迷う瞬間の返し#8次回頼みごとを断られにくくする一言';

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

/** 「すみません」の小さな吹き出し（積み上げ用） */
const Sorry: React.FC<{size: number; p: number; color?: string}> = ({size, p, color}) => (
  <Bubble side="right" size={size} p={p} pad={[size * 0.3, size * 0.55]} color={color}>
    すみません
  </Bubble>
);

/** ミスの印（書類＋コーラルの×） */
const Mistake: React.FC<{p: number}> = ({p}) => (
  <svg width={150} height={170} viewBox="0 0 150 170" style={{opacity: clamp01(p * 2), transform: `scale(${0.4 + 0.6 * clamp01(p)}) rotate(-6deg)`, overflow: 'visible'}}>
    <rect x={10} y={10} width={110} height={140} rx={14} fill="rgba(255,255,255,0.9)" />
    {[0, 1, 2, 3].map((k) => (
      <rect key={k} x={28} y={38 + k * 26} width={k === 3 ? 44 : 74} height={10} rx={5} fill={C.navy3} />
    ))}
    <circle cx={112} cy={130} r={34} fill={C.coral} />
    <path d="M98 116 L126 144 M126 116 L98 144" stroke={C.white} strokeWidth={9} strokeLinecap="round" />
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

/* ---------------- シーン1: 答えを先に出す（0フレーム目から見出しを表示） ---------------- */
const Open: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, -1, B.openEnd, 0.12);
  if (v <= 0) return null;
  const hl = pop(t, Q.ikkai - 0.05, 10);
  const one = pop(t, Q.ikkai + 0.2, 11);
  return (
    <Fill style={{opacity: v}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 290, textAlign: 'center'}}>
        <Stroked size={76} color={C.white} stroke={C.navy} sw={14} style={{display: 'inline-block'}}>
          謝りすぎない謝り方
        </Stroked>
      </div>
      {/* 最初のフレームで「謝るのは1回だけ」と分かる見出し */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 410, textAlign: 'center'}}>
        <Stroked size={130} color={C.white} stroke={C.navy} sw={22} style={{display: 'inline-block'}}>
          謝るのは
        </Stroked>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 580, textAlign: 'center'}}>
        <div style={{display: 'inline-block', transform: `scale(${1 + 0.1 * Math.sin(Math.PI * clamp01(hl))})`}}>
          <Stroked size={180} color={C.yellow} stroke={C.navy} sw={32} style={{filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            1回だけ
          </Stroked>
        </div>
      </div>
      {/* 相手（白）と自分（エメラルド）。「すみません」は1つだけ */}
      <div style={{position: 'absolute', left: SAFE.left + 60, top: 1190}}>
        <Person color="rgba(255,255,255,0.92)" size={0.6} />
      </div>
      <div style={{position: 'absolute', left: SAFE.right - 60 - 144, top: 1190}}>
        <Person color={C.emerald} size={0.6} />
      </div>
      <div style={{position: 'absolute', right: 1080 - SAFE.right + 20, top: 975, display: 'flex', alignItems: 'center', gap: 22}}>
        <div style={{transform: `scale(${1 + 0.15 * Math.sin(Math.PI * clamp01(one))})`}}>
          <OneBadge size={96} p={1} />
        </div>
        <Bubble side="right" size={78} p={1} pad={[22, 44]}>
          すみません
        </Bubble>
      </div>
    </Fill>
  );
};

/* ---------------- シーン2: 場面圧縮（「すみません」が積み上がる → 相手が困る） ---------------- */
const SELF_X = SAFE.right - 144 - 10;
const STACK = [
  {dx: 0, r: -3},
  {dx: -40, r: 4},
  {dx: 10, r: -5},
  {dx: -60, r: 3},
  {dx: -10, r: -2},
  {dx: -50, r: 6},
  {dx: 0, r: -4},
];
const Scene: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sceneStart, B.sceneEnd, 0.12);
  if (v <= 0) return null;
  // s2: 自分が出る → 「ミスをしたとき」でミスの印 → 「すみません」が繰り返し積み上がる
  const me = pop(t, S.s2.start - 0.25, 13);
  const miss = pop(t, S.s2.start + 0.15, 10);
  const stackT = [0, 0.38, 0.76, 1.14, 1.52].map((d) => Q.sumimasen + d).concat([Q.daijoubu - 0.35, S.s3.end + 0.05]);
  const st = stackT.map((c) => pop(t, c, 12));
  // s3: 相手が出る → 「原因？」「対策？」の箱 → 「大丈夫です」と言うしかない
  const pa = pop(t, S.s3.start - 0.1, 13);
  const u1 = pop(t, Q.genin - 0.05, 11);
  const u2 = pop(t, Q.taisaku - 0.05, 11);
  const wob = ease(t, Q.wakaranai, 0.9);
  const ok = pop(t, Q.daijoubu - 0.05, 11);
  // 「言うしかなくなります」から s3 の後の間にかけて、相手が縮み、汗が落ちる
  const squash = ease(t, Q.iu, 0.5) * 0.7 + ease(t, S.s3.end, 0.6) * 0.3;
  const drop = (k: number) => clamp01((t - (Q.iu + 0.15 + k * 0.25)) / 0.6);

  return (
    <Fill style={{opacity: v}}>
      {/* 自分（エメラルド）とミスの印 */}
      <div style={{position: 'absolute', left: SELF_X, top: 300 + (1 - me) * 40, opacity: clamp01(me * 2)}}>
        <Person color={C.emerald} size={0.6} />
      </div>
      <div style={{position: 'absolute', left: SELF_X - 210, top: 320}}>
        <Mistake p={miss} />
      </div>
      {/* 「すみません」の吹き出しが下から積み上がる */}
      {STACK.map((s, i) => (
        <div key={i} style={{position: 'absolute', right: 1080 - SAFE.right + 20 - s.dx, top: 1060 - i * 78 - (1 - st[i]) * 60, transform: `rotate(${s.r}deg)`, zIndex: i}}>
          <Sorry size={54} p={st[i]} />
        </div>
      ))}
      {/* 相手（白） */}
      <div style={{position: 'absolute', left: SAFE.left + 30, top: 1180 + (1 - pa) * 40, opacity: clamp01(pa * 2)}}>
        <Person color="rgba(255,255,255,0.92)" size={0.6} squash={squash} />
        {[0, 1].map((k) => (
          <svg key={k} width={34} height={46} viewBox="0 0 34 46" style={{position: 'absolute', left: k ? 150 : -20, top: 20 + 70 * drop(k), opacity: drop(k) > 0 ? 1 - drop(k) * 0.8 : 0}}>
            <path d="M17 2 C 26 18 32 26 32 32 A15 15 0 0 1 2 32 C 2 26 8 18 17 2 Z" fill={C.coral} />
          </svg>
        ))}
      </div>
      {/* 原因も対策も分からない */}
      <div style={{position: 'absolute', left: SAFE.left + 10, top: 640, display: 'flex', flexDirection: 'column', gap: 30}}>
        <Unknown label="原因" p={u1} wob={wob} />
        <Unknown label="対策" p={u2} wob={wob} />
      </div>
      {/* 「大丈夫です…」と言うしかない（字幕は出さず吹き出しで見せる） */}
      <div style={{position: 'absolute', left: SAFE.left + 230, top: 1230, opacity: 1 - 0.35 * ease(t, Q.iu + 0.3, 0.6)}}>
        <Bubble side="left" size={60} p={ok} pad={[24, 36]}>
          大丈夫です…
        </Bubble>
      </div>
    </Fill>
  );
};

/* ---------------- シーン3: 返し（謝罪1回 → 原因 → 対策の3つの箱） ---------------- */
const BOXES = [
  {label: '謝罪', chip: C.yellow, lines: ['申し訳ありません'], count: '1回'},
  {label: '原因', chip: C.emerald, lines: ['確認漏れ'], count: '1つ'},
  {label: '対策', chip: C.emerald, lines: ['送る前に', 'チェックリストで確認'], count: '1つ'},
];
const BOX_Y = [470, 750, 1030];
const Ask: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.askStart, B.askEnd, 0.12);
  if (v <= 0) return null;
  // s4: 積み上がった「すみません」が1つにまとまる
  const icons = pop(t, B.askStart + 0.05, 12);
  const merge = interpolate(t, [S.s4.start + 0.05, S.s4.end - 0.1], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2)});
  const up = ease(t, S.s5.start - 0.1, 0.4);
  // s5: 台詞に合わせて箱が並ぶ
  const bx = [S.s5.start - 0.05, Q.b2 - 0.05, Q.b3 - 0.05].map((c) => pop(t, c, 12));
  const tick = pop(t, Q.check + 0.2, 11);
  // s6: 「謝罪1回、原因1つ、対策1つ」で各箱に数のチップ
  const cnt = [Q.n1, Q.n2, Q.n3].map((c) => pop(t, c + 0.15, 9));
  // s6 の後の間: 相手が出て、分かった印
  const pa = pop(t, S.s6.end + 0.05, 13);
  const ok = pop(t, S.s6.end + 0.3, 10);

  return (
    <Fill style={{opacity: v}}>
      {/* すみませんの山 → 1つ（「1」バッジが付く）。箱が出ると上へ抜けて消える */}
      <div style={{position: 'absolute', left: 0, width: 1080 - (1080 - SAFE.right) - 60, top: 820 - up * 120, opacity: 1 - up, display: 'flex', justifyContent: 'center'}}>
        <div style={{position: 'relative', width: 420, height: 120}}>
          {[3, 2, 1, 0].map((i) => (
            <div key={i} style={{position: 'absolute', right: interpolate(merge, [0, 1], [STACK[i].dx * -1, 0]), top: interpolate(merge, [0, 1], [-i * 80, 0]), opacity: clamp01(icons * 2) * (i === 0 ? 1 : 1 - clamp01(merge * 1.2)), transform: `rotate(${(1 - merge) * STACK[i].r}deg)`}}>
              <Sorry size={66} p={icons} />
            </div>
          ))}
          <div style={{position: 'absolute', left: -60, top: 0}}>
            <OneBadge size={96} p={pop(t, S.s4.end - 0.4, 10)} />
          </div>
        </div>
      </div>
      {/* 3つの箱 */}
      {BOXES.map((b, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: SAFE.left + 20,
            width: CW - 40,
            top: BOX_Y[i] + (1 - bx[i]) * 40,
            opacity: clamp01(bx[i] * 2),
            transform: `scale(${0.85 + 0.15 * bx[i]})`,
          }}
        >
          <div
            style={{
              background: C.navy2,
              border: `5px solid ${b.chip}`,
              borderRadius: 30,
              padding: '22px 30px 26px',
              boxShadow: `0 0 ${40 * Math.sin(Math.PI * clamp01(cnt[i]))}px ${b.chip}, 0 16px 40px rgba(0,0,0,0.4)`,
              position: 'relative',
            }}
          >
            <Chip bg={b.chip} size={44}>
              {b.label}
            </Chip>
            <div style={{marginTop: 12, display: 'flex', alignItems: 'center', gap: 18}}>
              <div>
                {b.lines.map((l, k) => (
                  <Stroked key={k} size={62} color={C.white} stroke={C.navy} sw={10} style={{lineHeight: 1.25}}>
                    {l}
                  </Stroked>
                ))}
              </div>
              {i === 2 && <Check size={70} p={tick} />}
            </div>
            {/* 数のチップ（謝罪1回・原因1つ・対策1つ） */}
            <div style={{position: 'absolute', right: 26, top: 22, opacity: clamp01(cnt[i] * 2), transform: `scale(${0.4 + 0.6 * cnt[i]})`}}>
              <Chip bg={C.white} size={52}>
                {b.count}
              </Chip>
            </div>
          </div>
          {i < 2 && (
            <svg width={60} height={50} viewBox="0 0 60 50" style={{position: 'absolute', left: 60, bottom: -50, opacity: clamp01(bx[i + 1] * 2)}}>
              <path d="M30 4 V34 M12 24 L30 44 L48 24" fill="none" stroke={C.yellow} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </div>
      ))}
      {/* 相手（白）: 原因と対策が分かる */}
      <div style={{position: 'absolute', left: SAFE.left + 30, top: 1400 + (1 - pa) * 40, opacity: clamp01(pa * 2), display: 'flex', alignItems: 'flex-start', gap: 20}}>
        <Person color="rgba(255,255,255,0.92)" size={0.45} />
        <div style={{marginTop: 10}}>
          <Check size={80} p={ok} />
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- シーン4: 締め（謝罪は1回、残りは原因と対策） ---------------- */
const Summary: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.sumStart, B.sumEnd, 0.12);
  if (v <= 0) return null;
  const m0 = pop(t, S.s7.start - 0.1, 12);
  const m1 = pop(t, Q.m_ikkai + 0.05, 10);
  const m2 = pop(t, S.s8.start - 0.05, 12);
  const m3 = pop(t, Q.m_genin + 0.05, 11);
  // バー: 謝罪（小）→ 原因・対策（残り）
  const a = ease(t, Q.m_ikkai, 0.4);
  const g = interpolate(t, [Q.m_genin, S.s8.end], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => 1 - Math.pow(1 - x, 3)});
  // s8 の後の間: 原因・対策の区間を光が流れる
  const shine = clamp01((t - S.s8.end) / 0.5);
  const BW = CW - 60;
  const wA = BW * 0.16;
  const wR = (BW - wA) * g;
  return (
    <Fill style={{opacity: v}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 300, display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 10}}>
        <div style={{opacity: clamp01(m0 * 2), transform: `translateY(${(1 - m0) * 30}px)`}}>
          <Stroked size={120} color={C.white} stroke={C.navy} sw={20}>
            謝罪は
          </Stroked>
        </div>
        <div style={{opacity: clamp01(m1 * 2), transform: `scale(${0.6 + 0.4 * m1})`}}>
          <Stroked size={180} color={C.yellow} stroke={C.navy} sw={32} style={{filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            1回
          </Stroked>
        </div>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 560, textAlign: 'center'}}>
        <div style={{opacity: clamp01(m2 * 2), transform: `translateY(${(1 - m2) * 30}px)`}}>
          <Stroked size={96} color={C.white} stroke={C.navy} sw={16} style={{display: 'inline-block'}}>
            残りは
          </Stroked>
        </div>
        <div style={{marginTop: 10, opacity: clamp01(m3 * 2), transform: `scale(${0.6 + 0.4 * m3})`}}>
          <Stroked size={140} color={C.emerald} stroke={C.navy} sw={26} style={{display: 'inline-block', filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            原因と対策
          </Stroked>
        </div>
      </div>
      {/* 配分のバー */}
      <div style={{position: 'absolute', left: SAFE.left + 30, top: 1000, width: BW, height: 130, borderRadius: 30, background: 'rgba(255,255,255,0.08)', overflow: 'hidden', display: 'flex', opacity: clamp01(m0 * 2)}}>
        <div style={{width: wA * a, height: '100%', background: C.yellow, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 900, color: C.navy, overflow: 'hidden', whiteSpace: 'nowrap'}}>
          謝罪
        </div>
        {[0, 1].map((k) => (
          <div key={k} style={{width: wR / 2, height: '100%', background: k ? '#00B89C' : C.emerald, borderLeft: wR > 4 ? `4px solid ${C.navy}` : undefined, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 56, fontWeight: 900, color: C.navy, overflow: 'hidden', whiteSpace: 'nowrap', position: 'relative'}}>
            {k ? '対策' : '原因'}
          </div>
        ))}
        <div style={{position: 'absolute', top: 0, bottom: 0, left: wA + (BW - wA) * shine - 60, width: 120, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)', opacity: shine > 0 && shine < 1 ? 1 : 0}} />
      </div>
      <div style={{position: 'absolute', left: SAFE.left + 30 + wA / 2 - 40, top: 880}}>
        <OneBadge size={80} p={m1} />
      </div>
    </Fill>
  );
};

/* ---------------- シーン5: シリーズ表記＋次回予告（末尾） ---------------- */
const EndCard: React.FC<{t: number}> = ({t}) => {
  const v = sceneVis(t, B.endStart, END + 1, 0.12);
  if (v <= 0) return null;
  const sr = pop(t, B.endStart, 12);
  const no = pop(t, S.s9.start + 0.6, 9);
  const nx = pop(t, S.s10.start - 0.1, 12);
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
            #8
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
          <Stroked size={90} color={C.white} stroke={C.navy} sw={16}>
            頼みごとを
          </Stroked>
          <Stroked size={90} color={C.white} stroke={C.navy} sw={16} style={{marginTop: 10}}>
            断られにくくする
          </Stroked>
        </div>
        <div style={{opacity: clamp01(nt * 2), transform: `scale(${0.6 + 0.4 * nt})`}}>
          <Stroked size={160} color={C.yellow} stroke={C.navy} sw={28} style={{filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
            一言
          </Stroked>
        </div>
        {/* 次回のモチーフ: 白い吹き出し（中身は伏せる） */}
        <div style={{opacity: clamp01(nt * 2), marginTop: -6}}>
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

export const Apology: React.FC = () => {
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
      <Audio src={staticFile('narration8.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル ---------------- */
export const ApologyThumb: React.FC = () => {
  useFonts('謝りすぎない謝り方すみません謝罪は1回');
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      {/* 吹き出しモチーフ: 積み上がる「すみません」（白・3つ） → 謝罪は1回（エメラルド） */}
      {[0, 1, 2].map((i) => (
        <div key={i} style={{position: 'absolute', left: 80 + i * 70, top: 250 + i * 95, opacity: 0.5 + 0.18 * i, transform: `rotate(${i % 2 ? 4 : -5}deg)`}}>
          <Bubble side="left" size={66} p={1} pad={[16, 38]}>
            すみません
          </Bubble>
        </div>
      ))}
      <div style={{position: 'absolute', right: 180, top: 1380, transform: 'rotate(-2deg)', display: 'flex', alignItems: 'center', gap: 24}}>
        <OneBadge size={110} />
        <Bubble side="right" size={84} p={1} pad={[28, 46]}>
          <div>謝罪は1回</div>
        </Bubble>
      </div>
      {/* タイトル */}
      <div style={{position: 'absolute', top: 640, width: '100%', textAlign: 'center'}}>
        <Stroked size={150} color={C.white} stroke="#000" sw={28} style={{display: 'inline-block'}}>
          謝りすぎない
        </Stroked>
        <div style={{transform: 'rotate(-4deg)', marginTop: 20}}>
          <Stroked size={230} color={C.yellow} stroke="#000" sw={42} style={{display: 'inline-block'}}>
            謝り方
          </Stroked>
        </div>
      </div>
    </AbsoluteFill>
  );
};
