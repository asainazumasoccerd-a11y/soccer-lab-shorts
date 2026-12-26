import type { Pos } from './mirrorPitch';
import { posAt, type Seg } from './sidegatePitch';
import { BOTTOM, TOP } from './freezonePitch';
import type { Sub } from './Subtitle';
import timing from './timing/16-freezone.json';

// 16本目の選手・ボールの動き。描画（FreeZone.tsx）と検査（scripts/check-freezone.mjs）で同じものを使う
export const T = timing;
export const subs = T.subs as Sub[];
export const cue = (contains: string, offset = 0) => {
  const s = subs.find((x) => x.text.includes(contains));
  if (!s) throw new Error(`cue not found: ${contains}`);
  return s.start + offset;
};
export const at = (id: keyof typeof T.scenes) => T.scenes[id].start;
const p = (x: number, y: number): Pos => ({ x, y });

// 黄 0,1,2／青 3,4,5
export const TEAM = ['yellow', 'yellow', 'yellow', 'blue', 'blue', 'blue'] as const;
export const START: Pos[] = [p(495, 1180), p(470, 1290), p(690, 1010), p(480, 940), p(360, 900), p(600, 880)];
const seg: Seg[][] = START.map(() => []);
type Move = [number, number, number, Pos, Pos?]; // 選手, 開始, 秒数, 行き先, 制御点
const move = (...ms: Move[]) => ms.forEach(([i, s, d, to, c]) => seg[i].push(c ? [s, d, to, c] : [s, d, to]));
const reset = (s: number, ps: Pos[], d = 0.4, via: Record<number, Pos> = {}) => ps.forEach((q, i) => move([i, s, d, q, via[i]]));

// 突っ込む動き（失敗と最後の「目指す形」で同じ）
const rush = (s: number) => move(
  [0, s, 1.5, p(455, 1075)], [1, s, 1.5, p(480, 1240)], [2, s, 1.5, p(715, 960)],
  [3, s + 0.1, 1.5, p(455, 980)], [4, s + 0.1, 1.5, p(372, 1040)], [5, s + 0.1, 1.5, p(524, 966)],
);

// 失敗 → 逆再生
export const RUSH0 = cue('ボールを持った子', -0.35);
export const FREE = cue('逆サイドの味方は', 0);
export const LOST = cue('使えずに取られる', 0.1);
export const REW0 = T.sfx[0].start, REW1 = T.sfx[0].end;
rush(RUSH0);
move([4, LOST + 0.12, 0.8, p(330, 1210)]);
START.forEach((q, i) => move([i, REW1, 0.001, q]));

// 練習の配置
const HOME = [p(495, 1180), p(400, 1250), p(590, 1090), p(480, 980), p(370, 900), p(590, 900)];
export const AIM = cue('フリーゾーン3対3');
reset(AIM - 0.4, HOME, 0.6);
export const BAR = cue('守備が入れない');
move([5, BAR - 0.35, 0.5, p(627, 960)], [5, BAR + 1.0, 0.5, HOME[5]]);
export const ENTER = cue('攻める側の1人だけ', -0.1);
move([2, ENTER, 0.7, p(723, 1010)]);

// ゾーンを使って2点
export const P2 = cue('ゾーンの味方を使って', 0.15);
move([1, P2, 1.0, p(400, 800), p(310, 1000)], [2, P2 + 0.3, 0.6, p(723, 960)],
  [3, P2 + 0.1, 0.8, p(540, 1060)], [4, P2 + 0.2, 0.8, p(480, 925)], [5, P2 + 0.1, 0.8, p(612, 985)]);
export const P2B = P2 + 0.95, S2 = cue('決めたら2点', 0.5), G2 = S2 + 0.3;

// 使わずに1点
export const ONE0 = at('one');
reset(ONE0, [HOME[0], HOME[1], p(723, 1010), p(480, 980), HOME[4], p(590, 900)], 0.27, { 1: p(270, 1030) });
export const R1 = cue('使わずに決めたら', 0.05);
move([3, R1, 0.6, p(395, 1010)], [5, R1, 0.6, p(627, 980)], [0, R1 + 0.1, 0.8, p(505, 850)]);
export const S1 = R1 + 0.95, G1 = S1 + 0.3;

// 奪ったら逆へ
export const TURN0 = at('turn') + 0.02;
reset(TURN0 - 0.05, [p(495, 1030), p(405, 1095), p(560, 1190), p(495, 940), p(350, 960), p(600, 940)], 0.35, { 3: p(430, 850), 4: p(345, 900) });
export const STEAL = cue('奪ったら', 0.1);
move([4, STEAL + 0.05, 0.75, p(267, 1080)], [2, STEAL + 0.5, 0.7, p(488, 1130)], [5, STEAL + 0.55, 1.1, p(585, 1270), p(640, 1120)]);
export const T1 = STEAL + 0.8, T2 = cue('条件は同じ', -0.3), T3 = T2 + 0.55, GB = T3 + 0.3;

// 声かけ
export const TALK0 = at('talk');
move([4, at('win') + 0.3, 0.6, p(385, 960)], [5, at('win') + 0.5, 0.7, p(590, 880), p(690, 1080)]); // 暗くした間に戻る
reset(TALK0 - 0.5, [p(520, 1130), p(375, 1210), p(727, 950), p(500, 1000), p(385, 960), p(590, 880)], 0.4, { 2: p(660, 1150) });
export const ASK = cue('どこが空いてる');
export const PT = ASK + 0.75;

// 発展：守備もゾーンへ
export const LV = cue('守備もゾーンに入って', -0.05);
move([5, LV, 0.7, p(668, 1002)]);
export const OTHER = LV + 0.95;
export const LPASS = OTHER + 0.55;

// 目指す形
export const GOAL0 = at('goal');
reset(GOAL0, START, 0.45);
rush(GOAL0 + 0.5);
export const USE = cue('逆サイドの味方を使って');
export const PG = USE + 0.25;
move([2, PG + 0.4, 0.6, p(630, 800)], [5, PG + 0.35, 0.8, p(545, 880)]);
export const SG = PG + 1.05, GG = SG + 0.3;
export const LAST = T.sentences[T.sentences.length - 1];
export const END_AT = LAST.end + 0.05; // 末尾約2秒：次回予告

const clash: string[] = [];
seg.forEach((s, i) => s.forEach((x, k) => { if (k && x[0] < s[k - 1][0] + s[k - 1][1] - 0.02) clash.push(`選手${i}: ${s[k - 1][0].toFixed(2)}+${s[k - 1][1]} > ${x[0].toFixed(2)}`); }));
if (clash.length) throw new Error(`動きの時間が重なっている\n${clash.join('\n')}`);
export const SEGS = seg;

// ボールの持ち主：[開始, 番号, 移る秒数]。6＝上のゴール、7＝下のゴール
export const HANDS: [number, number, number][] = [
  [0, 0, 0.001], [LOST, 4, 0.12], [REW1, 0, 0.001],
  [P2, 2, 0.35], [P2B, 1, 0.35], [S2, 6, 0.3],
  [ONE0, 0, 0.32], [S1, 6, 0.3],
  [TURN0 - 0.05, 0, 0.35], [STEAL, 3, 0.12], [T1, 4, 0.35], [T2, 5, 0.4], [T3, 7, 0.3],
  [TALK0 - 0.5, 1, 0.4], [PT, 0, 0.35], [LPASS, 1, 0.35],
  [GOAL0, 0, 0.45], [PG, 2, 0.4], [SG, 6, 0.3],
];
HANDS.forEach((h, i) => { if (i && h[0] < HANDS[i - 1][0] + HANDS[i - 1][2]) throw new Error(`ボールの動きが重なっている #${i}`); });
export const handAt = (t: number) => { let k = 0; while (k + 1 < HANDS.length && t >= HANDS[k + 1][0]) k++; return k; };

// 逆再生中は時計を巻き戻す
const io = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
export const ease = io;
export const clock = (t: number) => (t < REW0 || t >= REW1 ? t : REW0 - (REW0 - RUSH0 + 0.05) * io((t - REW0) / (REW1 - REW0)));
export const players = (t: number) => START.map((q, i) => posAt(clock(t), q, SEGS[i]));
export const GOALS = [TOP, BOTTOM];
