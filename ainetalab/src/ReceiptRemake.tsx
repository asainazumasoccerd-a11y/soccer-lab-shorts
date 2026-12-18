// 5本目 作り直し（完成品版）「レシート家計簿、止まってたけど直しました」
// 構成: 失敗（止まった）→ 直し方（Gemini乗り換え・複数項目も採用）→ 完成品はこちら。
// デザイン・字幕・部品は1〜5本目（parts.tsx / theme.ts / Receipt.tsx）と共通。タイムラインは timeline5b.json。
// 実写・外部画像なし。店名は伏せ字（●●●●）。サービス名は文字表記のみ（ロゴなし）。
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline5b.json';
import {useFonts} from './fonts';
import {Background, Chip, Fill, Stroked, clamp01, ease, pop, sceneVis} from './parts';
import {Check, Cross, KeyIcon, ReceiptPaper, Sheet} from './Receipt';
import {C, CW, FONT, FPS, SAFE} from './theme';

type TL = {
  sentences: {id: string; start: number; end: number}[];
  subs: {text: string; start: number; end: number}[];
  cues: Record<string, number>;
  audio_duration: number;
};
const T = timeline as TL;
const S = Object.fromEntries(T.sentences.map((s) => [s.id, s]));
const Q = T.cues;

// 尺は音声実尺から決める: ナレーション終了後に締めを約5.6秒残す（約45秒、上限46秒）
export const REMAKE_FRAMES = Math.min(46 * FPS, Math.ceil((T.audio_duration + 5.6) * FPS));
const END = REMAKE_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  hookEnd: S.s2.start - 0.05,
  cdStart: S.s2.start - 0.3,
  cdEnd: S.s3.start + 0.05,
  stStart: S.s3.start - 0.2,
  stEnd: S.s5.start + 0.05,
  swStart: S.s5.start - 0.2,
  swEnd: S.s7.start + 0.05,
  prStart: S.s7.start - 0.2,
  prEnd: S.s10.start + 0.05,
  clStart: S.s10.start - 0.2,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  '撮るだけ家計簿止まってました記録なしレシート合計店名金額品目カロリー純アルコール量飲食の写真から計算するツールkcalg¥止まった原因APIキー期限切れ気づく仕組みなし直し方ClaudeGemini無料枠結果1項目複数項目レシートなど別の処理へそのまま採用変更前後完成品はこちら登録日付●飲食ログビール焼き鳥送信済み撮る記録まで含めて完成止まってた直しました✓✕→＋、0123456789,./()（）';

/* ---------------- 共通部品 ---------------- */

/** ベルアイコン（気づく仕組み） */
const Bell: React.FC<{size: number; ring?: number; color?: string}> = ({size, ring = 0, color = C.navy}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    style={{flexShrink: 0, transform: `rotate(${ring > 0 && ring < 1 ? Math.sin(ring * 40) * 14 : 0}deg)`, transformOrigin: '50% 10%'}}
  >
    <g fill={color}>
      <path d="M50 10 C 30 10 24 28 24 44 L 24 62 L 14 74 L 86 74 L 76 62 L 76 44 C 76 28 70 10 50 10 Z" />
      <circle cx={50} cy={84} r={9} />
      <circle cx={50} cy={8} r={6} />
    </g>
  </svg>
);

const Arrow: React.FC<{x1: number; y1: number; x2: number; y2: number; p: number; color?: string; w?: number; dash?: boolean}> = ({
  x1,
  y1,
  x2,
  y2,
  p,
  color = C.emerald,
  w = 12,
  dash,
}) => {
  const ex = x1 + (x2 - x1) * p;
  const ey = y1 + (y2 - y1) * p;
  const a = Math.atan2(y2 - y1, x2 - x1);
  const hl = 24;
  const h1 = [x2 - hl * Math.cos(a - 0.6), y2 - hl * Math.sin(a - 0.6)];
  const h2 = [x2 - hl * Math.cos(a + 0.6), y2 - hl * Math.sin(a + 0.6)];
  return (
    <g opacity={p > 0 ? 1 : 0}>
      <path d={`M ${x1} ${y1} L ${ex} ${ey}`} stroke={color} strokeWidth={w} strokeLinecap="round" strokeDasharray={dash ? '2 22' : undefined} />
      <path d={`M ${h1[0]} ${h1[1]} L ${x2} ${y2} L ${h2[0]} ${h2[1]}`} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" opacity={p > 0.9 ? 1 : 0} />
    </g>
  );
};

const SVG: React.FC<{children: React.ReactNode; opacity?: number}> = ({children, opacity = 1}) => (
  <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity}}>
    {children}
  </svg>
);

/** 中央寄せの1行（ポップ付き） */
const Center: React.FC<{top: number; p: number; rot?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({top, p, rot = 0, children, style}) => (
  <div style={{position: 'absolute', left: SAFE.left, width: CW, top, textAlign: 'center', transform: `scale(${p}) rotate(${rot * p}deg)`, ...style}}>
    <div style={{display: 'inline-block'}}>{children}</div>
  </div>
);

/** スタンプ（期限切れ・なし など） */
const Stamp: React.FC<{size: number; bg?: string; children: React.ReactNode}> = ({size, bg = C.coral, children}) => (
  <div
    style={{
      display: 'inline-block',
      background: bg,
      color: C.white,
      fontSize: size,
      fontWeight: 900,
      padding: `${size * 0.1}px ${size * 0.42}px ${size * 0.17}px`,
      borderRadius: size * 0.28,
      border: '8px solid #000',
      boxShadow: '0 24px 70px rgba(0,0,0,0.55)',
      whiteSpace: 'nowrap',
    }}
  >
    {children}
  </div>
);

/* ---------------- 1. フック: 止まってました ＋ レシート → 表（途中から記録なし） ---------------- */
const Hook: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, -1, B.hookEnd);
  if (vis <= 0) return null;
  const p1 = pop(t, Q.receipt, 12);
  const p2 = pop(t, Q.tomatte - 0.05, 8);
  const rc = pop(t, 0.15, 14);
  const scan = interpolate(t, [0.4, 1.3], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const arrow = ease(t, 0.9, 0.4);
  const sh = pop(t, 1.0, 13);
  const y0 = 800;
  const miss = [pop(t, Q.tomatte + 0.15, 10), pop(t, Q.tomatte + 0.4, 10)];
  return (
    <Fill style={{opacity: vis}}>
      <Center top={280} p={p1}>
        <Stroked size={72} color={C.white} stroke="#000" sw={14}>
          撮るだけ家計簿
        </Stroked>
      </Center>
      <Center top={385} p={p2} rot={-4}>
        <Stroked size={104} color={C.yellow} stroke="#000" sw={20}>
          止まってました
        </Stroked>
      </Center>
      <div style={{position: 'absolute', left: 0, top: 0, transform: `scale(${rc})`, transformOrigin: `${SAFE.left + 150}px ${y0 + 250}px`}}>
        <ReceiptPaper x={SAFE.left + 10} y={y0} w={280} h={480} scan={t < 1.4 ? scan : -1} style={{transform: 'rotate(-4deg)'}} />
      </div>
      <SVG>
        <Arrow x1={SAFE.left + 320} y1={y0 + 240} x2={SAFE.left + 470} y2={y0 + 240} p={arrow} w={14} />
      </SVG>
      <Sheet
        x={SAFE.left + 500}
        y={y0 + 40}
        w={CW - 500}
        rowH={72}
        head={56}
        scale={sh}
        rows={[
          {p: ease(t, 1.1, 0.4), ok: ease(t, 1.4, 0.25)},
          {p: ease(t, 1.4, 0.4), ok: ease(t, 1.7, 0.25)},
          {p: 0, miss: miss[0]},
          {p: 0, miss: miss[1]},
        ]}
      />
    </Fill>
  );
};

/* ---------------- 2. 3項目カード: 金額・カロリー・純アルコール量 ---------------- */
const InfoCard: React.FC<{y: number; p: number; color: string; icon: string; label: string; from: string; value: string; vp: number}> = ({
  y,
  p,
  color,
  icon,
  label,
  from,
  value,
  vp,
}) => (
  <div
    style={{
      position: 'absolute',
      left: SAFE.left + 10,
      width: CW - 20,
      top: y,
      height: 200,
      borderRadius: 36,
      background: 'rgba(28,37,65,0.96)',
      border: `6px solid ${color}`,
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      padding: '0 34px',
      gap: 28,
      transform: `scale(${p})`,
      boxShadow: `0 0 40px ${color}55`,
    }}
  >
    <div
      style={{
        width: 120,
        height: 120,
        borderRadius: 60,
        background: color,
        border: '5px solid #000',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: icon.length > 1 ? 40 : 66,
        fontWeight: 900,
        color: C.navy,
        flexShrink: 0,
      }}
    >
      {icon}
    </div>
    <div style={{display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0}}>
      <div style={{fontSize: 34, fontWeight: 700, color: C.dim, whiteSpace: 'nowrap'}}>{from}</div>
      <div style={{fontSize: label.length > 5 ? 58 : 70, fontWeight: 900, color: C.white, whiteSpace: 'nowrap', lineHeight: 1.1}}>{label}</div>
    </div>
    <div style={{flex: 1}} />
    <div style={{fontSize: 46, fontWeight: 900, color, whiteSpace: 'nowrap', opacity: vp, transform: `translateY(${(1 - vp) * 14}px)`}}>{value}</div>
  </div>
);

const Cards: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.cdStart, B.cdEnd);
  if (vis <= 0) return null;
  const c = [pop(t, Q.kingaku - 0.1, 12), pop(t, Q.kcal - 0.1, 12), pop(t, Q.alc - 0.05, 12)];
  const v = [ease(t, Q.kingaku + 0.6, 0.35), ease(t, Q.kcal + 0.4, 0.35), ease(t, Q.alc + 0.6, 0.35)];
  const photo = pop(t, Q.inshoku, 11);
  const tool = pop(t, Q.tool, 9);
  return (
    <Fill style={{opacity: vis}}>
      <InfoCard y={300} p={c[0]} color={C.yellow} icon="¥" label="金額" from="レシートから" value="¥1,944" vp={v[0]} />
      {/* 飲食の写真から（2・3枚目をくくるブラケット） */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.left,
          width: CW,
          top: 545,
          height: 520,
          borderRadius: 44,
          border: `4px dashed rgba(255,255,255,0.35)`,
          boxSizing: 'border-box',
          opacity: photo,
        }}
      />
      <div style={{position: 'absolute', left: SAFE.left + 40, top: 520, opacity: photo, transform: `scale(${0.8 + 0.2 * photo})`, transformOrigin: 'left center'}}>
        <Chip bg={C.navy} color={C.white} size={38} style={{border: '3px solid rgba(255,255,255,0.35)'}}>
          飲食の写真から
        </Chip>
      </div>
      <InfoCard y={600} p={c[1]} color={C.emerald} icon="kcal" label="カロリー" from="写真から計算" value="520 kcal" vp={v[1]} />
      <InfoCard y={830} p={c[2]} color={C.coral} icon="g" label="純アルコール量" from="写真から計算" value="20 g" vp={v[2]} />
      <Center top={1120} p={tool} rot={-3}>
        <Stroked size={100} color={C.yellow} stroke="#000" sw={18}>
          計算するツール
        </Stroked>
      </Center>
    </Fill>
  );
};

/* ---------------- 3. 停止: 記録が止まる ← APIキー期限切れ ＋ 気づく仕組みなし ---------------- */
const Stop: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.stStart, B.stEnd);
  if (vis <= 0) return null;
  const head = pop(t, B.stStart + 0.1, 12);
  const sh = pop(t, B.stStart + 0.15, 14);
  const miss = [pop(t, Q.genin + 0.3, 10), pop(t, Q.genin + 0.6, 10)];
  const key = pop(t, Q.key - 0.1, 11);
  const exp = pop(t, Q.kigen, 8);
  const keyShake = t > Q.kigen + 0.1 && t < Q.kigen + 0.55 ? Math.sin((t - Q.kigen) * 70) * 10 : 0;
  const bell = pop(t, Q.kizuku - 0.2, 11);
  const nai = pop(t, Q.nai, 8);
  const dimTop = 1 - 0.35 * ease(t, Q.shikamo, 0.4);
  return (
    <Fill style={{opacity: vis}}>
      <Center top={270} p={head}>
        <Chip bg={C.navy3} color={C.white} size={50} style={{border: `4px solid ${C.white}`}}>
          止まった原因
        </Chip>
      </Center>
      <div style={{opacity: dimTop}}>
        <Sheet
          x={SAFE.left + 20}
          y={380}
          w={CW - 40}
          rowH={74}
          head={60}
          scale={sh}
          rows={[{p: 1, ok: 1}, {p: 1, ok: 1}, {p: 0, miss: miss[0]}, {p: 0, miss: miss[1]}]}
        />
        {/* 鍵＋期限切れ */}
        <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 750, textAlign: 'center', transform: `scale(${key}) translateX(${keyShake}px)`}}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 26}}>
            <div style={{opacity: 1 - 0.45 * exp}}>
              <KeyIcon size={320} color={exp > 0.3 ? '#8A9BBE' : C.yellow} />
            </div>
            <Chip bg={C.navy3} color={C.white} size={56} style={{border: `4px solid ${C.white}`}}>
              APIキー
            </Chip>
          </div>
        </div>
        {exp > 0.01 && (
          <Center top={880} p={exp} rot={-6}>
            <Stamp size={104}>期限切れ</Stamp>
          </Center>
        )}
      </div>
      {/* 気づく仕組み なし */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.left + 40,
          width: CW - 80,
          top: 1110,
          height: 150,
          borderRadius: 36,
          border: `6px dashed ${nai > 0.1 ? C.coral : 'rgba(255,255,255,0.5)'}`,
          background: nai > 0.1 ? 'rgba(255,90,95,0.14)' : 'rgba(28,37,65,0.96)',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 22,
          transform: `scale(${bell})`,
        }}
      >
        <div style={{position: 'relative', width: 96, height: 96}}>
          <Bell size={96} color={nai > 0.1 ? '#8A9BBE' : C.yellow} />
          {nai > 0.05 && (
            <div style={{position: 'absolute', right: -16, bottom: -10}}>
              <Cross p={nai} size={58} />
            </div>
          )}
        </div>
        <div style={{fontSize: 72, fontWeight: 900, color: C.white, whiteSpace: 'nowrap'}}>気づく仕組み</div>
      </div>
      {nai > 0.01 && (
        <div style={{position: 'absolute', left: SAFE.left + CW - 175, top: 1235, transform: `scale(${nai}) rotate(8deg)`}}>
          <Stamp size={70}>なし</Stamp>
        </div>
      )}
    </Fill>
  );
};

/* ---------------- 4. 直し方: Claude → Gemini 乗り換え ＋ 複数項目でも採用するルーティング ---------------- */
const Node: React.FC<{x: number; y: number; w: number; h?: number; bg: string; color?: string; border?: string; size?: number; p?: number; style?: React.CSSProperties; children: React.ReactNode}> = ({
  x,
  y,
  w,
  h = 120,
  bg,
  color = C.navy,
  border = '5px solid #000',
  size = 50,
  p = 1,
  style,
  children,
}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      width: w,
      height: h,
      borderRadius: 28,
      background: bg,
      border,
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
      fontSize: size,
      fontWeight: 900,
      color,
      whiteSpace: 'nowrap',
      transform: `scale(${p})`,
      ...style,
    }}
  >
    {children}
  </div>
);

const Switch: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.swStart, B.swEnd);
  if (vis <= 0) return null;
  const head = pop(t, B.swStart + 0.1, 12);
  const claude = pop(t, B.swStart + 0.2, 13);
  const strike = ease(t, Q.gemini - 0.1, 0.35);
  const arr = ease(t, Q.gemini, 0.4);
  const gem = pop(t, Q.gemini + 0.15, 9);
  const nori = pop(t, Q.norikae + 0.2, 10);
  const free = pop(t, Q.muryou + 0.1, 9);
  // ルーティング図
  const rt = ease(t, Q.fukusu - 0.4, 0.4);
  const one = pop(t, Q.fukusu - 0.2, 12);
  const multi = pop(t, Q.fukusu + 0.25, 10);
  const flip = ease(t, Q.sonomama, 0.35); // 別の処理へ → そのまま採用
  const ng = pop(t, Q.kekka, 9) * (1 - flip);
  const henko = pop(t, Q.kaeta, 9);
  const L = SAFE.left;
  const gy = 700; // Geminiの結果ノード
  const by = 900; // 分岐ノード
  const ry = 1110; // 結果ノード
  const lx = L + 20;
  const rx = L + 440;
  const bw = 380;
  return (
    <Fill style={{opacity: vis}}>
      <Center top={270} p={head}>
        <Chip bg={C.navy3} color={C.white} size={50} style={{border: `4px solid ${C.white}`}}>
          直し方
        </Chip>
      </Center>
      {/* 乗り換え */}
      <Node x={L} y={390} w={330} bg="rgba(28,37,65,0.96)" color={C.white} border="4px solid rgba(255,255,255,0.3)" size={48} p={claude} style={{opacity: 1 - 0.5 * strike}}>
        Claude API
      </Node>
      <div style={{position: 'absolute', left: L - 10, top: 445, width: 350 * strike, height: 12, background: C.coral, borderRadius: 6, transform: 'rotate(-6deg)', boxShadow: '0 0 18px rgba(255,90,95,0.6)'}} />
      <SVG>
        <Arrow x1={L + 350} y1={450} x2={L + 480} y2={450} p={arr} w={14} />
      </SVG>
      <Node x={L + 500} y={375} w={340} h={150} bg={C.emerald} size={52} p={gem} style={{boxShadow: `0 0 ${50 * nori}px rgba(0,209,178,0.7)`}}>
        Gemini API
      </Node>
      {free > 0.01 && (
        <div style={{position: 'absolute', left: L + 560, top: 540, transform: `scale(${free}) rotate(-4deg)`}}>
          <Chip bg={C.yellow} size={46} style={{border: '5px solid #000'}}>
            無料枠
          </Chip>
        </div>
      )}
      {/* ルーティング: Geminiの結果 → 1項目 / 複数項目 → 採用 */}
      <div style={{opacity: rt}}>
        <Node x={L + 170} y={gy} w={500} h={110} bg="rgba(28,37,65,0.96)" color={C.white} border={`5px solid ${C.emerald}`} size={50}>
          Geminiの結果
        </Node>
        <SVG>
          <Arrow x1={L + 300} y1={gy + 118} x2={lx + bw / 2} y2={by - 12} p={ease(t, Q.fukusu - 0.3, 0.3)} color="rgba(255,255,255,0.6)" w={10} />
          <Arrow x1={L + 540} y1={gy + 118} x2={rx + bw / 2} y2={by - 12} p={ease(t, Q.fukusu + 0.15, 0.3)} color={C.yellow} w={10} />
          <Arrow x1={lx + bw / 2} y1={by + 128} x2={lx + bw / 2} y2={ry - 12} p={ease(t, Q.fukusu, 0.3)} color={C.emerald} w={10} />
          <Arrow x1={rx + bw / 2} y1={by + 128} x2={rx + bw / 2} y2={ry - 12} p={ease(t, Q.kekka - 0.2, 0.3)} color={flip > 0.5 ? C.emerald : C.coral} w={10} />
        </SVG>
        <Node x={lx} y={by} w={bw} bg="rgba(28,37,65,0.96)" color={C.white} border="4px solid rgba(255,255,255,0.3)" size={50} p={one}>
          1項目
        </Node>
        <Node x={rx} y={by} w={bw} bg={C.yellow} size={46} p={multi} style={{flexDirection: 'column', gap: 0, lineHeight: 1.15}}>
          複数項目
          <span style={{fontSize: 32, fontWeight: 700}}>（レシートなど）</span>
        </Node>
        <Node x={lx} y={ry} w={bw} bg={C.emerald} size={48} p={one}>
          <Check p={ease(t, Q.fukusu + 0.2, 0.3)} size={56} color={C.white} />
          そのまま採用
        </Node>
        {/* 右: 以前は「別の処理へ」→ そのまま採用 に変更 */}
        {flip < 1 && (
          <Node x={rx} y={ry} w={bw} bg="rgba(255,90,95,0.18)" color={C.coral} border={`5px dashed ${C.coral}`} size={48} p={ng} style={{opacity: 1 - flip}}>
            <Cross p={ng} size={56} />
            別の処理へ
          </Node>
        )}
        {flip > 0 && (
          <Node x={rx} y={ry} w={bw} bg={C.emerald} size={48} p={pop(t, Q.sonomama, 9)} style={{boxShadow: `0 0 ${50 * henko}px rgba(0,209,178,0.7)`}}>
            <Check p={ease(t, Q.sonomama + 0.2, 0.3)} size={56} color={C.white} />
            そのまま採用
          </Node>
        )}
        {henko > 0.01 && (
          <div style={{position: 'absolute', left: rx + bw - 130, top: ry - 50, transform: `scale(${henko}) rotate(8deg)`}}>
            <Chip bg={C.coral} color={C.white} size={42} style={{border: '5px solid #000'}}>
              変更
            </Chip>
          </div>
        )}
      </div>
    </Fill>
  );
};

/* ---------------- 5. 完成品: スマホで撮る → 通知 → 家計簿の行 ＋ 飲食ログ ---------------- */
const Phone: React.FC<{x: number; y: number; w: number; h: number; p: number; flash: number; sent: number; t: number}> = ({x, y, w, h, p, flash, sent, t}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      width: w,
      height: h,
      borderRadius: 48,
      background: '#05091A',
      border: `8px solid ${C.navy3}`,
      boxSizing: 'border-box',
      overflow: 'hidden',
      transform: `scale(${p}) rotate(-3deg)`,
      boxShadow: '0 24px 60px rgba(0,0,0,0.5)',
    }}
  >
    {/* ビューファインダー */}
    <div style={{position: 'absolute', left: 18, right: 18, top: 40, bottom: 120, borderRadius: 20, background: C.navy2, overflow: 'hidden'}}>
      <ReceiptPaper x={(w - 36 - 170) / 2} y={22} w={170} h={290} />
      {/* 枠の四隅 */}
      <svg width={w - 36} height={h - 160} style={{position: 'absolute', left: 0, top: 0}}>
        {[
          [14, 14, 1, 1],
          [w - 50, 14, -1, 1],
          [14, h - 174, 1, -1],
          [w - 50, h - 174, -1, -1],
        ].map(([cx, cy, sx, sy], i) => (
          <path key={i} d={`M ${cx} ${cy + 36 * sy} L ${cx} ${cy} L ${cx + 36 * sx} ${cy}`} fill="none" stroke={C.yellow} strokeWidth={6} strokeLinecap="round" />
        ))}
      </svg>
      {sent > 0.01 && (
        <div style={{position: 'absolute', inset: 0, background: `rgba(11,19,43,${0.75 * sent})`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 10}}>
          <div style={{transform: `scale(${sent})`}}>
            <Check p={sent} size={96} />
          </div>
          <div style={{fontSize: 34, fontWeight: 900, color: C.white, opacity: sent}}>送信済み</div>
        </div>
      )}
    </div>
    {/* シャッター */}
    <div style={{position: 'absolute', left: (w - 16) / 2 - 40, bottom: 22, width: 80, height: 80, borderRadius: 40, border: `6px solid ${C.white}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
      <div style={{width: 56, height: 56, borderRadius: 28, background: C.white, transform: `scale(${1 - 0.25 * Math.sin(Math.PI * clamp01(flash * 1.0))})`}} />
    </div>
    <div style={{position: 'absolute', inset: 0, background: C.white, opacity: flash * (1 - flash) * 3.2}} />
  </div>
);

/** 家計簿の行（店名は伏せ字） */
const LedgerTable: React.FC<{x: number; y: number; w: number; p: number; newRow: number; hl: number}> = ({x, y, w, p, newRow, hl}) => {
  const rows = [
    ['12/16', '¥980'],
    ['12/17', '¥3,210'],
    ['12/18', '¥1,944'],
  ];
  const colW = [0.3, 0.36, 0.34];
  const rowH = 76;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, transform: `scale(${p})`, transformOrigin: 'top center'}}>
      <div style={{marginBottom: 10}}>
        <Chip bg={C.navy3} color={C.white} size={36} style={{border: `3px solid ${C.white}`}}>
          家計簿
        </Chip>
      </div>
      <div style={{borderRadius: 22, background: 'rgba(28,37,65,0.96)', border: '4px solid rgba(255,255,255,0.16)', overflow: 'hidden', boxShadow: '0 18px 50px rgba(0,0,0,0.4)'}}>
        <div style={{display: 'flex', height: 58, background: C.navy3, alignItems: 'center'}}>
          {['日付', '店名', '金額'].map((c, i) => (
            <div key={i} style={{width: `${colW[i] * 100}%`, textAlign: 'center', fontSize: 30, fontWeight: 900, color: C.white}}>
              {c}
            </div>
          ))}
        </div>
        {rows.map((r, ri) => {
          const isNew = ri === 2;
          const show = isNew ? newRow : 1;
          return (
            <div
              key={ri}
              style={{
                position: 'relative',
                display: 'flex',
                height: rowH,
                alignItems: 'center',
                borderTop: '2px solid rgba(255,255,255,0.1)',
                background: isNew ? `rgba(255,230,0,${0.16 * hl})` : 'transparent',
                opacity: show,
                transform: isNew ? `translateY(${(1 - show) * -30}px)` : undefined,
              }}
            >
              <div style={{width: `${colW[0] * 100}%`, textAlign: 'center', fontSize: 32, fontWeight: 700, color: C.dim}}>{r[0]}</div>
              <div style={{width: `${colW[1] * 100}%`, textAlign: 'center', fontSize: 30, fontWeight: 900, color: 'rgba(255,255,255,0.7)', letterSpacing: '0.05em'}}>●●●●</div>
              <div style={{width: `${colW[2] * 100}%`, textAlign: 'center', fontSize: isNew ? 40 : 34, fontWeight: 900, color: isNew ? C.yellow : C.white}}>{r[1]}</div>
              {isNew && <div style={{position: 'absolute', inset: 0, border: `5px solid ${C.yellow}`, borderRadius: 12, opacity: hl, boxShadow: '0 0 26px rgba(255,230,0,0.5)'}} />}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** 飲食ログ（カロリー・純アルコール量の列） */
const FoodLog: React.FC<{x: number; y: number; w: number; p: number; kc: number; al: number; ok: number}> = ({x, y, w, p, kc, al, ok}) => {
  const rows = [
    ['ビール', '200', '20.0'],
    ['焼き鳥', '320', '0'],
  ];
  const colW = [0.34, 0.3, 0.36];
  const rowH = 80;
  const colBg = (i: number) => (i === 1 ? `rgba(0,209,178,${0.22 * kc})` : i === 2 ? `rgba(255,90,95,${0.22 * al})` : 'transparent');
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, transform: `scale(${p})`, transformOrigin: 'top center'}}>
      <div style={{marginBottom: 10}}>
        <Chip bg={C.navy3} color={C.white} size={36} style={{border: `3px solid ${C.white}`}}>
          飲食ログ
        </Chip>
      </div>
      <div style={{position: 'relative', borderRadius: 22, background: 'rgba(28,37,65,0.96)', border: '4px solid rgba(255,255,255,0.16)', overflow: 'hidden', boxShadow: '0 18px 50px rgba(0,0,0,0.4)'}}>
        <div style={{display: 'flex', height: 62, background: C.navy3, alignItems: 'center'}}>
          {['品目', 'カロリー', '純アルコール'].map((c, i) => (
            <div
              key={i}
              style={{
                width: `${colW[i] * 100}%`,
                textAlign: 'center',
                fontSize: 32,
                fontWeight: 900,
                color: i === 1 && kc > 0.5 ? C.emerald : i === 2 && al > 0.5 ? C.coral : C.white,
                whiteSpace: 'nowrap',
              }}
            >
              {c}
            </div>
          ))}
        </div>
        {rows.map((r, ri) => (
          <div key={ri} style={{display: 'flex', height: rowH, alignItems: 'center', borderTop: '2px solid rgba(255,255,255,0.1)'}}>
            <div style={{width: `${colW[0] * 100}%`, textAlign: 'center', fontSize: 38, fontWeight: 900, color: C.white}}>{r[0]}</div>
            <div style={{width: `${colW[1] * 100}%`, height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: colBg(1)}}>
              <span style={{fontSize: 42, fontWeight: 900, color: C.emerald, opacity: clamp01(kc * 1.5 - ri * 0.3)}}>
                {r[1]}
                <span style={{fontSize: 28}}> kcal</span>
              </span>
            </div>
            <div style={{width: `${colW[2] * 100}%`, height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: colBg(2)}}>
              <span style={{fontSize: 42, fontWeight: 900, color: C.coral, opacity: clamp01(al * 1.5 - ri * 0.3)}}>
                {r[2]}
                <span style={{fontSize: 28}}> g</span>
              </span>
            </div>
          </div>
        ))}
      </div>
      <div style={{position: 'absolute', right: -14, top: -6, transform: `scale(${ok})`}}>
        <Check p={ok} size={80} />
      </div>
    </div>
  );
};

const Product: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.prStart, B.prEnd);
  if (vis <= 0) return null;
  const title = pop(t, Q.kanseihin, 9);
  const phone = pop(t, Q.kanseihin + 0.3, 13);
  const flash = clamp01((t - Q.toru - 0.35) / 0.35);
  const sent = ease(t, Q.okuru + 0.2, 0.3);
  const fly = ease(t, Q.okuru + 0.3, 0.45);
  const notif = pop(t, Q.kingaku2, 10);
  const ledger = pop(t, Q.kingaku2 + 0.25, 13);
  const newRow = ease(t, Q.jidou, 0.4);
  const hl = ease(t, Q.jidou + 0.2, 0.3);
  const food = pop(t, Q.inshoku2, 12);
  const kc = ease(t, Q.kcal2, 0.35);
  const al = ease(t, Q.alc2, 0.35);
  const ok = pop(t, Q.kiroku + 0.2, 9);
  const L = SAFE.left;
  const rx = L + 330;
  const rw = CW - 330;
  return (
    <Fill style={{opacity: vis}}>
      <Center top={265} p={title} rot={-3}>
        <Stroked size={100} color={C.yellow} stroke="#000" sw={18}>
          完成品はこちら
        </Stroked>
      </Center>
      <Phone x={L} y={420} w={300} h={540} p={phone} flash={flash} sent={sent} t={t} />
      {/* 送信の軌跡 */}
      <SVG>
        <Arrow x1={L + 280} y1={560} x2={rx + 30} y2={470} p={fly} color={C.emerald} w={10} dash />
      </SVG>
      {/* 通知 */}
      <div
        style={{
          position: 'absolute',
          left: rx + 20,
          width: rw - 20,
          top: 420,
          height: 120,
          borderRadius: 30,
          background: C.white,
          border: '5px solid #000',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          padding: '0 22px',
          transform: `translateY(${(1 - notif) * -40}px) scale(${0.85 + 0.15 * notif})`,
          opacity: clamp01(notif * 1.5),
          boxShadow: '0 18px 50px rgba(0,0,0,0.45)',
        }}
      >
        <div style={{width: 72, height: 72, borderRadius: 20, background: C.emerald, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>
          <Bell size={50} ring={clamp01((t - Q.kingaku2) / 1.2)} />
        </div>
        <div style={{fontSize: 50, fontWeight: 900, color: C.navy, whiteSpace: 'nowrap'}}>
          ¥1,944<span style={{fontSize: 40}}>を登録</span>
        </div>
      </div>
      <LedgerTable x={rx + 20} y={580} w={rw - 20} p={ledger} newRow={newRow} hl={hl} />
      <FoodLog x={L + 20} y={1020} w={CW - 40} p={food} kc={kc} al={al} ok={ok} />
    </Fill>
  );
};

/* ---------------- 6. 締め: 気づく仕組みまで含めて完成 ---------------- */
const Close: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.clStart, END + 1);
  if (vis <= 0) return null;
  const bell = pop(t, Q.close - 0.1, 10);
  const ring = clamp01((t - Q.close) / 1.4);
  const l1 = pop(t, Q.close + 0.1, 11);
  const l2 = pop(t, Q.fukumete, 11);
  const l3 = pop(t, Q.kansei, 7);
  const checks = ['撮る', '記録', '気づく'];
  const glow = 0.6 + 0.4 * Math.sin(t * 4) * clamp01(t - Q.kansei - 0.5);
  return (
    <Fill style={{opacity: vis}}>
      <Center top={290} p={bell}>
        <div style={{width: 170, height: 170, borderRadius: 85, background: C.yellow, border: '6px solid #000', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 ${60 * l3 * glow}px rgba(255,230,0,0.7)`}}>
          <Bell size={110} ring={ring} />
        </div>
      </Center>
      <Center top={500} p={l1}>
        <Stroked size={130} color={C.white} stroke="#000" sw={20}>
          気づく仕組み
        </Stroked>
      </Center>
      <Center top={660} p={l2}>
        <Stroked size={100} color={C.white} stroke="#000" sw={16}>
          まで含めて
        </Stroked>
      </Center>
      <Center top={790} p={l3} rot={-4}>
        <Stroked size={260} color={C.yellow} stroke="#000" sw={34}>
          完成
        </Stroked>
      </Center>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1150, display: 'flex', justifyContent: 'center', gap: 22}}>
        {checks.map((c, i) => {
          const p = pop(t, Q.kansei + 0.7 + i * 0.25, 11);
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '14px 26px',
                borderRadius: 40,
                background: 'rgba(28,37,65,0.96)',
                border: `4px solid ${i === 2 ? C.yellow : C.emerald}`,
                transform: `scale(${p})`,
              }}
            >
              <Check p={ease(t, Q.kansei + 0.85 + i * 0.25, 0.3)} size={50} color={i === 2 ? C.yellow : C.emerald} />
              <span style={{fontSize: 44, fontWeight: 900, color: C.white, whiteSpace: 'nowrap'}}>{c}</span>
            </div>
          );
        })}
      </div>
    </Fill>
  );
};

/* ---------------- 字幕（1〜5本目と同じ） ---------------- */
const Subtitles: React.FC<{t: number}> = ({t}) => {
  const subs = T.subs.map((s, i) => {
    const next = T.subs[i + 1];
    const hold = next && next.start - s.end < 0.45 ? next.start : s.end + 0.15;
    return {...s, until: hold};
  });
  const cur = subs.find((s) => t >= s.start - 0.03 && t < s.until);
  if (!cur) return null;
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

export const ReceiptRemake: React.FC = () => {
  useFonts(ALL_TEXT);
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={t} />
      <Hook t={t} />
      <Cards t={t} />
      <Stop t={t} />
      <Switch t={t} />
      <Product t={t} />
      <Close t={t} />
      <Subtitles t={t} />
      <Audio src={staticFile('narration5b.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル: 止まってた家計簿、直しました ---------------- */
export const ReceiptRemakeThumb: React.FC = () => {
  useFonts('止まってた家計簿、直しました¥1,944を登録日付店名金額●12/1678ー0,');
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      {/* 下: レシート → 通知 → 家計簿の行 */}
      <ReceiptPaper x={70} y={1150} w={330} h={560} style={{transform: 'rotate(-7deg)'}} />
      <div
        style={{
          position: 'absolute',
          left: 440,
          width: 580,
          top: 1180,
          height: 150,
          borderRadius: 36,
          background: C.white,
          border: '6px solid #000',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          padding: '0 26px',
          boxShadow: '0 18px 50px rgba(0,0,0,0.5)',
          transform: 'rotate(2deg)',
        }}
      >
        <div style={{width: 92, height: 92, borderRadius: 24, background: C.emerald, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>
          <Bell size={64} />
        </div>
        <div style={{fontSize: 64, fontWeight: 900, color: C.navy, whiteSpace: 'nowrap'}}>
          ¥1,944<span style={{fontSize: 48}}>を登録</span>
        </div>
      </div>
      <div style={{position: 'absolute', left: 470, top: 1400}}>
        <Check p={1} size={150} />
      </div>
      <LedgerTable x={620} y={1420} w={410} p={1} newRow={1} hl={1} />
      <Fill style={{background: 'radial-gradient(ellipse 95% 34% at 50% 34%, rgba(11,19,43,0.95), rgba(11,19,43,0.1) 100%)'}} />
      <div style={{position: 'absolute', top: 330, width: '100%', textAlign: 'center'}}>
        <Stroked size={104} color={C.white} stroke="#000" sw={22} style={{display: 'inline-block'}}>
          止まってた家計簿、
        </Stroked>
      </div>
      <div style={{position: 'absolute', top: 560, width: '100%', textAlign: 'center', transform: 'rotate(-4deg)'}}>
        <Stroked size={196} color={C.yellow} stroke="#000" sw={36} style={{display: 'inline-block'}}>
          直しました
        </Stroked>
      </div>
    </AbsoluteFill>
  );
};
