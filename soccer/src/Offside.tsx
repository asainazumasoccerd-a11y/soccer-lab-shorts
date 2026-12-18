import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Stamp, Txt } from './parts';
import { Marks, Subtitles, Sub } from './Subtitle';
import {
  BALL0, CountBadge, GOAL_Y, HALF_D, NINE_AHEAD, NINE_LEVEL, OFFSIDE_D, OPP, PitchTop, Play, PITCH_BOTTOM, playState, toX, toY,
} from './pitch';
import timing from './timing/02-offside.json';

type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];

const MARKS: Marks = [
  [/蹴った瞬間/g, C.yellow],
  [/黄色の9番/g, C.yellow],
  [/横並び/g, C.emerald],
  [/反則にはなりません/g, C.emerald],
  [/オフサイドです/g, C.coral],
];

// 字幕の文言から開始時刻を引く（音声と同じ時計で動かす）
const cue = (contains: string, offset = 0) => {
  const s = subs.find((x) => x.text.includes(contains));
  if (!s) throw new Error(`cue not found: ${contains}`);
  return s.start + offset;
};
const cueEnd = (contains: string, offset = 0) => subs.find((x) => x.text.includes(contains))!.end + offset;
type SceneId = keyof Timing['scenes'];
const scene = (id: SceneId) => T.scenes[id];

const useSceneOpacity = (id: SceneId) => {
  const { t } = useT();
  const s = scene(id);
  const first = id === T.sceneOrder[0];
  const last = id === T.sceneOrder[T.sceneOrder.length - 1];
  return Math.min(first ? 1 : lin(t, s.start, s.start + 0.25), last ? 1 : lin(t, s.end, s.end + 0.25, 1, 0));
};

const Abs: React.FC<{ x?: number; y: number; w?: number; center?: boolean; children: React.ReactNode; style?: React.CSSProperties }> = ({ x = SAFE.left, y, w = SAFE.right - SAFE.left, center, children, style }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: w, display: 'flex', flexDirection: 'column', alignItems: center ? 'center' : 'flex-start', ...style }}>{children}</div>
);
const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>{children}</svg>
);
const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

// ---- 主要な時刻 ----
const RW = scene('rewind').start;             // 巻き戻し開始
const RW_END = RW + 1.15;                      // 「蹴った瞬間」で静止
const RUN_SAFE = cue('そこから走って', 0.15);   // 横並びから走ってパスを受ける
const NG = scene('ng').start;                  // 一歩前の場面へ戻す
const NG_END = NG + 0.6;
const RUN_NG = cue('でも、そのパス', 0.35);       // 一歩前から走ってパスに触れる
const RW2 = cue('見るのは', 0.1);               // まとめで「蹴った瞬間」へ戻す
const RW2_END = RW2 + 0.85;
const RUN_DUR = 1.6;

// 時刻 → プレーの進み具合 u（0=蹴った瞬間、1=受けた瞬間）
const playU = (t: number) => {
  if (t < RW) return lin(t, 0.15, 1.75, 0.3, 1);
  if (t < RUN_SAFE) return 1 - easeInOut(lin(t, RW + 0.05, RW_END));
  if (t < NG) return lin(t, RUN_SAFE, RUN_SAFE + RUN_DUR);
  if (t < RUN_NG) return 1 - easeInOut(lin(t, NG, NG_END));
  if (t < RW2) return lin(t, RUN_NG, RUN_NG + RUN_DUR);
  return 1 - easeInOut(lin(t, RW2, RW2_END));
};
// 巻き戻し演出の強さ
const rewindFx = (t: number) => {
  const seg = (a: number, b: number) => Math.min(lin(t, a - 0.05, a + 0.1), lin(t, b - 0.1, b + 0.05, 1, 0));
  return Math.max(seg(RW, RW_END), seg(NG, NG_END), seg(RW2, RW2_END));
};
// 静止（「蹴った瞬間」）表示
const frozen = (t: number) =>
  (t >= RW_END && t < RUN_SAFE) || (t >= NG_END && t < RUN_NG) || t >= RW2_END;

// ---------------- 盤面（全シーン共通の平面図） ----------------
const Board: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const u = playU(t);
  const ahead = t >= NG ? sp(cue('一歩前', 0.25), 'soft') : 0;
  const nineStart = { d: NINE_LEVEL.d + (NINE_AHEAD.d - NINE_LEVEL.d) * ahead, w: NINE_LEVEL.w };
  const s = playState(u, nineStart);
  const lineY = toY(OFFSIDE_D);

  // 判定線
  const lineDraw = t < NG ? lin(t, cue('後方から2人目の相手と', 0.45), cue('後方から2人目の相手と', 1.0)) : 1;
  const lineGreen = t < NG ? lin(t, cue('横並びなら'), cue('横並びなら', 0.3)) : 0;
  const lineFade = t >= NG ? 1 : lin(t, RUN_SAFE, RUN_SAFE + 0.4, 1, 0.45);
  const linePulse = t >= NG ? lin(t, cue('後方から2人目の相手よりも'), cue('後方から2人目の相手よりも', 0.25)) * lin(t, cue('後方から2人目の相手よりも', 0.9), cue('後方から2人目の相手よりも', 1.3), 1, 0) : 0;
  const lineColor = lineGreen > 0.5 ? C.emerald : C.yellow;

  // 後方からの順番（GK を 1 人目として数える）
  const badgeOn = t < RUN_SAFE
    ? [sp(cue('後方から2人目の相手と', -0.1)), sp(cue('後方から2人目の相手と', 0.3))]
    : t >= NG && t < RUN_NG ? [sp(cue('後方から2人目の相手よりも', -0.1)), sp(cue('後方から2人目の相手よりも', 0.2))] : [0, 0];
  const badgeOff = t < RUN_SAFE ? lin(t, cue('横並びなら', 0.2), cue('横並びなら', 0.5), 1, 0) : lin(t, cue('ゴールに近い', 0.6), cue('ゴールに近い', 0.9), 1, 0);

  // 横並び：9番と 4番を同時に示す
  const level = t < NG ? sp(cue('横並びです')) * lin(t, RUN_SAFE - 0.3, RUN_SAFE, 1, 0) : 0;
  // 9番の強調
  const ring9 = t < RW ? sp(1.75) * lin(t, cue('そこじゃない', 0.5), cue('そこじゃない', 0.9), 1, 0)
    : t < NG ? sp(cue('黄色の9番')) * lin(t, RUN_SAFE, RUN_SAFE + 0.3, 1, 0)
    : t < RUN_NG ? sp(cue('一歩前', 0.2)) : 1;
  const ring9Color = t >= NG ? C.coral : C.yellow;
  // 蹴る味方（8番）とボール
  const kickRing = t < NG ? sp(cue('味方がボール', 0.2)) * lin(t, cue('黄色の9番', -0.2), cue('黄色の9番', 0.2), 1, 0)
    : t >= RW2_END ? sp(RW2_END) : 0;

  // オフサイドポジション（判定線よりゴール側の帯）
  const band = t >= NG ? sp(cue('ゴールに近い'), 'soft') : 0;
  const half = t >= NG ? sp(cue('相手陣内')) * lin(t, cue('ボールよりも', 0.2), cue('ボールよりも', 0.5), 1, 0.35) : 0;
  const ballLine = t >= NG && t < RUN_NG ? lin(t, cue('ボールよりも'), cue('ボールよりも', 0.35)) * lin(t, cue('ゴールに近い', 0.6), cue('ゴールに近い', 1.0), 1, 0.4) : 0;

  // まとめ後半・チャンネル登録で暗くする
  const dim = t < RW2 ? 1 : lin(t, cue('試合で迷ったら', -0.1), cue('試合で迷ったら', 0.4), 1, 0.35);
  const trail = t < RW ? lin(t, 0.15, 1.75, 0.3, 1) * lin(t, RW - 0.2, RW + 0.4, 1, 0)
    : t < NG ? lin(t, RUN_SAFE, RUN_SAFE + RUN_DUR) * lin(t, NG - 0.1, NG + 0.3, 1, 0)
    : t < RW2 ? lin(t, RUN_NG, RUN_NG + RUN_DUR) * lin(t, RW2, RW2 + 0.4, 1, 0) : 0;

  const L = SAFE.left, R = SAFE.right;
  const fx = rewindFx(t);
  const b0y = toY(BALL0.d);
  const enter = lin(t, 0, 0.35);
  return (
    <Svg>
      <g opacity={dim * enter}>
        <PitchTop />
        {/* オフサイドポジションの帯（コーラル） */}
        <rect x={L} y={GOAL_Y} width={(R - L) * Math.min(1, band * 1.2)} height={lineY - GOAL_Y} fill={C.coral} opacity={0.34 * Math.min(1, band)} />
        {/* 相手陣内（ハーフウェーラインを強調） */}
        <g opacity={half}>
          <rect x={L} y={GOAL_Y} width={R - L} height={toY(HALF_D) - GOAL_Y} fill={C.emerald} opacity={0.08} />
          <line x1={L} y1={toY(HALF_D)} x2={R} y2={toY(HALF_D)} stroke={C.emerald} strokeWidth={9} />
          <text x={L + 16} y={toY(HALF_D) - 18} fontFamily="NotoSansJP" fontWeight={800} fontSize={32} fill={C.emerald}>相手陣内 ↑</text>
        </g>
        {/* ボールの位置の横線 */}
        <g opacity={ballLine}>
          <line x1={L} y1={b0y} x2={R} y2={b0y} stroke={C.white} strokeWidth={4} strokeDasharray="14 12" opacity={0.8} />
          <text x={R - 14} y={b0y - 16} textAnchor="end" fontFamily="NotoSansJP" fontWeight={800} fontSize={30} fill={C.white}>ボールの位置</text>
        </g>
        <Play u={u} nineStart={nineStart} ring9={ring9} ring9Color={ring9Color} trail={trail}
          under={
            <g opacity={lineFade}>
              {/* 判定線：後方から2人目の相手（4番）を通る横線 */}
              <line x1={L} y1={lineY} x2={L + (R - L) * lineDraw} y2={lineY} stroke={lineColor} strokeWidth={8 + 8 * linePulse} strokeLinecap="round" />
              <line x1={L} y1={lineY} x2={L + (R - L) * lineDraw} y2={lineY} stroke={lineColor} strokeWidth={26} opacity={0.18 + 0.2 * linePulse} />
              <text x={L + 14} y={lineY - 20} fontFamily="NotoSansJP" fontWeight={800} fontSize={30} fill={lineColor} opacity={lin(lineDraw, 0.3, 0.6)}>判定線</text>
              {/* 横並び：4番と9番の囲み */}
              {level > 0 && [s.d2, s.nine].map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r={54} fill="none" stroke={C.emerald} strokeWidth={7} opacity={level} />
              ))}
            </g>
          }
          over={
            <g>
              {kickRing > 0 && <circle cx={s.kicker.x} cy={s.kicker.y} r={58 + 6 * kickRing} fill="none" stroke={C.yellow} strokeWidth={7} opacity={kickRing} />}
              <CountBadge x={s.gk.x + 50} y={s.gk.y - 34} n={1} p={badgeOn[0] * badgeOff} />
              <CountBadge x={s.d2.x + 50} y={s.d2.y - 34} n={2} p={badgeOn[1] * badgeOff} />
            </g>
          }
        />
      </g>
      {/* 巻き戻し演出：走査線と◀◀ */}
      {fx > 0 && (
        <g opacity={fx}>
          <rect x={L} y={GOAL_Y - 40} width={R - L} height={PITCH_BOTTOM - GOAL_Y + 40} fill={C.navy} opacity={0.25} />
          {Array.from({ length: 26 }, (_, i) => {
            const y = GOAL_Y - 40 + ((i * 31 + t * 900) % (PITCH_BOTTOM - GOAL_Y + 40));
            return <rect key={i} x={L} y={y} width={R - L} height={i % 3 === 0 ? 6 : 2} fill={C.white} opacity={i % 3 === 0 ? 0.22 : 0.1} />;
          })}
          <g transform={`translate(${R - 120} ${GOAL_Y + 50})`}>
            <path d="M 0 0 L -44 30 L 0 60 Z M 46 0 L 2 30 L 46 60 Z" fill={C.white} />
          </g>
        </g>
      )}
    </Svg>
  );
};

// 一時停止マーク付きの「蹴った瞬間」
const PauseTag: React.FC<{ size?: number; style?: React.CSSProperties }> = ({ size = 40, style }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.35, background: C.yellow, borderRadius: size * 0.5, padding: `${size * 0.2}px ${size * 0.55}px`, ...style }}>
    <svg width={size * 0.7} height={size * 0.8} viewBox="0 0 28 32"><rect x={2} y={2} width={8} height={28} rx={2} fill={C.navy} /><rect x={18} y={2} width={8} height={28} rx={2} fill={C.navy} /></svg>
    <Txt size={size} color={C.navy}>蹴った瞬間</Txt>
  </div>
);

// ---------------- 1. フック ----------------
const Hook: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('hook');
  const q = cue('見る瞬間');
  const no = cue('そこじゃない');
  const recv = sp(1.75);
  const strike = lin(t, no + 0.15, no + 0.5);
  const r = playState(1, NINE_LEVEL).nine;
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 20}><Chip bg={C.emerald} style={{ transform: `scale(${sp(0.1)})`, transformOrigin: 'left center' }}>少年サッカー</Chip></Abs>
      <Abs y={SAFE.top + 108}>
        <div style={{ transform: `translateY(${(1 - sp(0.35, 'thud')) * 40}px)`, opacity: sp(0.35, 'thud') }}>
          <Txt size={82} stroke={9}>受けたとき前にいたら</Txt>
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', transform: `scale(${sp(cue('パスを受けたとき', 1.9), 'thud')})`, transformOrigin: 'left center' }}>
          <Txt size={140} color={C.coral} stroke={12}>オフサイド</Txt>
          <div style={{ transform: `rotate(${Math.sin(Math.max(0, t - q) * 9) * 10 * lin(t, q, q + 1.2, 1, 0)}deg) scale(${1 + 0.25 * sp(q)})` }}>
            <Txt size={140} color={C.yellow} stroke={12}>？</Txt>
          </div>
        </div>
      </Abs>
      {/* 受けた瞬間のタグ（「そこじゃない」で打ち消す） */}
      <div style={{
        position: 'absolute', left: r.x - 120, top: r.y - 118, opacity: recv * lin(t, no + 0.9, no + 1.2, 1, 0),
        transform: `scale(${0.6 + 0.4 * recv})`, transformOrigin: 'center bottom',
      }}>
        <div style={{ position: 'relative' }}>
          <Chip bg={strike > 0 ? C.navy3 : C.white} color={C.navy} size={36}>受けた瞬間</Chip>
          <div style={{ position: 'absolute', left: 8, top: 26, height: 7, width: `${strike * 210}px`, background: C.coral, borderRadius: 4 }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------- 2. 巻き戻し ----------------
const Rewind: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('rewind');
  const label = sp(cue('蹴った瞬間', 0.35), 'thud');
  const rw = lin(t, RW + 0.05, RW + 0.2) * lin(t, RW_END - 0.1, RW_END + 0.1, 1, 0);
  const flash = lin(t, RW_END, RW_END + 0.05) * lin(t, RW_END + 0.05, RW_END + 0.35, 1, 0);
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 40} style={{ opacity: rw }}>
        <Txt size={64} color={C.white} stroke={8}>巻き戻し</Txt>
      </Abs>
      <Abs y={SAFE.top + 40}>
        <div style={{ opacity: frozen(t) ? 1 : 0, transform: `scale(${0.85 + 0.15 * sp(RW_END)})`, transformOrigin: 'left center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <svg width={52} height={60} viewBox="0 0 28 32"><rect x={2} y={2} width={8} height={28} rx={2} fill={C.white} /><rect x={18} y={2} width={8} height={28} rx={2} fill={C.white} /></svg>
            <Txt size={44} color={C.mute} weight={800}>一時停止</Txt>
          </div>
        </div>
        <div style={{ marginTop: 18, transform: `scale(${label})`, transformOrigin: 'left center', opacity: Math.min(1, label * 1.5) }}>
          <Txt size={128} color={C.yellow} stroke={12}>蹴った瞬間</Txt>
        </div>
      </Abs>
      <AbsoluteFill style={{ background: C.white, opacity: flash * 0.35 }} />
    </AbsoluteFill>
  );
};

// ---------------- 3. セーフ ----------------
const Safe: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('safe');
  const s0 = scene('safe').start;
  const ok = sp(cue('反則にはなりません', 0.1), 'thud');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 30}>
        <Chip bg={C.navy2} color={C.white} size={46} style={{ transform: `scale(${sp(s0 + 0.1)})`, transformOrigin: 'left center' }}>① 横並び</Chip>
        <div style={{ marginTop: 22, opacity: lin(t, RUN_SAFE, RUN_SAFE + 0.3, 1, 0) }}>
          <PauseTag size={40} />
        </div>
      </Abs>
      <Svg><Stamp ok x={790} y={440} r={82} p={ok} /></Svg>
    </AbsoluteFill>
  );
};

// ---------------- 4. 一歩前（オフサイドポジション） ----------------
const Ng: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('ng');
  const s0 = scene('ng').start;
  const pos = sp(cue('ゴールに近い', 0.15), 'thud');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 30}>
        <Chip bg={C.navy2} color={C.white} size={46} style={{ transform: `scale(${sp(s0 + 0.1)})`, transformOrigin: 'left center' }}>② 一歩前</Chip>
        <div style={{ marginTop: 22, opacity: t >= NG_END ? 1 : 0 }}>
          <PauseTag size={40} />
        </div>
      </Abs>
      {/* 帯の中に「オフサイドポジション」 */}
      <div style={{ position: 'absolute', left: SAFE.left + 18, top: toY(18) - 30, transform: `scale(${pos})`, transformOrigin: 'left center', opacity: Math.min(1, pos * 1.5) }}>
        <Chip bg={C.coral} color={C.white} size={40}>オフサイドポジション</Chip>
      </div>
    </AbsoluteFill>
  );
};

// ---------------- 5. まとめ ----------------
const Summary: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('summary');
  const s0 = scene('summary').start;
  const posChip = lin(t, s0, s0 + 0.3) * lin(t, RW2 - 0.3, RW2, 1, 0);
  const ng = sp(cue('オフサイドです', 0.05), 'thud') * lin(t, RW2 - 0.2, RW2 + 0.1, 1, 0);
  const a = sp(cue('見るのは'), 'thud');
  const notQ = sp(cue('見るのは', 0.45));
  const strike = lin(t, cue('見るのは', 1.15), cue('見るのは', 1.5));
  const main = sp(subs.find((x) => x.text === '蹴った瞬間。')!.start - 0.05, 'thud');
  const subBtn = sp(cue('試合で迷ったら', 0.5), 'thud');
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <div style={{ position: 'absolute', left: SAFE.left + 18, top: toY(18) - 30, opacity: posChip }}>
        <Chip bg={C.coral} color={C.white} size={40}>オフサイドポジション</Chip>
      </div>
      <Svg><Stamp ok={false} x={790} y={440} r={86} p={ng} /></Svg>
      <Abs y={SAFE.top + 20}>
        <div style={{ opacity: a, transform: `translateY(${(1 - a) * 30}px)` }}><Txt size={84} stroke={8}>見るのは</Txt></div>
        <div style={{ position: 'relative', height: 84, opacity: notQ * (1 - 0.55 * main), marginTop: 8 }}>
          <Txt size={60} color={C.mute} weight={800}>受けた瞬間</Txt>
          <div style={{ position: 'absolute', left: -6, top: 38, height: 8, width: `${strike * 312}px`, background: C.coral, borderRadius: 4 }} />
        </div>
        <div style={{ transform: `scale(${main})`, transformOrigin: 'left center', marginTop: 2 }}>
          <Txt size={118} color={C.yellow} stroke={12}>『蹴った瞬間』</Txt>
        </div>
      </Abs>
      <Abs y={1110} center style={{ opacity: subBtn, transform: `scale(${0.7 + 0.3 * subBtn})` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, background: C.coral, borderRadius: 60, padding: '20px 44px' }}>
          <svg width={54} height={54} viewBox="0 0 54 54"><circle cx={27} cy={27} r={25} fill={C.white} /><path d="M 21 15 L 39 27 L 21 39 Z" fill={C.coral} /></svg>
          <Txt size={58} color={C.white}>チャンネル登録</Txt>
        </div>
        <Txt size={34} weight={700} color={C.white} style={{ marginTop: 16 }}>サッカー指導者ラボ</Txt>
      </Abs>
    </AbsoluteFill>
  );
};

export const Offside: React.FC = () => {
  ensureFont();
  const { t } = useT();
  const vis = (id: SceneId) => t >= scene(id).start - 0.01 && t < scene(id).end + 0.3;
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <Board />
      {vis('hook') && <Hook />}
      {vis('rewind') && <Rewind />}
      {vis('safe') && <Safe />}
      {vis('ng') && <Ng />}
      {vis('summary') && <Summary />}
      <Subtitles subs={subs} marks={MARKS} />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};
