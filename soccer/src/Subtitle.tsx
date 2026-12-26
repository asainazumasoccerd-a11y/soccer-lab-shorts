import React from 'react';
import { C, FONT, SAFE } from './theme';
import { useT } from './anim';

export type Sub = { text: string; lines: string[]; show: boolean; start: number; end: number; scene: string };

// 字幕内のキーワード色（意味が伝わる最小限）
export type Marks = [RegExp, string][];
const MARKS: Marks = [
  [/セーフ/g, C.emerald],
  [/ファウルスロー|ファウル/g, C.coral],
  [/足の一部/g, C.yellow],
];
const colorize = (s: string, marks: Marks) => {
  const spans: { a: number; b: number; c: string }[] = [];
  for (const [re, c] of marks) for (const m of s.matchAll(re)) spans.push({ a: m.index!, b: m.index! + m[0].length, c });
  spans.sort((x, y) => x.a - y.a);
  const out: React.ReactNode[] = [];
  let p = 0;
  spans.forEach((sp, i) => {
    if (sp.a < p) return;
    if (sp.a > p) out.push(s.slice(p, sp.a));
    out.push(<span key={i} style={{ color: sp.c }}>{s.slice(sp.a, sp.b)}</span>);
    p = sp.b;
  });
  out.push(s.slice(p));
  return out;
};

// 白文字＋濃紺縁取り＋座布団。下のセーフゾーン境界の上に置く
export const Subtitles: React.FC<{ subs: Sub[]; marks?: Marks }> = ({ subs, marks = MARKS }) => {
  const { t } = useT();
  // 次の字幕まで 0.6 秒未満の隙間は表示を延ばしてチラつきを防ぐ
  const idx = subs.findIndex((s, i) => {
    const next = subs[i + 1];
    const end = next && next.start - s.end < 0.6 ? next.start : s.end + 0.25;
    return t >= s.start && t < end;
  });
  if (idx < 0) return null;
  const s = subs[idx];
  if (!s.show) return null;
  // 同じ表示文の字幕が続く場合（合図用に分割した字幕）は、最初の字幕の開始で1回だけ表示アニメーションする
  let g = idx;
  while (g > 0 && subs[g - 1].show && subs[g - 1].lines.join('\n') === s.lines.join('\n')) g--;
  const k = Math.min(1, (t - subs[g].start) / 0.12);
  return (
    <div style={{
      position: 'absolute', left: SAFE.left, width: SAFE.right - SAFE.left, bottom: 1920 - SAFE.bottom + 30,
      display: 'flex', justifyContent: 'center',
    }}>
      <div style={{
        background: 'rgba(11,19,43,0.82)', border: `3px solid ${C.navy3}`, borderRadius: 26,
        padding: '18px 34px 22px', textAlign: 'center', transform: `translateY(${(1 - k) * 14}px)`, opacity: 0.4 + 0.6 * k,
      }}>
        {s.lines.map((ln, i) => (
          <div key={i} style={{
            fontFamily: FONT, fontWeight: 800, fontSize: 58, lineHeight: 1.32, color: C.white, whiteSpace: 'pre',
            WebkitTextStroke: `10px ${C.navy}`, paintOrder: 'stroke fill',
          }}>{colorize(ln, marks)}</div>
        ))}
      </div>
    </div>
  );
};
