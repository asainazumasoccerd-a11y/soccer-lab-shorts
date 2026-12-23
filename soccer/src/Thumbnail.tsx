import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, ShoeSide, Txt, toePoint } from './parts';

// サムネイル：動画と同じ図（タッチラインと足元）をテンプレート描画
export const Thumbnail: React.FC = () => {
  ensureFont();
  const gy = 1430, lx = 760, sc = 0.9;
  const toe = toePoint(150, gy, sc);
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        {/* 地面：外｜ライン｜ピッチ */}
        <rect x={0} y={gy} width={lx} height={60} fill={C.navy3} />
        <rect x={lx} y={gy} width={150} height={60} fill={C.navy3} />
        <rect x={lx + 150} y={gy} width={1080 - lx - 150} height={60} fill={C.pitch2} />
        <rect x={lx} y={gy - 4} width={150} height={22} fill={C.white} />
        <rect x={0} y={gy + 60} width={1080} height={430} fill={C.navy2} opacity={0.6} />
        <ShoeSide x={150} y={gy} scale={sc} heelUp={28} />
        <ShoeSide x={455} y={gy} scale={sc} />
        <circle cx={toe.x} cy={toe.y} r={22} fill={C.yellow} />
        <circle cx={toe.x} cy={toe.y} r={58} fill="none" stroke={C.yellow} strokeWidth={10} />
        {/* 浮いたかかとの下のすき間 */}
        <g stroke={C.yellow} strokeWidth={8} strokeDasharray="12 12">
          <line x1={175} y1={gy - 8} x2={175} y2={gy - 120} />
        </g>
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 300 }}>
        <Chip bg={C.emerald} size={64}>少年サッカー</Chip>
      </div>
      <div style={{ position: 'absolute', left: SAFE.left - 10, top: 470 }}>
        <Txt size={170} stroke={26} strokeColor="#000">スローイン</Txt>
        <div style={{ marginTop: 30 }}>
          <Txt size={210} color={C.yellow} stroke={30} strokeColor="#000">足は</Txt>
          <Txt size={150} color={C.yellow} stroke={26} strokeColor="#000">浮いていい？</Txt>
        </div>
      </div>
    </AbsoluteFill>
  );
};
