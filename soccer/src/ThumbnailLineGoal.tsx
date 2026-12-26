import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Txt } from './parts';
import { Arrow, Player } from './mirrorPitch';
import { Ball } from './sidegatePitch';
import { LinePitchCourt } from './linegoalPitch';

// サムネイル：動画と同じ2対1の平面図（守備がボールに寄り、横の味方へパス）をテンプレート描画
export const ThumbnailLineGoal: React.FC = () => {
  ensureFont();
  const a1 = { x: 380, y: 1440 }, a2 = { x: 700, y: 1440 }, d = { x: 410, y: 1330 };
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <g transform="translate(0 420)">
          <LinePitchCourt />
        </g>
        <line x1={a1.x + 40} y1={a1.y} x2={a2.x - 40} y2={a2.y} stroke={C.emerald} strokeWidth={34} strokeLinecap="round" opacity={0.3} />
        <Arrow from={a1} to={a2} draw={1} color={C.yellow} r0={64} r1={48} width={10} />
        <Player p={d} team="blue" dir={110} r={44} />
        <Player p={a2} team="yellow" dir={-90} r={44} />
        <Player p={a1} team="yellow" dir={-90} r={44} />
        <g transform={`translate(${a1.x} ${a1.y - 66}) scale(1.3) translate(${-a1.x} ${-(a1.y - 66)})`}>
          <Ball p={{ x: a1.x, y: a1.y - 66 }} />
        </g>
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 285 }}>
        <Chip bg={C.emerald} size={64}>少年サッカー</Chip>
      </div>
      <div style={{ position: 'absolute', left: SAFE.left - 8, top: 400 }}>
        <Txt size={190} stroke={28} strokeColor="#000">2対1</Txt>
        <Txt size={160} color={C.yellow} stroke={30} strokeColor="#000" style={{ lineHeight: 1.08, marginTop: 6 }}>{'パスか\nドリブルか'}</Txt>
      </div>
    </AbsoluteFill>
  );
};
