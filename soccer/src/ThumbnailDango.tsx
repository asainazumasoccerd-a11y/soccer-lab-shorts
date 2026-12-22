import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Txt } from './parts';
import { BALL_DANGO, Ball, Court, Dot, MEN } from './court';

// サムネイル：動画と同じ平面図（3分割エリアのコートに団子）をテンプレート描画
export const ThumbnailDango: React.FC = () => {
  ensureFont();
  const dy = 330;
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <g transform={`translate(0 ${dy})`}>
          <Court zones={1} />
          <circle cx={BALL_DANGO.x} cy={BALL_DANGO.y} r={188} fill="none" stroke={C.white} strokeWidth={8} strokeDasharray="20 14" opacity={0.9} />
          {MEN.map((m) => <Dot key={m.id} p={m.dango} team={m.team} label={m.label} />)}
          <Ball x={BALL_DANGO.x} y={BALL_DANGO.y} />
        </g>
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 290 }}>
        <Chip bg={C.emerald} size={64}>少年サッカー</Chip>
      </div>
      <div style={{ position: 'absolute', left: SAFE.left - 10, top: 420 }}>
        <Txt size={140} stroke={24} strokeColor="#000">団子サッカー</Txt>
        <div style={{ marginTop: 14 }}>
          <Txt size={200} color={C.yellow} stroke={30} strokeColor="#000" style={{ lineHeight: 1.05 }}>ほぐす</Txt>
          <Txt size={150} color={C.yellow} stroke={26} strokeColor="#000" style={{ lineHeight: 1.05 }}>1つのルール</Txt>
        </div>
      </div>
    </AbsoluteFill>
  );
};
