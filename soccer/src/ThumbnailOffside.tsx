import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Txt } from './parts';
import { CountBadge, NINE_LEVEL, OFFSIDE_D, PitchTop, Play, playState, toY } from './pitch';

// サムネイル：動画と同じ平面図（蹴った瞬間・判定線・横並びの9番）をテンプレート描画
export const ThumbnailOffside: React.FC = () => {
  ensureFont();
  const dy = 470;
  const s = playState(0, NINE_LEVEL);
  const lineY = toY(OFFSIDE_D);
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <g transform={`translate(0 ${dy})`}>
          <PitchTop />
          <Play u={0} nineStart={NINE_LEVEL} ring9={1}
            under={<g>
              <line x1={SAFE.left} y1={lineY} x2={SAFE.right} y2={lineY} stroke={C.yellow} strokeWidth={26} opacity={0.25} />
              <line x1={SAFE.left} y1={lineY} x2={SAFE.right} y2={lineY} stroke={C.yellow} strokeWidth={10} strokeLinecap="round" />
            </g>}
            over={<g>
              <circle cx={s.kicker.x} cy={s.kicker.y} r={62} fill="none" stroke={C.yellow} strokeWidth={8} />
              <CountBadge x={s.gk.x + 50} y={s.gk.y - 34} n={1} p={1} />
              <CountBadge x={s.d2.x + 50} y={s.d2.y - 34} n={2} p={1} />
            </g>} />
        </g>
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 290 }}>
        <Chip bg={C.emerald} size={64}>少年サッカー</Chip>
      </div>
      <div style={{ position: 'absolute', left: SAFE.left - 10, top: 420 }}>
        <Txt size={170} stroke={26} strokeColor="#000">オフサイド</Txt>
        <div style={{ marginTop: 18 }}>
          <Txt size={230} color={C.yellow} stroke={30} strokeColor="#000" style={{ lineHeight: 1.05 }}>いつ</Txt>
          <Txt size={210} color={C.yellow} stroke={30} strokeColor="#000" style={{ lineHeight: 1.05 }}>決まる？</Txt>
        </div>
      </div>
    </AbsoluteFill>
  );
};
