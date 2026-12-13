// 2本目「ふるさと納税、AIに上限を聞いたら危なかった話」
// デザイン・字幕・部品は1本目（Main.tsx / parts.tsx）と共通。タイムラインは timeline2.json。
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline2.json';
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

// 尺は音声実尺から決める: ナレーション終了後にCTAを約4秒残し、40秒以内
export const FURUSATO_FRAMES = Math.min(40 * FPS, Math.ceil((T.audio_duration + 4.2) * FPS));
const END = FURUSATO_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  hookEnd: S.s2.start,
  prStart: S.s2.start - 0.25,
  aEnd: S.s4.start + 0.05, // 問題A（AIの回答画面）→ 問題B（上限超過の図）
  bStart: S.s4.start - 0.2,
  prEnd: S.s5.start + 0.05,
  dvStart: S.s5.start - 0.2,
  dvEnd: S.s9.start + 0.05,
  ctaStart: S.s9.start - 0.2,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  'ふるさと納税AIの上限額、信じるな上限額の目安¥??,???●約円AIチャット上限は？目安収入家族構成ほかの控除ズレる上限を超えると上限内超えた分自己負担2,000円では済まないただの寄附分担はこう上限の目安入力項目の整理返礼品の組み合わせ案得意公式シミュレーター金額の確定寄附の期限12月31日プロンプトはプロフィールのリンクから789÷456×123−0.=+日月火水木金土0123456789';

/* ---------------- 共通: 計算画面（電卓風カード） ---------------- */
export const Calculator: React.FC<{x: number; y: number; w: number; opacity?: number; rotate?: number; display?: string}> = ({
  x,
  y,
  w,
  opacity = 1,
  rotate = 0,
  display = '¥ ??,???',
}) => {
  const keys = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '=', '+'];
  const gap = 22;
  const pad = 40;
  const kw = (w - pad * 2 - gap * 3) / 4;
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        padding: pad,
        boxSizing: 'border-box',
        borderRadius: 44,
        background: 'rgba(28,37,65,0.85)',
        border: '3px solid rgba(255,255,255,0.14)',
        opacity,
        transform: `rotate(${rotate}deg)`,
      }}
    >
      <div
        style={{
          height: 210,
          borderRadius: 26,
          background: '#0E1A36',
          border: '3px solid rgba(0,209,178,0.35)',
          padding: '22px 34px',
          boxSizing: 'border-box',
          textAlign: 'right',
          marginBottom: 30,
        }}
      >
        <div style={{fontSize: 36, fontWeight: 700, color: C.dim}}>上限額の目安</div>
        <div style={{fontSize: 104, fontWeight: 900, color: C.emerald, lineHeight: 1.15, letterSpacing: '0.02em'}}>{display}</div>
      </div>
      <div style={{display: 'flex', flexWrap: 'wrap', gap}}>
        {keys.map((k, i) => (
          <div
            key={i}
            style={{
              width: kw,
              height: kw * 0.72,
              borderRadius: 22,
              background: i % 4 === 3 ? 'rgba(255,230,0,0.22)' : k === '=' ? 'rgba(0,209,178,0.3)' : 'rgba(255,255,255,0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 58,
              fontWeight: 900,
              color: i % 4 === 3 ? C.yellow : 'rgba(255,255,255,0.8)',
            }}
          >
            {k}
          </div>
        ))}
      </div>
    </div>
  );
};

/* ---------------- 1. フック ---------------- */
const Hook: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, -1, B.hookEnd);
  if (vis <= 0) return null;
  const badge = pop(t, 0.05, 14);
  const p1 = pop(t, 0.2);
  const p2 = pop(t, 0.75, 9);
  const shake = t > Q.nai && t < Q.nai + 0.45 ? Math.sin((t - Q.nai) * 60) * 10 * (1 - (t - Q.nai) / 0.45) : 0;
  const warn = pop(t, Q.nai, 10);
  return (
    <Fill style={{opacity: vis}}>
      <Calculator x={SAFE.left + 70} y={420} w={CW - 140} opacity={0.4} rotate={-6} />
      <Fill style={{background: 'radial-gradient(ellipse 62% 26% at 44% 45%, rgba(11,19,43,0.93), rgba(11,19,43,0) 100%)'}} />
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 310, textAlign: 'center', transform: `scale(${badge})`}}>
        <Chip bg={C.emerald} size={58} style={{boxShadow: '0 12px 40px rgba(0,0,0,0.45)'}}>
          ふるさと納税
        </Chip>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 640, textAlign: 'center'}}>
        <div style={{display: 'inline-block', transform: `scale(${p1})`}}>
          <Stroked size={120} color={C.white} stroke="#000" sw={18}>
            AIの上限額、
          </Stroked>
        </div>
        <div style={{height: 30}} />
        <div style={{display: 'inline-block', transform: `translateX(${shake}px) scale(${p2}) rotate(${-4 * p2}deg)`}}>
          <Stroked size={190} color={C.yellow} stroke="#000" sw={22}>
            信じるな
          </Stroked>
        </div>
      </div>
      {/* 「危ないです」で警告マーク */}
      <svg width={190} height={170} viewBox="0 0 190 170" style={{position: 'absolute', left: CX - 95, top: 1150, transform: `scale(${warn})`}}>
        <path d="M95 12 L180 158 L10 158 Z" fill={C.coral} stroke="#000" strokeWidth={8} strokeLinejoin="round" />
        <rect x={86} y={58} width={18} height={56} rx={9} fill={C.white} />
        <circle cx={95} cy={134} r={11} fill={C.white} />
      </svg>
    </Fill>
  );
};

/* ---------------- 2A. AIの回答は「目安」・前提でズレる ---------------- */
const ProblemA: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.prStart, B.aEnd);
  if (vis <= 0) return null;
  const win = pop(t, B.prStart + 0.1, 14);
  const q = pop(t, B.prStart + 0.4, 13);
  const a = pop(t, Q.answer - 0.1, 13);
  const typed = ease(t, Q.answer, 0.6);
  const stamp = clamp01(ease(t, Q.premise, 0.22));
  const chipsIn = ease(t, Q.premise + 0.15, 0.35);
  const trackIn = ease(t, Q.premise + 0.45, 0.35);
  // 上限マーカーのズレ: 前提が揺れるたびに位置が変わる
  const wob = clamp01((t - Q.zure) / 0.4);
  const pos = 0.6 + (t > Q.zure ? 0.16 * Math.sin((t - Q.zure) * 5.2) * wob : 0);
  const ghosts = [0.44, 0.52, 0.68, 0.76];
  const trackW = CW - 100;
  const premises = ['収入', '家族構成', 'ほかの控除'];
  return (
    <Fill style={{opacity: vis}}>
      {/* AIの回答っぽい画面 */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.left + 20,
          width: CW - 40,
          top: 300,
          height: 560,
          borderRadius: 36,
          background: '#141D38',
          border: '3px solid rgba(255,255,255,0.16)',
          overflow: 'hidden',
          transform: `scale(${win})`,
          boxShadow: '0 30px 80px rgba(0,0,0,0.45)',
        }}
      >
        <div style={{height: 78, background: C.navy2, display: 'flex', alignItems: 'center', padding: '0 28px', gap: 14}}>
          {[C.coral, C.yellow, C.emerald].map((c) => (
            <div key={c} style={{width: 22, height: 22, borderRadius: 11, background: c}} />
          ))}
          <div style={{marginLeft: 18, fontSize: 34, fontWeight: 700, color: C.dim}}>AIチャット</div>
        </div>
        <div style={{position: 'absolute', right: 34, top: 112, transform: `scale(${q})`, transformOrigin: 'right center'}}>
          <div style={{background: C.emerald, color: C.navy, fontSize: 42, fontWeight: 900, padding: '16px 30px', borderRadius: '30px 30px 8px 30px'}}>
            上限は？
          </div>
        </div>
        <div
          style={{
            position: 'absolute',
            left: 34,
            top: 230,
            width: 660,
            padding: '26px 34px',
            boxSizing: 'border-box',
            background: C.navy3,
            borderRadius: '30px 30px 30px 8px',
            transform: `scale(${a})`,
            transformOrigin: 'left top',
          }}
        >
          <div style={{fontSize: 36, fontWeight: 700, color: 'rgba(255,255,255,0.8)'}}>上限額の目安は</div>
          <div style={{fontSize: 70, fontWeight: 900, color: C.white, lineHeight: 1.2, whiteSpace: 'nowrap'}}>
            約<span style={{color: C.yellow, clipPath: `inset(0 ${(1 - typed) * 100}% 0 0)`, display: 'inline-block', margin: '0 8px'}}>●●,●●●</span>円
          </div>
          {[0.86, 0.62].map((w, i) => (
            <div key={i} style={{height: 20, width: `${w * typed * 100}%`, borderRadius: 10, background: 'rgba(255,255,255,0.25)', marginTop: 18}} />
          ))}
        </div>
        {/* 「目安」スタンプ */}
        {stamp > 0 && (
          <div
            style={{
              position: 'absolute',
              left: 560,
              top: 330,
              width: 200,
              height: 200,
              borderRadius: 100,
              border: `12px solid ${C.coral}`,
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: C.coral,
              fontSize: 76,
              fontWeight: 900,
              background: 'rgba(20,29,56,0.6)',
              transform: `rotate(-14deg) scale(${2.2 - 1.2 * stamp})`,
              opacity: stamp,
              boxShadow: '0 0 30px rgba(255,90,95,0.35)',
            }}
          >
            目安
          </div>
        )}
      </div>
      {/* 前提の項目 */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.left,
          width: CW,
          top: 920,
          display: 'flex',
          justifyContent: 'center',
          gap: 18,
          opacity: chipsIn,
          transform: `translateY(${(1 - chipsIn) * 30}px)`,
        }}
      >
        <div style={{fontSize: 40, fontWeight: 900, color: C.dim, alignSelf: 'center', marginRight: 6}}>前提</div>
        {premises.map((p, i) => {
          const jig = t > Q.zure ? Math.sin((t - Q.zure) * 9 + i * 2) * 4 : 0;
          return (
            <div
              key={p}
              style={{
                fontSize: 40,
                fontWeight: 900,
                color: C.white,
                padding: '10px 26px',
                borderRadius: 24,
                border: '3px dashed rgba(255,255,255,0.45)',
                transform: `rotate(${jig}deg)`,
              }}
            >
              {p}
            </div>
          );
        })}
      </div>
      {/* 上限がズレる */}
      <div style={{position: 'absolute', left: SAFE.left + 50, width: trackW, top: 1080, height: 300, opacity: trackIn}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 150, height: 34, borderRadius: 17, background: 'rgba(255,255,255,0.14)'}} />
        <div
          style={{position: 'absolute', left: 0, width: trackW * pos, top: 150, height: 34, borderRadius: 17, background: `linear-gradient(90deg, ${C.emerald}, rgba(0,209,178,0.6))`}}
        />
        {t > Q.zure &&
          ghosts.map((g, i) => (
            <div
              key={i}
              style={{position: 'absolute', left: trackW * g - 4, top: 120, width: 8, height: 94, borderRadius: 4, background: 'rgba(255,230,0,0.3)', opacity: wob}}
            />
          ))}
        <div style={{position: 'absolute', left: trackW * pos - 7, top: 106, width: 14, height: 122, borderRadius: 7, background: C.yellow, boxShadow: '0 0 20px rgba(255,230,0,0.6)'}} />
        <div style={{position: 'absolute', left: trackW * pos - 80, width: 160, top: 22, textAlign: 'center'}}>
          <Chip bg={C.yellow} size={44}>
            上限
          </Chip>
        </div>
        <div style={{position: 'absolute', left: 0, width: trackW, top: 236, textAlign: 'center', opacity: wob}}>
          <Stroked size={56} color={C.yellow} stroke="#000" sw={10} style={{display: 'inline-block'}}>
            ← ズレる →
          </Stroked>
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- 2B. 上限を超えた分は消える ---------------- */
const ProblemB: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.bStart, B.prEnd);
  if (vis <= 0) return null;
  const head = pop(t, B.bStart + 0.1, 14);
  const barIn = ease(t, B.bStart + 0.15, 0.4);
  const overIn = ease(t, Q.over, 0.4);
  const burden = pop(t, Q.burden, 12);
  const fall = ease(t, Q.sumazu, 0.7);
  const emph = pop(t, Q.sumazu - 0.05, 9);
  const kifu = pop(t, Q.kifu, 11);
  const bx = SAFE.left + 20;
  const bw = CW - 40;
  const lim = 0.6;
  const barTop = 500;
  const barH = 150;
  const overW = bw * (1 - lim);
  return (
    <Fill style={{opacity: vis}}>
      <div style={{position: 'absolute', left: SAFE.left, top: 300, transform: `scale(${head})`, transformOrigin: 'left center'}}>
        <Chip bg={C.coral} color={C.white} size={46}>
          上限を超えると
        </Chip>
      </div>
      {/* 寄附額バー: 上限内 */}
      <div
        style={{
          position: 'absolute',
          left: bx,
          top: barTop,
          width: bw * lim * barIn,
          height: barH,
          borderRadius: '26px 0 0 26px',
          background: C.emerald,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        <div style={{fontSize: 52, fontWeight: 900, color: C.navy, whiteSpace: 'nowrap'}}>上限内</div>
      </div>
      {/* 超えた分: 消える前のゴースト枠 */}
      <div
        style={{
          position: 'absolute',
          left: bx + bw * lim,
          top: barTop,
          width: overW * overIn,
          height: barH,
          borderRadius: '0 26px 26px 0',
          border: `5px dashed rgba(255,90,95,${0.75 * fall})`,
          boxSizing: 'border-box',
        }}
      />
      {/* 超えた分: 落ちて消える */}
      <div
        style={{
          position: 'absolute',
          left: bx + bw * lim,
          top: barTop,
          width: overW * overIn,
          height: barH,
          borderRadius: '0 26px 26px 0',
          background: C.coral,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          transform: `translate(${40 * fall}px, ${260 * fall * fall}px) rotate(${14 * fall}deg)`,
          opacity: 1 - fall,
        }}
      >
        <div style={{fontSize: 46, fontWeight: 900, color: C.white, whiteSpace: 'nowrap'}}>超えた分</div>
      </div>
      {/* かけら */}
      {fall > 0 &&
        fall < 1 &&
        Array.from({length: 10}).map((_, i) => {
          const fx = bx + bw * lim + ((i * 37) % 100) / 100 * overW;
          const fy = barTop + ((i * 53) % 100) / 100 * barH;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: fx + (i % 2 ? 1 : -1) * 90 * fall,
                top: fy + 320 * fall * fall - 60 * fall,
                width: 22,
                height: 22,
                borderRadius: 5,
                background: C.coral,
                opacity: 1 - fall,
                transform: `rotate(${i * 40 * fall}deg)`,
              }}
            />
          );
        })}
      {/* 上限ライン */}
      <div style={{position: 'absolute', left: bx + bw * lim - 4, top: barTop - 50, width: 8, height: barH + 100, background: C.yellow, borderRadius: 4, opacity: barIn}} />
      <div style={{position: 'absolute', left: bx + bw * lim - 80, width: 160, top: barTop - 118, textAlign: 'center', opacity: barIn}}>
        <Chip bg={C.yellow} size={40}>
          上限
        </Chip>
      </div>
      {/* 自己負担2,000円 */}
      <div
        style={{
          position: 'absolute',
          left: bx,
          width: bw * lim,
          top: barTop + barH + 24,
          textAlign: 'center',
          transform: `scale(${burden})`,
        }}
      >
        <div style={{height: 22, margin: '0 18px', borderLeft: `5px solid ${C.emerald}`, borderRight: `5px solid ${C.emerald}`, borderBottom: `5px solid ${C.emerald}`, borderRadius: '0 0 12px 12px'}} />
        <div style={{fontSize: 46, fontWeight: 900, color: C.emerald, marginTop: 10, whiteSpace: 'nowrap'}}>自己負担2,000円</div>
      </div>
      {/* ただの寄附 */}
      <div
        style={{
          position: 'absolute',
          left: bx + bw * lim,
          width: overW,
          top: barTop + barH / 2 - 38,
          textAlign: 'center',
          transform: `scale(${kifu}) rotate(${-3 * kifu}deg)`,
        }}
      >
        <Chip bg={C.coral} color={C.white} size={44}>
          ただの寄附
        </Chip>
      </div>
      {/* 強調: 自己負担2,000円では済まない */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 900, textAlign: 'center', transform: `scale(${emph})`}}>
        <Stroked size={72} color={C.white} stroke="#000" sw={14} style={{display: 'inline-block'}}>
          自己負担2,000円では
        </Stroked>
        <div style={{height: 6}} />
        <Stroked size={170} color={C.coral} stroke="#000" sw={20} style={{display: 'inline-block', transform: 'rotate(-3deg)'}}>
          済まない
        </Stroked>
      </div>
    </Fill>
  );
};

/* ---------------- 3. 分担図 ---------------- */
const AI_ROWS = [
  {label: '上限の目安', at: Q.ai1},
  {label: '入力項目の整理', at: Q.ai2},
  {label: '返礼品の組み合わせ案', at: Q.ai3},
];
const Division: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.dvStart, B.dvEnd);
  if (vis <= 0) return null;
  const head = pop(t, B.dvStart + 0.1, 12);
  const aiBox = pop(t, S.s5.start + 0.35, 14);
  const ofBox = pop(t, S.s5.start + 0.55, 14);
  const ofOn = ease(t, Q.official - 0.1, 0.35);
  const ck = ease(t, Q.check, 0.35);
  const good = pop(t, Q.good, 9);
  const box = (border: string): React.CSSProperties => ({
    position: 'absolute',
    left: SAFE.left + 20,
    width: CW - 40,
    borderRadius: 36,
    background: 'rgba(28,37,65,0.95)',
    border: `5px solid ${border}`,
    boxSizing: 'border-box',
    padding: '30px 36px',
  });
  return (
    <Fill style={{opacity: vis}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 280, textAlign: 'center', transform: `scale(${head})`}}>
        <Stroked size={96} color={C.yellow} stroke="#000" sw={14} style={{display: 'inline-block'}}>
          分担はこう
        </Stroked>
      </div>
      {/* AI */}
      <div style={{...box(C.yellow), top: 440, height: 520, transform: `scale(${aiBox})`}}>
        <div style={{display: 'flex', alignItems: 'center'}}>
          <Chip bg={C.yellow} size={54}>
            AI
          </Chip>
          <div style={{flex: 1}} />
          <div style={{transform: `scale(${good}) rotate(${-6 * good}deg)`, transformOrigin: 'right center'}}>
            <Chip bg={C.coral} color={C.white} size={46}>
              得意！
            </Chip>
          </div>
        </div>
        <div style={{marginTop: 22}}>
          {AI_ROWS.map((r, i) => {
            const p = ease(t, r.at - 0.05, 0.3);
            const hl = i === 2 ? ease(t, Q.good, 0.3) : 0;
            return (
              <div
                key={r.label}
                style={{
                  height: 124,
                  display: 'flex',
                  alignItems: 'center',
                  borderTop: '2px solid rgba(255,255,255,0.08)',
                  opacity: 0.18 + 0.82 * p,
                }}
              >
                <div
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 30,
                    background: p > 0.5 ? C.yellow : 'rgba(255,255,255,0.15)',
                    color: C.navy,
                    fontSize: 36,
                    fontWeight: 900,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginRight: 24,
                    flexShrink: 0,
                  }}
                >
                  {i + 1}
                </div>
                <div
                  style={{
                    fontSize: 54,
                    fontWeight: 900,
                    color: hl > 0 ? C.yellow : C.white,
                    whiteSpace: 'nowrap',
                    transform: `translateX(${(1 - p) * -30}px)`,
                    opacity: p > 0 ? 1 : 0,
                  }}
                >
                  {r.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {/* 公式シミュレーター */}
      <div style={{...box(C.emerald), top: 1000, height: 320, transform: `scale(${ofBox})`, opacity: 0.45 + 0.55 * ofOn}}>
        <Chip bg={C.emerald} size={50}>
          公式シミュレーター
        </Chip>
        <div style={{marginTop: 34, display: 'flex', alignItems: 'center', opacity: ofOn}}>
          <svg width={90} height={90} viewBox="0 0 90 90" style={{marginRight: 24}}>
            <circle cx={45} cy={45} r={40} fill={C.emerald} />
            <path
              d="M25 46 L39 60 L66 31"
              fill="none"
              stroke={C.navy}
              strokeWidth={10}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={70}
              strokeDashoffset={70 * (1 - ck)}
            />
          </svg>
          <div style={{fontSize: 76, fontWeight: 900, color: C.white}}>金額の確定</div>
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- 4. CTA ---------------- */
const CTA: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.ctaStart, END + 1);
  if (vis <= 0) return null;
  const cal = pop(t, B.ctaStart + 0.1, 14);
  const date = pop(t, Q.date, 10);
  const ring = ease(t, Q.date + 0.25, 0.45);
  const ban = pop(t, Q.profile - 0.6, 10);
  const arrowIn = ease(t, Q.profile, 0.4);
  const reach = ease(t, T.audio_duration + 0.05, 0.45); // 字幕が消えた後、アイコン方向へ伸びる
  const bob = Math.sin(t * 7) * 10 * arrowIn;
  const ex = 105 - 10 * reach;
  const ey = 1395 + 225 * reach + bob;
  const days = [25, 26, 27, 28, 29, 30, 31];
  const cw = CW - 120;
  return (
    <Fill style={{opacity: vis}}>
      {/* カレンダー */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.left + 60,
          width: cw,
          top: 310,
          height: 600,
          borderRadius: 36,
          background: '#141D38',
          border: '3px solid rgba(255,255,255,0.16)',
          overflow: 'hidden',
          transform: `scale(${cal})`,
          boxShadow: '0 30px 80px rgba(0,0,0,0.45)',
        }}
      >
        <div style={{height: 120, background: C.coral, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{fontSize: 58, fontWeight: 900, color: C.white}}>寄附の期限</div>
        </div>
        <div style={{textAlign: 'center', marginTop: 40, transform: `scale(${date})`}}>
          <Stroked size={150} color={C.yellow} stroke="#000" sw={16} style={{display: 'inline-block'}}>
            12月31日
          </Stroked>
        </div>
        <div style={{position: 'absolute', left: 44, right: 44, bottom: 50, display: 'flex', justifyContent: 'space-between'}}>
          {days.map((d) => (
            <div
              key={d}
              style={{
                position: 'relative',
                width: 78,
                height: 78,
                borderRadius: 18,
                background: d === 31 ? 'rgba(255,230,0,0.16)' : 'rgba(255,255,255,0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 38,
                fontWeight: 900,
                color: d === 31 ? C.yellow : 'rgba(255,255,255,0.6)',
              }}
            >
              {d}
              {d === 31 && (
                <svg width={118} height={118} viewBox="0 0 118 118" style={{position: 'absolute', left: -20, top: -20}}>
                  <circle
                    cx={59}
                    cy={59}
                    r={52}
                    fill="none"
                    stroke={C.emerald}
                    strokeWidth={9}
                    strokeLinecap="round"
                    strokeDasharray={327}
                    strokeDashoffset={327 * (1 - ring)}
                    transform="rotate(-90 59 59)"
                  />
                </svg>
              )}
            </div>
          ))}
        </div>
      </div>
      {/* プロフィール誘導 */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.left + 10,
          width: CW - 20,
          top: 965,
          padding: '28px 20px',
          boxSizing: 'border-box',
          borderRadius: 34,
          background: C.yellow,
          textAlign: 'center',
          transform: `scale(${ban}) rotate(${-1.5 * ban}deg)`,
          boxShadow: '0 18px 50px rgba(255,230,0,0.25)',
        }}
      >
        <div style={{fontSize: 64, fontWeight: 900, color: C.navy, lineHeight: 1.25}}>
          プロンプトは
          <br />
          プロフィールのリンクから
        </div>
      </div>
      {/* チャンネルアイコン（左下）方向への矢印 */}
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: arrowIn}}>
        <path d={`M 330 1215 Q 150 ${1270 + 60 * reach} ${ex} ${ey}`} fill="none" stroke={C.yellow} strokeWidth={18} strokeLinecap="round" strokeDasharray="1 34" />
        <path
          d={`M ${ex - 42} ${ey - 46} L ${ex} ${ey + 4} L ${ex + 50} ${ey - 34}`}
          fill="none"
          stroke={C.yellow}
          strokeWidth={20}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </Fill>
  );
};

/* ---------------- 字幕（1本目と同じ） ---------------- */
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

export const Furusato: React.FC = () => {
  useFonts(ALL_TEXT);
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={t} />
      <Hook t={t} />
      <ProblemA t={t} />
      <ProblemB t={t} />
      <Division t={t} />
      <CTA t={t} />
      <Subtitles t={t} />
      <Audio src={staticFile('narration2.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル ---------------- */
export const FurusatoThumb: React.FC = () => {
  useFonts('ふるさと納税AIの上限額信じるな上限額の目安¥??,???789÷456×123−0.=+');
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      <Calculator x={130} y={470} w={820} opacity={0.6} rotate={-6} />
      <Fill style={{background: 'radial-gradient(ellipse 75% 30% at 50% 52%, rgba(11,19,43,0.9), rgba(11,19,43,0) 100%)'}} />
      <div style={{position: 'absolute', top: 300, width: '100%', textAlign: 'center'}}>
        <Chip bg={C.emerald} size={72} style={{boxShadow: '0 12px 40px rgba(0,0,0,0.45)'}}>
          ふるさと納税
        </Chip>
      </div>
      <div style={{position: 'absolute', top: 760, width: '100%', textAlign: 'center'}}>
        <Stroked size={150} color={C.white} stroke="#000" sw={24} style={{display: 'inline-block'}}>
          AIの上限額
        </Stroked>
      </div>
      <div style={{position: 'absolute', top: 990, width: '100%', textAlign: 'center'}}>
        <Stroked size={225} color={C.yellow} stroke="#000" sw={30} style={{display: 'inline-block', transform: 'rotate(-4deg)'}}>
          信じるな
        </Stroked>
      </div>
    </AbsoluteFill>
  );
};
