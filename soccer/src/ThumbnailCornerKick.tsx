import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Txt } from './parts';
import { A, CBall, Cam, CornerField, Cross, Ring, outside } from './cornerPitch';

// サムネイル：動画と同じコーナーアークの平面図。中のボール＝○、外のボール＝×
const CAM: Cam = { x0: 130, y0: 1740, s: 560 };
const NG = outside({ x: 1.12, y: 0.72 });
export const ThumbnailCornerKick: React.FC = () => {
  ensureFont();
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <defs><clipPath id="th14"><rect x={0} y={1120} width={1080} height={800} /></clipPath></defs>
        <g clipPath="url(#th14)">
          <CornerField cam={CAM} labels={0} area={1.4}>
            <CBall cam={CAM} p={A} min={78} />
            <Ring cam={CAM} p={A} k={1} color={C.white} pad={50} w={20} />
            <CBall cam={CAM} p={NG} min={78} />
            <Cross cam={CAM} p={NG} k={1} r={100} />
          </CornerField>
        </g>
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 262 }}><Chip bg={C.emerald} size={60}>少年サッカー</Chip></div>
      <div style={{ position: 'absolute', left: SAFE.left - 8, top: 366 }}>
        <Txt size={122} stroke={26} strokeColor="#000" style={{ letterSpacing: '-0.01em' }}>コーナーキック</Txt>
        <Txt size={176} color={C.yellow} stroke={34} strokeColor="#000" style={{ lineHeight: 1.14, marginTop: 6 }}>{'ボールは\nどこに\n置く？'}</Txt>
      </div>
    </AbsoluteFill>
  );
};
