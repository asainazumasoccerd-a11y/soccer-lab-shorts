import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Txt } from './parts';
import { Arrow, BLUE, Marker, Player } from './mirrorPitch';

// サムネイル：動画と同じ平面図（向かい合う選手ドット2つ＋左右のマーカー＋視線）
export const ThumbnailMirror: React.FC = () => {
  ensureFont();
  const yB = 1130, yY = 1500, xL = 225, xR = 765, xM = 495;
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <rect x={SAFE.left} y={1000} width={SAFE.right - SAFE.left} height={630} rx={24} fill={C.pitch} />
        {[yB, yY].map((y, i) => (
          <rect key={i} x={110} y={y - 62} width={770} height={124} rx={62} fill={i ? C.yellow : BLUE} fillOpacity={0.12}
            stroke={i ? C.yellow : BLUE} strokeOpacity={0.7} strokeWidth={4} strokeDasharray="16 12" />
        ))}
        {[xL, xR].map((x) => [yB, yY].map((y) => <Marker key={`${x}${y}`} p={{ x, y }} on={1} />))}
        <Arrow from={{ x: xM, y: yY }} to={{ x: xM, y: yB }} draw={1} color={C.yellow} r0={70} r1={74} width={10} />
        <Player p={{ x: xM, y: yB }} team="blue" dir={90} r={50} />
        <Player p={{ x: xM, y: yY }} team="yellow" dir={-90} r={50} />
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 285 }}>
        <Chip bg={C.emerald} size={64}>少年サッカー</Chip>
      </div>
      <div style={{ position: 'absolute', left: SAFE.left - 8, top: 390 }}>
        <Txt size={128} stroke={24} strokeColor="#000">U7ミラー対決</Txt>
        <Txt size={170} color={C.yellow} stroke={32} strokeColor="#000" style={{ lineHeight: 1.08, marginTop: 14 }}>相手を見て</Txt>
        <Txt size={170} color={C.yellow} stroke={32} strokeColor="#000" style={{ lineHeight: 1.08 }}>選ぶ</Txt>
      </div>
    </AbsoluteFill>
  );
};
