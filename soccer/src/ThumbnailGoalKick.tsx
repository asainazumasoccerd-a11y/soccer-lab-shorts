import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Txt } from './parts';
import { Cam, GoalField, Man, SPOTS, Spot } from './goalPitch';

// サムネイル：動画と同じゴールエリアの平面図。ボールを置ける場所の例に ○ 印
const CAM: Cam = { cx: 495, y0: 1610, s: 44 };
export const ThumbnailGoalKick: React.FC = () => {
  ensureFont();
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <defs><clipPath id="th12"><rect x={0} y={1130} width={1080} height={790} /></clipPath></defs>
        <g clipPath="url(#th12)">
          <GoalField cam={CAM} labels={0} ga={1.3} />
          {[SPOTS[0], SPOTS[1], SPOTS[2], SPOTS[3], SPOTS[4]].map((p, i) => <Spot key={i} cam={CAM} p={p} k={1} r={51} ball />)}
          <Man cam={CAM} p={{ d: 3.4, w: -0.9 }} label="GK" r={54} />
        </g>
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 270 }}><Chip bg={C.emerald} size={64}>少年サッカー</Chip></div>
      <div style={{ position: 'absolute', left: SAFE.left - 8, top: 390 }}>
        <Txt size={122} stroke={26} strokeColor="#000" style={{ letterSpacing: '-0.01em' }}>ゴールキックは</Txt>
        <Txt size={206} color={C.yellow} stroke={34} strokeColor="#000" style={{ lineHeight: 1.12, marginTop: 8 }}>{'どこから\n蹴る？'}</Txt>
      </div>
    </AbsoluteFill>
  );
};
