import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline.json';
import {useFonts} from './fonts';
import {Background, Chip, Fill, StatementCard, Stroked, clamp01, ease, pop, sceneVis} from './parts';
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

// 音声実尺から尺を決める: ナレーション終了後にCTAを3.5秒ほど残して40秒に収める
export const TOTAL_FRAMES = Math.min(40 * FPS, Math.ceil((T.audio_duration + 3.5) * FPS));
const END = TOTAL_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  hookEnd: S.s2.start,
  bdStart: S.s2.start - 0.25,
  merge: S.s4.end - 0.5, // 比較カード → 4行目に合流
  bdEnd: Q.gaman + 0.15,
  ptStart: Q.gaman - 0.3,
  ptEnd: Q.ai + 0.05,
  flowStart: Q.ai - 0.2,
  flowEnd: S.s8.start,
  ctaStart: S.s8.start - 0.25,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  'ご利用明細毎月¥月4,000円超浮いた内訳月あたり目安使ってないプランゲームのパス重なってた会員支払い方法の見直し約2,500円1,000円600円400円合計同じ動画サービスアプリ課金Web課金差ポイント我慢3つを潰す使ってない重なってる割高な払い方AI整理判断材料公式ページ金額の確定一番速い分担プロンプトサブスク洗い出し無料コピープロフィールから0123456789';

/* ---------------- 1. フック ---------------- */
const Hook: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, -1, B.hookEnd);
  if (vis <= 0) return null;
  const p1 = pop(t, 0.15);
  const p2 = pop(t, 0.55);
  const pulse = 1 + 0.08 * Math.sin(clamp01((t - Q.hook_amount) / 0.35) * Math.PI);
  const under = ease(t, Q.hook_amount, 0.4);
  return (
    <Fill style={{opacity: vis}}>
      <StatementCard
        t={t}
        x={SAFE.left + 10}
        y={300}
        w={CW - 20}
        rows={8}
        opacity={0.5}
        strikes={[
          {row: 0, at: 0.1},
          {row: 2, at: 0.3},
          {row: 3, at: 0.5},
          {row: 5, at: 0.7},
          {row: 6, at: 0.9},
        ]}
      />
      <Fill style={{background: 'radial-gradient(ellipse 60% 22% at 44% 43%, rgba(11,19,43,0.92), rgba(11,19,43,0) 100%)'}} />
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 590, textAlign: 'center'}}>
        <div style={{display: 'inline-block', transform: `scale(${p1 * pulse})`, position: 'relative'}}>
          <Stroked size={148} color={C.yellow} stroke="#000" sw={18}>
            月4,000円超
          </Stroked>
          <div
            style={{
              position: 'absolute',
              left: 0,
              bottom: -14,
              height: 14,
              width: `${under * 100}%`,
              background: C.yellow,
              borderRadius: 7,
            }}
          />
        </div>
        <div style={{height: 34}} />
        <div style={{display: 'inline-block', transform: `scale(${p2}) rotate(${-4 * p2}deg)`}}>
          <Stroked size={190} color={C.white} stroke="#000" sw={20}>
            浮いた
          </Stroked>
        </div>
      </div>
    </Fill>
  );
};

/* ---------------- 2. 内訳 ---------------- */
const ROWS = [
  {label: '使ってないプラン', amount: 2500, rowAt: Q.row1, amtAt: Q.amt1},
  {label: 'ゲームのパス', amount: 1000, rowAt: Q.row2, amtAt: Q.amt2},
  {label: '重なってた会員', amount: 600, rowAt: Q.row3, amtAt: Q.amt3},
  {label: '支払い方法の見直し', amount: 400, rowAt: Q.pay, amtAt: B.merge + 0.35},
];
const ROW_TOP = 420;
const ROW_H = 132;

const yen = (n: number) => `約${Math.round(n).toLocaleString('ja-JP')}円`;

const Breakdown: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.bdStart, B.bdEnd);
  if (vis <= 0) return null;
  const head = pop(t, B.bdStart + 0.1, 14);
  // 比較カード
  const cmpIn = pop(t, Q.pay + 0.25, 14);
  const mg = ease(t, B.merge, 0.5);
  const appBar = ease(t, Q.app, 0.4);
  const webBar = ease(t, Q.web, 0.4);
  const diff = pop(t, Q.diff, 10);
  const total = pop(t, B.merge + 0.55, 12);
  const row4Y = ROW_TOP + 3 * ROW_H + ROW_H / 2;
  return (
    <Fill style={{opacity: vis}}>
      <div style={{position: 'absolute', left: SAFE.left, top: 300, transform: `scale(${head})`, transformOrigin: 'left center'}}>
        <Chip bg={C.emerald} size={46}>
          浮いた内訳
        </Chip>
        <span style={{fontSize: 34, fontWeight: 700, color: C.dim, marginLeft: 20}}>月あたり・目安</span>
      </div>
      {ROWS.map((r, i) => {
        const inP = ease(t, r.rowAt - 0.1, 0.35);
        if (inP <= 0) return null;
        const cnt = ease(t, r.amtAt, 0.45);
        const amtPop = pop(t, r.amtAt, 10);
        const shown = t >= r.amtAt;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: SAFE.left,
              width: CW,
              top: ROW_TOP + i * ROW_H,
              height: ROW_H - 18,
              display: 'flex',
              alignItems: 'center',
              borderRadius: 26,
              background: i === 3 ? 'rgba(255,230,0,0.10)' : 'rgba(28,37,65,0.9)',
              border: `3px solid ${i === 3 ? 'rgba(255,230,0,0.55)' : 'rgba(255,255,255,0.10)'}`,
              boxSizing: 'border-box',
              padding: '0 30px',
              opacity: inP,
              transform: `translateX(${(1 - inP) * -80}px)`,
            }}
          >
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: 30,
                background: i === 3 ? C.yellow : C.navy3,
                color: i === 3 ? C.navy : C.white,
                fontSize: 36,
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 22,
                flexShrink: 0,
              }}
            >
              {i + 1}
            </div>
            <div style={{fontSize: 44, fontWeight: 900, color: C.white, whiteSpace: 'nowrap'}}>{r.label}</div>
            <div style={{flex: 1}} />
            <div
              style={{
                fontSize: 54,
                fontWeight: 900,
                color: C.emerald,
                marginLeft: 16,
                whiteSpace: 'nowrap',
                transform: `scale(${shown ? amtPop : 1})`,
                transformOrigin: 'right center',
              }}
            >
              {shown ? yen(r.amount * cnt) : <span style={{color: 'rgba(255,255,255,0.35)'}}>？</span>}
            </div>
          </div>
        );
      })}
      {/* アプリ課金 vs Web課金 */}
      {t >= Q.pay + 0.25 && mg < 1 && (
        <div
          style={{
            position: 'absolute',
            left: SAFE.left + 40,
            width: CW - 80,
            top: 975,
            height: 400,
            borderRadius: 34,
            background: 'rgba(28,37,65,0.95)',
            border: '3px solid rgba(255,255,255,0.14)',
            boxSizing: 'border-box',
            transform: `translate(${mg * 300}px, ${mg * (row4Y - 1175)}px) scale(${cmpIn * (1 - 0.85 * mg)})`,
            opacity: 1 - mg,
          }}
        >
          <div style={{position: 'absolute', top: 22, width: '100%', textAlign: 'center', fontSize: 36, fontWeight: 700, color: C.dim}}>
            同じ動画サービス
          </div>
          {[
            {label: 'アプリ課金', h: 190, color: C.coral, p: appBar, x: 120},
            {label: 'Web課金', h: 120, color: C.emerald, p: webBar, x: 460},
          ].map((b) => (
            <React.Fragment key={b.label}>
              <div
                style={{
                  position: 'absolute',
                  left: b.x,
                  width: 180,
                  bottom: 96,
                  height: b.h * b.p,
                  background: b.color,
                  borderRadius: '18px 18px 6px 6px',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: b.x - 40,
                  width: 260,
                  bottom: 26,
                  textAlign: 'center',
                  fontSize: 42,
                  fontWeight: 900,
                  color: C.white,
                  opacity: b.p,
                }}
              >
                {b.label}
              </div>
            </React.Fragment>
          ))}
          {/* 差分ブラケット */}
          <div
            style={{
              position: 'absolute',
              left: 330,
              top: 400 - 96 - 190,
              width: 300,
              height: 70,
              borderTop: `6px dashed ${C.yellow}`,
              borderRight: `6px solid ${C.yellow}`,
              opacity: diff > 0.01 ? 1 : 0,
              clipPath: `inset(0 ${(1 - clamp01(diff)) * 100}% 0 0)`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              right: 30,
              top: 74,
              transform: `scale(${diff})`,
              transformOrigin: 'right center',
            }}
          >
            <Chip bg={C.yellow} size={44}>
              差 月400円
            </Chip>
          </div>
        </div>
      )}
      {/* 合計 */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.left,
          width: CW,
          top: 1000,
          textAlign: 'center',
          transform: `scale(${total})`,
        }}
      >
        <span style={{fontSize: 52, fontWeight: 900, color: C.white, marginRight: 22}}>合計</span>
        <Stroked size={110} color={C.yellow} stroke="#000" sw={14} style={{display: 'inline-block'}}>
          月4,000円超
        </Stroked>
      </div>
    </Fill>
  );
};

/* ---------------- 3a. 我慢じゃなく3つを潰す ---------------- */
const CHECKS = [
  {label: '使ってない', at: Q.c1},
  {label: '重なってる', at: Q.c2},
  {label: '割高な払い方', at: Q.c3},
];
const Point: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.ptStart, B.ptEnd);
  if (vis <= 0) return null;
  const chip = pop(t, B.ptStart + 0.05, 14);
  const g = pop(t, Q.gaman, 12);
  const x1 = ease(t, Q.nogaman, 0.18);
  const x2 = ease(t, Q.nogaman + 0.15, 0.18);
  const shrink = ease(t, Q.c1 - 0.15, 0.35);
  const hd = pop(t, Q.crush, 10);
  const crushP = ease(t, Q.crush, 0.3);
  return (
    <Fill style={{opacity: vis}}>
      <div style={{position: 'absolute', left: SAFE.left, top: 290, transform: `scale(${chip})`, transformOrigin: 'left center'}}>
        <Chip bg={C.yellow} size={46}>
          ポイント
        </Chip>
      </div>
      {/* 我慢 × */}
      <div
        style={{
          position: 'absolute',
          left: CX - 210,
          width: 420,
          top: 400,
          height: 230,
          transform: `scale(${g * (1 - 0.35 * shrink)}) translateY(${-60 * shrink}px)`,
          borderRadius: 34,
          background: 'rgba(28,37,65,0.95)',
          border: '4px solid rgba(255,255,255,0.18)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: 1 - 0.35 * shrink,
        }}
      >
        <div style={{fontSize: 150, fontWeight: 900, color: C.white, opacity: 1 - 0.5 * x1}}>我慢</div>
        {[{p: x1, r: 32}, {p: x2, r: -32}].map((l, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: 380 * l.p,
              height: 26,
              marginLeft: -190,
              marginTop: -13,
              background: C.coral,
              borderRadius: 13,
              transform: `rotate(${l.r}deg)`,
              transformOrigin: '190px 13px',
              boxShadow: '0 0 20px rgba(255,90,95,0.7)',
            }}
          />
        ))}
      </div>
      {/* 3つを潰す */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 650, textAlign: 'center', transform: `scale(${hd})`}}>
        <Stroked size={92} color={C.yellow} stroke="#000" sw={12} style={{display: 'inline-block'}}>
          3つを潰す
        </Stroked>
      </div>
      {CHECKS.map((c, i) => {
        const inP = ease(t, c.at - 0.05, 0.3);
        if (inP <= 0) return null;
        const ck = ease(t, c.at + 0.12, 0.3);
        return (
          <div
            key={c.label}
            style={{
              position: 'absolute',
              left: SAFE.left + 40,
              width: CW - 80,
              top: 790 + i * 170,
              height: 140,
              display: 'flex',
              alignItems: 'center',
              borderRadius: 30,
              background: 'rgba(28,37,65,0.92)',
              border: `3px solid ${crushP > 0 ? `rgba(0,209,178,${0.25 + 0.6 * crushP})` : 'rgba(255,255,255,0.1)'}`,
              boxSizing: 'border-box',
              padding: '0 36px',
              opacity: inP,
              transform: `translateY(${(1 - inP) * 40}px) scale(${1 + 0.04 * Math.sin(crushP * Math.PI)})`,
            }}
          >
            <div
              style={{
                width: 84,
                height: 84,
                borderRadius: 20,
                border: `6px solid ${C.emerald}`,
                boxSizing: 'border-box',
                marginRight: 34,
                position: 'relative',
                background: ck > 0.9 ? 'rgba(0,209,178,0.18)' : 'transparent',
              }}
            >
              <svg width={84} height={84} viewBox="0 0 84 84" style={{position: 'absolute', left: -6, top: -6}}>
                <path
                  d="M18 44 L35 60 L68 22"
                  fill="none"
                  stroke={C.emerald}
                  strokeWidth={11}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={80}
                  strokeDashoffset={80 * (1 - ck)}
                />
              </svg>
            </div>
            <div style={{fontSize: 66, fontWeight: 900, color: C.white, whiteSpace: 'nowrap'}}>{c.label}</div>
          </div>
        );
      })}
    </Fill>
  );
};

/* ---------------- 3b. 役割分担フロー ---------------- */
const Flow: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.flowStart, B.flowEnd);
  if (vis <= 0) return null;
  const a = pop(t, Q.ai, 13);
  const arrow = ease(t, Q.official - 0.35, 0.35);
  const o = pop(t, Q.official, 12);
  const f = pop(t, Q.fast, 10);
  const box = (border: string): React.CSSProperties => ({
    position: 'absolute',
    left: SAFE.left + 30,
    width: CW - 60,
    borderRadius: 36,
    background: 'rgba(28,37,65,0.95)',
    border: `5px solid ${border}`,
    boxSizing: 'border-box',
    padding: '34px 40px',
  });
  const pill = (txt: string, color: string) => (
    <div
      style={{
        display: 'inline-block',
        fontSize: 64,
        fontWeight: 900,
        color,
        padding: '10px 30px',
        borderRadius: 20,
        background: 'rgba(255,255,255,0.07)',
        marginRight: 20,
      }}
    >
      {txt}
    </div>
  );
  return (
    <Fill style={{opacity: vis}}>
      <div style={{...box(C.yellow), top: 300, height: 340, transform: `scale(${a})`}}>
        <Chip bg={C.yellow} size={54}>
          AI
        </Chip>
        <div style={{marginTop: 40}}>
          {pill('整理', C.white)}
          {pill('判断材料', C.white)}
        </div>
      </div>
      <svg width={200} height={190} viewBox="0 0 200 190" style={{position: 'absolute', left: CX - 100, top: 652}}>
        <defs>
          <linearGradient id="ag" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={C.yellow} />
            <stop offset="1" stopColor={C.emerald} />
          </linearGradient>
        </defs>
        <path d="M100 10 L100 140" stroke="url(#ag)" strokeWidth={26} strokeLinecap="round" strokeDasharray={130} strokeDashoffset={130 * (1 - arrow)} />
        <path d="M45 115 L100 175 L155 115" fill="none" stroke={C.emerald} strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" opacity={arrow > 0.85 ? 1 : 0} />
      </svg>
      <div style={{...box(C.emerald), top: 860, height: 340, transform: `scale(${o})`}}>
        <Chip bg={C.emerald} size={54}>
          公式ページ
        </Chip>
        <div style={{marginTop: 40, display: 'flex', alignItems: 'center'}}>
          <svg width={80} height={80} viewBox="0 0 80 80" style={{marginRight: 20}}>
            <circle cx={40} cy={40} r={36} fill={C.emerald} />
            <path d="M22 41 L35 54 L59 28" fill="none" stroke={C.navy} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{fontSize: 72, fontWeight: 900, color: C.white}}>金額の確定</div>
        </div>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1235, textAlign: 'center', transform: `scale(${f}) rotate(${-2 * f}deg)`}}>
        <Chip bg={C.yellow} size={70}>
          一番速い分担
        </Chip>
      </div>
    </Fill>
  );
};

/* ---------------- 4. CTA ---------------- */
const CTA: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.ctaStart, END + 1);
  if (vis <= 0) return null;
  const win = pop(t, B.ctaStart + 0.1, 14);
  const ban = pop(t, Q.profile - 0.6, 10);
  const lines = [0.92, 0.78, 0.86, 0.64, 0.82, 0.5];
  const arrowIn = ease(t, Q.profile, 0.4);
  const narrEnd = T.audio_duration;
  const reach = ease(t, narrEnd + 0.05, 0.45); // 字幕が消えた後、アイコン方向へ伸びる
  const bob = Math.sin(t * 7) * 10 * arrowIn;
  const ex = 105 - 10 * reach;
  const ey = 1395 + 225 * reach + bob;
  return (
    <Fill style={{opacity: vis}}>
      <div
        style={{
          position: 'absolute',
          left: SAFE.left + 40,
          width: CW - 80,
          top: 300,
          height: 660,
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
          <div style={{marginLeft: 18, fontSize: 34, fontWeight: 700, color: C.dim}}>プロンプト</div>
        </div>
        <div style={{padding: '40px 44px'}}>
          <div style={{display: 'flex', alignItems: 'center'}}>
            <div style={{fontSize: 56, fontWeight: 900, color: C.white}}>サブスク洗い出し</div>
            <div style={{flex: 1}} />
            <Chip bg={C.yellow} size={38}>
              無料
            </Chip>
          </div>
          <div style={{marginTop: 34}}>
            {lines.map((w, i) => {
              const p = ease(t, B.ctaStart + 0.35 + i * 0.22, 0.3);
              return (
                <div
                  key={i}
                  style={{
                    height: 26,
                    width: `${w * p * 100}%`,
                    borderRadius: 13,
                    background: i === 0 ? 'rgba(0,209,178,0.55)' : 'rgba(255,255,255,0.22)',
                    marginBottom: 26,
                  }}
                />
              );
            })}
          </div>
          <div style={{position: 'absolute', right: 44, bottom: 36}}>
            <Chip bg={C.emerald} size={40}>
              コピー
            </Chip>
          </div>
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          left: SAFE.left + 10,
          width: CW - 20,
          top: 1010,
          padding: '28px 20px',
          boxSizing: 'border-box',
          borderRadius: 34,
          background: C.yellow,
          textAlign: 'center',
          transform: `scale(${ban}) rotate(${-1.5 * ban}deg)`,
          boxShadow: '0 18px 50px rgba(255,230,0,0.25)',
        }}
      >
        <div style={{fontSize: 74, fontWeight: 900, color: C.navy, lineHeight: 1.25}}>
          無料プロンプトは
          <br />
          プロフィールから
        </div>
      </div>
      {/* チャンネルアイコン（左下）方向への矢印 */}
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: arrowIn}}>
        <path
          d={`M 330 1265 Q 150 ${1290 + 60 * reach} ${ex} ${ey}`}
          fill="none"
          stroke={C.yellow}
          strokeWidth={18}
          strokeLinecap="round"
          strokeDasharray="1 34"
        />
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

/* ---------------- 字幕 ---------------- */
const Subtitles: React.FC<{t: number}> = ({t}) => {
  // 次の字幕まで0.45秒未満の隙間は直前の字幕を保持してチラつきを防ぐ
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

export const Main: React.FC = () => {
  useFonts(ALL_TEXT);
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={t} />
      <Hook t={t} />
      <Breakdown t={t} />
      <Point t={t} />
      <Flow t={t} />
      <CTA t={t} />
      <Subtitles t={t} />
      <Audio src={staticFile('narration.wav')} />
      {/* フェードアウト */}
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};
