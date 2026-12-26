import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Txt } from './parts';
import { Arrow, Player } from './mirrorPitch';
import { Ball } from './sidegatePitch';
import { FreeZoneCourt } from './freezonePitch';

// サムネイル：動画の失敗場面と同じ配置（3人に囲まれる／逆サイドの味方が空いている）
export const ThumbnailFreeZone: React.FC = () => {
  ensureFont();
  const y0 = { x: 515, y: 1430 }, y2 = { x: 815, y: 1170 };
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <g transform="translate(-79 40) scale(1.25)"><FreeZoneCourt zone={1} /></g>
        <circle cx={y2.x} cy={y2.y} r={104} fill={C.emerald} fillOpacity={0.35} stroke={C.emerald} strokeWidth={13} strokeDasharray="24 14" />
        <Arrow from={y0} to={y2} draw={1} color={C.white} r0={84} r1={122} width={17} />
        {[{ p: { x: 400, y: 1370 }, d: 28 }, { p: { x: 500, y: 1290 }, d: 84 }, { p: { x: 410, y: 1510 }, d: -36 }].map((b, i) => <Player key={i} p={b.p} team="blue" dir={b.d} r={54} />)}
        <Player p={y2} team="yellow" dir={-90} r={60} />
        <Player p={y0} team="yellow" dir={-90} r={60} />
        <g transform={`translate(${y0.x + 84} ${y0.y + 40}) scale(1.6)`}><Ball p={{ x: 0, y: 0 }} /></g>
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 262 }}><Chip bg={C.emerald} size={64}>3対3の練習</Chip></div>
      <div style={{ position: 'absolute', left: SAFE.left - 8, top: 372 }}>
        <Txt size={212} stroke={32} strokeColor="#000">逆サイド</Txt>
        <Txt size={172} color={C.yellow} stroke={32} strokeColor="#000" style={{ lineHeight: 1.1 }}>使えてる？</Txt>
      </div>
    </AbsoluteFill>
  );
};
