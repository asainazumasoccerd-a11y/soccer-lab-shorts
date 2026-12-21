import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, CX, SAFE, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Pulse, SHOE_LEN, SOLE_PATH, ShoeSide, Stamp, Txt, toePoint } from './parts';
import { Subtitles, Sub } from './Subtitle';
import timing from './timing/01-throwin.json';

type Timing = typeof timing;
const T = timing as Timing;
const subs = T.subs as Sub[];

// 字幕の文言から開始時刻を引く（音声と同じ時計で動かす）
const cue = (contains: string, offset = 0) => {
  const s = subs.find((x) => x.text.includes(contains));
  if (!s) throw new Error(`cue not found: ${contains}`);
  return s.start + offset;
};
const cueEnd = (contains: string, offset = 0) => subs.find((x) => x.text.includes(contains))!.end + offset;
const scene = (id: keyof Timing['scenes']) => T.scenes[id];

// シーンの出入り（0.25 秒でフェード）
const useSceneOpacity = (id: keyof Timing['scenes']) => {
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

// 横から見た地面（外｜ライン｜ピッチ）
const GroundSide: React.FC<{ y: number; lineX: number; lineW?: number; labels?: boolean; highlight?: { from: number; to: number; color: string; a: number } }> = ({ y, lineX, lineW = 120, labels = true, highlight }) => (
  <g>
    <rect x={SAFE.left} y={y} width={lineX - SAFE.left} height={26} fill={C.navy3} />
    <rect x={lineX + lineW} y={y} width={SAFE.right - lineX - lineW} height={26} fill={C.pitch2} />
    <rect x={lineX} y={y} width={lineW} height={26} fill={C.navy3} />
    <rect x={lineX} y={y - 4} width={lineW} height={18} fill={C.white} />
    <rect x={SAFE.left} y={y} width={SAFE.right - SAFE.left} height={3} fill="#5B7090" />
    {highlight && <rect x={highlight.from} y={y - 4} width={highlight.to - highlight.from} height={10} fill={highlight.color} opacity={highlight.a} />}
    {labels && (
      <g fontFamily="NotoSansJP" fontWeight={700} fontSize={32} fill={C.mute} textAnchor="middle">
        <text x={(SAFE.left + lineX) / 2} y={y + 72}>外</text>
        <text x={lineX + lineW / 2} y={y + 72}>ライン</text>
        <text x={(lineX + lineW + SAFE.right) / 2} y={y + 72}>ピッチ</text>
      </g>
    )}
  </g>
);

// ---------------- 1. フック ----------------
const Hook: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('hook');
  const lineY = 1060;
  const px = CX, py = 1150;
  const q = cue('本当に');
  const arrow = lin(t, 0.7, 1.5);
  const ring = sp(q + 0.2);
  const zoom = lin(t, scene('hook').end - 0.35, scene('hook').end + 0.2);
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Svg>
        <g opacity={sp(0, 'soft')}>
          {/* ピッチ（真上から） */}
          <rect x={SAFE.left} y={660} width={SAFE.right - SAFE.left} height={lineY - 660} fill={C.pitch} />
          {[0, 1, 2, 3].map((i) => <rect key={i} x={SAFE.left} y={660 + i * 100} width={SAFE.right - SAFE.left} height={50} fill={C.pitch2} />)}
          <rect x={SAFE.left} y={lineY} width={SAFE.right - SAFE.left} height={14} fill={C.white} />
          <rect x={SAFE.left} y={lineY + 14} width={SAFE.right - SAFE.left} height={1360 - lineY - 14} fill={C.navy2} />
          <text x={SAFE.right - 20} y={lineY - 24} textAnchor="end" fontFamily="NotoSansJP" fontWeight={700} fontSize={30} fill={C.mute}>タッチライン</text>
          {/* 味方・相手 */}
          {[[260, 820, C.emerald], [700, 760, C.emerald], [420, 900, C.coral], [610, 880, C.coral]].map(([x, y, c], i) => (
            <circle key={i} cx={x as number} cy={y as number} r={30} fill={c as string} stroke={C.navy} strokeWidth={5} opacity={0.85} />
          ))}
          {/* 投げる方向 */}
          <path d={`M ${px} ${py - 70} Q ${px + 120} ${py - 280} ${700} ${800}`} fill="none" stroke={C.yellow} strokeWidth={8}
            strokeDasharray="22 16" strokeLinecap="round" pathLength={1000} strokeDashoffset={0} opacity={0.9}
            style={{ clipPath: `inset(0 ${100 - arrow * 100}% 0 0)` }} />
          {/* スローワー */}
          <circle cx={px} cy={py} r={42} fill={C.emerald} stroke={C.white} strokeWidth={6} />
          <circle cx={px} cy={py - 58} r={20} fill={C.yellow} stroke={C.navy} strokeWidth={4} />
          {/* 足元に注目 */}
          <g opacity={ring} transform={`translate(${px} ${py + 30}) scale(${0.6 + 0.4 * ring + zoom * 6})`}>
            <circle r={78} fill="none" stroke={C.yellow} strokeWidth={8} opacity={1 - zoom} />
          </g>
        </g>
      </Svg>
      <Abs y={SAFE.top + 30}><Chip bg={C.emerald} style={{ transform: `scale(${sp(0.1)})`, transformOrigin: 'left center' }}>少年サッカー</Chip></Abs>
      <Abs y={SAFE.top + 130}>
        <div style={{ transform: `translateY(${(1 - sp(0.4, 'thud')) * 40}px)`, opacity: sp(0.4, 'thud') }}>
          <Txt size={112} stroke={10}>足が浮いたら</Txt>
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', transform: `scale(${sp(cue('スローインで', 1.2), 'thud')})`, transformOrigin: 'left center' }}>
          <Txt size={150} color={C.coral} stroke={12}>ファウル</Txt>
          <div style={{ transform: `rotate(${Math.sin(Math.max(0, t - q) * 9) * 10 * lin(t, q, q + 1.2, 1, 0)}deg) scale(${1 + 0.25 * sp(q)})` }}>
            <Txt size={150} color={C.yellow} stroke={12}>？</Txt>
          </div>
        </div>
      </Abs>
    </AbsoluteFill>
  );
};

// ---------------- 2. 条文 ----------------
const LAW_LINES = ['それぞれの足の一部が、', 'タッチライン上または', 'タッチラインの外の', 'グラウンドについている'];
const Law: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('law');
  const s0 = scene('law').start;
  const hl = lin(t, cue('それぞれの足の一部', 0.1), cue('それぞれの足の一部', 0.7));
  const onLine = sp(cue('タッチライン上か', 0.1));
  const outside = sp(cue('タッチライン上か', 0.9));
  const drop = sp(cue('ついていること', 0.1), 'thud');
  const bandY = 1240, lineH = 70;
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 30}><Chip bg={C.emerald} style={{ transform: `scale(${sp(s0 + 0.1)})`, transformOrigin: 'left center' }}>競技規則 第15条</Chip></Abs>
      <div style={{
        position: 'absolute', left: SAFE.left, top: 420, width: SAFE.right - SAFE.left, background: C.navy2,
        borderRadius: 28, borderLeft: `14px solid ${C.emerald}`, padding: '40px 44px 34px',
        transform: `translateY(${(1 - sp(s0 + 0.15, 'soft')) * 60}px)`, opacity: sp(s0 + 0.15, 'soft'), boxSizing: 'border-box',
      }}>
        <Txt size={50} color={C.mute} weight={900} style={{ marginBottom: 6 }}>「</Txt>
        {LAW_LINES.map((ln, i) => (
          <div key={i} style={{ position: 'relative' }}>
            {i === 0 && (
              <div style={{ position: 'absolute', left: -6, top: 18, height: 52, width: `${hl * 9.2 * 58 + 12}px`, background: C.yellow, opacity: 0.28, borderRadius: 8 }} />
            )}
            <Txt size={58} weight={800} style={{ lineHeight: 1.45 }}>
              {i === 0 ? <><span style={{ color: C.yellow }}>それぞれの足の一部</span>が、</> : ln}
            </Txt>
          </div>
        ))}
        <Txt size={50} color={C.mute} style={{ textAlign: 'right' }}>」</Txt>
        <Txt size={28} weight={500} color={C.mute} style={{ marginTop: 8 }}>出典：JFA サッカー競技規則 2026/27 第15条</Txt>
      </div>
      {/* 真上から見たライン周り：どこに足があればいいか */}
      <Svg>
        <g opacity={sp(cue('タッチライン上か') - 0.2, 'soft')}>
          <rect x={SAFE.left} y={bandY - 140} width={SAFE.right - SAFE.left} height={140} fill={C.pitch} />
          <rect x={SAFE.left} y={bandY} width={SAFE.right - SAFE.left} height={lineH} fill={C.white} />
          <rect x={SAFE.left} y={bandY} width={SAFE.right - SAFE.left} height={lineH} fill={C.emerald} opacity={0.55 * onLine} />
          <rect x={SAFE.left} y={bandY + lineH} width={SAFE.right - SAFE.left} height={120} fill={C.navy2} />
          <rect x={SAFE.left} y={bandY + lineH} width={SAFE.right - SAFE.left} height={120} fill={C.emerald} opacity={0.3 * outside} />
          <g fontFamily="NotoSansJP" fontWeight={800} fontSize={34} textAnchor="end">
            <text x={SAFE.right - 20} y={bandY - 55} fill={C.mute}>ピッチ</text>
            <text x={SAFE.right - 20} y={bandY + 48} fill={onLine > 0.5 ? C.navy : C.navy3}>ライン上</text>
            <text x={SAFE.right - 20} y={bandY + lineH + 90} fill={outside > 0.5 ? C.emerald : C.mute}>外</text>
          </g>
          {/* 足裏 2 つ（ライン上と外） */}
          <g opacity={Math.min(1, drop * 1.4)}>
            <g transform={`translate(250 ${bandY - 120 + (1 - drop) * -60}) scale(0.62)`}>
              <path d={SOLE_PATH} fill={C.yellow} stroke={C.navy} strokeWidth={6} />
            </g>
            <g transform={`translate(400 ${bandY + 15 + (1 - drop) * -60}) scale(0.62)`}>
              <path d={SOLE_PATH} fill={C.yellow} stroke={C.navy} strokeWidth={6} />
            </g>
          </g>
        </g>
      </Svg>
    </AbsoluteFill>
  );
};

// ---------------- 3. セーフ例 ----------------
const Safe: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('safe');
  const s0 = scene('safe').start;
  // ① かかと浮き
  const gy = 770, lx = 650;
  const sc = 0.72;
  const heel = sp(cue('かかとが浮いても', 0.35), 'soft');
  const toeOn = lin(t, cue('つま先が地面'), cue('つま先が地面', 0.2));
  const ok1 = sp(cueEnd('つま先が地面', -0.45), 'thud');
  const back = toePoint(110, gy, sc);
  // ② ライン踏み
  const p2 = sp(cue('ラインを踏んで') - 0.15, 'soft');
  const step = sp(cue('ラインを踏んで', 0.35), 'thud');
  const part = lin(t, cue('足の一部がライン上'), cue('足の一部がライン上', 0.3));
  const ok2 = sp(cueEnd('足の一部がライン上', -0.55), 'thud');
  const by = 1160, bh = 72, ss = 0.6;
  const rightFootY = by + bh - 6 - 290 * ss; // かかとがライン上・つま先はピッチ内
  const dim2 = lin(t, cue('ラインを踏んで') - 0.2, cue('ラインを踏んで') + 0.2, 1, 0.45);
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <div style={{ position: 'absolute', inset: 0, opacity: dim2 }}>
        <Abs y={SAFE.top + 20}><Chip bg={C.navy2} color={C.white} size={42} style={{ transform: `scale(${sp(s0 + 0.1)})`, transformOrigin: 'left center' }}>① かかとが浮く</Chip></Abs>
        <Svg>
          <g opacity={sp(s0 + 0.05, 'soft')}>
            <GroundSide y={gy} lineX={lx} />
            <ShoeSide x={360} y={gy} scale={sc} />
            <ShoeSide x={110} y={gy} scale={sc} heelUp={26 * heel} />
            <Pulse x={back.x} y={back.y} t={t} on={toeOn} />
            <Stamp ok x={820} y={480} r={66} p={ok1} />
          </g>
        </Svg>
      </div>
      <div style={{ position: 'absolute', inset: 0, opacity: p2 }}>
        <Abs y={900}><Chip bg={C.navy2} color={C.white} size={42} style={{ transform: `scale(${p2})`, transformOrigin: 'left center' }}>② ラインを踏む</Chip></Abs>
        <Svg>
          <defs>
            <clipPath id="band"><rect x={SAFE.left} y={by} width={SAFE.right - SAFE.left} height={bh} /></clipPath>
            <clipPath id="outside"><rect x={SAFE.left} y={by} width={SAFE.right - SAFE.left} height={400} /></clipPath>
          </defs>
          <rect x={SAFE.left} y={990} width={SAFE.right - SAFE.left} height={by - 990} fill={C.pitch} />
          <rect x={SAFE.left} y={by} width={SAFE.right - SAFE.left} height={bh} fill={C.white} />
          <rect x={SAFE.left} y={by + bh} width={SAFE.right - SAFE.left} height={1420 - by - bh} fill={C.navy2} />
          <g fontFamily="NotoSansJP" fontWeight={700} fontSize={30} fill={C.mute}>
            <text x={SAFE.left + 18} y={1040}>ピッチ</text>
            <text x={SAFE.left + 18} y={by + 47} fill={C.navy3}>ライン</text>
            <text x={SAFE.left + 18} y={by + bh + 60}>外</text>
          </g>
          {(() => {
            const dy = (1 - step) * -70;
            const feet = [
              { x: 300, y: by + bh + 8 },   // 外にある足
              { x: 470, y: rightFootY },    // かかとがライン上、つま先は内側
            ];
            return feet.map((f, i) => (
              <g key={i} transform={`translate(${f.x} ${f.y + dy}) scale(${ss})`} opacity={Math.min(1, step * 1.5)}>
                <path d={SOLE_PATH} fill="#E7EDF6" stroke={C.navy} strokeWidth={7} />
              </g>
            ));
          })()}
          {/* ライン上・外にかかっている部分を黄色で */}
          <g opacity={part}>
            <g clipPath="url(#band)"><g transform={`translate(470 ${rightFootY}) scale(${ss})`}><path d={SOLE_PATH} fill={C.yellow} stroke={C.navy} strokeWidth={7} /></g></g>
            <g clipPath="url(#outside)"><g transform={`translate(300 ${by + bh + 8}) scale(${ss})`}><path d={SOLE_PATH} fill={C.yellow} stroke={C.navy} strokeWidth={7} /></g></g>
          </g>
          <Stamp ok x={790} y={1130} r={66} p={ok2} />
        </Svg>
      </div>
    </AbsoluteFill>
  );
};

// ---------------- 4. NG例 ----------------
const Ng: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('ng');
  const s0 = scene('ng').start;
  const gy = 860, lx = 650, sc = 0.8;
  const lift = sp(cue('両足とも', 0.45), 'soft') * 80;
  const gap = lin(t, cue('両足とも', 0.8), cue('両足とも', 1.1));
  const ng = sp(cue('ファウルスロー', 0.05), 'thud');
  const opp = sp(cue('相手のスローイン') - 0.1, 'soft');
  const pass = lin(t, cue('相手のスローイン', 0.2), cue('相手のスローイン', 0.9));
  const my = 1290;
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 20}><Chip bg={C.navy2} color={C.white} size={42} style={{ transform: `scale(${sp(s0 + 0.1)})`, transformOrigin: 'left center' }}>③ 両足が浮く</Chip></Abs>
      <Svg>
        <g opacity={sp(s0 + 0.05, 'soft')}>
          <GroundSide y={gy} lineX={lx} highlight={{ from: 110, to: 360 + SHOE_LEN * sc, color: C.coral, a: gap }} />
          <ShoeSide x={110} y={gy} scale={sc} lift={lift} heelUp={8 * lift / 80} />
          <ShoeSide x={360} y={gy} scale={sc} lift={lift} />
          {/* すき間を示す点線 */}
          <g stroke={C.coral} strokeWidth={6} strokeDasharray="10 10" opacity={gap}>
            {[200, 300, 440, 560].map((x) => <line key={x} x1={x} y1={gy - 6} x2={x} y2={gy - lift + 4} />)}
          </g>
          <Stamp ok={false} x={800} y={560} r={74} p={ng} />
        </g>
        {/* 相手ボールに変わる（真上から） */}
        <g opacity={opp}>
          <rect x={SAFE.left} y={1020} width={SAFE.right - SAFE.left} height={my - 1020} fill={C.pitch} />
          <rect x={SAFE.left} y={my} width={SAFE.right - SAFE.left} height={12} fill={C.white} />
          <rect x={SAFE.left} y={my + 12} width={SAFE.right - SAFE.left} height={110} fill={C.navy2} />
          <circle cx={330} cy={my + 60} r={32} fill={C.emerald} stroke={C.white} strokeWidth={5} opacity={1 - 0.5 * pass} />
          <circle cx={650} cy={my + 60} r={32} fill={C.coral} stroke={C.white} strokeWidth={5} />
          <path d={`M 370 ${my + 20} Q 490 ${my - 70} 610 ${my + 20}`} fill="none" stroke={C.coral} strokeWidth={7} strokeDasharray="16 12" opacity={pass} />
          <circle cx={330 + 320 * pass} cy={my + 10 - Math.sin(pass * Math.PI) * 70} r={18} fill={C.yellow} stroke={C.navy} strokeWidth={4} />
        </g>
      </Svg>
      <Abs y={1060} center><Chip bg={C.coral} color={C.white} size={50} style={{ transform: `scale(${sp(cue('相手のスローイン', 0.1), 'thud')})` }}>相手のスローイン</Chip></Abs>
    </AbsoluteFill>
  );
};

// ---------------- 5. まとめ ----------------
const Summary: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = useSceneOpacity('summary');
  const a = sp(cue('見るポイント'), 'thud');
  const notQ = sp(cue('浮いたかどうか'));
  const strike = lin(t, cue('浮いたかどうか', 0.6), cue('浮いたかどうか', 0.9));
  const main = sp(cue('残っているか'), 'thud');
  const here = sp(cue('ここを見て', 0.2), 'soft');
  const subBtn = sp(cueEnd('ここを見て', 0.15), 'thud');
  const gy = 1150, sc = 0.66;
  const toe = toePoint(250, gy, sc);
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 40}>
        <div style={{ opacity: a, transform: `translateY(${(1 - a) * 30}px)` }}><Txt size={84} stroke={8}>見るのは</Txt></div>
        <div style={{ position: 'relative', height: 90, opacity: notQ * (1 - 0.6 * main), marginTop: 18 }}>
          <Txt size={60} color={C.mute} weight={800}>浮いたか？</Txt>
          <div style={{ position: 'absolute', left: -6, top: 44, height: 8, width: `${strike * 300}px`, background: C.coral, borderRadius: 4 }} />
        </div>
        <div style={{ transform: `scale(${main})`, transformOrigin: 'left center', marginTop: 4 }}>
          <Txt size={116} color={C.yellow} stroke={12}>『一部が</Txt>
          <Txt size={116} color={C.yellow} stroke={12}>残っているか』</Txt>
        </div>
      </Abs>
      <Svg>
        <g opacity={here}>
          <GroundSide y={gy} lineX={650} labels={false} />
          <ShoeSide x={250} y={gy} scale={sc} heelUp={26} />
          <Pulse x={toe.x} y={toe.y} t={t} on={here} />
        </g>
      </Svg>
      <Abs y={1250} center style={{ opacity: subBtn, transform: `scale(${0.7 + 0.3 * subBtn})` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, background: C.coral, borderRadius: 60, padding: '20px 44px' }}>
          <svg width={54} height={54} viewBox="0 0 54 54"><circle cx={27} cy={27} r={25} fill={C.white} /><path d="M 21 15 L 39 27 L 21 39 Z" fill={C.coral} /></svg>
          <Txt size={58} color={C.white}>チャンネル登録</Txt>
        </div>
        <Txt size={34} weight={700} color={C.mute} style={{ marginTop: 16 }}>サッカー指導者ラボ</Txt>
      </Abs>
    </AbsoluteFill>
  );
};

export const ThrowIn: React.FC = () => {
  ensureFont();
  const { t } = useT();
  const vis = (id: keyof Timing['scenes']) => t >= scene(id).start - 0.01 && t < scene(id).end + 0.3;
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      {vis('hook') && <Hook />}
      {vis('law') && <Law />}
      {vis('safe') && <Safe />}
      {vis('ng') && <Ng />}
      {vis('summary') && <Summary />}
      <Subtitles subs={subs} />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};
