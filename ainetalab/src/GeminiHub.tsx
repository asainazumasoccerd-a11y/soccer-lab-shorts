// 3本目「ChatGPTを解約してGeminiに動画制作のハブを任せてみた」
// デザイン・字幕・部品は1・2本目（parts.tsx / theme.ts）と共通。タイムラインは timeline3.json。
// 各サービスはロゴ画像を使わず文字表記のみ。
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timeline from './timeline3.json';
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

// 尺は音声実尺から決める: ナレーション終了後にCTAを約4.5秒残す（上限46秒）
export const GEMINI_FRAMES = Math.min(46 * FPS, Math.ceil((T.audio_duration + 4.5) * FPS));
const END = GEMINI_FRAMES / FPS;

// シーン境界（すべて音声タイムラインから算出）
const B = {
  hookEnd: S.s2.start,
  rsStart: S.s2.start - 0.25,
  aEnd: S.s3.start + 0.05, // 理由A（Geminiハブ）→ 理由B（料金カード）
  bStart: S.s3.start - 0.2,
  rsEnd: S.s4.start + 0.05,
  dvStart: S.s4.start - 0.2,
  dvEnd: Q.jikken + 0.05,
  ctaStart: Q.jikken - 0.2,
};

const ALL_TEXT =
  T.subs.map((s) => s.text).join('') +
  'ChatGPT解約したGeminiに切替ハブ調査集約サムネ生成動画素材1か所で頼めるGoogle AI Pro月2,900円ストレージ5TBYouTube Premium Lite付き※2026年12月時点の契約内容ただし全部は任せない＝ハブ（調査・素材）レビュー制作Claude Code自分の調査を自分でレビューさせない実験継続中結果はこのチャンネルで報告チャンネル登録✓✕→0123456789';

/* ---------------- 共通: 役割分担の3ブロック ---------------- */
const ROLES = [
  {name: 'Gemini', role: 'ハブ', sub: '調査・素材', color: C.emerald},
  {name: 'Claude', role: 'レビュー', sub: '', color: C.yellow},
  {name: 'Claude Code', role: '制作', sub: '', color: C.coral},
];
const BLOCK_W = 660;
const BLOCK_H = 196;
const BLOCK_GAP = 74;

export const RoleBlock: React.FC<{
  i: number;
  x: number;
  y: number;
  scale?: number;
  opacity?: number;
  glow?: number;
}> = ({i, x, y, scale = 1, opacity = 1, glow = 0}) => {
  const r = ROLES[i];
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: BLOCK_W,
        height: BLOCK_H,
        borderRadius: 34,
        background: 'rgba(28,37,65,0.95)',
        border: `6px solid ${r.color}`,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        padding: '0 34px',
        gap: 26,
        transform: `scale(${scale})`,
        opacity,
        boxShadow: glow > 0 ? `0 0 ${50 * glow}px ${r.color}88` : '0 18px 50px rgba(0,0,0,0.35)',
      }}
    >
      <div style={{flex: 1, minWidth: 0}}>
        <div style={{fontSize: i === 2 ? 58 : 72, fontWeight: 900, color: C.white, whiteSpace: 'nowrap', letterSpacing: '-0.01em', lineHeight: 1.1}}>{r.name}</div>
        {r.sub && <div style={{fontSize: 38, fontWeight: 700, color: C.dim, marginTop: 6, whiteSpace: 'nowrap'}}>{r.sub}</div>}
      </div>
      <Chip bg={r.color} color={i === 2 ? C.white : C.navy} size={56}>
        {r.role}
      </Chip>
    </div>
  );
};

/** 下向き矢印（ブロック間の流れ） */
const DownArrow: React.FC<{x: number; y: number; p: number; color?: string}> = ({x, y, p, color = 'rgba(255,255,255,0.55)'}) => (
  <svg width={60} height={BLOCK_GAP} viewBox={`0 0 60 ${BLOCK_GAP}`} style={{position: 'absolute', left: x - 30, top: y, opacity: p}}>
    <path d={`M30 8 L30 ${8 + (BLOCK_GAP - 30) * p}`} stroke={color} strokeWidth={10} strokeLinecap="round" />
    <path d={`M14 ${BLOCK_GAP - 26} L30 ${BLOCK_GAP - 8} L46 ${BLOCK_GAP - 26}`} fill="none" stroke={color} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* ---------------- 1. フック ---------------- */
const Hook: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, -1, B.hookEnd);
  if (vis <= 0) return null;
  const p1 = pop(t, 0.1);
  const p2 = pop(t, Q.kaiyaku + 0.15, 9);
  const strike = ease(t, Q.kaiyaku + 0.05, 0.3);
  const shake = t > Q.kaiyaku + 0.15 && t < Q.kaiyaku + 0.6 ? Math.sin((t - Q.kaiyaku) * 60) * 10 * (1 - (t - Q.kaiyaku - 0.15) / 0.45) : 0;
  const badge = pop(t, Q.gem - 0.1, 12);
  return (
    <Fill style={{opacity: vis}}>
      {/* 背景に役割分担図のシルエット */}
      <div style={{opacity: 0.16}}>
        {[0, 1, 2].map((i) => (
          <RoleBlock key={i} i={i} x={SAFE.left + 80 + (i - 1) * 30} y={420 + i * (BLOCK_H + BLOCK_GAP)} />
        ))}
      </div>
      <Fill style={{background: 'radial-gradient(ellipse 62% 28% at 44% 42%, rgba(11,19,43,0.93), rgba(11,19,43,0) 100%)'}} />
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 520, textAlign: 'center'}}>
        <div style={{position: 'relative', display: 'inline-block', transform: `scale(${p1})`}}>
          <Stroked size={170} color={C.white} stroke="#000" sw={20}>
            ChatGPT
          </Stroked>
          {/* 解約の取り消し線 */}
          <div
            style={{
              position: 'absolute',
              left: -20,
              top: '52%',
              height: 18,
              width: `calc(${strike * 100}% + 40px)`,
              maxWidth: 'calc(100% + 40px)',
              background: C.coral,
              borderRadius: 9,
              transform: 'rotate(-4deg)',
              boxShadow: '0 0 0 6px #000',
              opacity: strike > 0 ? 1 : 0,
            }}
          />
        </div>
        <div style={{height: 24}} />
        <div style={{display: 'inline-block', transform: `translateX(${shake}px) scale(${p2}) rotate(${-4 * p2}deg)`}}>
          <Stroked size={200} color={C.yellow} stroke="#000" sw={24}>
            解約した
          </Stroked>
        </div>
      </div>
      {/* 「Geminiに切り替えました」で切替バッジ */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1130, textAlign: 'center', transform: `scale(${badge})`}}>
        <Chip bg={C.emerald} size={68} style={{boxShadow: '0 12px 40px rgba(0,0,0,0.45)'}}>
          Geminiに切替 →
        </Chip>
      </div>
    </Fill>
  );
};

/* ---------------- 2A. Geminiがハブ（調査集約・サムネ生成・動画素材） ---------------- */
const SPOKES = [
  {label: '調査集約', at: () => Q.chosa, ang: -145},
  {label: 'サムネ生成', at: () => Q.thumb, ang: -35},
  {label: '動画素材', at: () => Q.sozai, ang: 90},
];
const ReasonA: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.rsStart, B.aEnd);
  if (vis <= 0) return null;
  const win = pop(t, B.rsStart + 0.1, 14);
  const hub = pop(t, B.rsStart + 0.35, 11);
  const one = pop(t, Q.ikkasho, 10);
  const ring = ease(t, Q.ikkasho, 0.5);
  const wx = SAFE.left + 20;
  const ww = CW - 40;
  const wy = 300;
  const wh = 820;
  const hx = ww / 2;
  const hy = 440;
  const R = 270;
  return (
    <Fill style={{opacity: vis}}>
      {/* Gemini の画面イメージ（ロゴなし・文字のみ） */}
      <div
        style={{
          position: 'absolute',
          left: wx,
          width: ww,
          top: wy,
          height: wh,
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
          <div style={{marginLeft: 18, fontSize: 36, fontWeight: 900, color: C.white}}>Gemini</div>
          <div style={{flex: 1}} />
          <div style={{width: 150, height: 20, borderRadius: 10, background: 'rgba(255,255,255,0.18)'}} />
        </div>
        {/* スポーク */}
        <svg width={ww} height={wh} style={{position: 'absolute', left: 0, top: 0}}>
          {SPOKES.map((s, i) => {
            const p = ease(t, s.at() - 0.1, 0.35);
            const a = (s.ang * Math.PI) / 180;
            const ex = hx + Math.cos(a) * R * p;
            const ey = hy + Math.sin(a) * R * p;
            return <line key={i} x1={hx} y1={hy} x2={ex} y2={ey} stroke={C.emerald} strokeWidth={10} strokeLinecap="round" opacity={0.7} />;
          })}
          <circle cx={hx} cy={hy} r={150 + 30 * ring} fill="none" stroke={C.yellow} strokeWidth={8} opacity={ring * (1 - 0.6 * ring)} />
        </svg>
        {/* ハブ */}
        <div
          style={{
            position: 'absolute',
            left: hx - 130,
            top: hy - 130,
            width: 260,
            height: 260,
            borderRadius: 130,
            background: C.emerald,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            transform: `scale(${hub})`,
            boxShadow: '0 0 60px rgba(0,209,178,0.45)',
          }}
        >
          <div style={{fontSize: 60, fontWeight: 900, color: C.navy, lineHeight: 1.1}}>Gemini</div>
          <div style={{fontSize: 40, fontWeight: 900, color: C.navy, opacity: 0.8}}>ハブ</div>
        </div>
        {/* 依頼先ノード */}
        {SPOKES.map((s, i) => {
          const p = pop(t, s.at(), 12);
          const a = (s.ang * Math.PI) / 180;
          const nx = hx + Math.cos(a) * R;
          const ny = hy + Math.sin(a) * R;
          return (
            <div key={i} style={{position: 'absolute', left: nx - 170, width: 340, top: ny - 42, textAlign: 'center', transform: `scale(${p})`}}>
              <Chip bg={C.navy3} color={C.white} size={50} style={{border: `4px solid ${C.emerald}`}}>
                {s.label}
              </Chip>
            </div>
          );
        })}
      </div>
      {/* 1か所で頼める */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1160, textAlign: 'center', transform: `scale(${one}) rotate(${-3 * one}deg)`}}>
        <Stroked size={96} color={C.yellow} stroke="#000" sw={16} style={{display: 'inline-block'}}>
          1か所で頼める
        </Stroked>
      </div>
    </Fill>
  );
};

/* ---------------- 2B. 料金カード ---------------- */
const ReasonB: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.bStart, B.rsEnd);
  if (vis <= 0) return null;
  const card = pop(t, B.bStart + 0.1, 14);
  const price = pop(t, Q.price + 0.1, 10);
  const rows = [
    {label: 'ストレージ', value: '5TB', at: Q.tb},
    {label: '', value: 'YouTube Premium Lite', at: Q.yt},
  ];
  return (
    <Fill style={{opacity: vis}}>
      <div
        style={{
          position: 'absolute',
          left: SAFE.left + 20,
          width: CW - 40,
          top: 320,
          borderRadius: 40,
          background: 'rgba(28,37,65,0.96)',
          border: `5px solid ${C.emerald}`,
          boxSizing: 'border-box',
          overflow: 'hidden',
          transform: `scale(${card})`,
          boxShadow: '0 30px 80px rgba(0,0,0,0.45)',
        }}
      >
        <div style={{background: C.emerald, padding: '30px 40px', textAlign: 'center'}}>
          <div style={{fontSize: 70, fontWeight: 900, color: C.navy, whiteSpace: 'nowrap'}}>Google AI Pro</div>
        </div>
        <div style={{textAlign: 'center', padding: '40px 0 24px', transform: `scale(${price})`}}>
          <span style={{fontSize: 70, fontWeight: 900, color: C.white, marginRight: 10}}>月</span>
          <Stroked size={150} color={C.yellow} stroke="#000" sw={14} style={{display: 'inline-block'}}>
            2,900円
          </Stroked>
        </div>
        <div style={{padding: '0 44px 40px'}}>
          {rows.map((r, i) => {
            const p = ease(t, r.at - 0.05, 0.3);
            return (
              <div
                key={i}
                style={{
                  height: 140,
                  display: 'flex',
                  alignItems: 'center',
                  borderTop: '2px solid rgba(255,255,255,0.12)',
                  opacity: 0.15 + 0.85 * p,
                }}
              >
                <svg width={64} height={64} viewBox="0 0 64 64" style={{marginRight: 24, flexShrink: 0}}>
                  <circle cx={32} cy={32} r={30} fill={p > 0.5 ? C.emerald : 'rgba(255,255,255,0.15)'} />
                  <path
                    d="M18 33 L28 43 L47 22"
                    fill="none"
                    stroke={C.navy}
                    strokeWidth={8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={50}
                    strokeDashoffset={50 * (1 - p)}
                  />
                </svg>
                {r.label && <div style={{fontSize: 48, fontWeight: 900, color: C.dim, marginRight: 22, whiteSpace: 'nowrap'}}>{r.label}</div>}
                <div style={{fontSize: r.label ? 76 : 54, fontWeight: 900, color: C.white, whiteSpace: 'nowrap', transform: `translateX(${(1 - p) * -30}px)`}}>
                  {r.value}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1180, textAlign: 'center', fontSize: 32, fontWeight: 700, color: C.dim, opacity: card}}>
        ※2026年12月時点の契約内容
      </div>
    </Fill>
  );
};

/* ---------------- 3. 役割分担図 ---------------- */
const Division: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.dvStart, B.dvEnd);
  if (vis <= 0) return null;
  const head = pop(t, B.dvStart + 0.1, 12);
  const bx = SAFE.left + 20;
  const y0 = 440;
  const ys = [0, 1, 2].map((i) => y0 + i * (BLOCK_H + BLOCK_GAP));
  const appear = [pop(t, Q.zenbu + 0.3, 13), pop(t, Q.review, 13), pop(t, Q.code, 13)];
  const arrows = [ease(t, Q.review + 0.1, 0.35), ease(t, Q.code + 0.1, 0.35)];
  // 自己レビューのループ（S6）
  const loop = ease(t, S.s6.start, 0.5);
  const cross = pop(t, Q.self + 0.25, 10);
  // 「自分の調査を自分でレビューさせない」強調（穴探しが甘くなる〜s6末尾）
  const emph = Math.min(pop(t, Q.ana - 0.15, 11), 1 - ease(t, S.s7.start - 0.25, 0.3));
  const dim = 1 - 0.55 * clamp01(emph);
  // 「この分担で」で3ブロックを光らせる
  const glow = ease(t, S.s7.start, 0.4);
  const lx = bx + BLOCK_W; // ループの左端
  const ly = ys[0] + BLOCK_H / 2;
  return (
    <Fill style={{opacity: vis}}>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 280, textAlign: 'center', transform: `scale(${head})`, opacity: dim}}>
        <Stroked size={92} color={C.yellow} stroke="#000" sw={14} style={{display: 'inline-block'}}>
          ただし全部は任せない
        </Stroked>
      </div>
      <div style={{opacity: dim}}>
        {[0, 1, 2].map((i) => (
          <RoleBlock key={i} i={i} x={bx} y={ys[i]} scale={appear[i]} glow={glow} />
        ))}
        <DownArrow x={bx + BLOCK_W / 2} y={ys[0] + BLOCK_H} p={arrows[0]} />
        <DownArrow x={bx + BLOCK_W / 2} y={ys[1] + BLOCK_H} p={arrows[1]} />
        {/* Gemini → Gemini の自己レビュー（✕） */}
        <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: loop}}>
          <path
            d={`M ${lx + 4} ${ly - 60} C ${lx + 140} ${ly - 120}, ${lx + 140} ${ly + 120}, ${lx + 4} ${ly + 60}`}
            fill="none"
            stroke={C.emerald}
            strokeWidth={10}
            strokeLinecap="round"
            strokeDasharray={360}
            strokeDashoffset={360 * (1 - loop)}
          />
          <path d={`M ${lx + 34} ${ly + 40} L ${lx + 4} ${ly + 60} L ${lx + 34} ${ly + 84}`} fill="none" stroke={C.emerald} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" opacity={loop} />
          <g transform={`translate(${lx + 100} ${ly}) scale(${cross})`}>
            <circle r={46} fill={C.coral} stroke="#000" strokeWidth={6} />
            <path d="M -20 -20 L 20 20 M 20 -20 L -20 20" stroke={C.white} strokeWidth={12} strokeLinecap="round" />
          </g>
        </svg>
      </div>
      {/* 強調バナー */}
      {emph > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: SAFE.left + 10,
            width: CW - 20,
            top: 620,
            padding: '40px 20px 46px',
            boxSizing: 'border-box',
            borderRadius: 36,
            background: C.yellow,
            textAlign: 'center',
            transform: `scale(${emph}) rotate(${-2 * emph}deg)`,
            boxShadow: '0 24px 70px rgba(0,0,0,0.5)',
            border: '6px solid #000',
          }}
        >
          <div style={{fontSize: 66, fontWeight: 900, color: C.navy, lineHeight: 1.3}}>
            自分の調査を
            <br />
            自分でレビュー
          </div>
          <div style={{marginTop: 10}}>
            <Stroked size={120} color={C.coral} stroke="#000" sw={16} style={{display: 'inline-block'}}>
              させない
            </Stroked>
          </div>
        </div>
      )}
    </Fill>
  );
};

/* ---------------- 4. CTA ---------------- */
const CTA: React.FC<{t: number}> = ({t}) => {
  const vis = sceneVis(t, B.ctaStart, END + 1);
  if (vis <= 0) return null;
  const head = pop(t, B.ctaStart + 0.1, 11);
  const flask = pop(t, B.ctaStart + 0.25, 13);
  const report = pop(t, Q.channel - 0.1, 12);
  const btn = pop(t, Q.channel + 0.35, 9);
  const arrowIn = ease(t, Q.channel + 0.6, 0.4);
  const reach = ease(t, T.audio_duration + 0.05, 0.45); // 字幕が消えた後、アイコン方向へ伸びる
  const bob = Math.sin(t * 7) * 10 * arrowIn;
  const ex = 105 - 10 * reach;
  const ey = 1395 + 225 * reach + bob;
  const pulse = 1 + 0.04 * Math.sin(t * 6) * clamp01(t - Q.channel - 0.8);
  // フラスコの泡
  const bubbles = [0, 1, 2, 3, 4].map((i) => {
    const ph = ((t * 0.7 + i * 0.21) % 1 + 1) % 1;
    return {x: 128 + ((i * 37) % 60) - 30, y: 300 - ph * 150, r: 8 + (i % 3) * 4, o: 1 - ph};
  });
  return (
    <Fill style={{opacity: vis}}>
      {/* フラスコ */}
      <svg width={260} height={330} viewBox="0 0 260 330" style={{position: 'absolute', left: CX - 130, top: 290, transform: `scale(${flask})`}}>
        <path d="M100 20 L160 20 L160 120 L235 290 Q245 315 215 315 L45 315 Q15 315 25 290 L100 120 Z" fill="rgba(255,255,255,0.08)" stroke={C.white} strokeWidth={10} strokeLinejoin="round" />
        <path d="M66 210 L194 210 L228 292 Q234 306 216 306 L44 306 Q26 306 32 292 Z" fill={C.emerald} opacity={0.9} />
        {bubbles.map((b, i) => (
          <circle key={i} cx={b.x} cy={b.y} r={b.r} fill={C.white} opacity={0.7 * b.o} />
        ))}
        <rect x={86} y={8} width={88} height={22} rx={11} fill={C.white} />
      </svg>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 650, textAlign: 'center', transform: `scale(${head}) rotate(${-3 * head}deg)`}}>
        <Stroked size={150} color={C.yellow} stroke="#000" sw={20} style={{display: 'inline-block'}}>
          実験継続中
        </Stroked>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 870, textAlign: 'center', transform: `scale(${report})`}}>
        <div style={{fontSize: 58, fontWeight: 900, color: C.white, lineHeight: 1.3}}>
          結果はこのチャンネルで報告
        </div>
      </div>
      {/* チャンネル登録ボタン（文字のみ） */}
      <div style={{position: 'absolute', left: SAFE.left, width: CW, top: 1010, textAlign: 'center', transform: `scale(${btn * pulse})`}}>
        <div
          style={{
            display: 'inline-block',
            background: C.coral,
            color: C.white,
            fontSize: 80,
            fontWeight: 900,
            padding: '26px 70px',
            borderRadius: 60,
            boxShadow: '0 18px 50px rgba(255,90,95,0.4)',
            border: '6px solid #000',
          }}
        >
          チャンネル登録
        </div>
      </div>
      {/* チャンネルアイコン（左下）方向への矢印 */}
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: arrowIn}}>
        <path d={`M 300 1215 Q 150 ${1270 + 60 * reach} ${ex} ${ey}`} fill="none" stroke={C.yellow} strokeWidth={18} strokeLinecap="round" strokeDasharray="1 34" />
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

/* ---------------- 字幕（1・2本目と同じ） ---------------- */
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

export const GeminiHub: React.FC = () => {
  useFonts(ALL_TEXT);
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={t} />
      <Hook t={t} />
      <ReasonA t={t} />
      <ReasonB t={t} />
      <Division t={t} />
      <CTA t={t} />
      <Subtitles t={t} />
      <Audio src={staticFile('narration3.wav')} />
      <Fill style={{background: C.navy, opacity: interpolate(t, [END - 0.35, END], [0, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
    </AbsoluteFill>
  );
};

/* ---------------- サムネイル ---------------- */
export const GeminiHubThumb: React.FC = () => {
  useFonts('ChatGPT解約したGeminiに切替ハブ調査・素材レビュー制作Claude Code');
  const ys = [0, 1, 2].map((i) => 470 + i * (BLOCK_H + BLOCK_GAP));
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      {/* 役割分担の図解風（背景） */}
      <div style={{opacity: 0.5}}>
        {[0, 1, 2].map((i) => (
          <RoleBlock key={i} i={i} x={200} y={ys[i]} />
        ))}
        <DownArrow x={200 + BLOCK_W / 2} y={ys[0] + BLOCK_H} p={1} />
        <DownArrow x={200 + BLOCK_W / 2} y={ys[1] + BLOCK_H} p={1} />
      </div>
      <Fill style={{background: 'radial-gradient(ellipse 80% 32% at 50% 52%, rgba(11,19,43,0.92), rgba(11,19,43,0.2) 100%)'}} />
      <div style={{position: 'absolute', top: 300, width: '100%', textAlign: 'center'}}>
        <Chip bg={C.emerald} size={76} style={{boxShadow: '0 12px 40px rgba(0,0,0,0.45)'}}>
          Geminiに切替
        </Chip>
      </div>
      <div style={{position: 'absolute', top: 690, width: '100%', textAlign: 'center'}}>
        <Stroked size={200} color={C.white} stroke="#000" sw={28} style={{display: 'inline-block'}}>
          ChatGPT
        </Stroked>
      </div>
      <div style={{position: 'absolute', top: 960, width: '100%', textAlign: 'center'}}>
        <Stroked size={225} color={C.yellow} stroke="#000" sw={32} style={{display: 'inline-block', transform: 'rotate(-4deg)'}}>
          解約した
        </Stroked>
      </div>
    </AbsoluteFill>
  );
};
