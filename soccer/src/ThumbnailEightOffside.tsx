import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Txt } from './parts';
import { Cam, F8, KICK8, Match, RECV8 } from './eightPitch';

// サムネイル：動画と同じ8人制コートの平面図（オフサイドラインと、その先にいる9番）をテンプレート描画
const CAM: Cam = { cx: 495, top: 1080, s: 17 };
export const ThumbnailEightOffside: React.FC = () => {
  ensureFont();
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <defs><clipPath id="th11"><rect x={CAM.cx - (F8.wid / 2) * CAM.s - 4} y={1030} width={F8.wid * CAM.s + 8} height={890} /></clipPath></defs>
        <g clipPath="url(#th11)">
          <Match cam={CAM} line={1} zone={1} ring9={1} ring9Color={C.coral} ball={RECV8} trail={[KICK8, RECV8]} trailP={1} />
        </g>
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 270 }}><Chip bg={C.emerald} size={64}>少年サッカー</Chip></div>
      <div style={{ position: 'absolute', left: SAFE.left - 8, top: 380 }}>
        <Txt size={150} stroke={26} strokeColor="#000">8人制に</Txt>
        <Txt size={146} color={C.yellow} stroke={28} strokeColor="#000" style={{ lineHeight: 1.1, marginTop: 6, letterSpacing: '-0.01em' }}>オフサイドは</Txt>
        <Txt size={250} color={C.yellow} stroke={34} strokeColor="#000" style={{ lineHeight: 1.05 }}>ある？</Txt>
      </div>
    </AbsoluteFill>
  );
};
