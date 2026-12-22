import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Txt } from './parts';
import { BALL_Y, LX, SLIVER, LineView } from './linePitch';

// サムネイル：動画と同じ平面図（ラインにボールの一部がかかっている場面）をテンプレート描画
const Z = 1.7;
const CY = 1340; // ボール中心の画面上の高さ

export const ThumbnailLine: React.FC = () => {
  ensureFont();
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <defs><clipPath id="thClip"><rect x={SAFE.left} y={1030} width={SAFE.right - SAFE.left} height={1650 - 1030} rx={18} /></clipPath></defs>
        <g clipPath="url(#thClip)">
          <g transform={`translate(${LX - 90} ${CY}) scale(${Z}) translate(${-LX} ${-BALL_Y})`}>
            <LineView ballX={SLIVER} lift={0} overlap={1} guide={1} gap={0} tick={0} proj={0} q={0} ballRing={0} mini />
          </g>
        </g>
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 285 }}>
        <Chip bg={C.emerald} size={64}>少年サッカー</Chip>
      </div>
      <div style={{ position: 'absolute', left: SAFE.left - 8, top: 400 }}>
        <Txt size={170} stroke={26} strokeColor="#000">このボール</Txt>
        <Txt size={196} color={C.yellow} stroke={32} strokeColor="#000" style={{ lineHeight: 1.08, marginTop: 18 }}>もう出た？</Txt>
      </div>
    </AbsoluteFill>
  );
};
