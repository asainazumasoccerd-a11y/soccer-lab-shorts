import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Txt } from './parts';
import { Arrow, Cam, GoalField, Man, PBall } from './penaltyPitch';

// サムネイル：動画と同じゴールラインの平面図。GK がライン上、前（キッカー側）への矢印
const CAM: Cam = { x0: 495, y0: 1330, s: 104 };
export const ThumbnailPenaltyGk: React.FC = () => {
  ensureFont();
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <defs><clipPath id="th15"><rect x={0} y={1170} width={1080} height={750} /></clipPath></defs>
        <g clipPath="url(#th15)">
          <GoalField cam={CAM} lineHi={1}>
            <Arrow x={495} y1={1400} y2={1590} color={C.coral} w={34} />
            <Man x={495} y={1324} r={92} ring={C.white} />
            <PBall x={495} y={1665} r={56} />
          </GoalField>
        </g>
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 262 }}><Chip bg={C.emerald} size={60}>少年サッカー</Chip></div>
      <div style={{ position: 'absolute', left: SAFE.left - 4, top: 372 }}>
        <Txt size={97} stroke={24} strokeColor="#000" style={{ letterSpacing: '-0.02em' }}>ペナルティーキック</Txt>
        <Txt size={172} color={C.yellow} stroke={34} strokeColor="#000" style={{ lineHeight: 1.16, marginTop: 10, letterSpacing: '-0.01em' }}>{'キーパーは\nどこまで\n出られる？'}</Txt>
      </div>
    </AbsoluteFill>
  );
};
