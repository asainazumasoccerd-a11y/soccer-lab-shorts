import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, SAFE, FONT, ensureFont } from './theme';
import { lin, useSpring, useT } from './anim';
import { Chip, Stamp, Txt } from './parts';
import { Marks, Subtitles } from './Subtitle';
import { Coach, Player, Pos, Tag } from './mirrorPitch';
import { Ball, dirAt } from './sidegatePitch';
import { F_BLUE, FreeZoneCourt, FZ, ZONE_R } from './freezonePitch';
import {
  AIM, ASK, BAR, END_AT, ENTER, FREE, G1, G2, GB, GG, GOAL0, GOALS, HANDS, LOST, LPASS, LV, ONE0, OTHER, P2, P2B, PG, PT, R1, REW0, REW1,
  S1, S2, SEGS, SG, START, STEAL, T, T1, T3, TALK0, TEAM, TURN0, USE, at, clock, cue, ease, handAt, players, subs,
} from './freezoneMotion';

// 16本目「3対3、空いてる味方をどうすれば使える？」練習メニュー回（フリーゾーン3対3）
// 失敗 → 逆再生 → 配置 → 得点（2点／1点）→ 奪ったら逆へ → 勝ち負け → 声かけ → 発展 → 同じ場面で成功 → 次回予告
const MARKS: Marks = [
  [/空いてる|ゾーン|逆サイドの味方/g, C.emerald],
  [/取られる/g, C.coral],
  [/2点|1点|1人だけ|受ける前/g, C.yellow],
];
type SceneId = keyof typeof T.scenes;
const win = (t: number, a: number, b: number, f = 0.2) => Math.min(lin(t, a, a + f), lin(t, b - f, b, 1, 0));
const deg = (a: Pos, b: Pos) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
const Abs: React.FC<{ y: number; center?: boolean; children: React.ReactNode; style?: React.CSSProperties }> = ({ y, center, children, style }) => (
  <div style={{ position: 'absolute', left: SAFE.left, top: y, width: SAFE.right - SAFE.left, display: 'flex', flexDirection: 'column', alignItems: center ? 'center' : 'flex-start', ...style }}>{children}</div>
);

const Lane: React.FC<{ a: Pos; b: Pos; color: string; on: number }> = ({ a, b, color, on }) => {
  if (on <= 0.001) return null;
  const l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
  return <line x1={a.x + ux * 44} y1={a.y + uy * 44} x2={b.x - ux * 44} y2={b.y - uy * 44} stroke={color} strokeWidth={28} strokeLinecap="round" opacity={0.42 * on} />;
};
const Ring: React.FC<{ p: Pos; on: number; t: number }> = ({ p, on, t }) => on <= 0.001 ? null : (
  <circle cx={p.x} cy={p.y} r={54 + 3 * Math.sin(t * 8)} fill={C.emerald} fillOpacity={0.2} stroke={C.emerald} strokeWidth={7} strokeDasharray="14 9" opacity={on} />
);
const Pop: React.FC<{ y: number; n: number; col: string; u: number }> = ({ y, n, col, u }) => u <= 0.001 || u >= 1 ? null : (
  <text x={690} y={y - 20 * u} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={96} fill={col} stroke={C.navy} strokeWidth={16} paintOrder="stroke" opacity={u < 0.75 ? 1 : (1 - u) / 0.25}>{`+${n}`}</text>
);

const Board: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const tm = clock(t);
  const P = players(t);
  const k = handAt(tm);
  const [hs, ho, hd] = HANDS[k];
  const u = ease(lin(tm, hs, hs + hd));
  const prev = k ? HANDS[k - 1][1] : 0;
  // 体の向き：動いている方向。止まっているときは攻める側／ボールを見る
  const target = (o: number) => (o < 6 ? P[o] : GOALS[o - 6]);
  const D = P.map((q, i) => {
    if (i === 0 && t >= ASK + 0.15 && t < LV) return deg(q, P[2]);                       // 声かけ：受ける前に逆を見る
    if (i === 0 && t >= OTHER && t < GOAL0) return deg(q, P[1]);
    if (ho === i && k + 1 < HANDS.length && HANDS[k + 1][0] - tm < 0.3 && HANDS[k + 1][0] > tm && ![ONE0, LOST, STEAL, GOAL0].includes(HANDS[k + 1][0])) return deg(q, target(HANDS[k + 1][1]));
    const m = dirAt(tm, START[i], SEGS[i]);
    if (m !== null) return m;
    if (ho !== i && ho < 6) return deg(q, P[ho]);
    return TEAM[i] === 'yellow' ? -90 : 90;
  });
  const feet = (o: number): Pos => o >= 6 ? GOALS[o - 6] : { x: P[o].x + Math.cos((D[o] * Math.PI) / 180) * 46, y: P[o].y + Math.sin((D[o] * Math.PI) / 180) * 46 };
  const a = feet(prev), b = feet(ho);
  const ball = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };

  const zone = ease(lin(t, AIM, AIM + 0.7)) * lin(t, GOAL0, GOAL0 + 0.4, 1, 0);
  const open = t >= LV - 0.1 && t < GOAL0 + 0.4 ? 1 : 0;
  const rw = win(t, REW0, REW1, 0.1);
  const pre = t < REW0 ? 1 : 0;
  const free = Math.max(pre * lin(t, FREE, FREE + 0.2), win(t, ENTER + 0.3, P2B + 0.2), win(t, ASK + 0.15, LV + 0.4), win(t, USE - 0.1, GG + 0.2));
  const dim = 1 - 0.75 * win(t, at('win'), TALK0 - 0.05, 0.2);
  const steal = t >= LOST && t < REW1 ? Math.min(1, sp(LOST)) * lin(t, REW0, REW1, 1, 0) : 0;
  const bar = win(t, BAR + 0.1, BAR + 1.35, 0.12);
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0, filter: rw > 0 ? `saturate(${1 - 0.55 * rw}) hue-rotate(${-28 * rw}deg)` : undefined, transform: rw > 0 ? `translateX(${Math.sin(t * 95) * 3 * rw}px)` : undefined }}>
      <g opacity={dim}>
        <FreeZoneCourt zone={zone} open={open} label={open ? '守備もOK' : '守備なし'}
          hiTop={Math.max(win(t, G2, G2 + 0.6, 0.12), win(t, G1, G1 + 0.6, 0.12), win(t, GG, GG + 1, 0.12))} hiBottom={win(t, GB, GB + 0.6, 0.12)} />
        <Lane a={P[0]} b={P[2]} color={C.emerald} on={Math.max(pre * lin(t, FREE + 0.3, FREE + 0.5) * lin(t, LOST, LOST + 0.15, 1, 0), win(t, P2 - 0.2, P2 + 0.4), win(t, ASK + 0.4, LV + 0.3), win(t, USE, PG + 0.45))} />
        <Lane a={P[0]} b={P[2]} color={C.coral} on={win(t, LV + 0.35, OTHER + 0.35, 0.15)} />
        <Lane a={P[2]} b={P[1]} color={C.emerald} on={win(t, P2B - 0.25, P2B + 0.4)} />
        <Lane a={P[0]} b={P[1]} color={C.emerald} on={win(t, OTHER, GOAL0 + 0.05)} />
        <Lane a={P[4]} b={P[3]} color={F_BLUE} on={win(t, T1 - 0.2, T1 + 0.4)} />
        <Lane a={P[4]} b={P[5]} color={F_BLUE} on={win(t, T1 + 0.55, T3 - 0.1)} />
        <Ring p={P[2]} on={free} t={t} />
        <Ring p={P[1]} on={win(t, OTHER, GOAL0 + 0.05)} t={t} />
        {[5, 4, 3, 2, 1, 0].map((i) => <Player key={i} p={P[i]} team={TEAM[i]} dir={D[i]} r={32} />)}
        <Ball p={ball} />
        <Stamp ok={false} x={P[0].x} y={P[0].y - 20} r={46} p={steal} />
        <Stamp ok={false} x={ZONE_R + 4} y={P[5].y} r={34} p={bar} />
        <Tag p={{ x: 760, y: 1050 }} text="空いてる" on={pre * lin(t, FREE + 0.1, FREE + 0.3)} color={C.emerald} size={40} />
        <Tag p={{ x: 760, y: 1045 }} text="空いてる" on={win(t, USE - 0.1, PG + 0.4)} color={C.emerald} size={40} />
        <Tag p={{ x: 790, y: 930 }} text="1人だけ" on={win(t, ENTER + 0.4, P2)} color={C.yellow} size={36} />
        <Tag p={{ x: 495, y: 868 }} text="奪った" on={win(t, STEAL + 0.05, STEAL + 0.8)} color={F_BLUE} size={36} />
        <Tag p={{ x: 510, y: 1210 }} text="受ける前" on={win(t, TALK0 + 0.3, PT + 0.1)} color={C.yellow} size={34} />
        <Tag p={{ x: 800, y: 1035 }} text="閉じた" on={win(t, LV + 0.5, LPASS + 0.1)} color={C.coral} size={34} />
        <Tag p={{ x: 375, y: 1290 }} text="こっちが空く" on={win(t, OTHER + 0.1, GOAL0 + 0.05)} color={C.emerald} size={34} />
        <Coach p={{ x: 848, y: 1190 }} opacity={win(t, TALK0, LV - 0.1)} />
        <Pop y={735} n={2} col={C.yellow} u={lin(t, G2, G2 + 0.85)} />
        <Pop y={735} n={1} col={C.yellow} u={lin(t, G1, G1 + 0.85)} />
        <Pop y={1360} n={2} col={F_BLUE} u={lin(t, GB, GB + 0.85)} />
      </g>
      {rw > 0 && (
        <g opacity={rw}>
          <clipPath id="fz-clip"><rect x={70} y={590} width={850} height={860} rx={24} /></clipPath>
          <g clipPath="url(#fz-clip)">
            {Array.from({ length: 73 }, (_, i) => <rect key={i} x={70} y={590 + ((i * 12 + (t * 240) % 12) % 876)} width={850} height={3} fill={C.white} opacity={0.08} />)}
            <rect x={70} y={590 + ((t * 900) % 860)} width={850} height={18} fill={C.white} opacity={0.14} />
          </g>
          <rect x={70} y={590} width={850} height={860} rx={24} fill="none" stroke={C.white} strokeWidth={6} opacity={0.8} />
          <g transform="translate(364 1010)">
            <rect width={262} height={66} rx={33} fill={C.navy} stroke={C.white} strokeWidth={4} />
            <path d="M 76 17 L 52 33 L 76 49 Z M 52 17 L 28 33 L 52 49 Z" fill={C.white} />
            <text x={92} y={45} fontFamily={FONT} fontWeight={900} fontSize={34} fill={C.white}>巻き戻し</text>
          </g>
        </g>
      )}
    </svg>
  );
};

// スコア（得点の場面から勝ち負けまで）
const Score: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const on = win(t, at('two'), TALK0 - 0.05);
  if (on <= 0) return null;
  const big = ease(lin(t, at('win') + 0.05, at('win') + 0.4));
  const y = t >= G1 ? 3 : t >= G2 ? 2 : 0, b = t >= GB ? 2 : 0;
  const bump = (...g: number[]) => 1 + 0.25 * g.reduce((m, s) => Math.max(m, t >= s ? lin(t, s, s + 0.4, 1, 0) : 0), 0);
  const box = (label: string, n: number, col: string, s: number) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, background: C.navy2, borderRadius: 40, padding: '2px 28px', border: `5px solid ${col}`, transform: `scale(${s})` }}>
      <Txt size={36}>{label}</Txt><Txt size={48} color={col}>{n}</Txt>
    </div>
  );
  return (
    <Abs y={508 + 330 * big} center style={{ opacity: on }}>
      <div style={{ display: 'flex', gap: 28, transform: `scale(${1 + 0.6 * big})` }}>{box('黄', y, C.yellow, bump(G2, G1))}{box('青', b, F_BLUE, bump(GB))}</div>
      {big > 0.01 && (
        <div style={{ marginTop: 90, opacity: big, transform: `scale(${sp(at('win') + 0.25, 'soft')})`, background: C.navy2, border: `4px solid ${C.navy3}`, borderRadius: 28, padding: '24px 38px' }}>
          <Txt size={48} style={{ lineHeight: 1.6 }}>・ゾーンの中は<Y>3秒まで</Y></Txt>
          <Txt size={48} style={{ lineHeight: 1.6 }}>・外に出たら<Y>相手ボール</Y></Txt>
        </div>
      )}
    </Abs>
  );
};

const Y: React.FC<{ c?: string; children: React.ReactNode }> = ({ c = C.yellow, children }) => <span style={{ color: c }}>{children}</span>;
const Line: React.FC<{ at: number; y: number; out?: number; children: React.ReactNode }> = ({ at: s, y, out, children }) => {
  const { t } = useT();
  const sp = useSpring();
  const q = Math.min(1, sp(s, 'thud'));
  const o = out !== undefined ? lin(t, out - 0.12, out, 1, 0) : 1;
  if (t < s - 0.03 || o <= 0) return null;
  return <Abs y={y} style={{ opacity: q * o, transform: `translateY(${(1 - q) * 24}px)` }}>{children}</Abs>;
};
const Scene: React.FC<{ id: SceneId; chip: string; bg?: string; children?: React.ReactNode }> = ({ id, chip, bg = C.emerald, children }) => {
  const { t } = useT();
  const s = T.scenes[id];
  if (t < s.start || t > s.end) return null;
  return (
    <AbsoluteFill style={{ opacity: win(t, s.start, s.end, 0.12) }}>
      <Abs y={SAFE.top + 4}><Chip bg={bg} size={46}>{chip}</Chip></Abs>
      {children}
    </AbsoluteFill>
  );
};
const H1 = SAFE.top + 90;

const Fail: React.FC = () => {
  const { t } = useT();
  const op = lin(t, REW1 - 0.2, REW1 - 0.05, 1, 0);
  if (op <= 0) return null;
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Abs y={SAFE.top + 4}><Chip bg={C.coral} color={C.white} size={46}>試合でよくある失敗</Chip></Abs>
      <Abs y={H1}><Txt size={92} stroke={10}>空いてる味方、</Txt><Txt size={104} color={C.yellow} stroke={11}>なぜ使えない？</Txt></Abs>
    </AbsoluteFill>
  );
};
const EndCard: React.FC = () => {
  const { t } = useT();
  const sp = useSpring();
  const op = lin(t, END_AT, END_AT + 0.12);
  if (op <= 0) return null;
  return (
    <AbsoluteFill style={{ background: C.navy, opacity: op }}>
      <Abs y={560} center><div style={{ transform: `scale(${sp(END_AT, 'thud')})` }}><Chip bg={C.emerald} size={64}>練習メニュー #16</Chip></div></Abs>
      <Abs y={800} center>
        <Txt size={56} color={C.mute} weight={800}>次の判定</Txt>
        <div style={{ height: 24 }} />
        <Txt size={88} color={C.yellow} stroke={10} style={{ textAlign: 'center' }}>{'フリーキック、\n直接と間接は\nどう見分ける？'}</Txt>
      </Abs>
      <Abs y={1290} center><Txt size={38} weight={700}>サッカー指導者ラボ</Txt></Abs>
    </AbsoluteFill>
  );
};

export const FreeZone: React.FC = () => {
  ensureFont();
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <Board />
      <Score />
      <Fail />
      <Scene id="aim" chip="直し方はこの練習">
        <Line at={AIM - 0.55} y={H1}><Txt size={104} stroke={11}><Y c={C.emerald}>フリーゾーン</Y></Txt><Txt size={104} color={C.yellow} stroke={11}>3対3</Txt></Line>
      </Scene>
      <Scene id="setup" chip="① 配置">
        <Line at={at('setup') + 0.1} y={H1} out={ENTER - 0.35}><Txt size={92} stroke={10}>左右に<Y c={C.emerald}>ゾーン</Y></Txt></Line>
        <Line at={ENTER - 0.3} y={H1}><Txt size={92} stroke={10}>中は<Y>攻撃1人</Y>だけ</Txt></Line>
        <Line at={at('setup') + 0.3} y={H1 + 122}><Txt size={42} stroke={7}>目安：縦20m×横15m／ゾーンの幅3m</Txt></Line>
      </Scene>
      <Scene id="two" chip="② 得点"><Line at={P2 - 0.1} y={H1}><Txt size={92} stroke={10}>ゾーン経由<Y> 2点</Y></Txt></Line></Scene>
      <Scene id="one" chip="② 得点"><Line at={ONE0 + 0.05} y={H1}><Txt size={92} stroke={10}>そのまま<Y> 1点</Y></Txt></Line></Scene>
      <Scene id="turn" chip="③ 奪ったら"><Line at={TURN0 + 0.05} y={H1}><Txt size={92} stroke={10}>すぐ<Y c={F_BLUE}>攻守交代</Y></Txt></Line></Scene>
      <Scene id="win" chip="勝ち負け" bg={C.yellow}><Line at={at('win') + 0.1} y={H1}><Txt size={92} stroke={10}><Y>2分</Y>で点の多い</Txt><Txt size={92} stroke={10}>チームが<Y>勝ち</Y></Txt></Line></Scene>
      <Scene id="talk" chip="④ 声かけ">
        <Line at={TALK0 + 0.1} y={H1} out={ASK - 0.05}><Txt size={92} stroke={10}><Y>受ける前</Y>に聞く</Txt></Line>
        <Line at={ASK} y={H1}><Txt size={92} stroke={10}>「次、どこが</Txt><Txt size={92} color={C.yellow} stroke={10}>空いてる？」</Txt></Line>
      </Scene>
      <Scene id="level" chip="⑤ 発展">
        <Line at={at('level') + 0.1} y={H1} out={OTHER - 0.05}><Txt size={92} stroke={10}>守備もゾーン<Y>OK</Y></Txt></Line>
        <Line at={OTHER} y={H1}><Txt size={92} stroke={10}>閉じたら<Y>別の味方</Y></Txt></Line>
      </Scene>
      <Scene id="goal" chip="試合で目指す形">
        <Line at={GOAL0 + 0.1} y={H1}><Txt size={92} stroke={10}>寄せられたら、</Txt><Txt size={104} color={C.yellow} stroke={11}>逆サイドへ</Txt></Line>
      </Scene>
      <Subtitles subs={subs} marks={MARKS} />
      <EndCard />
      <Audio src={staticFile(T.audio)} />
    </AbsoluteFill>
  );
};
