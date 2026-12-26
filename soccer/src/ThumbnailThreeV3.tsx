import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Txt } from './parts';
import { Arrow, Player } from './mirrorPitch';
import { Ball } from './sidegatePitch';
import { Court3 } from './game3v3Pitch';

// サムネイル：動画と同じ3対3のコート（相手が左へ寄り、右の味方が空いている）をテンプレート描画
export const ThumbnailThreeV3: React.FC = () => {
  ensureFont();
  const y1 = { x: 430, y: 1530 }, y2 = { x: 215, y: 1440 }, y3 = { x: 765, y: 1400 };
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <g transform="translate(0 215)"><Court3 /></g>
        <circle cx={y3.x} cy={y3.y} r={84} fill={C.emerald} fillOpacity={0.25} stroke={C.emerald} strokeWidth={10} strokeDasharray="20 12" />
        <Arrow from={y1} to={y3} draw={1} color={C.emerald} r0={70} r1={96} width={13} />
        <Player p={{ x: 440, y: 1395 }} team="blue" dir={100} r={44} />
        <Player p={{ x: 320, y: 1475 }} team="blue" dir={20} r={44} />
        <Player p={{ x: 500, y: 1200 }} team="blue" dir={100} r={44} />
        <Player p={y2} team="yellow" dir={-90} r={44} />
        <Player p={y3} team="yellow" dir={-90} r={44} />
        <Player p={y1} team="yellow" dir={-24} r={44} />
        <Ball p={{ x: y1.x + 62, y: y1.y - 24 }} />
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 270 }}><Chip bg={C.emerald} size={64}>少年サッカー</Chip></div>
      <div style={{ position: 'absolute', left: SAFE.left - 8, top: 372 }}>
        <Txt size={180} stroke={28} strokeColor="#000">3対3</Txt>
        <Txt size={118} color={C.yellow} stroke={28} strokeColor="#000" style={{ lineHeight: 1.12 }}>空いてる味方は</Txt>
        <Txt size={166} color={C.yellow} stroke={30} strokeColor="#000" style={{ lineHeight: 1.05 }}>見えてる？</Txt>
      </div>
    </AbsoluteFill>
  );
};
