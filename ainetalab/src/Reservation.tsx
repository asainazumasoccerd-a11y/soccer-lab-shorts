// 4本目「AIに予約を任せたら、最後の画面で止まった話」
// デザイン・字幕・部品は1〜3本目（parts.tsx / theme.ts）と共通。タイムラインは timeline4.json。
// 店名・サービス名・ロゴは出さない（A店/B店/C店の汎用表記のみ）。
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline4.json';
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

// 尺は音声実尺から決める: ナレーション終了後にCTAを約4秒残す（上限44秒）
export const RESERVATION_FRAMES = Math.min(44 * FPS, Math.ceil((T.audio_duration + 4.0) * FPS));
const END = RESERVATION_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  hookEnd: S.s3.start,
  smStart: S.s3.start - 0.25,
  smEnd: S.s5.start + 0.05,
  stStart: S.s5.start - 0.2,
  stEnd: S.s7.start + 0.05,
  lnStart: S.s7.start - 0.2,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  'AIに予約を全部任せた店選びコース人数予約アシスタント途中まで完璧A店B店C店条件一致空きあり予約画面へ空き確認確定ここで停止予約内容の確認自動操作チェック予約を確定する確定済み確定だけ自分で分かったこと比較・下準備ログイン・確定人間最後の一手予約はかなり楽にチャンネル登録失敗回最後で止まった✓✕→!0123456789';

/* ---------------- 共通部品 ---------------- */

/** チェックマーク付きの丸 */
const Check: React.FC<{p: number; size?: number; color?: string; off?: string}> = ({p, size = 56, color = C.emerald, off = 'rgba(255,255,255,0.15)'}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{flexShrink: 0}}>
    <circle cx={32} cy={32} r={30} fill={p > 0.4 ? color : off} />
    <path d="M18 33 L28 43 L47 22" fill="none" stroke={C.navy} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={50} strokeDashoffset={50 * (1 - p)} />
  </svg>
);

/** スマホの外枠（中身は children） */
const Phone: React.FC<{x: number; y: number; w: number; h: number; scale?: number; children?: React.ReactNode; dim?: number}> = ({
  x,
  y,
  w,
  h,
  scale = 1,
  children,
  dim = 0,
}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      width: w,
      height: h,
      borderRadius: 64,
      background: '#05091A',
      border: '10px solid #2A3A5E',
      boxSizing: 'border-box',
      padding: 16,
      transform: `scale(${scale})`,
      boxShadow: '0 30px 80px rgba(0,0,0,0.5)',
    }}
  >
    <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: 46, background: '#141D38', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: '50%', top: 14, width: 120, height: 26, marginLeft: -60, borderRadius: 13, background: '#05091A', zIndex: 5}} />
      {children}
      <div style={{position: 'absolute', inset: 0, background: '#05091A', opacity: dim, pointerEvents: 'none'}} />
    </div>
  </div>
);

/** 画面上部のバー */
const ScreenBar: React.FC<{title: string; color?: string}> = ({title, color = C.navy2}) => (
  <div style={{height: 118, background: color, display: 'flex', alignItems: 'flex-end', padding: '0 30px 18px', boxSizing: 'border-box'}}>
    <div style={{fontSize: 36, fontWeight: 900, color: C.white, whiteSpace: 'nowrap'}}>{title}</div>
  </div>
);

/** 指（タップする手）。先端が (0,0) に来るよう配置する */
const Hand: React.FC<{x: number; y: number; s?: number; opacity?: number}> = ({x, y, s = 1, opacity = 1}) => (
  <svg width={220} height={300} viewBox="0 0 220 300" style={{position: 'absolute', left: x - 98 * s, top: y - 12 * s, transform: `scale(${s})`, transformOrigin: '98px 12px', opacity}}>
    <g fill="#F5F7FF" stroke="#000" strokeWidth={8} strokeLinejoin="round">
      <rect x={126} y={128} width={46} height={92} rx={23} />
      <rect x={160} y={146} width={42} height={84} rx={21} />
      <rect x={70} y={10} width={56} height={170} rx={28} />
      <path d="M40 170 Q40 140 70 140 L180 150 Q206 152 206 182 L206 230 Q206 292 140 292 L100 292 Q40 292 40 230 Z" />
    </g>
    <path d="M70 150 L126 150" stroke="#000" strokeWidth={6} />
  </svg>
);

/* ---------------- 進行ステップ（シーン2〜3で共通表示） ---------------- */
const STEPS = ['店選び', '空き確認', '予約画面', '確定'];
const Steps: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.smStart, B.stEnd);
  if (vis <= 0) return null;
  const inP = pop(t, B.smStart + 0.05, 14);
  // 各ステップの完了時刻
  const done = [Q.aki, Q.yoyaku, S.s5.start];
  const stop = pop(t, Q.stop, 9);
  const human = ease(t, Q.push + 0.35, 0.3);
  const x0 = SAFE.left + 70;
  const dx = (CW - 140) / 3;
  const y = 300;
  return (
    <Fill style={{opacity: vis}}>
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, transform: `translateY(${(1 - inP) * -40}px)`, opacity: inP}}>
        {[0, 1, 2].map((i) => {
          const p = ease(t, done[i] - 0.1, 0.4);
          return (
            <g key={i}>
              <line x1={x0 + i * dx} y1={y} x2={x0 + (i + 1) * dx} y2={y} stroke="rgba(255,255,255,0.18)" strokeWidth={10} strokeLinecap="round" />
              <line x1={x0 + i * dx} y1={y} x2={x0 + i * dx + dx * p} y2={y} stroke={C.emerald} strokeWidth={10} strokeLinecap="round" />
            </g>
          );
        })}
        {STEPS.map((_, i) => {
          const cx = x0 + i * dx;
          if (i < 3) {
            const p = ease(t, done[i] - 0.1, 0.3);
            return <circle key={i} cx={cx} cy={y} r={34} fill={p > 0.5 ? C.emerald : C.navy3} stroke={C.navy} strokeWidth={6} />;
          }
          const col = human > 0.5 ? C.yellow : stop > 0.05 ? C.coral : C.navy3;
          return <circle key={i} cx={cx} cy={y} r={34 + 8 * stop * (1 - human)} fill={col} stroke={C.navy} strokeWidth={6} />;
        })}
        {[0, 1, 2].map((i) => {
          const p = ease(t, done[i] - 0.1, 0.3);
          return (
            <path key={i} d={`M ${x0 + i * dx - 14} ${y + 1} L ${x0 + i * dx - 4} ${y + 11} L ${x0 + i * dx + 15} ${y - 10}`} fill="none" stroke={C.navy} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" opacity={p} />
          );
        })}
        {/* 確定: 停止の✕ → 自分で押したら✓ */}
        <g transform={`translate(${x0 + 3 * dx} ${y})`} opacity={stop * (1 - human)}>
          <path d="M -13 -13 L 13 13 M 13 -13 L -13 13" stroke={C.white} strokeWidth={8} strokeLinecap="round" />
        </g>
        <path d={`M ${x0 + 3 * dx - 14} ${y + 1} L ${x0 + 3 * dx - 4} ${y + 11} L ${x0 + 3 * dx + 15} ${y - 10}`} fill="none" stroke={C.navy} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" opacity={human} />
      </svg>
      {STEPS.map((l, i) => {
        const active = i < 3 ? ease(t, done[i] - 0.1, 0.3) : Math.max(stop, human);
        const col = i === 3 && stop > 0.05 ? (human > 0.5 ? C.yellow : C.coral) : active > 0.5 ? C.white : C.dim;
        return (
          <div key={i} style={{position: 'absolute', left: x0 + i * dx - 110, width: 220, top: y + 48, textAlign: 'center', fontSize: 34, fontWeight: 900, color: col, opacity: inP, whiteSpace: 'nowrap'}}>
            {l}
          </div>
        );
      })}
    </Fill>
  );
};

/* ---------------- 1. フック ---------------- */
const HOOK_ITEMS = [
  {label: '店選び', at: () => Q.mise},
  {label: 'コース', at: () => Q.course},
  {label: '人数', at: () => Q.ninzu},
];
const Hook: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, -1, B.hookEnd);
  if (vis <= 0) return null;
  const p1 = pop(t, 0.1);
  const p2 = pop(t, Q.zenbu + 0.05, 9);
  const shake = t > Q.zenbu + 0.15 && t < Q.zenbu + 0.6 ? Math.sin((t - Q.zenbu) * 60) * 10 * (1 - (t - Q.zenbu - 0.15) / 0.45) : 0;
  const ph = pop(t, 0.35, 14);
  const pw = 420;
  const phH = 700;
  return (
    <Fill style={{opacity: vis}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 270, textAlign: 'center'}}>
        <div style={{display: 'inline-block', transform: `scale(${p1})`}}>
          <Stroked size={150} color={C.white} stroke="#000" sw={20}>
            AIに予約を
          </Stroked>
        </div>
        <div style={{height: 10}} />
        <div style={{display: 'inline-block', transform: `translateX(${shake}px) scale(${p2}) rotate(${-4 * p2}deg)`}}>
          <Stroked size={155} color={C.yellow} stroke="#000" sw={22}>
            全部任せた
          </Stroked>
        </div>
      </div>
      <Phone x={CX - pw / 2} y={690} w={pw} h={phH} scale={ph}>
        <ScreenBar title="予約アシスタント" />
        <div style={{padding: '30px 30px 0'}}>
          {/* AIが操作中の表示 */}
          <div style={{display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24}}>
            <div style={{width: 76, height: 76, borderRadius: 38, background: C.emerald, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34, fontWeight: 900, color: C.navy}}>AI</div>
            <div style={{display: 'flex', gap: 10}}>
              {[0, 1, 2].map((i) => (
                <div key={i} style={{width: 16, height: 16, borderRadius: 8, background: C.white, opacity: 0.3 + 0.7 * clamp01(Math.sin(t * 6 - i * 0.9))}} />
              ))}
            </div>
          </div>
          {HOOK_ITEMS.map((it, i) => {
            const p = ease(t, it.at() - 0.05, 0.3);
            return (
              <div
                key={i}
                style={{
                  height: 112,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 18,
                  borderTop: '2px solid rgba(255,255,255,0.1)',
                  opacity: 0.3 + 0.7 * p,
                  transform: `translateX(${(1 - p) * -20}px)`,
                }}
              >
                <Check p={p} size={56} />
                <div style={{fontSize: 44, fontWeight: 900, color: C.white, whiteSpace: 'nowrap'}}>{it.label}</div>
                <div style={{flex: 1}} />
                <div style={{width: 80, height: 20, borderRadius: 10, background: 'rgba(255,255,255,0.22)'}} />
              </div>
            );
          })}
        </div>
      </Phone>
    </Fill>
  );
};

/* ---------------- 2. 順調（比較 → 空き確認 → 予約画面へ） ---------------- */
const SHOPS = [
  {name: 'A店', ok: 2},
  {name: 'B店', ok: 3},
  {name: 'C店', ok: 1},
];
const PICK = 1;
const Smooth: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.smStart, B.smEnd);
  if (vis <= 0) return null;
  const head = pop(t, Q.kanpeki - 0.05, 10);
  const pick = ease(t, Q.hikaku + 1.0, 0.35);
  const aki = pop(t, Q.aki + 0.05, 11);
  const go = pop(t, Q.yoyaku + 0.05, 11);
  const goArrow = ease(t, Q.yoyaku + 0.3, 0.5);
  const cardH = 176;
  const y0 = 600;
  return (
    <Fill style={{opacity: vis}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 430, textAlign: 'center', transform: `scale(${head}) rotate(${-2 * head}deg)`}}>
        <Stroked size={110} color={C.yellow} stroke="#000" sw={16} style={{display: 'inline-block'}}>
          途中まで完璧
        </Stroked>
      </div>
      {SHOPS.map((sh, i) => {
        const inP = pop(t, Q.hikaku - 0.1 + i * 0.15, 13);
        const chosen = i === PICK;
        const dim = chosen ? 0 : 0.6 * ease(t, Q.aki, 0.3);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: SAFE.left + 20,
              width: CW - 40,
              top: y0 + i * (cardH + 26),
              height: cardH,
              borderRadius: 32,
              background: 'rgba(28,37,65,0.96)',
              border: `5px solid ${chosen && pick > 0.5 ? C.emerald : 'rgba(255,255,255,0.14)'}`,
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'center',
              padding: '0 30px',
              gap: 22,
              transform: `scale(${inP * (1 + (chosen ? 0.03 * pick : 0))})`,
              opacity: 1 - dim,
              boxShadow: chosen && pick > 0 ? `0 0 ${46 * pick}px rgba(0,209,178,0.5)` : '0 14px 40px rgba(0,0,0,0.35)',
            }}
          >
            <div style={{width: 112, height: 112, borderRadius: 24, background: C.navy3, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 900, color: C.white}}>
              {sh.name}
            </div>
            <div style={{flex: 1, minWidth: 0}}>
              <div style={{width: '70%', height: 22, borderRadius: 11, background: 'rgba(255,255,255,0.28)', marginBottom: 20}} />
              <div style={{display: 'flex', gap: 12}}>
                {[0, 1, 2].map((k) => {
                  const p = ease(t, Q.hikaku + 0.3 + i * 0.15 + k * 0.12, 0.25);
                  return <Check key={k} p={k < sh.ok ? p : 0} size={46} />;
                })}
              </div>
            </div>
            {chosen && (
              <div style={{position: 'relative', width: 250, height: 80}}>
                <div style={{position: 'absolute', right: 0, top: 4, transform: `scale(${pick * (1 - aki)})`, transformOrigin: 'right center'}}>
                  <Chip bg={C.emerald} size={40}>
                    条件一致
                  </Chip>
                </div>
                <div style={{position: 'absolute', right: 0, top: 4, transform: `scale(${aki})`, transformOrigin: 'right center'}}>
                  <Chip bg={C.yellow} size={40}>
                    空きあり ✓
                  </Chip>
                </div>
              </div>
            )}
          </div>
        );
      })}
      {/* 予約画面へ */}
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: goArrow}}>
        <path d={`M ${CX} ${y0 + 3 * (cardH + 26) - 6} L ${CX} ${y0 + 3 * (cardH + 26) + 30 + 40 * goArrow}`} stroke={C.emerald} strokeWidth={12} strokeLinecap="round" />
      </svg>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1290, textAlign: 'center', transform: `scale(${go})`}}>
        <Chip bg={C.emerald} size={64} style={{boxShadow: '0 12px 40px rgba(0,0,0,0.45)'}}>
          予約画面へ →
        </Chip>
      </div>
    </Fill>
  );
};

/* ---------------- 3. 停止（チェック画面 → 自分で確定） ---------------- */
const Stop: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.stStart, B.stEnd);
  if (vis <= 0) return null;
  const ph = pop(t, B.stStart + 0.1, 14);
  const panel = pop(t, Q.check, 12);
  const stamp = pop(t, Q.stop, 8);
  const stampOut = ease(t, Q.button - 0.2, 0.35); // 確定ボタンの話で停止スタンプを上へ退かせる
  const btnHi = ease(t, Q.button, 0.3);
  const handIn = ease(t, Q.hand - 0.1, 0.5);
  const tap = ease(t, Q.push, 0.18) * (1 - ease(t, Q.push + 0.25, 0.2));
  const pushed = ease(t, Q.push + 0.2, 0.2);
  const ripple = ease(t, Q.push + 0.15, 0.6);
  const label = pop(t, Q.push + 0.45, 11);
  const pw = 560;
  const phH = 880;
  const px = CX - pw / 2;
  const py = 470;
  // 確定ボタン（画面内座標）
  const bw = pw - 32 - 60;
  const by = phH - 32 - 170;
  const bcx = px + 16 + 30 + bw / 2;
  const bcy = py + 16 + by + 55;
  const blink = Q.stop < t && t < Q.button ? 0.5 + 0.5 * Math.sin((t - Q.stop) * 9) : 0;
  return (
    <Fill style={{opacity: vis}}>
      <Phone x={px} y={py} w={pw} h={phH} scale={ph} dim={0.45 * stamp * (1 - btnHi)}>
        <ScreenBar title="予約内容の確認" />
        <div style={{padding: '26px 30px 0'}}>
          {[0.7, 0.5, 0.6].map((w, i) => (
            <div key={i} style={{height: 64, display: 'flex', alignItems: 'center', borderBottom: '2px solid rgba(255,255,255,0.08)'}}>
              <div style={{width: 90, height: 18, borderRadius: 9, background: 'rgba(255,255,255,0.18)', marginRight: 24}} />
              <div style={{width: `${w * 60}%`, height: 22, borderRadius: 11, background: 'rgba(255,255,255,0.32)'}} />
            </div>
          ))}
        </div>
        {/* 自動操作チェック（汎用の図。特定サービスの画面ではない） */}
        <div
          style={{
            position: 'absolute',
            left: 30,
            right: 30,
            top: 340,
            borderRadius: 26,
            background: '#F5F7FF',
            border: `6px solid ${C.coral}`,
            padding: '22px 24px 24px',
            transform: `scale(${panel})`,
            boxShadow: `0 0 ${30 * blink}px rgba(255,90,95,0.8)`,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16}}>
            <div style={{width: 46, height: 46, borderRadius: 23, background: C.coral, color: C.white, fontSize: 34, fontWeight: 900, textAlign: 'center', lineHeight: '46px'}}>!</div>
            <div style={{fontSize: 36, fontWeight: 900, color: C.navy, whiteSpace: 'nowrap'}}>自動操作チェック</div>
          </div>
          <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10}}>
            {Array.from({length: 8}).map((_, i) => (
              <div key={i} style={{height: 62, borderRadius: 10, background: [C.navy3, '#8A9BBE', '#5C7196', '#B9C4DB'][(i * 3) % 4]}} />
            ))}
          </div>
        </div>
        {/* 確定ボタン */}
        <div
          style={{
            position: 'absolute',
            left: 30,
            width: bw,
            top: by,
            height: 110,
            borderRadius: 55,
            background: pushed > 0.5 ? C.emerald : btnHi > 0 ? C.yellow : 'rgba(255,255,255,0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 44,
            fontWeight: 900,
            color: btnHi > 0 ? C.navy : 'rgba(255,255,255,0.6)',
            transform: `scale(${1 - 0.06 * tap + 0.04 * btnHi * (1 - pushed)})`,
            boxShadow: btnHi > 0 && pushed < 0.5 ? `0 0 ${40 * btnHi}px rgba(255,230,0,0.6)` : 'none',
            whiteSpace: 'nowrap',
          }}
        >
          {pushed > 0.5 ? '確定済み ✓' : '予約を確定する'}
        </div>
      </Phone>
      {/* タップの波紋 */}
      {ripple > 0 && ripple < 1 && (
        <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
          <circle cx={bcx + 150} cy={bcy} r={40 + 200 * ripple} fill="none" stroke={C.emerald} strokeWidth={10} opacity={1 - ripple} />
        </svg>
      )}
      {/* 手（自分でスマホから押す） */}
      {handIn > 0 && <Hand x={bcx + 170 + (1 - handIn) * 220 - 16 * tap} y={bcy + 10 + (1 - handIn) * 380 - 24 * tap} s={0.85} opacity={handIn} />}
      {/* ここで停止 */}
      {stamp > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: SAFE.left,
            width: CW,
            top: 760 - 330 * stampOut,
            textAlign: 'center',
            transform: `scale(${stamp * (1 - 0.45 * stampOut)}) rotate(${-6 + 6 * stampOut}deg)`,
          }}
        >
          <div
            style={{
              display: 'inline-block',
              background: C.coral,
              color: C.white,
              fontSize: 120,
              fontWeight: 900,
              padding: '20px 56px 28px',
              borderRadius: 34,
              border: '8px solid #000',
              boxShadow: '0 24px 70px rgba(0,0,0,0.55)',
              whiteSpace: 'nowrap',
            }}
          >
            ここで停止
          </div>
        </div>
      )}
      {/* 確定だけ自分で */}
      <div style={{position: 'absolute', left: SAFE.left + 10, top: 1350, transform: `scale(${label})`, transformOrigin: 'left center'}}>
        <Chip bg={C.yellow} size={54} style={{border: '5px solid #000'}}>
          確定だけ自分で
        </Chip>
      </div>
    </Fill>
  );
};

/* ---------------- 4. 学び（役割分担）＋ CTA ---------------- */
const RoleRow: React.FC<{y: number; who: string; color: string; what: string; note: string; p: number; glow?: number}> = ({y, who, color, what, note, p, glow = 0}) => (
  <div
    style={{
      position: 'absolute',
      left: SAFE.left + 10,
      width: CW - 20,
      top: y,
      height: 220,
      borderRadius: 36,
      background: 'rgba(28,37,65,0.96)',
      border: `6px solid ${color}`,
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      padding: '0 34px',
      gap: 30,
      transform: `scale(${p})`,
      boxShadow: glow > 0 ? `0 0 ${60 * glow}px ${color}99` : '0 18px 50px rgba(0,0,0,0.35)',
    }}
  >
    <div style={{width: 170, height: 150, borderRadius: 30, background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 72, fontWeight: 900, color: C.navy, flexShrink: 0}}>
      {who}
    </div>
    <div style={{flex: 1, minWidth: 0}}>
      <div style={{fontSize: 40, fontWeight: 700, color: C.dim, whiteSpace: 'nowrap'}}>{note}</div>
      <div style={{fontSize: 74, fontWeight: 900, color: C.white, whiteSpace: 'nowrap', letterSpacing: '-0.02em', lineHeight: 1.15}}>{what}</div>
    </div>
  </div>
);

const Learn: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.lnStart, END + 1);
  if (vis <= 0) return null;
  const head = pop(t, B.lnStart + 0.1, 12);
  const ai = pop(t, Q.ai, 12);
  const aiWhat = ease(t, Q.junbi, 0.3);
  const hu = pop(t, Q.login, 12);
  const huGlow = ease(t, Q.human, 0.4) * (1 - ease(t, S.s9.start, 0.4));
  const aiGlow = ease(t, Q.seiri, 0.4);
  const raku = pop(t, Q.raku + 0.1, 10);
  const btn = pop(t, Q.raku + 1.0, 9);
  const arrowIn = ease(t, T.audio_duration + 0.05, 0.4);
  const reach = ease(t, T.audio_duration + 0.3, 0.45);
  const bob = Math.sin(t * 7) * 10 * arrowIn;
  const ex = 105 - 10 * reach;
  const ey = 1395 + 225 * reach + bob;
  const pulse = 1 + 0.04 * Math.sin(t * 6) * clamp01(t - Q.raku - 1.4);
  return (
    <Fill style={{opacity: vis}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 280, textAlign: 'center', transform: `scale(${head})`}}>
        <Chip bg={C.navy3} color={C.white} size={56} style={{border: `4px solid ${C.white}`}}>
          分かったこと
        </Chip>
      </div>
      <RoleRow y={420} who="AI" color={C.emerald} note="得意なのは" what={aiWhat > 0.5 ? '比較・下準備' : ''} p={ai} glow={aiGlow} />
      <RoleRow y={680} who="人間" color={C.yellow} note="最後の一手" what="ログイン・確定" p={hu} glow={huGlow} />
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 960, textAlign: 'center', transform: `scale(${raku}) rotate(${-3 * raku}deg)`}}>
        <Stroked size={112} color={C.yellow} stroke="#000" sw={16} style={{display: 'inline-block'}}>
          予約はかなり楽に
        </Stroked>
      </div>
      {/* チャンネル登録（文字のみ） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1150, textAlign: 'center', transform: `scale(${btn * pulse})`}}>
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
        <path d={`M 300 1330 Q 150 ${1360 + 60 * reach} ${ex} ${ey}`} fill="none" stroke={C.yellow} strokeWidth={18} strokeLinecap="round" strokeDasharray="1 34" />
        <path d={`M ${ex - 42} ${ey - 46} L ${ex} ${ey + 4} L ${ex + 50} ${ey - 34}`} fill="none" stroke={C.yellow} strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Fill>
  );
};

/* ---------------- 字幕（1〜3本目と同じ） ---------------- */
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

export const Reservation: React.FC = () => {
  useFonts(ALL_TEXT);
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={t} />
      <Hook t={t} />
      <Steps t={t} />
      <Smooth t={t} />
      <Stop t={t} />
      <Learn t={t} />
      <Subtitles t={t} />
      <Audio src={staticFile('narration4.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル ---------------- */
export const ReservationThumb: React.FC = () => {
  useFonts('失敗回AIに予約最後で止まった自動操作チェック予約を確定する!');
  const pw = 600;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      {/* 背景: チェック画面で止まったスマホ */}
      <div style={{opacity: 0.45}}>
        <Phone x={540 - pw / 2} y={560} w={pw} h={1000}>
          <ScreenBar title="予約内容の確認" />
          <div style={{position: 'absolute', left: 30, right: 30, top: 300, borderRadius: 26, background: '#F5F7FF', border: `6px solid ${C.coral}`, padding: 24}}>
            <div style={{fontSize: 40, fontWeight: 900, color: C.navy, marginBottom: 16}}>! 自動操作チェック</div>
            <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10}}>
              {Array.from({length: 8}).map((_, i) => (
                <div key={i} style={{height: 80, borderRadius: 10, background: [C.navy3, '#8A9BBE', '#5C7196', '#B9C4DB'][(i * 3) % 4]}} />
              ))}
            </div>
          </div>
          <div style={{position: 'absolute', left: 30, right: 30, bottom: 60, height: 120, borderRadius: 60, background: C.yellow, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 48, fontWeight: 900, color: C.navy}}>
            予約を確定する
          </div>
        </Phone>
      </div>
      <Fill style={{background: 'radial-gradient(ellipse 85% 34% at 50% 50%, rgba(11,19,43,0.92), rgba(11,19,43,0.25) 100%)'}} />
      <div style={{position: 'absolute', top: 300, width: '100%', textAlign: 'center'}}>
        <Chip bg={C.coral} color={C.white} size={84} style={{border: '6px solid #000', boxShadow: '0 12px 40px rgba(0,0,0,0.45)'}}>
          失敗回
        </Chip>
      </div>
      <div style={{position: 'absolute', top: 560, width: '100%', textAlign: 'center'}}>
        <Stroked size={180} color={C.white} stroke="#000" sw={28} style={{display: 'inline-block'}}>
          AIに予約
        </Stroked>
      </div>
      <div style={{position: 'absolute', top: 820, width: '100%', textAlign: 'center', transform: 'rotate(-4deg)'}}>
        <Stroked size={240} color={C.yellow} stroke="#000" sw={34} style={{display: 'inline-block'}}>
          最後で
        </Stroked>
        <br />
        <Stroked size={240} color={C.yellow} stroke="#000" sw={34} style={{display: 'inline-block'}}>
          止まった
        </Stroked>
      </div>
    </AbsoluteFill>
  );
};
