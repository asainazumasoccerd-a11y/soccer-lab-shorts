// 5本目「レシート家計簿アプリ、作ったのに止まってる理由」
// デザイン・字幕・部品は1〜4本目（parts.tsx / theme.ts）と共通。タイムラインは timeline5.json。
// レシートは架空の汎用図（店名・金額は文字にせずバー表現）。サービス名・ロゴは出さない。
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline5.json';
import {useFonts} from './fonts';
import {Background, Chip, Fill, Stroked, clamp01, ease, pop, sceneVis} from './parts';
import {C, CW, CX, FONT, FPS, SAFE} from './theme';

type TL = {
  sentences: {id: string; start: number; end: number}[];
  subs: {text: string; start: number; end: number}[];
  cues: Record<string, number>;
  audio_duration: number;
};
const T = timeline as TL;
const S = Object.fromEntries(T.sentences.map((s) => [s.id, s]));
const Q = T.cues;

// 尺は音声実尺から決める: ナレーション終了後にCTAを約4.5秒残す（上限43秒）
export const RECEIPT_FRAMES = Math.min(43 * FPS, Math.ceil((T.audio_duration + 4.55) * FPS));
const END = RECEIPT_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  hookEnd: S.s2.start - 0.05,
  mcStart: S.s2.start - 0.3,
  mcEnd: S.s4.start + 0.05,
  stStart: S.s4.start - 0.2,
  stEnd: S.s7.start + 0.05,
  lnStart: S.s7.start - 0.2,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  '撮るだけ家計簿レシート合計店名金額品目写真AI読み取り表入力の手間ほぼゼロある日突然記録なし記録ストップAPIキー期限切れ作った仕組み撮影表に記入鍵の更新分かったこと作る気づく仕組み＝＋完成で終わり？直すかどうか相談中チャンネル登録失敗回止まってる理由✓✕→!0123456789';

/* ---------------- 共通部品 ---------------- */

export const Check: React.FC<{p: number; size?: number; color?: string}> = ({p, size = 52, color = C.emerald}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink: 0}}>
    <circle cx={32} cy={32} r={30} fill={p > 0.4 ? color : 'rgba(255,255,255,0.15)'} />
    <path d="M18 33 L28 43 L47 22" fill="none" stroke={C.navy} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={50} strokeDashoffset={50 * (1 - p)} />
  </svg>
);

export const Cross: React.FC<{p: number; size?: number}> = ({p, size = 52}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink: 0, transform: `scale(${p})`}}>
    <circle cx={32} cy={32} r={30} fill={C.coral} />
    <path d="M21 21 L43 43 M43 21 L21 43" stroke={C.white} strokeWidth={8} strokeLinecap="round" />
  </svg>
);

/** 架空のレシート（文字は「レシート」「合計」のみ。品目・金額はバー表現） */
export const ReceiptPaper: React.FC<{x: number; y: number; w: number; h: number; scan?: number; style?: React.CSSProperties}> = ({x, y, w, h, scan = -1, style}) => {
  const z = 18; // ギザギザの幅
  const n = Math.ceil(w / z);
  const zig = Array.from({length: n + 1}, (_, k) => {
    const i = n - k; // 右 → 左
    return `${Math.min(w, i * z)}px ${i % 2 ? h : h - z}px`;
  }).join(', ');
  const s = w / 300; // 300px基準の拡大率
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        height: h,
        background: '#F5F7FF',
        clipPath: `polygon(0px 0px, ${w}px 0px, ${zig})`,
        padding: `${26 * s}px ${26 * s}px 0`,
        boxSizing: 'border-box',
        filter: 'drop-shadow(0 20px 40px rgba(0,0,0,0.45))',
        ...style,
      }}
    >
      <div style={{textAlign: 'center', fontSize: 36 * s, fontWeight: 900, color: C.navy, letterSpacing: '0.05em'}}>レシート</div>
      <div style={{width: '60%', height: 12 * s, borderRadius: 6 * s, background: '#B9C4DB', margin: `${12 * s}px auto ${18 * s}px`}} />
      <div style={{borderTop: `${3 * s}px dashed #8A9BBE`, marginBottom: 14 * s}} />
      {[0.62, 0.48, 0.7, 0.4].map((lw, i) => (
        <div key={i} style={{display: 'flex', alignItems: 'center', height: 40 * s}}>
          <div style={{width: `${lw * 62}%`, height: 14 * s, borderRadius: 7 * s, background: '#8A9BBE'}} />
          <div style={{flex: 1}} />
          <div style={{width: 56 * s, height: 14 * s, borderRadius: 7 * s, background: '#5C7196'}} />
        </div>
      ))}
      <div style={{borderTop: `${3 * s}px dashed #8A9BBE`, margin: `${12 * s}px 0 ${12 * s}px`}} />
      <div style={{display: 'flex', alignItems: 'center'}}>
        <div style={{fontSize: 30 * s, fontWeight: 900, color: C.navy}}>合計</div>
        <div style={{flex: 1}} />
        <div style={{width: 90 * s, height: 20 * s, borderRadius: 10 * s, background: C.navy}} />
      </div>
      {scan >= 0 && scan <= 1 && (
        <div style={{position: 'absolute', left: 0, right: 0, top: `${scan * 92}%`, height: 8 * s, background: C.emerald, boxShadow: `0 0 ${24 * s}px ${C.emerald}`}} />
      )}
    </div>
  );
};

/** 家計簿の表（店名・金額・品目。セルはバー表現） */
export type Row = {p: number; miss?: number; ok?: number};
const COLS = ['店名', '金額', '品目'];
const COL_W = [0.36, 0.26, 0.38];
const BAR_W = [[0.7, 0.55, 0.8, 0.6, 0.66], [0.6, 0.75, 0.5, 0.68, 0.58], [0.8, 0.6, 0.7, 0.55, 0.74]];
export const Sheet: React.FC<{x: number; y: number; w: number; rows: Row[]; rowH?: number; head?: number; colors?: string[]; opacity?: number; scale?: number}> = ({
  x,
  y,
  w,
  rows,
  rowH = 84,
  head = 66,
  colors,
  opacity = 1,
  scale = 1,
}) => {
  const fs = Math.round(head * 0.5);
  const markW = rowH * 0.9;
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        borderRadius: 24,
        background: 'rgba(28,37,65,0.96)',
        border: '4px solid rgba(255,255,255,0.16)',
        overflow: 'hidden',
        boxSizing: 'border-box',
        opacity,
        transform: `scale(${scale})`,
        boxShadow: '0 18px 50px rgba(0,0,0,0.4)',
      }}
    >
      <div style={{display: 'flex', height: head, background: C.navy3, alignItems: 'center', paddingRight: markW}}>
        {COLS.map((c, i) => (
          <div key={i} style={{width: `${COL_W[i] * 100}%`, textAlign: 'center', fontSize: fs, fontWeight: 900, color: C.white, whiteSpace: 'nowrap'}}>
            {c}
          </div>
        ))}
      </div>
      {rows.map((r, ri) => {
        const miss = r.miss ?? 0;
        return (
          <div
            key={ri}
            style={{
              position: 'relative',
              display: 'flex',
              height: rowH,
              alignItems: 'center',
              borderTop: '2px solid rgba(255,255,255,0.1)',
              paddingRight: markW,
              background: miss > 0 ? `rgba(255,90,95,${0.16 * miss})` : 'transparent',
            }}
          >
            {COLS.map((_, ci) => (
              <div key={ci} style={{width: `${COL_W[ci] * 100}%`, display: 'flex', justifyContent: 'center'}}>
                <div
                  style={{
                    width: `${BAR_W[ci][ri % 5] * 70 * clamp01(r.p * 3 - ci)}%`,
                    height: rowH * 0.24,
                    borderRadius: rowH * 0.12,
                    background: colors ? colors[ci] : 'rgba(255,255,255,0.34)',
                  }}
                />
              </div>
            ))}
            <div style={{position: 'absolute', right: rowH * 0.12, top: rowH * 0.1}}>
              {miss > 0 ? <Cross p={miss} size={rowH * 0.8} /> : r.ok !== undefined ? <Check p={r.ok} size={rowH * 0.8} /> : null}
            </div>
            {miss > 0 && (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: markW,
                  top: 0,
                  bottom: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: rowH * 0.46,
                  fontWeight: 900,
                  color: C.coral,
                  opacity: miss,
                  letterSpacing: '0.1em',
                }}
              >
                記録なし
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

/** 鍵アイコン */
export const KeyIcon: React.FC<{size: number; color: string}> = ({size, color}) => (
  <svg width={size} height={size * 0.5} viewBox="0 0 200 100">
    <g fill={color} stroke="#000" strokeWidth={6} strokeLinejoin="round">
      <path d="M 50 8 A 42 42 0 1 1 50 92 A 42 42 0 1 1 50 8 Z M 38 50 A 12 12 0 1 0 38 49.9 Z" fillRule="evenodd" />
      <path d="M 88 40 L 190 40 L 190 62 L 176 62 L 176 80 L 156 80 L 156 62 L 142 62 L 142 74 L 124 74 L 124 62 L 88 62 Z" />
    </g>
  </svg>
);

/** ベルアイコン（気づく仕組み） */
const Bell: React.FC<{size: number; ring?: number}> = ({size, ring = 0}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{transform: `rotate(${Math.sin(ring * 40) * 14 * (ring > 0 && ring < 1 ? 1 : 0)}deg)`, transformOrigin: '50% 10%'}}>
    <g fill={C.navy} stroke="none">
      <path d="M50 10 C 30 10 24 28 24 44 L 24 62 L 14 74 L 86 74 L 76 62 L 76 44 C 76 28 70 10 50 10 Z" />
      <circle cx={50} cy={84} r={9} />
      <circle cx={50} cy={8} r={6} />
    </g>
  </svg>
);

/* ---------------- 1. フック: レシート → 表へ自動入力 ---------------- */
const Hook: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, -1, B.hookEnd);
  if (vis <= 0) return null;
  const p1 = pop(t, Q.satsu - 0.15);
  const p2 = pop(t, Q.kakeibo + 0.05, 9);
  const rc = pop(t, 0.25, 14);
  const scan = interpolate(t, [0.6, 1.9], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const arrow = ease(t, 1.6, 0.5);
  const sh = pop(t, 1.7, 13);
  const aiP = pop(t, Q.ai, 9);
  const y0 = 760;
  return (
    <Fill style={{opacity: vis}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 270, textAlign: 'center'}}>
        <div style={{display: 'inline-block', transform: `scale(${p1})`}}>
          <Stroked size={150} color={C.white} stroke="#000" sw={20}>
            撮るだけ
          </Stroked>
        </div>
        <div style={{height: 6}} />
        <div style={{display: 'inline-block', transform: `scale(${p2}) rotate(${-4 * p2}deg)`}}>
          <Stroked size={190} color={C.yellow} stroke="#000" sw={26}>
            家計簿
          </Stroked>
        </div>
      </div>
      <div style={{position: 'absolute', left: 0, top: 0, transform: `scale(${rc})`, transformOrigin: `${SAFE.left + 150}px ${y0 + 250}px`}}>
        <ReceiptPaper x={SAFE.left + 10} y={y0} w={290} h={500} scan={t < 2.0 ? scan : -1} style={{transform: 'rotate(-4deg)'}} />
      </div>
      {/* 矢印＋AI */}
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: arrow}}>
        <path d={`M ${SAFE.left + 330} ${y0 + 250} L ${SAFE.left + 330 + 150 * arrow} ${y0 + 250}`} stroke={C.emerald} strokeWidth={14} strokeLinecap="round" />
        <path d={`M ${SAFE.left + 455} ${y0 + 222} L ${SAFE.left + 488} ${y0 + 250} L ${SAFE.left + 455} ${y0 + 278}`} fill="none" stroke={C.emerald} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" opacity={arrow > 0.9 ? 1 : 0} />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: SAFE.left + 352,
          top: y0 + 120,
          width: 100,
          height: 100,
          borderRadius: 50,
          background: C.emerald,
          border: '5px solid #000',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 44,
          fontWeight: 900,
          color: C.navy,
          transform: `scale(${Math.max(arrow * 0.85, aiP * 1.15)})`,
        }}
      >
        AI
      </div>
      <Sheet
        x={SAFE.left + 510}
        y={y0 + 70}
        w={CW - 510}
        rowH={70}
        head={56}
        scale={sh}
        rows={[0, 1, 2, 3].map((i) => {
          const p = ease(t, 2.0 + i * 0.35, 0.4);
          return {p, ok: ease(t, 2.3 + i * 0.35, 0.25)};
        })}
      />
    </Fill>
  );
};

/* ---------------- 2. 仕組み: 写真 → AI読み取り → 表 ---------------- */
const StepTile: React.FC<{x: number; y: number; label: string; p: number; on: number; children: React.ReactNode}> = ({x, y, label, p, on, children}) => (
  <div style={{position: 'absolute', left: x, top: y, width: 230, transform: `scale(${p})`, textAlign: 'center'}}>
    <div
      style={{
        width: 230,
        height: 190,
        borderRadius: 34,
        background: on > 0.5 ? C.emerald : 'rgba(28,37,65,0.96)',
        border: `5px solid ${on > 0.5 ? '#000' : 'rgba(255,255,255,0.16)'}`,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transform: `scale(${1 + 0.06 * on})`,
        boxShadow: on > 0 ? `0 0 ${46 * on}px rgba(0,209,178,0.55)` : '0 14px 40px rgba(0,0,0,0.35)',
      }}
    >
      {children}
    </div>
    <div style={{marginTop: 16, fontSize: 42, fontWeight: 900, color: on > 0.5 ? C.white : C.dim, whiteSpace: 'nowrap'}}>{label}</div>
  </div>
);

const Mechanism: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.mcStart, B.mcEnd);
  if (vis <= 0) return null;
  const tx = [SAFE.left, SAFE.left + 305, SAFE.left + 610];
  const ty = 300;
  const on = [ease(t, Q.shashin + 0.1, 0.3), ease(t, Q.yomi - 0.1, 0.3), ease(t, Q.table, 0.3)];
  const ap = [ease(t, Q.store - 0.2, 0.4), ease(t, Q.table - 0.2, 0.4)];
  const iconCol = (i: number) => (on[i] > 0.5 ? C.navy : C.white);
  // 読み取ったチップ（店名・金額・品目）→ 表の新しい行へ
  const chips = [
    {label: '店名', at: Q.store, col: C.yellow},
    {label: '金額', at: Q.amount, col: C.emerald},
    {label: '品目', at: Q.item, col: C.coral},
  ];
  const fly = ease(t, Q.table + 0.1, 0.55);
  const sheetY = 980;
  const rowH = 88;
  const head = 72;
  const newRow = 2;
  const rowFill = ease(t, Q.table + 0.45, 0.5);
  const tema = pop(t, Q.tema, 12);
  const zero = pop(t, Q.zero, 8);
  return (
    <Fill style={{opacity: vis}}>
      {[0, 1, 2].map((i) => (
        <StepTile key={i} x={tx[i]} y={ty} label={['写真', 'AI読み取り', '表'][i]} p={pop(t, B.mcStart + 0.1 + i * 0.12, 13)} on={on[i]}>
          {i === 0 && (
            <svg width={130} height={110} viewBox="0 0 130 110">
              <g fill="none" stroke={iconCol(0)} strokeWidth={9} strokeLinejoin="round">
                <path d="M10 30 L38 30 L48 14 L82 14 L92 30 L120 30 L120 100 L10 100 Z" />
                <circle cx={65} cy={63} r={22} />
              </g>
            </svg>
          )}
          {i === 1 && (
            <div style={{position: 'relative', width: 120, height: 120, borderRadius: 60, border: `8px solid ${iconCol(1)}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 50, fontWeight: 900, color: iconCol(1)}}>
              AI
            </div>
          )}
          {i === 2 && (
            <svg width={130} height={110} viewBox="0 0 130 110">
              <g fill="none" stroke={iconCol(2)} strokeWidth={8}>
                <rect x={8} y={8} width={114} height={94} rx={10} />
                <path d="M8 38 L122 38 M8 70 L122 70 M50 8 L50 102 M88 8 L88 102" />
              </g>
            </svg>
          )}
        </StepTile>
      ))}
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        {[0, 1].map((i) => {
          const x1 = tx[i] + 238;
          const x2 = tx[i + 1] - 8;
          const y = ty + 95;
          return (
            <g key={i} opacity={ap[i]}>
              <path d={`M ${x1} ${y} L ${x1 + (x2 - x1) * ap[i]} ${y}`} stroke={C.emerald} strokeWidth={12} strokeLinecap="round" />
              <path d={`M ${x2 - 22} ${y - 20} L ${x2} ${y} L ${x2 - 22} ${y + 20}`} fill="none" stroke={C.emerald} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" opacity={ap[i] > 0.9 ? 1 : 0} />
            </g>
          );
        })}
      </svg>
      {/* 読み取り結果のチップ */}
      {chips.map((c, i) => {
        const p = pop(t, c.at, 11);
        const x0 = SAFE.left + 40 + i * 275;
        const y0 = 640;
        // 表の新しい行・各列の位置へ
        const tw = CW - 40;
        const colX = SAFE.left + 20 + tw * (COL_W.slice(0, i).reduce((a, b) => a + b, 0) + COL_W[i] / 2) - 0.45 * rowH - 110;
        const colY = sheetY + head + newRow * rowH + 4;
        const x = x0 + (colX - x0) * fly;
        const y = y0 + (colY - y0) * fly;
        return (
          <div key={i} style={{position: 'absolute', left: x, top: y, width: 220, textAlign: 'center', transform: `scale(${p * (1 - 0.45 * fly)})`, opacity: 1 - ease(t, Q.table + 0.55, 0.2)}}>
            <Chip bg={c.col} size={60} style={{border: '5px solid #000'}}>
              {c.label}
            </Chip>
          </div>
        );
      })}
      <Sheet
        x={SAFE.left + 20}
        y={sheetY}
        w={CW - 40}
        rowH={rowH}
        head={head}
        scale={pop(t, Q.store - 0.1, 14)}
        colors={undefined}
        rows={[0, 1, 2].map((i) => (i < newRow ? {p: 1, ok: 1} : {p: rowFill, ok: ease(t, Q.auto + 0.2, 0.3)}))}
      />
      {/* 新しい行をハイライト */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.left + 20,
          width: CW - 40,
          top: sheetY + head + newRow * rowH + 4,
          height: rowH,
          border: `5px solid ${C.yellow}`,
          borderRadius: 14,
          boxSizing: 'border-box',
          opacity: rowFill * (1 - ease(t, Q.tema, 0.3)),
          boxShadow: `0 0 30px rgba(255,230,0,0.5)`,
        }}
      />
      {/* 入力の手間 ほぼゼロ */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 600, textAlign: 'center'}}>
        <div style={{display: 'inline-block', transform: `scale(${tema})`}}>
          <Stroked size={80} color={C.white} stroke="#000" sw={14}>
            入力の手間
          </Stroked>
        </div>
        <div style={{display: 'inline-block', transform: `scale(${zero}) rotate(${-4 * zero}deg)`}}>
          <Stroked size={150} color={C.yellow} stroke="#000" sw={22}>
            ほぼゼロ
          </Stroked>
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- 3. 停止: 記録が止まる → 鍵の期限切れ → 更新を入れていなかった ---------------- */
const Stop: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.stStart, B.stEnd);
  if (vis <= 0) return null;
  const head = pop(t, Q.totsuzen, 10);
  const swap = ease(t, Q.tsukuru - 0.1, 0.4); // 表 → 仕組みチェックリストへ
  const sh = pop(t, B.stStart + 0.1, 14);
  const miss = [pop(t, Q.stop, 10), pop(t, Q.stop + 0.35, 10)];
  const stopChip = pop(t, Q.stop + 0.8, 9);
  const key = pop(t, Q.key, 11);
  const exp = pop(t, Q.kigen, 8);
  const keyShake = t > Q.kigen + 0.1 && t < Q.kigen + 0.55 ? Math.sin((t - Q.kigen) * 70) * 10 : 0;
  const keyY = 1050 - 60 * swap;
  const ITEMS = ['撮影', '読み取り', '表に記入'];
  return (
    <Fill style={{opacity: vis}}>
      {/* ある日突然 */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 270, textAlign: 'center', opacity: 1 - swap, transform: `scale(${head})`}}>
        <Stroked size={110} color={C.white} stroke="#000" sw={16} style={{display: 'inline-block'}}>
          ある日突然
        </Stroked>
      </div>
      {/* 表: 途中から記録なし */}
      {swap < 1 && (
        <div style={{opacity: 1 - swap}}>
          <Sheet
            x={SAFE.left + 20}
            y={430}
            w={CW - 40}
            rowH={80}
            head={66}
            scale={sh}
            rows={[
              {p: 1, ok: 1},
              {p: 1, ok: 1},
              {p: 1, ok: 1},
              {p: 0, miss: miss[0]},
              {p: 0, miss: miss[1]},
            ]}
          />
          <div style={{position: 'absolute', left: SAFE.left, width: CW - 20, top: 918, textAlign: 'right', transform: `scale(${stopChip}) rotate(-3deg)`, transformOrigin: 'right center'}}>
            <Chip bg={C.coral} color={C.white} size={58} style={{border: '5px solid #000'}}>
              記録ストップ
            </Chip>
          </div>
        </div>
      )}
      {/* 作った仕組み（チェックリスト） */}
      {swap > 0 && (
        <div
          style={{
            position: 'absolute',
            left: SAFE.left + 20,
            width: CW - 40,
            top: 300,
            borderRadius: 32,
            background: 'rgba(28,37,65,0.96)',
            border: '4px solid rgba(255,255,255,0.16)',
            padding: '26px 40px 18px',
            boxSizing: 'border-box',
            opacity: swap,
            transform: `scale(${0.9 + 0.1 * swap})`,
          }}
        >
          <div style={{fontSize: 46, fontWeight: 900, color: C.dim, marginBottom: 10}}>作った仕組み</div>
          {ITEMS.map((l, i) => {
            const p = ease(t, Q.tsukuru + 0.2 + i * 0.3, 0.3);
            return (
              <div key={i} style={{display: 'flex', alignItems: 'center', gap: 24, height: 104, borderTop: '2px solid rgba(255,255,255,0.1)', opacity: 0.3 + 0.7 * p}}>
                <Check p={p} size={64} />
                <div style={{fontSize: 56, fontWeight: 900, color: C.white, whiteSpace: 'nowrap'}}>{l}</div>
              </div>
            );
          })}
          {(() => {
            const p = pop(t, Q.kousin, 11);
            const x = pop(t, Q.nai, 9);
            return (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 24,
                  height: 116,
                  marginTop: 6,
                  borderRadius: 20,
                  border: `5px dashed ${x > 0.1 ? C.coral : 'rgba(255,255,255,0.4)'}`,
                  padding: '0 20px',
                  opacity: p,
                  transform: `scale(${0.8 + 0.2 * p})`,
                  background: x > 0.1 ? 'rgba(255,90,95,0.14)' : 'transparent',
                }}
              >
                {x > 0.05 ? <Cross p={x} size={64} /> : <div style={{width: 64, height: 64, borderRadius: 32, border: '5px solid rgba(255,255,255,0.4)', boxSizing: 'border-box'}} />}
                <div style={{fontSize: 56, fontWeight: 900, color: x > 0.1 ? C.coral : C.white, whiteSpace: 'nowrap'}}>鍵の更新</div>
                <div style={{flex: 1}} />
                <div style={{fontSize: 40, fontWeight: 900, color: C.coral, opacity: x, whiteSpace: 'nowrap'}}>入れてない</div>
              </div>
            );
          })()}
        </div>
      )}
      {/* 鍵＋期限切れ */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: keyY, textAlign: 'center', transform: `scale(${key * (1 - 0.12 * swap)}) translateX(${keyShake}px)`}}>
        <div style={{display: 'inline-flex', alignItems: 'center', gap: 26}}>
          <div style={{opacity: 1 - 0.45 * exp}}>
            <KeyIcon size={360} color={exp > 0.3 ? '#8A9BBE' : C.yellow} />
          </div>
          <Chip bg={C.navy3} color={C.white} size={56} style={{border: `4px solid ${C.white}`}}>
            APIキー
          </Chip>
        </div>
      </div>
      {exp > 0.01 && (
        <div style={{position: 'absolute', left: SAFE.left, width: CW, top: keyY + 150, textAlign: 'center', transform: `scale(${exp * (1 - 0.12 * swap)}) rotate(-6deg)`}}>
          <div
            style={{
              display: 'inline-block',
              background: C.coral,
              color: C.white,
              fontSize: 118,
              fontWeight: 900,
              padding: '14px 54px 22px',
              borderRadius: 34,
              border: '8px solid #000',
              boxShadow: '0 24px 70px rgba(0,0,0,0.55)',
              whiteSpace: 'nowrap',
            }}
          >
            期限切れ
          </div>
        </div>
      )}
    </Fill>
  );
};

/* ---------------- 4. 学び: 作る＋気づく仕組み＝完成 ＋ CTA ---------------- */
const EqBox: React.FC<{y: number; color: string; p: number; glow?: number; children: React.ReactNode}> = ({y, color, p, glow = 0, children}) => (
  <div
    style={{
      position: 'absolute',
      left: SAFE.left + 40,
      width: CW - 80,
      top: y,
      height: 150,
      borderRadius: 36,
      background: color,
      border: '6px solid #000',
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 24,
      fontSize: 84,
      fontWeight: 900,
      color: C.navy,
      whiteSpace: 'nowrap',
      transform: `scale(${p})`,
      boxShadow: glow > 0 ? `0 0 ${60 * glow}px ${color}AA` : '0 18px 50px rgba(0,0,0,0.35)',
    }}
  >
    {children}
  </div>
);

const Learn: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.lnStart, END + 1);
  if (vis <= 0) return null;
  const head = pop(t, B.lnStart + 0.1, 12);
  const make = pop(t, Q.jidouka + 0.1, 12);
  const owari = pop(t, Q.owari, 9) * (1 - ease(t, Q.kizuku - 0.3, 0.3));
  const plus = pop(t, Q.kizuku - 0.15, 10);
  const notice = pop(t, Q.kizuku, 11);
  const ring = clamp01((t - Q.kizuku - 0.3) / 1.2);
  const eq = pop(t, Q.kansei, 8);
  const done = ease(t, Q.kansei + 0.2, 0.4);
  const soudan = pop(t, Q.naosu + 0.1, 11);
  const btn = pop(t, Q.jikken, 9);
  const arrowIn = ease(t, T.audio_duration + 0.05, 0.4);
  const reach = ease(t, T.audio_duration + 0.3, 0.45);
  const bob = Math.sin(t * 7) * 10 * arrowIn;
  const ex = 105 - 10 * reach;
  const ey = 1395 + 225 * reach + bob;
  const pulse = 1 + 0.04 * Math.sin(t * 6) * clamp01(t - Q.jikken - 0.6);
  return (
    <Fill style={{opacity: vis}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 270, textAlign: 'center', transform: `scale(${head})`}}>
        <Chip bg={C.navy3} color={C.white} size={56} style={{border: `4px solid ${C.white}`}}>
          分かったこと
        </Chip>
      </div>
      <EqBox y={400} color={C.emerald} p={make} glow={done}>
        作る
      </EqBox>
      {/* 作って終わり？ ✕ */}
      <div style={{position: 'absolute', left: SAFE.left + 470, top: 560, transform: `scale(${owari}) rotate(6deg)`}}>
        <Chip bg={C.coral} color={C.white} size={46} style={{border: '5px solid #000'}}>
          で終わり？ ✕
        </Chip>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 545, textAlign: 'center', transform: `scale(${plus})`}}>
        <Stroked size={110} color={C.white} stroke="#000" sw={14} style={{display: 'inline-block'}}>
          ＋
        </Stroked>
      </div>
      <EqBox y={680} color={C.yellow} p={notice} glow={done}>
        <Bell size={96} ring={ring} />
        気づく仕組み
      </EqBox>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 860, textAlign: 'center', transform: `scale(${eq}) rotate(${-3 * eq}deg)`}}>
        <Stroked size={150} color={C.yellow} stroke="#000" sw={22} style={{display: 'inline-block'}}>
          ＝ 完成
        </Stroked>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1065, textAlign: 'center', transform: `scale(${soudan})`}}>
        <Chip bg="rgba(28,37,65,0.96)" color={C.white} size={46} style={{border: `4px solid ${C.navy3}`}}>
          直すかどうか → <span style={{color: C.yellow}}>相談中</span>
        </Chip>
      </div>
      {/* チャンネル登録（文字のみ） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1200, textAlign: 'center', transform: `scale(${btn * pulse})`}}>
        <div
          style={{
            display: 'inline-block',
            background: C.coral,
            color: C.white,
            fontSize: 76,
            fontWeight: 900,
            padding: '22px 66px',
            borderRadius: 60,
            boxShadow: '0 18px 50px rgba(255,90,95,0.4)',
            border: '6px solid #000',
          }}
        >
          チャンネル登録
        </div>
      </div>
      {/* チャンネルアイコン（左下）方向への矢印。字幕が消えた後に出す */}
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: arrowIn}}>
        <path d={`M 300 1370 Q 150 ${1390 + 60 * reach} ${ex} ${ey}`} fill="none" stroke={C.yellow} strokeWidth={18} strokeLinecap="round" strokeDasharray="1 34" />
        <path d={`M ${ex - 42} ${ey - 46} L ${ex} ${ey + 4} L ${ex + 50} ${ey - 34}`} fill="none" stroke={C.yellow} strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Fill>
  );
};

/* ---------------- 字幕（1〜4本目と同じ） ---------------- */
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

export const Receipt: React.FC = () => {
  useFonts(ALL_TEXT);
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={t} />
      <Hook t={t} />
      <Mechanism t={t} />
      <Stop t={t} />
      <Learn t={t} />
      <Subtitles t={t} />
      <Audio src={staticFile('narration5.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル ---------------- */
export const ReceiptThumb: React.FC = () => {
  useFonts('失敗回レシート家計簿止まってる理由合計店名金額品目記録なし');
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      {/* 背景: レシート → 途中から記録なしの表 */}
      <div style={{opacity: 0.5}}>
        <ReceiptPaper x={60} y={1080} w={360} h={620} style={{transform: 'rotate(-7deg)'}} />
        <Sheet
          x={470}
          y={1180}
          w={560}
          rowH={92}
          head={74}
          rows={[{p: 1, ok: 1}, {p: 1, ok: 1}, {p: 0, miss: 1}, {p: 0, miss: 1}]}
        />
      </div>
      <Fill style={{background: 'radial-gradient(ellipse 90% 36% at 50% 42%, rgba(11,19,43,0.94), rgba(11,19,43,0.2) 100%)'}} />
      <div style={{position: 'absolute', top: 290, width: '100%', textAlign: 'center'}}>
        <Chip bg={C.coral} color={C.white} size={84} style={{border: '6px solid #000', boxShadow: '0 12px 40px rgba(0,0,0,0.45)'}}>
          失敗回
        </Chip>
      </div>
      <div style={{position: 'absolute', top: 520, width: '100%', textAlign: 'center'}}>
        <Stroked size={136} color={C.white} stroke="#000" sw={24} style={{display: 'inline-block'}}>
          レシート家計簿
        </Stroked>
      </div>
      <div style={{position: 'absolute', top: 730, width: '100%', textAlign: 'center', transform: 'rotate(-4deg)'}}>
        <Stroked size={200} color={C.yellow} stroke="#000" sw={34} style={{display: 'inline-block'}}>
          止まってる
        </Stroked>
        <br />
        <Stroked size={260} color={C.yellow} stroke="#000" sw={38} style={{display: 'inline-block'}}>
          理由
        </Stroked>
      </div>
    </AbsoluteFill>
  );
};
